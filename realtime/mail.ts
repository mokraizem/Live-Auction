import { createTransport } from "nodemailer";

// Online it is a Gmail account with an app password. On the PC it is the mail catcher in Docker: nothing leaves the computer.
const { MAIL_USER: user, MAIL_PASSWORD: password = "", SMTP_URL = "smtp://127.0.0.1:1025" } = process.env;
const post = user
  ? createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: user.trim(), pass: password.replace(/\s/g, "") } }) // Google shows it with spaces
  : createTransport(SMTP_URL);

export async function mailPasswordLink(to: string, name: string, secret: string) {
  // After the #, so the secret is never sent to a server or written in a log. The address is set by us, never taken from the request.
  const link = `${process.env.SITE_URL}/password#${secret}`;
  await post.sendMail({
    from: `Going Twice <${user?.trim() ?? "hello@localhost"}>`,
    to,
    subject: "Your link to set a new password",
    text: `Hello ${name},\n\nOpen this link to set a new password for Going Twice:\n\n${link}\n\nIt works once, for 30 minutes. If you did not ask for it, do nothing: your password stays as it is.`,
  });
}
