require("dotenv").config();
const { fetchAllNews } = require("../src/news");
const { summarize } = require("../src/summarize");

(async () => {
  if (!process.env.GROQ_API_KEY) {
    console.error("GROQ_API_KEY missing in .env — skip test");
    process.exit(1);
  }
  try {
    const news = await fetchAllNews();
    console.log(`Summarizing ${news.length} items...`);
    const result = await summarize(news);
    console.log("\n=== SUMMARY ===");
    console.log(JSON.stringify(result, null, 2));
    console.log("\nSummarize test PASSED");
  } catch (e) {
    console.error("Summarize test FAILED:", e.message);
    process.exit(1);
  }
})();
