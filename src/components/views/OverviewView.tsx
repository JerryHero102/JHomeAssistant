"use client";

import React, { useState } from "react";
import {
  Power,
  ChevronRight,
  Plus,
  Minus,
  Sliders,
  Wifi,
  RefreshCw,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { ACState } from "@/types/ac";
import { ActiveView } from "@/types/home";
import { sounds } from "@/utils/soundEffects";
import { EspQuickWidget } from "@/components/EspQuickWidget";
import { EspState } from "@/lib/espService";

interface OverviewViewProps {
  devices: ACState[];
  onNavigate: (view: ActiveView) => void;
  onUpdateDevice: (updates: Partial<ACState>) => void;
  onSelectDevice: (id: string) => void;
  onRefreshDevices?: () => Promise<void>;
  espState?: EspState;
  onSendEspAction?: (action: "RELAY1_ON" | "RELAY1_OFF" | "RELAY2_ON" | "RELAY2_OFF") => Promise<void>;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  devices,
  onNavigate,
  onUpdateDevice,
  onSelectDevice,
  onRefreshDevices,
  espState,
  onSendEspAction,
}) => {
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshSuccess, setRefreshSuccess] = useState<boolean>(false);

  const primaryAC = devices[0];

  const handlePowerToggle = (device: ACState) => {
    const nextPower = !device.power;
    if (nextPower) sounds.playPowerOn();
    else sounds.playPowerOff();
    onUpdateDevice({ power: nextPower });
  };

  const handleTempAdjust = (delta: number) => {
    if (!primaryAC || !primaryAC.power) return;
    const nextTemp = Math.max(16, Math.min(31, primaryAC.targetTemp + delta));
    sounds.playTempAdjust(delta > 0);
    onUpdateDevice({ targetTemp: nextTemp });
  };

  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setRefreshSuccess(false);
    sounds.playModeChime();

    try {
      if (onRefreshDevices) {
        await onRefreshDevices();
      }
      setRefreshSuccess(true);
      setTimeout(() => setRefreshSuccess(false), 3000);
    } catch (err) {
      console.error("Lỗi khi làm mới dữ liệu từ Comfee:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!primaryAC) return null;

  return (
    <div className="overview-container">
      {/* Hero Card: Máy Lạnh Comfee Thật */}
      <div
        className={`overview-hero-card ${primaryAC.power ? "power-on" : "power-off"}`}
      >
        {/* Card Top Header */}
        <div className="overview-card-header">
          <div className="overview-title-group">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                flexWrap: "wrap",
              }}
            >
              {/* <div className="connection-pill">
                <Wifi size={12} />
                <span>WIFI LAN • 192.168.1.37</span>
              </div> */}

              {/* Quick Sync Button */}
              {/* {onRefreshDevices && (
                <button
                  className={`btn-overview-sync ${isRefreshing ? "loading" : ""}`}
                  onClick={handleManualRefresh}
                  disabled={isRefreshing}
                  title="Nhấn để tải lại trạng thái mới nhất từ máy lạnh Comfee"
                >
                  {refreshSuccess ? (
                    <>
                      <CheckCircle2 size={12} color="#10b981" />
                      <span style={{ color: "#10b981" }}>Đã đồng bộ</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw
                        size={12}
                        className={isRefreshing ? "spin-icon" : ""}
                      />
                      <span>{isRefreshing ? "Đang nạp..." : "Tải lại"}</span>
                    </>
                  )}
                </button>
              )} */}
            </div>

            <h2 className="overview-device-name">{primaryAC.name}</h2>
            <p className="overview-device-sub">
              {primaryAC.room}
            </p>
          </div>

          {/* Power Button */}
          <button
            className={`power-btn-main ${primaryAC.power ? "on cool" : ""}`}
            onClick={() => handlePowerToggle(primaryAC)}
            title={primaryAC.power ? "Tắt máy lạnh" : "Bật máy lạnh"}
          >
            <Power size={22} />
          </button>
        </div>

        {/* 3 Metrics Row */}
        <div className="overview-metrics-grid">
          <div className="metric-box">
            <div className="metric-label">TRONG PHÒNG</div>
            <div className="metric-value indoor">
              {primaryAC.indoorTemp.toFixed(1)}°
            </div>
          </div>

          <div className="metric-box target-box">
            <div className="metric-label">CÀI ĐẶT</div>
            <div
              className={`metric-value target ${primaryAC.power ? "on" : "off"}`}
            >
              {primaryAC.power ? `${primaryAC.targetTemp}°` : "--"}
            </div>
          </div>

          <div className="metric-box">
            <div className="metric-label">NGOÀI TRỜI</div>
            <div className="metric-value outdoor">
              {primaryAC.outdoorTemp.toFixed(1)}°
            </div>
          </div>
        </div>

        {/* Temperature Adjuster Controls */}
        <div className="overview-controls-bar">
          <div className="temp-stepper-group">
            <button
              className="temp-btn"
              onClick={() => handleTempAdjust(-1)}
              disabled={!primaryAC.power || primaryAC.targetTemp <= 16}
              title="Giảm 1°C"
            >
              <Minus size={18} />
            </button>

            <div className="temp-status-text">
              {primaryAC.power
                ? `${primaryAC.mode.toUpperCase()} • QUẠT ${primaryAC.fanSpeed.toUpperCase()}`
                : "Máy lạnh đang tắt"}
            </div>

            <button
              className="temp-btn"
              onClick={() => handleTempAdjust(1)}
              disabled={!primaryAC.power || primaryAC.targetTemp >= 31}
              title="Tăng 1°C"
            >
              <Plus size={18} />
            </button>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {/* <button
              className="detail-open-btn"
              onClick={() => {
                onSelectDevice(primaryAC.id);
                onNavigate('climate');
              }}
              title="Xem và cài đặt lịch hẹn giờ bật/tắt theo tuần"
              style={{ background: 'rgba(56, 189, 248, 0.12)', borderColor: 'rgba(56, 189, 248, 0.3)' }}
            >
              <Calendar size={15} color="#38bdf8" />
              <span>Lịch Hẹn Giờ</span>
            </button> */}

            <button
              className="detail-open-btn"
              onClick={() => {
                onSelectDevice(primaryAC.id);
                onNavigate("climate");
              }}
            >
              <Sliders size={16} />
              <span>Điều Khiển Đầy Đủ</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Mục Điều Khiển Nhanh ESP32-C3 Smart Hub (Tinh Gọn) */}
      <EspQuickWidget
        onNavigateToEsp={() => onNavigate("esp32")}
        espState={espState}
        onSendAction={onSendEspAction}
      />
    </div>
  );
};
