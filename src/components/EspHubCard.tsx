'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Cpu,
  Power,
  Zap,
  Wifi,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Lightbulb,
  ShieldCheck,
} from 'lucide-react';
import { sounds } from '@/utils/soundEffects';
import { EspState } from '@/lib/espService';

export const EspHubCard: React.FC = () => {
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

    // Optimistic UI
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

  const handleManualRefresh = async () => {
    setLoading(true);
    setRefreshSuccess(false);
    sounds.playModeChime();
    await fetchStatus();
    setRefreshSuccess(true);
    setTimeout(() => setRefreshSuccess(false), 2500);
  };

  const isWifi = state.transport === 'wifi_lan';

  return (
    <div
      className="widget-card esp-hub-card"
      style={{
        marginTop: '1.25rem',
        position: 'relative',
        overflow: 'hidden',
        border: state.led
          ? '1px solid rgba(56, 189, 248, 0.4)'
          : '1px solid var(--border-subtle)',
        boxShadow: state.led
          ? '0 8px 30px rgba(56, 189, 248, 0.12)'
          : 'var(--shadow-card)',
        transition: 'all 0.3s ease',
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.8rem',
          marginBottom: '1.2rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: state.online
                ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.2), rgba(16, 185, 129, 0.2))'
                : 'rgba(255, 255, 255, 0.05)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `1px solid ${state.online ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.1)'}`,
            }}
          >
            <Cpu size={20} color={state.online ? '#38bdf8' : 'var(--text-muted)'} />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                ESP32-C3 Super Mini Hub
              </h3>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '2px 8px',
                  borderRadius: '20px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  background: state.online ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                  color: state.online ? '#10b981' : '#ef4444',
                  border: `1px solid ${state.online ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    backgroundColor: state.online ? '#10b981' : '#ef4444',
                    animation: state.online ? 'pulse 2s infinite' : 'none',
                  }}
                />
                {state.online ? (isWifi ? 'WIFI KHÔNG DÂY' : 'USB SERIAL') : 'NGOẠI TUYẾN'}
              </span>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
              {isWifi
                ? `Kết nối không dây qua Wi-Fi (${state.ip || '192.168.1.46'}) • Bảo mật API Token`
                : `Điều khiển trực tiếp qua cổng ${state.port} • Tốc độ 115200 baud`}
            </p>
          </div>
        </div>

        {/* Refresh button */}
        <button
          onClick={handleManualRefresh}
          disabled={loading}
          style={{
            padding: '6px 12px',
            fontSize: '0.75rem',
            borderRadius: '8px',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            cursor: 'pointer',
          }}
          title="Làm mới trạng thái ESP32"
        >
          {refreshSuccess ? (
            <>
              <CheckCircle2 size={13} color="#10b981" />
              <span style={{ color: "#10b981" }}>Đã đồng bộ</span>
            </>
          ) : (
            <>
              <RefreshCw size={13} className={loading ? 'spin-icon' : ''} />
              <span>Kiểm tra kết nối</span>
            </>
          )}
        </button>
      </div>

      {/* Main Interactive Controls Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem',
          marginBottom: '1rem',
        }}
      >
        {/* LED Control Card */}
        <div
          style={{
            background: 'rgba(0, 0, 0, 0.25)',
            borderRadius: '12px',
            padding: '1.1rem',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: state.led ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.3s ease',
                }}
              >
                <Lightbulb size={18} color={state.led ? '#38bdf8' : 'var(--text-muted)'} />
              </div>
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Đèn LED Xanh (GPIO 8)
                </div>
                <div style={{ fontSize: '0.75rem', color: state.led ? '#38bdf8' : 'var(--text-muted)' }}>
                  {state.blink ? 'ĐANG NHẤP NHÁY' : state.led ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                </div>
              </div>
            </div>

            {/* Glowing Status Dot */}
            <div
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '50%',
                background: state.led ? '#38bdf8' : 'rgba(255, 255, 255, 0.15)',
                boxShadow: state.led ? '0 0 12px #38bdf8' : 'none',
                transition: 'all 0.3s ease',
              }}
            />
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
            <button
              onClick={() => sendAction(state.led ? 'OFF' : 'ON')}
              disabled={!state.online || actionLoading}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: 700,
                border: 'none',
                cursor: state.online ? 'pointer' : 'not-allowed',
                background: state.led
                  ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                  : 'linear-gradient(135deg, #0284c7, #0369a1)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                boxShadow: state.led
                  ? '0 4px 14px rgba(239, 68, 68, 0.3)'
                  : '0 4px 14px rgba(2, 132, 199, 0.3)',
                transition: 'all 0.2s ease',
              }}
            >
              <Power size={15} />
              <span>{state.led ? 'TẮT ĐÈN' : 'BẬT ĐÈN'}</span>
            </button>

            <button
              onClick={() => sendAction('BLINK')}
              disabled={!state.online || actionLoading}
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.85rem',
                fontWeight: 600,
                background: state.blink ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                border: `1px solid ${state.blink ? '#f59e0b' : 'var(--border-subtle)'}`,
                color: state.blink ? '#f59e0b' : 'var(--text-secondary)',
                cursor: state.online ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
              title="Chế độ nhấp nháy đèn báo"
            >
              <Zap size={14} />
              <span>Blink</span>
            </button>
          </div>
        </div>

        {/* Relay Expansion Info */}
        <div
          style={{
            background: 'rgba(0, 0, 0, 0.25)',
            borderRadius: '12px',
            padding: '1.1rem',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <Sparkles size={16} color="#10b981" />
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                Cổng Mở Rộng Thiết Bị 220V
              </span>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0, lineHeight: '1.45' }}>
              Mạch đang hoạt động độc lập qua sóng Wi-Fi. Bạn có thể cắm mạch vào bất kỳ củ sạc nào trong nhà để kích mở Rơ-le 220V cho Đèn/Quạt.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: '0.75rem',
              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
              marginTop: '0.75rem',
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
            }}
          >
            <span>GPIO khả dụng: <strong>8 chân</strong></span>
            <span style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ShieldCheck size={13} color="#10b981" />
              Bảo mật Token nội bộ
            </span>
          </div>
        </div>
      </div>

      {/* Hardware Telemetry Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '0.75rem',
          padding: '0.85rem',
          background: 'rgba(255, 255, 255, 0.02)',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.04)',
        }}
      >
        <div style={{ fontSize: '0.75rem' }}>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Kênh Kết Nối</span>
          <span style={{ fontWeight: 600, color: state.online ? '#38bdf8' : 'var(--text-secondary)' }}>
            {isWifi ? `Wi-Fi (${state.ip || '192.168.1.46'})` : `${state.port}`}
          </span>
        </div>

        <div style={{ fontSize: '0.75rem' }}>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Vi Điều Khiển</span>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {state.chip} (RISC-V 160MHz)
          </span>
        </div>

        <div style={{ fontSize: '0.75rem' }}>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Mạng Wi-Fi Kết Nối</span>
          <span style={{ fontWeight: 600, color: '#10b981', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <Wifi size={12} />
            {state.ssid || 'Jerry'} {state.rssi ? `(${state.rssi} dBm)` : ''}
          </span>
        </div>

        <div style={{ fontSize: '0.75rem' }}>
          <span style={{ color: 'var(--text-muted)', display: 'block' }}>Thời Gian Hoạt Động</span>
          <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
            {state.uptime} giây
          </span>
        </div>
      </div>
    </div>
  );
};
