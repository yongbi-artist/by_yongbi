/* =========================================================
   search-stats.js — 블로그 검색어를 모으는 작은 서버 (Cloudflare Worker)
   주소: https://stats.yongbi.cloud
   - POST /search   { "q": "검색어" }  → 그 검색어 횟수 +1 (KV 저장소에 보관)
   - GET  /keywords                     → 많이 찾은 검색어 목록 [{ q, n }] (많은 순)
   블로그(app.js)는 이 목록에서 "해시태그와 같거나 비슷한 검색어"만 골라 사이드바에 보여 줘요.
   개인 정보(IP·접속 기록)는 저장하지 않고, 검색어와 횟수만 저장해요.
   배포: node admin/deploy-worker.js
   ========================================================= */

// 이 주소에서 온 요청만 받아요 (다른 사이트가 검색어를 마구 넣지 못하게)
const ORIGINS = ["https://yongbi.cloud", "http://localhost:3000"];

// 검색어 정리: 앞뒤 공백·# 빼기, 소문자, 공백 하나로, 최대 40자
function normalize(q) {
  return String(q || "").replace(/^#+/, "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40);
}

function json(data, headers, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    // 검색어 하나 기록
    if (url.pathname === "/search" && req.method === "POST") {
      if (!ORIGINS.includes(origin)) return json({ ok: false }, cors, 403);
      let q = "";
      try { q = (await req.json()).q; } catch { /* 형식이 틀리면 무시 */ }
      q = normalize(q);
      if (q.length < 2) return json({ ok: false }, cors, 400);
      const key = "q:" + q;
      const n = parseInt((await env.SEARCH_KV.get(key)) || "0", 10) + 1;
      // metadata 에도 횟수를 같이 적어 두면, 목록을 볼 때 하나씩 다시 읽지 않아도 돼요
      await env.SEARCH_KV.put(key, String(n), { metadata: { n } });
      return json({ ok: true }, cors);
    }

    // 많이 찾은 검색어 목록
    if (url.pathname === "/keywords" && req.method === "GET") {
      const out = [];
      let cursor;
      do {
        const r = await env.SEARCH_KV.list({ prefix: "q:", cursor });
        for (const k of r.keys) out.push({ q: k.name.slice(2), n: (k.metadata && k.metadata.n) || 1 });
        cursor = r.list_complete ? null : r.cursor;
      } while (cursor && out.length < 5000);
      out.sort((a, b) => b.n - a.n);
      // 5분 동안은 같은 목록을 재사용해도 돼요 (Cloudflare 무료 사용량 아끼기)
      return json(out.slice(0, 500), { ...cors, "Cache-Control": "public, max-age=300" });
    }

    return json({ error: "not found" }, cors, 404);
  },
};
