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
//   쓰는 곳: 메인 대표 글(1번 고정 글), 메인 칼럼, 카테고리 페이지, youtube 목록
const pinValue = (p) => (p.pinned === true ? 1 : Number(p.pinned) || 0);
const pinFirst = (list) => [...list].sort((a, b) =>
  (pinValue(a) || Number.MAX_SAFE_INTEGER) - (pinValue(b) || Number.MAX_SAFE_INTEGER) || b.date.localeCompare(a.date));

// [주소] 글 주소는 제목으로 만들어요: main/post/글-제목 (규칙은 slug.js)
const SLUGS = Slug.map(POSTS);
const postHref = (p) => "main/post/" + encodeURIComponent(SLUGS[p.id]);

// 화면에서 자주 쓸 요소를 미리 찾아두기
const view = document.querySelector("#view");
const searchInput = document.querySelector("#search");

// 카테고리 영어 이름 → 화면에 보일 이름
const LABELS = { music: "Music", blog: "Blog", review: "Review", video: "Video", youtube: "YouTube" };
// 메인 화면 칼럼 4칸에 나오는 카테고리 (youtube 는 자기 페이지에서 목록으로 보여 줘요)
const HOME_COLUMNS = ["music", "blog", "review", "video"];

// 글의 썸네일: 직접 올린 대표 이미지 → 없으면 유튜브 썸네일 자동 사용
//   유튜브 썸네일은 크기별로 이름이 달라요. 큰 것부터 차례로 시도해요
//   maxresdefault 1280×720 (720p 이상으로 올린 영상만 있음) → sddefault 640×480 → hqdefault 480×360 (늘 있음)
//   sd·hq 는 4:3 이라 위아래에 검은 띠가 있어요 → 아래 ytThumbCheck 가 띠를 잘라 내요
const YT_SIZES = ["maxresdefault", "sddefault", "hqdefault"];
function thumbOf(p) {
  if (p.image) return p.image;
  const yt = MD.youtubeId(p.media || "");
  return yt ? `https://i.ytimg.com/vi/${yt}/${YT_SIZES[0]}.jpg` : "";
}
// 유튜브 썸네일이 없으면(404 → 회색 120×90 그림이 오거나 오류) 한 단계 작은 크기로 바꿔요
function ytThumbCheck(e) {
  const img = e.target;
  if (img.tagName !== "IMG") return;
  const m = img.src.match(/^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\/(\w+)\.jpg$/);
  if (!m) return;
  const missing = e.type === "error" || img.naturalWidth <= 120;
  const next = YT_SIZES[YT_SIZES.indexOf(m[2]) + 1];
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
        <img src="${esc(thumbOf(post))}" alt="${esc(post.title)}">
        ${badge ? `<span class="play-badge" aria-label="${kind === "audio" ? "음악" : "영상"} 있음">${badge}</span>` : ""}
      </div>
      <div class="card-body">
        <p class="meta"><a class="cat" href="main/${post.category}">${LABELS[post.category]}</a>
           <time datetime="${post.date}">${fmt(post.date)}</time></p>
        <h3><a href="${postHref(post)}">${esc(post.title)}</a></h3>
        <p class="excerpt">${esc(post.excerpt)}</p>
        ${size === "feature" ? `<a class="more" href="${postHref(post)}">글 읽기</a>` : ""}
      </div>
    </article>`;
}

// ③ 메인(홈) — 매거진 구조
//    위: 최신 글이 오른쪽에서 왼쪽으로 흘러가는 띠 → 가운데: 대표 글 1개 → 아래: 카테고리별 칼럼
function renderHome() {
  // [편집기 업그레이드] "메인 대표 글로 고정" 한 글이 있으면 그 글이 대표, 없으면 최신 글
  const first = pinFirst(sorted)[0];   // 고정 글이 있으면 1번 고정 글, 없으면 최신 글
  // [다듬기] 대표 글은 띠와 칼럼에서 빼요 → 같은 사진이 한 화면에 여러 번 나오지 않게
  const others = sorted.filter((p) => p !== first);
  view.innerHTML = `
    ${ticker(others.slice(0, 10))}
    ${featureSplit(first)}
    <section class="cat-rows" aria-label="카테고리별 새 글">
      ${HOME_COLUMNS.map((cat) => catRow(cat, pinFirst(others))).join("")}
    </section>`;
}

// ③-0 대표 글 (bombmagazine 글 머리 참고): 왼쪽 = 3:4 사진, 오른쪽 = 글씨(왼쪽 정렬)
function featureSplit(post) {
  const link = `${postHref(post)}`;
  return `
    <section class="feature-split" aria-label="대표 글">
      <a class="feature-photo" href="${link}" tabindex="-1" aria-hidden="true">
        <img src="${esc(thumbOf(post))}" alt="">
      </a>
      <div class="feature-text">
        <a class="cat" href="main/${post.category}">${LABELS[post.category]}</a>
        <h2><a href="${link}">${esc(post.title)}</a></h2>
        ${post.excerpt ? `<p class="feature-lead">${esc(post.excerpt)}</p>` : ""}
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
        <img src="${esc(thumbOf(p))}" alt="" loading="lazy">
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
        <img src="${esc(thumbOf(p))}" alt="" loading="lazy">
        ${p.excerpt ? `<span class="box-reveal"><span class="box-excerpt">${esc(p.excerpt)}</span><span class="box-read">글 읽기</span></span>` : ""}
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
    `<a href="main/${c}"${c === active ? ' class="active" aria-current="true"' : ""}>${c}</a>`).join("");
  return `
    <aside class="post-side">
      <nav aria-label="카테고리">${links}</nav>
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

// ④ 카테고리 페이지 (music / blog / review / video)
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

// ④-2 youtube 페이지: 영상 포트폴리오 (목록형)
//   한 줄에 영상 하나: 왼쪽 16:9 썸네일 + 오른쪽 제목(굵고 크게)·설명(작고 얇게)
//   영상 사이에는 천천히 흘러가는 필름 모양 구분선, 한 페이지에 10개씩 (main/youtube, main/youtube/2 …)
const YT_PER_PAGE = 10;
const FILM = `<div class="film" aria-hidden="true"><span></span></div>`;

function ytItem(p) {
  const href = postHref(p);
  return `
    <article class="yt-item" data-id="${esc(p.id)}">
      <a class="yt-thumb" href="${href}" data-media="${esc(p.media || "")}" tabindex="-1" aria-hidden="true">
        <img src="${esc(thumbOf(p))}" alt="" loading="lazy">
      </a>
      <div class="yt-text">
        <h3><a href="${href}">${esc(p.title)}</a></h3>
        ${p.excerpt ? `<p class="yt-desc">${esc(p.excerpt)}</p>` : ""}
        <time datetime="${p.date}">${fmt(p.date)}</time>
      </div>
    </article>`;
}

function renderYoutube(n) {
  const list = pinFirst(sorted.filter((p) => p.category === "youtube"));
  const pages = Math.max(1, Math.ceil(list.length / YT_PER_PAGE));
  n = Math.min(Math.max(1, n || 1), pages);
  const items = list.slice((n - 1) * YT_PER_PAGE, n * YT_PER_PAGE);
  const pageHref = (i) => i === 1 ? "main/youtube" : `main/youtube/${i}`;
  const pager = pages < 2 ? "" : `
    <nav class="pager" aria-label="페이지">
      ${n > 1 ? `<a href="${pageHref(n - 1)}">이전</a>` : ""}
      ${Array.from({ length: pages }, (_, i) => i + 1).map((i) => i === n
        ? `<span aria-current="page">${i}</span>` : `<a href="${pageHref(i)}">${i}</a>`).join("")}
      ${n < pages ? `<a href="${pageHref(n + 1)}">다음</a>` : ""}
    </nav>`;
  withSide("youtube", `
    <section class="page yt-page">
      <div class="cat-row-head">
        <h2>YouTube</h2>
        <span class="cat-count">영상 ${list.length}편${pages > 1 ? ` · ${n} / ${pages} 페이지` : ""}</span>
      </div>
      ${items.length ? `<div class="yt-list">${FILM}${items.map(ytItem).join(FILM)}${FILM}</div>` : "<p>아직 영상이 없어요.</p>"}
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

// ⑤ 소개 페이지 (yongbi) — 토성 고리를 공전하는 점성술 카드
//    내용은 profile.js (관리자 페이지 > 프로필). personas = 역할별 소개 (예: 직장인 · DJ · 퍼커셔니스트)
//    - 가운데 토성(SVG로 직접 그림), 카드들이 고리를 따라 공전(타원 궤도)하면서 자전해요
//      앞쪽(아래)으로 오면 크고 밝게 그림 면, 뒤쪽(위)으로 가면 작아지고 행성 뒤로 숨으며 뒷면이 보여요
//    - 카드를 누르면 공전이 멈추고, 그 카드가 정면으로 튀어나오며 커지고 약력이 떠올라요
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

// 토성 그림 (SVG). 좌표 단위: 가운데가 (0,0), 가로 1000 · 세로 640 화면 기준
//   part: "back" = 고리의 뒤쪽 절반(행성 뒤), "planet" = 행성, "front" = 고리의 앞쪽 절반(행성 앞)
const SAT = { tilt: -12, ringY: 0.27, planetR: 118 };
// 고리 = 가는 고리 여러 줄(진짜 토성처럼 C·B·A 고리와 카시니 틈). 반지름마다 밝기가 달라요
//   색은 배경과 미리 섞은 "불투명" 색이라, 앞·뒤 절반이 겹치는 경계에 줄(이음매)이 생기지 않아요
function ringBright(r) {
  if (r < 200) return 0;
  if (r < 242) return 0.16 + 0.12 * (r - 200) / 42;          // C 고리: 흐리게
  if (r < 300) return 0.72 + 0.28 * Math.sin(((r - 242) / 58) * Math.PI); // B 고리: 가장 밝고 넓게
  if (r < 312) return 0;                                      // 카시니 틈
  if (r < 354) return r >= 340 && r < 343 ? 0 : 0.5 + 0.1 * Math.sin(r * 0.21); // A 고리 (+ 가는 엥케 틈)
  if (r >= 362 && r < 365) return 0.3;                        // F 고리: 실 같은 한 줄
  return 0;
}
const RINGLETS = (() => {
  const out = [];
  for (let r = 200; r < 366; r += 2) {
    const b = ringBright(r);
    if (!b) continue;
    const t = Math.max(0, Math.min(1, b + 0.07 * Math.sin(r * 1.7)));   // 아주 미세한 결
    const tone = `color-mix(in srgb, var(--sat-ring-light) ${Math.round(t * 100)}%, var(--sat-ring-dark))`;
    out.push(`<circle r="${r}" style="stroke: color-mix(in srgb, ${tone} ${Math.round(18 + 82 * b)}%, var(--bg))"/>`);
  }
  return out.join("");
})();

// 별: 바둑판처럼 줄 서 보이지 않게, 정해진 씨앗으로 흩뿌린 점 (새로고침해도 같은 자리)
function starsSVG() {
  let s = 20261130;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  let dots = "";
  for (let i = 0; i < 170; i++) {
    const big = rnd() < 0.06;
    dots += `<circle cx="${(rnd() * 1600).toFixed(1)}" cy="${(rnd() * 1000).toFixed(1)}" r="${(big ? 1.3 : 0.5 + rnd() * 0.6).toFixed(2)}" opacity="${(big ? 0.7 : 0.15 + rnd() * 0.4).toFixed(2)}"/>`;
  }
  return `<svg class="stars" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${dots}</svg>`;
}

function saturnSVG(part) {
  const ring = `
    <g transform="rotate(${SAT.tilt})"><g transform="scale(1 ${SAT.ringY})"${part === "front" ? ` clip-path="url(#sat-clip-front)"` : ""}>
      <g fill="none" stroke-width="2.6">${RINGLETS}</g>
    </g></g>`;
  const defs = `
    <defs>
      <linearGradient id="sat-bands" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color: var(--sat-band-3)"/><stop offset="0.18" style="stop-color: var(--sat-band-1)"/>
        <stop offset="0.3" style="stop-color: var(--sat-band-2)"/><stop offset="0.42" style="stop-color: var(--sat-band-1)"/>
        <stop offset="0.55" style="stop-color: var(--sat-band-4)"/><stop offset="0.66" style="stop-color: var(--sat-band-2)"/>
        <stop offset="0.8" style="stop-color: var(--sat-band-1)"/><stop offset="1" style="stop-color: var(--sat-band-3)"/>
      </linearGradient>
      <radialGradient id="sat-shade" cx="0.34" cy="0.3" r="0.82">
        <stop offset="0.42" style="stop-color: var(--sat-shade); stop-opacity: 0"/><stop offset="0.8" style="stop-color: var(--sat-shade); stop-opacity: 0.6"/><stop offset="1" style="stop-color: var(--sat-shade); stop-opacity: 0.94"/>
      </radialGradient>
      <clipPath id="sat-clip-${part}"><rect x="-400" y="${part === "back" ? -400 : 0}" width="800" height="400"/></clipPath>
    </defs>`;
  const planet = `
    <g transform="rotate(${SAT.tilt})">
      <circle r="${SAT.planetR}" fill="url(#sat-bands)"/>
      <circle r="${SAT.planetR}" fill="url(#sat-shade)"/>
    </g>`;
  return `<svg class="sat sat-${part}" viewBox="-500 -320 1000 640" aria-hidden="true">${defs}${part === "planet" ? planet : ring}</svg>`;
}

// 점성술(타로) 카드 한 장: 앞면 = 로마 숫자 · 아치 창 속 사진 · 이름 / 뒷면 = 금색 별 문양
function tarotCard(r, i) {
  return `
    <button type="button" class="tarot" data-i="${i}" aria-label="${esc(r.label)} 카드 — 눌러서 약력 보기">
      <span class="tarot-in">
        <span class="tarot-face tarot-front">
          <span class="tarot-num">${ROMAN[i] || i + 1}</span>
          <span class="tarot-window">${r.photo ? `<img src="${esc(r.photo)}" alt="" draggable="false">` : ""}</span>
          <span class="tarot-name">${esc(r.label)}</span>
        </span>
        <span class="tarot-face tarot-back" aria-hidden="true">
          <svg viewBox="0 0 120 160"><g fill="none" stroke="currentColor" stroke-width="0.8">
            <circle cx="60" cy="80" r="30"/><circle cx="60" cy="80" r="21"/><ellipse cx="60" cy="80" rx="46" ry="12" transform="rotate(-12 60 80)"/>
            <path d="M60 30v10M60 120v10M10 80h10M100 80h10M25 45l7 7M95 115l-7-7M95 45l-7 7M25 115l7-7"/>
          </g><path fill="currentColor" d="M60 70l2.6 7.4L70 80l-7.4 2.6L60 90l-2.6-7.4L50 80l7.4-2.6z"/></svg>
        </span>
      </span>
    </button>`;
}

function renderAbout() {
  const p = PROFILE;
  const list = (p.personas || []).filter((r) => r.label);
  if (!list.length) return renderAboutSimple();

  const textHTML = (r) => `
    <h2 class="role-name"><span>${esc(r.label)}</span></h2>
    ${r.headline ? `<p class="role-head">${esc(r.headline)}</p>` : ""}
    ${r.bio ? `<div class="bio md">${MD.render(r.bio)}</div>` : ""}
    ${(r.history || []).length ? `
    <h3>약력</h3>
    <ol class="history">${r.history.map((h) => `<li><span class="when">${esc(h.when)}</span><span class="what">${esc(h.what)}</span></li>`).join("")}</ol>` : ""}`;

  view.innerHTML = `
    <section class="page saturn-page">
      <h2 class="sr-only">${esc(p.name || "yongbi")} 소개</h2>
      <div class="orbit-stage">
        ${starsSVG()}${saturnSVG("back")}${saturnSVG("planet")}${saturnSVG("front")}
        ${list.map(tarotCard).join("")}
        <div class="orbit-panel" role="dialog" aria-modal="false" aria-label="약력" hidden>
          <button type="button" class="orbit-close" aria-label="닫기">닫기</button>
          <div class="role-text"></div>
        </div>
      </div>
      <p class="orbit-hint">카드를 누르면 약력이 열려요</p>
      ${p.interests.length || p.links.length ? `
      <div class="about-extra">
        ${p.interests.length ? `<div><h3>관심사</h3><ul class="interests-plain">${p.interests.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
        ${p.links.length ? `<div><h3>링크</h3><div class="profile-links">${p.links.map((l) =>
          `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("")}</div></div>` : ""}
      </div>` : ""}
    </section>`;

  const stage = view.querySelector(".orbit-stage");
  const cards = [...stage.querySelectorAll(".tarot")];
  const panel = stage.querySelector(".orbit-panel");
  const box = panel.querySelector(".role-text");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const n = cards.length;
  let angle = Math.PI / 2;      // 0번 카드가 맨 앞(아래)에서 시작
  let open = -1;                // 열린 카드 번호 (-1 = 없음)
  let hover = false;
  let last = performance.now();
  let geo = null;

  // 화면 크기에 맞춰 SVG 좌표(1000×640)를 실제 픽셀로 바꾸는 비율 · 카드 크기
  function measure() {
    const w = stage.clientWidth, h = stage.clientHeight;
    const k = Math.min(w / 1000, h / 640);
    const cw = Math.max(84, Math.min(150, 150 * k * 1.15));
    stage.style.setProperty("--card-w", cw + "px");
    geo = { w, h, k, cw, ch: cw * 4 / 3 };
  }

  // 카드 i 의 궤도 위치: 고리 가운데(반지름 300)를 따라 타원으로, 토성과 같은 각도로 기울여서
  function orbitPos(i) {
    const t = angle + (i * 2 * Math.PI) / n;
    const rx = 300, ry = 300 * SAT.ringY;
    const x0 = rx * Math.cos(t), y0 = ry * Math.sin(t);
    const tr = (SAT.tilt * Math.PI) / 180;
    const x = x0 * Math.cos(tr) - y0 * Math.sin(tr), y = x0 * Math.sin(tr) + y0 * Math.cos(tr);
    const depth = Math.sin(t);                                 // 1 = 맨 앞(아래), -1 = 맨 뒤(위)
    const scale = 0.62 + 0.38 * (depth + 1) / 2;               // 뒤로 갈수록 작게
    const spin = ((t - Math.PI / 2) * 180) / Math.PI;           // 자전: 맨 앞에서 정면(0°), 맨 뒤에서 뒷면(180°)
    return { x: geo.w / 2 + x * geo.k, y: geo.h / 2 + y * geo.k - geo.ch * 0.32 * scale, scale, depth, spin };
  }

  function place() {
    cards.forEach((c, i) => {
      if (i === open) return;
      const o = orbitPos(i);
      c.style.transform = `translate3d(${o.x - geo.cw / 2}px, ${o.y - geo.ch / 2}px, 0) scale(${o.scale})`;
      c.style.setProperty("--spin", (still ? 0 : o.spin) + "deg");
      c.style.zIndex = o.depth > 0 ? 6 : 2;                      // 앞쪽이면 토성·앞 고리 위, 뒤쪽이면 토성 뒤
      c.style.setProperty("--dim", (0.55 + 0.45 * (o.depth + 1) / 2).toFixed(3));
    });
  }

  // 공전: 1초에 약 9°, 마우스를 카드에 올리거나 카드를 열었을 때·탭이 안 보일 때는 멈춰요
  function tick(now) {
    if (!document.body.contains(stage)) return;                  // 다른 페이지로 가면 끝
    const dt = Math.min(now - last, 64); last = now;
    if (!still && open < 0 && !hover && !document.hidden) angle -= dt * 0.00016;
    place();
    requestAnimationFrame(tick);
  }

  function openCard(i) {
    if (open === i) return;
    if (open >= 0) closeCard(true);
    open = i;
    const c = cards[i];
    const wide = geo.w > 760;
    const target = wide ? Math.min(geo.h * 0.78, 460) * 0.75 : Math.min(geo.w * 0.5, 220);   // 열린 카드 폭
    const th = target * 4 / 3;
    const cx = wide ? geo.w * 0.27 : geo.w / 2, cy = wide ? geo.h / 2 : th / 2 + 16;
    // 확대(scale) 대신 카드를 진짜 크기로 바꿔요 → 1px 선·글자·사진이 열린 뒤에도 선명해요
    // 순서: ① 큰 크기로 바꾸되 지금 보이는 모습과 똑같아 보이게 줄여 두고 ② transform 만 움직여 커지게 (FLIP)
    const o = orbitPos(i);
    c.classList.remove("flying");
    c.style.setProperty("--card-w", target + "px");
    c.style.transform = `translate3d(${o.x - target / 2}px, ${o.y - th / 2}px, 0) scale(${(geo.cw * o.scale) / target})`;
    void c.offsetWidth;
    c.classList.add("flying", "is-open");
    c.style.zIndex = 20;
    c.style.setProperty("--spin", "0deg");
    c.style.setProperty("--dim", "1");
    c.style.transform = `translate3d(${cx - target / 2}px, ${cy - th / 2}px, 0) scale(1)`;
    stage.style.setProperty("--open-h", Math.round(th + 40) + "px");   // 휴대폰: 열린 카드 아래로 약력이 오게
    stage.classList.add("opened");
    box.innerHTML = textHTML(list[i]);
    [...box.children].forEach((el, j) => el.style.setProperty("--d", j));
    panel.hidden = false;
    box.classList.remove("in"); void box.offsetWidth; box.classList.add("in");
    panel.querySelector(".orbit-close").focus({ preventScroll: true });
  }

  function closeCard(silent) {
    if (open < 0) return;
    const c = cards[open];
    open = -1;
    stage.classList.remove("opened");
    panel.hidden = true;
    c.classList.remove("is-open");
    // 닫을 때는 반대로: 원래 크기로 바꾸되 지금 큰 모습 그대로 보이게 → 궤도 자리로 날아가며 작아져요
    const r = c.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    c.classList.remove("flying");
    c.style.removeProperty("--card-w");
    c.style.transform = `translate3d(${r.left - sr.left + r.width / 2 - geo.cw / 2}px, ${r.top - sr.top + r.height / 2 - geo.ch / 2}px, 0) scale(${r.width / geo.cw})`;
    void c.offsetWidth;
    c.classList.add("flying");
    place();                                                     // 궤도 자리로 (flying 이라 부드럽게 날아가요)
    setTimeout(() => c.classList.remove("flying"), 900);
    if (!silent) c.focus({ preventScroll: true });
  }

  stage.addEventListener("click", (e) => {
    const c = e.target.closest(".tarot");
    if (c) { openCard(Number(c.dataset.i)); return; }
    if (e.target.closest(".orbit-close") || !e.target.closest(".orbit-panel")) closeCard();
  });
  stage.addEventListener("pointerover", (e) => { hover = !!e.target.closest(".tarot"); });
  stage.addEventListener("pointerleave", () => { hover = false; });
  document.addEventListener("keydown", function onEsc(e) {
    if (!document.body.contains(stage)) return document.removeEventListener("keydown", onEsc);
    if (e.key === "Escape") closeCard();
  });
  addEventListener("resize", () => { if (document.body.contains(stage)) { measure(); if (open >= 0) { const i = open; open = -1; cards[i].classList.remove("is-open"); openCard(i); } } });

  measure();
  place();
  requestAnimationFrame((t) => { last = t; tick(t); });
}

// (약력이 없을 때) 예전 모양: 사진 한 장 + 소개 글
function renderAboutSimple() {
  const p = PROFILE;
  view.innerHTML = `
    <section class="page about ${p.avatar ? "" : "no-photo"}">
      ${p.avatar ? `
      <figure class="portrait">
        <div class="portrait-frame"><img src="${esc(p.avatar)}" alt="${esc(p.name)} 프로필 사진"></div>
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
  const list = sorted.filter((p) => (p.title + " " + p.excerpt + " " + (p.tags || []).join(" ")).toLowerCase().includes(k));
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
           <time datetime="${post.date}">${fmt(post.date)}</time></p>
        <h1>${esc(post.title)}</h1>
        ${post.excerpt ? `<p class="post-lead">${esc(post.excerpt)}</p>` : ""}
      </header>

      ${heroMedia(post, body)}

      <div class="post-content md rich">
        ${affNotes.length ? `<p class="aff-note">${affNotes.join("<br>")}</p>` : ""}
        ${body || `<p class="muted">${esc(post.excerpt)}</p>`}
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
      <img src="${esc(thumbOf(p))}" alt="">
      <span><small>${label}</small>${esc(p.title)}</span>
    </a>`;
}

// ⑦ 주소의 /main/ 뒷부분을 보고 어떤 화면을 그릴지 결정 (= 간단한 "라우터")
//    /main → 메인, /main/music → 카테고리, /main/yongbi → 소개,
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
  const page = currentPage() ?? "";
  searchInput.value = "";
  // 탭 제목: 배포 때 만든 페이지 제목과 같게 (검색엔진이 자바스크립트를 실행한 뒤의 제목도 읽어요)
  //   글은 renderPost 가 "글 제목 · yongbi.cloud" 로 따로 정해요
  const section = page.startsWith("tag/") ? "#" + page.slice(4) : page.split("/")[0];
  document.title = section && !page.startsWith("post/") ? `${section}${/^youtube\/\d+$/.test(page) ? ` ${page.split("/")[1]}페이지` : ""} · yongbi.cloud` : "yongbi.cloud";
  let active = page;
  if (page.startsWith("post/")) {
    const post = findPost(page.slice(5));
    renderPost(post?.id);
    active = post?.category;   // 글의 카테고리 메뉴에 밑줄
    // 예전 글번호 주소로 들어왔으면 제목 주소로 바꿔 보여 줘요
    if (post && SLUGS[post.id] !== page.slice(5)) history.replaceState(null, "", postHref(post));
  }
  else if (page.startsWith("tag/")) renderTag(page.slice(4));
  else if (/^youtube(\/\d+)?$/.test(page)) { renderYoutube(Number(page.split("/")[1]) || 1); active = "youtube"; }
  else if (LABELS[page]) renderCategory(page);
  else if (page === "yongbi") renderAbout();
  else if (page === "") {
    renderHome();
    // [메인 주소] 메인은 yongbi.cloud/main 이에요. yongbi.cloud/ 로 들어와도 주소창을 /main 으로 바꿔 줘요
    //   (history.replaceState: 페이지를 다시 불러오지 않고 주소만 바꾸기. 뒤로 가기 기록도 늘지 않아요)
    if (location.pathname !== "/main") history.replaceState(null, "", "main");
  }
  else view.innerHTML = `<section class="page"><h2>페이지를 찾을 수 없어요</h2><p><a class="more" href="main">메인으로 돌아가기</a></p></section>`;

  // 현재 메뉴에 밑줄 표시
  document.querySelectorAll(".nav a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href") === "main/" + active);
  });
  window.scrollTo(0, 0);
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
