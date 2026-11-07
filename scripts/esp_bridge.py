#!/usr/bin/env python3
"""
ESP32-C3 Serial Bridge for HomeAssistantProject
High-speed UART communication via USB-C /dev/ttyACM0
"""

import sys
import json
import time

SERIAL_PORT = "/dev/ttyACM0"
BAUD_RATE = 115200

def run_command(cmd: str):
    import os
    if not os.path.exists(SERIAL_PORT):
        print(json.dumps({
            "success": False,
            "online": False,
            "message": f"Không tìm thấy cổng {SERIAL_PORT}. Vui lòng cắm cáp USB-C của ESP32."
        }))
        return

    try:
        import serial
    except ImportError:
        print(json.dumps({
            "success": False,
            "online": False,
            "message": "Thiếu thư viện pyserial"
        }))
        return

    try:
        ser = serial.Serial(SERIAL_PORT, BAUD_RATE, timeout=1.0)
        time.sleep(0.1)
        ser.reset_input_buffer()

        ser.write(f"{cmd.upper()}\n".encode("utf-8"))
        ser.flush()

        raw = ser.readline().decode("utf-8", errors="replace").strip()
        ser.close()

        if raw.startswith("{") and raw.endswith("}"):
            data = json.loads(raw)
            data["success"] = True
            data["port"] = SERIAL_PORT
            print(json.dumps(data))
        else:
            print(json.dumps({
                "success": True,
                "online": True,
                "raw": raw,
                "port": SERIAL_PORT
            }))
    except Exception as e:
        print(json.dumps({
            "success": False,
            "online": False,
            "port": SERIAL_PORT,
            "message": str(e)
        }))

if __name__ == "__main__":
    action = sys.argv[1] if len(sys.argv) > 1 else "STATUS"
    run_command(action)
