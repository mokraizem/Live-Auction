import { spawn, type ChildProcess } from "node:child_process";
import axe from "axe-core";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright-core";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { bid, openSaleroom } from "./saleroom.ts";

// The whole site as visitors get it: the built pages and the socket server, behind the real Caddyfile.
const SITE = "http://localhost:8080";
const PAGES = ["/", "/lots/camera", "/results"];
const ADMIN_PAGES = ["/items", "/settings", "/admin", "/admin/lots", "/admin/people", "/admin/chat"];
let room: Awaited<ReturnType<typeof openSaleroom>>;
let browser: Browser;
let admin: string; // their cookie
const running: ChildProcess[] = [];
const broken: string[] = []; // errors in any page

beforeAll(async () => {
  room = await openSaleroom("test_browser", { port: 3001 });
  admin = (await room.admin("Ada")).cookie;
  running.push(spawn("node", ["node_modules/next/dist/bin/next", "start"], { stdio: "inherit" }), spawn("caddy", ["run"], { stdio: "ignore" }));
  // Its own sandbox needs rights that a container does not give, and it only visits our pages.
  browser = await chromium.launch({ executablePath: "/usr/bin/chromium-headless-shell", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  await vi.waitFor(async () => expect((await fetch(SITE)).status).toBe(200), { timeout: 30_000, interval: 200 });
}, 60_000);

afterAll(async () => {
  await browser?.close();
  running.forEach((p) => p.kill());
  await room?.close();
});

async function visit(path: string, { cookie, ...options }: BrowserContextOptions & { cookie?: string } = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", ...options });
  if (cookie) await context.addCookies([{ name: cookie.split("=")[0]!, value: cookie.slice(cookie.indexOf("=") + 1), url: SITE }]);
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (error) => broken.push(`${path}: ${error}`));
  page.on("console", (said) => /Content.Security.Policy/i.test(said.text()) && broken.push(`${path}: ${said.text()}`));
  await page.goto(SITE + path);
  return page;
}

/** Presses Tab until the element with this name has the focus. */
async function tabTo(page: Page, name: RegExp) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    if (name.test(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? ""))) return;
  }
  throw new Error(`Tab never reached ${name}`);
}

test("two visitors bid against each other and talk, one of them with only a keyboard", async () => {
  const [ann, ben] = await Promise.all([visit("/lots/lantern"), visit("/lots/lantern")]);
  await ann.getByText("2 people in the room").waitFor();
  await tabTo(ann, /^Go in as a guest/);
  await ann.keyboard.press("Enter");
  await ben.getByRole("button", { name: "Go in as a guest" }).click();

  await tabTo(ann, /^Bid \$/);
  await ann.keyboard.press("Enter");
  await ann.keyboard.type("Ann"); // the dialog opens on the name
  await ann.keyboard.press("Enter");
  await ann.getByText("You are leading").first().waitFor();

  await ben.getByRole("button", { name: /^Bid \$/ }).click();
  await ben.getByLabel("Your name").fill("Ben");
  await ben.getByRole("button", { name: "Pick a free number for me" }).click();
  await ben.getByRole("button", { name: /^Take paddle (?!27 )/ }).click();
  await ben.getByText("You are leading").first().waitFor();
  await ann.getByText("You were outbid").first().waitFor();

  await ben.getByLabel("Your message").fill("Is the lantern original?");
  await ben.keyboard.press("Enter");
  await ann.getByRole("list", { name: "Chat and bids" }).getByText("Is the lantern original?").waitFor();
}, 60_000);

test("a guest who wins is told to sign in, registers, and finds the item among theirs", async () => {
  const page = await visit("/lots/radio");
  await page.getByRole("button", { name: "Go in as a guest" }).click();
  await page.getByRole("button", { name: /^Bid \$/ }).first().click();
  await page.getByLabel("Your name").fill("Cleo");
  await page.getByRole("button", { name: /^Take paddle/ }).click();
  await page.getByText("You are leading").first().waitFor();
  await room.sql`update lots set ends_at = clock_timestamp() where item = 'radio' and open`;
  const won = page.getByRole("dialog");
  await won.getByText("You won for").waitFor();
  await won.getByRole("button", { name: "Register" }).click();
  await page.getByLabel("Email").fill("cleo@example.com");
  await page.getByLabel("Password").fill("correct horse");
  await page.getByRole("button", { name: "Make my account" }).click();
  await page.getByText("It is yours").waitFor();
  await page.goto(`${SITE}/items`);
  await page.getByText("Radio and disc player").first().waitFor();
}, 45_000);

test("an admin puts a lot of their own on sale, and blocks someone, who is told at once", async () => {
  const [page, dan] = await Promise.all([visit("/admin/lots", { cookie: admin }), room.member("Dan").then(({ cookie }) => visit("/", { cookie }))]);
  await page.getByRole("button", { name: "Add a lot" }).click();
  await page.locator("input[type=file]").setInputFiles("public/lots/radio.webp");
  await page.getByRole("dialog").locator("img").waitFor();
  await page.getByLabel("What it is").fill("Second radio");
  await page.getByLabel("Made of").fill("Plastic");
  await page.getByLabel("Condition").fill("Silent");
  await page.getByRole("button", { name: "Put it on sale" }).click();
  await dan.locator("#board").getByText("Second radio").waitFor();
  await page.getByRole("switch", { name: "Second radio is on sale" }).click();
  await dan.locator("#board").getByText("Second radio").waitFor({ state: "detached" });

  await page.getByRole("link", { name: "People" }).click();
  await page.getByRole("button", { name: "Block Dan" }).click();
  await dan.getByText(/blocked/i).first().waitFor();
}, 45_000);

test("an admin blocks and unblocks without a reload, and deletes one message and then the whole chat", async () => {
  const fay = await room.member("Fay");
  await fay.emitWithAck("chat:join", { item: "car" });
  const say = (text: string) => fay.emitWithAck("chat:send", { id: crypto.randomUUID(), item: "car", text, reply: null });
  for (const text of ["First words", "Second words"]) await say(text);
  const [page, visitor] = await Promise.all([visit("/admin/chat", { cookie: admin }), visit("/lots/car")]);
  await visitor.getByText("Second words").first().waitFor();

  await page.getByRole("button", { name: /Green toy car.*2 messages/s }).click();
  await say("Third words"); // comes in by itself
  await page.getByText("Third words").waitFor();
  await page.locator("li", { hasText: "First words" }).getByRole("button", { name: "Delete this message by Fay" }).click();
  await page.getByText("The message by Fay is deleted.").waitFor();
  await visitor.getByText("First words").first().waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Block Fay" }).first().click();
  await page.getByText("Fay is blocked.").waitFor();
  expect(await page.getByRole("button", { name: "Unblock Fay" }).count()).toBe(2); // at every message
  await page.getByRole("link", { name: "People" }).click();
  await page.getByRole("heading", { name: "People" }).waitFor();
  await page.getByRole("button", { name: "Unblock Fay", exact: true }).click();
  await page.getByText("Fay is unblocked").waitFor();
  await page.getByRole("button", { name: "Block Fay", exact: true }).waitFor();

  await page.getByRole("link", { name: "Chat" }).click();
  await page.getByRole("button", { name: "Delete the whole chat of Green toy car" }).click();
  await page.getByRole("button", { name: /Delete all of it/ }).click();
  await page.getByRole("button", { name: "Delete the whole chat of Green toy car" }).waitFor({ state: "detached" });
  await visitor.getByText("Second words").first().waitFor({ state: "detached" });
}, 45_000);

test("an admin is offered no bid and no items, deletes a lot, and lands on the main page after signing out", async () => {
  const boss = await room.admin("boss");
  const page = await visit("/lots/lantern", { cookie: boss.cookie });
  await page.getByText("You run this sale").waitFor();
  expect(await page.getByRole("button", { name: /^Bid \$/ }).count()).toBe(0);
  await page.getByRole("button", { name: /Your menu/ }).click();
  expect(await page.getByRole("link", { name: "Your items" }).count()).toBe(0);
  await page.getByRole("link", { name: "Admin", exact: true }).click();
  await page.getByRole("link", { name: "Lots", exact: true }).click();
  await page.getByRole("button", { name: "Delete Second radio" }).click();
  await page.getByRole("button", { name: "Delete it? Delete Second radio" }).click();
  await page.getByText("Second radio is deleted.").waitFor();
  await page.getByRole("switch", { name: "Second radio is on sale" }).waitFor({ state: "detached" });
  await page.getByRole("button", { name: /Your menu/ }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(`${SITE}/`);
  await page.getByRole("button", { name: "Register" }).waitFor();
}, 45_000);

test("the switch changes light to dark, and the choice is there from the first moment of the next page", async () => {
  const page = await visit("/", { colorScheme: "light" });
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await paper();
  await page.getByRole("button", { name: "Switch between light and dark" }).click();
  await vi.waitFor(async () => expect(await paper()).not.toBe(light), 3000);
  const answer = await page.goto(`${SITE}/results`);
  expect(await answer!.text()).toContain('data-theme="dark"');
  await page.getByRole("button", { name: "Switch between light and dark" }).click();
  await vi.waitFor(async () => expect(await paper()).toBe(light), 3000);
}, 20_000);

test("a script slipped into a page does not run", async () => {
  const page = await visit("/");
  const ran = await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `<img src="/nothing" onerror="window.hacked = true">`);
    const script = document.createElement("script");
    script.textContent = "window.hacked = true";
    script.type = "module";
    document.body.append(script);
    return new Promise((done) => setTimeout(() => done("hacked" in window), 500));
  });
  expect(ran).toBe(false);
  expect(broken.splice(0).length).toBeGreaterThan(0); // the browser said why
}, 20_000);

test("the admin pages show nothing to anyone else", async () => {
  const page = await visit("/admin/people", { cookie: (await room.member("Eve")).cookie });
  await page.getByText("Only admins can see this page.").waitFor();
  expect(await page.getByRole("button", { name: /^Block/ }).count()).toBe(0);
}, 30_000);

test("watched lots can be put in another order with the arrow keys", async () => {
  const page = await visit("/");
  const tray = page.getByRole("complementary", { name: "Watched lots" }).getByRole("link");
  for (const lot of ["Radio and disc player", "Pilot's helmet with mask"]) await page.getByRole("button", { name: `Watch ${lot}` }).last().click();
  await tray.nth(1).focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => tray.first().getAttribute("aria-label")).toContain("Pilot's helmet");
  await expect.poll(() => tray.first().evaluate((link) => link === document.activeElement)).toBe(true);
}, 30_000);

test("a phone shows the page as wide as a computer does, also while a lot closes", async () => {
  const page = await visit("/", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.getByText(/1[34] live/).waitFor(); // the radio of the test above may still be resting
  await page.evaluate(() => {
    const seen = window as unknown as { widest: number };
    seen.widest = 0;
    (function look() {
      seen.widest = Math.max(seen.widest, document.documentElement.scrollWidth);
      requestAnimationFrame(look);
    })();
  });
  const winner = await room.member("Finn"); // a guest would first get 5 minutes to sign in
  const { id, start_cents } = await room.lot("lantern");
  await bid(winner, id, start_cents + 10_000); // one that also beats the bids of the test above
  await room.sql`update lots set ends_at = clock_timestamp() where item = 'lantern' and open`;
  await page.locator("#sold").getByText("Lamp post with a hanging lantern").first().waitFor();
  expect(await page.evaluate(() => (window as unknown as { widest: number }).widest)).toBe(1240);
}, 30_000);

test.each([...PAGES, ...ADMIN_PAGES].flatMap((path) => (["light", "dark"] as const).map((colorScheme) => ({ path, colorScheme }))))("$path has no accessibility faults, $colorScheme", async ({ path, colorScheme }) => {
  const page = await visit(path, ADMIN_PAGES.includes(path) ? { colorScheme, cookie: admin } : { colorScheme });
  await page.locator("h1").waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(axe.source);
  const { violations } = await page.evaluate(() => (window as unknown as { axe: typeof axe }).axe.run());
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]!.html}`)).toEqual([]);
}, 30_000);

test("no page threw an error", () => expect(broken).toEqual([]));
