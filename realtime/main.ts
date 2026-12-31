import { connect, databaseUrl, migrate } from "./db.ts";
import { startServer } from "./server.ts";

const sql = connect(databaseUrl());
await migrate(sql);
const server = await startServer(sql, Number(process.env.PORT ?? 3001), { demo: true });
console.log(`realtime listening on ${server.port}`);

process.on("SIGTERM", async () => {
  await server.stop();
  await sql.end();
});
