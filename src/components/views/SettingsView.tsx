"use client";

import React, { useState } from "react";
import {
  Smartphone,
  Globe,
  Wifi,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ConnectionType } from "@/types/ac";

interface SettingsViewProps {
  currentType: ConnectionType;
  onRefresh: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentType,
  onRefresh,
}) => {
  const [copiedRemote, setCopiedRemote] = useState(false);
  const [copiedLan, setCopiedLan] = useState(false);

  const remoteUrl = "https://homeserver.mvankhanh.id.vn";
  const lanUrl = "http://192.168.1.26:3000";

  const handleCopy = (text: string, isRemote: boolean) => {
    navigator.clipboard.writeText(text);
    if (isRemote) {
      setCopiedRemote(true);
      setTimeout(() => setCopiedRemote(false), 2000);
    } else {
      setCopiedLan(true);
      setTimeout(() => setCopiedLan(false), 2000);
    }
  };

  return (
    <div
      style={{
        maxWidth: "960px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "1.75rem",
      }}
    >
      {/* 1. Remote & Mobile Live Access Section */}
      <div
        className="widget-card"
        style={{
          border: "1px solid rgba(14, 165, 233, 0.3)",
          background:
            "linear-gradient(135deg, rgba(14, 165, 233, 0.08) 0%, rgba(20, 28, 46, 0.95) 100%)",
          padding: "2rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            marginBottom: "0.5rem",
          }}
        >
          <div
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "var(--radius-sm)",
              background: "rgba(14, 165, 233, 0.2)",
              color: "#38bdf8",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Smartphone size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: "1.35rem", fontWeight: 800 }}>
              Sử Dụng Trên Điện Thoại & Điều Khiển Từ Xa
            </h2>
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
              Truy cập bảng điều khiển từ bất kỳ đâu qua 4G/5G hoặc sóng WiFi
              trong nhà
            </p>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "1.25rem",
            marginTop: "1.5rem",
          }}
        >
          {/* Card A: Từ Xa (4G/5G/Internet) */}
          <div
            style={{
              background: "rgba(0, 0, 0, 0.35)",
              border: "1px solid rgba(56, 189, 248, 0.3)",
              borderRadius: "var(--radius-md)",
              padding: "1.25rem",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.6rem",
                }}
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    fontWeight: 700,
                    color: "#38bdf8",
                    fontSize: "0.9rem",
                  }}
                >
                  <Globe size={16} />
                  <span>Từ Xa (4G / 5G / Toàn Cầu)</span>
                </span>
                <span
                  style={{
                    fontSize: "0.7rem",
                    padding: "0.15rem 0.5rem",
                    borderRadius: "10px",
                    background: "rgba(16, 185, 129, 0.15)",
                    color: "#34d399",
                    fontWeight: 700,
                  }}
                >
                  HTTPS BẢO MẬT
                </span>
              </div>
              <p
                style={{
                  fontSize: "0.8rem",
                  color: "var(--text-secondary)",
                  lineHeight: "1.4",
                }}
              >
                Đường link Cloudflare Tunnel mã hóa an toàn, mở được trên mọi
                điện thoại khi ở ngoài đường.
              </p>
              <div
                style={{
                  background: "rgba(15, 23, 42, 0.8)",
                  padding: "0.6rem 0.75rem",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.78rem",
                  fontFamily: "var(--font-mono)",
                  color: "#93c5fd",
                  marginTop: "0.75rem",
                  wordBreak: "break-all",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {remoteUrl}
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
              <button
                className="device-tab active"
                style={{ flex: 1, padding: "0.5rem", fontSize: "0.8rem" }}
                onClick={() => handleCopy(remoteUrl, true)}
              >
                {copiedRemote ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedRemote ? "Đã Sao Chép!" : "Sao Chép Link"}</span>
              </button>
              <a
                href={remoteUrl}
                target="_blank"
                rel="noreferrer"
                className="device-tab"
                style={{
                  padding: "0.5rem 0.75rem",
                  fontSize: "0.8rem",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <ExternalLink size={14} />
              </a>
            </div>
          </div>

          {/* Card B: Trong Nhà (WiFi Cùng Nhà) */}
          <div
            style={{
              background: "rgba(0, 0, 0, 0.35)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-md)",
              padding: "1.25rem",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.6rem",
                }}
              >
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    fontWeight: 700,
                    color: "#f59e0b",
                    fontSize: "0.9rem",
                  }}
                >
                  <Wifi size={16} />
                  <span>Trong Nhà (WiFi Nội Bộ)</span>
                </span>
                <span
                  style={{
                    fontSize: "0.7rem",
                    padding: "0.15rem 0.5rem",
                    borderRadius: "10px",
                    background: "rgba(56, 189, 248, 0.15)",
                    color: "#38bdf8",
                    fontWeight: 700,
                  }}
                >
                  TỐC ĐỘ CAO &lt;5ms
                </span>
              </div>
              <p
                style={{
                  fontSize: "0.8rem",
                  color: "var(--text-secondary)",
                  lineHeight: "1.4",
                }}
              >
                Địa chỉ IP nội bộ của máy chủ trong mạng WiFi gia đình.
              </p>
              <div
                style={{
                  background: "rgba(15, 23, 42, 0.8)",
                  padding: "0.6rem 0.75rem",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.78rem",
                  fontFamily: "var(--font-mono)",
                  color: "#fde68a",
                  marginTop: "0.75rem",
                  wordBreak: "break-all",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {lanUrl}
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
              <button
                className="device-tab"
                style={{ flex: 1, padding: "0.5rem", fontSize: "0.8rem" }}
                onClick={() => handleCopy(lanUrl, false)}
              >
                {copiedLan ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLan ? "Đã Sao Chép!" : "Sao Chép Link"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* QR Code & Mobile App Installation Tips */}
        <div
          style={{
            marginTop: "1.5rem",
            padding: "1.25rem",
            borderRadius: "var(--radius-md)",
            background: "rgba(0, 0, 0, 0.25)",
            border: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            gap: "1.5rem",
            flexWrap: "wrap",
          }}
        >
          {/* QR Code */}
          <div
            style={{
              background: "#ffffff",
              padding: "8px",
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(remoteUrl)}`}
              alt="QR Code Truy Cập Từ Xa"
              style={{ width: "130px", height: "130px", display: "block" }}
            />
          </div>

          <div style={{ flex: 1, minWidth: "240px" }}>
            <h4
              style={{
                fontSize: "0.95rem",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                color: "var(--text-primary)",
              }}
            >
              <Sparkles size={16} color="#38bdf8" />
              <span>Cài đặt như một App trên điện thoại (PWA):</span>
            </h4>
            <ul
              style={{
                fontSize: "0.82rem",
                color: "var(--text-secondary)",
                marginTop: "0.5rem",
                lineHeight: "1.6",
                paddingLeft: "1.2rem",
              }}
            >
              <li>
                <strong>Trên iPhone (Safari):</strong> Mở link ➔ Bấm nút{" "}
                <strong>
                  Chia sẻ (Share <span style={{ fontSize: "0.9rem" }}>⎋</span>)
                </strong>{" "}
                ➔ Chọn{" "}
                <strong>
                  &quot;Thêm vào MH chính&quot; (Add to Home Screen)
                </strong>
                .
              </li>
              <li>
                <strong>Trên Android (Chrome):</strong> Mở link ➔ Bấm dấu{" "}
                <strong>3 chấm (⋮)</strong> ở góc trên ➔ Chọn{" "}
                <strong>
                  &quot;Cài đặt ứng dụng&quot; / &quot;Thêm vào màn hình
                  chính&quot;
                </strong>
                .
              </li>
              <li>
                App sẽ xuất hiện ngoài màn hình điện thoại với biểu tượng riêng,
                bấm vào là điều khiển máy lạnh toàn màn hình cực đẹp!
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* 2. Device Hardware & Protocol Info */}
      <div className="widget-card">
        <div className="widget-title">
          <ShieldCheck size={18} color="#10b981" />
          <span>Thông Số Kỹ Thuật Máy Lạnh Đang Hoạt Động</span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "1rem",
          }}
        >
          <div className="info-stat-box">
            <span className="info-stat-label">Địa chỉ IP Máy Lạnh</span>
            <span className="info-stat-value" style={{ color: "#38bdf8" }}>
              192.168.1.37:6444
            </span>
          </div>

          <div className="info-stat-box">
            <span className="info-stat-label">Mã Thiết Bị (Appliance ID)</span>
            <span className="info-stat-value">150633093485098</span>
          </div>

          <div className="info-stat-box">
            <span className="info-stat-label">Giao Thức Kết Nối</span>
            <span className="info-stat-value" style={{ color: "#34d399" }}>
              Midea Local LAN v3 (0xAC)
            </span>
          </div>

          <div className="info-stat-box">
            <span className="info-stat-label">Độ Trễ Phản Hồi</span>
            <span className="info-stat-value" style={{ color: "#34d399" }}>
              &lt; 50ms (Tức thì)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
