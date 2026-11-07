# ❄️ Comfee Smart Home Assistant Dashboard

Giao diện Web điều khiển máy lạnh **Comfee** thông minh, hiện đại và chuẩn Responsive, được xây dựng bằng **Next.js & React**. Ứng dụng hỗ trợ kết nối trực tiếp tài khoản đám mây Comfee (NetHome Plus / MSmartHome), máy chủ Home Assistant và chế độ Mô phỏng Demo tương tác cao.

---

## 🌟 Tính Năng Nổi Bật

1. **Điều Khiển Nhiệt Độ Trực Quan (Thermostat Dial)**
   - Vòng xoay nhiệt độ kỹ thuật số SVG với hiệu ứng ánh sáng động theo chế độ (Cool: Xanh băng tuyết, Heat: Cam ấm, Dry: Xanh bạc hà, Fan: Tím khói, Eco: Xanh lá).
   - Nút tăng/giảm nhiệt độ chính xác từng 1°C kèm âm thanh phản hồi xúc giác (Web Audio Synthesizer).
   - Hiển thị nhiệt độ phòng thực tế (Indoor Temp) và độ ẩm (Humidity).

2. **Đa Chế Độ & Quạt Gió Toàn Diện**
   - **Chế độ HVAC**: Làm Lạnh (*Cool*), Tự Động (*Auto*), Hút Ẩm (*Dry*), Sưởi Ấm (*Heat*), Quạt Gió (*Fan Only*).
   - **Tốc độ quạt (6 cấp độ)**: Tự động (*Auto*), Êm ái (*Silent*), Thấp (*Low*), Vừa (*Medium*), Mạnh (*High*), Siêu tốc (*Turbo*).

3. **Kịch Bản Thông Minh 1-Chạm (Smart Presets)**
   - 🌙 **Good Night (Ngủ Ngon)**: 26°C, Quạt êm ái, Tắt đèn LED mặt máy, Kích hoạt Sleep mode.
   - ⚡ **Turbo Chill (Làm Lạnh Nhanh)**: 18°C, Quạt cực đại, Turbo Boost làm mát tức thì.
   - 🌿 **Eco Save (Tiết Kiệm Điện)**: 26°C, Chế độ Eco tối ưu hóa điện năng tiêu thụ.
   - 💼 **Work Focus (Tập Trung)**: 24°C, Quạt vừa phải, Đảo gió 4 hướng.

4. **Tính Năng Nâng Cao & Đảo Gió 4 Chiều**
   - Đảo gió Lên/Xuống (Vertical Swing ↕️) & Trái/Phải (Horizontal Swing ↔️).
   - Bật/Tắt màn hình hiển thị LED trên thân máy lạnh.
   - Hẹn giờ tự tắt (Sleep Timer: 30 phút, 1 giờ, 2 giờ, 4 giờ, 8 giờ).

5. **Giám Sát Năng Lượng & Độ Sạch Màng Lọc**
   - Đo công suất tiêu thụ điện tức thời (Watts).
   - Tổng điện năng tiêu thụ trong ngày (kWh) & ước tính tiền điện theo giá VNĐ.
   - Thanh theo dõi độ sạch màng lọc không khí (Air Filter Health %).

6. **Đa Thiết Bị & Đa Nguồn Kết Nối**
   - Quản lý đồng thời nhiều máy lạnh trong nhà (Phòng khách, Phòng ngủ, Phòng làm việc, ...).
   - **Comfee Cloud**: Đăng nhập tài khoản NetHome Plus / MSmartHome / SmartHome để quét và điều khiển thiết bị thật.
   - **Home Assistant API**: Kết nối trực tiếp qua REST API (URL + Long-Lived Token + `climate.entity_id`).
   - **Chế độ Mô Phỏng (Demo)**: Trải nghiệm tương tác mượt mà không cần thiết bị vật lý.

---

## 🚀 Hướng Dẫn Chạy Ứng Dụng

Ứng dụng đang được cấu hình và chạy tại thư mục:
`/home/maivankhanh/Documents/HomeAssistantProject`

### 1. Khởi động Web Dashboard:
```bash
cd /home/maivankhanh/Documents/HomeAssistantProject
npm run dev
```
Truy cập trên trình duyệt máy tính hoặc điện thoại cùng mạng WiFi:
- **Máy nội bộ**: `http://localhost:3000`
- **Thiết bị trong mạng LAN**: `http://192.168.1.26:3000`

---

## 🛠️ Cấu Trúc Mã Nguồn

```
src/
├── app/
│   ├── api/
│   │   ├── cloud/login/route.ts   # Xử lý xác thực Comfee Cloud & Home Assistant
│   │   ├── control/route.ts       # Xử lý lệnh điều khiển máy lạnh
│   │   └── devices/route.ts       # Lấy danh sách & thêm máy lạnh
│   ├── globals.css                # Hệ thống CSS Design System
│   ├── layout.tsx                 # Root layout & meta tags
│   └── page.tsx                   # Trang Dashboard chính
├── components/
│   ├── Header.tsx                 # Header, đồng hồ, thời tiết, trạng thái kết nối
│   ├── DeviceTabs.tsx             # Chuyển đổi giữa các phòng/máy lạnh
│   ├── ThermostatDial.tsx         # Vòng xoay kỹ thuật số SVG Thermostat
│   ├── ModeSelector.tsx           # Chọn chế độ HVAC
│   ├── FanSpeedControl.tsx        # Điều chỉnh tốc độ quạt gió
│   ├── QuickPresets.tsx           # Các kịch bản làm lạnh 1-chạm
│   ├── AdvancedControls.tsx       # Đảo gió 4 hướng, đèn LED, hẹn giờ, Eco, Turbo
│   ├── EnergyMonitor.tsx          # Giám sát công suất (W), kWh, độ sạch màng lọc
│   ├── SettingsModal.tsx          # Cấu hình tài khoản Cloud / Home Assistant
│   └── AddDeviceModal.tsx         # Thêm phòng/thiết bị mới
├── lib/
│   ├── mideaCloud.ts              # Thư viện giao tiếp Midea/Comfee Cloud API
│   ├── homeAssistantClient.ts     # Client giao tiếp Home Assistant REST API
│   └── deviceStore.ts             # Quản lý trạng thái và mô phỏng vật lý
├── types/
│   └── ac.ts                      # Định nghĩa TypeScript Types
└── utils/
    └── soundEffects.ts            # Bộ tổng hợp âm thanh Web Audio API
```
