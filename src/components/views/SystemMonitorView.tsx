'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  HardDrive,
  Activity,
  Server,
  Flame,
  Clock,
  RefreshCw,
  Zap,
  FolderTree,
} from 'lucide-react';
import { SystemMetrics } from '@/lib/systemMetrics';

export const SystemMonitorView: React.FC = () => {
  const [data, setData] = useState<{
    metrics: SystemMetrics | null;
    history: { time: string; cpu: number; ram: number; temp: number }[];
  }>({
    metrics: null,
    history: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMetrics = useCallback(async () => {
    try {
      const res = await fetch('/api/system/metrics');
      const json = await res.json();
      if (json.success && json.metrics) {
        setData({
          metrics: json.metrics,
          history: json.history || [],
        });
      }
    } catch (err) {
      console.error('Lỗi khi tải thông số laptop:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 2000);
    return () => clearInterval(interval);
  }, [fetchMetrics]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchMetrics();
  };

  const metrics = data.metrics;

  if (loading && !metrics) {
    return (
      <div className="system-loading-container">
        <Activity size={32} className="spin-icon" style={{ color: '#38bdf8' }} />
        <p>Đang đọc cảm biến phần cứng laptop...</p>
      </div>
    );
  }

  if (!metrics) return null;

  const getTempColor = (temp: number) => {
    if (temp < 60) return '#10b981'; // Green
    if (temp < 75) return '#f59e0b'; // Orange/Yellow
    return '#ef4444'; // Red
  };

  const getUsageColor = (percent: number) => {
    if (percent < 60) return '#38bdf8'; // Cyan
    if (percent < 85) return '#f59e0b'; // Orange
    return '#ef4444'; // Red
  };

  // Clean shortened CPU name for mobile
  const cleanCpuModel = metrics.cpu.model
    .replace('11th Gen Intel(R) Core(TM) ', 'Intel ')
    .replace(' @ 2.50GHz', '');

  return (
    <div className="system-monitor-container">
      {/* Top Banner: Server Status */}
      <div className="system-hero-header">
        <div className="system-header-left">
          <div className="laptop-status-badge">
            <span className="live-pulse-dot" />
            <span>MÁY CHỦ SERVER LIVE</span>
          </div>
          <h2 className="system-laptop-title">
            <Server size={20} color="#38bdf8" />
            <span>{metrics.system.hostname}</span>
          </h2>
          <div className="system-meta-row">
            <span>{metrics.system.platform}</span>
            <span>•</span>
            <span><Clock size={11} style={{ display: 'inline', marginRight: '2px' }} /> {metrics.system.uptimeFormatted}</span>
            <span>•</span>
            <span>Load [{metrics.system.loadAvg.slice(0, 2).join(', ')}]</span>
          </div>
        </div>

        <button
          className="system-refresh-btn"
          onClick={handleManualRefresh}
          disabled={refreshing}
          title="Làm mới thông số ngay"
        >
          <RefreshCw size={14} className={refreshing ? 'spin-icon' : ''} />
          <span>{refreshing ? 'Đang đọc...' : 'Live (2s)'}</span>
        </button>
      </div>

      {/* 4 Main Hardware Grid Cards */}
      <div className="hardware-cards-grid">
        {/* 1. CPU Card */}
        <div className="hardware-card">
          <div className="hardware-card-head">
            <div className="hardware-title-box">
              <div className="hardware-icon-box cpu">
                <Cpu size={18} />
              </div>
              <div className="hardware-title-text">
                <h3>Bộ Vi Xử Lý (CPU)</h3>
                <p>{cleanCpuModel} ({metrics.cpu.cores}T)</p>
              </div>
            </div>
            <div
              className="temp-pill"
              style={{
                color: getTempColor(metrics.cpu.tempCelsius),
                borderColor: `${getTempColor(metrics.cpu.tempCelsius)}44`,
                background: `${getTempColor(metrics.cpu.tempCelsius)}15`,
              }}
            >
              <Flame size={13} />
              <span>{metrics.cpu.tempCelsius.toFixed(0)}°C</span>
            </div>
          </div>

          <div className="hardware-stat-main">
            <div className="stat-value-large" style={{ color: getUsageColor(metrics.cpu.usagePercent) }}>
              {metrics.cpu.usagePercent}%
            </div>
            <div className="stat-subtext">Mức tải CPU hiện tại</div>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${metrics.cpu.usagePercent}%`,
                background: getUsageColor(metrics.cpu.usagePercent),
              }}
            />
          </div>

          <div className="cores-preview-grid">
            {metrics.cpu.coreTemps.map((temp, idx) => (
              <div key={idx} className="core-chip">
                <span>Nhân {idx + 1}</span>
                <strong style={{ color: getTempColor(temp) }}>{temp.toFixed(0)}°C</strong>
              </div>
            ))}
          </div>
        </div>

        {/* 2. RAM Memory Card */}
        <div className="hardware-card">
          <div className="hardware-card-head">
            <div className="hardware-title-box">
              <div className="hardware-icon-box ram">
                <Zap size={18} />
              </div>
              <div className="hardware-title-text">
                <h3>Bộ Nhớ RAM</h3>
                <p>Tổng: {metrics.ram.totalFormatted}</p>
              </div>
            </div>
            <div className="usage-pill">
              {metrics.ram.usagePercent}% Dùng
            </div>
          </div>

          <div className="hardware-stat-main">
            <div className="stat-value-large" style={{ color: '#38bdf8' }}>
              {metrics.ram.usedFormatted}
            </div>
            <div className="stat-subtext">Còn trống: {metrics.ram.availableFormatted}</div>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${metrics.ram.usagePercent}%`,
                background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
              }}
            />
          </div>

          <div className="memory-breakdown-row">
            <div className="mem-item">
              <span>Đang dùng: <strong>{metrics.ram.usedFormatted} ({metrics.ram.usagePercent}%)</strong></span>
            </div>
            <div className="mem-item">
              <span>Swap: <strong>{metrics.ram.swapUsedFormatted} / {metrics.ram.swapTotalFormatted}</strong></span>
            </div>
          </div>
        </div>

        {/* 3. GPU Graphics Card */}
        <div className="hardware-card">
          <div className="hardware-card-head">
            <div className="hardware-title-box">
              <div className="hardware-icon-box gpu">
                <Activity size={18} />
              </div>
              <div className="hardware-title-text">
                <h3>Card Đồ Họa (GPU)</h3>
                <p>Intel Iris Xe Graphics</p>
              </div>
            </div>
            {metrics.gpu.tempCelsius && (
              <div
                className="temp-pill"
                style={{
                  color: getTempColor(metrics.gpu.tempCelsius),
                  borderColor: `${getTempColor(metrics.gpu.tempCelsius)}44`,
                  background: `${getTempColor(metrics.gpu.tempCelsius)}15`,
                }}
              >
                <Flame size={13} />
                <span>{metrics.gpu.tempCelsius}°C</span>
              </div>
            )}
          </div>

          <div className="hardware-stat-main">
            <div className="stat-value-large" style={{ color: '#10b981' }}>
              Hoạt Động
            </div>
            <div className="stat-subtext">TigerLake GT2 • Hardware Acceleration</div>
          </div>

          <div className="gpu-feature-tags">
            <span className="feature-tag">TigerLake GT2</span>
            <span className="feature-tag">Vulkan / OpenGL</span>
            <span className="feature-tag">Tiết Kiệm Điện</span>
          </div>
        </div>

        {/* 4. NVMe SSD Storage Card (Multi-Partition) */}
        <div className="hardware-card">
          <div className="hardware-card-head">
            <div className="hardware-title-box">
              <div className="hardware-icon-box disk">
                <HardDrive size={18} />
              </div>
              <div className="hardware-title-text">
                <h3>Ổ Cứng NVMe SSD</h3>
                <p>Tổng Dung Lượng: {metrics.disks.totalStorageFormatted}</p>
              </div>
            </div>
            {metrics.disks.nvmeTempCelsius && (
              <div
                className="temp-pill"
                style={{
                  color: getTempColor(metrics.disks.nvmeTempCelsius),
                  borderColor: `${getTempColor(metrics.disks.nvmeTempCelsius)}44`,
                  background: `${getTempColor(metrics.disks.nvmeTempCelsius)}15`,
                }}
              >
                <Flame size={13} />
                <span>{metrics.disks.nvmeTempCelsius.toFixed(0)}°C</span>
              </div>
            )}
          </div>

          <div className="hardware-stat-main">
            <div className="stat-value-large" style={{ color: getUsageColor(metrics.disks.overallUsagePercent) }}>
              {metrics.disks.usedStorageFormatted} / {metrics.disks.totalStorageFormatted}
            </div>
            <div className="stat-subtext">Còn trống: {metrics.disks.availableStorageFormatted} ({100 - metrics.disks.overallUsagePercent}%)</div>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${metrics.disks.overallUsagePercent}%`,
                background: getUsageColor(metrics.disks.overallUsagePercent),
              }}
            />
          </div>

          {/* List of Partitions */}
          <div className="partitions-list-container">
            <div className="partitions-list-title">
              <FolderTree size={13} />
              <span>Chi Tiết {metrics.disks.partitions.length} Phân Vùng Ổ Cứng:</span>
            </div>

            {metrics.disks.partitions.map((part, idx) => (
              <div key={idx} className="partition-item-row">
                <div className="part-header-row">
                  <span className="part-name"><strong>{part.mountpoint}</strong> ({part.labelVi})</span>
                  <span className="part-percent" style={{ color: getUsageColor(part.usagePercent) }}>
                    {part.usedFormatted} / {part.totalFormatted} ({part.usagePercent}%)
                  </span>
                </div>
                <div className="progress-track mini">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${part.usagePercent}%`,
                      background: getUsageColor(part.usagePercent),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
