/* Node (req, res) handlers, used by Vercel Functions in /api. */
import { handleChat, handleNews, handleContact, chatStatus, createLimiter, RATE_LIMITED } from "./core.js";

const chatLimiter = createLimiter({ windowMs: 15 * 60 * 1000, limit: 30 });
const contactLimiter = createLimiter({ windowMs: 60 * 60 * 1000, limit: 8 });

const send = (res, status, body, headers = {}) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
};
const ip = (req) => (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
const bodyOf = (req) => {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch { return null; }
};

export async function health(req, res) { send(res, 200, chatStatus(process.env)); }

export async function chat(req, res) {
  if (req.method === "GET") return health(req, res);
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." }, { Allow: "GET, POST" });
  const gate = chatLimiter(ip(req));
  if (!gate.ok) return send(res, 429, RATE_LIMITED, { "Retry-After": String(gate.retryAfter) });
  const body = bodyOf(req);
  if (!body) return send(res, 400, { code: "bad_request", error: "Invalid request body." });
  const result = await handleChat(body, process.env);
  send(res, result.status, result.json);
}

export async function news(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." }, { Allow: "GET" });
  const result = await handleNews(String(req.query?.topic || "all"));
  send(res, result.status, result.json, result.status === 200
    ? { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=1800" } : {});
}

export async function contact(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." }, { Allow: "POST" });
  const gate = contactLimiter(ip(req));
  if (!gate.ok) return send(res, 429, RATE_LIMITED, { "Retry-After": String(gate.retryAfter) });
  const body = bodyOf(req);
  if (!body) return send(res, 400, { code: "bad_request", error: "Invalid request body." });
  const result = await handleContact(body, process.env);
  send(res, result.status, result.json);
}
