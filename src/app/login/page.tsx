'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Home,
  CheckCircle2,
  Lock,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Vui lòng nhập Khóa Quản Trị (Master Key).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: password.trim(),
        }),
      });

      const data = await res.json();

      if (data.success) {
        setSuccess('Mở khóa thành công! Đang chuyển hướng vào hệ thống...');
        setTimeout(() => {
          router.push('/');
          router.refresh();
        }, 500);
      } else {
        setError(data.message || 'Khóa Quản Trị không chính xác.');
      }
    } catch {
      setError('Không thể kết nối tới máy chủ. Vui lòng kiểm tra lại dịch vụ!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-wrapper">
      <div className="login-card">
        {/* Brand Header */}
        <div className="login-brand-header">
          <div className="login-brand-icon">
            <Home size={28} />
          </div>
          <h1 className="login-brand-title">Server Home Assistant</h1>
          <p className="login-brand-sub">Hệ Thống Nhà Thông Minh • Xác Thực Khóa Quản Trị</p>
        </div>

        {/* Alerts */}
        {error && (
          <div className="login-alert error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="login-alert success">
            <CheckCircle2 size={18} />
            <span>{success}</span>
          </div>
        )}

        {/* Master Password Login Form */}
        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-input-group">
            <label htmlFor="master-key">Mật Khẩu Quản Trị (Master Key)</label>
            <div className="input-with-icon">
              <KeyRound size={18} className="input-icon" />
              <input
                id="master-key"
                type={showPassword ? 'text' : 'password'}
                placeholder="Nhập khóa quản trị hệ thống..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                autoFocus
                disabled={loading}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? 'Ẩn mật khẩu' : 'Xem mật khẩu'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="login-submit-btn"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="spin-icon" />
                <span>Đang Xác Thực Khóa...</span>
              </>
            ) : (
              <>
                <Lock size={18} />
                <span>Mở Khóa Hệ Thống</span>
              </>
            )}
          </button>
        </form>

        {/* Security Notice */}
        <div className="login-security-notice" style={{ flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <ShieldCheck size={16} color="#10b981" />
            <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
              Bảo Mật Tuyệt Đối • Mã Hóa JWT • Chống Brute-force
            </span>
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            Hệ thống đã khóa hoàn toàn tính năng tạo tài khoản và đặt lại mật khẩu mới.
          </span>
        </div>
      </div>
    </div>
  );
}
