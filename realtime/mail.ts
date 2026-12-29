import { createTransport } from "nodemailer";

// On the PC this is the mail catcher in Docker: nothing leaves the computer.
const post = createTransport(process.env.SMTP_URL ?? "smtp://127.0.0.1:1025");

export async function mailPasswordLink(to: string, name: string, secret: string) {
  // After the #, so the secret is never sent to a server or written in a log. The address is set by us, never taken from the request.
  const link = `${process.env.SITE_URL}/password#${secret}`;
  await post.sendMail({
    from: process.env.MAIL_FROM ?? "Going Twice <hello@localhost>",
    to,
    subject: "Your link to set a new password",
    text: `Hello ${name},\n\nOpen this link to set a new password for Going Twice:\n\n${link}\n\nIt works once, for 30 minutes. If you did not ask for it, do nothing: your password stays as it is.`,
  });
}
