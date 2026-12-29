// "dev admin someone@example.com": the only way to become an admin, so only someone with access to the server can do it.
import { connect } from "./db.ts";

const email = process.argv[2]?.trim().toLowerCase() ?? "";
const sql = connect(process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL!);
const { count } = await sql`update guests set role = 'admin' where email = ${email}`;
console.log(count ? `${email} is an admin now. Reload the page.` : `There is no account for "${email}" yet. Register on the site first.`);
await sql.end();
process.exitCode = count ? 0 : 1;
