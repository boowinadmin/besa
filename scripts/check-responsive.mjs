// Usage: BASE_URL=http://localhost:3000 node scripts/check-responsive.mjs [path ...]
// Loads each page at 390, 768 and 1440 px and fails if any page scrolls sideways.
// Needs Playwright (npx playwright install chromium) or CHROME_PATH pointing at a Chrome binary.
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const paths = process.argv.slice(2).length ? process.argv.slice(2) : ["/sq", "/en", "/sq/login", "/en/signup", "/sq/creators"];
const widths = [390, 768, 1440];

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let failed = 0;
for (const path of paths) {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const res = await page.goto(base + path, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const ok = (res?.status() ?? 0) < 500 && overflow <= 0;
    if (!ok) failed++;
    console.log(`${ok ? "ok  " : "FAIL"} ${width}px ${path} status=${res?.status()} overflow=${overflow}px`);
    await page.close();
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
