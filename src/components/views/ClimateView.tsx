"use client";

import React, { useState } from "react";
import { ACState } from "@/types/ac";
import { ThermostatDial } from "@/components/ThermostatDial";
import { ModeSelector } from "@/components/ModeSelector";
import { FanSpeedControl } from "@/components/FanSpeedControl";
import { AdvancedControls } from "@/components/AdvancedControls";
import { ScheduleManager } from "@/components/ScheduleManager";
import { Wind, Wifi, RefreshCw, CheckCircle2 } from "lucide-react";
import { sounds } from "@/utils/soundEffects";

interface ClimateViewProps {
  devices: ACState[];
  selectedId: string;
  onSelectId: (id: string) => void;
  onUpdateDevice: (updates: Partial<ACState>) => void;
  onOpenAddDevice: () => void;
  onRefreshDevices?: () => Promise<void>;
}

export const ClimateView: React.FC<ClimateViewProps> = ({
  devices,
  selectedId,
  onUpdateDevice,
  onRefreshDevices,
}) => {
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshSuccess, setRefreshSuccess] = useState<boolean>(false);

  const activeDevice = devices.find((d) => d.id === selectedId) || devices[0];

  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setRefreshSuccess(false);
    sounds.playModeChime();

    try {
      if (onRefreshDevices) {
        await onRefreshDevices();
      } else {
        const res = await fetch("/api/devices?force=true");
        await res.json();
      }
      setRefreshSuccess(true);
      setTimeout(() => setRefreshSuccess(false), 3500);
    } catch (err) {
      console.error("Lỗi khi làm mới dữ liệu từ Comfee:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!activeDevice) return null;

  return (
    <div className="climate-view-wrapper">
      {/* Device Header Banner */}
      <div className="device-banner-bar">
        <div className="device-banner-info">
          <div className="device-icon-box">
            <Wind size={20} />
          </div>
          <div>
            <h3 className="device-main-title">{activeDevice.name}</h3>
            <p className="device-main-sub">
              {activeDevice.room}
              {/* • {activeDevice.model} */}
            </p>
          </div>
        </div>

        <div className="device-banner-status">
          {/* LAN Status Pill */}
          {/* <span
            className="live-lan-pill"
            title="Kết nối trực tiếp Socket LAN Port 6444"
          >
            <Wifi size={13} />
            <span>192.168.1.37 (LAN Trực Tiếp)</span>
          </span> */}

          {/* Button Load Lại / Làm Mới Dữ Liệu Thực Tế */}
          <button
            className={`btn-refresh-ac ${isRefreshing ? "loading" : ""} ${refreshSuccess ? "success" : ""}`}
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            title="Nhấn để tải lại trạng thái mới nhất từ máy lạnh Comfee"
          >
            {refreshSuccess ? (
              <>
                <CheckCircle2 size={14} color="#10b981" />
                <span style={{ color: "#10b981" }}>Đã đồng bộ!</span>
              </>
            ) : (
              <>
                <RefreshCw
                  size={14}
                  className={isRefreshing ? "spin-icon" : ""}
                />
                <span>{isRefreshing ? "Đang nạp..." : "Đồng bộ"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Left Column: Thermostat Dial & Mode Selector */}
        <div className="climate-left-col">
          <ThermostatDial device={activeDevice} onUpdate={onUpdateDevice} />

          <ModeSelector device={activeDevice} onUpdate={onUpdateDevice} />
        </div>

        {/* Right Column: Fan Speed, Presets & Advanced Controls */}
        <div className="controls-column">
          <FanSpeedControl device={activeDevice} onUpdate={onUpdateDevice} />

          <AdvancedControls device={activeDevice} onUpdate={onUpdateDevice} />
        </div>
      </div>

      {/* Lịch Hẹn Giờ Mở/Tắt (Weekly Schedule Manager) */}
      <div style={{ marginTop: "1.5rem" }}>
        <ScheduleManager
          device={activeDevice}
          onUpdateDevice={onUpdateDevice}
        />
      </div>
    </div>
  );
};
