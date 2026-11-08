'use client';

import React, { useState } from 'react';
import { Sun, Volume2, VolumeX, Settings, RefreshCw, CheckCircle2 } from 'lucide-react';
import { ActiveView } from '@/types/home';
import { sounds } from '@/utils/soundEffects';

interface TopHeaderProps {
  activeView: ActiveView;
  onOpenMobileNav: () => void;
  onOpenSettings: () => void;
  onRefresh?: () => Promise<void>;
  outdoorTemp: number;
  outdoorHumidity: number;
  realAcPower: boolean;
  realAcTemp: number;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeView,
  onOpenSettings,
  onRefresh,
  outdoorTemp,
  realAcPower,
  realAcTemp,
}) => {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshSuccess, setRefreshSuccess] = useState<boolean>(false);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sounds.setEnabled(next);
    if (next) sounds.playModeChime();
  };

  const handleRefreshClick = async () => {
    if (isRefreshing || !onRefresh) return;
    setIsRefreshing(true);
    setRefreshSuccess(false);
    sounds.playModeChime();

    try {
      await onRefresh();
      setRefreshSuccess(true);
      setTimeout(() => setRefreshSuccess(false), 3000);
    } catch (err) {
      console.error('Lỗi refresh Comfee:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const getViewTitle = () => {
    switch (activeView) {
      case 'overview': return 'Tổng Quan';
      case 'climate': return 'Máy Lạnh Comfee';
      case 'esp32': return 'ESP32 Smart Hub';
      case 'system': return 'Theo dõi Server';
      case 'settings': return 'Cài Đặt';
    }
  };

  return (
    <header className="top-header-bar">
      <div className="header-left-area">
        <h1 className="header-page-title">{getViewTitle()}</h1>
      </div>

      <div className="top-header-actions">
        {/* Weather Badge */}
        <div className="weather-badge" title="Nhiệt độ ngoài trời">
          <Sun size={14} color="#f59e0b" />
          <span><strong>{outdoorTemp.toFixed(1)}°C</strong></span>
        </div>

        {/* Real AC Live Pill */}
        <div
          className="weather-badge ac-live-pill"
          style={{
            borderColor: realAcPower ? 'rgba(14, 165, 233, 0.4)' : 'var(--border-subtle)',
            color: realAcPower ? '#38bdf8' : 'var(--text-muted)',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: realAcPower ? '#10b981' : '#64748b',
              boxShadow: realAcPower ? '0 0 6px #10b981' : 'none',
            }}
          />
          <span>{realAcPower ? `${realAcTemp}°C Bật` : 'Tắt'}</span>
        </div>

        {/* Refresh Comfee AC Button */}
        {onRefresh && (
          <button
            className={`header-action-btn ${isRefreshing ? 'loading' : ''}`}
            onClick={handleRefreshClick}
            disabled={isRefreshing}
            title={isRefreshing ? 'Đang nạp dữ liệu từ máy lạnh Comfee...' : 'Tải lại dữ liệu mới từ Comfee (192.168.1.37)'}
            style={{ color: refreshSuccess ? '#10b981' : 'inherit' }}
          >
            {refreshSuccess ? (
              <CheckCircle2 size={16} color="#10b981" />
            ) : (
              <RefreshCw size={16} className={isRefreshing ? 'spin-icon' : ''} />
            )}
          </button>
        )}

        {/* Audio Toggle */}
        <button
          className="header-action-btn"
          onClick={toggleSound}
          title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
        >
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} color="#ef4444" />}
        </button>

        {/* Settings button */}
        <button
          className="header-action-btn desktop-only"
          onClick={onOpenSettings}
          title="Cài đặt"
        >
          <Settings size={16} />
        </button>

        {/* Logout button */}
        <button
          className="header-action-btn"
          onClick={async () => {
            await fetch('/api/auth/logout', { method: 'POST' });
            window.location.href = '/login';
          }}
          title="Đăng xuất"
          style={{ color: '#ef4444' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        </button>
      </div>
    </header>
  );
};
