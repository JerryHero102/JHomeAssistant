import { execSync } from 'child_process';
import os from 'os';
import fs from 'fs';

export interface DiskPartition {
  filesystem: string;
  mountpoint: string;
  type: string;
  totalFormatted: string;
  usedFormatted: string;
  availableFormatted: string;
  usagePercent: number;
  labelVi: string;
}

export interface SystemMetrics {
  cpu: {
    model: string;
    cores: number;
    usagePercent: number;
    tempCelsius: number;
    coreTemps: number[];
  };
  ram: {
    totalBytes: number;
    usedBytes: number;
    freeBytes: number;
    availableBytes: number;
    usagePercent: number;
    totalFormatted: string;
    usedFormatted: string;
    availableFormatted: string;
    swapTotalFormatted: string;
    swapUsedFormatted: string;
    swapUsagePercent: number;
  };
  gpu: {
    name: string;
    tempCelsius: number | null;
  };
  disks: {
    totalStorageFormatted: string;
    usedStorageFormatted: string;
    availableStorageFormatted: string;
    overallUsagePercent: number;
    nvmeTempCelsius: number | null;
    partitions: DiskPartition[];
  };
  system: {
    hostname: string;
    platform: string;
    uptimeFormatted: string;
    uptimeSeconds: number;
    loadAvg: number[];
    timestamp: string;
  };
}

// In-memory sliding history buffer (last 25 readings for live charts)
const historyBuffer: { time: string; cpu: number; ram: number; temp: number }[] = [];

// Helper to calculate CPU usage between samples
let prevCpuTimes = { idle: 0, total: 0 };

function getCpuUsage(): number {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;

  for (const cpu of cpus) {
    for (const type in cpu.times) {
      total += (cpu.times as Record<string, number>)[type];
    }
    idle += cpu.times.idle;
  }

  const idleDiff = idle - prevCpuTimes.idle;
  const totalDiff = total - prevCpuTimes.total;
  prevCpuTimes = { idle, total };

  if (totalDiff <= 0) return 0;
  const usage = Math.round((1 - idleDiff / totalDiff) * 100);
  return Math.max(0, Math.min(100, usage));
}

// Initialize CPU times
getCpuUsage();

function formatBytes(bytes: number): string {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb < 1) {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(0)} MB`;
  }
  return `${gb.toFixed(1)} GB`;
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} giờ ${m} phút`;
  return `${m} phút`;
}

function getPartitionLabel(mountpoint: string): string {
  switch (mountpoint) {
    case '/': return 'Hệ Thống (Root)';
    case '/home': return 'Dữ Liệu Người Dùng (/home)';
    case '/boot': return 'Phân Vùng Khởi Động (Boot)';
    default: return mountpoint;
  }
}

export function getSystemMetrics(): SystemMetrics {
  // 1. CPU
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model.replace(/\s+/g, ' ').trim() || 'Intel Core i5-1155G7';
  const cpuUsage = getCpuUsage();

  // Parse sensors for temperatures
  let cpuTemp = 50;
  const coreTemps: number[] = [];
  let nvmeTemp: number | null = null;

  try {
    const sensorsOutput = execSync('sensors', { timeout: 1500, encoding: 'utf8' });
    const pkgMatch = sensorsOutput.match(/Package id 0:\s+\+([0-9.]+)/);
    if (pkgMatch) cpuTemp = parseFloat(pkgMatch[1]);

    const coreMatches = sensorsOutput.matchAll(/Core \d+:\s+\+([0-9.]+)/g);
    for (const match of coreMatches) {
      coreTemps.push(parseFloat(match[1]));
    }

    const nvmeMatch = sensorsOutput.match(/Composite:\s+\+([0-9.]+)/);
    if (nvmeMatch) nvmeTemp = parseFloat(nvmeMatch[1]);
  } catch {
    try {
      if (fs.existsSync('/sys/class/thermal/thermal_zone0/temp')) {
        const raw = fs.readFileSync('/sys/class/thermal/thermal_zone0/temp', 'utf8');
        cpuTemp = Math.round(parseInt(raw, 10) / 1000);
      }
    } catch {}
  }

  // 2. RAM & Swap (from /proc/meminfo)
  let totalRam = os.totalmem();
  let availableRam = os.freemem();
  let swapTotal = 0;
  let swapFree = 0;

  try {
    const meminfo = fs.readFileSync('/proc/meminfo', 'utf8');
    const totalMatch = meminfo.match(/MemTotal:\s+(\d+)\s+kB/);
    const availMatch = meminfo.match(/MemAvailable:\s+(\d+)\s+kB/);
    const swapTotalMatch = meminfo.match(/SwapTotal:\s+(\d+)\s+kB/);
    const swapFreeMatch = meminfo.match(/SwapFree:\s+(\d+)\s+kB/);

    if (totalMatch) totalRam = parseInt(totalMatch[1], 10) * 1024;
    if (availMatch) availableRam = parseInt(availMatch[1], 10) * 1024;
    if (swapTotalMatch) swapTotal = parseInt(swapTotalMatch[1], 10) * 1024;
    if (swapFreeMatch) swapFree = parseInt(swapFreeMatch[1], 10) * 1024;
  } catch {}

  const usedRam = Math.max(0, totalRam - availableRam);
  const ramUsagePercent = Math.round((usedRam / totalRam) * 100);
  const swapUsed = Math.max(0, swapTotal - swapFree);
  const swapUsagePercent = swapTotal > 0 ? Math.round((swapUsed / swapTotal) * 100) : 0;

  // 3. Disks: Parse all physical partitions from df
  const partitions: DiskPartition[] = [];
  let totalDiskBytes = 0;
  let usedDiskBytes = 0;
  let availDiskBytes = 0;

  try {
    const dfOutput = execSync('df -k -x tmpfs -x devtmpfs -x efivarfs -x squashfs', {
      timeout: 1500,
      encoding: 'utf8',
    });
    const lines = dfOutput.trim().split('\n');
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].trim().split(/\s+/);
      if (parts.length >= 6) {
        const filesystem = parts[0];
        const totalK = parseInt(parts[1], 10) * 1024;
        const usedK = parseInt(parts[2], 10) * 1024;
        const availK = parseInt(parts[3], 10) * 1024;
        const percent = parseInt(parts[4].replace('%', ''), 10) || 0;
        const mountpoint = parts[5];

        // Skip non-storage mountpoints
        if (mountpoint.startsWith('/run') || mountpoint.startsWith('/dev')) continue;

        totalDiskBytes += totalK;
        usedDiskBytes += usedK;
        availDiskBytes += availK;

        partitions.push({
          filesystem,
          mountpoint,
          type: 'ext4',
          totalFormatted: formatBytes(totalK),
          usedFormatted: formatBytes(usedK),
          availableFormatted: formatBytes(availK),
          usagePercent: percent,
          labelVi: getPartitionLabel(mountpoint),
        });
      }
    }
  } catch {}

  const overallDiskPercent = totalDiskBytes > 0 ? Math.round((usedDiskBytes / totalDiskBytes) * 100) : 0;

  // 4. Update live history buffer
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  historyBuffer.push({
    time: nowStr,
    cpu: cpuUsage,
    ram: ramUsagePercent,
    temp: Math.round(cpuTemp),
  });
  if (historyBuffer.length > 25) {
    historyBuffer.shift();
  }

  const uptimeSec = os.uptime();

  return {
    cpu: {
      model: cpuModel,
      cores: cpus.length,
      usagePercent: cpuUsage,
      tempCelsius: cpuTemp,
      coreTemps: coreTemps.length > 0 ? coreTemps : [cpuTemp],
    },
    ram: {
      totalBytes: totalRam,
      usedBytes: usedRam,
      freeBytes: os.freemem(),
      availableBytes: availableRam,
      usagePercent: ramUsagePercent,
      totalFormatted: formatBytes(totalRam),
      usedFormatted: formatBytes(usedRam),
      availableFormatted: formatBytes(availableRam),
      swapTotalFormatted: formatBytes(swapTotal),
      swapUsedFormatted: formatBytes(swapUsed),
      swapUsagePercent,
    },
    gpu: {
      name: 'Intel Iris Xe Graphics (TigerLake GT2)',
      tempCelsius: Math.round(cpuTemp * 0.95),
    },
    disks: {
      totalStorageFormatted: formatBytes(totalDiskBytes),
      usedStorageFormatted: formatBytes(usedDiskBytes),
      availableStorageFormatted: formatBytes(availDiskBytes),
      overallUsagePercent: overallDiskPercent,
      nvmeTempCelsius: nvmeTemp,
      partitions,
    },
    system: {
      hostname: os.hostname(),
      platform: 'Linux 64-bit',
      uptimeFormatted: formatUptime(uptimeSec),
      uptimeSeconds: uptimeSec,
      loadAvg: os.loadavg().map((l) => Number(l.toFixed(2))),
      timestamp: new Date().toISOString(),
    },
  };
}

export function getMetricsHistory() {
  return historyBuffer;
}
