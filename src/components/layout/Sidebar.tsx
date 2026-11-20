"use client";

import React from "react";
import {
  LayoutDashboard,
  Wind,
  Settings,
  LogOut,
  Server,
  Cpu,
} from "lucide-react";
import { ActiveView } from "@/types/home";
import { ConnectionType } from "@/types/ac";
import { JLogo } from "@/components/brand/JLogo";

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  connectionType: ConnectionType;
  climateOnCount: number;
  espOnline?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  onCloseMobile,
  climateOnCount,
  espOnline,
}) => {
  const navItems: {
    id: ActiveView;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }[] = [
    {
      id: "overview",
      label: "Tổng Quan Nhà",
      icon: <LayoutDashboard size={19} />,
    },
    {
      id: "climate",
      label: "Máy Lạnh Comfee",
      icon: <Wind size={19} />,
      badge: climateOnCount > 0 ? `${climateOnCount} Bật` : "Tắt",
    },
    {
      id: "esp32",
      label: "ESP32",
      icon: <Cpu size={19} />,
      badge: espOnline ? "Online" : undefined,
    },
    { id: "system", label: "Theo dõi Server", icon: <Server size={19} /> },
    { id: "settings", label: "Cài Đặt Kết Nối", icon: <Settings size={19} /> },
  ];

  const handleNavClick = (id: ActiveView) => {
    onSelectView(id);
    onCloseMobile();
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } catch {
      window.location.href = "/login";
    }
  };

  return (
    <aside className="app-sidebar">
      <div className="sidebar-header">
        <div className="brand-icon-box">
          <JLogo size={24} />
        </div>
        <div className="brand-titles">
          <h2>Hệ Sinh Thái J</h2>
          <span>Jerry Smart Ecosystem</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section-title">Danh Mục Quản Lý</div>

        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item-btn ${isActive ? "active" : ""}`}
              onClick={() => handleNavClick(item.id)}
            >
              <div className="nav-item-left">
                {item.icon}
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className="nav-badge"
                  style={{
                    color:
                      item.id === "climate"
                        ? climateOnCount > 0
                          ? "#38bdf8"
                          : "var(--text-muted)"
                        : item.id === "esp32"
                          ? "#10b981"
                          : "var(--text-muted)",
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button
          className="nav-item-btn"
          onClick={handleLogout}
          style={{ color: "#ef4444" }}
          title="Đăng xuất khỏi hệ thống"
        >
          <div className="nav-item-left">
            <LogOut size={18} />
            <span>Đăng Xuất</span>
          </div>
        </button>
      </div>
    </aside>
  );
};
