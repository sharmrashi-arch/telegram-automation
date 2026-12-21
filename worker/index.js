/**
 * Cloudflare Worker — Telegram approval webhook
 *
 * Receives callback_query (✅ APPROVE / ❌ SKIP) from bot DM,
 * verifies owner + secret, then:
 *   - APPROVE → GitHub repository_dispatch (publish workflow)
 *   - SKIP    → edit DM "❌ Skipped" directly
 *
 * Deploy: wrangler deploy
 * Secrets: wrangler secret put TELEGRAM_BOT_TOKEN / OWNER_CHAT_ID / WEBHOOK_SECRET / GITHUB_PAT / GITHUB_REPO
 */

const TELEGRAM_API = (token) => `https://api.telegram.org/bot${token}`;

export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("OK", { status: 200 });
    }

    // Verify Telegram secret header
    const secretHeader = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (secretHeader !== env.WEBHOOK_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }

    let update;
    try {
      update = await request.json();
    } catch {
      return new Response("Bad JSON", { status: 400 });
    }

    // Process in background — return 200 immediately
    const ctx = { waitUntil: (p) => p.catch(() => {}) };
    ctx.waitUntil(handleUpdate(update, env));

    return new Response("OK", { status: 200 });
  },
};

async function handleUpdate(update, env) {
  const cb = update.callback_query;
  if (!cb || !cb.data) return;

  // Only owner can approve/skip
  if (String(cb.from.id) !== String(env.OWNER_CHAT_ID)) {
    await telegramCall(env, "answerCallbackQuery", {
      callback_query_id: cb.id,
      text: "Not authorized",
      show_alert: true,
    });
    return;
  }

  // Clear spinner (REQUIRED — else button spins forever)
  await telegramCall(env, "answerCallbackQuery", {
    callback_query_id: cb.id,
    text: cb.data.startsWith("ap:") ? "Approving..." : "Skipping...",
  });

  const [action, draftId] = cb.data.split(":");

  if (action === "sk") {
    // Skip — edit DM directly, no GitHub needed
    await telegramCall(env, "editMessageText", {
      chat_id: cb.message.chat.id,
      message_id: cb.message.message_id,
      text: `❌ <b>Skipped</b>\nDraft ${draftId} — channel mein kuch nahi gaya.`,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: [] },
    });
    return;
  }

  if (action === "ap") {
    // Approve — fire GitHub repository_dispatch
    const [owner, repo] = env.GITHUB_REPO.split("/");
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_PAT}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        event_type: "tg_approve",
        client_payload: { decision: "approve", draft_id: draftId },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      await telegramCall(env, "editMessageText", {
        chat_id: cb.message.chat.id,
        message_id: cb.message.message_id,
        text: `⚠️ <b>Approve failed</b>\nGitHub: ${res.status}\n${errText.slice(0, 200)}`,
        parse_mode: "HTML",
      });
      return;
    }

    // Edit DM → "Publishing..."
    await telegramCall(env, "editMessageText", {
      chat_id: cb.message.chat.id,
      message_id: cb.message.message_id,
      text: `⏳ <b>Publishing to channel...</b>\nDraft ${draftId}`,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: [] },
    });
  }
}

async function telegramCall(env, method, params) {
  const res = await fetch(`${TELEGRAM_API(env.TELEGRAM_BOT_TOKEN)}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  return res.json();
}
