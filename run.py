#!/usr/bin/env python3
"""
Hệ Sinh Thái J (Jerry Smart Home Ecosystem) - 100% Python Full-Stack Launcher
Starts:
1. Unified Python FastAPI Full-Stack Server (Port 3000)
   - Serves High-Performance UI directly with Jinja2 & Tailwind/Glassmorphism CSS
   - Real-Time Hardware Communication with ESP32-C3 via WebSocket & AsyncIO
   - Zero Node.js / Zero npm dependency
"""

import sys
import os
import signal
import subprocess
import time

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
VENV_PYTHON = "/home/maivankhanh/.local/share/comfee-venv/bin/python"
if not os.path.exists(VENV_PYTHON):
    VENV_PYTHON = sys.executable

processes = []

def cleanup(sig=None, frame=None):
    print("\n[HỆ SINH THÁI J] Đang dừng máy chủ...")
    for p in processes:
        try:
            p.terminate()
            p.wait(timeout=2)
        except Exception:
            try:
                p.kill()
            except Exception:
                pass
    print("[HỆ SINH THÁI J] Đã tắt toàn bộ hệ thống an toàn!")
    sys.exit(0)

signal.signal(signal.SIGINT, cleanup)
signal.signal(signal.SIGTERM, cleanup)

def main():
    print("=" * 64)
    print("  🏠 HỆ SINH THÁI J - JERRY SMART HOME (100% PYTHON FULL-STACK)")
    print("=" * 64)
    print("  🚀 Đang khởi động máy chủ FastAPI Hub trên cổng 3000...")
    
    server_proc = subprocess.Popen(
        [VENV_PYTHON, "backend/server.py"],
        cwd=BASE_DIR,
    )
    processes.append(server_proc)

    time.sleep(1.2)

    print("\n" + "=" * 64)
    print("  ✅ HỆ THỐNG ĐÃ SẴN SÀNG!")
    print("  🌐 Dashboard: http://localhost:3000")
    print("  ⚡ ESP32-C3 Target: 192.168.1.43")
    print("  (Nhấn Ctrl + C để dừng hệ thống)")
    print("=" * 64 + "\n")

    while True:
        time.sleep(1)
        if server_proc.poll() is not None:
            print("[WARN] Máy chủ đã dừng!")
            cleanup()

if __name__ == "__main__":
    main()
