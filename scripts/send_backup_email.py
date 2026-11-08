#!/usr/bin/env python3
"""
Tool to send HomeAssistantProject backup and deployment prompt via email.
Supports Gmail SMTP (smtp.gmail.com) and custom SMTP.
"""

import os
import sys
import smtplib
import argparse
from email.message import EmailMessage
import mimetypes

DEFAULT_RECIPIENT = "maivankhanh2608@gmail.com"
PACKAGE_PATH = "/home/maivankhanh/Documents/HomeAssistantProject_server_ready.tar.gz"
SQL_PATH = "/home/maivankhanh/Documents/HomeAssistantProject/database_backup.sql"
PROMPT_PATH = "/home/maivankhanh/Documents/HomeAssistantProject/SERVER_SETUP_PROMPT.md"

def build_email(sender_email: str, recipient: str) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = "📦 [HomeAssistant] Gói cài đặt Server, Database Backup & Hướng dẫn triển khai"
    msg["From"] = sender_email
    msg["To"] = recipient

    # Đọc nội dung hướng dẫn
    prompt_content = ""
    if os.path.exists(PROMPT_PATH):
        with open(PROMPT_PATH, "r", encoding="utf-8") as f:
            prompt_content = f.read()

    body_text = f"""Xin chào,

Đính kèm email này là gói cài đặt và dữ liệu của dự án Home Assistant (Next.js 16 + PostgreSQL + Comfee AC & ESP32-C3):
1. File nén toàn bộ dự án: HomeAssistantProject_server_ready.tar.gz (chứa database_backup.sql, code, .env.example)
2. File backup Database riêng: database_backup.sql (7 bảng dữ liệu PostgreSQL)

Dưới đây là Prompt & Hướng dẫn triển khai trên Server:
================================================================================
{prompt_content}
================================================================================

Trân trọng,
Smart Home Assistant System
"""
    msg.set_content(body_text)

    # Đính kèm file package (.tar.gz)
    if os.path.exists(PACKAGE_PATH):
        with open(PACKAGE_PATH, "rb") as f:
            file_data = f.read()
            msg.add_attachment(
                file_data,
                maintype="application",
                subtype="gzip",
                filename=os.path.basename(PACKAGE_PATH)
            )
        print(f"[*] Đã đính kèm gói: {PACKAGE_PATH} ({len(file_data) // 1024} KB)")

    # Đính kèm riêng database_backup.sql để tiện dùng
    if os.path.exists(SQL_PATH):
        with open(SQL_PATH, "rb") as f:
            file_data = f.read()
            msg.add_attachment(
                file_data,
                maintype="application",
                subtype="sql",
                filename=os.path.basename(SQL_PATH)
            )
        print(f"[*] Đã đính kèm database: {SQL_PATH} ({len(file_data) // 1024} KB)")

    return msg

def send_via_gmail(sender_email: str, app_password: str, recipient: str = DEFAULT_RECIPIENT):
    msg = build_email(sender_email, recipient)
    print(f"[*] Đang kết nối tới smtp.gmail.com:587...")
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        print(f"[*] Đang xác thực tài khoản {sender_email}...")
        server.login(sender_email, app_password)
        print(f"[*] Đang gửi email tới {recipient}...")
        server.send_message(msg)
        print(f"[+] THÀNH CÔNG! Đã gửi toàn bộ dữ liệu và hướng dẫn tới {recipient}!")

def main():
    parser = argparse.ArgumentParser(description="Gửi gói cài đặt HomeAssistant qua Email")
    parser.add_argument("--sender", help="Email người gửi (Gmail)", default=None)
    parser.add_argument("--password", help="Mật khẩu ứng dụng Gmail (16 ký tự)", default=None)
    parser.add_argument("--to", help="Email người nhận", default=DEFAULT_RECIPIENT)

    args = parser.parse_args()

    sender = args.sender or os.getenv("GMAIL_USER")
    password = args.password or os.getenv("GMAIL_APP_PASSWORD")

    if not sender:
        sender = input("Nhập địa chỉ Gmail người gửi: ").strip()
    if not password:
        import getpass
        password = getpass.getpass("Nhập Mật khẩu ứng dụng Gmail (Google App Password 16 ký tự): ").strip()

    send_via_gmail(sender, password, args.to)

if __name__ == "__main__":
    main()
