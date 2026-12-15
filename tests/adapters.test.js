import test from "node:test";
import assert from "node:assert/strict";
import { chatRoute, newsRoute, contactRoute } from "../lib/fetch-routes.js";
import { chat as vercelChat, contact as vercelContact } from "../lib/node-routes.js";

const post = (url, body) => new Request("http://x" + url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

test("Netlify adapter: health GET, chat 503 when unconfigured, bad body 400, 405", async () => {
  delete process.env.OPENROUTER_API_KEY;
  const h = await chatRoute(new Request("http://x/api/health"), { ip: "1.1.1.1" });
  assert.equal(h.status, 200);
  assert.equal((await h.json()).configured, false);
  const c = await chatRoute(post("/api/chat", { question: "hi" }), { ip: "1.1.1.2" });
  assert.equal(c.status, 503);
  assert.equal((await chatRoute(new Request("http://x/api/chat", { method: "POST", body: "{nope" }), { ip: "1.1.1.3" })).status, 400);
  assert.equal((await chatRoute(new Request("http://x/api/chat", { method: "DELETE" }), {})).status, 405);
  assert.equal((await newsRoute(new Request("http://x/api/news", { method: "POST" }))).status, 405);
});

test("Netlify adapter: chat is rate limited per IP", async () => {
  let last;
  for (let i = 0; i < 32; i++) last = await chatRoute(post("/api/chat", { question: "hi" }), { ip: "9.9.9.9" });
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get("retry-after")) > 0);
});

test("Netlify adapter: contact validates", async () => {
  const r = await contactRoute(post("/api/contact", { name: "" }), { ip: "2.2.2.2" });
  assert.equal(r.status, 422);
});

const fakeRes = () => { const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, end(b) { r.body = b; } }; return r; };

test("Vercel adapter: chat + contact", async () => {
  delete process.env.OPENROUTER_API_KEY;
  const res = fakeRes();
  await vercelChat({ method: "POST", headers: {}, socket: {}, body: { question: "hi" } }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(JSON.parse(res.body).code, "not_configured");
  const res2 = fakeRes();
  await vercelContact({ method: "POST", headers: { "x-forwarded-for": "3.3.3.3" }, socket: {}, body: { name: "A" } }, res2);
  assert.equal(res2.statusCode, 422);
});
