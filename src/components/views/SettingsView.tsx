"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { ConnectionType } from "@/types/ac";

interface SettingsViewProps {
  currentType: ConnectionType;
  onRefresh: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = () => {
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
      {/* Thông Số Kỹ Thuật Máy Lạnh Đang Hoạt Động */}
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
