require("dotenv").config();
const fs = require("fs");
const path = require("path");
const config = require("./config");
const { fetchAllNews } = require("./news");
const { summarize } = require("./summarize");
const { sendMessage, approvalKeyboard, formatDigest } = require("./telegram");

function draftId(dateStr) {
  return dateStr.replace(/-/g, "");
}

async function buildDigest() {
  const news = await fetchAllNews();
  console.log(`Top ${news.length} news items fetched. Summarizing with Groq...`);
  const summary = await summarize(news);

  const dateStr = new Date().toISOString().slice(0, 10);
  const draft = {
    id: draftId(dateStr),
    date: dateStr,
    createdAt: new Date().toISOString(),
    items: summary.items || [],
    topic: summary.topic || { en: "AI Basics", hi: "AI की मूल बातें" },
  };

  // Save draft
  const draftsDir = path.join(__dirname, "..", config.DRAFTS_DIR);
  if (!fs.existsSync(draftsDir)) fs.mkdirSync(draftsDir, { recursive: true });
  const draftPath = path.join(draftsDir, `${draft.id}.json`);
  fs.writeFileSync(draftPath, JSON.stringify(draft, null, 2));
  console.log(`Draft saved: ${draftPath}`);

  return draft;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const send = args.includes("--send");

  if (!dryRun && !send) {
    console.log("Usage: node src/digest.js [--dry-run | --send]");
    process.exit(1);
  }

  try {
    const draft = await buildDigest();
    const text = formatDigest(draft, { forPreview: true });

    if (dryRun) {
      console.log("\n--- DRY RUN (no Telegram) ---\n");
      console.log(text.replace(/<[^>]+>/g, ""));
      console.log("\n--- end ---");
      return;
    }

    // Send preview to owner with approval buttons
    const ownerChat = process.env.OWNER_CHAT_ID;
    if (!ownerChat) throw new Error("OWNER_CHAT_ID missing — bot ko /start karo");

    const msg = await sendMessage(ownerChat, text, approvalKeyboard(draft.id));
    console.log(`Preview sent to owner (message_id: ${msg.message_id})`);
    console.log(`Draft ID: ${draft.id} — tap ✅ to publish`);
  } catch (err) {
    console.error("ERROR:", err.message);
    process.exit(1);
  }
}

// Direct publish mode (called by publish workflow)
async function publish(draftIdArg) {
  const draftsDir = path.join(__dirname, "..", config.DRAFTS_DIR);
  const draftPath = path.join(draftsDir, `${draftIdArg}.json`);
  if (!fs.existsSync(draftPath)) throw new Error(`Draft not found: ${draftPath}`);

  const draft = JSON.parse(fs.readFileSync(draftPath, "utf8"));
  const channel = process.env.TELEGRAM_CHANNEL_ID || config.CHANNEL;
  const text = formatDigest(draft, { forPreview: false });

  const { sendMessage: send } = require("./telegram");
  const result = await send(channel, text);
  console.log(`Published to ${channel} (message_id: ${result.message_id})`);

  // Edit owner preview → Published
  const ownerChat = process.env.OWNER_CHAT_ID;
  if (ownerChat && draft.previewMessageId) {
    const { editMessageText } = require("./telegram");
    await editMessageText(
      ownerChat,
      draft.previewMessageId,
      `✅ <b>Published!</b>\n${draft.date} digest live in channel.`
    );
    console.log("Owner preview updated.");
  }

  return result;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === "--publish") {
    publish(args[1]).catch((e) => {
      console.error("Publish error:", e.message);
      process.exit(1);
    });
  } else {
    main();
  }
}

module.exports = { buildDigest, publish };
