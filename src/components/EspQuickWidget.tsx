"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Cpu,
  Power,
  ChevronRight,
  Lightbulb,
  Thermometer,
} from "lucide-react";
import { sounds } from "@/utils/soundEffects";
import { EspState } from "@/lib/espService";

interface EspQuickWidgetProps {
  onNavigateToEsp: () => void;
}

export const EspQuickWidget: React.FC<EspQuickWidgetProps> = ({
  onNavigateToEsp,
}) => {
  const [state, setState] = useState<EspState>({
    online: false,
    led: false,
    blink: false,
    chip: "ESP32-C3",
    uptime: 0,
    port: "192.168.1.46",
    transport: "wifi_lan",
    relay: false,
    relay1: false,
    relay2: false,
  });

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/esp");
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch (err) {
      console.error("Lỗi lấy trạng thái ESP32:", err);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 4000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const sendAction = async (
    action: "RELAY1_ON" | "RELAY1_OFF" | "RELAY2_ON" | "RELAY2_OFF"
  ) => {
    if (action.endsWith("_ON")) sounds.playPowerOn();
    else if (action.endsWith("_OFF")) sounds.playPowerOff();
    else sounds.playModeChime();

    // Optimistic UI update
    setState((prev) => ({
      ...prev,
      relay1:
        action === "RELAY1_ON"
          ? true
          : action === "RELAY1_OFF"
            ? false
            : prev.relay1,
      relay2:
        action === "RELAY2_ON"
          ? true
          : action === "RELAY2_OFF"
            ? false
            : prev.relay2,
    }));

    try {
      const res = await fetch("/api/esp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState((prev) => ({
          ...prev,
          ...json.data,
        }));
      }
    } catch (err) {
      console.error("Lỗi gửi lệnh ESP32:", err);
    }
  };

  return (
    <div className="esp-quick-card">
      {/* Top Header Row */}
      <div className="esp-quick-header">
        <div className="esp-quick-title-area">
          <div
            className={`esp-quick-icon-box ${state.online ? "online" : ""} ${
              state.relay1 || state.relay2 ? "led-active" : ""
            }`}
          >
            <Cpu size={18} />
          </div>
          <div>
            <div className="esp-quick-name-row">
              <span className="esp-quick-title">ESP32 Smart Hub</span>
              <span
                className={`esp-quick-status-pill ${
                  state.online ? "online" : "offline"
                }`}
              >
                <span className="esp-pulse-dot" />
                {state.online ? "Online" : "Offline"}
              </span>

              {/* Tag Trạng Thái Đèn (Relay 1) */}
              <span
                className={`esp-quick-led-tag ${state.relay1 ? "on" : "off"}`}
                style={
                  state.relay1
                    ? {
                        background: "rgba(16, 185, 129, 0.15)",
                        color: "#10b981",
                        borderColor: "rgba(16, 185, 129, 0.35)",
                      }
                    : {}
                }
              >
                <Lightbulb size={12} />
                <span>{state.relay1 ? "Đèn Bật" : "Đèn Tắt"}</span>
              </span>

              {/* Tag Trạng Thái Quạt (Relay 2) */}
              <span
                className={`esp-quick-led-tag ${state.relay2 ? "on" : "off"}`}
                style={
                  state.relay2
                    ? {
                        background: "rgba(139, 92, 246, 0.15)",
                        color: "#a855f7",
                        borderColor: "rgba(139, 92, 246, 0.35)",
                      }
                    : {}
                }
              >
                <Power size={12} />
                <span>{state.relay2 ? "Quạt Bật" : "Quạt Tắt"}</span>
              </span>

              {typeof state.temp === "number" && state.temp > 0 ? (
                <span
                  className="esp-quick-led-tag on"
                  style={{
                    background: "rgba(245, 158, 11, 0.15)",
                    color: "#f59e0b",
                    borderColor: "rgba(245, 158, 11, 0.35)",
                  }}
                >
                  <Thermometer size={12} />
                  <span>
                    {state.temp.toFixed(1)}°C • {state.humidity?.toFixed(0)}%
                  </span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* View Details Navigation Button */}
        <button
          className="esp-quick-detail-btn"
          onClick={onNavigateToEsp}
          title="Mở bảng điều khiển chi tiết ESP32"
        >
          <span>Chi tiết</span>
          <ChevronRight size={15} />
        </button>
      </div>

      {/* Quick Action Buttons Row: Đèn & Quạt */}
      <div className="esp-quick-actions-bar">
        {/* Button 1: Đèn (Relay 1) */}
        <button
          className="esp-quick-btn"
          onClick={() =>
            sendAction(state.relay1 ? "RELAY1_OFF" : "RELAY1_ON")
          }
          disabled={!state.online}
          title={state.relay1 ? "Tắt Đèn" : "Bật Đèn"}
          style={{
            flex: "1 1 140px",
            justifyContent: "center",
            padding: "9px 16px",
            fontSize: "0.85rem",
            fontWeight: 700,
            borderRadius: "8px",
            cursor: state.online ? "pointer" : "not-allowed",
            background: state.relay1
              ? "linear-gradient(135deg, #10b981, #059669)"
              : "rgba(255, 255, 255, 0.05)",
            color: state.relay1 ? "#ffffff" : "var(--text-secondary)",
            border: state.relay1
              ? "1px solid transparent"
              : "1px solid var(--border-subtle)",
            boxShadow: state.relay1
              ? "0 4px 14px rgba(16, 185, 129, 0.3)"
              : "none",
            transition: "all 0.2s ease",
          }}
        >
          <Power size={15} />
          <span>{state.relay1 ? "Tắt Đèn" : "Bật Đèn"}</span>
        </button>

        {/* Button 2: Quạt (Relay 2) */}
        <button
          className="esp-quick-btn"
          onClick={() =>
            sendAction(state.relay2 ? "RELAY2_OFF" : "RELAY2_ON")
          }
          disabled={!state.online}
          title={state.relay2 ? "Tắt Quạt" : "Bật Quạt"}
          style={{
            flex: "1 1 140px",
            justifyContent: "center",
            padding: "9px 16px",
            fontSize: "0.85rem",
            fontWeight: 700,
            borderRadius: "8px",
            cursor: state.online ? "pointer" : "not-allowed",
            background: state.relay2
              ? "linear-gradient(135deg, #8b5cf6, #7c3aed)"
              : "rgba(255, 255, 255, 0.05)",
            color: state.relay2 ? "#ffffff" : "var(--text-secondary)",
            border: state.relay2
              ? "1px solid transparent"
              : "1px solid var(--border-subtle)",
            boxShadow: state.relay2
              ? "0 4px 14px rgba(139, 92, 246, 0.3)"
              : "none",
            transition: "all 0.2s ease",
          }}
        >
          <Power size={15} />
          <span>{state.relay2 ? "Tắt Quạt" : "Bật Quạt"}</span>
        </button>
      </div>
    </div>
  );
};
