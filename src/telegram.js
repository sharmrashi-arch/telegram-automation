const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN;
const API = () => `https://api.telegram.org/bot${TOKEN()}`;

async function call(method, params = {}) {
  const res = await fetch(`${API()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`Telegram ${method} failed: ${data.description || res.status}`);
  }
  return data.result;
}

async function sendMessage(chatId, text, inlineKeyboard = null) {
  const params = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (inlineKeyboard) {
    params.reply_markup = { inline_keyboard: inlineKeyboard };
  }
  return call("sendMessage", params);
}

async function editMessageText(chatId, messageId, text, inlineKeyboard = null) {
  const params = {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (inlineKeyboard) {
    params.reply_markup = { inline_keyboard: inlineKeyboard };
  } else {
    params.reply_markup = { inline_keyboard: [] };
  }
  return call("editMessageText", params);
}

async function answerCallbackQuery(callbackQueryId, text = "") {
  return call("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
    show_alert: false,
  });
}

async function getMe() {
  return call("getMe");
}

async function getUpdates(offset = 0, timeout = 0) {
  return call("getUpdates", { offset, timeout, allowed_updates: ["message", "callback_query"] });
}

// Approval buttons — callback_data max 64 bytes
function approvalKeyboard(draftId) {
  return [
    [
      { text: "✅ APPROVE", callback_data: `ap:${draftId}` },
      { text: "❌ SKIP", callback_data: `sk:${draftId}` },
    ],
  ];
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Format digest for DM preview or channel post
function formatDigest(draft, { forPreview = false } = {}) {
  const date = draft.date;
  const lines = [];

  if (forPreview) {
    lines.push(`📰 <b>AI Digest Preview — ${date}</b>`);
    lines.push("");
  } else {
    lines.push(`🤖 <b>AI Daily Updates — ${date}</b>`);
    lines.push("");
    lines.push("📰 <b>Aaj Ki AI News</b>");
    lines.push("");
  }

  draft.items.forEach((item, i) => {
    lines.push(`${i + 1}. <b>${escapeHtml(item.headline)}</b>`);
    lines.push(`   ${escapeHtml(item.en)}`);
    lines.push(`   ${escapeHtml(item.hi)}`);
    lines.push(`   🔗 <a href="${escapeHtml(item.link)}">${escapeHtml(item.source || "Source")}</a>`);
    lines.push("");
  });

  if (draft.topic) {
    lines.push("📚 <b>Aaj Hum Ye Sikhayenge</b>");
    lines.push(`<b>${escapeHtml(draft.topic.en)}</b>`);
    lines.push(`<i>${escapeHtml(draft.topic.hi)}</i>`);
    lines.push("");
    lines.push(`📅 Live: Mon/Wed/Fri 9 PM IST`);
  }

  return lines.join("\n");
}

module.exports = {
  sendMessage,
  editMessageText,
  answerCallbackQuery,
  getMe,
  getUpdates,
  approvalKeyboard,
  escapeHtml,
  formatDigest,
};
