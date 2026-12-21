#!/usr/bin/env python3
"""
Daily AI News -> Telegram Channel
- RSS feeds se last 48h ki AI news
- Sirf 1 nayi news (posted_links.json se dedup)
- Groq se Hinglish 4-5 lines summary
- Channel mein post + link save
"""

import json
import os
import sys
from datetime import datetime, timedelta, timezone

import feedparser
import requests


def load_env():
    """Load .env file if present (local testing)."""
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
            val = val.strip()
            if key and key not in os.environ:
                os.environ[key] = val


load_env()

# --- Config ---
FEEDS = [
    {"name": "OpenAI", "url": "https://openai.com/news/rss.xml"},
    {"name": "Google AI", "url": "https://blog.google/technology/ai/rss/"},
    {"name": "The Verge", "url": "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml"},
    {"name": "MIT Tech Review", "url": "https://www.technologyreview.com/topic/artificial-intelligence/feed"},
    {"name": "Hugging Face", "url": "https://huggingface.co/blog/feed.xml"},
    {"name": "Google DeepMind", "url": "https://deepmind.google/blog/rss.xml"},
    {"name": "Ars Technica", "url": "https://arstechnica.com/ai/feed/"},
    {"name": "Wired", "url": "https://www.wired.com/feed/tag/ai/latest/rss"},
]

POSTED_FILE = "posted_links.json"
LOOKBACK_HOURS = 48
GROQ_MODEL = "openai/gpt-oss-120b"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"


def log(msg):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    print(msg, flush=True)


def load_posted():
    if not os.path.exists(POSTED_FILE):
        return []
    with open(POSTED_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def save_posted(links):
    with open(POSTED_FILE, "w", encoding="utf-8") as f:
        json.dump(links, f, indent=2, ensure_ascii=False)


def fetch_news():
    """Last LOOKBACK_HOURS hours ki saari news items return karo."""
    cutoff = datetime.now(timezone.utc) - timedelta(hours=LOOKBACK_HOURS)
    items = []
    seen = set()

    for feed in FEEDS:
        try:
            parsed = feedparser.parse(
                feed["url"],
                agent=USER_AGENT,
            )
            for entry in parsed.entries:
                # Date parse
                date = None
                if getattr(entry, "published_parsed", None):
                    date = datetime(*entry.published_parsed[:6], tzinfo=timezone.utc)
                elif getattr(entry, "updated_parsed", None):
                    date = datetime(*entry.updated_parsed[:6], tzinfo=timezone.utc)

                if date is None or date < cutoff:
                    continue

                link = getattr(entry, "link", "").strip()
                title = getattr(entry, "title", "").strip()
                if not link or not title:
                    continue

                # Dedup by link
                key = link.split("?")[0].lower()
                if key in seen:
                    continue
                seen.add(key)

                items.append({
                    "title": title,
                    "link": link,
                    "source": feed["name"],
                    "date": date,
                    "summary": getattr(entry, "summary", "")[:500],
                })
        except Exception as e:
            log(f"  [feed fail] {feed['name']}: {e}")

    # Newest first
    items.sort(key=lambda x: x["date"], reverse=True)
    return items


def pick_new_item(items, posted_links):
    """Pehle se post nahi hui sabse nayi news pick karo."""
    posted_set = set(posted_links)
    for item in items:
        key = item["link"].split("?")[0]
        if key not in posted_set and item["link"] not in posted_set:
            return item
    return None


def groq_summary(item):
    """Groq se Hinglish 4-5 lines summary — sirf feed ki info."""
    api_key = os.environ.get("GROQ_API_KEY", "")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY missing")

    prompt = f"""
Tum ek AI news reporter ho. Sirf neeche di gayi feed ki jaankari ka istemal karo — apni taraf se KUCH MAT BANAWO (koi guess, koi extra fact nahi).

News:
Title: {item['title']}
Source: {item['source']}
Link: {item['link']}
Feed summary: {item['summary']}

Hinglish mein EXACTLY 4-5 lines mein likho:
- Line 1: Heading ( catchy, Hinglish/English mix)
- Line 2: Kya hua (seedha feed ke mutabik)
- Line 3: Kyun zaroori hai (feed ke context se hi)
- Line 4: Source ka naam
- Line 5 (optional): Link

Format (bina markdown, plain text):
<heading>
<kya hua>
<kyun zaroori>
Source: <source>
Link: <link>
"""

    resp = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "model": GROQ_MODEL,
            "temperature": 0.3,
            "max_tokens": 500,
            "messages": [{"role": "user", "content": prompt}],
        },
        timeout=60,
    )
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"].strip()


def escape_html(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def post_to_telegram(text):
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    channel = os.environ.get("TELEGRAM_CHANNEL", "") or os.environ.get("TELEGRAM_CHANNEL_ID", "")
    if not token or not channel:
        raise RuntimeError("TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL missing")

    resp = requests.post(
        f"https://api.telegram.org/bot{token}/sendMessage",
        json={
            "chat_id": channel,
            "text": escape_html(text),
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        },
        timeout=30,
    )
    data = resp.json()
    if not data.get("ok"):
        raise RuntimeError(f"Telegram error: {data.get('description')}")
    return data["result"]


def main():
    # Test mode: sirf print, no post
    dry_run = "--dry-run" in sys.argv

    log("Fetching RSS feeds (last 48h)...")
    items = fetch_news()
    log(f"Found {len(items)} items")

    if not items:
        log("No news found. Exiting without posting.")
        return

    posted = load_posted()
    item = pick_new_item(items, posted)
    if item is None:
        log("All news already posted. Exiting without posting.")
        return

    log(f"Picked: {item['title']} ({item['source']})")
    log("Summarizing with Groq...")
    summary = groq_summary(item)
    log("--- Summary ---")
    log(summary)
    log("--------------")

    if dry_run:
        log("DRY RUN — not posting.")
        return

    log("Posting to Telegram channel...")
    result = post_to_telegram(summary)
    log(f"Posted! message_id: {result['message_id']}")

    # Save posted link
    posted.append(item["link"].split("?")[0])
    save_posted(posted)
    log(f"Saved link to {POSTED_FILE} ({len(posted)} total)")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        log(f"ERROR: {e}")
        sys.exit(1)
