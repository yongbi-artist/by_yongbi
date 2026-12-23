/* =========================================================
   seo.js — 검색엔진(구글·네이버)과 링크 미리보기(카톡·SNS)를 위한 준비물
   배포할 때 deploy.js 가 불러서 써요. 블로그 화면 모양은 바꾸지 않아요.

   ① 글 본문을 HTML 안에 미리 넣기 (.prerender)
      블로그는 자바스크립트(app.js)로 화면을 그려요. 구글은 그걸 읽지만, 네이버 로봇은 잘 못 읽어요.
      그래서 주소마다 만드는 HTML 파일 안에 "같은 내용의 글자"를 미리 넣어 둬요.
      방문자 화면에서는 index.html 의 작은 스크립트가 이 글자를 숨기고, app.js 가 원래 화면을 그려요.
   ② 머리말 표시: 대표 주소(canonical), 링크 미리보기(og·twitter), 글 정보(JSON-LD)
   ③ sitemap.xml (사이트 글 목록표) · robots.txt (검색 로봇 안내문)

   안전: 글 HTML 은 허락한 것(제목·문단·목록·사진·링크)만 글자로 다시 만들고, 나머지 태그는 모두 버려요.
   ========================================================= */
const SITE = "https://yongbi.cloud";
const SITE_NAME = "yongbi.cloud";
// 카테고리 (2026-12-05): 관리자 "카테고리" 화면이 만드는 categories.js 를 그때그때 읽어요 (배포 중에 바뀐 것도 반영)
const fs = require("fs"), path = require("path"), vm = require("vm");
const CAT_FILE = path.join(__dirname, "..", "categories.js");
function catList() {
  try { return vm.runInNewContext(fs.readFileSync(CAT_FILE, "utf8") + ";CATEGORIES"); }
  catch { return ["music", "blog", "review", "video", "youtube"].map((id) => ({ id, name: id, layout: id === "youtube" ? "list" : "grid" })); }
}
const CATS_NOW = () => catList().map((c) => c.id);
const LABEL = (id) => (catList().find((c) => c.id === id) || {}).name || id;
// 수수료 링크 → 안내 문구 (블로그 app.js 의 affNotes 와 같은 문구)
const AFF_NOTES = [
  [/https:\/\/(link\.coupang\.com|coupa\.ng)\//i, "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."],
  [/https:\/\/brandconnect\.naver\.com\/affiliates\//i, "이 글에는 쇼핑 커넥트 상품이 포함되어 있으며, 상품 판매 시 크리에이터는 수수료를 받습니다."],
];

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const decode = (t) => String(t).replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");
const strip = (h) => decode(String(h).replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();

// 사이트 안 주소 → 전체 주소 (한글 주소는 %EB… 로 바꿔요)
const abs = (p) => SITE + "/" + String(p).replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
// 사진 주소: 바깥 주소(https://…)는 그대로, 내 사이트 파일이면 전체 주소로
const assetUrl = (src) => /^https?:\/\//.test(src) ? src : abs(src);
const safeHref = (h) => /^(https?:\/\/|mailto:)/i.test(h) ? h : /^\/?(main|assets)\//.test(h) ? abs(h) : "";

function youtubeId(u) {
  const m = String(u || "").match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*?&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : "";
}

// 글의 대표 사진 (블로그 app.js 의 thumbOf 와 같은 규칙: 대표 이미지 → 없으면 유튜브 썸네일)
function thumbOf(p) {
  if (p.image) return assetUrl(p.image);
  const yt = youtubeId(p.media);
  return yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : "";
}

// ---------- 글 HTML → 검색엔진용 깨끗한 HTML ----------
//   남기는 것: 제목(h2~h4), 문단, 목록 줄, 사진(src·alt), 링크, 유튜브 영상(→ 유튜브 링크)
function cleanBody(post) {
  const toks = [];
  const tok = (html) => `\u0002${toks.push(html) - 1}\u0002`;
  let s = post.html || "";
  if (!s && post.content) {
    // 예전 마크다운 글: 줄 단위 + [글자](주소) 링크 + ![](사진)
    s = String(post.content)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => `<img src="${src}" alt="${alt}">`)
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, h) => `<a href="${h}">${t}</a>`)
      .replace(/^#{1,3}\s+(.+)$/gm, "<h2>$1</h2>")
      .replace(/^[-*]\s+/gm, "")
      .replace(/\*\*|__|`/g, "")
      .split(/\n/).map((l) => `<p>${l}</p>`).join("");
  }
  s = s.replace(/<(script|style|template)[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<iframe[^>]*\ssrc="([^"]+)"[^>]*>[\s\S]*?<\/iframe>/gi, (m, src) => {
    const yt = youtubeId(src);
    return yt ? `\n${tok(`<a href="https://www.youtube.com/watch?v=${yt}">유튜브 영상 보기</a>`)}\n` : "\n";
  });
  s = s.replace(/<img\b[^>]*>/gi, (m) => {
    const src = (m.match(/\ssrc="([^"]+)"/) || [])[1];
    const alt = (m.match(/\salt="([^"]*)"/) || [])[1] || post.title;
    if (!src || !(/^https?:\/\//.test(src) || /^\/?assets\//.test(src))) return "";
    return `\n${tok(`<img src="${esc(assetUrl(src.replace(/^\//, "")))}" alt="${esc(decode(alt))}" loading="lazy">`)}\n`;
  });
  s = s.replace(/<a\b[^>]*\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (m, h, t) => {
    // 링크 카드는 제목·설명·사이트 이름이 <span> 여러 개라 사이를 띄우고, 안에 든 사진 표시(\u0002n\u0002)는 빼요
    const href = safeHref(decode(h)), text = strip(t.replace(/\u0002\d+\u0002/g, "").replace(/<\/span>/gi, " </span>"));
    if (!text) return "";
    return href ? tok(`<a href="${esc(href)}">${esc(text)}</a>`) : esc(text);
  });
  s = s.replace(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, l, t) => `\n${tok(`<h${l}>${esc(strip(t.replace(/\u0002\d+\u0002/g, "")))}</h${l}>`)}\n`);
  s = s.replace(/<\/(p|li|div|figcaption|blockquote|tr|summary|pre|h1|h5|h6)>|<br\s*\/?>/gi, "\n");
  const lines = s.split("\n").map((line) => {
    const parts = line.split(/(\u0002\d+\u0002)/);
    const html = parts.map((part) => {
      const m = part.match(/^\u0002(\d+)\u0002$/);
      return m ? toks[Number(m[1])] : esc(strip(part));
    }).join("").trim();
    if (!html) return "";
    if (/^<(h[2-4]|img)\b/.test(html) && parts.filter((p) => p.trim()).length === 1) return html;   // 제목·사진은 그대로
    return `<p>${html}</p>`;
  });
  return lines.filter(Boolean).join("\n");
}

// 요약 (2026-12-03): 사이드바 "요약"이 있으면 그것 → 비면 본문 앞부분(약 100자) → 본문도 없으면 소제목
//   app.js 의 sumOf 와 같은 규칙이에요 (둘을 같이 고쳐요)
const SUM_LEN = 100;
const bodyText = (p) => decode(cleanBody(p).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
// 요약용: 영상·사진·쿠팡 박스(figure)와 링크 카드는 빼고 글자만 ("유튜브 영상 보기" 같은 글이 요약이 되지 않게)
//   figure 안의 설명(figcaption) 글자는 남겨요 (설명 칸에 본문을 쓴 글도 있어요)
const textOnly = (p) => bodyText({ ...p, html: String(p.html || "")
  .replace(/<figure\b[\s\S]*?<\/figure>/gi, (f) => " " + ((f.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i) || [])[1] || "") + " ")
  .replace(/<a\b[^>]*class="[^"]*link-card[\s\S]*?<\/a>/gi, " ") });
function cut(t, n = SUM_LEN) {
  if (t.length <= n) return t;
  const s = t.slice(0, n), sp = s.lastIndexOf(" ");
  return (sp > n * 0.6 ? s.slice(0, sp) : s).replace(/[\s,.·:;—-]+$/, "") + "…";
}
const summaryOf = (p) => p.summary || cut(textOnly(p)) || p.excerpt || "";

const date = (d) => String(d || "").slice(0, 10);
const listItem = (p, slugs) => `<li><a href="${esc(abs("main/post/" + slugs[p.id]))}">${esc(p.title)}</a>${
  summaryOf(p) ? ` — ${esc(summaryOf(p))}` : ""} <time datetime="${esc(date(p.date))}">${esc(date(p.date))}</time></li>`;
const postList = (list, slugs) => list.length ? `<ul>\n${list.map((p) => listItem(p, slugs)).join("\n")}\n</ul>` : "<p>아직 글이 없어요.</p>";
const catNav = () => `<nav><ul>${CATS_NOW().map((c) => `<li><a href="${esc(abs("main/" + c))}">${esc(LABEL(c))}</a></li>`).join("")}<li><a href="${esc(abs("main/profile"))}">profile</a></li></ul></nav>`;

// ---------- 페이지별 내용 ----------
function bodies(POSTS, PROFILE, slugs) {
  const sorted = [...POSTS].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const out = {};
  out.main = `<h1>${SITE_NAME}</h1>\n<p>용비가 쓰는 글, 곡, 리뷰, 영상의 기록.</p>\n${catNav()}\n<h2>최근 글</h2>\n${postList(sorted, slugs)}`;
  for (const c of CATS_NOW())
    out[c] = `<h1>${esc(LABEL(c))}</h1>\n${catNav()}\n${postList(sorted.filter((p) => p.category === c), slugs)}`;

  const P = PROFILE || {};
  const personas = (P.personas || []).filter((r) => r.label);
  out.yongbi = `<h1>${esc(P.name || "yongbi")} 소개</h1>\n` + (personas.length
    ? personas.map((r) => `<section>\n<h2>${esc(r.label)}</h2>\n${r.photo ? `<img src="${esc(assetUrl(r.photo))}" alt="${esc((P.name || "yongbi") + " — " + r.label)}" loading="lazy">\n` : ""}${
        r.headline ? `<p>${esc(r.headline)}</p>\n` : ""}${r.bio ? `<p>${esc(r.bio)}</p>\n` : ""}${
        (r.history || []).length ? `<ol>${r.history.map((h) => `<li>${esc(h.when)} — ${esc(h.what)}</li>`).join("")}</ol>\n` : ""}${
        r.portfolio ? `<p><a href="${esc(assetUrl(r.portfolio))}">${esc(r.label)} 포트폴리오 (PDF)</a></p>\n` : ""}</section>`).join("\n")
    : `${P.headline ? `<p>${esc(P.headline)}</p>` : ""}\n${P.bio ? `<p>${esc(P.bio)}</p>` : ""}`) +
    ((P.interests || []).length ? `\n<h2>관심사</h2>\n<ul>${P.interests.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "") +
    `\n${catNav()}`;

  out.post = (p) => {
    const same = sorted.filter((x) => x.category === p.category && x !== p).slice(0, 10);
    // 대표 사진 · 대표 영상 (본문에 이미 같은 것이 있으면 빼요)
    let body = cleanBody(p);
    // 수수료 안내 문구: 쿠팡 → 쿠팡 문구, 네이버 쇼핑 커넥트 → 네이버 문구 (app.js 의 affNotes 와 같게)
    const affNotes = AFF_NOTES.filter(([re]) => re.test(p.html || p.content || "")).map(([, text]) => text);
    if (affNotes.length) body = `<p>${affNotes.join("<br>")}</p>\n` + body;
    const yt = youtubeId(p.media);
    if (yt && !body.includes(`v=${yt}`)) body = `<p><a href="https://www.youtube.com/watch?v=${yt}">유튜브 영상 보기</a></p>\n` + body;
    if (p.image && !body.includes(esc(assetUrl(p.image)))) body = `<img src="${esc(assetUrl(p.image))}" alt="${esc(p.title)}" loading="lazy">\n` + body;
    return `<article>
<p><a href="${esc(abs("main/" + p.category))}">${esc(LABEL(p.category))}</a> <time datetime="${esc(date(p.date))}">${esc(date(p.date))}</time></p>
<h1>${esc(p.title)}</h1>
${p.excerpt ? `<p>${esc(p.excerpt)}</p>\n` : ""}${body}
${(p.tags || []).length ? `<ul>${p.tags.map((t) => `<li><a href="${esc(abs("main/tag/" + t))}">#${esc(t)}</a></li>`).join("")}</ul>` : ""}
</article>
${same.length ? `<h2>${esc(LABEL(p.category))} 다른 글</h2>\n${postList(same, slugs)}` : ""}`;
  };
  out.tag = (t) => `<h1>#${esc(t)}</h1>\n${postList(sorted.filter((p) => (p.tags || []).includes(t)), slugs)}`;
  return out;
}

// ---------- <head> 에 넣을 표시들 ----------
//   o = { url, title, desc, image, type: "website" | "article", post, noindex }
function headTags(o) {
  const t = [];
  if (o.noindex) t.push(`<meta name="robots" content="noindex">`);
  else t.push(`<link rel="canonical" href="${esc(o.url)}">`);
  t.push(`<meta property="og:site_name" content="${SITE_NAME}">`, `<meta property="og:locale" content="ko_KR">`,
    `<meta property="og:type" content="${o.type || "website"}">`, `<meta property="og:title" content="${esc(o.title)}">`,
    `<meta property="og:url" content="${esc(o.url)}">`);
  if (o.desc) t.push(`<meta property="og:description" content="${esc(o.desc)}">`);
  if (o.image) t.push(`<meta property="og:image" content="${esc(o.image)}">`);
  t.push(`<meta name="twitter:card" content="${o.image ? "summary_large_image" : "summary"}">`);
  // 메인: 사이트 이름·운영자 정보 (2026-12-23) → 검색 결과에 사이트 이름이 제대로 나오게
  if (o.home) {
    const ld = [
      { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: abs("main"), inLanguage: "ko" },
      { "@context": "https://schema.org", "@type": "Person", name: "yongbi", url: abs("main/profile"), ...(o.image ? { image: o.image } : {}) },
    ];
    t.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`);
  }
  if (o.post) {
    const p = o.post;
    const ld = { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, datePublished: date(p.date),
      url: o.url, mainEntityOfPage: o.url, author: { "@type": "Person", name: "yongbi" }, publisher: { "@type": "Person", name: "yongbi" } };
    if (o.desc) ld.description = o.desc;
    if (o.image) ld.image = o.image;
    if ((p.tags || []).length) ld.keywords = p.tags.join(", ");
    // </script> 같은 글자가 JSON 안에 있어도 스크립트가 끊기지 않게 < 를 \u003c 로
    t.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`);
    t.push(`<meta property="article:published_time" content="${esc(date(p.date))}">`);
  }
  return t.map((x) => "    " + x).join("\n");
}

// ---------- sitemap.xml · robots.txt ----------
function sitemap(POSTS, slugs) {
  const latest = (list) => list.map((p) => date(p.date)).sort().pop();
  const rows = [
    { loc: abs("main"), lastmod: latest(POSTS), pri: "1.0" },
    { loc: abs("main/profile"), pri: "0.6" },
    ...CATS_NOW().filter((c) => POSTS.some((p) => p.category === c))
      .map((c) => ({ loc: abs("main/" + c), lastmod: latest(POSTS.filter((p) => p.category === c)), pri: "0.7" })),
    ...POSTS.map((p) => ({ loc: abs("main/post/" + slugs[p.id]), lastmod: date(p.date), pri: "0.8" })),
    { loc: abs("main/contact"), pri: "0.3" }, { loc: abs("main/privacy"), pri: "0.2" },   // 애드센스 심사용 기본 페이지 (2026-12-23)
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows.map((r) => `  <url><loc>${esc(r.loc)}</loc>${r.lastmod ? `<lastmod>${r.lastmod}</lastmod>` : ""}<priority>${r.pri}</priority></url>`).join("\n")}
</urlset>
`;
}
// RSS: 최신 글 20개 (제목 · 주소 · 요약 · 날짜). 네이버 서치어드바이저 "RSS 제출"용
function rss(POSTS, slugs) {
  const list = [...POSTS].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 20);
  const rfc = (d) => new Date(date(d) + "T09:00:00+09:00").toUTCString();   // 날짜만 있어서 한국 시간 오전 9시로
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${SITE_NAME}</title>
  <link>${abs("main")}</link>
  <description>용비가 쓰는 글, 곡, 리뷰, 영상의 기록.</description>
  <language>ko</language>
${list.map((p) => {
    const url = abs("main/post/" + slugs[p.id]);
    const text = bodyText(p).slice(0, 300);   // decode: & 가 두 번 바뀌지 않게
    return `  <item>
    <title>${esc(p.title)}</title>
    <link>${esc(url)}</link>
    <guid isPermaLink="true">${esc(url)}</guid>
    <description>${esc([p.summary, text || p.excerpt].filter(Boolean).join(" — "))}</description>
    <category>${esc(LABEL(p.category))}</category>
    <pubDate>${rfc(p.date)}</pubDate>
  </item>`;
  }).join("\n")}
</channel>
</rss>
`;
}
// 다음(Daum) 웹마스터도구 소유확인 줄 (2026-12-02) — 공개해도 되는 표시, 지우면 확인이 풀려요
const DAUM_VERIFY = "#DaumWebMasterTool:435dc7e405fe7579c56d1d5862b6524ded549fb399f45efa902c819d5370e452:oW+yrwCS+9DULdsqgYwCxw==";
const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n\n${DAUM_VERIFY}\n`;

module.exports = { SITE, abs, catList, thumbOf, youtubeId, assetUrl, bodies, summaryOf, headTags, sitemap, rss, robots, cleanBody };
