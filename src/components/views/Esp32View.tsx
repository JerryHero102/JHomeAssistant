"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Cpu,
  Power,
  Zap,
  Wifi,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Lightbulb,
  Activity,
  Radio,
  Thermometer,
  Droplets,
} from "lucide-react";
import { sounds } from "@/utils/soundEffects";
import { EspState } from "@/lib/espService";

export const Esp32View: React.FC = () => {
  const [state, setState] = useState<EspState>({
    online: false,
    led: false,
    blink: false,
    chip: "ESP32-C3",
    uptime: 0,
    port: "192.168.1.46",
    transport: "wifi_lan",
    ssid: "MAI VAN KHANH",
    rssi: -61,
    relay: false,
    relay1: false,
    relay2: false,
    auto_fan: false,
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [refreshSuccess, setRefreshSuccess] = useState<boolean>(false);

  // Activity logs
  const [logs, setLogs] = useState<
    { id: string; time: string; text: string; status: "ok" | "err" }[]
  >([]);

  const addLog = (text: string, status: "ok" | "err" = "ok") => {
    const time = new Date().toLocaleTimeString("vi-VN", { hour12: false });
    setLogs((prev) => [
      { id: Math.random().toString(), time, text, status },
      ...prev.slice(0, 15),
    ]);
  };

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/esp");
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch (err) {
      console.error("Lỗi lấy trạng thái ESP32:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    addLog("Khởi tạo kết nối tới hub ESP32-C3 qua Wi-Fi");
    const interval = setInterval(fetchStatus, 4000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const sendAction = async (
    action:
      | "ON"
      | "OFF"
      | "TOGGLE"
      | "BLINK"
      | "RELAY_ON"
      | "RELAY_OFF"
      | "RELAY_TOGGLE"
      | "RELAY1_ON"
      | "RELAY1_OFF"
      | "RELAY1_TOGGLE"
      | "RELAY2_ON"
      | "RELAY2_OFF"
      | "RELAY2_TOGGLE"
      | "AUTO_ON"
      | "AUTO_OFF"
      | "AUTO_TOGGLE",
  ) => {
    if (actionLoading) return;
    setActionLoading(true);

    if (action === "ON" || action.endsWith("_ON")) sounds.playPowerOn();
    else if (action === "OFF" || action.endsWith("_OFF")) sounds.playPowerOff();
    else sounds.playModeChime();

    // Optimistic UI update
    setState((prev) => {
      let nextR1 = prev.relay1 ?? false;
      let nextR2 = prev.relay2 ?? false;

      if (action === "RELAY1_ON") nextR1 = true;
      else if (action === "RELAY1_OFF") nextR1 = false;
      else if (action === "RELAY1_TOGGLE") nextR1 = !nextR1;

      if (action === "RELAY2_ON") nextR2 = true;
      else if (action === "RELAY2_OFF") nextR2 = false;
      else if (action === "RELAY2_TOGGLE") nextR2 = !nextR2;

      if (action === "RELAY_ON") {
        nextR1 = true;
        nextR2 = true;
      } else if (action === "RELAY_OFF") {
        nextR1 = false;
        nextR2 = false;
      } else if (action === "RELAY_TOGGLE") {
        const anyOn = nextR1 || nextR2;
        nextR1 = !anyOn;
        nextR2 = !anyOn;
      }

      return {
        ...prev,
        led:
          action === "ON"
            ? true
            : action === "OFF"
              ? false
              : action === "TOGGLE"
                ? !prev.led
                : prev.led,
        blink:
          action === "BLINK"
            ? !prev.blink
            : action.startsWith("RELAY") || action.startsWith("AUTO")
              ? prev.blink
              : false,
        relay: nextR1 || nextR2,
        relay1: nextR1,
        relay2: nextR2,
        auto_fan:
          action === "AUTO_ON"
            ? true
            : action === "AUTO_OFF" || action === "RELAY1_OFF" || action === "RELAY_OFF"
              ? false
              : action === "AUTO_TOGGLE"
                ? !prev.auto_fan
                : prev.auto_fan,
      };
    });

    try {
      const res = await fetch("/api/esp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        addLog(`Gửi lệnh [${action}] thành công tới ESP32`, "ok");
      } else {
        addLog(
          `Lỗi thực thi lệnh [${action}]: ${json.message || "Không có phản hồi"}`,
          "err",
        );
      }
    } catch (err: unknown) {
      const error = err as Error;
      addLog(`Lỗi gửi lệnh [${action}]: ${error.message}`, "err");
    } finally {
      setActionLoading(false);
    }
  };

  const handleManualRefresh = async () => {
    setLoading(true);
    setRefreshSuccess(false);
    sounds.playModeChime();
    addLog("Đang ping kiểm tra kết nối thiết bị...");
    await fetchStatus();
    setRefreshSuccess(true);
    addLog("Đã đồng bộ dữ liệu phần cứng ESP32 thành công");
    setTimeout(() => setRefreshSuccess(false), 2500);
  };

  const handleTestFlash = async () => {
    addLog("Bắt đầu quy trình kiểm tra chớp tín hiệu 3 lần");
    sounds.playModeChime();
    await sendAction("ON");
    setTimeout(async () => {
      await sendAction("OFF");
      setTimeout(async () => {
        await sendAction("ON");
        setTimeout(async () => {
          await sendAction("OFF");
          addLog("Hoàn tất bài kiểm tra tín hiệu phần cứng");
        }, 300);
      }, 300);
    }, 300);
  };

  const isWifi = state.transport === "wifi_lan";

  return (
    <div
      className="esp-view-container"
      style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
    >
      {/* 1. Page Header */}
      <div
        className="widget-card"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
          <div
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              background: state.online
                ? "linear-gradient(135deg, rgba(14, 165, 233, 0.25), rgba(16, 185, 129, 0.25))"
                : "rgba(255, 255, 255, 0.05)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1px solid ${state.online ? "rgba(56, 189, 248, 0.5)" : "rgba(255, 255, 255, 0.1)"}`,
              boxShadow: state.online
                ? "0 0 16px rgba(56, 189, 248, 0.2)"
                : "none",
            }}
          >
            <Cpu
              size={24}
              color={state.online ? "#38bdf8" : "var(--text-muted)"}
            />
          </div>
          <div>
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}
            >
              <h2
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  margin: 0,
                  color: "var(--text-primary)",
                }}
              >
                ESP32-C3 Super Mini Smart Hub
              </h2>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "3px 10px",
                  borderRadius: "20px",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  background: state.online
                    ? "rgba(16, 185, 129, 0.15)"
                    : "rgba(239, 68, 68, 0.15)",
                  color: state.online ? "#10b981" : "#ef4444",
                  border: `1px solid ${state.online ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)"}`,
                }}
              >
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    backgroundColor: state.online ? "#10b981" : "#ef4444",
                    animation: state.online ? "pulse 2s infinite" : "none",
                  }}
                />
                {state.online
                  ? isWifi
                    ? "WI-FI ONLINE"
                    : "USB SERIAL"
                  : "NGOẠI TUYẾN"}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "0.65rem",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <button
            onClick={handleTestFlash}
            disabled={!state.online}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "8px",
              background: "rgba(56, 189, 248, 0.12)",
              border: "1px solid rgba(56, 189, 248, 0.3)",
              color: "#38bdf8",
              fontSize: "0.82rem",
              fontWeight: 600,
              whiteSpace: "nowrap",
              cursor: state.online ? "pointer" : "not-allowed",
              transition: "all 0.2s ease",
            }}
            title="Nháy đèn kiểm tra phản hồi tức thì"
          >
            {/* <Sparkles size={14} color="#38bdf8" /> */}
            <span>Test Chớp 3 Lần</span>
          </button>

          <button
            onClick={handleManualRefresh}
            disabled={loading}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "8px",
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-secondary)",
              fontSize: "0.82rem",
              fontWeight: 600,
              whiteSpace: "nowrap",
              cursor: loading ? "not-allowed" : "pointer",
              transition: "all 0.2s ease",
            }}
            title="Làm mới trạng thái phần cứng"
          >
            {refreshSuccess ? (
              <>
                <CheckCircle2 size={14} color="#10b981" />
                <span style={{ color: "#10b981" }}>Đã đồng bộ</span>
              </>
            ) : (
              <>
                <RefreshCw size={14} className={loading ? "spin-icon" : ""} />
                <span>Kiểm tra kết nối</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. Hardware Telemetry Metrics Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "0.85rem",
        }}
      >
        <div className="widget-card" style={{ padding: "1rem" }}>
          <div
            style={{
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginBottom: "4px",
            }}
          >
            ĐỊA CHỈ IP NỘI BỘ
          </div>
          <div
            style={{
              fontSize: "1.05rem",
              fontWeight: 700,
              color: "#38bdf8",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Radio size={16} />
            <span>{state.ip || "192.168.1.46"}</span>
          </div>
        </div>

        <div
          className="widget-card"
          style={{
            padding: "1rem",
            border:
              typeof state.temp === "number" && state.temp > 0
                ? "1px solid rgba(245, 158, 11, 0.4)"
                : undefined,
          }}
        >
          <div
            style={{
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginBottom: "4px",
            }}
          >
            NHIỆT ĐỘ & ĐỘ ẨM
          </div>
          <div
            style={{
              fontSize: "1.05rem",
              fontWeight: 700,
              color:
                typeof state.temp === "number" && state.temp > 0
                  ? "#f59e0b"
                  : "var(--text-muted)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Thermometer
              size={16}
              color={
                typeof state.temp === "number" && state.temp > 0
                  ? "#f59e0b"
                  : "var(--text-muted)"
              }
            />
            <span>
              {typeof state.temp === "number" && state.temp > 0
                ? `${state.temp.toFixed(1)}°C`
                : "Chờ dữ liệu..."}
            </span>
            {typeof state.humidity === "number" && state.humidity > 0 && (
              <span
                style={{
                  fontSize: "0.85rem",
                  color: "#38bdf8",
                  marginLeft: "6px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                }}
              >
                <Droplets size={13} />
                {state.humidity.toFixed(0)}%
              </span>
            )}
          </div>
        </div>

        <div className="widget-card" style={{ padding: "1rem" }}>
          <div
            style={{
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginBottom: "4px",
            }}
          >
            SÓNG WI-FI
          </div>
          <div
            style={{
              fontSize: "1.05rem",
              fontWeight: 700,
              color: "#10b981",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Wifi size={16} />
            <span>{state.ssid || "MAI VAN KHANH"}</span>
          </div>
          {state.rssi ? (
            <div
              style={{
                fontSize: "0.72rem",
                color: "var(--text-secondary)",
                marginTop: "4px",
              }}
            >
              {state.rssi} dBm
            </div>
          ) : null}
        </div>

        <div className="widget-card" style={{ padding: "1rem" }}>
          <div
            style={{
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginBottom: "4px",
            }}
          >
            CHIP XỬ LÝ
          </div>
          <div
            style={{
              fontSize: "1.05rem",
              fontWeight: 700,
              color: "var(--text-primary)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Cpu size={16} />
            <span>{state.chip}</span>
          </div>
        </div>

        <div className="widget-card" style={{ padding: "1rem" }}>
          <div
            style={{
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginBottom: "4px",
            }}
          >
            THỜI GIAN HOẠT ĐỘNG
          </div>
          <div
            style={{
              fontSize: "1.05rem",
              fontWeight: 700,
              color: "var(--text-primary)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Activity size={16} />
            <span>{state.uptime}s</span>
          </div>
        </div>
      </div>

      {/* 3. Main Controls & Relay Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "1.25rem",
        }}
      >
        {/* Onboard LED (GPIO 8) Control Box */}
        <div
          className="widget-card"
          style={{
            border: state.led
              ? "1px solid rgba(56, 189, 248, 0.4)"
              : "1px solid var(--border-subtle)",
            boxShadow: state.led
              ? "0 8px 30px rgba(56, 189, 248, 0.12)"
              : "var(--shadow-card)",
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
                marginBottom: "1rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: state.led
                      ? "rgba(56, 189, 248, 0.25)"
                      : "rgba(255, 255, 255, 0.05)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.3s ease",
                  }}
                >
                  <Lightbulb
                    size={20}
                    color={state.led ? "#38bdf8" : "var(--text-muted)"}
                  />
                </div>
                <div>
                  <h3
                    style={{
                      fontSize: "1rem",
                      fontWeight: 700,
                      margin: 0,
                      color: "var(--text-primary)",
                    }}
                  >
                    Đèn LED Onboard
                  </h3>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: state.led ? "#38bdf8" : "var(--text-muted)",
                      fontWeight: 600,
                    }}
                  >
                    {state.blink
                      ? "ĐANG NHẤP NHÁY"
                      : state.led
                        ? "ĐANG BẬT"
                        : "ĐANG TẮT"}
                  </span>
                </div>
              </div>

              {/* Glowing Orb */}
              <div
                style={{
                  width: "18px",
                  height: "18px",
                  borderRadius: "50%",
                  background: state.led
                    ? "#38bdf8"
                    : "rgba(255, 255, 255, 0.15)",
                  boxShadow: state.led ? "0 0 16px #38bdf8" : "none",
                  transition: "all 0.3s ease",
                }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <button
              onClick={() => sendAction(state.led ? "OFF" : "ON")}
              disabled={!state.online || actionLoading}
              style={{
                flex: "1 1 140px",
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 700,
                border: "none",
                cursor: state.online ? "pointer" : "not-allowed",
                background: state.led
                  ? "linear-gradient(135deg, #ef4444, #dc2626)"
                  : "linear-gradient(135deg, #0284c7, #0369a1)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: state.led
                  ? "0 4px 14px rgba(239, 68, 68, 0.3)"
                  : "0 4px 14px rgba(2, 132, 199, 0.3)",
                transition: "all 0.2s ease",
              }}
            >
              <Power size={16} />
              <span>{state.led ? "TẮT ĐÈN" : "BẬT ĐÈN"}</span>
            </button>

            <button
              onClick={() => sendAction("BLINK")}
              disabled={!state.online || actionLoading}
              style={{
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 600,
                background: state.blink
                  ? "rgba(245, 158, 11, 0.25)"
                  : "rgba(255, 255, 255, 0.06)",
                border: `1px solid ${state.blink ? "#f59e0b" : "var(--border-subtle)"}`,
                color: state.blink ? "#f59e0b" : "var(--text-secondary)",
                cursor: state.online ? "pointer" : "not-allowed",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <Zap size={15} />
              <span>Blink (1s)</span>
            </button>
          </div>
        </div>

        {/* Hardware 5V Relay 1 (GPIO 2 - Fan) Control Box */}
        <div
          className="widget-card"
          style={{
            border: state.relay1
              ? "1px solid rgba(16, 185, 129, 0.4)"
              : "1px solid var(--border-subtle)",
            boxShadow: state.relay1
              ? "0 8px 30px rgba(16, 185, 129, 0.12)"
              : "var(--shadow-card)",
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
                marginBottom: "1rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: state.relay1
                      ? "rgba(16, 185, 129, 0.25)"
                      : "rgba(255, 255, 255, 0.05)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.3s ease",
                  }}
                >
                  <Power
                    size={20}
                    color={state.relay1 ? "#10b981" : "var(--text-muted)"}
                  />
                </div>
                <div>
                  <h3
                    style={{
                      fontSize: "1rem",
                      fontWeight: 700,
                      margin: 0,
                      color: "var(--text-primary)",
                    }}
                  >
                    Rơ-le 1 (Fan)
                  </h3>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: state.relay1 ? "#10b981" : "var(--text-muted)",
                      fontWeight: 600,
                    }}
                  >
                    {state.relay1 ? "BẬT (GPIO 2)" : "TẮT (GPIO 2)"}
                  </span>
                </div>
              </div>

              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <span
                  style={{
                    fontSize: "0.7rem",
                    padding: "3px 8px",
                    borderRadius: "12px",
                    background: state.auto_fan
                      ? "rgba(16, 185, 129, 0.15)"
                      : "rgba(255, 255, 255, 0.08)",
                    color: state.auto_fan ? "#10b981" : "var(--text-muted)",
                    fontWeight: 700,
                    border: `1px solid ${
                      state.auto_fan
                        ? "rgba(16, 185, 129, 0.3)"
                        : "var(--border-subtle)"
                    }`,
                  }}
                >
                  {state.auto_fan ? "AUTO: ≥30°C BẬT | ≤29°C TẮT" : "THỦ CÔNG"}
                </span>

                {/* Glowing Orb */}
                <div
                  style={{
                    width: "18px",
                    height: "18px",
                    borderRadius: "50%",
                    background: state.relay1
                      ? "#10b981"
                      : "rgba(255, 255, 255, 0.15)",
                    boxShadow: state.relay1 ? "0 0 16px #10b981" : "none",
                    transition: "all 0.3s ease",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <button
              onClick={() => sendAction(state.relay1 ? "RELAY1_OFF" : "RELAY1_ON")}
              disabled={!state.online || actionLoading}
              style={{
                flex: "1 1 120px",
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 700,
                border: "none",
                cursor: state.online ? "pointer" : "not-allowed",
                background: state.relay1
                  ? "linear-gradient(135deg, #ef4444, #dc2626)"
                  : "linear-gradient(135deg, #10b981, #059669)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: state.relay1
                  ? "0 4px 14px rgba(239, 68, 68, 0.3)"
                  : "0 4px 14px rgba(16, 185, 129, 0.3)",
                transition: "all 0.2s ease",
              }}
            >
              <Power size={16} />
              <span>{state.relay1 ? "TẮT RƠ-LE 1" : "BẬT RƠ-LE 1"}</span>
            </button>

            <button
              onClick={() =>
                sendAction(state.auto_fan ? "AUTO_OFF" : "AUTO_ON")
              }
              disabled={!state.online || actionLoading}
              style={{
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 600,
                background: state.auto_fan
                  ? "rgba(16, 185, 129, 0.2)"
                  : "rgba(255, 255, 255, 0.06)",
                border: `1px solid ${
                  state.auto_fan ? "#10b981" : "var(--border-subtle)"
                }`,
                color: state.auto_fan ? "#10b981" : "var(--text-secondary)",
                cursor: state.online ? "pointer" : "not-allowed",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
              }}
            >
              <Cpu size={15} />
              <span>{state.auto_fan ? "Đang Auto" : "Bật Auto"}</span>
            </button>
          </div>
        </div>

        {/* Hardware 5V Relay 2 (GPIO 1 - Kênh 2) Control Box */}
        <div
          className="widget-card"
          style={{
            border: state.relay2
              ? "1px solid rgba(139, 92, 246, 0.4)"
              : "1px solid var(--border-subtle)",
            boxShadow: state.relay2
              ? "0 8px 30px rgba(139, 92, 246, 0.12)"
              : "var(--shadow-card)",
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
                marginBottom: "1rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: state.relay2
                      ? "rgba(139, 92, 246, 0.25)"
                      : "rgba(255, 255, 255, 0.05)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.3s ease",
                  }}
                >
                  <Power
                    size={20}
                    color={state.relay2 ? "#a855f7" : "var(--text-muted)"}
                  />
                </div>
                <div>
                  <h3
                    style={{
                      fontSize: "1rem",
                      fontWeight: 700,
                      margin: 0,
                      color: "var(--text-primary)",
                    }}
                  >
                    Rơ-le 2 (Kênh 2)
                  </h3>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: state.relay2 ? "#a855f7" : "var(--text-muted)",
                      fontWeight: 600,
                    }}
                  >
                    {state.relay2 ? "BẬT (GPIO 1)" : "TẮT (GPIO 1)"}
                  </span>
                </div>
              </div>

              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                {/* Glowing Orb */}
                <div
                  style={{
                    width: "18px",
                    height: "18px",
                    borderRadius: "50%",
                    background: state.relay2
                      ? "#a855f7"
                      : "rgba(255, 255, 255, 0.15)",
                    boxShadow: state.relay2 ? "0 0 16px #a855f7" : "none",
                    transition: "all 0.3s ease",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <button
              onClick={() => sendAction(state.relay2 ? "RELAY2_OFF" : "RELAY2_ON")}
              disabled={!state.online || actionLoading}
              style={{
                flex: "1 1 120px",
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 700,
                border: "none",
                cursor: state.online ? "pointer" : "not-allowed",
                background: state.relay2
                  ? "linear-gradient(135deg, #ef4444, #dc2626)"
                  : "linear-gradient(135deg, #8b5cf6, #7c3aed)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: state.relay2
                  ? "0 4px 14px rgba(239, 68, 68, 0.3)"
                  : "0 4px 14px rgba(139, 92, 246, 0.3)",
                transition: "all 0.2s ease",
              }}
            >
              <Power size={16} />
              <span>{state.relay2 ? "TẮT RƠ-LE 2" : "BẬT RƠ-LE 2"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Live Activity Logs */}
      <div className="widget-card">
        <h3
          style={{
            fontSize: "0.95rem",
            fontWeight: 700,
            marginBottom: "0.75rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            color: "var(--text-primary)",
          }}
        >
          <Activity size={16} color="#10b981" />
          <span>Nhật Ký Tác Vụ</span>
        </h3>

        <div
          style={{
            maxHeight: "160px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "0.4rem",
            fontSize: "0.74rem",
          }}
        >
          {logs.map((log) => (
            <div
              key={log.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "5px 10px",
                borderRadius: "6px",
                background: "rgba(0, 0, 0, 0.25)",
                border: "1px solid rgba(255, 255, 255, 0.04)",
              }}
            >
              <span
                style={{ color: "var(--text-muted)", fontFamily: "monospace" }}
              >
                [{log.time}]
              </span>
              <span
                style={{
                  color:
                    log.status === "ok" ? "var(--text-secondary)" : "#ef4444",
                }}
              >
                {log.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
