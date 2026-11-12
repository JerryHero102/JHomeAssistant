"use client";

import React from "react";
import { Fan } from "lucide-react";
import { ACState, FanSpeed } from "@/types/ac";
import { sounds } from "@/utils/soundEffects";

interface FanSpeedControlProps {
  device: ACState;
  onUpdate: (updates: Partial<ACState>) => void;
}

export const FanSpeedControl: React.FC<FanSpeedControlProps> = ({
  device,
  onUpdate,
}) => {
  const speeds: { id: FanSpeed; label: string; iconLabel: string }[] = [
    { id: "auto", label: "Auto", iconLabel: "Tự động" },
    { id: "silent", label: "Êm Ái", iconLabel: "Quiet" },
    { id: "low", label: "Thấp", iconLabel: "20%" },
    { id: "medium", label: "Vừa", iconLabel: "50%" },
    { id: "high", label: "Mạnh", iconLabel: "80%" },
    { id: "turbo", label: "Turbo", iconLabel: "100%" },
  ];

  const handleSetSpeed = (speed: FanSpeed) => {
    if (!device.power) return;
    onUpdate({ fanSpeed: speed });
    sounds.playModeChime();
  };

  return (
    <div className="widget-card">
      <div className="widget-title">
        <Fan size={18} color="#818cf8" />
        <span>Tốc Độ Quạt</span>
      </div>

      <div className="fan-speed-selector">
        {speeds.map((s) => {
          const isActive = device.power && device.fanSpeed === s.id;
          return (
            <button
              key={s.id}
              className={`fan-step-btn ${isActive ? "active" : ""}`}
              onClick={() => handleSetSpeed(s.id)}
              disabled={!device.power}
              title={`${s.label} (${s.iconLabel})`}
            >
              <div>{s.label}</div>
              <div
                style={{ fontSize: "0.65rem", opacity: 0.75, marginTop: "2px" }}
              >
                {s.iconLabel}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
