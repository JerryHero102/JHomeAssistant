"use client";

import React from "react";
import {
  Power,
  Plus,
  Minus,
  Thermometer,
  Droplets,
  Snowflake,
  Flame,
  Droplet,
  Wind,
  Cpu,
} from "lucide-react";
import { ACState, ACMode } from "@/types/ac";
import { sounds } from "@/utils/soundEffects";

interface ThermostatDialProps {
  device: ACState;
  onUpdate: (updates: Partial<ACState>) => void;
}

export const ThermostatDial: React.FC<ThermostatDialProps> = ({
  device,
  onUpdate,
}) => {
  const minTemp = 16;
  const maxTemp = 31;

  const currentTemp = device.targetTemp;
  const tempPercent = Math.max(
    0,
    Math.min(1, (currentTemp - minTemp) / (maxTemp - minTemp)),
  );

  // SVG circular arc calculations
  const radius = 135;
  const strokeWidth = 12;
  const circumference = 2 * Math.PI * radius;
  // We use 75% of the circle (270 deg) for the arc
  const arcLength = circumference * 0.75;
  const strokeDashoffset = arcLength - tempPercent * arcLength;

  const handlePowerToggle = () => {
    const newPower = !device.power;
    if (newPower) {
      sounds.playPowerOn();
    } else {
      sounds.playPowerOff();
    }
    onUpdate({ power: newPower });
  };

  const handleTempChange = (delta: number) => {
    if (!device.power) return;
    const next = Math.max(minTemp, Math.min(maxTemp, currentTemp + delta));
    if (next !== currentTemp) {
      sounds.playTempAdjust(delta > 0);
      onUpdate({ targetTemp: next });
    }
  };

  const getModeIcon = (mode: ACMode) => {
    switch (mode) {
      case "cool":
        return <Snowflake size={16} color="#38bdf8" />;
      case "heat":
        return <Flame size={16} color="#fb923c" />;
      case "dry":
        return <Droplet size={16} color="#2dd4bf" />;
      case "fan":
        return <Wind size={16} color="#a5b4fc" />;
      case "auto":
        return <Cpu size={16} color="#34d399" />;
    }
  };

  const getModeLabelVi = (mode: ACMode) => {
    switch (mode) {
      case "cool":
        return "Làm Lạnh (Cool)";
      case "heat":
        return "Sưởi Ấm (Heat)";
      case "dry":
        return "Hút Ẩm (Dry)";
      case "fan":
        return "Quạt Gió (Fan)";
      case "auto":
        return "Tự Động (Auto)";
    }
  };

  return (
    <div
      className={`thermostat-card ${device.power ? `mode-${device.mode}` : "mode-off"}`}
    >
      {/* SVG Linear Gradients Definition */}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="coolGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <linearGradient id="heatGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ea580c" />
            <stop offset="100%" stopColor="#fb923c" />
          </linearGradient>
          <linearGradient id="dryGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#2dd4bf" />
          </linearGradient>
          <linearGradient id="fanGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#a5b4fc" />
          </linearGradient>
        </defs>
      </svg>

      <div className="card-header-bar">
        <div className="device-title-area">
          <h2>{device.name}</h2>
          <p>
            {device.room}
            {/* • {device.model} */}
          </p>
        </div>

        <button
          className={`power-btn-main ${device.power ? `on ${device.mode}` : ""}`}
          onClick={handlePowerToggle}
          title={device.power ? "Bấm để Tắt máy lạnh" : "Bấm để Bật máy lạnh"}
        >
          <Power size={24} />
        </button>
      </div>

      {/* Thermostat Dial Ring */}
      <div className="dial-wrapper">
        <svg className="dial-svg" viewBox="0 0 320 320">
          <circle
            className="dial-track"
            cx="160"
            cy="160"
            r={radius}
            strokeDasharray={`${arcLength} ${circumference}`}
            transform="rotate(135 160 160)"
          />
          <circle
            className={`dial-progress ${device.power ? device.mode : "off"}`}
            cx="160"
            cy="160"
            r={radius}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={device.power ? strokeDashoffset : arcLength}
            transform="rotate(135 160 160)"
          />
        </svg>

        <div className="dial-content">
          <div className="dial-mode-badge">
            {device.power ? (
              <>
                {getModeIcon(device.mode)}
                <span>{getModeLabelVi(device.mode)}</span>
              </>
            ) : (
              <span>Đang Tắt (Standby)</span>
            )}
          </div>

          <div className="dial-temp-main">
            <span>{device.power ? currentTemp : "--"}</span>
            <span className="dial-temp-unit">°C</span>
          </div>

          <div className="dial-ambient-info">
            <span title="Nhiệt độ phòng hiện tại">
              <Thermometer size={14} color="#38bdf8" />
              Trong phòng: <strong>{device.indoorTemp.toFixed(1)}°C</strong>
            </span>
            <span title="Độ ẩm phòng">
              <Droplets size={14} color="#2dd4bf" />
              <strong>{device.indoorHumidity}%</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Plus / Minus Temperature Steppers */}
      <div className="temp-adjust-buttons">
        <button
          className="temp-btn"
          onClick={() => handleTempChange(-1)}
          disabled={!device.power || currentTemp <= minTemp}
          title="Giảm 1°C"
        >
          <Minus size={22} />
        </button>

        <span
          style={{
            fontSize: "0.85rem",
            color: "var(--text-secondary)",
            fontWeight: 600,
          }}
        >
          {device.power
            ? `${minTemp}°C - ${maxTemp}°C`
            : "Bật nguồn để điều chỉnh"}
        </span>

        <button
          className="temp-btn"
          onClick={() => handleTempChange(1)}
          disabled={!device.power || currentTemp >= maxTemp}
          title="Tăng 1°C"
        >
          <Plus size={22} />
        </button>
      </div>
    </div>
  );
};
