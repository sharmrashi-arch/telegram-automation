require("dotenv").config();
const { fetchAllNews } = require("../src/news");

(async () => {
  try {
    const items = await fetchAllNews();
    console.log(`\n=== ${items.length} items ===\n`);
    items.forEach((n, i) => {
      console.log(`${i + 1}. [${n.source}] ${n.title}`);
      console.log(`   ${n.link}\n`);
    });
    console.log("RSS test PASSED");
  } catch (e) {
    console.error("RSS test FAILED:", e.message);
    process.exit(1);
  }
})();
