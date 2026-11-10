'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  Power,
  Zap,
  RefreshCw,
  ChevronRight,
  CheckCircle2,
  Lightbulb,
  Thermometer,
} from 'lucide-react';
import { sounds } from '@/utils/soundEffects';
import { EspState } from '@/lib/espService';

interface EspQuickWidgetProps {
  onNavigateToEsp: () => void;
}

export const EspQuickWidget: React.FC<EspQuickWidgetProps> = ({ onNavigateToEsp }) => {
  const [state, setState] = useState<EspState>({
    online: false,
    led: false,
    blink: false,
    chip: 'ESP32-C3',
    uptime: 0,
    port: '192.168.1.46',
    transport: 'wifi_lan',
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [refreshSuccess, setRefreshSuccess] = useState<boolean>(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/esp');
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch (err) {
      console.error('Lỗi lấy trạng thái ESP32:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 4000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const sendAction = async (action: 'ON' | 'OFF' | 'TOGGLE' | 'BLINK') => {
    if (actionLoading) return;
    setActionLoading(true);

    if (action === 'ON') sounds.playPowerOn();
    else if (action === 'OFF') sounds.playPowerOff();
    else sounds.playModeChime();

    // Optimistic UI update
    setState((prev) => ({
      ...prev,
      led: action === 'ON' ? true : action === 'OFF' ? false : !prev.led,
      blink: action === 'BLINK' ? !prev.blink : false,
    }));

    try {
      const res = await fetch('/api/esp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch (err) {
      console.error('Lỗi gửi lệnh ESP32:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickRefresh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setLoading(true);
    setRefreshSuccess(false);
    sounds.playModeChime();
    await fetchStatus();
    setRefreshSuccess(true);
    setTimeout(() => setRefreshSuccess(false), 2000);
  };

  return (
    <div className="esp-quick-card">
      {/* Top Header Row */}
      <div className="esp-quick-header">
        <div className="esp-quick-title-area">
          <div className={`esp-quick-icon-box ${state.online ? 'online' : ''} ${state.led ? 'led-active' : ''}`}>
            <Cpu size={18} />
          </div>
          <div>
            <div className="esp-quick-name-row">
              <span className="esp-quick-title">ESP32 Smart Hub</span>
              <span className={`esp-quick-status-pill ${state.online ? 'online' : 'offline'}`}>
                <span className="esp-pulse-dot" />
                {state.online ? `Wi-Fi • ${state.ip || '192.168.1.46'}` : 'Ngoại tuyến'}
              </span>
              <span className={`esp-quick-led-tag ${state.led ? 'on' : 'off'} ${state.blink ? 'blink' : ''}`}>
                <Lightbulb size={12} />
                <span>{state.blink ? 'Blink' : state.led ? 'LED Bật' : 'LED Tắt'}</span>
              </span>
              {typeof state.temp === 'number' && state.temp > 0 ? (
                <span className="esp-quick-led-tag on" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', borderColor: 'rgba(245, 158, 11, 0.35)' }}>
                  <Thermometer size={12} />
                  <span>{state.temp.toFixed(1)}°C • {state.humidity?.toFixed(0)}%</span>
                </span>
              ) : null}
            </div>
            <p className="esp-quick-subtitle">
              Vi điều khiển ESP32-C3 Super Mini • GPIO 8 Đèn Led & Mở rộng Relay 220V
            </p>
          </div>
        </div>

        {/* View Details Navigation Button */}
        <button
          className="esp-quick-detail-btn"
          onClick={onNavigateToEsp}
          title="Mở bảng điều khiển chi tiết ESP32"
        >
          <span>Quản lý ESP32</span>
          <ChevronRight size={15} />
        </button>
      </div>

      {/* Quick Action Buttons Row */}
      <div className="esp-quick-actions-bar">
        {/* Button 1: Power / LED Toggle */}
        <button
          className={`esp-quick-btn esp-btn-toggle ${state.led ? 'active-power' : ''}`}
          onClick={() => sendAction(state.led ? 'OFF' : 'ON')}
          disabled={!state.online || actionLoading}
          title={state.led ? 'Tắt đèn LED (GPIO 8)' : 'Bật đèn LED (GPIO 8)'}
        >
          <Power size={15} />
          <span>{state.led ? 'Tắt Đèn' : 'Bật Đèn'}</span>
        </button>

        {/* Button 2: Blink Mode */}
        <button
          className={`esp-quick-btn esp-btn-blink ${state.blink ? 'active-blink' : ''}`}
          onClick={() => sendAction('BLINK')}
          disabled={!state.online || actionLoading}
          title="Chế độ nhấp nháy đèn báo hiệu (1 giây)"
        >
          <Zap size={14} />
          <span>{state.blink ? 'Đang Blink' : 'Nhấp Nháy'}</span>
        </button>

        {/* Button 3: Quick Toggle */}
        <button
          className="esp-quick-btn esp-btn-switch"
          onClick={() => sendAction('TOGGLE')}
          disabled={!state.online || actionLoading}
          title="Đảo trạng thái LED ngay lập tức"
        >
          <Lightbulb size={14} />
          <span>Đảo Đèn</span>
        </button>

        {/* Button 4: Quick Ping / Sync */}
        <button
          className="esp-quick-btn esp-btn-ping"
          onClick={handleQuickRefresh}
          disabled={loading}
          title="Kiểm tra kết nối và cập nhật trạng thái"
        >
          {refreshSuccess ? (
            <>
              <CheckCircle2 size={14} color="#10b981" />
              <span style={{ color: '#10b981' }}>OK</span>
            </>
          ) : (
            <>
              <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
              <span>Ping</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
