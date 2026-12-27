export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const webhookUrl = process.env.DISCORD_WEBHOOKLOG_URL?.trim();
  if (!webhookUrl) {
    return res.status(500).json({ error: "Missing DISCORD_WEBHOOKLOG_URL" });
  }

  const forwardedFor = req.headers["x-forwarded-for"];
  const ip =
    (typeof forwardedFor === "string" && forwardedFor.split(",")[0].trim()) ||
    req.headers["x-real-ip"] ||
    "unknown";

  const rawBody =
    typeof req.body === "string"
      ? req.body
      : Buffer.isBuffer(req.body)
        ? req.body.toString("utf8")
        : null;
  const body = rawBody ? safeJson(rawBody) : req.body || {};

  const type = body.type === "click" ? "click" : "visit";
  const path = String(body.path || "/").slice(0, 200);
  const referrer = String(body.referrer || "").trim().slice(0, 300) || "direct";
  const ua = String(req.headers["user-agent"] || "unknown").slice(0, 300);
  const country = req.headers["x-vercel-ip-country"] || "unknown";

  let content;
  if (type === "click") {
    const label = String(body.label || "unknown").slice(0, 120);
    const target = String(body.target || "").slice(0, 300);
    const category = String(body.category || "").slice(0, 50);

    content = [
      "🖱️ **Icon / Link Click**",
      `**Item:** ${label}${category ? ` (${category})` : ""}`,
      target ? `**Target:** \`${target}\`` : null,
      `**IP:** \`${ip}\` (${country})`,
      `**Path:** \`${path}\``
    ].filter(Boolean).join("\n");
  } else {
    content = [
      "👀 **Site Visit**",
      `**IP:** \`${ip}\` (${country})`,
      `**Path:** \`${path}\``,
      `**Referrer:** ${referrer}`,
      `**UA:** \`${ua}\``
    ].join("\n");
  }

  try {
    const discordRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
        allowed_mentions: { parse: [] }
      })
    });

    if (!discordRes.ok) {
      const details = await discordRes.text().catch(() => "");
      console.error("Discord webhook error:", discordRes.status, details);
      return res.status(502).json({
        error: "Discord webhook failed",
        status: discordRes.status
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Log handler error:", err);
    return res.status(500).json({ error: "Failed to send log" });
  }
}

function safeJson(str) {
  try {
    return JSON.parse(str);
  } catch {
    return {};
  }
}
