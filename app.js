/* =========================================================
   app.js — 화면을 그리는 JavaScript
   흐름: 주소(#music 등) 확인 → 맞는 글 고르기 → HTML 만들어 화면에 넣기
   ========================================================= */

// ① 글을 최신 날짜순으로 정렬 (b와 a를 비교 → 큰 날짜가 앞으로)
const sorted = [...POSTS].sort((a, b) => b.date.localeCompare(a.date));

// 화면에서 자주 쓸 요소를 미리 찾아두기
const view = document.querySelector("#view");
const searchInput = document.querySelector("#search");

// 카테고리 영어 이름 → 화면에 보일 이름
const LABELS = { music: "Music", blog: "Blog", review: "Review", video: "Video" };

// "2026-11-27" → "2026. 11. 27"
const fmt = (d) => d.replaceAll("-", ". ");

// ② 글 하나를 카드 HTML로 만드는 함수
//    size: "feature"(대표), "wide"(중간), 기본(작은 카드)
function card(post, size = "") {
  return `
    <article class="card ${size}">
      <div class="card-img"><img src="${post.image}" alt="${post.title}"></div>
      <div class="card-body">
        <p class="meta"><a class="cat" href="#${post.category}">${LABELS[post.category]}</a>
           <time datetime="${post.date}">${fmt(post.date)}</time></p>
        <h3>${post.title}</h3>
        <p class="excerpt">${post.excerpt}</p>
        ${size === "feature" ? '<span class="more">Read more →</span>' : ""}
      </div>
    </article>`;
}

// ③ 메인(홈): 최신 1개 = 대표, 다음 2개 = 중간, 나머지 = 작은 카드
function renderHome() {
  const [first, ...rest] = sorted;
  const picks = rest.slice(0, 2);
  const others = rest.slice(2);
  view.innerHTML = `
    <section class="curation">
      <p class="eyebrow">CURATED · LATEST</p>
      ${card(first, "feature")}
      <div class="grid-2">${picks.map((p) => card(p, "wide")).join("")}</div>
    </section>
    <section class="more-stories">
      <div class="section-head"><h2>More Stories</h2><p>지난 기록</p></div>
      <div class="grid-3">${others.map((p) => card(p)).join("")}</div>
    </section>`;
}

// ④ 카테고리 페이지 (music / blog / review / video)
function renderCategory(cat) {
  const list = sorted.filter((p) => p.category === cat);
  view.innerHTML = `
    <section class="page">
      <div class="section-head"><h2>${LABELS[cat]}</h2><p>${list.length}개의 글</p></div>
      <div class="grid-3">${list.map((p) => card(p)).join("") || "<p>아직 글이 없어요.</p>"}</div>
    </section>`;
}

// ⑤ 소개 페이지 (yongbi)
//    내용은 profile.js (관리자 페이지 > 프로필 에서 수정)
function renderAbout() {
  const p = PROFILE;
  // 왼쪽: 사진 전체(자르지 않음) + 이름 캡션 / 오른쪽: 소개 글
  view.innerHTML = `
    <section class="page about ${p.avatar ? "" : "no-photo"}">
      ${p.avatar ? `
      <figure class="portrait">
        <div class="portrait-frame"><img src="${esc(p.avatar)}" alt="${esc(p.name)} 프로필 사진"></div>
        <figcaption>${esc(p.name)}</figcaption>
      </figure>` : ""}
      <div class="about-text">
        <p class="eyebrow">${esc(p.eyebrow)}</p>
        <h2>${esc(p.headline)}</h2>
        <span class="about-rule" aria-hidden="true"></span>
        <div class="bio md">${MD.render(p.bio)}</div>
        ${p.interests.length ? `
        <p class="about-label">Interests</p>
        <ul class="interests">${p.interests.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        ${p.links.length ? `
        <p class="about-label">Links</p>
        <div class="profile-links">${p.links.map((l) =>
          `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join("")}</div>` : ""}
      </div>
    </section>`;
}

// 글자 안의 < > 같은 기호를 안전하게 바꿈
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// ⑥ 검색 결과 (제목 + 요약에서 찾기, 대소문자 무시)
function renderSearch(q) {
  const k = q.toLowerCase();
  const list = sorted.filter((p) => (p.title + p.excerpt).toLowerCase().includes(k));
  view.innerHTML = `
    <section class="page">
      <div class="section-head"><h2>“${q}”</h2><p>검색 결과 ${list.length}개</p></div>
      <div class="grid-3">${list.map((p) => card(p)).join("") || "<p>찾는 글이 없어요.</p>"}</div>
    </section>`;
}

// ⑦ 주소의 # 부분을 보고 어떤 화면을 그릴지 결정 (= 간단한 "라우터")
function route() {
  const page = location.hash.slice(1);   // "#music" → "music"
  searchInput.value = "";
  if (LABELS[page]) renderCategory(page);
  else if (page === "yongbi") renderAbout();
  else renderHome();

  // 현재 메뉴에 밑줄 표시
  document.querySelectorAll(".nav a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href") === "#" + page);
  });
  window.scrollTo(0, 0);
}

// ⑧ 이벤트 연결: "이런 일이 생기면 → 이 함수 실행"
window.addEventListener("hashchange", route);     // 메뉴 클릭으로 주소가 바뀔 때
searchInput.addEventListener("input", () => {     // 검색창에 글자를 입력할 때
  const q = searchInput.value.trim();
  q ? renderSearch(q) : route();
});

// ⑨ 관리자 글쓰기 아이콘: 관리자 서버(내 컴퓨터, localhost)로 열었을 때만 보여요.
//    다른 사람이 보는 블로그에는 아이콘이 없고, 글을 저장하는 서버도 없어서 글을 쓸 수 없어요.
if (["localhost", "127.0.0.1"].includes(location.hostname)) {
  document.querySelector(".nav").insertAdjacentHTML("beforeend", `
    <a class="write" href="/admin/" title="새 글 쓰기 (관리자)" aria-label="새 글 쓰기">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>
    </a>`);
}

route();  // 처음 페이지가 열릴 때 한 번 실행
