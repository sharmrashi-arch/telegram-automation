require("dotenv").config();
const { buildDigest } = require("../src/digest");
const { formatDigest } = require("../src/telegram");

(async () => {
  try {
    const draft = await buildDigest();
    const text = formatDigest(draft, { forPreview: true });
    console.log("\n=== FULL DIGEST DRAFT ===\n");
    console.log(text.replace(/<[^>]+>/g, ""));
    console.log("\n=== END ===");
    console.log(`Draft ID: ${draft.id}`);
    console.log("Full test PASSED (no Telegram send)");
  } catch (e) {
    console.error("Full test FAILED:", e.message);
    process.exit(1);
  }
})();
