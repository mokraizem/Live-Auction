import { createTransport } from "nodemailer";

// Online it is a Gmail account with an app password. On the PC it is the mail catcher in Docker: nothing leaves the computer.
const { MAIL_USER: user, MAIL_PASSWORD: password = "", SMTP_URL = "smtp://127.0.0.1:1025" } = process.env;
const post = user
  ? createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: user.trim(), pass: password.replace(/\s/g, "") } }) // Google shows it with spaces
  : createTransport(SMTP_URL);

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Mail programs know tables and inline styles, and little else. The colors are those of app/tokens.css. */
const page = (name: string, link: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light dark">
<title>Set a new password</title>
<style>
@media (prefers-color-scheme: dark) {
  .page { background: #1c1c1e !important; }
  .card { background: #2c2c2e !important; }
  .ink { color: #ffffff !important; }
  .quiet { color: #aeaeb2 !important; }
  .button { background: #ffffff !important; color: #000000 !important; }
}
</style>
</head>
<body class="page" style="margin:0;background:#f2f2f7">
<div style="display:none;max-height:0;overflow:hidden">Your link works once, for 30 minutes.</div>
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f7;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left">
<tr><td style="padding:0 8px 16px">
<a href="${process.env.SITE_URL}" class="ink" style="color:#000000;font-size:18px;font-weight:700;text-decoration:none"><img src="${process.env.SITE_URL}/mail/icon.png" width="28" height="28" alt="" style="vertical-align:middle;border:0"><span style="vertical-align:middle">&nbsp;Going Twice</span></a>
</td></tr>
<tr><td class="card" style="background:#ffffff;border-radius:28px;overflow:hidden">
<img src="${process.env.SITE_URL}/mail/paddles.png" width="560" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:28px 28px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:32px">
<h1 class="ink" style="margin:0 0 12px;color:#000000;font-size:28px;line-height:34px;font-weight:800">Set a new password</h1>
<p class="ink" style="margin:0 0 24px;color:#000000;font-size:17px;line-height:25px">Hello ${escape(name)}, press the button to choose a new password for your account.</p>
<a href="${link}" class="button" style="display:inline-block;background:#000000;border-radius:24px;color:#ffffff;font-size:17px;line-height:24px;font-weight:600;padding:12px 28px;text-decoration:none">Choose my password</a>
<p class="quiet" style="margin:24px 0 0;color:#5c5c63;font-size:15px;line-height:22px">The button works once, for 30 minutes. If you did not ask for this, do nothing: your password stays as it is.</p>
</td></tr></table>
</td></tr>
<tr><td class="quiet" style="padding:20px 8px 0;color:#5c5c63;font-size:13px;line-height:20px">Button not working? Copy this into your browser:<br><a href="${link}" class="quiet" style="color:#5c5c63;word-break:break-all">${link}</a></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

export async function mailPasswordLink(to: string, name: string, secret: string) {
  // After the #, so the secret is never sent to a server or written in a log. The address is set by us, never taken from the request.
  const link = `${process.env.SITE_URL}/password#${secret}`;
  await post.sendMail({
    from: `Going Twice <${user?.trim() ?? "hello@localhost"}>`,
    to,
    subject: "Your link to set a new password",
    text: `Hello ${name},\n\nOpen this link to set a new password for Going Twice:\n\n${link}\n\nIt works once, for 30 minutes. If you did not ask for it, do nothing: your password stays as it is.`,
    html: page(name, link),
  });
}
