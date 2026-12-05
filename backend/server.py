#!/usr/bin/env python3
"""
Jerry's Home - 100% Python Full-Stack Hub
Architecture:
- Backend: FastAPI + AsyncIO + psutil + httpx + WebSockets
- Frontend: Jinja2 Templates + Vanilla Reactive JS + Tailwind/Glassmorphism CSS
- Hardware: ESP32-C3 Super Mini Hub via Wi-Fi REST API (Port 80)
- Zero Node.js / Zero npm dependency
"""

import sys
import os
import json
import time
import glob
import select
import termios
import asyncio
import ipaddress
from datetime import datetime
from typing import Optional, Dict, Any, List, Set
from contextlib import asynccontextmanager

import psutil
import httpx
import hmac
from fastapi import FastAPI, Request, Response, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")
ESP_IP_FILE = os.path.join(BASE_DIR, ".esp_ip")

# ═══════════════════════════════════════════════════════════════════════════
# Hardware Configuration
# ═══════════════════════════════════════════════════════════════════════════
def get_esp_ip() -> str:
    try:
        if os.path.exists(ESP_IP_FILE):
            with open(ESP_IP_FILE, "r", encoding="utf-8") as f:
                ip = f.read().strip()
                if ip:
                    return ip
    except Exception:
        pass
    return "192.168.1.43"

def save_esp_ip_to_file(ip: str):
    with open(ESP_IP_FILE, "w", encoding="utf-8") as f:
        f.write(ip.strip())

ESP32_IP = get_esp_ip()
ESP32_API_KEY = "jerry-hub-secure-2026"
ESP_SCAN_RETRY_SECONDS = 20
ESP_SCAN_CONCURRENCY = 32
ESP_SCAN_TIMEOUT_SECONDS = 0.5
MASTER_PASSWORD = os.getenv("MASTER_PASSWORD", "kevqeg-bakTeq-4mubwi$&!#")
PORT = int(os.getenv("PORT", "3000"))

# In-memory ESP32 state cache
esp_cache: Dict[str, Any] = {
    "online": False,
    "led": False,
    "blink": False,
    "relay": False,
    "relay1": False,
    "relay2": False,
    "auto_fan": False,
    "temp_on": 30.0,
    "temp_off": 28.0,
    "chip": "ESP32-C3",
    "ip": ESP32_IP,
    "ssid": "MAI VAN KHANH",
    "rssi": -60,
    "uptime": 0,
    "temp": 31.0,
    "humidity": 62.0,
}

# Sliding metrics history
metrics_history: List[Dict[str, Any]] = []

# Persistent HTTP client for ESP32
http_client: Optional[httpx.AsyncClient] = None
esp_scan_lock = asyncio.Lock()
last_esp_scan_at = 0.0

# Active WebSocket connections
active_websockets: Set[WebSocket] = set()

# ═══════════════════════════════════════════════════════════════════════════
# TTP223 Touch Sensor Test State & Logs (ESP32-C3 Mini - GPIO 2)
# ═══════════════════════════════════════════════════════════════════════════
TTP223_SERIAL_PORTS = ["/dev/ttyACM0", "/dev/ttyUSB0"]
ttp223_state: Dict[str, Any] = {
    "connected": False,
    "serial_connected": False,
    "wifi_connected": False,
    "source": "none",
    "device": "ESP32-C3-TEST",
    "pin": 2,
    "raw_level": 0,
    "is_on": False,
    "ab_mode": "00",  # 00: No-lock High, 01: Self-lock High, 10: No-lock Low, 11: Self-lock Low
    "led": False,
    "touch_count": 0,
    "last_event": "Chưa có sự kiện",
    "last_updated": None,
    "ip": None,
    "ssid": None,
    "rssi": None,
    "uptime_ms": 0,
}
ttp223_logs: List[Dict[str, Any]] = []
_ttp223_seen_keys: List[str] = []
_serial_cmd_queue: Optional[asyncio.Queue] = None
_ws_broadcast_lock: Optional[asyncio.Lock] = None


def compute_ttp223_is_on(level: int, ab_mode: str) -> bool:
    active_low = ab_mode in ("10", "11")
    return (level == 0) if active_low else (level == 1)


async def broadcast_ws_now():
    """Push current state immediately to all connected WebSocket clients."""
    if not active_websockets:
        return
    payload = json.dumps({
        "esp": esp_cache,
        "system": build_system_metrics(),
        "ttp223": ttp223_state,
        "ttp223_logs": ttp223_logs[:60],
    })
    dead_sockets = set()
    for ws in list(active_websockets):
        try:
            await ws.send_text(payload)
        except Exception:
            dead_sockets.add(ws)
    for ws in dead_sockets:
        active_websockets.discard(ws)


async def handle_ttp223_payload(data: Dict[str, Any], source: str):
    """Process incoming TTP223 telemetry/event from USB Serial or Wi-Fi HTTP."""
    global ttp223_state, ttp223_logs, _ttp223_seen_keys

    msg_type = str(data.get("type", "ttp223_event"))
    level = int(data.get("level", 0))
    pin = int(data.get("pin", 2))
    seq = int(data.get("seq", 0))
    edge = str(data.get("edge", "STATUS")).upper()
    uptime_ms = int(data.get("uptime_ms", 0))
    device = str(data.get("device", "ESP32-C3-TEST"))

    ab_mode = ttp223_state.get("ab_mode", "00")
    is_on = compute_ttp223_is_on(level, ab_mode)
    now_str = datetime.now().strftime("%H:%M:%S.%f")[:-3]

    ttp223_state["connected"] = True
    ttp223_state["source"] = source
    if source == "USB Serial":
        ttp223_state["serial_connected"] = True
    elif source == "Wi-Fi":
        ttp223_state["wifi_connected"] = True
    ttp223_state["device"] = device
    ttp223_state["pin"] = pin
    ttp223_state["raw_level"] = level
    ttp223_state["is_on"] = is_on
    ttp223_state["led"] = bool(data.get("led", ttp223_state["led"]))
    if data.get("ip") and data.get("ip") != "disconnected":
        ttp223_state["ip"] = data.get("ip")
        ttp223_state["wifi_connected"] = True
    if data.get("ssid") and data.get("ssid") != "none":
        ttp223_state["ssid"] = data.get("ssid")
    if data.get("rssi"):
        ttp223_state["rssi"] = data.get("rssi")
    ttp223_state["uptime_ms"] = uptime_ms
    ttp223_state["last_updated"] = now_str

    is_edge_event = (msg_type == "ttp223_event") or (edge in ("RISING", "FALLING"))
    if is_edge_event:
        dedup_key = f"{device}:{seq}:{edge}:{uptime_ms}"
        if dedup_key in _ttp223_seen_keys:
            await broadcast_ws_now()
            return
        _ttp223_seen_keys.append(dedup_key)
        if len(_ttp223_seen_keys) > 400:
            _ttp223_seen_keys = _ttp223_seen_keys[-200:]

        # Count activation touches
        if ab_mode in ("01", "11") or is_on:
            ttp223_state["touch_count"] += 1

        state_label = "BẬT (ON)" if is_on else "TẮT (OFF)"
        ttp223_state["last_event"] = f"{state_label} • {now_str}"

        log_entry = {
            "id": f"{int(time.time() * 1000)}_{seq}",
            "time": now_str,
            "pin": pin,
            "level": level,
            "level_label": "HIGH (3.3V)" if level == 1 else "LOW (0V)",
            "state": is_on,
            "state_label": state_label,
            "edge": edge,
            "source": source,
            "ab_mode": ab_mode,
            "seq": seq,
        }
        ttp223_logs.insert(0, log_entry)
        if len(ttp223_logs) > 200:
            del ttp223_logs[200:]

    await broadcast_ws_now()


def _configure_serial_fd(fd: int):
    """Configure raw 115200 8N1 mode on a Linux serial file descriptor."""
    attrs = termios.tcgetattr(fd)
    attrs[0] = 0  # iflag
    attrs[1] = 0  # oflag
    attrs[2] = termios.CS8 | termios.CREAD | termios.CLOCAL  # cflag
    attrs[3] = 0  # lflag
    attrs[4] = termios.B115200
    attrs[5] = termios.B115200
    attrs[6][termios.VMIN] = 0
    attrs[6][termios.VTIME] = 0
    termios.tcsetattr(fd, termios.TCSANOW, attrs)


async def serial_ttp223_loop():
    """Continuously listen to ESP32-C3 USB Serial for instant TTP223 touch events."""
    global _serial_cmd_queue
    if _serial_cmd_queue is None:
        _serial_cmd_queue = asyncio.Queue()

    fd = None
    buf = ""
    active_port = None

    while True:
        if fd is None:
            found_port = None
            for p in TTP223_SERIAL_PORTS + sorted(glob.glob("/dev/ttyACM*")):
                if os.path.exists(p):
                    found_port = p
                    break
            if found_port:
                try:
                    fd = os.open(found_port, os.O_RDWR | os.O_NOCTTY | os.O_NONBLOCK)
                    _configure_serial_fd(fd)
                    active_port = found_port
                    buf = ""
                    ttp223_state["serial_connected"] = True
                    ttp223_state["connected"] = True
                    # Request initial status & configure host push URL if possible
                    os.write(fd, b"STATUS\n")
                except Exception:
                    if fd is not None:
                        try:
                            os.close(fd)
                        except Exception:
                            pass
                        fd = None
                    await asyncio.sleep(1.5)
                    continue
            else:
                if ttp223_state["serial_connected"]:
                    ttp223_state["serial_connected"] = False
                    if not ttp223_state["wifi_connected"]:
                        ttp223_state["connected"] = False
                    await broadcast_ws_now()
                await asyncio.sleep(1.5)
                continue

        # Flush any queued outbound serial commands
        while _serial_cmd_queue and not _serial_cmd_queue.empty():
            try:
                cmd = _serial_cmd_queue.get_nowait()
                os.write(fd, (cmd.strip() + "\n").encode("utf-8"))
            except Exception:
                break

        # Non-blocking read
        try:
            rlist, _, _ = select.select([fd], [], [], 0.02)
            if rlist:
                chunk = os.read(fd, 4096)
                if not chunk:
                    raise OSError("Serial EOF")
                buf += chunk.decode("utf-8", errors="replace")
                while "\n" in buf:
                    line, buf = buf.split("\n", 1)
                    line = line.strip()
                    if line.startswith("{") and line.endswith("}"):
                        try:
                            parsed = json.loads(line)
                            if parsed.get("device") == "ESP32-C3-TEST" or str(parsed.get("type", "")).startswith("ttp223"):
                                await handle_ttp223_payload(parsed, "USB Serial")
                        except json.JSONDecodeError:
                            pass
        except BlockingIOError:
            pass
        except Exception:
            try:
                os.close(fd)
            except Exception:
                pass
            fd = None
            active_port = None
            ttp223_state["serial_connected"] = False
            if not ttp223_state["wifi_connected"]:
                ttp223_state["connected"] = False
            await broadcast_ws_now()
            await asyncio.sleep(1.0)
            continue

        await asyncio.sleep(0.03)


# ═══════════════════════════════════════════════════════════════════════════
# Lifespan
# ═══════════════════════════════════════════════════════════════════════════
@asynccontextmanager
async def lifespan(app: FastAPI):
    global http_client, _serial_cmd_queue
    _serial_cmd_queue = asyncio.Queue()
    http_client = httpx.AsyncClient(timeout=3.0)
    sync_task = asyncio.create_task(background_sync_loop())
    ws_task = asyncio.create_task(websocket_broadcast_loop())
    serial_task = asyncio.create_task(serial_ttp223_loop())
    print(f"\n[JERRY'S HOME] 100% Python Hub đã khởi động tại http://localhost:{PORT}")
    yield
    sync_task.cancel()
    ws_task.cancel()
    serial_task.cancel()
    if http_client:
        await http_client.aclose()


# ═══════════════════════════════════════════════════════════════════════════
# FastAPI App Setup
# ═══════════════════════════════════════════════════════════════════════════
app = FastAPI(title="Jerry's Home Core API", version="2.5.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static & Templates
templates = Jinja2Templates(directory=TEMPLATES_DIR)
if os.path.exists(PUBLIC_DIR):
    app.mount("/public", StaticFiles(directory=PUBLIC_DIR), name="public")


# ═══════════════════════════════════════════════════════════════════════════
# Root Static Assets for PWA
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/manifest.json")
async def get_manifest():
    p = os.path.join(PUBLIC_DIR, "manifest.json")
    if os.path.exists(p):
        return FileResponse(p, media_type="application/manifest+json")
    raise HTTPException(status_code=404)

@app.get("/sw.js")
async def get_sw():
    p = os.path.join(PUBLIC_DIR, "sw.js")
    if os.path.exists(p):
        return FileResponse(p, media_type="application/javascript")
    raise HTTPException(status_code=404)

@app.get("/favicon.ico")
async def get_favicon():
    p = os.path.join(PUBLIC_DIR, "favicon.ico")
    if os.path.exists(p):
        return FileResponse(p, media_type="image/x-icon")
    raise HTTPException(status_code=404)

@app.get("/apple-touch-icon.png")
async def get_apple_icon():
    p = os.path.join(PUBLIC_DIR, "apple-touch-icon.png")
    if os.path.exists(p):
        return FileResponse(p, media_type="image/png")
    raise HTTPException(status_code=404)

@app.get("/icons/{filename}")
async def get_pwa_icon(filename: str):
    p = os.path.join(PUBLIC_DIR, "icons", filename)
    if os.path.exists(p):
        return FileResponse(p)
    raise HTTPException(status_code=404)


# ═══════════════════════════════════════════════════════════════════════════
# Authentication Helper
# ═══════════════════════════════════════════════════════════════════════════
def is_authenticated(request: Request) -> bool:
    session = request.cookies.get("ha_auth_session")
    return session == "authenticated_master_key_session"


# ═══════════════════════════════════════════════════════════════════════════
# Frontend HTML Routes
# ═══════════════════════════════════════════════════════════════════════════
@app.api_route("/", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def serve_index(request: Request):
    if not is_authenticated(request):
        return RedirectResponse(url="/login")
    return templates.TemplateResponse(request=request, name="index.html", context={"esp": esp_cache, "ttp223": ttp223_state})

@app.api_route("/login", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def serve_login(request: Request):
    if is_authenticated(request):
        return RedirectResponse(url="/")
    return templates.TemplateResponse(request=request, name="login.html")


# ═══════════════════════════════════════════════════════════════════════════
# Background Hardware Sync & WebSocket Broadcast
# ═══════════════════════════════════════════════════════════════════════════
def is_relay_status(data: Any) -> bool:
    return (
        isinstance(data, dict)
        and data.get("chip") == "ESP32-C3"
        and isinstance(data.get("relay1"), bool)
        and isinstance(data.get("relay2"), bool)
        and isinstance(data.get("auto_fan"), bool)
    )


async def fetch_esp_status(ip: str, timeout: float = 2.0) -> Optional[Dict[str, Any]]:
    if not http_client:
        return None

    try:
        response = await http_client.get(
            f"http://{ip}/api/status",
            params={"key": ESP32_API_KEY},
            timeout=timeout,
        )
        if response.status_code != 200:
            return None
        data = response.json()
        return data if is_relay_status(data) else None
    except (httpx.HTTPError, ValueError):
        return None


async def discover_esp() -> Optional[tuple[str, Dict[str, Any]]]:
    """Find the relay ESP32 again when its DHCP address changes."""
    global ESP32_IP, last_esp_scan_at

    async with esp_scan_lock:
        now = time.monotonic()
        if now - last_esp_scan_at < ESP_SCAN_RETRY_SECONDS:
            return None
        last_esp_scan_at = now

        try:
            current_ip = ipaddress.ip_address(get_esp_ip())
            if not isinstance(current_ip, ipaddress.IPv4Address):
                return None
            network = ipaddress.ip_network(f"{current_ip}/24", strict=False)
        except ValueError:
            return None

        semaphore = asyncio.Semaphore(ESP_SCAN_CONCURRENCY)

        async def probe(ip: str) -> Optional[tuple[str, Dict[str, Any]]]:
            async with semaphore:
                status = await fetch_esp_status(ip, ESP_SCAN_TIMEOUT_SECONDS)
                return (ip, status) if status is not None else None

        candidates = [
            str(ip) for ip in network.hosts()
            if ip != current_ip
        ]
        probes = [asyncio.create_task(probe(ip)) for ip in candidates]
        try:
            for completed in asyncio.as_completed(probes):
                result = await completed
                if result is None:
                    continue
                found_ip, status = result
                save_esp_ip_to_file(found_ip)
                ESP32_IP = found_ip
                print(f"[ESP32] Relay hub rediscovered at {found_ip}")
                return found_ip, status
        finally:
            for task in probes:
                if not task.done():
                    task.cancel()
            await asyncio.gather(*probes, return_exceptions=True)

    return None


async def get_esp_status() -> tuple[str, Optional[Dict[str, Any]]]:
    """Read the configured relay, falling back to LAN discovery if it moved."""
    target_ip = get_esp_ip()
    status = await fetch_esp_status(target_ip)
    if status is not None:
        return target_ip, status

    discovered = await discover_esp()
    if discovered is not None:
        return discovered
    return target_ip, None


async def background_sync_loop():
    """Poll ESP32 hardware states periodically without blocking"""
    global esp_cache
    while True:
        target_ip, esp_data = await get_esp_status()
        if esp_data is not None:
            esp_cache.update(esp_data)
            esp_cache["online"] = True
            esp_cache["ip"] = target_ip
        else:
            esp_cache["online"] = False

        # Collect Host System Metrics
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
            if len(metrics_history) > 30:
                metrics_history.pop(0)
        except Exception:
            pass

        await asyncio.sleep(3)


async def websocket_broadcast_loop():
    """Broadcast state to all open WebSockets every 2 seconds"""
    while True:
        await broadcast_ws_now()
        await asyncio.sleep(2)


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_websockets.add(websocket)
    try:
        # Send instant initial state
        initial_payload = json.dumps({
            "esp": esp_cache,
            "system": build_system_metrics(),
            "ttp223": ttp223_state,
            "ttp223_logs": ttp223_logs[:60],
        })
        await websocket.send_text(initial_payload)
        while True:
            # Keep socket alive
            await websocket.receive_text()
    except WebSocketDisconnect:
        active_websockets.discard(websocket)
    except Exception:
        active_websockets.discard(websocket)


# ═══════════════════════════════════════════════════════════════════════════
# Hardware APIs (ESP32-C3 Smart Hub)
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/esp")
async def get_esp():
    global esp_cache
    target_ip, esp_data = await get_esp_status()
    if esp_data is not None:
        esp_cache.update(esp_data)
        esp_cache["online"] = True
        esp_cache["ip"] = target_ip
    else:
        esp_cache["online"] = False
    return {"success": True, "data": esp_cache}


class EspBody(BaseModel):
    action: Optional[str] = "STATUS"
    text: Optional[str] = None


@app.post("/api/esp")
async def post_esp(body: EspBody):
    global esp_cache
    target_ip, current_status = await get_esp_status()
    action = (body.action or "STATUS").upper()
    endpoint = f"http://{target_ip}/api/status"
    params = {"key": ESP32_API_KEY}

    if action in ("ON", "OFF", "TOGGLE"):
        endpoint = f"http://{target_ip}/api/led"
        params["action"] = action
    elif action == "BLINK":
        endpoint = f"http://{target_ip}/api/blink"
    elif action.startswith("RELAY1_") or action.startswith("RELAY2_"):
        endpoint = f"http://{target_ip}/api/relay"
        params["action"] = action
    elif action.startswith("RELAY_"):
        endpoint = f"http://{target_ip}/api/relay"
        params["action"] = action.replace("RELAY_", "")
    elif action.startswith("AUTO_"):
        endpoint = f"http://{target_ip}/api/relay"
        params["action"] = action
    elif action == "SCREEN" and body.text:
        endpoint = f"http://{target_ip}/api/screen"
        params["text"] = body.text

    try:
        if http_client:
            if action == "STATUS" and current_status is not None:
                esp_cache.update(current_status)
                esp_cache["online"] = True
                esp_cache["ip"] = target_ip
                return {
                    "success": True,
                    "message": "Đã đọc trạng thái ESP32.",
                    "data": esp_cache,
                }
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
        "message": f"Không thể kết nối tới ESP32 tại {target_ip}",
        "data": esp_cache,
    }


class SetIpBody(BaseModel):
    ip: str

@app.post("/api/esp/set-ip")
async def set_esp_ip_endpoint(body: SetIpBody):
    global ESP32_IP
    new_ip = body.ip.strip()
    try:
        parsed_ip = ipaddress.ip_address(new_ip)
        if not isinstance(parsed_ip, ipaddress.IPv4Address):
            raise ValueError("ESP32 requires an IPv4 address")
        new_ip = str(parsed_ip)
    except ValueError:
        raise HTTPException(status_code=400, detail="IP không hợp lệ")
    save_esp_ip_to_file(new_ip)
    ESP32_IP = new_ip
    esp_cache["ip"] = new_ip
    return {"success": True, "message": f"Đã cập nhật IP ESP32 sang {new_ip}", "ip": new_ip}


# ═══════════════════════════════════════════════════════════════════════════
# TTP223 Test APIs (ESP32-C3 Mini - GPIO 2)
# ═══════════════════════════════════════════════════════════════════════════
class Ttp223ConfigBody(BaseModel):
    action: str = "set_ab_mode"
    ab_mode: Optional[str] = None
    command: Optional[str] = None


@app.get("/api/test/ttp223")
async def get_ttp223_test():
    return {
        "success": True,
        "state": ttp223_state,
        "logs": ttp223_logs[:100],
    }


@app.post("/api/test/ttp223/event")
async def post_ttp223_event(request: Request):
    try:
        data = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")
    data.setdefault("type", "ttp223_event")
    await handle_ttp223_payload(data, "Wi-Fi")
    return {"success": True, "state": ttp223_state}


@app.post("/api/test/ttp223/config")
async def post_ttp223_config(body: Ttp223ConfigBody):
    action = body.action.lower()
    if action == "set_ab_mode" and body.ab_mode in ("00", "01", "10", "11"):
        ttp223_state["ab_mode"] = body.ab_mode
        ttp223_state["is_on"] = compute_ttp223_is_on(ttp223_state["raw_level"], body.ab_mode)
        await broadcast_ws_now()
        return {"success": True, "state": ttp223_state, "logs": ttp223_logs[:100]}
    elif action == "clear_logs":
        ttp223_logs.clear()
        ttp223_state["touch_count"] = 0
        ttp223_state["last_event"] = "Đã xóa log"
        await broadcast_ws_now()
        return {"success": True, "state": ttp223_state, "logs": []}
    elif action == "serial_cmd" and body.command:
        sent_via = None
        if ttp223_state.get("serial_connected") and _serial_cmd_queue is not None:
            await _serial_cmd_queue.put(body.command)
            sent_via = "USB Serial"
        elif ttp223_state.get("ip") and http_client:
            cmd = body.command.strip().upper()
            try:
                if cmd == "PING" or cmd == "STATUS":
                    r = await http_client.get(f"http://{ttp223_state['ip']}/api/status", timeout=2.0)
                    if r.status_code == 200:
                        await handle_ttp223_payload(r.json(), "Wi-Fi")
                        sent_via = "Wi-Fi"
                elif cmd.startswith("LED"):
                    act = cmd.replace("LED", "").strip() or "TOGGLE"
                    r = await http_client.get(f"http://{ttp223_state['ip']}/api/led", params={"action": act}, timeout=2.0)
                    if r.status_code == 200:
                        await handle_ttp223_payload(r.json(), "Wi-Fi")
                        sent_via = "Wi-Fi"
            except Exception:
                pass
        return {"success": sent_via is not None, "via": sent_via, "state": ttp223_state, "logs": ttp223_logs[:100]}
    raise HTTPException(status_code=400, detail="Hành động không hợp lệ")


# ═══════════════════════════════════════════════════════════════════════════
# Host System Telemetry (psutil)
# ═══════════════════════════════════════════════════════════════════════════
def format_bytes(b: int) -> str:
    gb = b / (1024 ** 3)
    return f"{gb:.1f} GB"

def build_system_metrics() -> Dict[str, Any]:
    # CPU
    cpu_usage = psutil.cpu_percent(interval=None)
    cpu_cores = psutil.cpu_count(logical=True) or 4
    cpu_temp = 45.0
    core_temps = [45.0] * min(cpu_cores, 8)
    try:
        temps = psutil.sensors_temperatures()
        if "coretemp" in temps and temps["coretemp"]:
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

    return {
        "cpu": {
            "model": "Host Intel / AMD Processor",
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
        "disks": {
            "totalStorageFormatted": format_bytes(total_storage or 512 * 1024**3),
            "usedStorageFormatted": format_bytes(used_storage or 120 * 1024**3),
            "availableStorageFormatted": format_bytes((total_storage - used_storage) or 392 * 1024**3),
            "overallUsagePercent": round((used_storage / total_storage * 100), 1) if total_storage else 25.0,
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

@app.get("/api/system/metrics")
async def get_system_metrics():
    return {
        "success": True,
        "metrics": build_system_metrics(),
        "history": metrics_history,
    }


# ═══════════════════════════════════════════════════════════════════════════
# Authentication Endpoints
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/auth/me")
async def auth_me(request: Request):
    if not is_authenticated(request):
        raise HTTPException(status_code=401, detail="Chưa xác thực")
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
    uvicorn.run(app, host="0.0.0.0", port=PORT, log_level="info")
