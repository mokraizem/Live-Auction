import { connect, migrate } from "./db.ts";
import { startServer } from "./server.ts";

const sql = connect(process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL!);
await migrate(sql);
const server = await startServer(sql, Number(process.env.PORT ?? 3001), { demo: true });
console.log(`realtime listening on ${server.port}`);

process.on("SIGTERM", async () => {
  await server.stop();
  await sql.end();
});
