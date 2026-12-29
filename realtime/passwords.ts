import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// What OWASP asks for at least: 19 MB of memory, two passes. Half a tenth of a second here, years for someone guessing.
const derive = (password: string, nonce: Buffer) =>
  promisify(argon2)("argon2id", { message: Buffer.from(password.normalize("NFKC")), nonce, parallelism: 1, tagLength: 32, memory: 19_456, passes: 2 });

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}:${(await derive(password, salt)).toString("base64")}`;
}

/** Takes as long without an account as with one, so the time does not tell which addresses have one. */
export async function isPassword(password: string, kept: string | undefined) {
  const [salt, hash] = (kept ?? `${"A".repeat(22)}==:${"A".repeat(43)}=`).split(":").map((part) => Buffer.from(part, "base64"));
  return timingSafeEqual(await derive(password, salt!), hash!) && kept !== undefined;
}
