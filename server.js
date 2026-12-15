/* Alpine Ascents — Express server for local development and any Node host.
   On Netlify the same logic runs as Functions (netlify/functions); on Vercel as /api. */
import "dotenv/config";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleChat, handleNews, handleContact, chatStatus, RATE_LIMITED } from "./lib/core.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Only this folder is public. Server code, package.json and .env are never served.
const PUBLIC_DIR = path.join(__dirname, "public");
const PORT = Number(process.env.PORT || 3000);

export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const cdn = ["https://cdn.jsdelivr.net", "https://unpkg.com"];
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", ...cdn],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://cdn.jsdelivr.net", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      mediaSrc: ["'self'", "https://videos.pexels.com"],
      connectSrc: ["'self'", "https://api.open-meteo.com", "https://geocoding-api.open-meteo.com", "https://unpkg.com"],
      frameSrc: ["https://www.google.com", "https://maps.google.com"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(express.json({ limit: "20kb" }));

const limiter = (windowMs, limit) => rateLimit({
  windowMs, limit, standardHeaders: "draft-7", legacyHeaders: false,
  handler: (req, res) => res.status(429).json(RATE_LIMITED)
});

app.get("/api/health", (req, res) => res.json(chatStatus(process.env)));

app.post(["/api/chat", "/api/assistant"], limiter(15 * 60 * 1000, 30), async (req, res) => {
  const result = await handleChat(req.body, process.env);
  res.set("Cache-Control", "no-store").status(result.status).json(result.json);
});

app.get("/api/news", async (req, res) => {
  const result = await handleNews(String(req.query.topic || "all"));
  if (result.status === 200) res.set("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=1800");
  res.status(result.status).json(result.json);
});

app.post("/api/contact", limiter(60 * 60 * 1000, 8), async (req, res) => {
  const result = await handleContact(req.body, process.env);
  res.set("Cache-Control", "no-store").status(result.status).json(result.json);
});

app.use("/api", (req, res) => res.status(404).json({ error: "API route not found." }));

app.use(express.static(PUBLIC_DIR, {
  index: "index.html",
  dotfiles: "deny",
  maxAge: "1h",
  setHeaders(res, file) {
    if (file.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
  }
}));

app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, "404.html")));

app.use((error, req, res, next) => {
  if (error && error.type === "entity.parse.failed") return res.status(400).json({ code: "bad_request", error: "Invalid JSON." });
  if (error && error.type === "entity.too.large") return res.status(413).json({ code: "too_large", error: "Message too large." });
  console.error(error);
  res.status(500).json({ error: "Unexpected server error." });
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, () => {
    const s = chatStatus(process.env);
    console.log(`Alpine Ascents running at http://localhost:${PORT}`);
    console.log(`AI assistant: ${s.configured ? `configured (${s.model})` : "NOT configured — set OPENROUTER_API_KEY (site falls back to local answers)"}`);
  });
}

export default app;
