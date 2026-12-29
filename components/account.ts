import type { Reason } from "../realtime/accounts.ts";

const problems: Record<Reason | "no-answer", string> = {
  invalid: "Check what you typed. A name has up to 20 letters or numbers, a password at least 10 characters.",
  "slow-down": "That was too many tries. Wait a minute, then try again.",
  wrong: "That email and password do not belong together.",
  blocked: "This account is blocked.",
  "email-taken": "There is an account with that email already. Sign in instead.",
  full: "All 999 paddles are taken. Try again later.",
  "signed-in": "You are signed in already. Reload the page.",
  "old-link": "This link has been used or is too old. Ask for a new one.",
  "no-mail": "The mail could not be sent. Try again in a minute.",
  "too-big": "That picture is too big.",
  "no-picture": "That file is not a picture this site can show.",
  "signed-out": "You are not signed in any more. Reload the page.",
  "not-allowed": "Only admins can do that.",
  "not-found": "That item is gone.",
  "no-answer": "No answer from the server. Check your connection and try again.",
};

/** Calls /account. Returns what went wrong in words, or undefined when it worked. */
export async function callAccount(path: string, body?: object | Blob): Promise<string | undefined> {
  try {
    const res = await fetch(`/account/${path}`, {
      method: body instanceof Blob ? "PUT" : body ? "POST" : "DELETE",
      body: body instanceof Blob ? body : body && JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok ? undefined : problems[((await res.json()) as { reason: Reason }).reason];
  } catch {
    return problems["no-answer"];
  }
}

/** Cuts the middle out of a picture, or fits it in, and makes it small. Where it was taken is not kept. */
export async function shrink(file: Blob, width: number, height: number, how: "cover" | "contain"): Promise<Blob | undefined> {
  const image = await createImageBitmap(file).catch(() => undefined);
  if (!image) return undefined;
  const scale = how === "cover" ? Math.max(width / image.width, height / image.height) : Math.min(1, width / image.width, height / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = how === "cover" ? width : Math.round(image.width * scale);
  canvas.height = how === "cover" ? height : Math.round(image.height * scale);
  const [w, h] = [image.width * scale, image.height * scale];
  const pen = canvas.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  if (how === "cover") {
    pen.fillStyle = "#fff"; // JPEG cannot be see-through
    pen.fillRect(0, 0, width, height);
  }
  pen.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  image.close();
  // WebP keeps see-through edges, so an object without a background stands on its paper. Safari makes a PNG of it.
  return new Promise((done) => canvas.toBlob((blob) => done(blob ?? undefined), how === "cover" ? "image/jpeg" : "image/webp", 0.85));
}
