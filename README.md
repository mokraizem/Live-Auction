# Going Twice

A live auction in the browser. Everyone in the room sees the same price and the same clock, and the server decides who was first. It runs on play money.

**Live: [mokraizem-auction.vercel.app](https://mokraizem-auction.vercel.app)**

![A visitor turns a toy car, joins the auction of a radio as a guest, is outbid, asks a question in the chat, bids again and wins](docs/demo.webp)

## What you can do

- **Bid** by raising your paddle, on objects you can turn around in 3D. No account needed to try.
- **Win, then sign in.** A guest who wins has 5 minutes to sign in or register. After that the lot goes to the next highest bidder, at that bidder's own price.
- **Talk** in the room of each lot, see who else is there, react and answer.
- **Watch** lots from a tray that follows you, and hear when you are outbid.
- **See how a tie is settled:** drag two bids along a time line and let the server's own rule decide.
- **Pull the plug:** a button cuts your connection, so you can watch the page catch up again.
- **Run it:** admins add, stop and delete lots, see everyone's items and bids, delete messages or whole chats, and block people. They cannot bid.

Bidders marked "(demo)" are run by the server, so the room is never empty.

## How it works

```mermaid
flowchart LR
  B[Browser] -->|pages| W[Next.js]
  B <-->|encrypted WebSocket| R[Socket.IO server]
  W -->|first view of a page| R
  R <-->|bids, clocks, messages between servers| D[(PostgreSQL)]
```

- **One bid at a time per lot.** A bid locks the lot's row in the database, is checked against the database's clock, and is saved before anyone is told. A test places 50 bids in the same instant and expects exactly one winner. See [`realtime/auction.ts`](realtime/auction.ts).
- **Late bids add time.** A bid in the last 15 seconds moves the close to 15 seconds after it.
- **Closing survives a restart.** The end time is a row in the database, not a timer in memory.
- **Several servers, one room.** What one socket server announces reaches the others through PostgreSQL's LISTEN and NOTIFY. See [`realtime/cluster.ts`](realtime/cluster.ts).
- **No anonymous sockets.** Every connection needs a session from this site, every channel is asked for and checked, every message has a strict shape and a limit. Each rule has a test that tries to break it: [`tests/security.test.ts`](tests/security.test.ts).

Built with Next.js, React, TypeScript, Socket.IO, PostgreSQL, Zod, Three.js, GSAP, Motion, Anime.js and Lenis. The reasons are in [plan.md](plan.md).

## Run it

You need Docker, and nothing else. On Windows, in this folder:

| Command | What it does |
|---|---|
| `.\dev start` | Runs everything at http://localhost:8080 |
| `.\dev test` | Runs all checks: types, build, bidding, security, and a real browser visiting the site |
| `.\dev admin you@example.com` | Makes an account an admin, after you registered with that email |
| `.\dev mail` | Opens the mails the site sent. None leaves the computer |
| `.\dev down` | Stops it and keeps the data |

Without Windows: copy `.env.example` to `.env`, then `docker compose up --build --watch`.

## Put it online

[`vercel.json`](vercel.json) runs the pages and the socket server as two services on one address. The project needs a Postgres database (Neon, connected in Vercel under Storage) and these variables:

| Variable | For |
|---|---|
| `DATABASE_URL_UNPOOLED` | Set by Neon. A direct connection, because LISTEN does not work through a pooler |
| `SITE_URL` | The address in the password mails, such as `https://mokraizem-auction.vercel.app` |
| `MAIL_USER` | The Gmail address that sends the password mails |
| `MAIL_PASSWORD` | An [app password](https://support.google.com/accounts/answer/185833) of that account. Mark it as sensitive |

A private Blob store, connected under Storage too, holds the daily backup. `BLOB_READ_WRITE_TOKEN` comes with it.

To make the first admin online, register on the site, open the database in Neon, and run this in its SQL editor:

```sql
update guests set role = 'admin' where email = 'you@example.com';
```

### Bring a backup back

Every day at 03:00 UTC the database is saved to the private store, and the newest 14 files are kept. This replaces everything in the database with what is in the file:

1. In Vercel, open Storage, then `going-twice-backups`, and download a file from `database/` into this folder. Never commit it.
2. Copy the direct connection address from Neon and run, with that address and file name:

```
docker run --rm -v "${PWD}:/backup" postgres:18-alpine pg_restore --clean --if-exists --no-owner --single-transaction --dbname="ADDRESS" /backup/FILE.dump
```

The 3D objects are free models from Khronos, credited in [`public/lots/CREDITS.md`](public/lots/CREDITS.md).
