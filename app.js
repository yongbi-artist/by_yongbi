/* =========================================================
   app.js — 화면을 그리는 JavaScript
   흐름: 주소(/main/music 등) 확인 → 맞는 글 고르기 → HTML 만들어 화면에 넣기
   ========================================================= */

// 스크립트가 돌고 있다는 표시 (CSS 에서 .js 로 써요: 흐르는 띠의 제목 숨기기 등)
document.documentElement.classList.add("js");

// [관리자 미리보기] 관리자 글쓰기의 "미리보기" 버튼이 /index.html?preview=1 을 작은 창(iframe)으로 열어요.
//   저장하지 않은 글 내용을 브라우저 칸(localStorage)에서 꺼내, 글 목록에 끼워 넣고 그 글 페이지만 그려요.
const PREVIEW = (() => {
  if (!new URLSearchParams(location.search).has("preview")) return null;
  try { return JSON.parse(localStorage.getItem("by_yongbi:preview") || "null"); } catch { return null; }
})();
if (PREVIEW) {
  const i = POSTS.findIndex((p) => p.id === PREVIEW.id);
  i >= 0 ? POSTS.splice(i, 1, PREVIEW) : POSTS.push(PREVIEW);
}

// ① 글을 최신 날짜순으로 정렬 (b와 a를 비교 → 큰 날짜가 앞으로)
const sorted = [...POSTS].sort((a, b) => b.date.localeCompare(a.date));

// [글 고정] 관리자 글 목록에서 "고정"한 글은 맨 위에, 고정한 순서대로 (pinned = 고정한 시각, 작을수록 먼저)
//   쓰는 곳: 메인 카테고리 줄, 카테고리 페이지, youtube 목록 (메인 맨 위 대표 글은 고정과 상관없이 가장 최신 글)
const pinValue = (p) => (p.pinned === true ? 1 : Number(p.pinned) || 0);
const pinFirst = (list) => [...list].sort((a, b) =>
  (pinValue(a) || Number.MAX_SAFE_INTEGER) - (pinValue(b) || Number.MAX_SAFE_INTEGER) || b.date.localeCompare(a.date));

// [주소] 글 주소는 제목으로 만들어요: main/post/글-제목 (규칙은 slug.js)
const SLUGS = Slug.map(POSTS);
const postHref = (p) => (SLUGS.pages[p.id] ? "main/" + SLUGS.pages[p.id] : "main/post/" + encodeURIComponent(SLUGS[p.id]));   // about 글 = main/about (slug.js)

// 화면에서 자주 쓸 요소를 미리 찾아두기
const view = document.querySelector("#view");
const searchInput = document.querySelector("#search");

// 카테고리 (2026-12-05): 관리자 "카테고리" 화면에서 고친 목록(categories.js 의 CATEGORIES)을 읽어요
//   id = 주소 이름(main/<id>) · name = 화면에 보일 이름 · layout "grid"(사진 상자) / "list"(youtube 같은 영상 목록) · home = 메인 줄에 보이기
const CATS = typeof CATEGORIES !== "undefined" && CATEGORIES.length ? CATEGORIES : [
  { id: "music", name: "Music", layout: "grid", home: true }, { id: "blog", name: "Blog", layout: "grid", home: true },
  { id: "review", name: "Review", layout: "grid", home: true }, { id: "video", name: "Video", layout: "grid", home: true },
  { id: "youtube", name: "YouTube", layout: "list", home: false }];
const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));
// 카테고리 주소 이름 → 화면에 보일 이름
const LABELS = Object.fromEntries(CATS.map((c) => [c.id, c.name]));
// 메인 화면 카테고리 줄에 나오는 카테고리 (관리자에서 "메인에 보이기"를 켠 것, 순서대로)
const HOME_COLUMNS = CATS.filter((c) => c.home).map((c) => c.id);

// 머리말 메뉴: yongbi 다음에 카테고리를 관리자에서 정한 순서대로 (배포 페이지에도 같은 메뉴가 미리 들어 있어요)
(function buildNav() {
  const nav = document.querySelector(".site-header .nav");
  if (!nav) return;
  nav.querySelectorAll("a[data-cat], a[href^='main/']:not([href='main/profile']):not([data-fixed])").forEach((a) => a.remove());   // data-fixed = contact 같은 고정 메뉴
  const links = CATS.map((c) => Object.assign(document.createElement("a"), { href: "main/" + c.id, textContent: c.name.toLowerCase() }));
  links.forEach((a) => a.dataset.cat = "");
  nav.querySelector("a[href='main/profile']").after(...links);
  // 휴대폰: 메뉴 줄을 옆으로 밀 수 있을 때, 끝까지 밀면 오른쪽 흐림을 없애요
  const row = nav.querySelector(".nav-links");
  if (row) {
    const edge = () => row.classList.toggle("at-end", row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
    row.addEventListener("scroll", edge, { passive: true });
    addEventListener("resize", edge);
    setTimeout(edge);
  }
})();

// [언어 바꾸기] 국기 버튼(한·영·중·일) → 구글 번역
//   구글 번역 스크립트는 국기를 누른 사람(또는 전에 다른 말을 고른 사람)만 받아요 → 다른 방문자는 느려지지 않아요.
//   고른 말은 구글이 쿠키(googtrans)에 기억해서, 다른 페이지로 가도 그 말로 보여요. 한국어 국기 = 쿠키 지우고 원래대로.
//   메뉴·로고는 번역하지 않아요(index.html 의 notranslate).
(function langSwitch() {
  const box = document.querySelector(".langs");
  if (!box) return;
  const now = () => (document.cookie.match(/googtrans=\/ko\/([^;]+)/) || [])[1] || "ko";
  const mark = () => box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === now())));
  let loading = null;
  const load = () => loading || (loading = new Promise((done) => {
    window.googleTranslateElementInit = () => {
      new google.translate.TranslateElement({ pageLanguage: "ko", includedLanguages: "en,zh-CN,ja", autoDisplay: false }, "google_translate_element");
      const wait = setInterval(() => { const c = document.querySelector(".goog-te-combo"); if (c) { clearInterval(wait); done(c); } }, 100);
    };
    const s = document.createElement("script");
    s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    document.head.append(s);
  }));
  const clear = () => {
    const h = location.hostname;
    for (const d of ["", h, "." + h, "." + h.split(".").slice(-2).join(".")])
      document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + (d ? "; domain=" + d : "");
  };
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-lang]");
    if (!b || b.dataset.lang === now()) return;
    const lang = b.dataset.lang;
    if (lang === "ko") { clear(); location.reload(); return; }
    const combo = await load();
    const pick = () => { combo.value = lang; combo.dispatchEvent(new Event("change")); };
    pick();
    setTimeout(() => { if (now() !== lang) pick(); mark(); }, 400);   // 구글이 처음 한 번은 못 알아들을 때가 있어요
    mark();
  });
  if (now() !== "ko") load();   // 전에 다른 말을 골랐으면 바로 번역
  mark();
})();

// 글의 썸네일: 직접 올린 대표 이미지 → 없으면 유튜브 썸네일 자동 사용
//   유튜브 썸네일은 크기별로 이름이 달라요. 큰 것부터 차례로 시도해요
//   maxresdefault 1280×720 (720p 이상으로 올린 영상만 있음) → sddefault 640×480 → hqdefault 480×360 (늘 있음)
//   sd·hq 는 4:3 이라 위아래에 검은 띠가 있어요 → 아래 ytThumbCheck 가 띠를 잘라 내요
const YT_SIZES = ["maxresdefault", "sddefault", "hqdefault"];
// 요약 (2026-12-03): 카드·목록에 쓰는 글. 사이드바 "요약"(summary) → 비면 본문 앞부분(약 100자) → 본문도 없으면 소제목(excerpt)
//   검색엔진용(admin/seo.js 의 summaryOf)과 같은 규칙이에요 (둘을 같이 고쳐요)
const SUM_LEN = 100;
const sumCache = new Map();
function bodyLead(p) {
  const key = p.id + "|" + (p.html || p.content || "").length;
  if (sumCache.has(key)) return sumCache.get(key);
  const d = new DOMParser().parseFromString(p.html || "", "text/html");
  // 영상·사진·카드 글자는 빼요 (figure 안의 설명 칸 글자는 남겨요: 설명 칸에 본문을 쓴 글도 있어요)
  d.querySelectorAll("figure").forEach((f) => f.replaceWith(...(f.querySelector("figcaption")?.childNodes || [])));
  d.querySelectorAll("script, style, iframe, a.link-card, .aff-note").forEach((e) => e.remove());
  d.querySelectorAll("p, li, h2, h3, h4, figcaption, blockquote, div, br, td").forEach((e) => e.after(" "));
  let t = (p.html ? d.body.textContent : String(p.content || "").replace(/[#>*_`\[\]()!-]/g, " ")).replace(/\s+/g, " ").trim();
  if (t.length > SUM_LEN) {
    const s = t.slice(0, SUM_LEN), sp = s.lastIndexOf(" ");
    t = (sp > SUM_LEN * 0.6 ? s.slice(0, sp) : s).replace(/[\s,.·:;—-]+$/, "") + "…";
  }
  sumCache.set(key, t);
  return t;
}
const sumOf = (p) => p.summary || bodyLead(p) || p.excerpt || "";

// (2026-12-23 속도) 먼저 같은 크기의 webp(jpg 보다 약 절반 가벼움)를 쓰고, 없으면 jpg 크기 순서로 내려가요
//   ⚠ admin/deploy.js 의 메인 대표 사진 미리 받기(heroSrc)도 이 주소와 똑같이 만들어요 (같이 고치기)
// 대표 사진 보일 부분 (2026-12-23): 관리자에서 정한 object-position — 메인 대표·띠·카드처럼 잘리는 칸에서 그 부분이 보여요
const posOf = (p) => (/^(100|\d{1,2})% (100|\d{1,2})%$/.test(p.coverPos || "") ? ` style="object-position: ${p.coverPos}"` : "");
function thumbOf(p) {
  if (p.image) return p.image;
  const yt = MD.youtubeId(p.media || "");
  return yt ? `https://i.ytimg.com/vi_webp/${yt}/${YT_SIZES[0]}.webp` : "";
}
// 유튜브 썸네일이 없으면(404 → 회색 120×90 그림이 오거나 오류) 한 단계 작은 크기로 바꿔요
function ytThumbCheck(e) {
  const img = e.target;
  if (img.tagName !== "IMG") return;
  const w = img.src.match(/^https:\/\/i\.ytimg\.com\/vi_webp\/([\w-]{11})\/(\w+)\.webp$/);
  const m = w || img.src.match(/^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\/(\w+)\.jpg$/);
  if (!m) return;
  const missing = e.type === "error" || img.naturalWidth <= 120;
  // webp 가 없으면 → 같은 크기 jpg 부터 다시 (jpg 는 크기 순서대로 내려가요)
  const next = w ? YT_SIZES[YT_SIZES.indexOf(m[2])] : YT_SIZES[YT_SIZES.indexOf(m[2]) + 1];
  if (missing && next) { img.src = `https://i.ytimg.com/vi/${m[1]}/${next}.jpg`; return; }
  // 4:3 썸네일(sd·hq)의 검은 띠 자르기: 칸이 16:9 보다 세로로 길면(메인의 3:4 칸 등) 띠가 보여서 살짝 확대해요
  //   (16:9 칸에서는 object-fit: cover 가 이미 띠를 정확히 잘라 내요)
  const letterbox = m[2] !== "maxresdefault";
  img.classList.toggle("yt-lb", letterbox && img.clientWidth / img.clientHeight < 1.7);
}
document.addEventListener("load", ytThumbCheck, true);    // true: 사진마다의 load·error 를 문서 전체에서 한 번에 받기
document.addEventListener("error", ytThumbCheck, true);

// "2026-11-27" → "2026. 11. 27"
const fmt = (d) => d.replaceAll("-", ". ");

// [3단계] 대표 영상·음악의 종류: "youtube" | "video" | "audio" | ""
function mediaKind(src) {
  if (!src) return "";
  if (MD.youtubeId(src)) return "youtube";
  const ext = src.split(".").pop().toLowerCase();
  return ["mp4", "webm"].includes(ext) ? "video" : ["mp3", "wav", "ogg"].includes(ext) ? "audio" : "";
}

// ② 글 하나를 카드 HTML로 만드는 함수
//    size: "feature"(대표), "wide"(중간), 기본(작은 카드)
//    [3단계] 제목이 링크가 돼서 누르면 글 상세 페이지(main/post/글-제목)로 가요
function card(post, size = "") {
  const kind = mediaKind(post.media);
  // 영상·음악 글이면 사진 위에 작은 아이콘 (글자 기호 대신 SVG: 기기마다 이모지로 바뀌지 않게)
  const ICON = {
    play: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
    note: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="16" r="2.5" fill="currentColor"/></svg>',
  };
  const badge = kind === "audio" ? ICON.note : kind ? ICON.play : "";
  return `
    <article class="card ${size}" data-id="${esc(post.id)}">
      <div class="card-img">
        <img src="${esc(thumbOf(post))}"${posOf(post)} alt="${esc(post.title)}">
        ${badge ? `<span class="play-badge" aria-label="${kind === "audio" ? "음악" : "영상"} 있음">${badge}</span>` : ""}
      </div>
      <div class="card-body">
        <p class="meta"><a class="cat" href="main/${post.category}">${LABELS[post.category]}</a>
           <time datetime="${post.date}">${fmt(post.date)}</time></p>
        <h3><a href="${postHref(post)}">${esc(post.title)}</a></h3>
        <p class="excerpt">${esc(sumOf(post))}</p>
        ${size === "feature" ? `<a class="more" href="${postHref(post)}">글 읽기</a>` : ""}
      </div>
    </article>`;
}

// ③ 메인(홈) — 매거진 구조
//    위: 최신 글이 오른쪽에서 왼쪽으로 흘러가는 띠 → 가운데: 대표 글 1개 → 아래: 카테고리별 칼럼
function renderHome() {
  // 메인 대표 글 = 가장 최신 글 (2026-12-07 사용자 결정: 고정은 카테고리 안에서만 쓰고, 메인 대표는 따로 정하지 않아요)
  const first = sorted[0];
  // 대표 글은 흘러가는 띠에서만 빼요 (바로 아래 대표 글과 겹치지 않게)
  // 카테고리 줄은 그 카테고리의 최신 글을 빠짐없이 보여 줘요 (2026-12-07 사용자 요청: 대표 글도 자기 카테고리 줄에 나와요)
  const others = sorted.filter((p) => p !== first);
  view.innerHTML = `
    ${ticker(others.slice(0, 10))}
    ${featureSplit(first)}
    <section class="cat-rows" aria-label="카테고리별 새 글">
      ${HOME_COLUMNS.map((cat) => catRow(cat, pinFirst(sorted))).join("")}
    </section>`;
}

// ③-0 대표 글 (bombmagazine 글 머리 참고): 왼쪽 = 3:4 사진, 오른쪽 = 글씨(왼쪽 정렬)
function featureSplit(post) {
  const link = `${postHref(post)}`;
  const lead = post.excerpt || sumOf(post);   // 메인 대표 글 아래 글: 소제목 (없으면 요약 → 본문 앞부분)
  return `
    <section class="feature-split" aria-label="대표 글">
      <a class="feature-photo" href="${link}" tabindex="-1" aria-hidden="true">
        <img src="${esc(thumbOf(post))}"${posOf(post)} alt="${esc(post.title)}" fetchpriority="high">
      </a>
      <div class="feature-text">
        <a class="cat" href="main/${post.category}">${LABELS[post.category]}</a>
        <h2><a href="${link}">${esc(post.title)}</a></h2>
        ${lead ? `<p class="feature-lead">${esc(lead)}</p>` : ""}
        <time datetime="${post.date}">${fmt(post.date)}</time>
        <a class="more" href="${link}">글 읽기</a>
      </div>
    </section>`;
}

// ③-1 흘러가는 띠(티커): 최신 글 사진(3:4). 제목은 마우스를 올리면 사진 위에 떠올라요
//    끊김 없이 돌게 하는 방법: 같은 줄을 두 번 이어 붙이고, 띠를 딱 절반만큼 왼쪽으로 옮긴 뒤 처음으로 되돌려요
//    → 두 번째 줄이 첫 번째 줄 자리에 정확히 와 있어서, 되돌아가는 순간이 눈에 보이지 않아요
function ticker(list) {
  if (!list.length) return "";
  let items = [...list];
  while (items.length < 8) items = items.concat(list);   // 글이 적으면 반복해서 화면 너비를 채워요
  const one = (p, copy) => `
    <li${copy ? ' aria-hidden="true"' : ""}>
      <a class="tick" href="${postHref(p)}"${copy ? ' tabindex="-1"' : ""}>
        <img src="${esc(thumbOf(p))}"${posOf(p)} alt="" loading="lazy">
        <span class="tick-title">${esc(p.title)}</span>
      </a>
    </li>`;
  // 한 바퀴 시간: 글 하나당 5초 → 글이 많아져도 흐르는 빠르기는 같아요
  return `
    <section class="ticker" aria-label="최신 글">
      <ul class="ticker-track" style="--duration: ${items.length * 5}s">
        ${items.map((p, i) => one(p, i >= list.length)).join("")}
        ${items.map((p) => one(p, true)).join("")}
      </ul>
    </section>`;
}

// ③-2 카테고리 한 줄: 카테고리 이름 → 새 글 3개를 상자(카드)로 (chilloen.com/blog 의 카드 모양 참고)
//   카테고리는 위에서 아래로 쌓여요. 고정한 글이 있으면 그 글이 먼저 와요
function catRow(cat, pool) {
  const list = pool.filter((p) => p.category === cat).slice(0, 3);
  return `
    <section class="cat-row">
      <div class="cat-row-head">
        <h3><a href="main/${cat}">${LABELS[cat]}</a></h3>
        <a class="cat-row-more" href="main/${cat}">${LABELS[cat]} 전체 보기</a>
      </div>
      ${list.length ? `<div class="cat-cards">${list.map(boxCard).join("")}</div>` : `<p class="cat-empty">아직 글이 없어요.</p>`}
    </section>`;
}

// 글 상자 하나 (매거진 방식): 3:4 사진 → 아래에 제목 · 태그 · 날짜
//   마우스를 올리면 사진이 어두워지고, 위에서 그라데이션과 함께 설명 글이 내려와요
//   (설명은 덤이에요 — 제목은 늘 보이니 마우스가 없는 휴대폰에서도 어떤 글인지 알 수 있어요)
function boxCard(p) {
  const tag = (p.tags || [])[0];
  return `
    <a class="box-card" href="${postHref(p)}">
      <span class="box-img">
        <img src="${esc(thumbOf(p))}"${posOf(p)} alt="" loading="lazy">
        ${sumOf(p) ? `<span class="box-reveal"><span class="box-excerpt">${esc(sumOf(p))}</span><span class="box-read">글 읽기</span></span>` : ""}
      </span>
      <span class="box-meta">
        <strong>${esc(p.title)}</strong>
        <span class="box-sub">${tag ? `<span class="box-tag">#${esc(tag)}</span>` : ""}<time datetime="${p.date}">${fmt(p.date)}</time></span>
      </span>
    </a>`;
}

// [사이드바] 왼쪽 빈 곳의 카테고리 메뉴 (상단 메뉴에서 yongbi 만 빼고). 지금 카테고리는 골드로
//   글 본문 페이지와 카테고리 페이지(music·blog·review·video·youtube)가 같이 써요
function sideBar(active) {
  const links = Object.keys(LABELS).map((c) =>
    `<a href="main/${c}"${c === active ? ' class="active" aria-current="true"' : ""}>${esc(LABELS[c].toLowerCase())}</a>`).join("");
  return `
    <aside class="post-side">
      <nav class="notranslate" translate="no" aria-label="카테고리">${links}</nav>
      ${SEARCH_TAGS_ON ? `<section class="side-box" aria-label="많이 검색된 태그">
        <h2>많이 검색된 태그</h2>
        <ul class="side-tags"><li class="side-empty">불러오는 중…</li></ul>
      </section>` : ""}
    </aside>`;
}
// 카테고리 페이지 = 사이드바 + 넓은 본문 칸(.page)
function withSide(active, pageHTML) {
  view.innerHTML = `<div class="post-layout wide">${sideBar(active)}${pageHTML}</div>`;
  alignSide();
  document.fonts.ready.then(alignSide);
  if (SEARCH_TAGS_ON) fillSearchedTags();
}

// ④ 카테고리 페이지 (모양 "grid": 사진 상자)
//   메인의 카테고리 줄과 같은 모양: 이탤릭 카테고리 이름 + 흰 밑줄 → 3:4 사진 상자(boxCard)를 3개씩 여러 줄로
//   (youtube·yongbi 는 자기 모양이 따로 있어요)
function renderCategory(cat) {
  const list = pinFirst(sorted.filter((p) => p.category === cat));
  withSide(cat, `
    <section class="page cat-page">
      <div class="cat-row-head">
        <h2>${LABELS[cat]}</h2>
        <span class="cat-count">${list.length}개의 글</span>
      </div>
      ${list.length ? `<div class="cat-cards">${list.map(boxCard).join("")}</div>` : `<p class="cat-empty">아직 글이 없어요.</p>`}
    </section>`);
}

// ④-2 목록형 카테고리 페이지 (모양 "list", 예: youtube 영상 포트폴리오)
//   한 줄에 영상 하나: 왼쪽 16:9 썸네일 + 오른쪽 제목(굵고 크게)·설명(작고 얇게)
//   영상 사이에는 천천히 흘러가는 필름 모양 구분선, 한 페이지에 10개씩 (main/youtube, main/youtube/2 …)
const YT_PER_PAGE = 10;
const FILM = `<div class="film" aria-hidden="true"><span></span></div>`;

function ytItem(p) {
  const href = postHref(p);
  return `
    <article class="yt-item" data-id="${esc(p.id)}">
      <a class="yt-thumb" href="${href}" data-media="${esc(p.media || "")}" tabindex="-1" aria-hidden="true">
        <img src="${esc(thumbOf(p))}"${posOf(p)} alt="" loading="lazy">
      </a>
      <div class="yt-text">
        <h3><a href="${href}">${esc(p.title)}</a></h3>
        ${p.excerpt ? `<p class="yt-lead">${esc(p.excerpt)}</p>` : ""}
        ${sumOf(p) && sumOf(p) !== p.excerpt ? `<p class="yt-desc">${esc(sumOf(p))}</p>` : ""}
        <time datetime="${p.date}">${fmt(p.date)}</time>
      </div>
    </article>`;
}

function renderList(cat, n) {
  const list = pinFirst(sorted.filter((p) => p.category === cat));
  const pages = Math.max(1, Math.ceil(list.length / YT_PER_PAGE));
  n = Math.min(Math.max(1, n || 1), pages);
  const items = list.slice((n - 1) * YT_PER_PAGE, n * YT_PER_PAGE);
  const pageHref = (i) => i === 1 ? `main/${cat}` : `main/${cat}/${i}`;
  const pager = pages < 2 ? "" : `
    <nav class="pager" aria-label="페이지">
      ${n > 1 ? `<a href="${pageHref(n - 1)}">이전</a>` : ""}
      ${Array.from({ length: pages }, (_, i) => i + 1).map((i) => i === n
        ? `<span aria-current="page">${i}</span>` : `<a href="${pageHref(i)}">${i}</a>`).join("")}
      ${n < pages ? `<a href="${pageHref(n + 1)}">다음</a>` : ""}
    </nav>`;
  withSide(cat, `
    <section class="page yt-page">
      <div class="cat-row-head">
        <h2>${esc(LABELS[cat])}</h2>
        <span class="cat-count">${list.length}개의 글${pages > 1 ? ` · ${n} / ${pages} 페이지` : ""}</span>
      </div>
      ${items.length ? `<div class="yt-list">${FILM}${items.map(ytItem).join(FILM)}${FILM}</div>` : "<p>아직 글이 없어요.</p>"}
      ${pager}
    </section>`);
}

// [youtube] 썸네일에 마우스를 올리면 그 자리에서 영상이 소리 없이 자동 재생돼요. 마우스를 떼면 멈추고 썸네일로 돌아가요
//   - 유튜브: 보이지 않는 유튜브 플레이어(iframe)를 썸네일 위에 얹고, 재생이 시작될 즈음 서서히 보여 줘요
//   - 내 영상 파일: <video> 를 얹어서 재생
//   - 마우스가 없는 휴대폰이나, "움직임 줄이기" 설정을 켠 사람에게는 자동 재생하지 않아요
const canHoverPlay = () => matchMedia("(hover: hover)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;
view.addEventListener("mouseenter", (e) => {
  const box = e.target.closest?.(".yt-thumb");
  if (!box || e.target !== box || !canHoverPlay() || box.querySelector(".yt-live")) return;
  box._timer = setTimeout(() => {   // 스치듯 지나갈 때는 틀지 않게 0.25초 기다려요
    const src = box.dataset.media;
    const yt = MD.youtubeId(src);
    let el;
    if (yt) {
      el = document.createElement("iframe");
      // enablejsapi=1: 유튜브 플레이어가 "지금 재생 중"인지 알려 주게 해요
      el.src = `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=1&controls=0&playsinline=1&loop=1&playlist=${yt}&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1&origin=${location.origin}`;
      el.allow = "autoplay; encrypted-media";
      el.title = "미리보기";
      // 재생이 시작돼도 처음 1~2초는 유튜브가 제목·버튼을 띄워요 → 그게 사라질 즈음에 영상을 보여 줘요 (그동안은 썸네일)
      el.addEventListener("load", () => el.contentWindow.postMessage(JSON.stringify({ event: "listening" }), "*"));
      el._onPlay = () => { if (!el._shown) { el._shown = true; setTimeout(() => el.classList.add("on"), 1800); } };
    } else if (mediaKind(src) === "video") {
      el = document.createElement("video");
      Object.assign(el, { src, muted: true, loop: true, playsInline: true, autoplay: true });
      el.addEventListener("playing", () => el.classList.add("on"));
    } else return;
    el.className = "yt-live";
    el.tabIndex = -1;
    box.append(el);
  }, 250);
}, true);
// 유튜브 플레이어가 보내는 소식: 재생 상태가 1 이면 "재생 중"
window.addEventListener("message", (e) => {
  if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return;
  let d; try { d = JSON.parse(e.data); } catch { return; }
  const playing = (d.event === "onStateChange" && d.info === 1) || (d.event === "infoDelivery" && d.info?.playerState === 1);
  if (!playing) return;
  const f = [...document.querySelectorAll("iframe.yt-live")].find((x) => x.contentWindow === e.source);
  f?._onPlay();
});
view.addEventListener("mouseleave", (e) => {
  const box = e.target.closest?.(".yt-thumb");
  if (!box || e.target !== box) return;
  clearTimeout(box._timer);
  box.querySelector(".yt-live")?.remove();
}, true);

// ⑤ 소개 페이지 (yongbi) — 페르소나 소개 (2026-12-02 새로 짬. 예전 토성·타로 카드는 없앴어요)
//    내용은 profile.js (관리자 페이지 > 프로필 > 약력 카드). personas = 역할별 소개 (예: 직장인 · DJ · 퍼커셔니스트)
//    - 위: 이름 탭 / 왼쪽: 사진(이전·다음 버튼, 가로로 밀기, ← → 키) / 오른쪽: 이름·한 줄 소개·설명·약력·포트폴리오 받기
//    - 페르소나마다 메인 색(color)을 따로 써요. 어두운 배경에서 글자로 읽히게 밝기를 자동으로 맞춰요
//    - 주소에 ?p=2 처럼 번호가 붙어서, 그 페르소나 화면을 바로 공유할 수 있어요
//    - 저절로 넘어가지 않아요 (읽는 중에 바뀌면 불편해서)

// [색] #rrggbb → 밝기 · 대비 (WCAG 계산식)
const hexRGB = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const toHex = (c) => "#" + c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
// 페르소나 색 → { pc: 고른 색(버튼 바탕), line: 선용(배경과 3:1), text: 글자용(4.5:1) — 모자라면 흰색을 섞어 밝게, ink: 그 색 바탕 위 글자색 }
//   짙은 남색·짙은 녹색처럼 어두운 색도 고른 그대로 버튼에 쓰고, 선·글자만 보일 만큼 밝혀요
function personaColors(hex) {
  const BG = [18, 17, 16];                                     // --bg #121110
  const c = hexRGB(hex);
  if (!c) return null;
  const lift = (min) => { let t = c; for (let k = 0.05; contrast(t, BG) < min && k <= 1; k += 0.05) t = c.map((v) => v + (255 - v) * k); return toHex(t); };
  const ink = contrast(c, [17, 17, 17]) >= contrast(c, [255, 255, 255]) ? "#111111" : "#ffffff";
  return { pc: toHex(c), line: lift(3), text: lift(4.5), ink };
}

const ICON_PREV = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
const ICON_NEXT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;
const ICON_DOWN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12m-5-5 5 5 5-5M5 20h14"/></svg>`;
const two = (n) => String(n).padStart(2, "0");

function renderAbout() {
  const p = PROFILE;
  const list = (p.personas || []).filter((r) => r.label);
  if (!list.length) return renderAboutSimple();
  const name = p.name || "yongbi";
  const n = list.length;
  const fromUrl = Number(new URLSearchParams(location.search).get("p"));
  let cur = fromUrl >= 1 && fromUrl <= n ? fromUrl - 1 : 0;

  const infoHTML = (r) => `
    <h2 class="role-name" id="persona-title">${esc(r.label)}</h2>
    ${r.headline ? `<p class="role-head">${esc(r.headline)}</p>` : ""}
    <span class="persona-rule" aria-hidden="true"></span>
    ${r.bio ? `<div class="bio md">${MD.render(r.bio)}</div>` : ""}
    ${(r.history || []).length ? `
    <h3>약력</h3>
    <ol class="history">${r.history.map((h) => `<li><span class="when">${esc(h.when)}</span><span class="what">${esc(h.what)}</span></li>`).join("")}</ol>` : ""}
    ${r.portfolio ? `<div><a class="persona-dl" href="${esc(r.portfolio)}" download="${esc(`${name}-${r.label}-portfolio.pdf`)}">
      ${ICON_DOWN}<span>포트폴리오 받기</span><small>PDF</small></a></div>` : ""}`;

  view.innerHTML = `
    <section class="page persona-page" aria-labelledby="persona-page-title">
      <h1 class="sr-only" id="persona-page-title">${esc(name)} 소개</h1>
      <div class="persona-tabs" role="tablist" aria-label="${esc(name)}의 여러 모습">
        ${list.map((r, i) => `<button type="button" class="persona-tab" role="tab" id="ptab-${i}" aria-controls="persona-panel" data-i="${i}">
          <span class="no">${two(i + 1)}</span>${esc(r.label)}</button>`).join("")}
      </div>
      <div class="persona-grid">
        <div class="persona-media">
          <div class="persona-photo"></div>
          ${n > 1 ? `
          <div class="persona-nav">
            <p class="persona-count" aria-hidden="true"><b></b> / ${two(n)}</p>
            <div class="persona-btns">
              <button type="button" class="persona-btn" data-step="-1" aria-label="이전 모습">${ICON_PREV}</button>
              <button type="button" class="persona-btn" data-step="1" aria-label="다음 모습">${ICON_NEXT}</button>
            </div>
          </div>` : ""}
        </div>
        <div class="persona-info" id="persona-panel" role="tabpanel"></div>
      </div>
      <p class="sr-only" aria-live="polite" data-status></p>
      ${p.interests.length || p.links.length ? `
      <div class="about-extra">
        ${p.interests.length ? `<div><h3>관심사</h3><ul class="interests-plain">${p.interests.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
        ${p.links.length ? `<div><h3>링크</h3><div class="profile-links">${p.links.map((l) =>
          `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("")}</div></div>` : ""}
      </div>` : ""}
    </section>`;

  const page = view.querySelector(".persona-page");
  const photo = page.querySelector(".persona-photo");
  const info = page.querySelector(".persona-info");
  const tabs = [...page.querySelectorAll(".persona-tab")];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 다음 사진이 바로 뜨게 미리 받아 둬요
  list.forEach((r) => { if (r.photo) new Image().src = r.photo; });

  function show(i, dir = 0, announce = false) {
    cur = (i + n) % n;
    const r = list[cur];
    // 색
    const c = personaColors(r.color);
    page.style.setProperty("--pc", c ? c.pc : "var(--accent)");
    page.style.setProperty("--pc-line", c ? c.line : "var(--accent)");
    page.style.setProperty("--pc-text", c ? c.text : "var(--accent)");
    page.style.setProperty("--pc-ink", c ? c.ink : "#111111");
    // 탭
    tabs.forEach((t, j) => { t.setAttribute("aria-selected", j === cur); t.tabIndex = j === cur ? 0 : -1; });
    info.setAttribute("aria-labelledby", "ptab-" + cur);
    // 사진: 새 사진이 들어오고 예전 사진은 반대쪽으로 빠져요
    photo.style.setProperty("--dir", dir < 0 ? -1 : 1);
    const old = [...photo.children];
    const next = r.photo
      ? Object.assign(document.createElement("img"), { src: r.photo, alt: `${name} — ${r.label}`, draggable: false, style: `object-position: ${r.photoPos || "50% 50%"}` })
      : Object.assign(document.createElement("span"), { className: "empty", textContent: r.label });
    if (dir && !still) {
      next.classList.add("enter");
      old.forEach((o) => { o.classList.remove("enter"); o.classList.add("leave"); setTimeout(() => o.remove(), 320); });
      photo.append(next);
    } else photo.replaceChildren(next);
    // 글
    info.innerHTML = infoHTML(r);
    [...info.children].forEach((el, j) => el.style.setProperty("--d", j));
    info.classList.remove("in"); void info.offsetWidth; if (dir) info.classList.add("in");
    const count = page.querySelector(".persona-count b");
    if (count) count.textContent = two(cur + 1);
    if (announce) page.querySelector("[data-status]").textContent = `${n}개 중 ${cur + 1}번째, ${r.label}`;
    // 주소: /main/profile?p=2 (뒤로 가기 기록은 늘리지 않아요)
    const url = new URL(location.href);
    cur ? url.searchParams.set("p", cur + 1) : url.searchParams.delete("p");
    history.replaceState(null, "", url.pathname + url.search);
  }

  // 탭: 누르기 + 키보드 (← → Home End, 고르면 바로 바뀜)
  page.querySelector(".persona-tabs").addEventListener("click", (e) => {
    const t = e.target.closest(".persona-tab");
    if (t && Number(t.dataset.i) !== cur) show(Number(t.dataset.i), Number(t.dataset.i) > cur ? 1 : -1);
  });
  page.querySelector(".persona-tabs").addEventListener("keydown", (e) => {
    const to = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to, e.key === "ArrowLeft" || e.key === "Home" ? -1 : 1);
    tabs[cur].focus();
  });
  // 이전·다음 버튼
  page.querySelector(".persona-btns")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (b) show(cur + Number(b.dataset.step), Number(b.dataset.step), true);
  });
  // 사진을 가로로 밀어서 넘기기 (40px 넘게 밀었을 때만, 세로 스크롤은 그대로)
  if (n > 1) {
    let sx = null, sy = 0;
    photo.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; });
    photo.addEventListener("pointerup", (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1, true);
    });
    photo.addEventListener("pointercancel", () => { sx = null; });
  }
  show(cur);
}

// (약력이 없을 때) 예전 모양: 사진 한 장 + 소개 글
function renderAboutSimple() {
  const p = PROFILE;
  view.innerHTML = `
    <section class="page about ${p.avatar ? "" : "no-photo"}">
      ${p.avatar ? `
      <figure class="portrait">
        <div class="portrait-frame"><img src="${esc(p.avatar)}" alt="${esc(p.name)} 프로필 사진" style="object-position: ${esc(p.avatarPos || "50% 50%")}"></div>
        <figcaption><span class="who">${esc(p.name)}</span>${p.eyebrow ? `<span class="role">${esc(p.eyebrow)}</span>` : ""}</figcaption>
      </figure>` : ""}
      <div class="about-text">
        <h2>${esc(p.headline)}</h2>
        <span class="about-rule" aria-hidden="true"></span>
        <div class="bio md">${MD.render(p.bio)}</div>
        ${p.interests.length ? `
        <h3>관심사</h3>
        <ul class="interests">${p.interests.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        ${p.links.length ? `
        <h3>링크</h3>
        <div class="profile-links">${p.links.map((l) =>
          `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("")}</div>` : ""}
      </div>
    </section>`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// ⑥ 검색 결과 (제목 + 요약에서 찾기, 대소문자 무시)
function renderSearch(q) {
  const k = q.toLowerCase();
  const list = sorted.filter((p) => (p.title + " " + (p.excerpt || "") + " " + (p.summary || "") + " " + (p.tags || []).join(" ")).toLowerCase().includes(k));
  view.innerHTML = `
    <section class="page">
      <div class="section-head"><h2>“${esc(q)}”</h2><p>검색 결과 ${list.length}개</p></div>
      <div class="grid-3">${list.map((p) => card(p)).join("") || "<p>찾는 글이 없어요.</p>"}</div>
    </section>`;
}

// ⑥-2 [3단계] 글 상세 페이지 (main/post/글-제목)
//      맨 위: 대표 영상·음악 (없으면 대표 사진) → 제목 → 본문 → 이전/다음 글
// [편집기 업그레이드] 본문: 새 편집기로 쓴 글은 HTML(안전 검사 후), 예전 글은 마크다운
function bodyHTML(post) {
  return post.html ? Sanitize.clean(post.html) : post.content ? MD.render(post.content) : "";
}
// 읽는 시간: 한국어는 1분에 약 500자
// 태그 페이지 (main/tag/여행)
function renderTag(tag) {
  const list = sorted.filter((p) => (p.tags || []).includes(tag));
  view.innerHTML = `
    <section class="page">
      <div class="section-head"><h2>#${esc(tag)}</h2><p>${list.length}개의 글</p></div>
      <div class="grid-3">${list.map((p) => card(p)).join("") || "<p>이 태그의 글이 없어요.</p>"}</div>
    </section>`;
}

function renderPost(id) {
  const i = sorted.findIndex((p) => p.id === id);
  if (i < 0) {
    view.innerHTML = `<section class="page"><h2>글을 찾을 수 없어요</h2><p><a class="more" href="main">메인으로 돌아가기</a></p></section>`;
    return;
  }
  const post = sorted[i];
  // 이전·다음·추천·최신 글은 모두 같은 카테고리 안에서만 골라요 (youtube 글 아래에 blog 글이 나오지 않게)
  const same = sorted.filter((p) => p.category === post.category);
  const j = same.indexOf(post);
  const newer = same[j - 1];   // 같은 카테고리의 더 최근 글
  const older = same[j + 1];   // 같은 카테고리의 더 예전 글
  document.title = `${post.title} · yongbi.cloud`;
  const body = bodyHTML(post);
  // [쿠팡 파트너스] 쿠팡 수수료 링크가 있는 글은 맨 위에 안내 문구를 꼭 보여 줘요 (쿠팡 약관 · 공정위 표시 규칙)
  // [네이버 쇼핑 커넥트] 커넥트 링크가 있는 글은 네이버가 쓰는 안내 문구를 (2026-12-02, 둘 다 있으면 둘 다)
  //   문구 목록은 admin/seo.js 의 AFF_NOTES 와 같게 맞춰 둬요 (검색엔진용 본문)
  const affNotes = [
    [/https:\/\/(link\.coupang\.com|coupa\.ng)\//i, "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."],
    [/https:\/\/brandconnect\.naver\.com\/affiliates\//i, "이 글에는 쇼핑 커넥트 상품이 포함되어 있으며, 상품 판매 시 크리에이터는 수수료를 받습니다."],
  ].filter(([re]) => re.test(body)).map(([, text]) => text);

  view.innerHTML = `
    <div class="post-layout">
    ${sideBar(post.category)}
    <article class="post">
      <header class="post-head">
        <p class="meta"><a class="cat" href="main/${post.category}">${LABELS[post.category]}</a>
           <time datetime="${post.date}">${fmt(post.date)}</time>
           <a class="byline" href="main/profile" rel="author">yongbi</a></p>
        <h1>${esc(post.title)}</h1>
        ${post.excerpt ? `<p class="post-lead">${esc(post.excerpt)}</p>` : ""}
      </header>

      ${heroMedia(post, body)}

      <div class="post-content md rich">
        ${affNotes.length ? `<p class="aff-note">${affNotes.join("<br>")}</p>` : ""}
        ${body || `<p class="muted">${esc(sumOf(post))}</p>`}
      </div>
      ${(post.tags || []).length ? `<ul class="post-tags" aria-label="태그">${post.tags.map((t) =>
        `<li><a href="main/tag/${encodeURIComponent(t)}">#${esc(t)}</a></li>`).join("")}</ul>` : ""}

      ${older || newer ? `
      <nav class="post-nav" aria-label="같은 카테고리의 다른 글">
        ${older ? navCard(older, "이전 글") : "<span></span>"}
        ${newer ? navCard(newer, "다음 글", "next") : "<span></span>"}
      </nav>` : ""}
      ${moreLists(post, [older, newer], same)}
    </article>
    </div>`;
  // 쿠팡 파트너스 기본 상품 박스: iframe 의 width·height 크기 그대로 (영상처럼 꽉 차게 늘어나지 않게)
  //   (iframe 탭 코드 = 쿠팡 박스, HTML 탭 코드 = 상품 사진 박스. 속이 빈 박스는 숨겨요)
  view.querySelectorAll(".post-content figure.coupang").forEach((fig) => {
    const f = fig.querySelector("iframe, img");
    if (!f) return fig.remove();
    const w = f.getAttribute("width"), h = f.getAttribute("height");
    f.style.width = w ? w + "px" : f.tagName === "IFRAME" ? "120px" : "";
    f.style.height = h ? h + "px" : f.tagName === "IFRAME" ? "240px" : "";
  });
  alignSide();
  document.fonts.ready.then(alignSide);
  if (SEARCH_TAGS_ON) fillSearchedTags();   // 글꼴이 늦게 도착하면 제목 높이가 바뀌니까 한 번 더 맞춰요
}

// [사이드바] 시작 위치를 본문(첫 사진·플레이어 또는 첫 문단)의 맨 윗단에 맞추기
//   제목·요약 길이에 따라 본문 시작 높이가 달라서, 그려진 뒤 실제 위치를 재서 맞춰요
// 사이드바 첫 메뉴 윗선을 본문 첫 내용(글: 대표 사진·본문 / 카테고리: 첫 카드·첫 필름 줄) 윗선에 맞춰요
function alignSide() {
  const side = view.querySelector(".post-side");
  const post = view.querySelector(".post, .page");
  const body = view.querySelector(".post-hero, .post-content, .grid-3, .cat-cards, .yt-list");   // 화면 순서상 먼저 나오는 것
  if (!side || !post || !body) return;
  side.style.marginTop = Math.round(body.getBoundingClientRect().top - post.getBoundingClientRect().top) + "px";
}
window.addEventListener("resize", alignSide);

// =========================================================
// [검색 키워드] 방문자들이 블로그 검색창에 친 단어를 모아서(stats 서버),
//   그중 해시태그와 같거나 비슷한 것만 사이드바 "많이 검색된 태그" 박스에 보여 줘요
// =========================================================
// [보류 2026-11-29] Cloudflare 토큰에 Workers 권한을 넣기 전까지 꺼 둬요. 켜려면 true 로 (서버는 node admin/deploy-worker.js)
const SEARCH_TAGS_ON = false;
const STATS_URL = window.STATS_URL || "https://stats.yongbi.cloud";   // worker/search-stats.js
const norm = (s) => String(s || "").replace(/^#+/, "").trim().toLowerCase().replace(/\s+/g, " ");

// 두 단어가 얼마나 다른지 (글자 몇 개를 바꾸면 같아지나) — "손정법" ↔ "손정범" 같은 오타도 비슷하다고 보려고
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// 비슷하다 = 똑같거나 / 띄어쓰기만 다르거나 / 한쪽이 다른 쪽을 품고 있거나(2글자 이상) / 3글자 이상에서 한 글자만 다르거나
function similar(tag, key) {
  const t = tag.replace(/ /g, ""), k = key.replace(/ /g, "");
  if (t === k) return true;
  if (k.length >= 2 && (t.includes(k) || k.includes(t))) return true;
  return Math.min(t.length, k.length) >= 3 && editDistance(t, k) <= 1;
}

let keywordsPromise = null;   // 한 번 받아 온 목록은 페이지를 옮겨도 다시 쓰기
function loadKeywords() {
  keywordsPromise ||= fetch(STATS_URL + "/keywords").then((r) => (r.ok ? r.json() : [])).catch(() => []);
  return keywordsPromise;
}

async function fillSearchedTags() {
  const box = view.querySelector(".side-tags");
  if (!box) return;
  const keywords = await loadKeywords();
  const allTags = [...new Set(POSTS.flatMap((p) => p.tags || []))];
  // 태그마다 점수 = 비슷한 검색어들이 검색된 횟수의 합
  const ranked = allTags
    .map((tag) => ({ tag, n: keywords.filter((k) => similar(norm(tag), norm(k.q))).reduce((sum, k) => sum + k.n, 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
  if (!view.contains(box)) return;   // 기다리는 동안 다른 화면으로 갔으면 그만
  box.innerHTML = ranked.length
    ? ranked.map((x) => `<li><a href="main/tag/${encodeURIComponent(x.tag)}">#${esc(x.tag)}</a></li>`).join("")
    : `<li class="side-empty">아직 모인 검색어가 없어요</li>`;
}

// 검색창에 친 단어 기록: 글자를 칠 때마다가 아니라, 1.5초 동안 손을 멈췄을 때 한 번만 보내요
let searchTimer = null, lastLogged = "";
function logSearch(q) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const k = norm(q);
    if (k.length < 2 || k === lastLogged) return;
    lastLogged = k;
    // text/plain 으로 보내면 브라우저가 "미리 물어보기(OPTIONS)" 없이 바로 보내서 더 가벼워요
    fetch(STATS_URL + "/search", { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ q: k }), keepalive: true }).catch(() => {});
  }, 1500);
}

// 상세 페이지 맨 위 미디어
// [썸네일 숨기기] 대표 사진(썸네일)은 목록·메인에서만 쓰고, 글 본문 위에는 보여 주지 않아요
//   → 사진만 있는 글: 맨 위에 아무것도 안 나와요 / 영상·음악·유튜브 글: 플레이어만 나와요
// [중복 막기] 대표 영상과 같은 영상을 본문에도 넣었으면, 맨 위 플레이어는 빼고 본문에 넣은 것만 보여 줘요
function heroMedia(post, body = "") {
  const kind = mediaKind(post.media);
  const src = esc(post.media);
  if (kind === "youtube" && body.includes(MD.youtubeId(post.media))) return "";
  if ((kind === "video" || kind === "audio") && body.includes(src)) return "";
  if (kind === "youtube")
    return `<div class="post-hero">${MD.youtubeEmbed(MD.youtubeId(post.media))}</div>`;
  if (kind === "video")
    // playsinline: 아이폰에서 전체화면으로 튀지 않게 (재생 전 그림(poster)으로 썸네일을 쓰지 않아요)
    return `<figure class="post-hero"><video controls playsinline preload="metadata" src="${src}"></video></figure>`;
  if (kind === "audio")
    return `
      <figure class="post-hero audio-hero">
        <figcaption>
          <span class="now-playing">지금 듣는 곡</span>
          <strong>${esc(post.title)}</strong>
          <audio controls preload="metadata" src="${src}"></audio>
        </figcaption>
      </figure>`;
  return "";
}

// [더 읽을거리] 이전/다음 글 아래에 박스 2개를 한 줄씩 (이전/다음 글과 같은 모양, 폭은 두 칸을 합친 만큼)
//   최신 글: 지금 글·이전/다음 글을 뺀 것 중 가장 최근 글 1개
//   추천하는 글: 겹치는 태그(하나당 2점) + 같은 카테고리(1점) 점수가 가장 높은 글 1개 (같으면 최근 글)
//   → 한 화면에 같은 글이 두 번 안 나와요
// 추천하는 글 · 최신 글 — pool = 같은 카테고리 글들 (최신순)
function moreLists(post, shown = [], pool = sorted) {   // shown = 바로 위 이전/다음 글
  const tags = post.tags || [];
  const score = (p) => (p.tags || []).filter((t) => tags.includes(t)).length;   // 태그가 많이 겹칠수록 추천
  const others = pool.filter((p) => p !== post && !shown.includes(p));
  const latest = others[0];   // sorted 는 이미 최신순
  const pick = others.filter((p) => p !== latest)
    .sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date))[0];
  if (!latest) return "";
  return `
    <nav class="post-more" aria-label="더 읽을거리">
      ${pick ? navCard(pick, "추천하는 글") : ""}
      ${navCard(latest, "최신 글")}
    </nav>`;
}

function navCard(p, label, cls = "") {
  return `
    <a class="nav-card ${cls}" href="${postHref(p)}">
      <img src="${esc(thumbOf(p))}"${posOf(p)} alt="">
      <span><small>${label}</small>${esc(p.title)}</span>
    </a>`;
}

// ⑥-3 개인정보처리방침 (/main/privacy, 바닥글 링크): 내용은 privacy.js, 모양은 글 본문과 같게
function renderPrivacy() {
  document.title = "개인정보처리방침 · yongbi.cloud";
  view.innerHTML = `
    <article class="post privacy">
      <header class="post-head"><h1>${esc(PRIVACY.title)}</h1></header>
      <div class="post-content rich">${PRIVACY.html}</div>
    </article>`;
}

// ⑥-4 문의하기 (/main/contact, 메뉴 맨 끝 "contact", 2026-12-17)
//   양식 → Cloudflare Worker(contact.yongbi.cloud/send, worker/contact.js) → contact@yongbi.cloud 가 넘겨주는 운영자 메일함
//   봇 막기: Cloudflare Turnstile(대부분 사람은 클릭 없이 통과) + 숨은 칸(website, 봇만 채움) + Worker 가 출처 확인
//   siteKey 가 비어 있으면 양식 대신 메일 주소만 보여 줘요 (Turnstile 열쇠를 만들기 전에도 페이지가 쓸모 있게)
const CONTACT_FORM = { endpoint: "https://contact.yongbi.cloud/send", siteKey: "0x4AAAAAAGz0mPzAmUWQIUsV", mail: "contact@yongbi.cloud" };   // Turnstile 사이트 키 (공개용, 2026-12-17)
let turnstileLoad = null;
const loadTurnstile = () => turnstileLoad ||= new Promise((ok, fail) => {
  const s = document.createElement("script");
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  s.async = true;
  s.onload = ok;
  s.onerror = () => { turnstileLoad = null; fail(new Error("turnstile")); };
  document.head.append(s);
});

function renderContact() {
  document.title = "contact · yongbi.cloud";
  const mailLink = `<a href="mailto:${CONTACT_FORM.mail}">${CONTACT_FORM.mail}</a>`;
  if (!CONTACT_FORM.siteKey) {
    view.innerHTML = `
      <article class="post contact">
        <header class="post-head"><h1>Contact</h1></header>
        <div class="post-content rich"><p>공연·작업 제안이나 궁금한 점은 ${mailLink} 로 메일 주세요.</p></div>
      </article>`;
    return;
  }
  view.innerHTML = `
    <article class="post contact">
      <header class="post-head"><h1>Contact</h1><p class="post-lead">공연·작업 제안이나 궁금한 점을 남겨 주세요. 적어 주신 이메일로 답장드려요.</p></header>
      <form class="contact-form" novalidate>
        <label class="cf-field"><span>이름</span><input name="name" maxlength="60" autocomplete="name" required></label>
        <label class="cf-field"><span>답장 받을 이메일</span><input name="email" type="email" maxlength="120" autocomplete="email" required></label>
        <label class="cf-field"><span>내용</span><textarea name="message" rows="8" maxlength="5000" required></textarea></label>
        <!-- 봇 막기: 사람에게는 안 보이는 칸이에요. 비워 두세요 -->
        <label class="cf-hp" aria-hidden="true">웹사이트<input name="website" tabindex="-1" autocomplete="off"></label>
        <div class="cf-check" id="cf-turnstile"></div>
        <p class="cf-note">보내 주신 이름·이메일·내용은 답장에만 써요. <a href="main/privacy">개인정보처리방침</a></p>
        <div class="cf-foot">
          <button type="submit" class="cf-send">보내기</button>
          <p class="cf-status" role="status" aria-live="polite"></p>
        </div>
      </form>
    </article>`;
  const form = view.querySelector(".contact-form");
  const status = form.querySelector(".cf-status");
  const send = form.querySelector(".cf-send");
  const say = (t, bad = false) => { status.textContent = t; status.classList.toggle("bad", bad); };
  let token = "", widget = null;
  loadTurnstile().then(() => {
    if (!form.isConnected) return;   // 그사이 다른 페이지로 갔으면 그만
    widget = turnstile.render("#cf-turnstile", {
      sitekey: CONTACT_FORM.siteKey, theme: "dark", language: "ko",
      callback: (t) => { token = t; if (status.classList.contains("wait")) say(""); },
      "expired-callback": () => { token = ""; },
      "error-callback": () => { token = ""; say("로봇 확인을 불러오지 못했어요. 새로고침해 주세요", true); },
    });
  }).catch(() => say(`로봇 확인을 불러오지 못했어요. ${CONTACT_FORM.mail} 로 메일 주셔도 돼요`, true));

  form.addEventListener("input", () => { if (status.classList.contains("bad")) say(""); });   // 고치기 시작하면 빨간 안내는 지워요
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const bad = !d.name.trim() ? form.name : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()) ? form.email : !d.message.trim() ? form.message : null;
    if (bad) { say(bad === form.email ? "이메일 주소를 확인해 주세요" : "이름과 내용을 적어 주세요", true); bad.focus(); return; }
    if (!token) { say("로봇 확인이 끝날 때까지 잠시만 기다려 주세요"); status.classList.add("wait"); return; }
    send.disabled = true;
    say("보내는 중…");
    try {
      const res = await fetch(CONTACT_FORM.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...d, token }) });
      const r = await res.json().catch(() => ({}));
      if (!res.ok || !r.ok) throw new Error(r.error || "보내지 못했어요");
      form.innerHTML = `<p class="cf-done">보냈어요. 고마워요! 적어 주신 이메일로 답장드릴게요.</p>`;
    } catch (err) {
      say(`${err.message === "Failed to fetch" ? "연결이 안 됐어요" : err.message}. 계속 안 되면 ${CONTACT_FORM.mail} 로 메일 주세요`, true);
      token = "";
      if (widget !== null) turnstile.reset(widget);   // 통과표는 한 번만 쓸 수 있어서 새로 받아요
      send.disabled = false;
    }
  });
}

// ⑦ 주소의 /main/ 뒷부분을 보고 어떤 화면을 그릴지 결정 (= 간단한 "라우터")
//    /main → 메인, /main/music → 카테고리, /main/profile → 소개(예전 주소 /main/yongbi 는 profile 로 바꿔 줘요),
//    /main/post/글-제목 → 글, /main/tag/여행 → 태그
// 주소 → "music", "post/글-제목" 같은 이름 (메인이면 "")
function currentPage() {
  const path = decodeURIComponent(location.pathname).replace(/\/+$/, "");
  const m = path.match(/^\/main(?:\/(.*))?$/);
  return m ? (m[1] || "") : null;   // null = /main 밖 (yongbi.cloud/ 처럼)
}

// 글 찾기: 제목 주소로 먼저, 없으면 예전 글번호로도 찾아요 (예전에 공유한 링크용)
const findPost = (key) => sorted.find((p) => SLUGS[p.id] === key) || sorted.find((p) => p.id === key);

function route() {
  let page = currentPage() ?? "";
  // 소개 페이지 주소가 yongbi → profile 로 바뀜 (2026-12-23). 예전 주소·공유 링크는 새 주소로 (?p=2 같은 것도 그대로)
  if (page === "yongbi") { history.replaceState(null, "", "main/profile" + location.search); page = "profile"; }
  searchInput.value = "";
  // 탭 제목: 배포 때 만든 페이지 제목과 같게 (검색엔진이 자바스크립트를 실행한 뒤의 제목도 읽어요)
  //   글은 renderPost 가 "글 제목 · yongbi.cloud" 로 따로 정해요
  const first = page.split("/")[0];
  const section = page.startsWith("tag/") ? "#" + page.slice(4) : LABELS[first] ? LABELS[first].toLowerCase() : first;   // 카테고리는 화면 이름으로
  const listPage = page.match(/^([\w-]+)\/(\d+)$/);   // 목록형 카테고리의 2쪽부터 (main/youtube/2)
  document.title = section && !page.startsWith("post/") ? `${section}${listPage && CAT[listPage[1]]?.layout === "list" ? ` ${listPage[2]}페이지` : ""} · yongbi.cloud` : "yongbi.cloud";
  let active = page;
  if (page.startsWith("post/")) {
    const post = findPost(page.slice(5));
    renderPost(post?.id);
    active = post?.category;   // 글의 카테고리 메뉴에 밑줄
    // 예전 글번호 주소로 들어왔으면 제목 주소로 바꿔 보여 줘요
    if (post && postHref(post) !== "main/post/" + encodeURIComponent(page.slice(5))) history.replaceState(null, "", postHref(post));   // about 글은 main/about 으로
  }
  // [한 페이지 카테고리] about: 카드 목록 대신 그 글을 바로 보여 줘요 (2026-12-24, slug.js 의 pages)
  else if (Object.values(SLUGS.pages).includes(page)) {
    renderPost(Object.keys(SLUGS.pages).find((id) => SLUGS.pages[id] === page));
    active = page;
  }
  else if (page.startsWith("tag/")) renderTag(page.slice(4));
  else if (CAT[page.split("/")[0]] && CAT[page.split("/")[0]].layout === "list" && /^[\w-]+(\/\d+)?$/.test(page)) {
    active = page.split("/")[0];
    renderList(active, Number(page.split("/")[1]) || 1);
  }
  else if (CAT[page]) renderCategory(page);
  else if (page === "profile") renderAbout();
  else if (page === "privacy") renderPrivacy();
  else if (page === "contact") renderContact();
  else if (page === "") {
    renderHome();
    // [메인 주소] 메인은 yongbi.cloud/main 이에요. yongbi.cloud/ 로 들어와도 주소창을 /main 으로 바꿔 줘요
    //   (history.replaceState: 페이지를 다시 불러오지 않고 주소만 바꾸기. 뒤로 가기 기록도 늘지 않아요)
    if (location.pathname !== "/main") history.replaceState(null, "", "main");
  }
  else view.innerHTML = `<section class="page"><h2>페이지를 찾을 수 없어요</h2><p><a class="more" href="main">메인으로 돌아가기</a></p></section>`;
  // 방문 세기: 글은 글번호로(제목 주소가 바뀌어도 같은 글로 세게), 메인은 home, 없는 페이지는 안 세요
  const post = page.startsWith("post/") && findPost(page.slice(5));
  if (post) countView("post:" + post.id);
  else if (page.startsWith("post/") || view.querySelector(".page h2")?.textContent === "페이지를 찾을 수 없어요") { /* 안 셈 */ }
  else countView(page || "home");

  // 현재 메뉴에 밑줄 표시
  document.querySelectorAll(".nav a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href") === "main/" + active);
  });
  // 휴대폰: 지금 메뉴가 옆으로 밀려 안 보이면 보이는 곳까지 옮겨요
  const row = document.querySelector(".nav-links"), on = row && row.querySelector("a.active");
  if (on && row.scrollWidth > row.clientWidth) {
    const l = on.offsetLeft - row.offsetLeft, r = l + on.offsetWidth;
    if (l < row.scrollLeft || r > row.scrollLeft + row.clientWidth) row.scrollLeft = l - (row.clientWidth - on.offsetWidth) / 2;
  }
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------
// 방문 세기 (2026-12-17) — 관리자 "통계" 페이지용. Cloudflare Worker(worker/contact.js 의 /pv)로 보내요
//   보내는 것: 페이지 이름, 이 탭에서 처음 본 페이지인지, 처음이면 들어온 사이트 이름(google.com 같은 것)과
//   검색 사이트가 넘겨준 검색어만 (지역은 Worker 가 Cloudflare 의 짐작으로 나라·시도·도시 이름만 셈)
//   쿠키·IP·브라우저 정보는 보내지 않아요. yongbi.cloud 에서만, 미리보기(?preview=1)·자동 브라우저는 안 세요
//   운영자 본인 방문 빼기: https://yongbi.cloud/main?notrack=1 을 한 번 열면 그 브라우저는 안 세요 (?track=1 로 다시 셈)
// ---------------------------------------------------------
const VIEW_URL = "https://contact.yongbi.cloud/pv";
(() => {
  const q = new URLSearchParams(location.search);
  if (!q.has("notrack") && !q.has("track")) return;
  try {
    if (q.has("notrack")) localStorage.setItem("yb_notrack", "1"); else localStorage.removeItem("yb_notrack");
    alert(q.has("notrack") ? "이 브라우저에서 본 페이지는 이제 통계에 세지 않아요" : "이 브라우저에서 본 페이지를 다시 통계에 세요");
  } catch { /* 저장 못 하는 브라우저 */ }
  q.delete("notrack"); q.delete("track");
  history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
})();
function countView(key) {
  try {
    if (PREVIEW || !/^(www\.)?yongbi\.cloud$/.test(location.hostname) || navigator.webdriver) return;
    if (localStorage.getItem("yb_notrack") === "1") return;
    const first = !sessionStorage.getItem("yb_v");
    sessionStorage.setItem("yb_v", "1");
    let r = "", k = "";
    if (first && document.referrer) try {
      const u = new URL(document.referrer);
      r = u.hostname;
      // 검색 사이트가 주소에 검색어를 넘겨줄 때만 (네이버 query · 다음/빙/구글 q). 구글은 보통 안 넘겨줘요
      if (/(^|\.)(naver\.com|daum\.net|bing\.com|google\.[a-z.]+|zum\.com)$/.test(r))
        k = (u.searchParams.get("query") || u.searchParams.get("q") || "").trim().slice(0, 60);
    } catch { /* 이상한 주소 */ }
    navigator.sendBeacon(VIEW_URL, JSON.stringify({ p: String(key).slice(0, 120), v: first ? 1 : 0, r, k }));
  } catch { /* 통계는 못 보내도 블로그는 그대로 */ }
}

// 페이지를 새로 불러오지 않고 주소만 바꾼 뒤 화면 다시 그리기
//   (history.pushState: 주소창을 바꾸고 "뒤로 가기" 기록에도 남겨요)
function go(href) {
  history.pushState(null, "", href);
  route();
}

// 블로그 안 링크(main/…)를 누르면 페이지 새로고침 없이 바로 화면만 바꿔요
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;   // 새 탭 열기는 그대로
  const url = new URL(a.href);
  if (url.origin !== location.origin || !/^\/main(\/|$)/.test(url.pathname)) return;
  e.preventDefault();
  go(url.pathname);
});

// 예전 주소(main#music, main#post/글번호)로 들어오면 새 주소로 바꿔 줘요 → 이미 공유한 링크도 계속 열려요
if (location.hash.length > 1 && !location.hash.startsWith("#/")) {
  const old = decodeURIComponent(location.hash.slice(1));
  const post = old.startsWith("post/") && findPost(old.slice(5));
  history.replaceState(null, "", post ? postHref(post) : "main/" + old.split("/").map(encodeURIComponent).join("/"));
}

// [3단계] 카드 아무 곳이나 눌러도 그 글로 이동 (카테고리 링크는 원래대로)
view.addEventListener("click", (e) => {
  const c = e.target.closest(".card[data-id], .yt-item[data-id]");
  if (c && !e.target.closest("a")) go(postHref(findPost(c.dataset.id)));
});

// [3단계] 사진 크게 보기 (라이트박스): 본문·대표 사진을 누르면 <dialog> 창에 크게
const lightbox = document.querySelector("#lightbox");
view.addEventListener("click", (e) => {
  const img = e.target.closest(".post-content img, .post-hero img[data-zoom]");
  if (!img || img.closest("a")) return;                // 링크 카드 안 사진은 링크로 이동
  const fig = lightbox.querySelector("figure");
  let big = fig.querySelector("img");
  if (!big) { big = document.createElement("img"); fig.prepend(big); }
  big.src = img.src;
  big.alt = img.alt;
  lightbox.querySelector("figcaption").textContent = img.alt;
  lightbox.showModal();
});
lightbox.addEventListener("click", () => lightbox.close());   // 아무 데나 누르면 닫기 (Esc 키도 돼요)

// ⑧ 이벤트 연결: "이런 일이 생기면 → 이 함수 실행"
window.addEventListener("popstate", route);       // 뒤로 가기·앞으로 가기를 눌렀을 때
searchInput.addEventListener("input", () => {     // 검색창에 글자를 입력할 때
  const q = searchInput.value.trim();
  q ? renderSearch(q) : route();
  if (q && SEARCH_TAGS_ON) logSearch(q);   // [검색 키워드] 방문자 검색어 모으기 (보류 중엔 안 보내요)
});

// ⑨ 관리자 글쓰기 아이콘: 관리자 서버(내 컴퓨터, localhost)로 열었을 때만 보여요.
//    다른 사람이 보는 블로그에는 아이콘이 없고, 글을 저장하는 서버도 없어서 글을 쓸 수 없어요.
if (["localhost", "127.0.0.1"].includes(location.hostname)) {
  document.querySelector(".nav").insertAdjacentHTML("beforeend", `
    <a class="write" href="/admin/" title="새 글 쓰기 (관리자)" aria-label="새 글 쓰기">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>
    </a>`);
}

// ⑩ [복사 막기] 오른쪽 클릭(사진 저장), 글 복사·잘라내기, 사진 끌어다 놓기, 글자 드래그 선택을 막아요
//    검색창(입력칸)에서는 평소처럼 쓸 수 있어요
//    ※ 화면 캡처나 개발자 도구까지 막을 수는 없어요. "쉽게 가져가지 못하게" 하는 정도예요
const isField = (el) => el instanceof Element && el.closest("input, textarea");
for (const type of ["contextmenu", "copy", "cut", "dragstart", "selectstart"]) {
  document.addEventListener(type, (e) => { if (!isField(e.target)) e.preventDefault(); });
}

if (PREVIEW) {
  // 미리보기: 주소는 그대로 두고 그 글만. 블로그 안 링크는 누르지 않게 막아요(바깥 링크·카드는 새 탭으로 그대로)
  renderPost(PREVIEW.id);
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (a && !a.target) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
} else route();  // 처음 페이지가 열릴 때 한 번 실행
