const BOT_UA_PATTERN =
  /(bot|crawler|spider|headless|preview|curl|wget|python-requests|axios|go-http-client|slurp|bingpreview|facebookexternalhit|discordbot)/i;

const ALLOWED_ORIGINS = new Set([
  "https://iskrist4ll.vercel.app",
  "http://iskrist4ll.vercel.app"
]);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const origin = String(req.headers["origin"] || "").trim();
  const referer = String(req.headers["referer"] || "").trim();
  const hasAllowedOrigin = origin && ALLOWED_ORIGINS.has(origin);
  const hasAllowedReferer =
    !origin &&
    Array.from(ALLOWED_ORIGINS).some((allowed) => referer.startsWith(allowed));

  if ((origin || referer) && !hasAllowedOrigin && !hasAllowedReferer) {
    return res.status(403).json({ error: "Forbidden origin" });
  }

  const ua = String(req.headers["user-agent"] || "unknown").slice(0, 300);
  if (BOT_UA_PATTERN.test(ua)) {
    return res.status(200).json({ ok: true, skipped: "bot" });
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

  const type =
    body.type === "click" ? "click" : body.type === "return" ? "return" : "visit";
  const path = String(body.path || "/").slice(0, 200);
  const cleanReferrer = String(body.referrer || "").trim().slice(0, 300) || "direct";
  const country = String(req.headers["x-vercel-ip-country"] || "unknown").slice(0, 16);
  const city = decodeHeader(req.headers["x-vercel-ip-city"]) || "unknown";

  const v = body.visitor && typeof body.visitor === "object" ? body.visitor : {};
  const visitorId = sanitizeInline(v.id || "none", 24);
  const visits = Math.max(1, Number(v.visits) || 1);
  const lastSeen = sanitizeInline(v.lastSeen || "first visit", 40);
  const screen = sanitizeInline(v.screen || "unknown", 24);
  const tz = sanitizeInline(v.tz || "unknown", 48);
  const clientTime = sanitizeInline(v.clientTime || "unknown", 24);
  const isOwner = body.isOwner === true || v.isOwner === true;
  const ownerTag = isOwner ? "[ME] " : "";

  let content;
  if (type === "click") {
    const label = sanitizeInline(body.label || "unknown", 120);
    const target = sanitizeInline(body.target || "", 260);
    const category = sanitizeInline(body.category || "", 50);

    content = [
      `🖱️ **${ownerTag}Click** — \`${visitorId}\` (visit #${visits}) at ${clientTime}`,
      `**Item:** ${label}${category ? ` (${category})` : ""}`,
      target ? `**Target:** \`${target}\`` : null,
      `**IP:** \`${ip}\` (${city}, ${country}) | **Device:** ${screen} | **TZ:** ${tz}`,
      `**Path:** \`${path}\``
    ]
      .filter(Boolean)
      .join("\n");
  } else if (type === "return") {
    content = [
      `↩️ **${ownerTag}Tab Return** — \`${visitorId}\` (visit #${visits}) at ${clientTime}`,
      `**IP:** \`${ip}\` (${city}, ${country}) | **Device:** ${screen} | **TZ:** ${tz}`,
      `**Path:** \`${path}\``
    ].join("\n");
  } else {
    content = [
      `👀 **${ownerTag}Site Visit** — \`${visitorId}\` (visit #${visits}, prev: ${lastSeen})`,
      `**Time:** ${clientTime} | **IP:** \`${ip}\` (${city}, ${country})`,
      `**Device:** ${screen} | **TZ:** ${tz} | **Ref:** ${cleanReferrer}`,
      `**Path:** \`${path}\``,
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

function sanitizeInline(val, maxLen) {
  return String(val ?? "")
    .replace(/[`\r\n]/g, " ")
    .trim()
    .slice(0, maxLen);
}

function decodeHeader(val) {
  if (!val) return "";
  try {
    return sanitizeInline(decodeURIComponent(String(val)), 60);
  } catch {
    return sanitizeInline(val, 60);
  }
}

function safeJson(str) {
  try {
    return JSON.parse(str);
  } catch {
    return {};
  }
}
