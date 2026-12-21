const Parser = require("rss-parser");
const config = require("../config");

const parser = new Parser({
  timeout: 15000,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    Accept: "application/rss+xml, application/xml, text/xml, */*",
  },
});

const DAYS_BACK = 7;

async function fetchFeed(feed) {
  try {
    const parsed = await parser.parseURL(feed.url);
    const cutoff = Date.now() - DAYS_BACK * 24 * 60 * 60 * 1000;
    const items = (parsed.items || [])
      .filter((item) => {
        const d = item.isoDate ? new Date(item.isoDate).getTime() : Date.now();
        return d >= cutoff;
      })
      .map((item) => ({
        title: (item.title || "").trim(),
        link: item.link || item.guid || "",
        source: feed.name,
        pubDate: item.isoDate || item.pubDate || "",
        content: (item.contentSnippet || item.content || "").slice(0, 500),
      }))
      .filter((i) => i.title && i.link);
    return items;
  } catch (err) {
    console.error(`  [feed fail] ${feed.name}: ${err.message}`);
    return [];
  }
}

async function fetchAllNews() {
  console.log(`Fetching ${config.FEEDS.length} RSS feeds...`);
  const results = await Promise.all(config.FEEDS.map(fetchFeed));

  // Flatten + dedup by link
  const seen = new Set();
  const all = [];
  for (const items of results) {
    for (const item of items) {
      const key = item.link.replace(/[?#].*$/, "").toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        all.push(item);
      }
    }
  }

  // Sort newest first
  all.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

  const top = all.slice(0, config.NEWS_COUNT);
  console.log(`Fetched ${all.length} unique items, top ${top.length} selected.`);
  if (top.length === 0) {
    throw new Error("No news items from any feed — aborting.");
  }
  return top;
}

module.exports = { fetchAllNews, fetchFeed };
