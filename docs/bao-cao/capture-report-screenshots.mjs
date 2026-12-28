import { mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../..");
const PLAYWRIGHT_CANDIDATES = [
  process.env.PLAYWRIGHT_CORE_PATH,
  resolve(REPO_ROOT, "node_modules/.bun/node_modules/playwright-core/index.mjs"),
  resolve(REPO_ROOT, "node_modules/playwright-core/index.mjs"),
  "playwright-core",
].filter(Boolean);
let chromium;
for (const candidate of PLAYWRIGHT_CANDIDATES) {
  try {
    const specifier = candidate.startsWith("/") ? pathToFileURL(candidate).href : candidate;
    ({ chromium } = await import(specifier));
    break;
  } catch {}
}
if (!chromium) throw new Error("playwright-core not found; set PLAYWRIGHT_CORE_PATH");

const BASE = process.env.REPORT_BASE_URL ?? "https://localhost:5173";
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "hinh");
const PASSWORD = process.env.REPORT_DEMO_PASSWORD ?? "rendezdev123";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-gpu"] });

async function newContext() {
  return browser.newContext({
    viewport: { width: 1280, height: 800 },
    locale: "vi-VN",
    ignoreHTTPSErrors: true,
    colorScheme: "light",
  });
}

async function login(page, email) {
  await page.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);
  await page.fill("#login-email", email);
  await page.fill("#login-password", PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForTimeout(2200);
}

async function shot(page, name, url, options = {}) {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(1600);
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  if (options.scrollTo) {
    await page.getByText(options.scrollTo, { exact: false }).first().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(500);
  }
  if (options.scrollToTab) {
    await page
      .getByRole("tab", { name: options.scrollToTab })
      .first()
      .evaluate((element) => element.scrollIntoView({ block: "start" }))
      .catch(() => {});
    await page.waitForTimeout(500);
  }
  if (options.action) await options.action(page).catch(() => {});
  await page.waitForTimeout(400);
  await page.screenshot({ path: resolve(OUT, name), fullPage: false });
  console.log("captured", name);
}

const guest = await newContext();
const gp = await guest.newPage();
await shot(gp, "fig-4-01-login.png", "/login");
await shot(gp, "fig-4-02-register.png", "/register");
await shot(gp, "fig-4-03-forgot-password.png", "/forgot-password");
await shot(gp, "fig-4-04-verify-email.png", "/verify-email");
await shot(gp, "fig-4-36-terms.png", "/terms");
await shot(gp, "fig-4-37-privacy.png", "/privacy");
await guest.close();

const member = await newContext();
const mp = await member.newPage();
await login(mp, "minhanh@rendez.local");
await shot(mp, "fig-4-05-discover.png", "/discover");
await shot(mp, "fig-4-06-search.png", "/search?q=ca%20phe%20san%20vuon");
await shot(mp, "fig-4-07-map.png", "/map");
let detailPath = "/discover";
const reviewedPlacesResponse = await mp.request.get(BASE + "/api/v1/places?limit=50");
const reviewedPlacesBody = await reviewedPlacesResponse.json().catch(() => null);
const reviewedPlace = reviewedPlacesBody?.items?.find((place) => (place.reviewCount ?? 0) >= 3);
if (reviewedPlace?.id) {
  detailPath = "/discover/" + reviewedPlace.id;
} else {
  await mp.goto(BASE + "/discover", { waitUntil: "domcontentloaded" });
  await mp.waitForTimeout(1500);
  const placeLinks = await mp.locator('a[href^="/discover/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")).filter(Boolean));
  if (placeLinks[0]) detailPath = placeLinks[0];
}
await shot(mp, "fig-4-08-place-detail.png", detailPath);
await shot(mp, "fig-4-09-place-reviews.png", detailPath, { scrollToTab: /Đánh giá/ });
await mp.goto(BASE + detailPath, { waitUntil: "domcontentloaded" });
await mp.waitForTimeout(1200);
const saveButton = mp.getByRole("button", { name: /Lưu/i }).first();
if (await saveButton.count()) {
  await saveButton.click().catch(() => {});
  await mp.waitForTimeout(700);
  await mp.screenshot({ path: resolve(OUT, "fig-4-10-save-collection-dialog.png") });
  console.log("captured fig-4-10-save-collection-dialog.png");
}
await shot(mp, "fig-4-11-saved.png", "/saved");
await shot(mp, "fig-4-12-suggest-place-dialog.png", "/discover", {
  action: async (page) => {
    const button = page.getByRole("button", { name: /Đề xuất địa điểm/i }).first();
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await button.click();
    await page.waitForTimeout(900);
  },
});
await shot(mp, "fig-4-13-collection-detail.png", "/collections/b224d7f2-34d1-41f4-82b2-e4133b45eeb1");
await shot(mp, "fig-4-17-social.png", "/social");
await shot(mp, "fig-4-18-compose-post.png", "/social", {
  action: async (page) => {
    const trigger = page.getByRole("button", { name: /Bạn vừa ghé quán nào ngon/ }).first();
    if (await trigger.count()) {
      await trigger.click();
      await page.waitForTimeout(700);
    }
    const textarea = page.getByPlaceholder("Viết bài...").first();
    if (await textarea.count()) {
      await textarea.fill("Cuối tuần ghé quán cà phê sân vườn ở Hải Châu, không gian thoáng và đồ uống ngon");
      await page.waitForTimeout(1500);
    }
  },
});
await shot(mp, "fig-4-22-notifications.png", "/notification");
await shot(mp, "fig-4-23-rooms-lobby.png", "/rooms");
await shot(mp, "fig-4-24-room-candidates.png", "/rooms/D9W2CX");
await shot(mp, "fig-4-25-room-preferences.png", "/rooms/D9W2CX", { scrollTo: "Tiêu chí từng thành viên" });
await shot(mp, "fig-4-14-profile.png", "/profile");
await shot(mp, "fig-4-15-public-profile.png", "/u/quanghuy_food");
const latestPostResponse = await mp.request.get(BASE + "/api/v1/posts?limit=1");
const latestPostBody = await latestPostResponse.json();
const latestPostId = latestPostBody?.items?.[0]?.id;
if (latestPostId) await shot(mp, "fig-4-19-post-detail.png", "/post/" + latestPostId);
await shot(mp, "fig-4-38-not-found.png", "/trang-khong-ton-tai");
await shot(mp, "fig-4-34-taste-settings.png", "/settings", { scrollTo: "Gu của bạn" });
await shot(mp, "fig-4-16-settings.png", "/settings");
await member.close();

const admin = await newContext();
const ap = await admin.newPage();
await login(ap, "admin@rendez.local");
await shot(ap, "fig-4-26-admin-overview.png", "/admin");
await shot(ap, "fig-4-27-admin-places.png", "/admin?tab=places");
await shot(ap, "fig-4-28-admin-submissions.png", "/admin?tab=submissions");
await shot(ap, "fig-4-29-admin-reports.png", "/admin?tab=reports");
await shot(ap, "fig-4-30-admin-users.png", "/admin?tab=users");
await admin.close();

await browser.close();