'use client';

import React, { useState, useEffect } from 'react';
import { Wind, Settings, Volume2, VolumeX, Plus, Cloud, Home, Sparkles, Sun } from 'lucide-react';
import { ConnectionType } from '@/types/ac';
import { sounds } from '@/utils/soundEffects';

interface HeaderProps {
  connectionType: ConnectionType;
  outdoorTemp: number;
  onOpenSettings: () => void;
  onOpenAddDevice: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  connectionType,
  outdoorTemp,
  onOpenSettings,
  onOpenAddDevice,
}) => {
  const [timeStr, setTimeStr] = useState<string>('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sounds.setEnabled(next);
    if (next) sounds.playModeChime();
  };

  const getConnectionBadge = () => {
    switch (connectionType) {
      case 'midea_cloud':
        return (
          <div className="connection-pill cloud" onClick={onOpenSettings} title="Bấm để cấu hình tài khoản Comfee Cloud">
            <Cloud size={13} />
            <span className="status-dot"></span>
            <span>Comfee Cloud</span>
          </div>
        );
      case 'home_assistant':
        return (
          <div className="connection-pill ha" onClick={onOpenSettings} title="Bấm để cấu hình Home Assistant">
            <Home size={13} />
            <span className="status-dot"></span>
            <span>Home Assistant</span>
          </div>
        );
      default:
        return (
          <div className="connection-pill demo" onClick={onOpenSettings} title="Đang ở chế độ Demo mô phỏng. Bấm để kết nối tài khoản thật">
            <Sparkles size={13} />
            <span className="status-dot"></span>
            <span>Mô phỏng Demo</span>
          </div>
        );
    }
  };

  return (
    <header className="main-header">
      <div className="brand-section">
        <div className="brand-icon-wrapper">
          <Wind size={24} />
        </div>
        <div className="brand-info">
          <h1>Comfee Smart Assistant</h1>
          <div className="brand-subtitle">
            <span>{timeStr || '12:00'}</span>
            <span>•</span>
            <span>Điều Khiển Máy Lạnh</span>
          </div>
        </div>
      </div>

      <div className="header-status-bar">
        <div className="weather-badge">
          <Sun size={15} color="#f59e0b" />
          <span>Ngoài trời: <strong>{outdoorTemp.toFixed(1)}°C</strong></span>
        </div>

        {getConnectionBadge()}

        <button
          className="header-action-btn"
          onClick={toggleSound}
          title={soundEnabled ? 'Tắt âm thanh thông báo' : 'Bật âm thanh thông báo'}
        >
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} color="#ef4444" />}
        </button>

        <button
          className="header-action-btn"
          onClick={onOpenAddDevice}
          title="Thêm máy lạnh mới"
        >
          <Plus size={18} />
        </button>

        <button
          className="header-action-btn"
          onClick={onOpenSettings}
          title="Cài đặt kết nối & tài khoản"
        >
          <Settings size={18} />
        </button>
      </div>
    </header>
  );
};
