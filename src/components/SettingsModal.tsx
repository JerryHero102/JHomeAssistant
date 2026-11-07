'use client';

import React, { useState } from 'react';
import { X, Cloud, Home, Sparkles, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { ConnectionType } from '@/types/ac';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentType: ConnectionType;
  onConnectSuccess: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentType,
  onConnectSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'midea' | 'ha' | 'demo'>('midea');
  const [loading, setLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Midea / SmartHome Cloud form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [appType, setAppType] = useState<'MSmartHome' | 'SmartHome' | 'NetHome Plus'>('MSmartHome');

  // Home Assistant form state
  const [haUrl, setHaUrl] = useState('http://homeassistant.local:8123');
  const [haToken, setHaToken] = useState('');
  const [haEntityId, setHaEntityId] = useState('climate.comfee_ac');

  if (!isOpen) return null;

  const handleConnectMidea = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/cloud/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'midea_cloud',
          email: email.trim(),
          password: password,
          appType: appType,
        }),
      });
      const data = await res.json();

      if (data.success) {
        setFeedback({ type: 'success', message: data.message });
        setTimeout(() => {
          onConnectSuccess();
          onClose();
        }, 1200);
      } else {
        setFeedback({ type: 'error', message: data.message });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Lỗi mạng khi gửi yêu cầu kết nối tới máy chủ SmartHome.' });
    } finally {
      setLoading(false);
    }
  };

  const handleConnectHA = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/cloud/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'home_assistant',
          haUrl,
          haToken,
          haEntityId,
        }),
      });
      const data = await res.json();

      if (data.success) {
        setFeedback({ type: 'success', message: data.message });
        setTimeout(() => {
          onConnectSuccess();
          onClose();
        }, 1200);
      } else {
        setFeedback({ type: 'error', message: data.message });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Lỗi kết nối tới Home Assistant.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchToDemo = async () => {
    setLoading(true);
    try {
      await fetch('/api/cloud/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'demo' }),
      });
      setFeedback({ type: 'success', message: 'Đã chuyển sang Chế độ Mô phỏng Demo với các phòng mẫu!' });
      setTimeout(() => {
        onConnectSuccess();
        onClose();
      }, 1000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Cài Đặt Kết Nối Máy Lạnh Thật</div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="tabs-nav">
          <button
            className={`tab-nav-btn ${activeTab === 'midea' ? 'active' : ''}`}
            onClick={() => { setActiveTab('midea'); setFeedback(null); }}
          >
            <Cloud size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
            App SmartHome (Midea)
          </button>
          <button
            className={`tab-nav-btn ${activeTab === 'ha' ? 'active' : ''}`}
            onClick={() => { setActiveTab('ha'); setFeedback(null); }}
          >
            <Home size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
            Home Assistant
          </button>
          <button
            className={`tab-nav-btn ${activeTab === 'demo' ? 'active' : ''}`}
            onClick={() => { setActiveTab('demo'); setFeedback(null); }}
          >
            <Sparkles size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
            Mô Phỏng Demo
          </button>
        </div>

        {feedback && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-md)',
              marginBottom: '1rem',
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: feedback.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: feedback.type === 'success' ? '#34d399' : '#f87171',
              border: `1px solid ${feedback.type === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
            }}
          >
            {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Tab 1: SmartHome App (com.midea.ai.overseas) */}
        {activeTab === 'midea' && (
          <form onSubmit={handleConnectMidea}>
            <div className="form-group">
              <label>Ứng Dụng Đang Dùng</label>
              <select
                className="form-select"
                value={appType}
                onChange={(e) => setAppType(e.target.value as typeof appType)}
              >
                <option value="MSmartHome">SmartHome / MSmartHome (com.midea.ai.overseas)</option>
                <option value="NetHome Plus">NetHome Plus (App Comfee cũ)</option>
                <option value="SmartHome">SmartHome Global</option>
              </select>
            </div>

            <div className="form-group">
              <label>Email Đăng Nhập Trên App SmartHome</label>
              <input
                type="email"
                className="form-input"
                placeholder="Email bạn dùng đăng ký trên app SmartHome"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Mật Khẩu App SmartHome</label>
              <input
                type="password"
                className="form-input"
                placeholder="Mật khẩu tài khoản SmartHome"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                  <Loader2 size={16} className="animate-spin" /> Đang đăng nhập máy chủ SmartHome...
                </span>
              ) : (
                'Đăng Nhập & Đồng Bộ Máy Lạnh Thật'
              )}
            </button>

            <div className="notice-box">
              📱 <strong>Cách hoạt động:</strong> Ứng dụng của bạn (<code>com.midea.ai.overseas</code>) thuộc hệ sinh thái Cloud của Midea Group (công ty mẹ của Comfee). Sau khi bạn nhập Email và Mật khẩu, Website sẽ tự động xác thực với máy chủ Midea Cloud, quét danh sách máy lạnh Comfee đang gán trong nhà bạn và gửi lệnh điều khiển trực tiếp!
            </div>
          </form>
        )}

        {/* Tab 2: Home Assistant */}
        {activeTab === 'ha' && (
          <form onSubmit={handleConnectHA}>
            <div className="form-group">
              <label>Home Assistant Base URL</label>
              <input
                type="text"
                className="form-input"
                placeholder="http://homeassistant.local:8123"
                value={haUrl}
                onChange={(e) => setHaUrl(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Long-Lived Access Token</label>
              <input
                type="password"
                className="form-input"
                placeholder="Token từ Home Assistant"
                value={haToken}
                onChange={(e) => setHaToken(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Entity ID Máy Lạnh (Climate)</label>
              <input
                type="text"
                className="form-input"
                placeholder="climate.comfee_ac"
                value={haEntityId}
                onChange={(e) => setHaEntityId(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                  <Loader2 size={16} className="animate-spin" /> Đang kết nối...
                </span>
              ) : (
                'Kết Nối Với Home Assistant'
              )}
            </button>
          </form>
        )}

        {/* Tab 3: Demo */}
        {activeTab === 'demo' && (
          <div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '1rem' }}>
              Chế độ Mô Phỏng (Simulator) dùng để kiểm thử toàn bộ giao diện và phản hồi vật lý nhiệt độ.
            </p>

            <button
              type="button"
              className="btn-primary"
              onClick={handleSwitchToDemo}
              disabled={loading || currentType === 'demo'}
            >
              {currentType === 'demo' ? 'Đang ở Chế độ Mô phỏng' : 'Kích Hoạt Chế Độ Mô Phỏng (Demo)'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
