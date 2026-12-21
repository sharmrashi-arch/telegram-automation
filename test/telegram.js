require("dotenv").config();
const { getMe, sendMessage } = require("../src/telegram");

(async () => {
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    console.error("TELEGRAM_BOT_TOKEN missing");
    process.exit(1);
  }
  try {
    const me = await getMe();
    console.log(`Bot: @${me.username} (${me.first_name})`);

    const chatId = process.env.OWNER_CHAT_ID;
    if (!chatId) {
      console.log("\nOWNER_CHAT_ID blank — bot ko DM mein /start karo, phir yahan ID daalo.");
      console.log("Test message nahi bheja (OWNER_CHAT_ID chahiye).");
      process.exit(0);
    }

    const msg = await sendMessage(chatId, "✅ <b>Telegram test</b>\nBot connected successfully!");
    console.log(`Test message sent to ${chatId} (message_id: ${msg.message_id})`);
    console.log("Telegram test PASSED");
  } catch (e) {
    console.error("Telegram test FAILED:", e.message);
    process.exit(1);
  }
})();
