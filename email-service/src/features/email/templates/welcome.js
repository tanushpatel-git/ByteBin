function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeName(name) {
  return typeof name === "string" ? name.trim() : "";
}

function firstName(name) {
  return normalizeName(name).split(/\s+/)[0] || "there";
}

/**
 * Builds the welcome email in both HTML and plain text. Keeping the template here means the
 * Next.js app only knows how to ask the email service for a welcome message, not how to render it.
 */
function welcomeEmail({ name, appUrl }) {
  const fullName = normalizeName(name);
  const safeName = escapeHtml(fullName || "there");
  const safeFirstName = escapeHtml(firstName(fullName));
  const baseUrl = typeof appUrl === "string" && appUrl.trim() ? appUrl.trim() : "http://localhost:3000";
  const dashboardUrl = `${baseUrl.replace(/\/+$/, "")}/dashboard`;
  const subject = `Welcome to ByteBin, ${firstName(fullName)}`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#fbfaf3;color:#252721;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fbfaf3;">
      <tr>
        <td align="center" style="padding:40px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #deded1;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="height:5px;background-color:#a4ab8d;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:32px 36px 8px 36px;">
                <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;letter-spacing:0.18em;text-transform:uppercase;color:#77796f;">ByteBin</div>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 36px 0 36px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
                <h1 style="margin:0 0 12px 0;font-size:26px;line-height:1.25;font-weight:600;color:#252721;">Welcome to ByteBin, ${safeFirstName}.</h1>
                <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#55584f;">
                  Your developer workspace is ready. ByteBin helps you find the commit behind any change,
                  ask questions about your repository, and keep the work in one place.
                </p>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#55584f;">
                  We&rsquo;re glad you&rsquo;re here, ${safeName}.
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;">
                  <tr>
                    <td style="border-radius:10px;background-color:#252721;">
                      <a href="${dashboardUrl}" style="display:inline-block;padding:12px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:10px;">Open your dashboard</a>
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e8e7dc;">
                  <tr>
                    <td style="padding:22px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
                      <p style="margin:0 0 10px 0;font-size:13px;line-height:1.6;color:#77796f;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;">Start here</p>
                      <p style="margin:0 0 8px 0;font-size:14px;line-height:1.6;color:#55584f;"><strong style="color:#252721;">Find a commit.</strong> Ask where or how something was implemented in plain English.</p>
                      <p style="margin:0 0 8px 0;font-size:14px;line-height:1.6;color:#55584f;"><strong style="color:#252721;">Chat with your repo.</strong> Explore the codebase with an assistant that knows the context.</p>
                      <p style="margin:0;font-size:14px;line-height:1.6;color:#55584f;"><strong style="color:#252721;">Keep shipping.</strong> Your workspace keeps the next step close.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 36px 32px 36px;">
                <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#8a8d83;">
                  You&rsquo;re receiving this because you created a ByteBin account.
                  If this wasn&rsquo;t you, you can ignore this email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `Welcome to ByteBin, ${firstName(fullName)}.

Your developer workspace is ready. ByteBin helps you find the commit behind any change, ask questions about your repository, and keep the work in one place.

Open your dashboard: ${dashboardUrl}

Start here:
- Find a commit: ask where or how something was implemented in plain English.
- Chat with your repo: explore the codebase with an assistant that knows the context.
- Keep shipping: your workspace keeps the next step close.

You're receiving this because you created a ByteBin account. If this wasn't you, you can ignore this email.`;

  return { subject, html, text };
}

module.exports = { welcomeEmail };
