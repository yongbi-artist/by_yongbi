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
   ========================================================= */
import { EmailMessage } from "cloudflare:email";

const SITE = "https://yongbi.cloud";
const FROM = "noreply@yongbi.cloud";          // 보내는 사람 (yongbi.cloud 주소여야 Cloudflare 가 보내 줘요)
const LIMIT = { name: 60, email: 120, message: 5000 };

const cors = (origin) => ({
  "Access-Control-Allow-Origin": origin === SITE || origin === "https://www.yongbi.cloud" ? origin : SITE,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
    if (url.pathname !== "/send" || req.method !== "POST") return json(404, { error: "없는 주소예요" }, origin);
    if (origin !== SITE && origin !== "https://www.yongbi.cloud") return json(403, { error: "yongbi.cloud 에서만 보낼 수 있어요" }, origin);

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
