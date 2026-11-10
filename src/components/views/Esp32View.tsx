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
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [refreshSuccess, setRefreshSuccess] = useState<boolean>(false);
  const [customScreenText, setCustomScreenText] =
    useState<string>("Jerry Khanh");
  const [updatingScreen, setUpdatingScreen] = useState<boolean>(false);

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
      | "AUTO_ON"
      | "AUTO_OFF"
      | "AUTO_TOGGLE",
  ) => {
    if (actionLoading) return;
    setActionLoading(true);

    if (action === "ON" || action === "RELAY_ON") sounds.playPowerOn();
    else if (action === "OFF" || action === "RELAY_OFF") sounds.playPowerOff();
    else sounds.playModeChime();

    // Optimistic UI update
    setState((prev) => ({
      ...prev,
      led: action === "ON" ? true : action === "OFF" ? false : action === "TOGGLE" ? !prev.led : prev.led,
      blink: action === "BLINK" ? !prev.blink : action.startsWith("RELAY") || action.startsWith("AUTO") ? prev.blink : false,
      relay: action === "RELAY_ON" ? true : action === "RELAY_OFF" ? false : action === "RELAY_TOGGLE" ? !prev.relay : prev.relay,
      auto_fan: action === "AUTO_ON" ? true : action === "AUTO_OFF" ? false : action === "AUTO_TOGGLE" ? !prev.auto_fan : prev.auto_fan,
    }));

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

  const handleSetScreenText = async (text: string) => {
    if (!text.trim() || updatingScreen) return;
    setUpdatingScreen(true);
    sounds.playTabSwitch();
    addLog(`Đang gửi chữ "${text}" lên màn hình OLED...`);

    try {
      const res = await fetch("/api/esp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SCREEN", text }),
      });
      const json = await res.json();
      if (json.success) {
        addLog(`Đã cập nhật màn hình OLED: "${text}"`, "ok");
        await fetchStatus();
      } else {
        addLog(`Lỗi gửi chữ: ${json.message || "Thất bại"}`, "err");
      }
    } catch {
      addLog("Lỗi kết nối khi gửi lệnh màn hình", "err");
    } finally {
      setUpdatingScreen(false);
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
            <Sparkles size={14} color="#38bdf8" />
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

            <button
              onClick={() => sendAction("TOGGLE")}
              disabled={!state.online || actionLoading}
              style={{
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 600,
                background: "rgba(255, 255, 255, 0.06)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
                cursor: state.online ? "pointer" : "not-allowed",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <RefreshCw size={15} />
              <span>Đảo Trạng Thái</span>
            </button>
          </div>
        </div>

        {/* Hardware 5V Relay (GPIO 2) Control Box */}
        <div
          className="widget-card"
          style={{
            border: state.relay
              ? "1px solid rgba(16, 185, 129, 0.4)"
              : "1px solid var(--border-subtle)",
            boxShadow: state.relay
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
                    background: state.relay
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
                    color={state.relay ? "#10b981" : "var(--text-muted)"}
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
                    Rơ-le Phụ Tải (GPIO 2)
                  </h3>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: state.relay ? "#10b981" : "var(--text-muted)",
                      fontWeight: 600,
                    }}
                  >
                    {state.relay ? "ĐANG ĐÓNG (BẬT)" : "ĐANG NGẮT (TẮT)"}
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span
                  style={{
                    fontSize: "0.7rem",
                    padding: "3px 8px",
                    borderRadius: "12px",
                    background:
                      state.auto_fan !== false
                        ? "rgba(16, 185, 129, 0.15)"
                        : "rgba(255, 255, 255, 0.08)",
                    color:
                      state.auto_fan !== false
                        ? "#10b981"
                        : "var(--text-muted)",
                    fontWeight: 700,
                    border: `1px solid ${
                      state.auto_fan !== false
                        ? "rgba(16, 185, 129, 0.3)"
                        : "var(--border-subtle)"
                    }`,
                  }}
                >
                  {state.auto_fan !== false
                    ? "AUTO: ≥30°C BẬT | ≤29°C TẮT"
                    : "THỦ CÔNG"}
                </span>

                {/* Glowing Orb */}
                <div
                  style={{
                    width: "18px",
                    height: "18px",
                    borderRadius: "50%",
                    background: state.relay
                      ? "#10b981"
                      : "rgba(255, 255, 255, 0.15)",
                    boxShadow: state.relay ? "0 0 16px #10b981" : "none",
                    transition: "all 0.3s ease",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <button
              onClick={() => sendAction(state.relay ? "RELAY_OFF" : "RELAY_ON")}
              disabled={!state.online || actionLoading}
              style={{
                flex: "1 1 120px",
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 700,
                border: "none",
                cursor: state.online ? "pointer" : "not-allowed",
                background: state.relay
                  ? "linear-gradient(135deg, #ef4444, #dc2626)"
                  : "linear-gradient(135deg, #10b981, #059669)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: state.relay
                  ? "0 4px 14px rgba(239, 68, 68, 0.3)"
                  : "0 4px 14px rgba(16, 185, 129, 0.3)",
                transition: "all 0.2s ease",
              }}
            >
              <Power size={16} />
              <span>{state.relay ? "TẮT RƠ-LE" : "BẬT RƠ-LE"}</span>
            </button>

            <button
              onClick={() =>
                sendAction(
                  state.auto_fan !== false ? "AUTO_OFF" : "AUTO_ON",
                )
              }
              disabled={!state.online || actionLoading}
              style={{
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 600,
                background:
                  state.auto_fan !== false
                    ? "rgba(16, 185, 129, 0.2)"
                    : "rgba(255, 255, 255, 0.06)",
                border: `1px solid ${
                  state.auto_fan !== false
                    ? "#10b981"
                    : "var(--border-subtle)"
                }`,
                color:
                  state.auto_fan !== false
                    ? "#10b981"
                    : "var(--text-secondary)",
                cursor: state.online ? "pointer" : "not-allowed",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
              title="Bật/Tắt chế độ tự động theo nhiệt độ"
            >
              <Zap size={15} />
              <span>
                {state.auto_fan !== false ? "Đang Auto" : "Bật Auto"}
              </span>
            </button>

            <button
              onClick={() => sendAction("RELAY_TOGGLE")}
              disabled={!state.online || actionLoading}
              style={{
                padding: "11px 16px",
                borderRadius: "8px",
                fontSize: "0.88rem",
                fontWeight: 600,
                background: "rgba(255, 255, 255, 0.06)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
                cursor: state.online ? "pointer" : "not-allowed",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <RefreshCw size={15} />
              <span>Đảo</span>
            </button>
          </div>
        </div>

        {/* OLED 0.96" Display Controller Card */}
        <div
          className="widget-card"
          style={{
            border: "1px solid rgba(56, 189, 248, 0.4)",
            boxShadow: "0 8px 30px rgba(56, 189, 248, 0.12)",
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
                marginBottom: "0.85rem",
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
                    background: "rgba(56, 189, 248, 0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "1px solid rgba(56, 189, 248, 0.4)",
                  }}
                >
                  <Radio size={20} color="#38bdf8" />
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
                    Màn Hình OLED
                  </h3>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: "#10b981",
                      fontWeight: 600,
                    }}
                  >
                    SSD1306 (128x64)
                  </span>
                </div>
              </div>

              <span
                style={{
                  fontSize: "0.7rem",
                  padding: "3px 8px",
                  borderRadius: "12px",
                  background: "rgba(16, 185, 129, 0.15)",
                  color: "#10b981",
                  fontWeight: 700,
                  border: "1px solid rgba(16, 185, 129, 0.3)",
                }}
              >
                ● Hoạt Động
              </span>
            </div>

            {/* Simulated Physical Screen Canvas */}
            <div
              style={{
                width: "100%",
                background: "#020617",
                borderRadius: "8px",
                border: "2px solid rgba(56, 189, 248, 0.6)",
                padding: "8px 12px",
                boxShadow:
                  "inset 0 0 15px rgba(56, 189, 248, 0.15), 0 0 10px rgba(56, 189, 248, 0.2)",
                fontFamily: "monospace",
                color: "#38bdf8",
                marginBottom: "1rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderBottom: "1px solid rgba(56, 189, 248, 0.4)",
                  paddingBottom: "3px",
                  fontSize: "0.65rem",
                  letterSpacing: "1px",
                }}
              >
                <span>SMART HOME HUB</span>
                <span>0x3C</span>
              </div>

              <div
                style={{
                  padding: "12px 0",
                  textAlign: "center",
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  letterSpacing: "2px",
                  color: "#ffffff",
                  textShadow: "0 0 10px rgba(56, 189, 248, 0.8)",
                }}
              >
                {state.screen_text || customScreenText}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderTop: "1px solid rgba(56, 189, 248, 0.4)",
                  paddingTop: "3px",
                  fontSize: "0.65rem",
                  color: "#94a3b8",
                }}
              >
                <span>IP: {state.ip || "192.168.1.46"}</span>
                <span>SSD1306</span>
              </div>
            </div>

            {/* Custom Text Input Control */}
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                marginBottom: "0.75rem",
              }}
            >
              <input
                type="text"
                value={customScreenText}
                onChange={(e) => setCustomScreenText(e.target.value)}
                placeholder="Nhập chữ cần hiển thị..."
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: "8px",
                  background: "rgba(0, 0, 0, 0.3)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                  fontSize: "0.82rem",
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSetScreenText(customScreenText);
                }}
              />
              <button
                onClick={() => handleSetScreenText(customScreenText)}
                disabled={updatingScreen || !state.online}
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  border: "none",
                  cursor: "pointer",
                  background: "linear-gradient(135deg, #0284c7, #0369a1)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  whiteSpace: "nowrap",
                }}
              >
                <span>Gửi</span>
              </button>
            </div>

            {/* Quick Preset Buttons */}
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              {["Jerry Khanh", "Home Assistant", "AC 24°C Cool"].map(
                (preset) => (
                  <button
                    key={preset}
                    onClick={() => {
                      setCustomScreenText(preset);
                      handleSetScreenText(preset);
                    }}
                    style={{
                      padding: "4px 9px",
                      borderRadius: "6px",
                      fontSize: "0.72rem",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-secondary)",
                      cursor: "pointer",
                    }}
                  >
                    {preset}
                  </button>
                ),
              )}
            </div>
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
          <span>Nhật Ký Tác Vụ Thiết Bị (Live Logs)</span>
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
