/* =========================================================
   contact.js — 블로그 문의 양식(/main/contact)을 받아 운영자 메일함으로 보내는 Cloudflare Worker (2026-12-17)
   주소: https://contact.yongbi.cloud/send  (올리기: node admin/deploy-contact.js)

   봇 막기 (세 겹)
   ① Cloudflare Turnstile: 블로그 양식이 받은 통과표(token)를 Cloudflare 에 다시 물어봐요. 표는 한 번만 쓸 수 있어요
   ② 숨은 칸(website): 사람 눈엔 안 보여서 사람은 비워 두고, 칸을 다 채우는 봇만 채워요 → 채워져 있으면 조용히 버려요
   ③ yongbi.cloud 에서 온 요청만 받아요 (Origin 확인)

   필요한 연결(bindings) — deploy-contact.js 가 넣어요
   MAIL             : Cloudflare 이메일 보내기 (받는 사람 = contact@yongbi.cloud 가 넘겨주는 운영자 메일함, Email Routing 에 확인된 주소)
   TURNSTILE_SECRET : Turnstile 비밀 열쇠 (.env 에만 있고 화면·깃허브에는 안 올라가요)
   STATS            : 방문 세기 저장소 (Durable Object, 아래 Stats)
   STATS_KEY        : 관리자 서버만 통계를 읽을 수 있게 하는 열쇠 (.env 에만 있어요)

   방문 세기 (2026-12-17 추가) — 관리자 "통계" 페이지용
   POST /pv    블로그(app.js countView)가 페이지를 볼 때마다 보내요: { p: 페이지 이름, v: 첫 페이지면 1, r: 들어온 사이트 이름 }
               저장하는 것 = 날짜(한국 시간)·페이지·유입 경로 종류·횟수뿐. IP·쿠키·브라우저 정보는 저장하지 않아요
               (2026-12-17 추가) 방문(첫 페이지)마다 ① 대략적인 지역: Cloudflare 가 IP 로 짐작한 나라·시도·도시 이름만(IP 는 안 남김)
               ② 검색어 k: 네이버·다음처럼 검색 사이트가 주소에 검색어를 넘겨줄 때만 (구글은 안 넘겨줘요 → 서치콘솔로 봐요)
   GET  /stats?days=90   관리자 서버만 (Authorization: Bearer STATS_KEY)
   ========================================================= */
import { EmailMessage } from "cloudflare:email";
import { DurableObject } from "cloudflare:workers";

// ---------- 방문 세기 저장소 (SQLite 가 들어 있는 Durable Object, 무료 요금제에서 쓸 수 있어요) ----------
const KEEP_DAYS = 400;                                   // 이보다 오래된 기록은 지워요
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600_000).toISOString().slice(0, 10);
export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS views (d TEXT, p TEXT, n INTEGER, PRIMARY KEY (d, p));
      CREATE TABLE IF NOT EXISTS visits (d TEXT, s TEXT, p TEXT, n INTEGER, PRIMARY KEY (d, s, p));
      CREATE TABLE IF NOT EXISTS geo (d TEXT, c TEXT, r TEXT, t TEXT, n INTEGER, PRIMARY KEY (d, c, r, t));
      CREATE TABLE IF NOT EXISTS kw (d TEXT, s TEXT, q TEXT, n INTEGER, PRIMARY KEY (d, s, q));`);
  }
  // p 페이지 · s 유입 종류(방문일 때만) · g 지역 {c 나라, r 시도, t 도시} · k 검색어
  hit(p, s, g, k) {
    const d = kstDay();
    this.sql.exec("INSERT INTO views VALUES (?, ?, 1) ON CONFLICT (d, p) DO UPDATE SET n = n + 1", d, p);
    if (s) this.sql.exec("INSERT INTO visits VALUES (?, ?, ?, 1) ON CONFLICT (d, s, p) DO UPDATE SET n = n + 1", d, s, p);
    if (s && g) this.sql.exec("INSERT INTO geo VALUES (?, ?, ?, ?, 1) ON CONFLICT (d, c, r, t) DO UPDATE SET n = n + 1", d, g.c, g.r, g.t);
    if (s && k) this.sql.exec("INSERT INTO kw VALUES (?, ?, ?, 1) ON CONFLICT (d, s, q) DO UPDATE SET n = n + 1", d, s, k);
    if (Math.random() < 0.01) {
      const old = kstDay(Date.now() - KEEP_DAYS * 86400_000);
      for (const t of ["views", "visits", "geo", "kw"]) this.sql.exec(`DELETE FROM ${t} WHERE d < ?`, old);
    }
  }
  read(since) {
    return {
      views: this.sql.exec("SELECT d, p, n FROM views WHERE d >= ? ORDER BY d", since).toArray(),
      visits: this.sql.exec("SELECT d, s, p, n FROM visits WHERE d >= ? ORDER BY d", since).toArray(),
      geo: this.sql.exec("SELECT d, c, r, t, n FROM geo WHERE d >= ? ORDER BY d", since).toArray(),
      kw: this.sql.exec("SELECT d, s, q, n FROM kw WHERE d >= ? ORDER BY d", since).toArray(),
    };
  }
}

// 들어온 사이트 이름 → 유입 경로 종류. 모르는 사이트는 "ref:사이트이름" 으로 남겨요 (관리자에서 "기타" 안에 보여 줌)
function source(host) {
  host = String(host || "").toLowerCase().slice(0, 80);
  if (!host || /(^|\.)yongbi\.cloud$/.test(host)) return "direct";
  if (/(^|\.)google\.[a-z.]+$|googlequicksearchbox/.test(host)) return "google";
  if (/(^|\.)naver\.(com|me)$|nhn\.android|naver\.search/.test(host)) return "naver";
  if (/(^|\.)(daum\.net|kakao\.com)$/.test(host)) return "daum";
  if (/(^|\.)bing\.com$/.test(host)) return "bing";
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return "youtube";
  if (/(^|\.)(instagram\.com|facebook\.com|threads\.net|threads\.com|x\.com|t\.co|twitter\.com|tiktok\.com|linkedin\.com)$|lnkd\.in$/.test(host)) return "sns";
  return /^[a-z0-9.-]+$/.test(host) ? "ref:" + host : "other";
}
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|python|curl|wget/i;

const SITE = "https://yongbi.cloud";
const FROM = "noreply@yongbi.cloud";          // 보내는 사람 (yongbi.cloud 주소여야 Cloudflare 가 보내 줘요)
const LIMIT = { name: 60, email: 120, message: 5000 };

const cors = (origin) => ({
  "Access-Control-Allow-Origin": origin === SITE || origin === "https://www.yongbi.cloud" ? origin : SITE,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin",
});
const json = (status, body, origin) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) } });

// 메일 머리·본문은 한글이 깨지지 않게 UTF-8 + base64 로
const b64 = (s) => { const bytes = new TextEncoder().encode(s); let bin = ""; for (const b of bytes) bin += String.fromCharCode(b); return btoa(bin); };
const word = (s) => `=?UTF-8?B?${b64(s)}?=`;
const wrap76 = (s) => s.replace(/.{1,76}/g, "$&\r\n");
const oneLine = (s) => String(s || "").replace(/[\r\n]+/g, " ").trim();

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (url.pathname === "/pv") return countView(req, env, origin);
    if (url.pathname === "/stats") return readStats(req, env, url);
    if (url.pathname !== "/send" || req.method !== "POST") return json(404, { error: "없는 주소예요" }, origin);
    if (origin !== SITE && origin !== "https://www.yongbi.cloud") return json(403, { error: "yongbi.cloud 에서만 보낼 수 있어요" }, origin);

    // 도배 막기 (2026-12-21): 같은 사람(IP)이 1분에 3번 넘게 보내면 잠시 막아요. IP 는 세는 데만 쓰고 저장하지 않아요
    if (await tooMany(env.SEND_LIMIT, req)) return json(429, { error: "너무 자주 보냈어요. 1분 뒤에 다시 보내 주세요" }, origin);
    if (Number(req.headers.get("Content-Length") || 0) > 40_000) return json(413, { error: "내용이 너무 길어요" }, origin);

    let d;
    try { d = await req.json(); } catch { return json(400, { error: "내용을 읽지 못했어요" }, origin); }
    const name = oneLine(d.name).slice(0, LIMIT.name);
    const email = oneLine(d.email).slice(0, LIMIT.email);
    const message = String(d.message || "").replace(/\r\n?/g, "\n").trim().slice(0, LIMIT.message);

    // ② 숨은 칸이 채워졌으면 봇 → 보낸 척만 하고 버려요 (봇이 다른 방법을 찾지 않게)
    if (String(d.website || "").trim()) return json(200, { ok: true }, origin);
    if (!name || !message) return json(400, { error: "이름과 내용을 적어 주세요" }, origin);
    // 메일 머리를 깨뜨리는 기호(<>,;" 등)가 든 주소는 안 받아요
    if (!/^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\]+$/.test(email)) return json(400, { error: "답장 받을 이메일 주소를 확인해 주세요" }, origin);

    // ① Turnstile 확인
    const form = new FormData();
    form.append("secret", env.TURNSTILE_SECRET || "");
    form.append("response", String(d.token || ""));
    const ip = req.headers.get("CF-Connecting-IP");
    if (ip) form.append("remoteip", ip);
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form })
      .then((r) => r.json()).catch(() => ({ success: false }));
    if (!check.success || !/^(www\.)?yongbi\.cloud$/.test(check.hostname || ""))
      return json(403, { error: "로봇 확인을 통과하지 못했어요. 새로고침한 뒤 다시 보내 주세요" }, origin);

    // 메일 만들기 (답장 = 문의한 사람에게 바로 가게 Reply-To)
    const sentAt = new Date();
    const text = `yongbi.cloud 문의 양식으로 온 메일이에요.\n\n이름: ${name}\n이메일: ${email}\n보낸 시각: ${sentAt.toISOString()}\n\n---\n${message}\n---\n\n이 메일에 "답장"하면 ${email} 로 가요.`;
    const raw = [
      `From: ${word("yongbi.cloud 문의")} <${FROM}>`,
      `To: <${env.MAIL_TO}>`,
      `Reply-To: ${word(name)} <${email}>`,
      `Subject: ${word(`[yongbi.cloud 문의] ${name}`)}`,
      `Date: ${sentAt.toUTCString()}`,
      `Message-ID: <${crypto.randomUUID()}@yongbi.cloud>`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      wrap76(b64(text)),
    ].join("\r\n");
    try {
      await env.MAIL.send(new EmailMessage(FROM, env.MAIL_TO, raw));
    } catch (e) {
      return json(502, { error: "메일을 보내지 못했어요. 잠시 뒤 다시 보내 주세요" }, origin);
    }
    return json(200, { ok: true }, origin);
  },
};

// 같은 IP 가 너무 자주 보내는지 (Cloudflare 의 횟수 제한 기능, deploy-contact.js 가 연결). 제한 기능이 고장 나도 문의는 받아요
async function tooMany(limit, req) {
  if (!limit) return false;
  try { return !(await limit.limit({ key: req.headers.get("CF-Connecting-IP") || "?" })).success; } catch { return false; }
}

// ---------- 방문 세기 ----------
const statsBox = (env) => env.STATS.get(env.STATS.idFromName("yongbi.cloud"));

async function countView(req, env, origin) {
  const ok = new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(404, { error: "없는 주소예요" }, origin);
  if (origin !== SITE && origin !== "https://www.yongbi.cloud") return ok;      // 다른 사이트에서 온 건 조용히 버려요
  if (BOT_UA.test(req.headers.get("User-Agent") || "")) return ok;
  if (await tooMany(env.PV_LIMIT, req)) return ok;                              // 1분에 60번 넘게 보내면 더 안 세요 (숫자 부풀리기 막기)
  let d;
  try { d = JSON.parse((await req.text()).slice(0, 600)); } catch { return ok; }
  const p = String(d.p || "");
  if (!/^[^\s<>"'`\\]{1,120}$/.test(p)) return ok;
  const s = d.v ? source(d.r) : "";
  // 지역: Cloudflare 가 IP 로 짐작한 이름만 남겨요 (IP 자체는 어디에도 남기지 않아요)
  const clean = (x) => String(x || "").replace(/[\u0000-\u001f<>"'`\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  const cf = req.cf || {};
  const tp = p.startsWith("test:") ? "test:" : "";      // 점검용 기록 표시 (관리자 서버가 빼고 보여 줘요)
  const g = s ? { c: /^[A-Z]{2}$/.test(cf.country || "") ? cf.country : "??", r: tp + clean(cf.region), t: clean(cf.city) } : null;
  const k = s && d.k ? tp + clean(d.k) : "";
  await statsBox(env).hit(p, s, g, k);
  return ok;
}

async function readStats(req, env, url) {
  const key = env.STATS_KEY || "";
  const got = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/, "");
  const a = new TextEncoder().encode(got), b = new TextEncoder().encode(key);
  const same = key.length >= 20 && a.length === b.length && crypto.subtle.timingSafeEqual(a, b);   // 걸린 시간으로 열쇠를 짐작하지 못하게
  if (!same) return new Response(JSON.stringify({ error: "열쇠가 맞지 않아요" }), { status: 401, headers: { "Content-Type": "application/json; charset=utf-8" } });
  const days = Math.min(KEEP_DAYS, Math.max(1, Number(url.searchParams.get("days")) || 90));
  const data = await statsBox(env).read(kstDay(Date.now() - (days - 1) * 86400_000));
  return new Response(JSON.stringify({ today: kstDay(), ...data }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
