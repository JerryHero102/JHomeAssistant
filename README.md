# 🏠 Jerry's Home - 100% Python Full-Stack

Hệ thống điều khiển nhà thông minh hiệu năng cao được xây dựng theo kiến trúc **100% Python Full-Stack thuần túy**:
- **Full-Stack Engine:** **Python 3 + FastAPI + Jinja2 Templates + WebSockets + psutil + httpx** — Đảm nhận 100% từ giao diện người dùng (HTML5, Tailwind/Glassmorphism CSS, hiệu ứng âm thanh Web Audio, PWA) cho đến xử lý phần cứng và API thời gian thực.
- **Hoàn Toàn Không Dùng Node.js / Next.js:** Tiết kiệm tối đa tài nguyên RAM và CPU cho máy chủ server / mini PC. Không cần build, không cần `npm install` hay `npm run dev`.
- **Loại Bỏ Hoàn Toàn Máy Lạnh (Comfee AC):** Dự án tập trung 100% vào hệ sinh thái phần cứng ESP32-C3 Smart Hub (Đèn Rơ-le 1, Quạt Rơ-le 2, Cảm biến nhiệt độ/độ ẩm DHT11, Auto Fan) và giám sát hệ thống server.

---

## ⚡ Điểm Nổi Bật

1. **Khởi Động Tức Thì (Instant Boot):** Máy chủ Python khởi động chỉ trong ~1 giây, phục vụ ngay lập tức trên cổng 3000.
2. **Thời Gian Thực WebSocket (Real-Time Push):** Dữ liệu cảm biến DHT11, trạng thái rơ-le và tải CPU/RAM được stream liên tục qua WebSocket, giao diện cập nhật mượt mà 0ms.
3. **PWA Chuẩn Di Động (Installable App):** Hỗ trợ đầy đủ Web App Manifest và Service Worker, có thể "Thêm vào màn hình chính" (Add to Home Screen) trên iPhone và Android như ứng dụng native.
4. **Bảo Mật Khóa Quản Trị (Master Key):** Xác thực phiên làm việc an toàn qua Cookie HttpOnly với mã hóa `hmac.compare_digest`.
5. **Giám Sát Phần Cứng Trực Tiếp:** Đo tải CPU, RAM, ổ đĩa, nhiệt độ và thời gian hoạt động của Host qua `psutil`.

---

## 🚀 Cách Khởi Động Dự Án

Chỉ cần chạy 1 lệnh duy nhất:

```bash
cd ~/Documents/HomeAssistantProject
python3 run.py
```
*(Hoặc `./start.sh`)*

### Truy cập Giao Diện Dashboard:
- Trên máy tính: **[http://localhost:3000](http://localhost:3000)**
- Trên điện thoại (cùng mạng Wi-Fi): `http://<IP_MÁY_CHỦ>:3000`

---

## 📁 Cấu Trúc Dự Án

```text
HomeAssistantProject/
├── run.py                 # Bộ khởi chạy chính (100% Python FastAPI trên cổng 3000)
├── start.sh               # Lệnh bash chạy nhanh
├── backend/
│   └── server.py          # Server FastAPI Full-Stack (HTML, REST API, WebSocket, psutil)
├── templates/
│   ├── index.html         # Giao diện Dashboard Hệ Sinh Thái J (Overview, ESP32 Hub, System Monitor, Settings)
│   └── login.html         # Giao diện đăng nhập Khóa Quản Trị (Master Key)
├── public/
│   ├── css/style.css      # Toàn bộ CSS giao diện Dark Slate & Glassmorphism
│   ├── manifest.json      # PWA App Manifest
│   ├── sw.js              # Service Worker PWA
│   └── icons/             # Bộ icon ứng dụng PWA
├── scripts/
│   ├── esp_bridge.py      # UART Serial fallback bridge cho ESP32-C3
│   └── requirements.txt   # Danh sách thư viện Python
└── .esp_ip                 # IP gần nhất của ESP32; backend tự quét lại subnet /24 nếu DHCP đổi IP
```

### Tự tìm lại ESP32 khi router cấp IP mới

Backend kiểm tra ESP32 tại IP gần nhất trong `.esp_ip`. Nếu thiết bị không phản hồi,
backend tự quét subnet `/24` hiện tại, nhận diện hub qua trạng thái relay và tự lưu IP
mới tìm được. Quá trình dò lại được giới hạn tần suất để tránh quét mạng liên tục.

Để kết nối ổn định nhất sau khi mất điện, nên tạo **DHCP reservation / Address
Reservation** trong router cho MAC address của ESP32. Khi đó router luôn cấp cùng một
IP; cơ chế tự quét vẫn là phương án dự phòng nếu IP thay đổi.
