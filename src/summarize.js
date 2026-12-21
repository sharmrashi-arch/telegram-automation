const config = require("../config");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const SYSTEM_PROMPT = `You are an AI news editor for an Indian audience (English + Hindi).
For each news item, produce:
1. headline: short catchy English headline (max 12 words)
2. en: 1-2 line summary in simple English
3. hi: 1-2 line summary in simple Hindi (Devanagari)
4. Keep tone practical and honest — NO income claims, NO "earn money" promises.

Also suggest ONE practical learning topic for today ("aaj hum ye sikhayenge"):
- topic: short English title
- topic_hi: short Hindi title
- Must be honest/practical AI skill (e.g. "Prompt Writing Basics", "AI Image Tools Intro")
- NOT: "income kamao", "get rich", exaggerated claims

Return ONLY valid JSON:
{
  "items": [{"headline":"","en":"","hi":"","link":""}],
  "topic": {"en":"","hi":""}
}`;

async function summarize(newsItems) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY missing in .env");

  const userContent = JSON.stringify(
    newsItems.map((n) => ({
      title: n.title,
      link: n.link,
      source: n.source,
    })),
    null,
    2
  );

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.GROQ_MODEL,
      temperature: 0.4,
      max_tokens: 2000,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `News items:\n${userContent}` },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Groq API ${res.status}: ${text}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || "";

  // Extract JSON (handle markdown fences)
  let jsonStr = content.trim();
  const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) jsonStr = fenceMatch[1].trim();
  const start = jsonStr.indexOf("{");
  const end = jsonStr.lastIndexOf("}");
  if (start >= 0 && end > start) jsonStr = jsonStr.slice(start, end + 1);

  const parsed = JSON.parse(jsonStr);

  // Attach original links if AI dropped them
  if (Array.isArray(parsed.items)) {
    parsed.items.forEach((item, i) => {
      if (!item.link && newsItems[i]) item.link = newsItems[i].link;
      if (!item.source && newsItems[i]) item.source = newsItems[i].source;
    });
  }

  return parsed;
}

module.exports = { summarize };
