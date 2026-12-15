/* Fetch-API (Request -> Response) route handlers, used by Netlify Functions. */
import { handleChat, handleNews, handleContact, chatStatus, createLimiter, RATE_LIMITED } from "./core.js";

const chatLimiter = createLimiter({ windowMs: 15 * 60 * 1000, limit: 30 });
const contactLimiter = createLimiter({ windowMs: 60 * 60 * 1000, limit: 8 });

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });

const env = () => (typeof process !== "undefined" ? process.env : {});
const clientIp = (req, context) =>
  (context && context.ip) || (req.headers.get("x-nf-client-connection-ip")) ||
  (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";

async function readJson(req) {
  try {
    const text = await req.text();
    if (text.length > 20000) return null;
    return JSON.parse(text || "{}");
  } catch { return null; }
}

export async function chatRoute(req, context) {
  if (req.method === "GET") return json(200, chatStatus(env()));
  if (req.method !== "POST") return json(405, { error: "Method not allowed." }, { Allow: "GET, POST" });
  const gate = chatLimiter(clientIp(req, context));
  if (!gate.ok) return json(429, RATE_LIMITED, { "Retry-After": String(gate.retryAfter) });
  const body = await readJson(req);
  if (!body) return json(400, { code: "bad_request", error: "Invalid request body." });
  const result = await handleChat(body, env());
  return json(result.status, result.json);
}

export async function newsRoute(req) {
  if (req.method !== "GET") return json(405, { error: "Method not allowed." }, { Allow: "GET" });
  const topic = new URL(req.url).searchParams.get("topic") || "all";
  const result = await handleNews(topic);
  return json(result.status, result.json, result.status === 200
    ? { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=1800" } : {});
}

export async function contactRoute(req, context) {
  if (req.method !== "POST") return json(405, { error: "Method not allowed." }, { Allow: "POST" });
  const gate = contactLimiter(clientIp(req, context));
  if (!gate.ok) return json(429, RATE_LIMITED, { "Retry-After": String(gate.retryAfter) });
  const body = await readJson(req);
  if (!body) return json(400, { code: "bad_request", error: "Invalid request body." });
  const result = await handleContact(body, env());
  return json(result.status, result.json);
}
