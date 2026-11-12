"use client";

import React from "react";
import {
  Sliders,
  ArrowUpDown,
  ArrowLeftRight,
  Leaf,
  Zap,
  Moon,
  Lightbulb,
} from "lucide-react";
import { ACState } from "@/types/ac";
import { sounds } from "@/utils/soundEffects";

interface AdvancedControlsProps {
  device: ACState;
  onUpdate: (updates: Partial<ACState>) => void;
}

export const AdvancedControls: React.FC<AdvancedControlsProps> = ({
  device,
  onUpdate,
}) => {
  const toggleVerticalSwing = () => {
    if (!device.power) return;
    onUpdate({ swingVertical: !device.swingVertical });
    sounds.playModeChime();
  };

  const toggleHorizontalSwing = () => {
    if (!device.power) return;
    onUpdate({ swingHorizontal: !device.swingHorizontal });
    sounds.playModeChime();
  };

  const toggleEco = () => {
    if (!device.power) return;
    const next = !device.eco;
    onUpdate({ eco: next, turbo: next ? false : device.turbo });
    sounds.playModeChime();
  };

  const toggleTurbo = () => {
    if (!device.power) return;
    const next = !device.turbo;
    onUpdate({ turbo: next, eco: next ? false : device.eco });
    sounds.playModeChime();
  };

  const toggleSleep = () => {
    if (!device.power) return;
    onUpdate({ sleep: !device.sleep });
    sounds.playModeChime();
  };

  const toggleDisplay = () => {
    onUpdate({ screenDisplay: !device.screenDisplay });
    sounds.playModeChime();
  };

  return (
    <div className="widget-card">
      <div className="widget-title">
        <Sliders size={18} color="#38bdf8" />
        <span>Tính Năng Mở Rộng & Đảo Gió</span>
      </div>

      <div className="toggle-grid">
        <button
          className={`feature-toggle-btn ${device.swingVertical ? "active" : ""}`}
          onClick={toggleVerticalSwing}
          disabled={!device.power}
        >
          <div className="feature-label">
            <ArrowUpDown size={16} />
            <span>Đảo Gió Lên / Xuống</span>
          </div>
          <span className="indicator-dot"></span>
        </button>

        <button
          className={`feature-toggle-btn ${device.swingHorizontal ? "active" : ""}`}
          onClick={toggleHorizontalSwing}
          disabled={!device.power}
        >
          <div className="feature-label">
            <ArrowLeftRight size={16} />
            <span>Đảo Gió Trái / Phải</span>
          </div>
          <span className="indicator-dot"></span>
        </button>

        <button
          className={`feature-toggle-btn ${device.eco ? "active" : ""}`}
          onClick={toggleEco}
          disabled={!device.power}
        >
          <div className="feature-label">
            <Leaf size={16} color={device.eco ? "#10b981" : "currentColor"} />
            <span>Eco Tiết Kiệm</span>
          </div>
          <span className="indicator-dot"></span>
        </button>

        <button
          className={`feature-toggle-btn ${device.turbo ? "active" : ""}`}
          onClick={toggleTurbo}
          disabled={!device.power}
        >
          <div className="feature-label">
            <Zap size={16} color={device.turbo ? "#f59e0b" : "currentColor"} />
            <span>Turbo Cực Đại</span>
          </div>
          <span className="indicator-dot"></span>
        </button>

        <button
          className={`feature-toggle-btn ${device.sleep ? "active" : ""}`}
          onClick={toggleSleep}
          disabled={!device.power}
        >
          <div className="feature-label">
            <Moon size={16} color={device.sleep ? "#a5b4fc" : "currentColor"} />
            <span>Chế Độ Ngủ Êm</span>
          </div>
          <span className="indicator-dot"></span>
        </button>

        <button
          className={`feature-toggle-btn ${device.screenDisplay ? "active" : ""}`}
          onClick={toggleDisplay}
        >
          <div className="feature-label">
            <Lightbulb
              size={16}
              color={device.screenDisplay ? "#fbbf24" : "currentColor"}
            />
            <span>Đèn LED Máy</span>
          </div>
          <span className="indicator-dot"></span>
        </button>
      </div>
    </div>
  );
};
