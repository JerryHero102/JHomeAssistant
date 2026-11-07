#!/usr/bin/env python3
"""
Ultra-Fast Pure Local Midea/Comfee LAN Bridge
Zero Cloud Dependency - Direct LAN Socket on Port 6444 with Auto-Discovery
"""

import sys
import json
import asyncio
from datetime import datetime
from msmart.device import AirConditioner as AC
from msmart.discover import Discover

DEFAULT_IP = "192.168.1.37"
DEVICE_PORT = 6444
DEVICE_ID = 150633093485098
DEVICE_TOKEN = "fa12c00545c8290f27f3fc2383f03c02717cf0a97f4fba60b0ea69f49fe547c2c279d5e8e44039ce4ea79e6b2c202d1aefca8c4897cb6ec021a5cc7a4e06d3e1"
DEVICE_KEY = "334746b0dc474b2d95594fe982da37bf6ede882eb43e48bd851a034a2ab058c3"

MODE_MAP = {
    AC.OperationalMode.AUTO: 'auto',
    AC.OperationalMode.COOL: 'cool',
    AC.OperationalMode.DRY: 'dry',
    AC.OperationalMode.HEAT: 'heat',
    AC.OperationalMode.FAN_ONLY: 'fan',
}

FAN_MAP = {
    AC.FanSpeed.AUTO: 'auto',
    AC.FanSpeed.SILENT: 'silent',
    AC.FanSpeed.LOW: 'low',
    AC.FanSpeed.MEDIUM: 'medium',
    AC.FanSpeed.HIGH: 'high',
    AC.FanSpeed.MAX: 'turbo',
}

def to_mode_enum(mode_str: str) -> AC.OperationalMode:
    mode_str = mode_str.lower()
    if mode_str == 'auto': return AC.OperationalMode.AUTO
    if mode_str == 'dry': return AC.OperationalMode.DRY
    if mode_str == 'heat': return AC.OperationalMode.HEAT
    if mode_str == 'fan': return AC.OperationalMode.FAN_ONLY
    return AC.OperationalMode.COOL

def to_fan_enum(fan_str: str) -> AC.FanSpeed:
    fan_str = fan_str.lower()
    if fan_str == 'silent': return AC.FanSpeed.SILENT
    if fan_str == 'low': return AC.FanSpeed.LOW
    if fan_str == 'medium': return AC.FanSpeed.MEDIUM
    if fan_str == 'high': return AC.FanSpeed.HIGH
    if fan_str in ('turbo', 'max'): return AC.FanSpeed.MAX
    return AC.FanSpeed.AUTO

async def try_discover_ip() -> str | None:
    """Tự động tìm kiếm IP mới của máy lạnh trong dải mạng hiện tại"""
    try:
        devices = await asyncio.wait_for(Discover.discover(timeout=3, auto_connect=False), timeout=4.0)
        for d in devices:
            if getattr(d, 'id', None) == DEVICE_ID or getattr(d, 'type', None) == 0xAC:
                return str(d.ip)
    except Exception:
        pass
    return None

async def connect_device(target_ip: str) -> tuple[AC, str]:
    """Kết nối và xác thực với máy lạnh, có tự động tìm lại IP nếu IP cũ timeout"""
    last_err = None
    ips_to_try = [target_ip]
    if DEFAULT_IP != target_ip:
        ips_to_try.append(DEFAULT_IP)

    for ip in ips_to_try:
        try:
            dev = AC(ip=ip, port=DEVICE_PORT, device_id=DEVICE_ID)
            await asyncio.wait_for(dev.authenticate(token=DEVICE_TOKEN, key=DEVICE_KEY), timeout=3.5)
            await asyncio.wait_for(dev.refresh(), timeout=3.5)
            return dev, ip
        except Exception as e:
            last_err = e

    # Nếu cả 2 IP đều không được, thử discover trên mạng nội bộ
    discovered_ip = await try_discover_ip()
    if discovered_ip and discovered_ip not in ips_to_try:
        try:
            dev = AC(ip=discovered_ip, port=DEVICE_PORT, device_id=DEVICE_ID)
            await asyncio.wait_for(dev.authenticate(token=DEVICE_TOKEN, key=DEVICE_KEY), timeout=3.5)
            await asyncio.wait_for(dev.refresh(), timeout=3.5)
            return dev, discovered_ip
        except Exception as e:
            last_err = e

    raise last_err or Exception(f"Không thể kết nối đến máy lạnh Comfee tại {target_ip}")

def build_device_dict(dev: AC, current_ip: str) -> dict:
    mode_str = MODE_MAP.get(dev.operational_mode, 'cool')
    fan_str = FAN_MAP.get(dev.fan_speed, 'auto')

    swing_v = dev.swing_mode in [AC.SwingMode.VERTICAL, AC.SwingMode.BOTH]
    swing_h = dev.swing_mode in [AC.SwingMode.HORIZONTAL, AC.SwingMode.BOTH]

    power = bool(dev.power_state)
    target_temp = float(dev.target_temperature) if dev.target_temperature is not None else 26.0
    indoor_temp = float(dev.indoor_temperature) if dev.indoor_temperature is not None else 27.5
    outdoor_temp = float(dev.outdoor_temperature) if dev.outdoor_temperature is not None else 32.0
    indoor_humidity = int(getattr(dev, 'indoor_humidity', 55) or 55)

    return {
        "success": True,
        "id": f"comfee-real-{DEVICE_ID}",
        "name": "Máy Lạnh Comfee (Phòng Khách)",
        "room": "Phòng Khách",
        "model": "Comfee Inverter (39C337AA0000)",
        "ip": current_ip,
        "online": bool(dev.online),
        "power": power,
        "targetTemp": round(target_temp, 1),
        "indoorTemp": round(indoor_temp, 1),
        "outdoorTemp": round(outdoor_temp, 1),
        "indoorHumidity": indoor_humidity,
        "mode": mode_str,
        "fanSpeed": fan_str,
        "swingVertical": swing_v,
        "swingHorizontal": swing_h,
        "eco": bool(dev.eco),
        "turbo": bool(dev.turbo),
        "sleep": bool(dev.sleep),
        "screenDisplay": bool(dev.display_on),
        "buzzerFeedback": True,
        "lastUpdated": datetime.now().isoformat(),
    }

async def query_device(ip: str):
    try:
        dev, active_ip = await connect_device(ip)
        result = build_device_dict(dev, active_ip)
        print(json.dumps(result))
        return result
    except Exception as e:
        print(json.dumps({"success": False, "message": str(e), "ip": ip}))

async def control_device(updates_json: str, ip: str):
    try:
        updates = json.loads(updates_json)
        dev, active_ip = await connect_device(ip)

        if 'power' in updates:
            dev.power_state = bool(updates['power'])
        if 'targetTemp' in updates:
            dev.target_temperature = float(updates['targetTemp'])
        if 'mode' in updates:
            dev.operational_mode = to_mode_enum(updates['mode'])
        if 'fanSpeed' in updates:
            dev.fan_speed = to_fan_enum(updates['fanSpeed'])
        if 'eco' in updates:
            dev.eco = bool(updates['eco'])
        if 'turbo' in updates:
            dev.turbo = bool(updates['turbo'])
        if 'sleep' in updates:
            dev.sleep = bool(updates['sleep'])
        if 'screenDisplay' in updates:
            dev.display_on = bool(updates['screenDisplay'])
        if 'swingVertical' in updates:
            dev.swing_mode = AC.SwingMode.VERTICAL if updates['swingVertical'] else AC.SwingMode.OFF

        # Kích hoạt tiếng bíp phản hồi vật lý từ máy lạnh
        dev.beep = True

        # Gửi lệnh áp dụng tới máy lạnh
        await asyncio.wait_for(dev.apply(), timeout=5.0)

        # Chờ 0.2s để vi điều khiển máy lạnh ghi nhận và cập nhật cảm biến
        await asyncio.sleep(0.25)
        await asyncio.wait_for(dev.refresh(), timeout=4.0)

        device_dict = build_device_dict(dev, active_ip)
        result = {
            "success": True,
            "device": device_dict,
        }
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"success": False, "message": str(e), "ip": ip}))

if __name__ == "__main__":
    # Args format:
    # 1) python lan_bridge.py query [ip]
    # 2) python lan_bridge.py control [ip] [updates_json]
    target_ip = DEFAULT_IP

    if len(sys.argv) > 1 and sys.argv[1] == "control":
        if len(sys.argv) >= 4:
            target_ip = sys.argv[2]
            raw_updates = sys.argv[3]
        elif len(sys.argv) == 3:
            raw_updates = sys.argv[2]
        else:
            raw_updates = "{}"
        asyncio.run(control_device(raw_updates, target_ip))
    else:
        if len(sys.argv) >= 3:
            target_ip = sys.argv[2]
        asyncio.run(query_device(target_ip))
