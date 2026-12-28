import { connect, migrate } from "./db.ts";
import { startServer } from "./server.ts";

const sql = connect(process.env.DATABASE_URL!);
await migrate(sql);
const server = await startServer(sql, 3001, { demo: true });
console.log("realtime listening on 3001");

process.on("SIGTERM", async () => {
  await server.stop();
  await sql.end();
});
