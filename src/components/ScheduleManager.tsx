"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Edit2,
  Power,
  Check,
  X,
  Thermometer,
  Leaf,
  BellRing,
  Play,
  CheckCircle2,
  Database,
  Sliders,
} from "lucide-react";
import { ACState, ACSchedule, ACMode, FanSpeed } from "@/types/ac";
import { sounds } from "@/utils/soundEffects";

interface ScheduleManagerProps {
  device: ACState;
  onUpdateDevice: (updates: Partial<ACState>) => void;
}

const DAYS_OF_WEEK = [
  { id: 1, label: "T2", name: "Thứ 2" },
  { id: 2, label: "T3", name: "Thứ 3" },
  { id: 3, label: "T4", name: "Thứ 4" },
  { id: 4, label: "T5", name: "Thứ 5" },
  { id: 5, label: "T6", name: "Thứ 6" },
  { id: 6, label: "T7", name: "Thứ 7" },
  { id: 0, label: "CN", name: "Chủ Nhật" },
];

export const ScheduleManager: React.FC<ScheduleManagerProps> = ({
  device,
  onUpdateDevice,
}) => {
  const [schedules, setSchedules] = useState<ACSchedule[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingSchedule, setEditingSchedule] = useState<ACSchedule | null>(
    null,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState<boolean>(false);

  // Form State
  const [formTime, setFormTime] = useState<string>("22:00");
  const [formAction, setFormAction] = useState<"power_on" | "power_off">(
    "power_on",
  );
  const [formTemp, setFormTemp] = useState<number>(26);
  const [formMode, setFormMode] = useState<ACMode>("cool");
  const [formFanSpeed, setFormFanSpeed] = useState<FanSpeed>("auto");
  const [formEco, setFormEco] = useState<boolean>(true);
  const [formDays, setFormDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [formLabel, setFormLabel] = useState<string>("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Fetch schedules directly from PostgreSQL API
  const fetchSchedules = useCallback(async () => {
    try {
      const res = await fetch("/api/schedules");
      const data = await res.json();
      if (data.success && data.schedules) {
        setSchedules(data.schedules);
      }
    } catch (err) {
      console.error("Lỗi khi tải lịch từ PostgreSQL:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedules();
    const interval = setInterval(fetchSchedules, 4000);
    return () => clearInterval(interval);
  }, [fetchSchedules]);

  // Open Modal for Add
  const handleOpenAddModal = () => {
    setEditingSchedule(null);
    setFormTime("22:00");
    setFormAction("power_on");
    setFormTemp(26);
    setFormMode("cool");
    setFormFanSpeed("auto");
    setFormEco(true);
    setFormDays([0, 1, 2, 3, 4, 5, 6]);
    setFormLabel("");
    setIsModalOpen(true);
    sounds.playModeChime();
  };

  // Open Modal for Edit
  const handleOpenEditModal = (sched: ACSchedule) => {
    setEditingSchedule(sched);
    setFormTime(sched.time);
    setFormAction(sched.action);
    setFormTemp(sched.targetTemp || 26);
    setFormMode(sched.mode || "cool");
    setFormFanSpeed(sched.fanSpeed || "auto");
    setFormEco(!!sched.eco);
    setFormDays(sched.days);
    setFormLabel(sched.label);
    setIsModalOpen(true);
    sounds.playModeChime();
  };

  // Toggle Schedule Enabled in PostgreSQL
  const handleToggleEnable = async (id: string) => {
    sounds.playModeChime();
    setSchedules((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    );

    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle", id }),
      });
      const data = await res.json();
      if (data.success && data.schedules) {
        setSchedules(data.schedules);
      }
    } catch (err) {
      console.error("Lỗi toggle schedule PostgreSQL:", err);
    }
  };

  // Delete Schedule from PostgreSQL
  const handleDeleteSchedule = async (id: string) => {
    sounds.playModeChime();
    setSchedules((prev) => prev.filter((s) => s.id !== id));

    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      const data = await res.json();
      if (data.success && data.schedules) {
        setSchedules(data.schedules);
        showToast("🗑️ Đã xóa lịch hẹn khỏi CSDL PostgreSQL!");
      }
    } catch (err) {
      console.error("Lỗi xóa schedule PostgreSQL:", err);
    }
  };

  // Test Run Schedule Immediately on real AC
  const handleTestRun = async (sched: ACSchedule) => {
    setTestingId(sched.id);
    sounds.playModeChime();
    try {
      if (sched.action === "power_on") {
        await onUpdateDevice({
          power: true,
          targetTemp: sched.targetTemp || 26,
          mode: sched.mode || "cool",
          fanSpeed: sched.fanSpeed || "auto",
          eco: !!sched.eco,
        });
        showToast(
          `✅ Đã chạy thử nghiệm: BẬT máy lạnh (${sched.targetTemp || 26}°C • ${(sched.mode || "cool").toUpperCase()})!`,
        );
      } else {
        await onUpdateDevice({ power: false });
        showToast(`✅ Đã chạy thử nghiệm: TẮT máy lạnh Comfee!`);
      }
    } catch (err) {
      console.error("Lỗi chạy thử:", err);
    } finally {
      setTimeout(() => setTestingId(null), 1500);
    }
  };

  // Day Toggle Helper
  const handleToggleDay = (dayId: number) => {
    if (formDays.includes(dayId)) {
      setFormDays(formDays.filter((d) => d !== dayId));
    } else {
      setFormDays([...formDays, dayId].sort());
    }
  };

  // Quick Day Presets
  const handleSelectDayPreset = (
    preset: "all" | "weekdays" | "weekend" | "once",
  ) => {
    if (preset === "all") setFormDays([0, 1, 2, 3, 4, 5, 6]);
    else if (preset === "weekdays") setFormDays([1, 2, 3, 4, 5]);
    else if (preset === "weekend") setFormDays([6, 0]);
    else if (preset === "once") setFormDays([]);
  };

  // Save Modal Form to PostgreSQL
  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTime) return;

    sounds.playModeChime();
    setIsModalOpen(false);

    try {
      if (editingSchedule) {
        const updates: Partial<ACSchedule> = {
          time: formTime,
          action: formAction,
          targetTemp: formAction === "power_on" ? formTemp : undefined,
          mode: formAction === "power_on" ? formMode : undefined,
          fanSpeed: formAction === "power_on" ? formFanSpeed : undefined,
          eco: formAction === "power_on" ? formEco : undefined,
          days: formDays,
          label:
            formLabel ||
            (formAction === "power_on" ? "Bật máy lạnh" : "Tắt máy lạnh"),
        };

        const res = await fetch("/api/schedules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update",
            id: editingSchedule.id,
            updates,
          }),
        });
        const data = await res.json();
        if (data.success && data.schedules) {
          setSchedules(data.schedules);
          showToast("💾 Đã cập nhật lịch hẹn vào CSDL PostgreSQL!");
        }
      } else {
        const newSched: ACSchedule = {
          id: `sched-${Date.now()}`,
          deviceId: device.id,
          enabled: true,
          time: formTime,
          action: formAction,
          targetTemp: formAction === "power_on" ? formTemp : undefined,
          mode: formAction === "power_on" ? formMode : undefined,
          fanSpeed: formAction === "power_on" ? formFanSpeed : undefined,
          eco: formAction === "power_on" ? formEco : undefined,
          days: formDays,
          label:
            formLabel ||
            (formAction === "power_on" ? "Bật máy lạnh" : "Tắt máy lạnh"),
        };

        const res = await fetch("/api/schedules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add", schedule: newSched }),
        });
        const data = await res.json();
        if (data.success && data.schedules) {
          setSchedules(data.schedules);
          showToast(
            "💾 Đã lưu lịch hẹn vào CSDL PostgreSQL (Đồng bộ Điện thoại & PC)!",
          );
        }
      }
    } catch (err) {
      console.error("Lỗi lưu lịch hẹn PostgreSQL:", err);
    }
  };

  const formatDaysLabel = (days: number[]) => {
    if (days.length === 7) return "Mỗi ngày";
    if (days.length === 0) return "Chỉ 1 lần";
    if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d)))
      return "T2 - T6 (Ngày thường)";
    if (days.length === 2 && [0, 6].every((d) => days.includes(d)))
      return "T7 & CN (Cuối tuần)";

    const ordered = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d));
    const labels = ordered.map((d) => (d === 0 ? "CN" : `T${d + 1}`));
    return labels.join(", ");
  };

  // Dialog Content rendered via Portal
  const modalDialog =
    isModalOpen && mounted
      ? createPortal(
          <div
            className="schedule-modal-overlay"
            onClick={() => setIsModalOpen(false)}
          >
            <div
              className="schedule-modal-box"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header-row">
                <div className="modal-title-with-icon">
                  <Clock size={20} color="#38bdf8" />
                  <h3>
                    {editingSchedule
                      ? "Chỉnh Sửa Lịch Hẹn Giờ"
                      : "Thêm Lịch Hẹn Giờ Mới"}
                  </h3>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setIsModalOpen(false)}
                  aria-label="Đóng"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveForm} className="schedule-form-content">
                {/* 1. Chọn Thời Gian (Time Picker) */}
                <div className="form-group-block">
                  <label className="form-field-label">
                    <Clock size={15} />
                    <span>Thời Gian Kích Hoạt (Giờ : Phút)</span>
                  </label>
                  <input
                    type="time"
                    className="schedule-time-input"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    required
                  />
                </div>

                {/* 2. Chọn Hành Động (Bật hay Tắt) */}
                <div className="form-group-block">
                  <label className="form-field-label">
                    <Power size={15} />
                    <span>Hành Động Khi Đến Giờ</span>
                  </label>
                  <div className="action-selector-segmented">
                    <button
                      type="button"
                      className={`action-btn-opt ${formAction === "power_on" ? "selected on" : ""}`}
                      onClick={() => setFormAction("power_on")}
                    >
                      <Power size={16} />
                      <span>Bật Máy Lạnh</span>
                    </button>
                    <button
                      type="button"
                      className={`action-btn-opt ${formAction === "power_off" ? "selected off" : ""}`}
                      onClick={() => setFormAction("power_off")}
                    >
                      <Power size={16} />
                      <span>Tắt Máy Lạnh</span>
                    </button>
                  </div>
                </div>

                {/* 3. Tùy Chọn Khi Bật (Nhiệt độ, Chế độ, Quạt) */}
                {formAction === "power_on" && (
                  <div className="power-on-config-box">
                    {/* Target Temp */}
                    <div className="form-sub-row">
                      <label className="form-sub-label">
                        <Thermometer size={14} color="#38bdf8" />
                        <span>
                          Nhiệt độ cài đặt: <strong>{formTemp}°C</strong>
                        </span>
                      </label>
                      <div className="temp-stepper-mini">
                        <button
                          type="button"
                          onClick={() =>
                            setFormTemp((t) => Math.max(16, t - 1))
                          }
                          disabled={formTemp <= 16}
                        >
                          -
                        </button>
                        <span className="temp-disp-val">{formTemp}°C</span>
                        <button
                          type="button"
                          onClick={() =>
                            setFormTemp((t) => Math.min(31, t + 1))
                          }
                          disabled={formTemp >= 31}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Mode & Fan */}
                    <div className="form-sub-grid">
                      <div>
                        <label className="form-sub-label">Chế độ:</label>
                        <select
                          className="schedule-select-input"
                          value={formMode}
                          onChange={(e) =>
                            setFormMode(e.target.value as ACMode)
                          }
                        >
                          <option value="cool">Làm Lạnh (Cool)</option>
                          <option value="auto">Tự Động (Auto)</option>
                          <option value="dry">Hút Ẩm (Dry)</option>
                          <option value="fan">Chỉ Quạt Gió (Fan)</option>
                          <option value="heat">Sưởi Ấm (Heat)</option>
                        </select>
                      </div>

                      <div>
                        <label className="form-sub-label">Tốc độ quạt:</label>
                        <select
                          className="schedule-select-input"
                          value={formFanSpeed}
                          onChange={(e) =>
                            setFormFanSpeed(e.target.value as FanSpeed)
                          }
                        >
                          <option value="auto">Tự Động (Auto)</option>
                          <option value="silent">Êm Ái (Silent)</option>
                          <option value="low">Thấp (Low)</option>
                          <option value="medium">Vừa (Medium)</option>
                          <option value="high">Mạnh (High)</option>
                          <option value="turbo">Cực Đại (Turbo)</option>
                        </select>
                      </div>
                    </div>

                    {/* Eco Switch */}
                    <label className="eco-checkbox-row">
                      <input
                        type="checkbox"
                        checked={formEco}
                        onChange={(e) => setFormEco(e.target.checked)}
                      />
                      <Leaf size={15} color="#10b981" />
                      <span>Kích hoạt Eco tiết kiệm điện khi bật</span>
                    </label>
                  </div>
                )}

                {/* 4. Chọn Ngày Lặp Lại (Days of Week) */}
                <div className="form-group-block">
                  <div className="days-header-row">
                    <label className="form-field-label">
                      <Calendar size={15} />
                      <span>Lặp Lại Theo Ngày:</span>
                    </label>
                    <div className="days-preset-links">
                      <button
                        type="button"
                        onClick={() => handleSelectDayPreset("all")}
                      >
                        Mỗi ngày
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => handleSelectDayPreset("weekdays")}
                      >
                        T2-T6
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => handleSelectDayPreset("weekend")}
                      >
                        T7-CN
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => handleSelectDayPreset("once")}
                      >
                        1 lần
                      </button>
                    </div>
                  </div>

                  <div className="days-pills-row">
                    {DAYS_OF_WEEK.map((day) => {
                      const isSelected = formDays.includes(day.id);
                      return (
                        <button
                          key={day.id}
                          type="button"
                          className={`day-circle-pill ${isSelected ? "selected" : ""}`}
                          onClick={() => handleToggleDay(day.id)}
                          title={day.name}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Tên Gợi Nhớ (Label) */}
                <div className="form-group-block">
                  <label className="form-field-label">
                    <span>Tên Lịch Hẹn (Gợi nhớ):</span>
                  </label>
                  <input
                    type="text"
                    className="schedule-text-input"
                    placeholder="Ví dụ: Bật ngủ đêm, Tắt sáng sớm..."
                    value={formLabel}
                    onChange={(e) => setFormLabel(e.target.value)}
                  />
                </div>

                {/* Form Action Buttons */}
                <div className="modal-actions-row">
                  <button
                    type="button"
                    className="btn-cancel-modal"
                    onClick={() => setIsModalOpen(false)}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="btn-save-schedule">
                    <Check size={16} />
                    <span>
                      {editingSchedule
                        ? "Cập Nhật (Lưu SQL)"
                        : "Lưu Lịch Hẹn (Lưu SQL)"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="widget-card schedule-widget-container">
      {/* Toast notification banner */}
      {toastMessage && (
        <div className="schedule-toast-alert">
          <BellRing size={16} />
          <span>{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            style={{ marginLeft: "auto" }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Widget Header */}
      <div className="schedule-header-row">
        <div>
          <div
            className="widget-title"
            style={{
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              flexWrap: "wrap",
            }}
          >
            <Calendar size={18} color="#38bdf8" />
            <span>Lịch Hẹn Giờ Mở / Tắt</span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                fontSize: "0.68rem",
                padding: "0.15rem 0.45rem",
                borderRadius: "9999px",
                background: "rgba(16, 185, 129, 0.15)",
                color: "#10b981",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                fontWeight: 600,
              }}
            >
              {/* <Database size={10} />
              <span>Đồng bộ Realtime</span> */}
            </span>
          </div>
          <p
            style={{
              fontSize: "0.75rem",
              color: "var(--text-muted)",
              marginTop: "0.2rem",
            }}
          >
            Lưu trữ tập trung trong CSDL SQL PostgreSQL
          </p>
        </div>

        <button
          className="add-schedule-btn"
          onClick={handleOpenAddModal}
          title="Thêm lịch hẹn giờ mới"
        >
          <Plus size={15} />
          <span>Thêm Lịch</span>
        </button>
      </div>

      {/* Schedules List */}
      <div className="schedule-cards-list">
        {isLoading ? (
          <div className="empty-schedule-state">
            <Clock size={28} className="spin-icon" color="#38bdf8" />
            <p>Đang tải dữ liệu từ CSDL PostgreSQL...</p>
          </div>
        ) : schedules.length === 0 ? (
          <div className="empty-schedule-state">
            <Clock size={32} color="var(--text-muted)" />
            <p>
              Chưa có lịch hẹn nào trong CSDL. Bấm "Thêm Lịch" để tạo lịch tự
              động bật/tắt máy lạnh!
            </p>
          </div>
        ) : (
          schedules.map((sched) => {
            const isPowerOn = sched.action === "power_on";
            const isTesting = testingId === sched.id;
            return (
              <div
                key={sched.id}
                className={`schedule-card-item ${sched.enabled ? "active" : "disabled"}`}
              >
                {/* Left Info */}
                <div className="schedule-time-block">
                  <div className="sched-main-time">{sched.time}</div>

                  <div className="sched-label-row">
                    <span className="sched-label-text">{sched.label}</span>
                  </div>

                  {/* Days Badge */}
                  <div className="sched-repeat-badge">
                    <Calendar size={12} />
                    <span>{formatDaysLabel(sched.days)}</span>
                  </div>
                </div>

                {/* Center Details */}
                <div className="schedule-action-badge-group">
                  {isPowerOn ? (
                    <div className="action-pill on">
                      <Power size={13} />
                      <span>
                        BẬT: <strong>{sched.targetTemp}°C</strong> •{" "}
                        {(sched.mode || "cool").toUpperCase()} • Quạt{" "}
                        {(sched.fanSpeed || "auto").toUpperCase()}
                      </span>
                      {sched.eco && (
                        <span className="eco-tag">
                          <Leaf size={11} /> Eco
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="action-pill off">
                      <Power size={13} />
                      <span>TẮT MÁY LẠNH</span>
                    </div>
                  )}
                </div>

                {/* Right Controls */}
                <div className="schedule-controls-group">
                  {/* Test Run Button */}
                  <button
                    className={`sched-action-icon-btn ${isTesting ? "testing" : ""}`}
                    onClick={() => handleTestRun(sched)}
                    title="Chạy thử nghiệm lệnh này ngay lập tức"
                    style={{ color: "#38bdf8" }}
                  >
                    {isTesting ? (
                      <CheckCircle2 size={15} color="#10b981" />
                    ) : (
                      <Play size={14} />
                    )}
                  </button>

                  {/* Switch Toggle */}
                  <label
                    className="schedule-switch"
                    title={
                      sched.enabled ? "Tắt lịch này" : "Bật kích hoạt lịch này"
                    }
                  >
                    <input
                      type="checkbox"
                      checked={sched.enabled}
                      onChange={() => handleToggleEnable(sched.id)}
                    />
                    <span className="switch-slider"></span>
                  </label>

                  {/* Edit Button */}
                  <button
                    className="sched-action-icon-btn edit"
                    onClick={() => handleOpenEditModal(sched)}
                    title="Chỉnh sửa lịch hẹn"
                  >
                    <Edit2 size={15} />
                  </button>

                  {/* Delete Button */}
                  <button
                    className="sched-action-icon-btn delete"
                    onClick={() => handleDeleteSchedule(sched.id)}
                    title="Xóa lịch hẹn"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Render Portal Modal Dialog */}
      {modalDialog}
    </div>
  );
};
