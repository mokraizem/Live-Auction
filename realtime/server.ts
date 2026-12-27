import { createServer } from "node:http";
import postgres from "postgres";
import { Server } from "socket.io";
import type { ClientEvents } from "../lib/messages.ts";

const sql = postgres(process.env.DATABASE_URL!);

const http = createServer(async (req, res) => {
  if (req.url !== "/healthz") {
    res.writeHead(404).end();
    return;
  }
  try {
    await sql`select 1`;
    res.end("ok");
  } catch (error) {
    console.error("health check failed", error);
    res.writeHead(503).end("database unavailable");
  }
});

const io = new Server<ClientEvents>(http, {
  transports: ["websocket"],
  maxHttpBufferSize: 4096,
  // Browsers let any site open a WebSocket here, so only accept our own pages.
  allowRequest: (req, done) => {
    const { origin, host } = req.headers;
    done(null, !!origin && URL.canParse(origin) && new URL(origin).host === host);
  },
});

io.on("connection", (socket) => {
  socket.on("clock:read", (reply) => {
    if (typeof reply === "function") reply(Date.now());
  });
});

http.listen(3001, () => console.log("realtime listening on 3001"));

process.on("SIGTERM", async () => {
  await io.close();
  await sql.end();
});
