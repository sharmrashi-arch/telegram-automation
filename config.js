module.exports = {
  // Telegram channel (bot admin + Post messages right ON)
  CHANNEL: process.env.TELEGRAM_CHANNEL_ID || "@AI_Daily_Updates",

  // Daily digest time — IST (GitHub Actions cron UTC mein set hota hai)
  POST_HOUR_IST: "8:30 AM",
  CRON_UTC: "2 3 * * *", // 8:30 AM IST = 3:02 UTC (off-minute avoids delays)

  // Digest mein max news items
  NEWS_COUNT: 5,

  // Live sessions — sirf Mon/Wed/Fri 9 PM (practical, honest topics)
  LIVE_DAYS: ["Mon", "Wed", "Fri"],
  LIVE_TIME: "9 PM IST",

  // Official RSS feeds (tested Dec 2026)
  FEEDS: [
    { name: "OpenAI", url: "https://openai.com/news/rss.xml" },
    { name: "Google AI", url: "https://blog.google/technology/ai/rss/" },
    { name: "The Verge", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
    { name: "MIT Tech Review", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed" },
    { name: "Hugging Face", url: "https://huggingface.co/blog/feed.xml" },
    { name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml" },
    { name: "Ars Technica", url: "https://arstechnica.com/ai/feed/" },
    { name: "Wired", url: "https://www.wired.com/feed/tag/ai/latest/rss" },
  ],

  // Groq model (llama-3.3-70b shut down Aug 2026 — use gpt-oss)
  GROQ_MODEL: "openai/gpt-oss-120b",

  // Bot name for messages
  BOT_NAME: "AI Daily Updates",

  // Repo for drafts/ (publish workflow reads from here)
  DRAFTS_DIR: "drafts",
};
