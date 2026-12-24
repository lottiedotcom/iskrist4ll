export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Optional: block requests coming from outside your own site
  const origin = req.headers.origin || "";
  const allowedOrigins = [
    process.env.SITE_ORIGIN, // e.g. "https://your-site.vercel.app"
  ].filter(Boolean);

  if (allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ error: "Forbidden origin" });
  }

  const webhookUrl = process.env.DISCORD_NOTEPAD_WEBHOOK_URL;
  if (!webhookUrl) {
    return res.status(500).json({ error: "Missing webhook env variable" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON" });
    }
  }

  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (!content) {
    return res.status(400).json({ error: "Content is required" });
  }

  // Prevent @everyone / @here pings from being sent through the proxy
  const safeContent = content
    .replace(/@everyone/gi, "@\u200beveryone")
    .replace(/@here/gi, "@\u200bhere")
    .slice(0, 1500);

  try {
    const discordRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: safeContent,
        allowed_mentions: { parse: [] },
      }),
    });

    if (!discordRes.ok) {
      const details = await discordRes.text();
      return res.status(discordRes.status).json({
        error: "Discord webhook failed",
        details: details.slice(0, 300),
      });
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: "Failed to reach Discord" });
  }
}
