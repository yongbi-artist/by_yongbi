/* =========================================================
   deploy-contact.js — 문의 양식 Worker(worker/contact.js)를 Cloudflare 에 올리기 (2026-12-17)
   실행: node admin/deploy-contact.js
   하는 일
   ① contact@yongbi.cloud 가 메일을 넘겨주는 운영자 메일함을 Email Routing 규칙에서 찾기 (그 주소로만 보낼 수 있게 묶어요)
   ② Worker "by-yongbi-contact" 올리기 (메일 보내기 MAIL + Turnstile 비밀 열쇠 + 받는 주소)
   ③ 주소 contact.yongbi.cloud 를 이 Worker 에 연결
   ⑤ (2026-12-17) 방문 세기 저장소(Durable Object "Stats") + 통계 읽기 열쇠 STATS_KEY 연결.
      STATS_KEY 가 .env 에 없으면 새로 만들어 .env 맨 아래에 한 줄 덧붙여요 (다른 줄은 건드리지 않아요)
   .env 에 필요한 것: CLOUDFLARE_API_TOKEN, TURNSTILE_SECRET (값은 화면에 출력하지 않아요)
   토큰 권한: 계정 > Workers 스크립트(편집) / 영역 > Workers 경로(편집), DNS(편집), 이메일 라우팅 규칙(읽기)
   ========================================================= */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const ZONE = "yongbi.cloud";
const HOST = "contact.yongbi.cloud";
const SCRIPT = "by-yongbi-contact";
const ROUTE_ADDR = "contact@yongbi.cloud";   // 이 주소가 넘겨주는 메일함으로 문의를 보내요

const env = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }),
);
const TOKEN = env.CLOUDFLARE_API_TOKEN;
if (!TOKEN) { console.log("  .env 에 CLOUDFLARE_API_TOKEN 이 없어요"); process.exit(1); }
if (!env.STATS_KEY) {
  env.STATS_KEY = crypto.randomBytes(32).toString("hex");
  const file = path.join(ROOT, ".env");
  const cur = fs.readFileSync(file, "utf8");
  fs.appendFileSync(file, (cur.endsWith("\n") || !cur ? "" : "\n") + "STATS_KEY=" + env.STATS_KEY + "\n");
  console.log("  .env 에 통계 열쇠(STATS_KEY)를 새로 덧붙였어요 (값은 화면에 안 보여요)");
}
if (!env.TURNSTILE_SECRET) { console.log("  .env 에 TURNSTILE_SECRET 이 없어요 (Turnstile 비밀 키를 한 줄 넣어 주세요)"); process.exit(1); }

async function cf(p, opts = {}) {
  const res = await fetch("https://api.cloudflare.com/client/v4" + p, { ...opts, headers: { Authorization: "Bearer " + TOKEN, ...(opts.headers || {}) } });
  const data = await res.json().catch(() => ({ success: false, errors: [{ message: "응답을 읽지 못했어요" }] }));
  if (!data.success) {
    const msg = (data.errors || []).map((e) => `${e.code || ""} ${e.message}`).join(", ");
    const err = new Error(msg); err.code = (data.errors || [])[0]?.code; err.where = p; throw err;
  }
  return data.result;
}

(async () => {
  try {
    console.log("  ① 도메인 정보 확인 중…");
    const [zone] = await cf(`/zones?name=${ZONE}`);
    const acc = zone.account.id;

    console.log(`  ② ${ROUTE_ADDR} 가 넘겨주는 메일함 찾는 중…`);
    const rules = await cf(`/zones/${zone.id}/email/routing/rules?per_page=50`);
    const rule = rules.find((r) => r.enabled && (r.matchers || []).some((m) => m.type === "literal" && String(m.value).toLowerCase() === ROUTE_ADDR));
    const to = rule && (rule.actions || []).find((a) => a.type === "forward")?.value?.[0];
    if (!to) { console.log(`  [!] Email Routing 에서 ${ROUTE_ADDR} 를 메일함으로 넘겨주는 규칙을 못 찾았어요`); process.exit(1); }
    console.log("      찾았어요 (주소는 화면에 안 보여요)");

    console.log("  ③ Worker 올리는 중…");
    // 방문 세기 저장소는 처음 한 번만 "새로 만들기(migration)" 를 보내요. 이미 만들었으면(v1) 그대로 둬요
    const scripts = await cf(`/accounts/${acc}/workers/scripts`);
    const tag = (scripts.find((x) => x.id === SCRIPT) || {}).migration_tag || "";
    const code = fs.readFileSync(path.join(ROOT, "worker", "contact.js"), "utf8");
    const form = new FormData();
    form.append("metadata", new Blob([JSON.stringify({
      main_module: "contact.js",
      compatibility_date: "2026-11-01",
      bindings: [
        { type: "send_email", name: "MAIL", destination_address: to },
        { type: "secret_text", name: "TURNSTILE_SECRET", text: env.TURNSTILE_SECRET },
        { type: "plain_text", name: "MAIL_TO", text: to },
        { type: "durable_object_namespace", name: "STATS", class_name: "Stats" },
        { type: "secret_text", name: "STATS_KEY", text: env.STATS_KEY },
        // 도배 막기 (2026-12-21): 같은 IP 에서 1분에 문의 3번, 방문 기록 60번까지
        { type: "ratelimit", name: "SEND_LIMIT", namespace_id: "1001", simple: { limit: 3, period: 60 } },
        { type: "ratelimit", name: "PV_LIMIT", namespace_id: "1002", simple: { limit: 60, period: 60 } },
      ],
      ...(tag ? {} : { migrations: { new_tag: "v1", new_sqlite_classes: ["Stats"] } }),
    })], { type: "application/json" }));
    form.append("contact.js", new Blob([code], { type: "application/javascript+module" }), "contact.js");
    await cf(`/accounts/${acc}/workers/scripts/${SCRIPT}`, { method: "PUT", body: form });

    console.log(`  ④ 주소 ${HOST} 연결 중…`);
    await cf(`/accounts/${acc}/workers/domains`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hostname: HOST, service: SCRIPT, zone_id: zone.id, environment: "production" }),
    });
    console.log(`  완료! 블로그 /main/contact 양식이 https://${HOST}/send 로 보내요 (처음엔 1~2분 걸릴 수 있어요)`);
    console.log(`        방문 세기: https://${HOST}/pv · 통계 읽기: https://${HOST}/stats (열쇠 필요)`);
  } catch (e) {
    console.log("  [!] 실패: " + e.message + (e.where ? `  (${e.where.split("?")[0].replace(/[0-9a-f]{32}/g, "…")})` : ""));
    if (["10000", 10000, "9109", 9109].includes(e.code) || /auth/i.test(e.message))
      console.log("      → 토큰 권한이 부족해요. Cloudflare 대시보드 > 내 프로필 > API 토큰에서 이 토큰에\n" +
        "        계정: Workers 스크립트(편집) / 영역: Workers 경로(편집), DNS(편집), 이메일 라우팅 규칙(읽기) 권한을 더해 주세요.");
    process.exit(1);
  }
})();
