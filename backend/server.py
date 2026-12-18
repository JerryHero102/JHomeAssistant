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
import socket
import asyncio
import ipaddress
from datetime import datetime
from typing import Optional, Dict, Any, List, Set
from contextlib import asynccontextmanager

import psutil
import httpx
import hmac
import hashlib
from fastapi import FastAPI, Request, Response, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    from backend import db
except ImportError:
    import db

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")
ESP_IP_FILE = os.path.join(BASE_DIR, ".esp_ip")
LIVING_ROOM_IP_FILE = os.path.join(BASE_DIR, ".living_room_ip")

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
    return "192.168.1.40"

def save_esp_ip_to_file(ip: str):
    with open(ESP_IP_FILE, "w", encoding="utf-8") as f:
        f.write(ip.strip())

def get_living_room_ip() -> str:
    try:
        if os.path.exists(LIVING_ROOM_IP_FILE):
            with open(LIVING_ROOM_IP_FILE, "r", encoding="utf-8") as f:
                ip = f.read().strip()
                if ip:
                    return ip
    except Exception:
        pass
    return "192.168.1.43"

def save_living_room_ip_to_file(ip: str):
    with open(LIVING_ROOM_IP_FILE, "w", encoding="utf-8") as f:
        f.write(ip.strip())

ESP32_IP = get_esp_ip()
LIVING_ROOM_IP = get_living_room_ip()
ESP32_API_KEY = "jerry-hub-secure-2026"
ESP_SCAN_RETRY_SECONDS = 20
ESP_SCAN_CONCURRENCY = 32
ESP_SCAN_TIMEOUT_SECONDS = 0.5
MASTER_PASSWORD = os.getenv("MASTER_PASSWORD", "kevqeg-bakTeq-4mubwi$&!#")
ESP_DISCOVERY_UDP_PORT = 33033
ESP_BEDROOM_MDNS = "esp32-hub.local"
ESP_LIVING_MDNS = "esp32-test.local"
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

# Active WebSocket connections mapped to authenticated user_id
active_websockets: Dict[WebSocket, int] = {}

# ═══════════════════════════════════════════════════════════════════════════
# TTP223 and relay state for the single ESP32-C3 board.
ttp223_state: Dict[str, Any] = {
    "connected": False,
    "wifi_connected": False,
    "source": "none",
    "device": "ESP32-C3-TTP223-RELAY",
    "pin": 2,
    "relay_pin": 1,
    "raw_level": 0,
    "is_on": False,
    "touch_count": 0,
    "last_updated": None,
    "ip": None,
    "ssid": None,
    "rssi": None,
    "uptime_ms": 0,
    "relay1": False,
}


def update_ttp223_from_status(data: Dict[str, Any]) -> bool:
    if (
        data.get("device") != "ESP32-C3-TTP223-RELAY"
        or data.get("pin") != 2
        or not isinstance(data.get("relay1"), bool)
    ):
        return False

    level = int(data.get("level", 0))
    ttp223_state.update({
        "connected": True,
        "wifi_connected": True,
        "source": "Wi-Fi",
        "device": data["device"],
        "pin": 2,
        "relay_pin": int(data.get("relay_pin", 1)),
        "raw_level": level,
        "is_on": level == 1,
        "relay1": data["relay1"],
        "touch_count": int(data.get("touch_count", 0)),
        "ip": data.get("ip"),
        "ssid": data.get("ssid"),
        "rssi": data.get("rssi"),
        "uptime_ms": int(data.get("uptime_ms", 0)),
        "last_updated": datetime.now().strftime("%H:%M:%S"),
    })
    return True


def filter_esp_for_user(user: Dict[str, Any], perms: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    if user.get("role") == "admin":
        combined = dict(esp_cache)
        combined["living_room"] = bool(ttp223_state.get("relay1", False))
        combined["living_room_online"] = bool(ttp223_state.get("connected", False))
        combined["living_room_ip"] = get_living_room_ip()
        combined["living_room_ssid"] = ttp223_state.get("ssid")
        combined["living_room_rssi"] = ttp223_state.get("rssi")
        combined["living_room_uptime_ms"] = ttp223_state.get("uptime_ms", 0)
        combined["living_room_touch_count"] = ttp223_state.get("touch_count", 0)
        return combined

    has_living = bool(perms.get("living_room", {}).get("can_view"))
    has_bedroom = any(
        bool(perms.get(k, {}).get("can_view"))
        for k in ("relay1", "relay2", "auto_fan", "dht11")
    )

    filtered: Dict[str, Any] = {}
    if has_living:
        filtered["living_room"] = bool(ttp223_state.get("relay1", False))
        filtered["living_room_ip"] = get_living_room_ip()
        filtered["living_room_ssid"] = ttp223_state.get("ssid")
        filtered["living_room_rssi"] = ttp223_state.get("rssi")
        filtered["living_room_uptime_ms"] = ttp223_state.get("uptime_ms", 0)
        filtered["living_room_touch_count"] = ttp223_state.get("touch_count", 0)
    if perms.get("relay1", {}).get("can_view"):
        filtered["relay1"] = bool(esp_cache.get("relay1", False))
    if perms.get("relay2", {}).get("can_view"):
        filtered["relay2"] = bool(esp_cache.get("relay2", False))
    if perms.get("auto_fan", {}).get("can_view"):
        filtered["auto_fan"] = bool(esp_cache.get("auto_fan", False))
    if perms.get("dht11", {}).get("can_view"):
        filtered["temp"] = esp_cache.get("temp")
        filtered["humidity"] = esp_cache.get("humidity")
    return filtered


def build_ws_payload_for_user(user_id: int) -> Optional[str]:
    user = db.get_user_by_id(user_id)
    if not user:
        return None
    perms = db.get_user_permissions(user["id"], user["role"])
    if user["role"] == "admin":
        return json.dumps({
            "role": "admin",
            "user": user,
            "permissions": perms,
            "esp": filter_esp_for_user(user, perms),
            "system": build_system_metrics(),
            "ttp223": ttp223_state,
        })
    return json.dumps({
        "role": "member",
        "user": user,
        "permissions": perms,
        "esp": filter_esp_for_user(user, perms),
    })


async def broadcast_ws_now():
    if not active_websockets:
        return
    dead_sockets = []
    for ws, user_id in list(active_websockets.items()):
        try:
            payload = build_ws_payload_for_user(user_id)
            if payload is None:
                dead_sockets.append(ws)
                continue
            await ws.send_text(payload)
        except Exception:
            dead_sockets.append(ws)
    for ws in dead_sockets:
        active_websockets.pop(ws, None)


def _sync_discovered_bedroom_ip(new_ip: str):
    global ESP32_IP
    cleaned = (new_ip or "").strip()
    if not cleaned or cleaned in ("0.0.0.0", "disconnected", "none"):
        return
    if cleaned != get_esp_ip():
        save_esp_ip_to_file(cleaned)
        ESP32_IP = cleaned
        print(f"[AUTO-DISCOVERY] Cập nhật IP ESP32 Phòng Ngủ: {cleaned}")
    esp_cache["ip"] = cleaned


def _sync_discovered_living_room_ip(new_ip: str):
    global LIVING_ROOM_IP
    cleaned = (new_ip or "").strip()
    if not cleaned or cleaned in ("0.0.0.0", "disconnected", "none"):
        return
    if cleaned != get_living_room_ip():
        save_living_room_ip_to_file(cleaned)
        LIVING_ROOM_IP = cleaned
        print(f"[AUTO-DISCOVERY] Cập nhật IP ESP32 Phòng Khách: {cleaned}")
    ttp223_state["ip"] = cleaned


def _resolve_mdns_host_sync(hostname: str) -> Optional[str]:
    try:
        ip = socket.gethostbyname(hostname)
        if ip and not ip.startswith("127."):
            return ip
    except OSError:
        return None
    return None


class EspDiscoveryProtocol(asyncio.DatagramProtocol):
    """Receives instant LAN UDP discovery & state events from both ESP32 nodes."""

    def datagram_received(self, data: bytes, addr):
        try:
            payload = json.loads(data.decode("utf-8", errors="ignore"))
        except (ValueError, UnicodeDecodeError):
            return
        if not isinstance(payload, dict):
            return

        device = payload.get("device")
        sender_ip = payload.get("ip")
        if not sender_ip or sender_ip == "disconnected":
            sender_ip = addr[0]

        if device == "ESP32-C3-TTP223-RELAY":
            _sync_discovered_living_room_ip(sender_ip)
            update_ttp223_from_status(payload)
            asyncio.create_task(broadcast_ws_now())
            return

        if device == "ESP32-C3-BEDROOM-HUB" or (
            payload.get("type") == "esp_status" and payload.get("chip") == "ESP32-C3"
        ):
            _sync_discovered_bedroom_ip(sender_ip)
            esp_cache.update(payload)
            esp_cache["online"] = True
            esp_cache["ip"] = sender_ip
            asyncio.create_task(broadcast_ws_now())


# ═══════════════════════════════════════════════════════════════════════════
# Lifespan
# ═══════════════════════════════════════════════════════════════════════════
@asynccontextmanager
async def lifespan(app: FastAPI):
    global http_client
    db.init_db(MASTER_PASSWORD)
    http_client = httpx.AsyncClient(timeout=3.0)
    udp_transport = None
    try:
        loop = asyncio.get_running_loop()
        udp_transport, _ = await loop.create_datagram_endpoint(
            EspDiscoveryProtocol,
            local_addr=("0.0.0.0", ESP_DISCOVERY_UDP_PORT),
            allow_broadcast=True,
        )
    except OSError as err:
        print(f"[WARN] Không thể mở UDP discovery port {ESP_DISCOVERY_UDP_PORT}: {err}")

    sync_task = asyncio.create_task(background_sync_loop())
    ws_task = asyncio.create_task(websocket_broadcast_loop())
    print(f"\n[JERRY'S HOME] 100% Python Hub đã khởi động tại http://localhost:{PORT}")
    yield
    sync_task.cancel()
    ws_task.cancel()
    if udp_transport:
        udp_transport.close()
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
# Authentication & RBAC Helpers
# ═══════════════════════════════════════════════════════════════════════════
SESSION_COOKIE_NAME = "ha_auth_session"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 30


def _sign_session_payload(payload: str) -> str:
    return hmac.new(MASTER_PASSWORD.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()


def create_session_token(user_id: int, username: str) -> str:
    exp = int(time.time()) + SESSION_TTL_SECONDS
    payload = f"{user_id}:{username}:{exp}"
    sig = _sign_session_payload(payload)
    return f"{payload}:{sig}"


def verify_session_token(token: Optional[str]) -> Optional[Dict[str, Any]]:
    if not token:
        return None
    parts = token.split(":")
    if len(parts) != 4:
        return None
    uid_str, username, exp_str, sig = parts
    payload = f"{uid_str}:{username}:{exp_str}"
    expected_sig = _sign_session_payload(payload)
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        uid = int(uid_str)
        exp = int(exp_str)
    except ValueError:
        return None
    if exp < int(time.time()):
        return None
    user = db.get_user_by_id(uid)
    if not user or user["username"].lower() != username.lower():
        return None
    return user


def get_current_user(request: Request) -> Optional[Dict[str, Any]]:
    return verify_session_token(request.cookies.get(SESSION_COOKIE_NAME))


def require_user(request: Request) -> Dict[str, Any]:
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Chưa đăng nhập")
    return user


def require_admin(request: Request) -> Dict[str, Any]:
    user = require_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Chỉ Admin mới có quyền thực hiện thao tác này")
    return user


# ═══════════════════════════════════════════════════════════════════════════
# Frontend HTML Routes
# ═══════════════════════════════════════════════════════════════════════════
@app.api_route("/", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def serve_index(request: Request):
    user = get_current_user(request)
    if not user:
        return RedirectResponse(url="/login")
    perms = db.get_user_permissions(user["id"], user["role"])
    context = {
        "esp": filter_esp_for_user(user, perms),
        "ttp223": ttp223_state if user["role"] == "admin" else {},
        "current_user": user,
        "permissions": perms,
    }
    return templates.TemplateResponse(request=request, name="index.html", context=context)


@app.api_route("/login", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def serve_login(request: Request):
    if get_current_user(request):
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
    """Poll both ESP32 Bedroom Hub (DHT11) and ESP32 Living Room Relay independently"""
    global esp_cache
    bedroom_failures = 0
    living_failures = 0
    while True:
        prev_snapshot = (
            esp_cache.get("online"),
            esp_cache.get("relay1"),
            esp_cache.get("relay2"),
            ttp223_state.get("connected"),
            ttp223_state.get("relay1"),
            ttp223_state.get("raw_level"),
            ttp223_state.get("touch_count"),
        )

        # 1. Poll Bedroom Hub, with DHCP subnet discovery fallback.
        bedroom_ip = get_esp_ip()
        living_ip = get_living_room_ip()
        target_ip, esp_data = await get_esp_status()
        if esp_data is not None:
            bedroom_failures = 0
            esp_cache.update(esp_data)
            esp_cache["online"] = True
            esp_cache["ip"] = target_ip
        else:
            bedroom_failures += 1
            esp_cache["online"] = False

        if bedroom_failures >= 2:
            resolved_bed = await asyncio.to_thread(_resolve_mdns_host_sync, ESP_BEDROOM_MDNS)
            if resolved_bed and resolved_bed != bedroom_ip:
                _sync_discovered_bedroom_ip(resolved_bed)
                bedroom_failures = 0

        # 2. Poll ESP32 Phòng Khách (TTP223 GPIO 2 + Relay GPIO 1)
        try:
            if http_client and living_ip:
                r_lr = await http_client.get(
                    f"http://{living_ip}/api/status",
                    params={"key": ESP32_API_KEY},
                    timeout=1.8
                )
                if r_lr.status_code == 200:
                    lr_data = r_lr.json()
                    if update_ttp223_from_status(lr_data):
                        living_failures = 0
                    else:
                        living_failures += 1
                        ttp223_state["connected"] = False
                        ttp223_state["wifi_connected"] = False
                else:
                    living_failures += 1
                    ttp223_state["connected"] = False
                    ttp223_state["wifi_connected"] = False
        except Exception:
            living_failures += 1
            ttp223_state["connected"] = False
            ttp223_state["wifi_connected"] = False

        if living_failures >= 2:
            resolved_lr = await asyncio.to_thread(_resolve_mdns_host_sync, ESP_LIVING_MDNS)
            if resolved_lr and resolved_lr != living_ip:
                _sync_discovered_living_room_ip(resolved_lr)
                living_failures = 0

        curr_snapshot = (
            esp_cache.get("online"),
            esp_cache.get("relay1"),
            esp_cache.get("relay2"),
            ttp223_state.get("connected"),
            ttp223_state.get("relay1"),
            ttp223_state.get("raw_level"),
            ttp223_state.get("touch_count"),
        )
        if curr_snapshot != prev_snapshot:
            await broadcast_ws_now()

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

        await asyncio.sleep(1.0 if active_websockets else 3.0)


async def websocket_broadcast_loop():
    """Broadcast state to all open WebSockets every 2 seconds"""
    while True:
        await broadcast_ws_now()
        await asyncio.sleep(2)


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    user = verify_session_token(websocket.cookies.get(SESSION_COOKIE_NAME))
    if not user:
        await websocket.close(code=4401)
        return
    await websocket.accept()
    active_websockets[websocket] = user["id"]
    try:
        initial_payload = build_ws_payload_for_user(user["id"])
        if initial_payload:
            await websocket.send_text(initial_payload)
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        active_websockets.pop(websocket, None)
    except Exception:
        active_websockets.pop(websocket, None)


# ═══════════════════════════════════════════════════════════════════════════
# Hardware APIs (ESP32-C3 Smart Hub)
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/esp")
async def get_esp(request: Request):
    global esp_cache
    user = require_user(request)
    perms = db.get_user_permissions(user["id"], user["role"])

    # Refresh Bedroom ESP32 if user can view bedroom items
    if user["role"] == "admin" or any(perms.get(k, {}).get("can_view") for k in ("relay1", "relay2", "auto_fan", "dht11")):
        target_ip, esp_data = await get_esp_status()
        if esp_data is not None:
            esp_cache.update(esp_data)
            esp_cache["online"] = True
            esp_cache["ip"] = target_ip
        else:
            esp_cache["online"] = False

    # Refresh Living Room ESP32 if user can view living_room
    if user["role"] == "admin" or perms.get("living_room", {}).get("can_view"):
        living_ip = get_living_room_ip()
        try:
            if http_client and living_ip:
                r_lr = await http_client.get(
                    f"http://{living_ip}/api/status",
                    params={"key": ESP32_API_KEY},
                    timeout=1.8
                )
                if r_lr.status_code == 200:
                    update_ttp223_from_status(r_lr.json())
        except Exception:
            pass

    return {"success": True, "data": filter_esp_for_user(user, perms)}


class EspBody(BaseModel):
    action: Optional[str] = "STATUS"
    text: Optional[str] = None


def _resolve_device_key_for_action(action: str) -> Optional[str]:
    if action.startswith("LIVING_"):
        return "living_room"
    if action.startswith("RELAY1_"):
        return "relay1"
    if action.startswith("RELAY2_"):
        return "relay2"
    if action.startswith("AUTO_"):
        return "auto_fan"
    return None


@app.post("/api/esp")
async def post_esp(request: Request, body: EspBody):
    global esp_cache
    user = require_user(request)
    perms = db.get_user_permissions(user["id"], user["role"])
    action = (body.action or "STATUS").upper()

    if user["role"] != "admin":
        device_key = _resolve_device_key_for_action(action)
        dev_perm = perms.get(device_key or "", {})
        if not device_key or not dev_perm.get("can_view") or not dev_perm.get("can_control"):
            raise HTTPException(status_code=403, detail="Bạn không có quyền điều khiển thiết bị này!")

    # Living Room ESP32 (ESP32-C3-TTP223-RELAY)
    if action.startswith("LIVING_"):
        living_ip = get_living_room_ip()
        sub = action.replace("LIVING_", "")
        relay_action = {"ON": "RELAY1_ON", "OFF": "RELAY1_OFF", "TOGGLE": "RELAY1_TOGGLE"}.get(sub)
        if not relay_action:
            raise HTTPException(status_code=400, detail="Lệnh Phòng Khách không hợp lệ")
        try:
            if http_client:
                r = await http_client.get(
                    f"http://{living_ip}/api/relay",
                    params={"action": relay_action, "key": ESP32_API_KEY},
                    timeout=2.5,
                )
                if r.status_code == 200:
                    data = r.json()
                    update_ttp223_from_status(data)
                    await broadcast_ws_now()
                    return {
                        "success": True,
                        "message": f"Đã thực thi lệnh Phòng Khách ({sub})!",
                        "data": filter_esp_for_user(user, perms),
                    }
        except Exception:
            pass
        return {
            "success": False,
            "message": f"Không thể kết nối tới ESP32 Phòng Khách tại {living_ip}",
            "data": filter_esp_for_user(user, perms),
        }

    # Bedroom Hub ESP32 (DHT11 + Relay 1 + Relay 2)
    target_ip, current_status = await get_esp_status()
    if target_ip == get_living_room_ip():
        return {
            "success": False,
            "message": f"IP ESP32 Phòng Ngủ ({target_ip}) đang trùng với ESP32 Phòng Khách! Hãy cắm ESP32 Phòng Ngủ và đổi IP riêng.",
            "data": filter_esp_for_user(user, perms),
        }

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
                    "data": filter_esp_for_user(user, perms),
                }
            # Verify the target is not the living-room board before sending commands.
            if current_status is None and not esp_cache.get("online"):
                probe = await http_client.get(
                    f"http://{target_ip}/api/status",
                    params={"key": ESP32_API_KEY},
                    timeout=1.2,
                )
                if probe.status_code == 200 and probe.json().get("device") == "ESP32-C3-TTP223-RELAY":
                    return {
                        "success": False,
                        "message": f"Thiết bị tại {target_ip} là ESP32 Phòng Khách, không phải ESP32 Phòng Ngủ!",
                        "data": filter_esp_for_user(user, perms),
                    }
            r = await http_client.get(endpoint, params=params, timeout=2.5)
            if r.status_code == 200:
                data = r.json()
                if data.get("device") == "ESP32-C3-TTP223-RELAY":
                    return {
                        "success": False,
                        "message": f"Thiết bị tại {target_ip} là ESP32 Phòng Khách, không phải ESP32 Phòng Ngủ!",
                        "data": filter_esp_for_user(user, perms),
                    }
                esp_cache.update(data)
                esp_cache["online"] = True
                await broadcast_ws_now()
                return {
                    "success": True,
                    "message": f"Đã thực thi lệnh {action} trên ESP32 Phòng Ngủ!",
                    "data": filter_esp_for_user(user, perms),
                }
    except Exception:
        pass

    return {
        "success": False,
        "message": f"Không thể kết nối tới ESP32 Phòng Ngủ tại {target_ip}",
        "data": filter_esp_for_user(user, perms),
    }


class SetIpBody(BaseModel):
    ip: str
    target: Optional[str] = "bedroom"

@app.post("/api/esp/set-ip")
async def set_esp_ip_endpoint(request: Request, body: SetIpBody):
    global ESP32_IP, LIVING_ROOM_IP
    require_admin(request)
    new_ip = body.ip.strip()
    try:
        parsed_ip = ipaddress.ip_address(new_ip)
        if not isinstance(parsed_ip, ipaddress.IPv4Address):
            raise ValueError("ESP32 requires an IPv4 address")
        new_ip = str(parsed_ip)
    except ValueError:
        raise HTTPException(status_code=400, detail="IP không hợp lệ")
    if (body.target or "").lower() == "living_room":
        save_living_room_ip_to_file(new_ip)
        LIVING_ROOM_IP = new_ip
        ttp223_state["ip"] = new_ip
        return {"success": True, "message": f"Đã cập nhật IP ESP32 Phòng Khách sang {new_ip}", "ip": new_ip}

    save_esp_ip_to_file(new_ip)
    ESP32_IP = new_ip
    esp_cache["ip"] = new_ip
    return {"success": True, "message": f"Đã cập nhật IP ESP32 Phòng Ngủ sang {new_ip}", "ip": new_ip}


# ═══════════════════════════════════════════════════════════════════════════
# TTP223 and relay test APIs (Living Room ESP32-C3, Admin only)
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/test/ttp223")
async def get_ttp223_test(request: Request):
    require_admin(request)
    if http_client:
        target_ip = get_living_room_ip()
        try:
            response = await http_client.get(
                f"http://{target_ip}/api/status",
                params={"key": ESP32_API_KEY},
                timeout=2.0,
            )
            if response.status_code == 200:
                update_ttp223_from_status(response.json())
            else:
                ttp223_state["connected"] = False
                ttp223_state["wifi_connected"] = False
        except (httpx.HTTPError, ValueError):
            ttp223_state["connected"] = False
            ttp223_state["wifi_connected"] = False

    return {
        "success": ttp223_state["connected"],
        "state": ttp223_state,
    }


class Ttp223RelayBody(BaseModel):
    action: str


@app.post("/api/test/ttp223/relay")
async def set_ttp223_test_relay(request: Request, body: Ttp223RelayBody):
    require_admin(request)
    action = body.action.strip().upper()
    actions = {
        "ON": "RELAY1_ON",
        "OFF": "RELAY1_OFF",
        "TOGGLE": "RELAY1_TOGGLE",
    }
    if action not in actions:
        raise HTTPException(status_code=400, detail="Action chỉ nhận ON, OFF hoặc TOGGLE")
    if not http_client:
        raise HTTPException(status_code=503, detail="ESP32 chưa thể kết nối")

    target_ip = get_living_room_ip()
    try:
        response = await http_client.get(
            f"http://{target_ip}/api/relay",
            params={"action": actions[action], "key": ESP32_API_KEY},
            timeout=2.5,
        )
    except httpx.HTTPError as err:
        ttp223_state["connected"] = False
        ttp223_state["wifi_connected"] = False
        raise HTTPException(status_code=502, detail=f"Không kết nối được ESP32 Phòng Khách tại {target_ip}") from err

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"ESP32 từ chối lệnh relay (HTTP {response.status_code})",
        )

    data = response.json()
    if not update_ttp223_from_status(data):
        raise HTTPException(status_code=502, detail="ESP32 trả trạng thái không đúng loại thiết bị")

    await broadcast_ws_now()
    return {"success": True, "state": ttp223_state}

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
async def get_system_metrics(request: Request):
    require_admin(request)
    return {
        "success": True,
        "metrics": build_system_metrics(),
        "history": metrics_history,
    }


# ═══════════════════════════════════════════════════════════════════════════
# Admin UI Permissions Management APIs (Admin only, No User Signup)
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/admin/members")
async def admin_list_members(request: Request):
    require_admin(request)
    return {
        "success": True,
        "devices": db.DEVICE_CATALOG,
        "members": db.list_members_with_permissions(),
    }


class MemberPermissionsBody(BaseModel):
    permissions: Dict[str, Dict[str, Any]]


@app.post("/api/admin/members/{user_id}/permissions")
async def admin_update_member_permissions(request: Request, user_id: int, body: MemberPermissionsBody):
    require_admin(request)
    try:
        updated = db.update_member_permissions(user_id, body.permissions)
    except ValueError as err:
        raise HTTPException(status_code=404, detail=str(err)) from err

    await broadcast_ws_now()
    return {
        "success": True,
        "message": "Đã lưu cấu hình hiển thị & quyền điều khiển cho thành viên!",
        "permissions": updated,
        "members": db.list_members_with_permissions(),
    }


# ═══════════════════════════════════════════════════════════════════════════
# Authentication Endpoints (Login only - No Public Registration)
# ═══════════════════════════════════════════════════════════════════════════
@app.get("/api/auth/me")
async def auth_me(request: Request):
    user = require_user(request)
    perms = db.get_user_permissions(user["id"], user["role"])
    return {
        "success": True,
        "user": user,
        "permissions": perms,
    }


@app.post("/api/auth/login")
async def auth_login(request: Request, response: Response):
    try:
        body = await request.json()
    except Exception:
        body = {}
    username = str(body.get("username", "")).strip()
    password = str(body.get("password", ""))
    user = db.authenticate_user(username, password)
    if not user:
        response.status_code = 401
        return {"success": False, "message": "Tên đăng nhập hoặc mật khẩu không chính xác!"}

    token = create_session_token(user["id"], user["username"])
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        max_age=SESSION_TTL_SECONDS,
    )
    return {
        "success": True,
        "message": f"Đăng nhập thành công ({user['display_name']})!",
        "user": user,
        "permissions": db.get_user_permissions(user["id"], user["role"]),
    }


@app.post("/api/auth/register")
async def auth_register_disabled():
    raise HTTPException(
        status_code=403,
        detail="Chức năng tự đăng ký bị tắt. Vui lòng tạo tài khoản trực tiếp bằng SQL.",
    )


@app.post("/api/auth/logout")
async def auth_logout(response: Response):
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/", samesite="lax", httponly=True)
    return {"success": True}


# ═══════════════════════════════════════════════════════════════════════════
# Direct Runner
# ═══════════════════════════════════════════════════════════════════════════
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=PORT, log_level="info")
