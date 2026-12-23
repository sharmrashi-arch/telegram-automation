# Telegram AI News Automation

Telegram channel **[@Ai_daily_updates6](https://t.me/Ai_daily_updates6)** ke liye **daily AI news automation** — official RSS feeds se news, Groq AI se Hinglish summary, roz 9 AM auto-post. **PC off rahe tab bhi chalta hai** (sab GitHub Actions cloud pe).

**Bot:** [@Ai_daily_updates6_bot](https://t.me/Ai_daily_updates6_bot) — koi bhi message karo, AI reply.

---

## ✅ Working Features

### 1. Daily AI News Auto-Post
- **Roz 9:00 AM IST** automated news post (GitHub Actions cron)
- **8 official RSS feeds** se news: OpenAI, Google AI, The Verge, MIT Tech Review, Hugging Face, Google DeepMind, Ars Technica, Wired
- **Last 48 hours** ki news — pichhle din ki repeat nahi
- **Sirf 1 nayi news** per day
- **Groq AI** se Hinglish summary (4-5 lines): heading + kya hua + kyun zaroori + source link
- **Duplicate prevention:** posted links `posted_links.json` mein save + auto-commit
- **Naya news nahi mila?** → kuch post nahi hota
- **Manual trigger:** GitHub → Actions → Daily AI News → Run workflow

### 2. Bot AI Replies
- **Har 1 minute** GitHub Actions naye messages check karta hai
- Koi bhi bot ko DM kare (hello, AI sawaal) → **Groq AI Hinglish reply**
- **PC band ho tab bhi** reply jaata hai (cloud polling)
- **Duplicate reply nahi** — `.bot_offset` se track
- Friendly, short (2-4 lines) replies with emoji
- **Honest answers** — koi income/earning guarantee claim nahi

---

## 🔄 Flow

### Daily News
```
GitHub Actions (roz 9:00 AM IST)
  → 8 RSS feeds se last 48h news
  → posted_links.json se duplicate hatao
  → sirf 1 sabse nayi news pick
  → Groq AI: Hinglish 4-5 lines summary
  → Channel @Ai_daily_updates6 mein post
  → link save + auto-commit
```

### Bot Reply
```
Koi bhi bot ko DM kare
  → GitHub Actions (har 1 min) getUpdates se check
  → Groq AI se Hinglish jawab
  → Bot reply (message ke neeche)
  → offset save (duplicate nahi hoga)
```

---

## 📂 Folder Structure

```
telegram-automation/
├── daily_news.py              # News fetch + Groq summary + post
├── bot_reply.py               # Message listener + AI reply
├── posted_links.json          # Posted news history (dedup)
├── .bot_offset                # Bot reply state (dedup)
├── requirements.txt           # feedparser + requests
├── .env                       # Keys (git mein nahi)
├── .env.example               # Template
├── .github/workflows/
│   ├── daily-news.yml         # Roz 9 AM cron → news post
│   └── bot-reply.yml          # Har 1 min → message reply
├── src/                       # (legacy Node.js helpers + tests)
├── test/                      # Local tests
└── worker/                    # (legacy Cloudflare worker)
```

---

## 🔧 Tech Stack

| Component | Tool |
|-----------|------|
| Scheduling | GitHub Actions (free cron) |
| News source | 8 official RSS feeds |
| AI summarization | Groq API (`openai/gpt-oss-120b`) |
| AI replies | Groq API (`openai/gpt-oss-120b`) |
| Messaging | Telegram Bot API |
| Dedup state | `posted_links.json` + `.bot_offset` (auto-committed) |
| Secrets | GitHub Secrets (keys code mein nahi) |

---

## ⚙️ Setup

### GitHub Secrets (Settings → Secrets and variables → Actions)
```
TELEGRAM_BOT_TOKEN    # BotFather se
TELEGRAM_CHANNEL      # -1006067792389 (@Ai_daily_updates6)
GROQ_API_KEY          # console.groq.com
```

### Local testing (optional)
```powershell
pip install -r requirements.txt
python daily_news.py --dry-run    # news + summary (no post)
python bot_reply.py               # check messages (no reply if warm-up)
```

### Manual triggers
- **News post:** Actions → Daily AI News → Run workflow
- **Reply check:** Actions → Bot Reply → Run workflow

---

## 📊 Live Test Results
- ✅ Daily news: msg 10 (Dec 22), msg 11 (Dec 23)
- ✅ Test posts: msg 7, 8, 9
- ✅ Bot Reply workflow: passed (6-16 sec)
- ✅ Dedup: repeat news skipped
- ✅ 31 items/48h fetched successfully

---

## 📌 News Content Rules
- Sirf official RSS sources — **source link hamesha**
- Hinglish summary (4-5 lines)
- **Koi income claim nahi** — honest, practical
- Agar naya news nahi → kuch post nahi

---

## 🔐 Secrets Policy
- Code mein kabhi keys nahi
- `.env` git mein nahi (`.gitignore`)
- GitHub Secrets mein sirf wohi keys jo workflows ko chahiye
- Keys kabhi print/log mein nahi

---

## License
Free to use.
