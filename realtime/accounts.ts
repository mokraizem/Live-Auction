import type { IncomingMessage, ServerResponse } from "node:http";
import type { Sql } from "postgres";
import { z } from "zod";
import { isAdmin } from "./admin.ts";
import { cookieFor, createPasswordLink, createSession, endSession, findAccount, findGuest, isPasswordLink, makeAccount, mergeGuest, secretFrom, setPassword } from "./guests.ts";
import { Limit, triesLeft } from "./limit.ts";
import { mailPasswordLink } from "./mail.ts";
import { hashPassword, isPassword } from "./passwords.ts";
import { removePhoto, saveItemPicture, savePhoto, typeOf } from "./pictures.ts";

export const personName = z.string().max(80).transform((s) => s.normalize("NFKC").trim()).pipe(z.string().regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'-]{0,19}$/u));
const email = z.string().max(254).transform((s) => s.trim().toLowerCase()).pipe(z.email());
const password = z.string().min(10).max(200);
const secret = z.string().regex(/^[\w-]{43}$/);

const shapes = {
  register: z.strictObject({ email, name: personName, password }),
  signin: z.strictObject({ email, password: z.string().max(200) }),
  link: z.strictObject({ email }),
  check: z.strictObject({ secret }),
  password: z.strictObject({ secret, password }),
};
const JSON_BYTES = 4096;
const PHOTO_BYTES = 200_000; // the page makes it 256 by 256 before it sends it
const PICTURE_BYTES = 2_000_000;

export type Reason = "invalid" | "slow-down" | "wrong" | "blocked" | "email-taken" | "full" | "signed-in" | "old-link" | "no-mail" | "too-big" | "no-picture" | "signed-out" | "not-allowed" | "not-found";

/** Everything that sets the cookie or carries a picture, which a socket cannot do. What the rest of the server has to know goes through `tell`. */
export function accountRoutes(
  sql: Sql,
  tell: {
    signedIn: (account: string, was: string | undefined, items: string[]) => Promise<void>;
    signedOut: (account: string) => void;
    changed: (person: string) => Promise<void>;
    itemChanged: (slug: string) => Promise<void>;
  },
) {
  const uploads = new Limit(0.1, 10); // per person

  const answer = (res: ServerResponse, status: number, body: object = {}) => void res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  const refuse = (res: ServerResponse, status: number, reason: Reason) => answer(res, status, { reason });

  /** Gives this browser a new session for the account, and hands over what it did as a guest. */
  async function enter(req: IncomingMessage, res: ServerResponse, account: string) {
    const guest = await findGuest(sql, secretFrom(req.headers.cookie));
    const items = guest && !guest.account ? await mergeGuest(sql, guest.id, account) : [];
    if (guest?.account) await endSession(sql, guest);
    res.setHeader("Set-Cookie", cookieFor(await createSession(sql, account)));
    await tell.signedIn(account, guest?.id, items);
    answer(res, 200);
  }

  const actions = {
    async register(req: IncomingMessage, res: ServerResponse, { email, name, password }: z.output<typeof shapes.register>, address: string) {
      if (!(await triesLeft(sql, `register ${address}`, 10, 24 * 60))) return refuse(res, 429, "slow-down"); // there are only 999 paddles
      let guest = await findGuest(sql, secretFrom(req.headers.cookie));
      if (guest?.account) return refuse(res, 409, "signed-in");
      guest ??= await findGuest(sql, await createSession(sql));
      const problem = await makeAccount(sql, guest!.id, { email, name, passwordHash: await hashPassword(password) });
      if (problem) return refuse(res, 409, problem);
      // A new secret, so a cookie from before the account cannot open it.
      await endSession(sql, guest!);
      res.setHeader("Set-Cookie", cookieFor(await createSession(sql, guest!.id)));
      await tell.signedIn(guest!.id, guest!.id, []);
      answer(res, 201);
    },

    async signin(req: IncomingMessage, res: ServerResponse, { email, password }: z.output<typeof shapes.signin>, address: string) {
      // Few tries from one address, and more from all together, so a stranger cannot easily lock the owner out.
      if (!(await triesLeft(sql, `signin ${email} ${address}`, 10, 15)) || !(await triesLeft(sql, `signin ${email}`, 50, 15))) return refuse(res, 429, "slow-down");
      const account = await findAccount(sql, email);
      if (!(await isPassword(password, account?.password_hash))) return refuse(res, 401, "wrong");
      if (account!.blocked) return refuse(res, 403, "blocked");
      await enter(req, res, account!.id);
    },

    /** Says the same whether or not there is an account, unless it is your own. */
    async link(req: IncomingMessage, res: ServerResponse, { email }: z.output<typeof shapes.link>) {
      if (!(await triesLeft(sql, `link ${email}`, 3, 15))) return refuse(res, 429, "slow-down");
      const send = async () => {
        const account = await findAccount(sql, email);
        if (account && !account.blocked) await mailPasswordLink(email, account.name, await createPasswordLink(sql, account.id));
      };
      const guest = await findGuest(sql, secretFrom(req.headers.cookie));
      if (guest?.account?.email === email) {
        try {
          await send();
        } catch (error) {
          console.error("mail failed", error);
          return refuse(res, 503, "no-mail");
        }
      } else send().catch((error) => console.error("mail failed", error));
      answer(res, 200);
    },

    async check(_: IncomingMessage, res: ServerResponse, { secret }: z.output<typeof shapes.check>) {
      if (await isPasswordLink(sql, secret)) answer(res, 200);
      else refuse(res, 410, "old-link");
    },

    async password(req: IncomingMessage, res: ServerResponse, { secret, password }: z.output<typeof shapes.password>) {
      const account = await setPassword(sql, secret, await hashPassword(password));
      if (!account) return refuse(res, 410, "old-link");
      tell.signedOut(account);
      await enter(req, res, account);
    },
  };

  /** Your own photo, or for admins the picture of an item. */
  async function picture(req: IncomingMessage, res: ServerResponse, slug: string | undefined) {
    const guest = await findGuest(sql, secretFrom(req.headers.cookie));
    if (!guest?.account || guest.blocked) return refuse(res, 401, "signed-out");
    if (slug && !(await isAdmin(sql, guest.id))) return refuse(res, 403, "not-allowed");
    if (!uploads.allows(guest.id)) return refuse(res, 429, "slow-down");
    if (req.method === "DELETE" && !slug) await removePhoto(sql, guest.id);
    else if (req.method === "PUT") {
      const bytes = await bodyOf(req, slug ? PICTURE_BYTES : PHOTO_BYTES);
      if (!bytes) return refuse(res, 413, "too-big");
      const type = typeOf(bytes);
      if (!type) return refuse(res, 415, "no-picture");
      if (!slug) await savePhoto(sql, guest.id, type, bytes);
      else if (!(await saveItemPicture(sql, slug, type, bytes))) return refuse(res, 404, "not-found");
    } else return void res.writeHead(405).end();
    await (slug ? tell.itemChanged(slug) : tell.changed(guest.id));
    answer(res, 200);
  }

  return {
    prune: () => uploads.prune(),

    async handle(req: IncomingMessage, res: ServerResponse, address: string, page: string | undefined, item: string | undefined) {
      res.setHeader("Cache-Control", "no-store");
      if (page === "photo" || (page === "picture" && item)) return picture(req, res, page === "photo" ? undefined : item);
      if (req.method !== "POST" || !page || !Object.hasOwn(shapes, page)) return void res.writeHead(404).end();
      if (!(await triesLeft(sql, `account ${address}`, 30, 15))) return refuse(res, 429, "slow-down");
      const body = await bodyOf(req, JSON_BYTES);
      let json: unknown;
      try {
        json = JSON.parse(body?.toString() ?? "");
      } catch {} // stays undefined, which no shape accepts
      const action = page as keyof typeof shapes;
      const parsed = shapes[action].safeParse(json);
      if (!parsed.success) return refuse(res, 400, "invalid");
      await actions[action](req, res, parsed.data as never, address);
    },
  };
}

/** The whole body, or undefined as soon as it is bigger than allowed. */
async function bodyOf(req: IncomingMessage, most: number) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > most) return undefined;
    parts.push(part);
  }
  return Buffer.concat(parts);
}
