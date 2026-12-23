#!/usr/bin/env python3
"""
Bot reply listener - GitHub Actions se har 1 minute chalta hai.
Naye messages check karta hai aur Groq AI se Hinglish reply karta hai.
"""

import json
import os
import sys
from datetime import datetime, timezone

import requests

OFFSET_FILE = ".bot_offset"
GROQ_MODEL = "openai/gpt-oss-120b"
MAX_REPLIES_PER_RUN = 5

SYSTEM_PROMPT = """Tum "AI Daily Updates" Telegram channel ka helpful assistant bot ho.

Rules:
- Hinglish mein reply karo (Hindi + English mix), friendly aur short (2-4 lines)
- AI, technology, news se related sawaal ka seedha honest jawab do
- Koi income/money guarantee wala claim MAT karo - hamesha honest raho
- Agar off-topic sawaal ho toh politely bolo ki tum AI news bot ho aur channel mein roz AI news aati hai
- /start ka reply: welcome + batao ki tum roz AI news dete ho
- Emojis use karo thode (1-2 per reply)
- Kisi ko bhi insult mat karo, bas helpful raho
- Apne baare mein: tum Telegram bot ho jo AI news post karta hai channel @Ai_daily_updates6 mein"""


def log(msg):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    print(msg, flush=True)


def load_env():
    env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
    if not os.path.exists(env_path):
        return
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            key = key.strip()
            if key and key not in os.environ:
                os.environ[key] = val.strip()


load_env()


def get_token():
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    if not token:
        raise RuntimeError("TELEGRAM_BOT_TOKEN missing")
    return token


def load_offset():
    if not os.path.exists(OFFSET_FILE):
        return 0
    try:
        with open(OFFSET_FILE, "r") as f:
            return int(f.read().strip() or "0")
    except ValueError:
        return 0


def save_offset(offset):
    with open(OFFSET_FILE, "w") as f:
        f.write(str(offset))


def get_updates(offset):
    token = get_token()
    resp = requests.get(
        f"https://api.telegram.org/bot{token}/getUpdates",
        params={"offset": offset, "timeout": 0, "limit": 20},
        timeout=30,
    )
    data = resp.json()
    if not data.get("ok"):
        raise RuntimeError(f"getUpdates failed: {data.get('description')}")
    return data["result"]


def send_reply(chat_id, text, reply_to_message_id=None):
    token = get_token()
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    if reply_to_message_id:
        payload["reply_to_message_id"] = reply_to_message_id
    resp = requests.post(
        f"https://api.telegram.org/bot{token}/sendMessage",
        json=payload,
        timeout=30,
    )
    data = resp.json()
    if not data.get("ok"):
        raise RuntimeError(f"sendMessage failed: {data.get('description')}")
    return data["result"]


def groq_reply(user_text, first_name=""):
    api_key = os.environ.get("GROQ_API_KEY", "")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY missing")

    user_msg = f"User ({first_name}): {user_text}" if first_name else f"User: {user_text}"

    resp = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "model": GROQ_MODEL,
            "temperature": 0.5,
            "max_tokens": 300,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_msg},
            ],
        },
        timeout=60,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"].strip()


def escape_html(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def process_update(update):
    """Ek update process karo. True if reply bheja."""
    msg = update.get("message")
    if not msg:
        return False

    chat = msg.get("chat", {})
    chat_type = chat.get("type", "")

    # Sirf private DM ka reply (groups/channel comments baad mein)
    if chat_type != "private":
        return False

    # Bot ke apne messages skip
    if msg.get("from", {}).get("is_bot"):
        return False

    text = (msg.get("text") or "").strip()
    if not text:
        return False

    chat_id = chat["id"]
    msg_id = msg.get("message_id")
    first_name = msg.get("from", {}).get("first_name", "")

    log(f"Message from {first_name} ({chat_id}): {text[:80]}")

    # Groq reply
    try:
        reply = groq_reply(text, first_name)
    except Exception as e:
        log(f"Groq error: {e}")
        reply = "⚠️ Abhi jawab nahi de pa raha, thodi der mein try karo! 🤖"

    send_reply(chat_id, escape_html(reply), reply_to_message_id=msg_id)
    log(f"Replied to {chat_id}")
    return True


def main():
    offset = load_offset()
    is_warmup = offset == 0

    updates = get_updates(offset)
    log(f"Found {len(updates)} updates (offset={offset}, warmup={is_warmup})")

    if not updates:
        log("No new messages.")
        return

    max_id = offset
    replied = 0

    for update in updates:
        update_id = update.get("update_id", 0)
        max_id = max(max_id, update_id + 1)

        if is_warmup:
            # Warm-up: purane messages confirm karo, reply mat karo
            continue

        if replied >= MAX_REPLIES_PER_RUN:
            log("Max replies per run reached.")
            break

        try:
            if process_update(update):
                replied += 1
        except Exception as e:
            log(f"Error processing update {update_id}: {e}")

    # Offset hamesha save karo (warm-up included) - duplicate reply nahi hoga
    if max_id > offset:
        save_offset(max_id)
        log(f"Offset saved: {max_id} (replied: {replied})")

    if is_warmup:
        log("Warm-up complete - old messages confirmed, no replies sent.")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        log(f"ERROR: {e}")
        sys.exit(1)
