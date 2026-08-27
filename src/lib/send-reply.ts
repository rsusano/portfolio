import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

export type SendReplyInput = {
  accessToken: string;
  to: string;
  toName: string;
  subject: string;
  body: string;
  quoted?: string;
};

export type SendReplyResult = { ok: true } | { ok: false; error: string };

/**
 * Sends a reply from the dashboard through Gmail's SMTP.
 *
 * Server functions are reachable over the network, so the caller's Supabase
 * access token is verified before anything is sent. Without that check this
 * would be an open relay for spammers.
 */
export const sendReply = createServerFn({ method: "POST" })
  .validator((data: SendReplyInput) => data)
  .handler(async ({ data }): Promise<SendReplyResult> => {
    const user = process.env.GMAIL_USER?.trim();
    // Google displays app passwords as four groups of four; the spaces are
    // presentational and must be stripped before authenticating.
    const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");

    if (!user || !pass || pass === "PASTE_YOUR_APP_PASSWORD_HERE") {
      return {
        ok: false,
        error:
          "Email isn't set up yet. Add your Gmail app password to .env and restart the server.",
      };
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

    if (!supabaseUrl || !supabaseKey) {
      return { ok: false, error: "Supabase isn't configured on the server." };
    }

    const { data: auth, error: authError } = await createClient(
      supabaseUrl,
      supabaseKey,
    ).auth.getUser(data.accessToken);

    if (authError || !auth?.user) {
      return { ok: false, error: "You're signed out. Refresh the page and sign in again." };
    }

    const to = data.to.trim();
    const body = data.body.trim();

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
      return { ok: false, error: "That recipient address doesn't look valid." };
    }
    if (!body) {
      return { ok: false, error: "Write a message before sending." };
    }

    // Imported lazily so nodemailer never ends up in a client bundle.
    const nodemailer = await import("nodemailer");

    try {
      const transport = nodemailer.createTransport({
        service: "gmail",
        auth: { user, pass },
      });

      await transport.sendMail({
        from: { name: process.env.GMAIL_FROM_NAME || "Rafael Susano", address: user },
        to: data.toName ? `"${data.toName.replace(/"/g, "")}" <${to}>` : to,
        bcc: user,
        replyTo: user,
        subject: data.subject.trim() || "Re: your message",
        text: data.quoted ? `${body}\n\n---\n${data.quoted}` : body,
        html: renderHtml(body, data.quoted),
      });

      return { ok: true };
    } catch (err) {
      console.error("[reply] send failed:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      return {
        ok: false,
        error: message.includes("Invalid login")
          ? "Gmail rejected the credentials. Check the app password in .env."
          : `Couldn't send: ${message}`,
      };
    }
  });

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderHtml(body: string, quoted?: string) {
  const paragraphs = escapeHtml(body)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");

  const quote = quoted
    ? `<blockquote style="margin:24px 0 0;padding:0 0 0 14px;border-left:3px solid #e5e5e5;color:#6b7280;font-size:13px">
         ${escapeHtml(quoted).replace(/\n/g, "<br>")}
       </blockquote>`
    : "";

  return `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#111827">
    ${paragraphs}${quote}
  </div>`;
}
