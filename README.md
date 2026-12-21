# Telegram AI News Automation

Telegram channel `@AI_Daily_Updates` ke liye **daily AI news automation** — official RSS feeds se news, Groq AI se EN+HI summary, tumhare DM mein approval buttons, phir channel mein auto-post. **PC off rahe tab bhi chalta hai** (GitHub Actions + Cloudflare Worker).

## Flow

```
GitHub Actions (roz 8:30 AM IST — free)
  → 8 official RSS feeds se news (source link ke saath)
  → Groq AI: headline + 1-2 line EN + 1-2 line HI
  → "Aaj hum ye sikhayenge" practical topic
  → Tumhari DM mein preview:
     [✅ APPROVE]  [❌ SKIP]
         ↓ (tum tap — PC off OK)
Cloudflare Worker (always-on, free)
  → button tap verify (sirf tumhara user ID)
  → GitHub repository_dispatch
         ↓
GitHub Actions (publish)
  → Channel mein post
  → DM edit: "✅ Published"
```

## Folder Structure

```
telegram-automation/
├── .env                  # Keys (git mein nahi)
├── .env.example          # Template
├── config.js             # Channel, feeds, schedule settings
├── src/
│   ├── news.js           # 8 RSS feeds fetch + dedup
│   ├── summarize.js      # Groq AI EN+HI digest
│   ├── telegram.js       # Bot API helpers + formatting
│   └── digest.js         # Orchestrator (build/send/publish)
├── test/
│   ├── rss.js            # Feed test
│   ├── summarize.js      # Groq test
│   ├── telegram.js       # Bot message test
│   └── full.js           # Full dry-run
├── drafts/               # Daily draft JSONs (auto-saved)
├── worker/
│   └── index.js          # Cloudflare Worker (approval webhook)
└── .github/workflows/
    ├── daily-digest.yml  # Roz 8:30 AM cron → DM preview
    └── publish.yml       # ✅ tap → channel post
```

## Setup

### 1. Install
```powershell
npm install
```

### 2. Keys (`.env` — git mein nahi jaata)
```
TELEGRAM_BOT_TOKEN=...      # @BotFather se
TELEGRAM_CHANNEL_ID=@AI_Daily_Updates
OWNER_CHAT_ID=...           # bot ko /start karo, reply mein aayegi
GROQ_API_KEY=...            # console.groq.com
GITHUB_PAT=...              # repo + Actions write
WEBHOOK_SECRET=...          # random string (Worker ke liye)
```

### 3. Local tests
```powershell
npm run test:rss          # feeds chal rahe?
npm run test:summarize    # Groq summary (key chahiye)
npm run test:telegram     # bot DM bhej sakta hai?
node test/full.js         # full digest dry-run
```

### 4. GitHub Secrets
Repo → Settings → Secrets and variables → Actions:
```
TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL_ID, OWNER_CHAT_ID,
GROQ_API_KEY
```

### 5. Cloudflare Worker (approval buttons)
```powershell
cd worker
npx wrangler deploy
# Phir secrets:
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put OWNER_CHAT_ID
npx wrangler secret put WEBHOOK_SECRET
npx wrangler secret put GITHUB_PAT
npx wrangler secret put GITHUB_REPO
```

Webhook register:
```powershell
curl -X POST "https://api.telegram.org/bot<TOKEN>/setWebhook" `
  -H "Content-Type: application/json" `
  -d '{"url":"https://<worker>.workers.dev/","secret_token":"<SECRET>","allowed_updates":["message","callback_query"]}'
```

## Daily Use

- **Roz 8:30 AM** DM mein preview aayega → ✅ ya ❌ tap karo
- **Channel** `@AI_Daily_Updates` mein auto-post hoga
- Manual trigger: GitHub → Actions → "Daily AI Digest" → Run workflow

## News Content Rules

- Sirf official RSS sources (source link hamesha)
- Headline + 1-2 line EN + 1-2 line HI
- Practical/honest topics — **no income claims**
- Live sessions: Mon/Wed/Fri 9 PM

## Tech Stack

| Layer | Tool |
|-------|------|
| News | 8 official RSS feeds |
| Summary | Groq `openai/gpt-oss-120b` |
| Bot | Telegram Bot API (free) |
| Schedule | GitHub Actions cron (free) |
| Approval | Cloudflare Worker webhook (free) |

## Secrets Policy

- Code mein kabhi keys nahi
- `.env` git mein nahi (`.gitignore`)
- GitHub Secrets + Cloudflare Secrets mein sirf wohi keys jo workflows/workers ko chahiye
