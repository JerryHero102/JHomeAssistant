# Hướng Dẫn & Prompt Triển Khai Server - HomeAssistantProject

Tài liệu này bao gồm **Prompt mẫu dành cho AI Agent** (nếu bạn dùng AI trên server) và **Bộ lệnh Terminal từng bước** để triển khai dự án lên máy chủ Linux / VPS.

---

## 🤖 PROMPT DÀNH CHO AI TRÊN SERVER (Copy & Paste vào AI Agent)

```text
Bạn là một Senior DevOps & Fullstack Engineer. Hãy giúp tôi thiết lập và vận hành dự án HomeAssistantProject trên server Linux này.

### Thông tin dự án:
- Frontend/Backend: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- Database: PostgreSQL (sử dụng pgcrypto và uuid-ossp)
- Giao thức điều khiển thiết bị:
  1. Comfee AC: Python bridge qua scripts/lan_bridge.py (thư viện msmart-ng)
  2. ESP32-C3 Hub: REST API qua HTTP (IP 192.168.1.46, header X-ESP-KEY: jerry-hub-secure-2026) hoặc Serial USB fallback.

### Yêu cầu thực hiện:
1. Kiểm tra môi trường hệ thống (Node.js >= 18.x, npm, Python 3, PostgreSQL). Nếu chưa có, hướng dẫn hoặc cài đặt chúng.
2. Cài đặt Python Virtual Environment và dependencies:
   - Tạo venv tại `venv/`
   - Cài đặt thư viện: `pip install -r scripts/requirements.txt`
3. Cấu hình cơ sở dữ liệu PostgreSQL:
   - Tạo cơ sở dữ liệu `home_assistant`
   - Khôi phục toàn bộ schema và dữ liệu từ file `database_backup.sql`:
     `psql -U postgres -d home_assistant -f database_backup.sql`
4. Cấu hình biến môi trường:
   - Sao chép file `.env.example` thành `.env`
   - Cập nhật thông tin kết nối DB (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE) và PYTHON_PATH (trỏ tới `$(pwd)/venv/bin/python`)
5. Cài đặt package & Build Next.js:
   - Chạy `npm install`
   - Chạy `npm run build`
6. Chạy ứng dụng dưới dạng Production Service:
   - Dùng PM2 để quản lý process: `pm2 start npm --name "home-assistant" -- start`
   - Đảm bảo app tự khởi động lại khi reboot: `pm2 save && pm2 startup`
7. Kiểm tra ứng dụng:
   - Gửi request test tới `http://localhost:3000`
   - Đăng nhập thử với tài khoản admin mặc định:
     Email: `jerrykhanh707@gmail.com`
     Mật khẩu: `kevqeg-bakTeq-4mubwi$&!#`
   - Kiểm tra log kết nối AC và ESP32.
```

---

## 🛠️ HƯỚNG DẪN TỰ CHẠY BẰNG LỆNH TERMINAL (Manual Runbook)

### Bước 1: Chuyển mã nguồn lên Server

Từ máy tính cá nhân của bạn, chạy lệnh sau để upload gói mã nguồn lên server:

```bash
# Thay username và server_ip bằng thông tin server của bạn
scp /home/maivankhanh/Documents/HomeAssistantProject_server_ready.tar.gz username@server_ip:~/
```

Trên server, giải nén thư mục:
```bash
tar -xzvf HomeAssistantProject_server_ready.tar.gz
cd HomeAssistantProject
```

---

### Bước 2: Cài đặt các gói phụ thuộc hệ thống (Ubuntu / Debian)

```bash
sudo apt update && sudo apt install -y curl git postgresql postgresql-contrib python3 python3-venv python3-pip

# Cài đặt Node.js 20 LTS (nếu server chưa có)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Cài đặt PM2 để chạy nền
sudo npm install -g pm2
```

---

### Bước 3: Khôi phục Database PostgreSQL

```bash
# Tạo user và database (chạy dưới quyền postgres)
sudo -u postgres psql -c "CREATE DATABASE home_assistant;"
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'your_postgres_password';"

# Import dữ liệu từ database_backup.sql
sudo -u postgres psql -d home_assistant -f database_backup.sql
```

---

### Bước 4: Thiết lập môi trường Python

```bash
# Tạo môi trường ảo
python3 -m venv venv

# Cài đặt thư viện điều khiển Comfee AC & ESP32
./venv/bin/pip install -r scripts/requirements.txt
```

---

### Bước 5: Cấu hình file `.env`

Tạo file `.env` từ `.env.example`:
```bash
cp .env.example .env
nano .env
```

Điền các thông số chính xác:
```env
NODE_ENV=production
PORT=3000

PGHOST=127.0.0.1
PGPORT=5432
PGUSER=postgres
PGPASSWORD=your_postgres_password
PGDATABASE=home_assistant

JWT_SECRET=smart_home_assistant_master_jwt_secret_key_2026_super_secure
ENCRYPTION_SECRET=5f8e3d2a9b1c7e4f0a2d4c6e8b0a2c4e6f8a0b2d4e6f8a0b2d4e6f8a0b2d4e6f
EMAIL_PEPPER=smart_home_comfee_secure_pepper_2026

# Đường dẫn tuyệt đối đến python trong venv vừa tạo
PYTHON_PATH=/home/username/HomeAssistantProject/venv/bin/python
```

---

### Bước 6: Cài đặt dependencies, Build & Chạy với PM2

```bash
# Cài đặt thư viện Node
npm install

# Build Next.js production
npm run build

# Khởi chạy bằng PM2
pm2 start npm --name "home-assistant" -- start -- -p 3000

# Lưu cấu hình PM2 để tự động chạy khi reboot server
pm2 save
pm2 startup
```

---

### Bước 7: Lưu ý quan trọng về Mạng (LAN vs Cloud VPS)

> [!IMPORTANT]
> - **Nếu server đặt cùng mạng LAN nhà bạn (Mini PC, Raspberry Pi, Home Server):** Server sẽ trực tiếp kết nối tới ESP32-C3 (`192.168.1.46`) và điều khiển máy lạnh Comfee qua mạng nội bộ mượt mà.
> - **Nếu server là Cloud VPS (DigitalOcean, AWS, Linode...):** VPS bên ngoài Internet không thể tự kết nối trực tiếp vào IP nội bộ `192.168.1.46` ở nhà bạn. Bạn cần cài **Tailscale** hoặc **WireGuard** trên cả VPS và một máy/router ở nhà (hoặc bật subnet router trên Tailscale) để tạo đường hầm an toàn kết nối VPS về mạng gia đình.
