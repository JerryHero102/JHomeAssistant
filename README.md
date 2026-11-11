# 🏠 Jerry Khanh Smart Home Hub (Optimized Hybrid Architecture)

Hệ thống điều khiển nhà thông minh hiệu năng cao được xây dựng theo kiến trúc **Hybrid chuẩn mực**:
- **Frontend (Giao diện):** **React 19 + TypeScript + Next.js 16 (Turbopack)** — Giữ trọn vẹn 100% giao diện đẹp mắt, vòng xoay Thermostat Dial cho máy lạnh Comfee, Dashboard tổng quan, giám sát hệ thống, lịch trình tự động, hiệu ứng âm thanh và dark theme cao cấp.
- **Backend (Hệ thống):** **Python FastAPI + Async Socket (Port 8000)** — Đảm nhận 100% việc giao tiếp phần cứng, trực tiếp điều khiển máy lạnh Comfee qua mạng LAN Socket Port 6444 và ESP32-C3 Super Mini qua Wi-Fi REST API / Serial mà **không qua bất kỳ tiến trình trung gian nào**, tối ưu tốc độ tối đa!

---

## ⚡ Điểm Nổi Bật Về Tốc Độ

1. **Không Spawn Subprocess:** Toàn bộ lệnh điều khiển máy lạnh và ESP32 được xử lý trực tiếp trong Async Event Loop của FastAPI.
2. **Phản Hồi Tức Thì 0ms (Optimistic UI):** Vặn vòng xoay nhiệt độ hoặc bấm nút rơ-le, giao diện cập nhật ngay trong 1ms.
3. **Mạng Nội Bộ LAN Độc Lập:** Không phụ thuộc Cloud quốc tế.
4. **Giám Sát Phần Cứng Thực Tế:** Đọc CPU, RAM, Ổ đĩa, Uptime thời gian thực qua thư viện `psutil` của Python.

---

## 🚀 Cách Chạy Dự Án

Chỉ cần chạy 1 lệnh duy nhất để khởi động toàn bộ hệ thống:

```bash
cd ~/Documents/HomeAssistantProject
./start.sh
```
*(Hoặc gõ `python run.py`)*

### Truy cập Web Dashboard:
- Trên máy tính: **[http://localhost:3000](http://localhost:3000)**
- Trên điện thoại (cùng mạng Wi-Fi): `http://192.168.1.26:3000`

---

## 📁 Cấu Trúc Dự Án

```text
HomeAssistantProject/
├── run.py                 # Bộ khởi chạy hợp nhất (Frontend + FastAPI Backend)
├── start.sh               # Lệnh tắt chạy nhanh
├── backend/
│   ├── server.py          # FastAPI Backend (Comfee LAN socket, ESP32 HTTP, psutil, schedules)
│   └── schedules.json     # Dữ liệu lịch trình tự động
├── src/                   # Toàn bộ mã nguồn giao diện React / TypeScript
│   ├── components/
│   │   ├── views/         # ClimateView (Máy lạnh), Overview, SystemMonitor, Esp32View...
│   │   └── ...            # ThermostatDial, EnergyMonitor, QuickPresets...
│   └── app/               # Next.js Pages & Layout
├── scripts/               # Bộ công cụ phần cứng Python (lan_bridge, comfee_cli...)
└── next.config.mjs        # Cấu hình proxy tự động chuyển /api sang FastAPI port 8000
```
