# Going Twice: plan

("Live Auction" is the name of the folder and the repo.)

Last updated: 2026-12-31. Status: **everything is built and online. The security round (step 12) waits for its push.**

A real-time auction site where many people bid on the same object at once. Everyone sees the same price and the same clock, and the server decides who won. It is a portfolio piece, so it uses play money, a guest can bid within seconds, and the hard parts are visible to a visitor, not hidden in the code.

Contents: [1 Rules](#1-project-rules) · [2 Scope](#2-scope) · [3 Tech stack](#3-tech-stack) · [4 Design system](#4-design-system) · [5 Not AI slop](#5-not-ai-slop) · [6 Animation](#6-animation-who-owns-what) · [7 Front end, section by section](#7-front-end-section-by-section) · [8 Real-time rules](#8-real-time-rules) · [9 Docker](#9-docker) · [10 Build steps](#10-build-steps) · [11 Open points](#11-open-points) · [12 Sources](#12-sources)

---

## 1. Project rules

1. **Git:** Claude never runs a git command. Every step ends with the commands for Mohammed to run.
2. **Plan first:** this file is the source of truth. A decision that changes gets changed here first.
3. **Design:** cards, spacing and borders follow Apple's current design system (section 4).
4. **Animation:** Anime.js, Motion, GSAP, Lenis and Three.js are all used, each where it fits best (section 6).
5. **Interaction:** every section responds to the mouse: click, hover, double click, drag and drop (section 7).
6. **Docker only:** nothing is installed or run on the PC except Docker (section 9).
7. **Ponytail:** the smallest complete solution. No dependency, option or abstraction without a present need.
8. **Secure sockets:** every WebSocket connection and every channel is authenticated (section 8).
9. **No AI slop:** every screen must pass the checklist in section 5.

Folder: `E:\Calude Work\Live Auction`. Repo: https://github.com/mokraizem/Live-Auction.git

---

## 2. Scope

**In the first version**

- Join as a guest: pick a name, get a paddle number, bid. No email or password.
- Accounts: register, sign in, a page with what you won, settings, a photo. Asked for by Mohammed on 2026-12-28.
- Two roles. Customers bid, chat and see their own items. Admins run the site: lots, people, chat. They do not bid, so they have no items.
- Live lots with a shared price, countdown, bid history and viewer count.
- Demo bidders, always labelled "demo", so a lone visitor still sees a live room.
- A watch tray: drag lots in, get told when you are outbid or time is short.
- Results: what sold, for how much, and how the bidding went.
- A room on every lot: who is online now, and a live chat with answers and reactions. Added at Mohammed's request.
- "Two bids, one instant": an interactive section showing how simultaneous bids are settled.
- "Cut my connection": a button that drops the socket so visitors can watch the page recover.

**Left out until you ask for it**

Real payments, customers selling their own items, automatic max bids, several languages, checking an email address when someone registers, changing the email of an account.

**What is sold:** old objects: a camera, a radio, lamps, a toy car, a pilot's helmet, a chess set, furniture, a teacup, a corset. Fourteen lots, each rendered from a free 3D model, so every one can be turned around. Credited on each lot page and in `public/lots/CREDITS.md`.

---

## 3. Tech stack

Versions are the current releases checked on 2026-12-27. They get pinned exactly.

| Part | Choice | Why |
|---|---|---|
| Front end | Next.js 16.5.3, React 19.3.1 | Lot pages arrive as finished HTML, so they load fast and share well. |
| Language | TypeScript 7.1.2 | The fast compiler. `next build` uses it by default now, so the reason to wait is gone. |
| Styling | CSS Modules and CSS variables | Nested corner radii are one `calc()`. No framework defaults to fight, no dependency. |
| Icons | Phosphor 2.1.10 (MIT) | One family with outline and solid versions, and a real icon for each kind of object. Apple's SF Symbols may not be used on websites. |
| Real-time | Socket.IO 4.8.4 in its own Node process | Rooms, acknowledgements and reconnection built in. |
| Database | PostgreSQL 18 | Row locks are what make bidding correct. |
| Database access | `postgres` 4.4.0 with plain SQL files | The locking query is the heart of the project, so it should be readable, not hidden in an ORM. |
| Input checks | Zod 4.6.7 | Every socket message is validated on the server. |
| Mail | nodemailer 11.4.1 | Sends the password links through a Gmail account, so no mail service is needed. On the PC, Mailpit catches them. The mail has the site's look, light and dark; its two pictures are in `public/mail`. |
| Tests | Vitest 5.1.2, playwright-core 1.66.1, axe-core 4.14.1 | Vitest runs everything against real Postgres. Playwright drives a real browser through the built site: two visitors bidding against each other, phone width, accessibility. |
| Entry point | Caddy | Puts the site and the socket on one address, so login cookies work without cross-origin setup. |
| Runtime | Node 26 LTS, in Docker | |

**Why the socket server is separate from Next.js.** Socket.IO's Next.js guide needs a custom server, which turns off some Next.js optimizations and does not work with its standalone build output. Two processes avoid both, and restarting the site never drops a live auction.

**Considered and not used**

- **Redis:** Vercel may run more than one socket server, and they have to talk. PostgreSQL can carry that (LISTEN and NOTIFY), so there is no second store to run.
- **Vercel Blob for pictures:** they are at most 2 MB and few, so they live in the database. That works the same on the PC.
- **A login service:** sessions were already here, and Node has Argon2id built in.
- **React Three Fiber:** there is one 3D viewer component. Plain Three.js does it with one less dependency.
- **Tailwind, component kits:** their defaults are a large part of why sites look alike.

**Folder layout:** one package, two entry points.

```
app/            Next.js pages and sections
app/lots/[item]/ the lot page
app/Home.tsx    the home page, with its footer and navigation beside it
app/admin/      overview, lots, people, chat
app/items, settings, password   the pages of an account
components/     shared UI; Saleroom.tsx holds the one socket, useLot.ts the live state
realtime/       Socket.IO server, auction closer, demo bidders, accounts, mail; cluster.ts joins several servers
lib/            message shapes used by both sides, first page data
db/             numbered .sql migrations and seed lots
public/         lots/ (pictures, credits) and models/ (3D)
tests/          Vitest, with Playwright in browser.test.ts
docs/           the recording in the README
Dockerfile.realtime  vercel.json   for Vercel
proxy.ts    what a page may load and run
Dockerfile  compose.yaml  Caddyfile  dev.bat  plan.md
```

---

## 4. Design system

### What Apple's current system says

Liquid Glass arrived in June 2025 and was refined in iOS 27 and macOS 27 (June 2026). Apple's Layout page was last updated on 9 September 2026.

- **Glass is for controls and navigation only.** Apple says plainly not to use it in the content layer, and to use it sparingly.
- **Corners are concentric.** An inner radius equals the outer radius minus the padding between them.
- **Three shapes:** fixed radius, capsule (radius is half the height), and concentric.
- **Group with space first**, then container shapes or separator lines.
- **Scroll edges blur instead of drawing a line** where floating controls pass over content.
- **iOS 27 changes:** stronger diffusion behind glass, a darker edge around it, brighter highlights, and support for reduced transparency and increased contrast.
- **Controls:** 44 × 44 hit area. About 12 of space around controls with a visible shape, about 24 around those without.
- **One or two prominent buttons per view.** Every custom button needs a pressed state.
- **Motion** must have a purpose, be brief, be cancellable, and never be the only way something is communicated.

### Our tokens

Apple publishes no spacing scale or card radius for websites. The scale below is ours, built around Apple's 12, 24 and 44.

| Token | Value |
|---|---|
| Spacing | 4, 8, 12, 16, 24, 32, 48, 64, 96 px |
| Page margin | 48, less in a narrow window |
| Card | radius 28, padding 12, so the photo inside has radius 16 |
| Panel and tray | radius 36, padding 12, so a card-like item inside has radius 24 |
| Buttons, tags, header | capsule |
| Minimum hit area | 44 × 44 |
| Separator | 1 px, low-contrast, inset to line up with the text |

```css
.card  { --r: 28px; --pad: 12px; border-radius: var(--r); padding: var(--pad); }
.card > .photo { border-radius: calc(var(--r) - var(--pad)); }
```

**Borders.** Cards have none. They separate from the page by background tone. Lists use inset separators. Only glass has an edge: a thin dark outer line and a light inner highlight, as in iOS 27.

**Glass appears in three places only:** the header, the watch tray, and the bid bar in narrow windows. It uses `backdrop-filter`. We do not imitate the light-bending effect, because it is costly and hurts legibility. With reduced transparency or increased contrast turned on, glass becomes a solid surface.

**Type sizes** follow Apple's default iOS styles: 34/41, 28/34, 22/28, 20/25, 17/22, 15/20, 13/18, never below 11. The current price is the one exception and is much larger.

**Typeface.** San Francisco may not be served as a web font under its licence as quoted on Apple's forum; an Apple engineer there points to `system-ui` instead. Text therefore uses `system-ui`. Headings, prices, clocks and paddle numbers use one self-hosted open-licence typeface, Bricolage Grotesque, with equal-width digits so numbers do not jump. It replaced Archivo at its widest, which Mohammed found too wide. Chosen on real headings and prices over Archivo at normal width, Schibsted Grotesk, Hanken Grotesk, Instrument Sans, Familjen Grotesk and Host Grotesk: normal width, and its notched, slightly uneven letters suit old objects and printed sale catalogs.

**Color.** The page and cards are neutral. Every object stands on a sheet of colored paper, as in a photographer's studio, and each kind of object has its own color: cameras sky blue, radios pink, lamps teal, toys coral, flying gear lime, furniture lavender. The papers are the same in light and dark, with black text (8:1 or better). Light and dark both supported.

**Light and dark.** The site starts as the computer is set. The round button in the header switches it, and a cookie keeps the choice, so the server sends the right look from the first moment.

**Icons** name the kind of object, the state of a bid and each action. They always come with text, except the watch eye, the close cross and the light and dark switch, which have a spoken label.

| Role | Color | Always paired with |
|---|---|---|
| Your paddle and the bid button | yellow, black text | the word "Bid" or your paddle number |
| You are leading | green | check icon and "Leading" |
| You were outbid | red | arrow icon and "Outbid" |
| Closing soon | orange | the clock itself |

Yellow means "you" and nothing else. Text contrast is at least 4.5:1.

---

## 5. Not AI slop

Merriam-Webster made "slop" its 2025 word of the year: "digital content of low quality that is produced usually in quantity by means of artificial intelligence." In web design it means pages that look assembled from defaults: nothing in them was decided for this product.

**Check every screen against this before calling it done** (last pass: 2026-12-28, all pages, light and dark)

- [x] No purple or indigo gradients, glowing blobs, or gradient text.
- [x] No centered headline with a small label above it and two buttons below.
- [x] No row of three identical icon cards. Not everything is in a card.
- [x] No single word in the headline set in italics, serif or another color.
- [x] No cream background with a big serif title, and no black background with one neon accent.
- [x] No emoji as icons, no colored stripe down the side of a card.
- [x] No fake reviews, invented statistics or made-up customer logos. Demo bidders say "demo".
- [x] No stock phrases such as "seamless", "elevate" or "unlock". Copy names real things: lot, bid, paddle, sold.
- [x] Pictures come from credited 3D models of real kinds of object, not from an image generator.
- [x] Sections differ in layout because their content differs.
- [x] Every animation answers "what does this tell the visitor?" If nothing, it goes.
- [x] Swap the logo and the text: if it could be another company's site, redo it.

**What makes it ours:** the paddle. You get a number when you join, and you bid by raising it.

---

## 6. Animation: who owns what

The five libraries overlap, and two of them moving the same element will fight. So: **one element has one owner.**

| Library | Owns | Does not do |
|---|---|---|
| **Lenis** 1.3.32 | Smooth wheel scrolling on the home page | The lot page. Bidding needs plain, instant scrolling. |
| **GSAP** 3.15.1 | Scroll-driven scenes: the hero shrinking into the header, and "Two bids" standing still while the scroll runs its clock (ScrollTrigger) | Buttons, lists, drawers |
| **Motion** 15.1.0 | React interface state: rows changing order, items entering and leaving, the tray, drag to tray, the paddle | Scroll scenes |
| **Anime.js** 5.1.0 | Small precise details: rolling digits, drawing the price line, the "Sold" stamp, the connection pulse | Layout or anything React adds and removes |
| **Three.js** 0.188.0 | The object you can turn around: one in the hero, one on each lot page | Backgrounds, particles, decoration, cards |

In cards the objects turn too, but with a sheet of 24 pictures (90 to 270 KB, loaded when the mouse first arrives). Fourteen live 3D models on one page would be far heavier.

**What the research changed**

- **Anime.js 5.0 came out on 1 December 2026** with breaking changes. Most tutorials are for version 4, so we follow the official docs.
- **GSAP is free, including every plugin.** Its licence is its own, not MIT. It bars building tools that compete with Webflow's animation builder, which does not affect us.
- **Motion's paid tier (Motion+) is not needed.**
- **Lenis respects reduced motion by default**, but does not support CSS scroll snapping, and anchor links must be switched on.
- **Three.js:** we use `WebGLRenderer`. Its manual still calls the newer WebGPU renderer experimental and recommends WebGL for WebGL 2 apps.

### Cost, measured

Real minified and gzipped sizes, from a test bundle of only the parts we need:

| Library | Size |
|---|---|
| Lenis | 7 KB |
| Anime.js (animate, SVG, text, stagger) | 18 KB |
| GSAP with ScrollTrigger (Draggable was counted too, but is not used) | 58 KB |
| Motion for React | 61 KB |
| Three.js with model loader | 158 KB |
| Socket.IO client | 13 KB |

All together that is about 315 KB, too much to load at once. So:

1. **First load:** Motion and the socket client.
2. **When the browser is idle:** Lenis and GSAP. The page scrolls normally until then.
3. **When a section comes near:** Anime.js.
4. **After the hero photo is showing:** Three.js. The photo stays until the model is ready. Phones on data saver keep the photo.

### Performance rules

- Animate only `transform` and `opacity`, except SVG line drawing.
- GSAP's ticker also drives Lenis, so scrolling has one loop. Lenis's own `autoRaf` stays off.
- Three.js draws a frame only when something changed, and stops when off screen. Pixel ratio is capped at 2. One 3D canvas per page.
- 3D models are at most 1.6 MB each. The helmet is the largest at 1.54 MB, the rest are 0.2 to 1.5 MB.
- Every effect cleans up when its component leaves.
- Bids never wait for an animation. The number changes first, then it animates.
- "Two bids" stands still with CSS `position: sticky`, not GSAP's pinning, so React and GSAP never move the same elements around, and the page has its full height from the start. Only on computers with a window 760 to 1300 px high. Elsewhere the first case plays once.
- **Reduced motion:** no pinning, no smooth scroll, no spin. Changes become short fades. Everything still works.
- **Targets on a mid-range phone:** main content within 2.5 s, response to input under 200 ms, layout shift under 0.1.
- **Measured** on 2026-12-28, production build, Chrome slowed down to a mid-range phone on slow 4G: main picture after 1.0 s on the home page and 1.4 s on a lot page (before the last fixes), text after 0.6 s on the results page. Layout shift under 0.01. Taps answer in 90 to 210 ms, the kind filter being the slowest. Not measured on a real phone.

---

## 7. Front end, section by section

Everything done by dragging or double-clicking also has a button or a key: arrow keys turn the object, set the two bids, turn the number wheel and reorder the tray. Touch is covered too. Where one click opens a page, double click is not used, because the two would conflict.

### Home `/`

| # | Section | What it shows | Mouse | Library |
|---|---|---|---|---|
| 1 | **Header** (glass capsule) | Logo, Sign in and Register, or your paddle or photo with a menu | Hover slides a highlight between items. Click opens. | Motion |
| 2 | **On the block** (hero) | The lot closing soonest: object, price, clock. No slogan. | Drag turns the object and lets it coast. Hover a part to name it, click it to go there. Double click zooms in, again to reset. A row of numbered paddles is the room: whoever leads has theirs up. Hover one for the name. | Three.js, GSAP for the hand-off on scroll |
| 3 | **In the room now** | How many are live, and live lots as cards of different sizes on their colored papers. Each says how many people are in its room, and that button opens its chat. | Move across an object to turn it. Filter by kind. Drag a card into the tray, or double click its picture. Bid from the card. | Motion |
| 4 | **Closing board** | All lots as a dense list, soonest first, like a departures board | Click a column to sort. Hover shows the photo at the cursor. The eye puts a row in the tray. Rows move as clocks extend. | Motion for rows, Anime.js for digits |
| 5 | **Two bids, one instant** | How the server picks a winner when bids collide | Drag two bids along a time line, then release to see which is accepted and why. Four cases to pick from. Double click resets. Scroll walks through them, until you try something yourself. | GSAP |
| 6 | **Just sold** | Recent results with their price climb | Move along the line to replay the bids. Click for the full history. Double click plays it back. | Anime.js |
| 7 | **Footer** | Connection state, photo and model credits, source link | Hover shows the delay to the server. Click to ping. "Cut my connection" shows recovery. | Anime.js |

Lenis covers the scrolling of the whole page.

### Lot page `/lots/[item]`

An address names the object, not one sale of it, so a link keeps working when the object goes back on sale.

| # | Section | Mouse | Library |
|---|---|---|---|
| 1 | **Object viewer** | Drag to turn, all fourteen in 3D. Double click zooms. Marks on the object name its details and flaws. | Three.js |
| 2 | **Price and clock** | Digits roll to the new price, and the ring runs out with the time. | Anime.js |
| 3 | **Paddle** | Drag the paddle up past the line to bid, or click "Bid $120". Drag back to cancel. Double click the amount to type your own. | Motion |
| 4 | **Bid history** | New bids push in at the top. Hover a bidder to highlight all their bids. The same bid lights up on the price line. | Motion |
| 5 | **How the price climbed** | Move along the line to see each bid. Double click or "Replay" draws it again. Also as a table. | Anime.js |
| 6 | **Room chat and who is here** (right under the stage) | Click a person to follow their bids and messages. Point at a message to react or answer, double click it for a heart. What someone writes also hangs over their paddle on the stage. | Motion |
| 7 | **In the room** | Paddles of those watching. Hover for the name. Click to follow their bids. | Motion |
| 8 | **Closing next** | The next four lots, live. Hover lifts the object, click goes in. | CSS |

In a narrow window, price and bid button stay in a glass bar at the bottom.

### Account pages

| Page | What it shows | Mouse |
|---|---|---|
| **Your items** `/items` | Everything you won, on its paper, with price and date | Move across an object to turn it |
| **Settings** `/settings` | Photo, name, email, password link, sign out | Click the photo or drop a picture on it |
| **Admin** `/admin` | Numbers, sales per hour, lots on sale now | Point at an hour. Stop asks once more before it stops |
| **Admin, lots** | Every object, on or off sale | Switch, double click a row to change it, drop a picture into the form, delete (asks once more) |
| **Admin, people** | Everyone, with their items and bids | Search, open a person, block and unblock (says what happened, no reload) |
| **Admin, chat** | Every room with its last message. One room opens with all its messages, live | Delete a whole chat, delete one message, block its writer |

The admin pages look like a workplace: a fixed list on the left and dense rows, not big pictures. Same colors, corners and type.

### Watch tray (glass, at the bottom of every page)

Drop a lot in it, drag to reorder, the cross removes, click goes to the lot. Motion.

### Results `/results`

Filter by clicking a category. Hover a row for its price line. Click to open. Double click replays the bidding. Motion and Anime.js.

### Phones

Decided by Mohammed on 2026-12-28: a phone shows exactly the PC page, sized to fit, not a layout of its own. `app/layout.tsx` asks phones to lay the page out 1240 px wide. Pinch zooms in, and turning the phone sideways makes it about twice as big. A phone layout with stacked or compact sections was tried and turned down.

### Notices

They rise from the watch tray on every page: outbid, one minute left, sold, won. Click goes to the lot, throwing one sideways dismisses it, and the mouse resting on it keeps it. None is shown for the lot you are looking at. Motion.

### Join

Opens the first time you bid, not on arrival. Type a name, and click or drag the number wheel to choose a free paddle number. Motion.

### The notice for guests, and winning

Opening a lot without an account blurs the page and says: sign in first, or go in as a guest and have 5 minutes to sign in if you win. Three paddles play it out. It comes once per lot and visit. A guest who wins gets the clock, and who is next at what price. The clock follows them to every page.

### States every screen needs

Loading, empty, reconnecting (last known price, marked as old, bidding disabled), lot closed while you watch, you won, you were outbid, bid rejected with the reason in plain words.

---

## 8. Real-time rules

**The server decides everything.** The browser shows and asks.

**Placing a bid,** in one database transaction:

1. Lock the lot's row (`SELECT … FOR UPDATE`). A second bid on the same lot waits here. Other lots are unaffected.
2. If this bid's id was already recorded, return the earlier answer. A retry never bids twice.
3. Reject if the lot is closed by the database clock, the amount is under the minimum, or the bidder already leads.
4. Save the bid, update the price, raise the lot's version number.
5. If little time remains, extend the close.
6. Commit, and only then tell the room.

**Closing.** Once a second, the server closes lots that are past their time (`FOR UPDATE SKIP LOCKED`). The end time lives in the database, not in a timer in memory, so a restart loses nothing.

**Winning without an account.** An account that wins has it at once. A guest gets 5 minutes to sign in or register. After that the lot goes to the next highest bidder at that bidder's own highest bid: a guest again gets 5 minutes, an account or a demo bidder has it for good. Anyone blocked is passed over. If nobody is left, nobody gets it and it is sold again. The next sale of an object waits until this is settled.

**Late bids.** A bid in the last 15 seconds moves the close to 15 seconds after that bid. Demo lots last 5 to 10 minutes, then return, so there is always something live.

**Clocks.** The server sends its own time along with the end time. The browser works out the difference and counts down from that, so a wrong PC clock does not matter.

**Reconnecting.** On connect, the server sends the full current state of the lot. Updates carry the version number, and older ones are ignored.

**Messages**

| From browser (each one gets an answer) | From server |
|---|---|
| `guest:join` (name, paddle) | `lot:opened` (full state), `lot:closed` (with the winner) |
| `lot:join` (answered with the full state), `lot:leave` | `bid:accepted` (the bid, new close, next amount, version) |
| `bid:place` (bid id, lot, amount), answered with accepted or a reason | `room:people` (how many, and the names and paddles of the first 12) |
| `board:join` (answered with all lots) | `board:lot` (one lot's new price or state) |
| `paddle:taken` (answered with the numbers in use) | `board:people` (how many are in a lot's room), `board:sold` (a finished sale with its bids) |
| `chat:join` (answered with the last 60 messages), `chat:leave` | `chat:message` |
| `chat:send` (message id, item, text, what it answers), `chat:react` | `chat:reactions` (the paddles behind each reaction) |
| `clock:read` | `you:outbid`, only to the person outbid |
| `me:rename`, `me:items` | `you:claims`, only to a guest who won and still has to sign in |
| `admin:…` (overview, items, save, sale, delete, people, person, block, chats, chat, remove, clear), refused to anyone else | `board:all` (a lot was added or taken off), `chat:removed`, `chat:cleared` |

Signing in, passwords and pictures go over plain HTTPS (`/account/…`), because a socket cannot set the cookie.

**More than one server.** Vercel may run several, and stops them when nobody is here. Rooms span all of them through the database. Once a second one of them, whoever is first, closes and opens lots for all. A server that wakes up first settles what ended while it slept. A connection lasts at most 5 minutes there, then the page reconnects by itself. A tab hidden for 10 minutes lets go of its connection.

**Chat.** One per item, so it goes on when the item is sold again. Kept for a day. Up to 280 letters, shown as plain text.

**Tables** (`db/`)

- `guests`: one per person, with or without an account. Name, paddle number, and for accounts email, password hash and role.
- `sessions`: one per browser. Hash of the secret, expiry.
- `password_links`: hash of the mailed secret, for 30 minutes.
- `pictures`: profile photos and pictures of added lots.
- `tries`: how often someone tried to sign in, register and so on.
- `relay`, `beat`: how several servers work as one.
- `items`: the objects, with start price, step and how long a sale runs.
- `lots`: one row per sale of an item. Price, leader, close, version.
- `bids`: id (made by the browser, unique), lot, guest, name and paddle as the room saw them, amount, time.
- `messages` and `reactions`: the chat. The name and paddle come from the session, never from the message.

An item goes back on sale 20 seconds after it closes. A sale without bids is run again in the same row, so quiet days do not fill the database.

Money is stored in whole cents.

### Socket security

There is no such thing as an unauthenticated socket here. No system can be proven 100% secure, so each rule below gets its own test, including attempts to break it.

1. **Session first.** The site gives every visitor a session before the page opens a socket: a long random secret in a cookie that page scripts cannot read, that is never sent from other sites, and that is sent only over HTTPS in production. The database keeps only a hash of it.
2. **Checked at connection.** No valid session, no socket. Identity comes only from that session. A name or guest id sent in a message is ignored.
3. **Checked per channel.** Joining a lot's channel or its chat is a request the server approves or refuses. The browser cannot name channels itself. Personal notices, such as "you were outbid", go to a channel only that guest's sockets are in.
4. **Checked per action.** Watching needs a session. Bidding, writing and reacting also need a name and paddle number, and writing only works inside that chat. Session expiry is checked again on every bid.
5. **Encrypted.** `wss://` only in production. Plain `ws://` is used only on this PC.
6. **Own pages only.** Connections from any other site, or with no origin, are refused.
7. **Strict messages.** Unknown messages and wrong shapes are refused with Zod. A message can be at most 4 KB.
8. **Limits.** 5 chat messages at once, then one every 2 seconds. 5 bids and 20 messages per second per guest, 5 sockets per guest, and per address 60 new sockets and 12 new sessions a minute. A flood or a message our pages never send ends the connection.
9. **Ending a session** disconnects all its sockets at once.

10. **Passwords** are kept as Argon2id hashes. Signing in: 10 tries per address and account in 15 minutes, and 50 per account from all addresses together. All account calls: 30 per address in 15 minutes. New accounts: 10 per address a day, paddles 30. Password mails: 3 per account in 15 minutes. These are counted in the database, so they hold across all servers and after a restart. A wrong email and a wrong password get the same answer.
11. **Changing a password** needs the link sent by mail. It works once, for 30 minutes, and signs every browser out. Its secret stands behind the `#`, so it is in no log.
12. **Admins** are made only by someone with access to the database, never through the site. Every admin action checks the role again. Admins cannot be blocked, cannot bid, and are skipped when a lot passes to the next bidder. A deleted lot keeps its row, so what people won stays theirs.
13. **Pictures** are checked by their content, limited in size, and served so that a browser can only show them.
14. **Pages** run only scripts that carry a random number made for that visit, load nothing from other sites, and cannot be put in a frame (`proxy.ts`).
15. **The database** answers only our own server. Neon can also serve tables over the web, so every table has row security on, which hides all rows from any other role. Our server checks the database's certificate, so nobody can pose as it.
16. **Backup.** Every day at 03:00 UTC Vercel saves the whole database in a private store, and the newest 14 are kept. A test restores one. Sessions and open password links are left out, so after a restore everybody signs in again.

`tests/security.test.ts`, `chat`, `accounts`, `admin` and `servers` try to break them. Rule 5 was checked on 2026-12-28 with the production build over HTTPS here, and with a small trial on Vercel.

**Known limits.** Limits on messages, bids, new sessions and uploads are counted by each server for itself. A blocked guest can come back as a new guest by clearing their cookies; a blocked account cannot. An email address is not checked when someone registers, so a typo means no password link.

**Demo bidders** (`realtime/demo.ts`) are five guests whose names end in "(demo)", which visitors cannot type. Three sit at each object. They use the same bid function as people, and each stops at a private limit, 15 to 60 percent over the start price. They answer a person within seconds, bid less when three or more real people are in the room, never write in the chat, and are not counted as people. Sales older than a week are deleted, since demo bidders keep making new ones.

---

## 9. Docker

Only Docker Desktop is needed on the PC. No Node, no npm, no Postgres.

| Service | Job |
|---|---|
| `caddy` | http://localhost:8080. Sends `/socket.io` to `realtime`, the rest to `web`. |
| `web` | Next.js |
| `realtime` | Socket.IO, auction closing, demo bidders |
| `mail` | Mailpit, http://localhost:8025. Catches every mail, so none leaves the PC. |
| `db` | `postgres:18-alpine` with a named volume. Not reachable from outside Docker. |
| `test` | Vitest, on databases of its own. Runs only when asked. It builds the site and runs all of it inside this one container, behind the same Caddyfile, for the browser test. It has its own image, with Caddy and a small Chromium, about 860 MB, downloaded the first time. |

The realtime server applies new files from `db/` when it starts, so no separate service is needed for that.

- One `Dockerfile`, shared by both app services. `Dockerfile.realtime` is the small one Vercel builds for the socket server and the daily backup.
- `docker compose up --watch` copies edits into the containers. The files then change inside Linux, so Next.js and Node notice without polling.
- The site is reachable only from this PC (`127.0.0.1`).
- `node_modules` stays inside the image and never appears on `E:`.
- Containers run as a non-root user.
- Secrets live in `.env`, which is not committed. `.env.example` is.

`dev.bat` wraps the commands, run from the project folder (in PowerShell, `.\dev up`):

| Command | What it does |
|---|---|
| `dev up` | Run everything and show the output. Ctrl+C stops it. |
| `dev start` | Run everything in the background. |
| `dev down` | Stop and remove the containers. The data is kept. |
| `dev restart` | Down, then start. |
| `dev status`, `dev logs` | See what is running, follow the output. |
| `dev test` | Run the checks: types, production build, bidding, security, and a browser visiting the site. |
| `dev db` | Open a database prompt. |
| `dev admin EMAIL` | Make an account an admin. |
| `dev mail` | Open the mails the site sent. |
| `dev reset` | Also delete the data. Asks first. |

---

## 10. Build steps

Each step ends with something you can open or run, the git commands, and an update to this file.

- [x] **0. Research and plan**
- [x] **1. Docker base.** All services start, and an empty page loads at localhost:8080 with a working socket.
- [x] **2. Design.** Working hero, cards, board, tray, colors and type on one test page, light and dark, with made-up bids. Second round: colored papers, icons, 3D camera, more to do with the mouse. **You approve the look here, before any section is built.**
- [x] **3. Bidding core.** Tables, bid function, closing. Test: 50 bids at the same instant give one correct winner. Test: restart mid-auction, and it still closes on time. **Socket security:** sessions, channel checks and limits, with a test for each rule.
- [x] **4. Lot page.** Join, paddle, price, clock, history, price line, reconnecting. Checked with three browsers in one room, including a server restart in the middle. `/` is a simple list of lots until step 5.
- [x] **5. Home page.** All seven sections on live data, and the watch tray, kept in this browser. **Room on every lot:** who is online, and live chat.
- [x] **6. Demo bidders, the watch tray on every page with notices, results page.** Phones show the same page as a PC, shrunk to fit.
- [x] **7. Motion.** Lenis, GSAP scenes, the remaining Anime.js details, reduced motion. (The 3D viewer and rolling digits came forward to step 2.)
- [x] **8. Checks.** Speed targets, keyboard and screen reader, Firefox and Safari's engine, the slop checklist. Browser tests are part of `dev test`. Not checked: a real phone, a real Safari, a person using a screen reader, and 3D in Firefox (no graphics card where it was tested).
- [x] **9. Accounts, roles, name.** Register and sign in, the notice and the 5 minutes for guests, your items, settings, photos, password by mail, admin area with chat moderation and blocking. Name: Going Twice. Icon: two raised paddles.
- [x] **10. Production.** Test page removed, several socket servers as one, Vercel files, checked over HTTPS, README with a recording.
- [x] **11. Online.** Database and repo connected, live since 2026-12-29. Every push to `main` goes online by itself. Pictures are sent as they are (`images.unoptimized`), because Vercel does not resize them for a project of several services.
- [ ] **12. Security round.** Checked: keys and passwords in the code and all of its history, who sees what, forms, sign-in limits, HTTPS, hashing, database, debug mode, error messages, packages, unused code. Added: limits in the database, a content policy, certificate check, daily backup. Left: push, then run the backup once by hand and see the file in the store.

Motion is used from step 4, since the paddle needs it. The heavier scroll work waits until the site is good without it.

---

## 11. Open points

| Point | Current assumption | When it is settled |
|---|---|---|
| Hosting | Vercel, free Hobby plan, project `mokraizem-auction`, in Washington (`iad1`) next to the database. Free limits: when they run out the site pauses, it does not cost money. | Step 11 |
| Mail | A Gmail account with an app password: `MAIL_USER` and `MAIL_PASSWORD` in Vercel. Without them the site works, but nobody can get a password link. | Step 11 |

---

## 12. Sources

**Apple:** [Layout](https://developer.apple.com/design/human-interface-guidelines/layout) · [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) · [Color](https://developer.apple.com/design/human-interface-guidelines/color) · [Typography](https://developer.apple.com/design/human-interface-guidelines/typography) · [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons) · [Motion](https://developer.apple.com/design/human-interface-guidelines/motion) · [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) · [Get to know the new design system](https://developer.apple.com/videos/play/wwdc2025/356/) · [Liquid Glass in iOS 27, MacRumors](https://www.macrumors.com/2026/06/10/how-liquid-glass-is-changing-in-ios-27/) · [SF as a web font, Apple forum](https://developer.apple.com/forums/thread/127350)

**Animation:** [Anime.js](https://animejs.com/) and its [changelog](https://animejs.com/changelog) · [Motion](https://motion.dev/) and its [changelog](https://github.com/motiondivision/motion/blob/main/CHANGELOG.md) · [GSAP](https://gsap.com/) and its [licence](https://gsap.com/standard-license) · [Lenis](https://lenis.dev/) and its [README](https://github.com/darkroomengineering/lenis) · [Three.js](https://threejs.org/) and its [WebGPU page](https://threejs.org/manual/pages/webgpurenderer.html)

**AI slop:** [Merriam-Webster's word of the year, PBS](https://www.pbs.org/newshour/nation/merriam-websters-word-of-the-year-for-2025-is-ais-slop) · [Signs of AI slop in UI design](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design) · [Refero's anti-slop list](https://raw.githubusercontent.com/referodesign/refero_skill/f78b4eccf112d7a179b92afeafdd7e8684560ac2/references/anti-ai-slop.md)

**Vercel:** [WebSockets](https://vercel.com/docs/functions/websockets) · [Services](https://vercel.com/docs/services) · [Containers](https://vercel.com/docs/functions/runtimes/container) · [Schedules](https://vercel.com/docs/schedules/handle-runs) · [Private Blob](https://vercel.com/docs/vercel-blob/private-storage) · [Neon plans](https://neon.com/docs/introduction/plans)

**Stack:** [Socket.IO with Next.js](https://socket.io/how-to/use-with-nextjs) · [Next.js in Docker](https://docs.docker.com/guides/nextjs/develop) · [Next.js `useTypeScriptCli`](https://nextjs.org/docs/app/api-reference/config/next-config-js/useTypeScriptCli) · [Auction bidding on Postgres](https://encore.dev/articles/marketplace-auction-bidding-backend)
