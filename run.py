#!/usr/bin/env python3
"""
Jerry Khanh Smart Home Hub - Unified Launcher
Starts:
1. Python FastAPI Backend (Port 8000) - Direct Hardware Control (Comfee LAN & ESP32)
2. React Next.js Frontend (Port 3000) - Full Interactive Dashboard UI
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
    print("\n[HUB] Dang dung tat ca cac tien trinh...")
    for p in processes:
        try:
            p.terminate()
            p.wait(timeout=2)
        except Exception:
            try:
                p.kill()
            except Exception:
                pass
    print("[HUB] Da tat toan bo he thong!")
    sys.exit(0)

signal.signal(signal.SIGINT, cleanup)
signal.signal(signal.SIGTERM, cleanup)

def main():
    print("=" * 60)
    print("  🏠 JERRY KHANH SMART HOME HUB (HYBRID OPTIMIZED ARCHITECTURE)")
    print("=" * 60)
    print("  🚀 [1/2] Khoi dong Python FastAPI Backend tren cong 8000...")
    
    backend_proc = subprocess.Popen(
        [VENV_PYTHON, "backend/server.py"],
        cwd=BASE_DIR,
    )
    processes.append(backend_proc)

    # Wait 1.5s for FastAPI to bind
    time.sleep(1.5)

    print("  🎨 [2/2] Khoi dong React / Next.js Frontend tren cong 3000...")
    frontend_proc = subprocess.Popen(
        ["npm", "run", "dev"],
        cwd=BASE_DIR,
    )
    processes.append(frontend_proc)

    print("\n" + "=" * 60)
    print("  ✅ HE THONG DA SAN SANG!")
    print("  🌐 Dashboard: http://localhost:3000")
    print("  ⚡ Backend API: http://localhost:8000")
    print("  (Nhan Ctrl + C de tat toan bo he thong)")
    print("=" * 60 + "\n")

    while True:
        time.sleep(1)
        # If any process died unexpectedly
        if backend_proc.poll() is not None:
            print("[WARN] Backend da dung dot ngot!")
            cleanup()
        if frontend_proc.poll() is not None:
            print("[WARN] Frontend da dung dot ngot!")
            cleanup()

if __name__ == "__main__":
    main()
