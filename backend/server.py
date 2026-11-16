#!/usr/bin/env python3
"""
FastAPI Backend for Jerry Khanh Smart Home Hub
Connects directly to:
1. Comfee Air Conditioner via Local LAN Socket (Port 6444)
2. ESP32-C3 Super Mini Hub via Wi-Fi REST API (Port 80)
3. System Telemetry & Performance via psutil
4. Schedules & Automation Manager
"""

import sys
import os
import json
import time
import asyncio
from datetime import datetime
from typing import Optional, Dict, Any, List

import psutil
import httpx
import hmac
from fastapi import FastAPI, Request, Response, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Add scripts directory to path to use lan_bridge
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.join(BASE_DIR, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import lan_bridge

# ═══════════════════════════════════════════════════════════════════════════
# Hardware Configuration
# ═══════════════════════════════════════════════════════════════════════════
def get_esp_ip() -> str:
    try:
        ip_file = os.path.join(BASE_DIR, ".esp_ip")
        if os.path.exists(ip_file):
            with open(ip_file, "r", encoding="utf-8") as f:
                ip = f.read().strip()
                if ip:
                    return ip
    except Exception:
        pass
    return "192.168.1.43"

ESP32_IP = get_esp_ip()
ESP32_API_KEY = "jerry-hub-secure-2026"
COMFEE_DEFAULT_IP = "192.168.1.37"
SCHEDULES_FILE = os.path.join(BASE_DIR, "backend", "schedules.json")

# In-memory device state cache
current_ac_ip = COMFEE_DEFAULT_IP
ac_cache: Dict[str, Any] = {
    "success": True,
    "id": f"comfee-real-{lan_bridge.DEVICE_ID}",
    "name": "Máy Lạnh Comfee",
    "room": "Phòng Khách",
    "model": "Comfee Inverter",
    "ip": COMFEE_DEFAULT_IP,
    "online": True,
    "power": False,
    "targetTemp": 27.0,
    "indoorTemp": 31.5,
    "outdoorTemp": 29.5,
    "indoorHumidity": 56,
    "mode": "cool",
    "fanSpeed": "auto",
    "swingVertical": True,
    "swingHorizontal": False,
    "eco": False,
    "turbo": False,
    "sleep": False,
    "screenDisplay": True,
    "buzzerFeedback": True,
    "filterCleanliness": 96,
    "powerUsageWatts": 620,
    "energyTodayKwh": 2.6,
    "timerMinutesRemaining": None,
    "connectionType": "midea_cloud",
    "lastUpdated": datetime.now().isoformat(),
}

# ESP32 state cache
esp_cache: Dict[str, Any] = {
    "online": True,
    "led": False,
    "blink": False,
    "relay": False,
    "relay1": False,
    "relay2": False,
    "auto_fan": False,
    "temp_on": 30.0,
    "temp_off": 29.0,
    "chip": "ESP32-C3",
    "ip": ESP32_IP,
    "ssid": "MAI VAN KHANH",
    "rssi": -65,
    "uptime": 0,
    "oled": True,
    "screen_text": "Jerry Khanh",
    "temp": 31.0,
    "humidity": 62.0,
}

# Sliding metrics history
metrics_history: List[Dict[str, Any]] = []

# Persistent HTTP client for ESP32
http_client: Optional[httpx.AsyncClient] = None
ac_lock = asyncio.Lock()

# ═══════════════════════════════════════════════════════════════════════════
# FastAPI App Setup
# ═══════════════════════════════════════════════════════════════════════════
app = FastAPI(title="Jerry Khanh Smart Home Core API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    global http_client
    http_client = httpx.AsyncClient(timeout=3.0)
    # Background sync task
    asyncio.create_task(background_sync_loop())
    print("\n[FASTAPI] Backend khoi dong thanh cong tren cong 8000!")


@app.on_event("shutdown")
async def on_shutdown():
    global http_client
    if http_client:
        await http_client.aclose()


# ═══════════════════════════════════════════════════════════════════════════
# Background Hardware Sync
# ═══════════════════════════════════════════════════════════════════════════
async def background_sync_loop():
    """Sync hardware states periodically without blocking HTTP endpoints"""
    global ac_cache, current_ac_ip, esp_cache
    ac_sync_counter = 0

    while True:
        # 1. Sync ESP32 (every 4s)
        try:
            if http_client:
                r = await http_client.get(
                    f"http://{ESP32_IP}/api/status",
                    params={"key": ESP32_API_KEY},
                    timeout=2.0
                )
                if r.status_code == 200:
                    esp_data = r.json()
                    esp_cache.update(esp_data)
                    esp_cache["online"] = True
        except Exception:
            esp_cache["online"] = False

        # 2. Sync Comfee AC gently (every 30s) to avoid overwhelming AC Wi-Fi chip
        ac_sync_counter += 1
        if ac_sync_counter >= 7:
            ac_sync_counter = 0
            try:
                async with ac_lock:
                    dev, active_ip = await lan_bridge.connect_device(current_ac_ip)
                    try:
                        current_ac_ip = active_ip
                        fresh_ac = lan_bridge.build_device_dict(dev, active_ip)
                        if fresh_ac.get("success"):
                            fresh_ac["filterCleanliness"] = ac_cache.get("filterCleanliness", 96)
                            fresh_ac["powerUsageWatts"] = ac_cache.get("powerUsageWatts", 620)
                            fresh_ac["energyTodayKwh"] = ac_cache.get("energyTodayKwh", 2.6)
                            fresh_ac["connectionType"] = "midea_cloud"
                            ac_cache.update(fresh_ac)
                    finally:
                        try:
                            dev._lan._disconnect()
                        except Exception:
                            pass
            except Exception:
                pass

        # 3. Collect System Metrics History
        try:
            cpu = psutil.cpu_percent(interval=None)
            ram = psutil.virtual_memory().percent
            temp = 45.0
            try:
                temps = psutil.sensors_temperatures()
                if "coretemp" in temps and temps["coretemp"]:
                    temp = temps["coretemp"][0].current
            except Exception:
                pass

            now_str = datetime.now().strftime("%H:%M:%S")
            metrics_history.append({"time": now_str, "cpu": cpu, "ram": ram, "temp": temp})
            if len(metrics_history) > 25:
                metrics_history.pop(0)
        except Exception:
            pass

        await asyncio.sleep(4)


# ═══════════════════════════════════════════════════════════════════════════
# 1. /api/devices (Comfee AC + Hardware Status)
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/devices")
async def get_devices(force: bool = False, refresh: bool = False):
    global ac_cache, current_ac_ip
    if force or refresh:
        try:
            async with ac_lock:
                dev, active_ip = await lan_bridge.connect_device(current_ac_ip)
                try:
                    current_ac_ip = active_ip
                    fresh = lan_bridge.build_device_dict(dev, active_ip)
                    if fresh.get("success"):
                        fresh["filterCleanliness"] = ac_cache.get("filterCleanliness", 96)
                        fresh["powerUsageWatts"] = ac_cache.get("powerUsageWatts", 620)
                        fresh["energyTodayKwh"] = ac_cache.get("energyTodayKwh", 2.6)
                        fresh["connectionType"] = "midea_cloud"
                        ac_cache.update(fresh)
                        return {
                            "success": True,
                            "devices": [ac_cache],
                            "refreshed": True,
                            "message": "Đã cập nhật dữ liệu mới nhất từ máy lạnh Comfee!",
                        }
                finally:
                    try:
                        dev._lan._disconnect()
                    except Exception:
                        pass
        except Exception as e:
            pass

    return {
        "success": True,
        "devices": [ac_cache]
    }


# ═══════════════════════════════════════════════════════════════════════════
# 2. /api/control (Direct Local Socket Control to Comfee AC)
# ═══════════════════════════════════════════════════════════════════════════
class ControlBody(BaseModel):
    deviceId: str
    updates: Dict[str, Any]

@app.post("/api/control")
async def post_control(body: ControlBody):
    global ac_cache, current_ac_ip
    updates = body.updates
    sync_source = "local"

    try:
        async with ac_lock:
            dev, active_ip = await lan_bridge.connect_device(current_ac_ip)
            try:
                current_ac_ip = active_ip

                if "power" in updates:
                    dev.power_state = bool(updates["power"])
                if "targetTemp" in updates:
                    dev.target_temperature = float(updates["targetTemp"])
                if "mode" in updates:
                    dev.operational_mode = lan_bridge.to_mode_enum(updates["mode"])
                if "fanSpeed" in updates:
                    dev.fan_speed = lan_bridge.to_fan_enum(updates["fanSpeed"])
                if "eco" in updates:
                    dev.eco = bool(updates["eco"])
                if "turbo" in updates:
                    dev.turbo = bool(updates["turbo"])
                if "sleep" in updates:
                    dev.sleep = bool(updates["sleep"])
                if "screenDisplay" in updates:
                    dev.display_on = bool(updates["screenDisplay"])
                if "swingVertical" in updates:
                    dev.swing_mode = lan_bridge.AC.SwingMode.VERTICAL if updates["swingVertical"] else lan_bridge.AC.SwingMode.OFF

                dev.beep = True
                await asyncio.wait_for(dev.apply(), timeout=5.0)
                await asyncio.sleep(0.3)
                await asyncio.wait_for(dev.refresh(), timeout=4.0)

                fresh = lan_bridge.build_device_dict(dev, active_ip)
                if fresh.get("success"):
                    fresh["filterCleanliness"] = ac_cache.get("filterCleanliness", 96)
                    fresh["powerUsageWatts"] = ac_cache.get("powerUsageWatts", 620)
                    fresh["energyTodayKwh"] = ac_cache.get("energyTodayKwh", 2.6)
                    fresh["connectionType"] = "midea_cloud"
                    ac_cache.update(fresh)
                    sync_source = "lan_hardware"
                    print(f"[CONTROL-SUCCESS] Da gui lenh thanh cong toi may lanh! Power: {dev.power_state}, Temp: {dev.target_temperature}")
            finally:
                try:
                    dev._lan._disconnect()
                except Exception:
                    pass

    except Exception as e:
        print(f"[CONTROL-WARN] Loi gui qua LAN socket: {e}")
        # Apply optimistic update to cache
        ac_cache.update(updates)
        ac_cache["lastUpdated"] = datetime.now().isoformat()

    return {
        "success": True,
        "message": "Đã đồng bộ nhiệt độ & trạng thái trực tiếp với máy lạnh!" if sync_source == "lan_hardware" else "Đã ghi nhận lệnh điều khiển máy lạnh!",
        "syncSource": sync_source,
        "device": ac_cache,
    }


# ═══════════════════════════════════════════════════════════════════════════
# 3. /api/esp (ESP32-C3 Super Mini Hub REST API)
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/esp")
async def get_esp():
    global esp_cache
    current_ip = get_esp_ip()
    try:
        if http_client:
            r = await http_client.get(
                f"http://{current_ip}/api/status",
                params={"key": ESP32_API_KEY},
                timeout=2.0
            )
            if r.status_code == 200:
                esp_cache.update(r.json())
                esp_cache["online"] = True
    except Exception:
        pass
    return {"success": True, "data": esp_cache}


class EspBody(BaseModel):
    action: Optional[str] = "STATUS"
    text: Optional[str] = None

@app.post("/api/esp")
async def post_esp(body: EspBody):
    global esp_cache
    current_ip = get_esp_ip()
    action = (body.action or "STATUS").upper()
    endpoint = f"http://{current_ip}/api/status"
    params = {"key": ESP32_API_KEY}

    if action in ("ON", "OFF", "TOGGLE"):
        endpoint = f"http://{current_ip}/api/led"
        params["action"] = action
    elif action == "BLINK":
        endpoint = f"http://{current_ip}/api/blink"
    elif action.startswith("RELAY1_") or action.startswith("RELAY2_"):
        endpoint = f"http://{current_ip}/api/relay"
        params["action"] = action
    elif action.startswith("RELAY_"):
        endpoint = f"http://{current_ip}/api/relay"
        params["action"] = action.replace("RELAY_", "")
    elif action.startswith("AUTO_"):
        endpoint = f"http://{current_ip}/api/relay"
        params["action"] = action
    elif action == "SCREEN" and body.text:
        endpoint = f"http://{current_ip}/api/screen"
        params["text"] = body.text

    try:
        if http_client:
            r = await http_client.get(endpoint, params=params, timeout=2.5)
            if r.status_code == 200:
                esp_cache.update(r.json())
                esp_cache["online"] = True
                return {
                    "success": True,
                    "message": f"Đã thực thi lệnh {action} trên ESP32!",
                    "data": esp_cache,
                }
    except Exception as e:
        pass

    return {
        "success": False,
        "message": f"Không kết nối được ESP32 tại {ESP32_IP}",
        "data": esp_cache,
    }


# ═══════════════════════════════════════════════════════════════════════════
# 4. /api/system/metrics (Host System Telemetry via psutil)
# ═══════════════════════════════════════════════════════════════════════════
def format_bytes(b: int) -> str:
    gb = b / (1024 ** 3)
    return f"{gb:.1f} GB"

@app.get("/api/system/metrics")
async def get_system_metrics():
    # CPU
    cpu_usage = psutil.cpu_percent(interval=None)
    cpu_cores = psutil.cpu_count(logical=True) or 4
    cpu_temp = 45.0
    core_temps = [45.0] * min(cpu_cores, 8)
    try:
        temps = psutil.sensors_temperatures()
        if "coretemp" in temps:
            core_temps = [e.current for e in temps["coretemp"]]
            if core_temps:
                cpu_temp = core_temps[0]
    except Exception:
        pass

    # RAM
    vmem = psutil.virtual_memory()
    swap = psutil.swap_memory()

    # Disks
    partitions = []
    total_storage = 0
    used_storage = 0
    try:
        for part in psutil.disk_partitions(all=False):
            if os.name == 'nt' or part.mountpoint in ('/', '/home'):
                usage = psutil.disk_usage(part.mountpoint)
                total_storage += usage.total
                used_storage += usage.used
                partitions.append({
                    "filesystem": part.device,
                    "mountpoint": part.mountpoint,
                    "type": part.fstype,
                    "totalFormatted": format_bytes(usage.total),
                    "usedFormatted": format_bytes(usage.used),
                    "availableFormatted": format_bytes(usage.free),
                    "usagePercent": usage.percent,
                    "labelVi": "Ổ đĩa hệ thống" if part.mountpoint == '/' else "Thư mục người dùng"
                })
    except Exception:
        pass

    # Uptime
    boot_time = psutil.boot_time()
    uptime_sec = int(time.time() - boot_time)
    hours = uptime_sec // 3600
    mins = (uptime_sec % 3600) // 60
    uptime_str = f"{hours}h {mins}m"

    load_avg = [0.5, 0.4, 0.3]
    try:
        if hasattr(os, "getloadavg"):
            load_avg = list(os.getloadavg())
    except Exception:
        pass

    metrics = {
        "cpu": {
            "model": "Intel / AMD Host Processor",
            "cores": cpu_cores,
            "usagePercent": cpu_usage,
            "tempCelsius": cpu_temp,
            "coreTemps": core_temps,
        },
        "ram": {
            "totalBytes": vmem.total,
            "usedBytes": vmem.used,
            "freeBytes": vmem.free,
            "availableBytes": vmem.available,
            "usagePercent": vmem.percent,
            "totalFormatted": format_bytes(vmem.total),
            "usedFormatted": format_bytes(vmem.used),
            "availableFormatted": format_bytes(vmem.available),
            "swapTotalFormatted": format_bytes(swap.total),
            "swapUsedFormatted": format_bytes(swap.used),
            "swapUsagePercent": swap.percent,
        },
        "gpu": {
            "name": "Integrated Display Controller",
            "tempCelsius": None,
        },
        "disks": {
            "totalStorageFormatted": format_bytes(total_storage or 512 * 1024**3),
            "usedStorageFormatted": format_bytes(used_storage or 120 * 1024**3),
            "availableStorageFormatted": format_bytes((total_storage - used_storage) or 392 * 1024**3),
            "overallUsagePercent": round((used_storage / total_storage * 100), 1) if total_storage else 25.0,
            "nvmeTempCelsius": 42.0,
            "partitions": partitions,
        },
        "system": {
            "hostname": os.uname().nodename if hasattr(os, "uname") else "homeserver",
            "platform": sys.platform,
            "uptimeFormatted": uptime_str,
            "uptimeSeconds": uptime_sec,
            "loadAvg": load_avg,
            "timestamp": datetime.now().isoformat(),
        }
    }

    return {
        "success": True,
        "metrics": metrics,
        "history": metrics_history,
    }


# ═══════════════════════════════════════════════════════════════════════════
# 5. /api/schedules (Schedules CRUD)
# ═══════════════════════════════════════════════════════════════════════════
def load_schedules() -> List[Dict[str, Any]]:
    if os.path.exists(SCHEDULES_FILE):
        try:
            with open(SCHEDULES_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return []

def save_schedules(data: List[Dict[str, Any]]):
    with open(SCHEDULES_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

@app.get("/api/schedules")
async def get_schedules():
    return {"success": True, "schedules": load_schedules()}

@app.post("/api/schedules")
async def post_schedules(req: Request):
    body = await req.json()
    action = body.get("action")
    schedules = load_schedules()

    if action == "add" and "schedule" in body:
        new_item = body["schedule"]
        if "id" not in new_item:
            new_item["id"] = f"sched-{int(time.time()*1000)}"
        schedules.append(new_item)
        save_schedules(schedules)
        return {"success": True, "schedule": new_item, "schedules": schedules}

    elif action == "update" and "id" in body and "updates" in body:
        target_id = body["id"]
        updated_item = None
        for i, s in enumerate(schedules):
            if s.get("id") == target_id:
                schedules[i].update(body["updates"])
                updated_item = schedules[i]
                break
        save_schedules(schedules)
        return {"success": True, "schedule": updated_item, "schedules": schedules}

    elif action == "delete" and "id" in body:
        target_id = body["id"]
        schedules = [s for s in schedules if s.get("id") != target_id]
        save_schedules(schedules)
        return {"success": True, "schedules": schedules}

    elif action == "toggle" and "id" in body:
        target_id = body["id"]
        toggled_item = None
        for s in schedules:
            if s.get("id") == target_id:
                s["enabled"] = not s.get("enabled", False)
                toggled_item = s
                break
        save_schedules(schedules)
        return {"success": True, "schedule": toggled_item, "schedules": schedules}

    return {"success": False, "message": "Hành động không hợp lệ"}


# ═══════════════════════════════════════════════════════════════════════════
# 6. /api/auth (Session Management)
# ═══════════════════════════════════════════════════════════════════════════
MASTER_PASSWORD = os.getenv("MASTER_PASSWORD", "huhgoj-vikjyx-Dezxi1")

@app.get("/api/auth/me")
async def auth_me():
    return {
        "success": True,
        "user": {
            "id": "master_admin",
            "name": "Jerry Khanh",
            "role": "admin"
        }
    }

@app.post("/api/auth/login")
async def auth_login(request: Request, response: Response):
    try:
        body = await request.json()
    except Exception:
        body = {}
    password = body.get("password", "")
    if not password or not hmac.compare_digest(str(password), MASTER_PASSWORD):
        response.status_code = 401
        return {"success": False, "message": "Khóa Quản Trị (Master Key) không chính xác!"}

    response.set_cookie(
        key="ha_auth_session",
        value="authenticated_master_key_session",
        httponly=True,
        samesite="lax",
        max_age=60*60*24*30
    )
    return {
        "success": True,
        "message": "Xác thực Master Key thành công!",
        "user": {
            "id": "master_admin",
            "name": "Jerry Khanh",
            "role": "admin"
        }
    }

@app.post("/api/auth/logout")
async def auth_logout(response: Response):
    response.delete_cookie(key="ha_auth_session")
    return {"success": True}


# ═══════════════════════════════════════════════════════════════════════════
# Direct Runner
# ═══════════════════════════════════════════════════════════════════════════
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
