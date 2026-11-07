#!/usr/bin/env python3
"""
Comfee / Midea SmartHome Controller CLI & LAN Discovery Tool
Supports: com.midea.ai.overseas (SmartHome / MSmartHome)
"""

import sys
import socket
import json
import hashlib
import urllib.request
import urllib.parse
from datetime import datetime

APP_ID = "1010"
APP_KEY = "ff026f8c7b8d4e7da1f2d655f4625b03"
LOGIN_URL = "https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/user/login/id/with/sign"
LIST_URL = "https://mp-prod.smartmidea.net/mas/v5/app/proxy?alias=/v1/appliance/user/list/get"

def generate_sign(endpoint: str, params: dict, app_key: str) -> str:
    sorted_keys = sorted(params.keys())
    query_str = "".join([f"{k}{params[k]}" for k in sorted_keys])
    raw = f"{endpoint}{query_str}{app_key}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()

def cloud_login(email: str, password: str):
    print(f"[*] Đang đăng nhập máy chủ SmartHome với tài khoản: {email}...")
    pwd_hash = hashlib.sha256(password.encode("utf-8")).hexdigest()
    timestamp = str(int(datetime.now().timestamp()))
    req_id = f"cli_{timestamp}"

    params = {
        "appId": APP_ID,
        "clientType": "1",
        "format": "2",
        "language": "vi_VN",
        "loginAccount": email.strip(),
        "password": pwd_hash,
        "reqId": req_id,
        "stamp": timestamp,
    }
    params["sign"] = generate_sign("/v1/user/login/id/with/sign", params, APP_KEY)

    data = urllib.parse.urlencode(params).encode("utf-8")
    req = urllib.request.Request(LOGIN_URL, data=data, headers={
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "SmartHome/2.9.0 (com.midea.ai.overseas)",
    })

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            result = json.loads(resp.read().decode("utf-8"))
            if result.get("errorCode") == "0" and "result" in result:
                access_token = result["result"]["accessToken"]
                session_id = result["result"]["sessionId"]
                print(f"[✓] Đăng nhập thành công! Session ID: {session_id[:8]}***")
                return access_token, session_id
            else:
                print(f"[x] Đăng nhập thất bại: {result.get('msg') or result.get('errorMsg')}")
                return None, None
    except Exception as e:
        print(f"[!] Lỗi kết nối: {e}")
        return None, None

def get_devices(access_token: str, session_id: str):
    print("[*] Đang quét danh sách máy lạnh trong tài khoản...")
    timestamp = str(int(datetime.now().timestamp()))
    params = {
        "appId": APP_ID,
        "clientType": "1",
        "format": "2",
        "language": "vi_VN",
        "sessionId": session_id,
        "stamp": timestamp,
    }
    params["sign"] = generate_sign("/v1/appliance/user/list/get", params, APP_KEY)
    data = urllib.parse.urlencode(params).encode("utf-8")
    req = urllib.request.Request(LIST_URL, data=data, headers={
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "SmartHome/2.9.0 (com.midea.ai.overseas)",
        "accessToken": access_token,
    })

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            result = json.loads(resp.read().decode("utf-8"))
            if result.get("errorCode") == "0" and "list" in result.get("result", {}):
                devices = result["result"]["list"]
                print(f"[✓] Tìm thấy {len(devices)} thiết bị:")
                for idx, dev in enumerate(devices, 1):
                    print(f"  {idx}. Tên: {dev.get('name')} | Phòng: {dev.get('roomName')} | Model: {dev.get('modelNumber')} | ID: {dev.get('id') or dev.get('applianceCode')}")
                return devices
            else:
                print(f"[x] Không lấy được danh sách: {result}")
                return []
    except Exception as e:
        print(f"[!] Lỗi: {e}")
        return []

def scan_lan():
    print("[*] Đang gửi gói UDP Broadcast (cổng 6445) quét máy lạnh Comfee trong mạng WiFi nội bộ...")
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    sock.settimeout(3.0)

    # Discovery packet for Midea AC
    discovery_msg = bytes.fromhex("5a5a011148009200000000000000000000000000000000000000000000000000")
    try:
        sock.sendto(discovery_msg, ("255.255.255.255", 6445))
        while True:
            try:
                data, addr = sock.recvfrom(1024)
                print(f"[✓] Tìm thấy thiết bị Comfee tại địa chỉ IP: {addr[0]} (Port: {addr[1]})")
            except socket.timeout:
                break
    except Exception as e:
        print(f"[!] Lỗi quét LAN: {e}")
    finally:
        sock.close()

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "scan":
        scan_lan()
    elif len(sys.argv) >= 3:
        email = sys.argv[1]
        password = sys.argv[2]
        token, sess = cloud_login(email, password)
        if token and sess:
            get_devices(token, sess)
    else:
        print("Sử dụng:")
        print("  1. Quét mạng nội bộ LAN: python3 scripts/comfee_cli.py scan")
        print("  2. Đăng nhập tài khoản SmartHome: python3 scripts/comfee_cli.py <email> <password>")
