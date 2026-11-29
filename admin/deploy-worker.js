/* =========================================================
   deploy-worker.js — 검색어 모으는 서버(worker/search-stats.js)를 Cloudflare 에 올리기
   실행: node admin/deploy-worker.js
   하는 일
   ① KV 저장소 "by_yongbi_search" 가 없으면 만들기 (검색어·횟수 보관함)
   ② Worker "by-yongbi-search-stats" 올리기 (KV 를 SEARCH_KV 라는 이름으로 연결)
   ③ 주소 stats.yongbi.cloud 를 이 Worker 에 연결
   토큰: .env 의 CLOUDFLARE_API_TOKEN (토큰 값은 화면에 출력하지 않아요)
   필요한 권한: 계정 > Workers 스크립트(편집), Workers KV 저장소(편집) / 영역 > Workers 경로(편집), DNS(편집)
   ========================================================= */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ZONE = "yongbi.cloud";
const HOST = "stats.yongbi.cloud";
const SCRIPT = "by-yongbi-search-stats";
const KV_TITLE = "by_yongbi_search";

const env = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
);
const TOKEN = env.CLOUDFLARE_API_TOKEN;
if (!TOKEN) { console.log("  .env 에 CLOUDFLARE_API_TOKEN 이 없어요"); process.exit(1); }

async function cf(p, opts = {}) {
  const res = await fetch("https://api.cloudflare.com/client/v4" + p, { ...opts, headers: { Authorization: "Bearer " + TOKEN, ...(opts.headers || {}) } });
  const data = await res.json().catch(() => ({ success: false, errors: [{ message: "응답을 읽지 못했어요" }] }));
  if (!data.success) {
    const msg = (data.errors || []).map((e) => `${e.code || ""} ${e.message}`).join(", ");
    const err = new Error(msg); err.code = (data.errors || [])[0]?.code; throw err;
  }
  return data.result;
}

(async () => {
  try {
    console.log("  ① 도메인 정보 확인 중…");
    const [zone] = await cf(`/zones?name=${ZONE}`);
    const acc = zone.account.id;

    console.log("  ② 검색어 보관함(KV) 준비 중…");
    const spaces = await cf(`/accounts/${acc}/storage/kv/namespaces?per_page=100`);
    let kv = spaces.find((n) => n.title === KV_TITLE);
    if (!kv) kv = await cf(`/accounts/${acc}/storage/kv/namespaces`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: KV_TITLE }) });

    console.log("  ③ Worker 올리는 중…");
    const code = fs.readFileSync(path.join(ROOT, "worker", "search-stats.js"), "utf8");
    const form = new FormData();
    form.append("metadata", new Blob([JSON.stringify({
      main_module: "search-stats.js",
      compatibility_date: "2026-11-01",
      bindings: [{ type: "kv_namespace", name: "SEARCH_KV", namespace_id: kv.id }],
    })], { type: "application/json" }));
    form.append("search-stats.js", new Blob([code], { type: "application/javascript+module" }), "search-stats.js");
    await cf(`/accounts/${acc}/workers/scripts/${SCRIPT}`, { method: "PUT", body: form });

    console.log(`  ④ 주소 ${HOST} 연결 중…`);
    await cf(`/accounts/${acc}/workers/domains`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hostname: HOST, service: SCRIPT, zone_id: zone.id, environment: "production" }),
    });

    console.log(`  완료! https://${HOST}/keywords 에서 모인 검색어를 볼 수 있어요 (처음엔 1~2분 걸릴 수 있어요)`);
  } catch (e) {
    console.log("  [!] 실패: " + e.message);
    if (["10000", 10000, "9109", 9109].includes(e.code) || /auth/i.test(e.message))
      console.log("      → 토큰 권한이 부족해요. Cloudflare 대시보드 > 내 프로필 > API 토큰에서 이 토큰에\n" +
        "        계정: Workers 스크립트(편집), Workers KV 저장소(편집) / 영역: Workers 경로(편집) 권한을 더해 주세요.");
    process.exit(1);
  }
})();
