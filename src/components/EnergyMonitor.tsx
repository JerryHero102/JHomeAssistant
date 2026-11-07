'use client';

import React from 'react';
import { Activity, Zap, DollarSign, ShieldCheck } from 'lucide-react';
import { ACState } from '@/types/ac';

interface EnergyMonitorProps {
  device: ACState;
}

export const EnergyMonitor: React.FC<EnergyMonitorProps> = ({ device }) => {
  // Estimated VND cost: 2,500 VND per kWh
  const estimatedCostVnd = Math.round(device.energyTodayKwh * 2500);

  return (
    <div className="widget-card">
      <div className="widget-title">
        <Activity size={18} color="#10b981" />
        <span>Năng Lượng & Sức Khỏe Thiết Bị (Monitoring)</span>
      </div>

      <div className="energy-metrics-row">
        <div className="metric-box">
          <div className="metric-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
            <Zap size={12} color="#f59e0b" />
            <span>Công Suất</span>
          </div>
          <div className="metric-value" style={{ color: device.power ? '#38bdf8' : 'var(--text-muted)' }}>
            {device.power ? `${device.powerUsageWatts} W` : '2 W'}
          </div>
        </div>

        <div className="metric-box">
          <div className="metric-label">Hôm Nay</div>
          <div className="metric-value">
            {device.energyTodayKwh.toFixed(1)} <span style={{ fontSize: '0.75rem', fontWeight: 400 }}>kWh</span>
          </div>
        </div>

        <div className="metric-box">
          <div className="metric-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
            <DollarSign size={12} color="#10b981" />
            <span>Ước Tính</span>
          </div>
          <div className="metric-value" style={{ color: '#10b981', fontSize: '1rem' }}>
            {estimatedCostVnd.toLocaleString('vi-VN')} <span style={{ fontSize: '0.7rem' }}>đ</span>
          </div>
        </div>
      </div>

      <div className="filter-bar-wrapper">
        <div className="filter-header">
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <ShieldCheck size={14} color="#10b981" />
            Độ sạch màng lọc không khí (Filter Health)
          </span>
          <strong style={{ color: device.filterCleanliness > 50 ? '#10b981' : '#f59e0b' }}>
            {device.filterCleanliness}%
          </strong>
        </div>
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{
              width: `${device.filterCleanliness}%`,
              background: device.filterCleanliness > 50 ? 'linear-gradient(90deg, #10b981, #38bdf8)' : '#f59e0b',
            }}
          />
        </div>
      </div>
    </div>
  );
};
