/* =========================================================
   by_yongbi CMS 화면 동작
   구성: ① 공통 도우미 → ② 로그인 → ③ 화면 이동(라우터)
         → ④ 글 목록 → ⑤ 글 편집기 → ⑥ 미디어 → ⑦ 설정 → ⑧ 시작
   ========================================================= */

// ---------------------------------------------------------
// ① 공통 도우미
// ---------------------------------------------------------
const $ = (sel, el = document) => el.querySelector(sel);
const page = $("#page");
// 카테고리 (2026-12-05): 서버(categories.js)에서 받아요. 관리자 "카테고리" 화면에서 고치면 다시 받아요
let CATS = [];          // [{ id, name, layout, home, color }] 순서대로
let LABELS = {};        // id → 화면 이름
async function loadCategories() {
  CATS = (await call("/api/categories")).categories;
  LABELS = Object.fromEntries(CATS.map((c) => [c.id, c.name]));
}
const catOptions = () => CATS.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
const catColor = (id) => (CATS.find((c) => c.id === id) || {}).color || "var(--text-dim)";

// "블로그 보기" 링크가 갈 곳
//   인터넷(admin.yongbi.cloud)에서 열었으면 → 인터넷 블로그 https://yongbi.cloud/ (배포된 내용)
//   내 컴퓨터(localhost)에서 열었으면      → 내 컴퓨터 블로그 ../ (발행만 해도 바로 보임)
const BLOG = location.hostname === "admin.yongbi.cloud" ? "https://yongbi.cloud/" : "../";
document.querySelectorAll("[data-blog-link]").forEach((a) => (a.href = BLOG));
const KIND_LABEL = { image: "이미지", video: "영상", audio: "음악" };

// 글자 안의 < > 같은 기호를 안전하게 바꿈 (화면이 깨지거나 코드가 실행되지 않게)
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function today() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
const fmtTime = (iso) => new Date(iso).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });

// 서버에 요청 보내기. 문자열(JSON)이면 JSON으로, 파일이면 그대로 보냄
async function call(url, options = {}) {
  const headers = typeof options.body === "string" ? { "Content-Type": "application/json" } : {};
  const res = await fetch(url, { ...options, headers: { ...headers, ...options.headers } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { showAuth(false); throw new Error("다시 로그인해 주세요"); }
  if (!res.ok) throw new Error(data.error || "오류가 났어요");
  return data;
}

// 오른쪽 아래에 잠깐 떴다 사라지는 알림
function toast(message, type = "ok") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  $("#toasts").append(el);
  setTimeout(() => el.remove(), 3200);
}

// 파일 여러 개 올리기
// owner: 어느 글에서 올렸는지 (글번호 또는 새 글 임시표) — 글쓰기의 고르기 창이 "이 글 사진만" 보여 줄 때 써요
async function uploadFiles(files, owner = "") {
  const done = [];
  for (const file of files) {
    try {
      done.push(await call("/api/media?name=" + encodeURIComponent(file.name) + (owner ? "&owner=" + encodeURIComponent(owner) : ""), { method: "POST", body: file }));
      toast(`올렸어요: ${file.name}`);
    } catch (err) {
      toast(`${file.name} — ${err.message}`, "error");
    }
  }
  return done;
}

// 사진 편집 (2026-12-23, photo-edit.js): 편집 창을 열고, 저장하면 원본 파일 자리에 덮어써요 (사용자 요청 — 새 파일을 만들지 않음)
//   주소가 그대로라 이 사진을 쓰는 글·프로필이 모두 같이 바뀌어요. 돌려주는 값 = 파일 정보 (취소 = null)
async function editPhoto(src) {
  const rel = decodeURIComponent(src.split("?")[0]).replace(/^(\.\.\/|\/)+/, "");   // "/assets/…", "../assets/…" → "assets/…"
  const file = await PhotoEdit.open(src, rel.split("/").pop());
  if (!file) return null;
  try {
    const m = await call("/api/media?path=" + encodeURIComponent(rel), { method: "PUT", body: file });
    toast("원본 사진을 편집한 사진으로 바꿨어요");
    return m;
  } catch (err) { toast(err.message, "error"); return null; }
}
const editable = (m) => m.kind === "image" && m.deletable && !/\.gif$/i.test(m.path);   // 내가 올린 사진만, 움직이는 gif 는 편집하면 멈춰서 빼요
// 같은 주소의 사진을 덮어쓰면 브라우저가 예전 그림을 기억해서 → 화면에 보일 때만 뒤에 ?v=바뀐시각 을 붙여요 (저장되는 주소엔 안 붙음)
const fresh = (m) => (m.updatedAt ? "?v=" + new Date(m.updatedAt).getTime() : "");

// 미디어 썸네일 HTML
function thumb(m) {
  if (m.kind === "image") return `<img src="../${esc(m.path)}${fresh(m)}" alt="" loading="lazy">`;
  if (m.kind === "video") return `<video src="../${esc(m.path)}#t=0.5" muted preload="metadata"></video><span class="kind-icon">▶</span>`;
  if (m.kind === "doc") return `<span class="kind-icon doc">PDF</span>`;
  return `<span class="kind-icon audio">♪</span>`;
}

// ---------------------------------------------------------
// ② 로그인 / 처음 비밀번호 정하기
// ---------------------------------------------------------
let setupMode = false;

function showAuth(needsSetup) {
  setupMode = needsSetup;
  $("#app").hidden = true;
  $("#auth").hidden = false;
  $("#auth-title").textContent = needsSetup ? "관리자 비밀번호 만들기" : "관리자 로그인";
  $("#auth-desc").textContent = needsSetup
    ? "처음 오셨네요! 나만 아는 비밀번호를 정해 주세요. (8자 이상)"
    : "비밀번호를 입력해 주세요.";
  $("#confirm-field").hidden = !needsSetup;
  $("#auth-button").textContent = needsSetup ? "비밀번호 만들고 시작하기" : "로그인";
  $("#auth-form").password.autocomplete = needsSetup ? "new-password" : "current-password";
  $("#auth-error").textContent = "";
  $("#code-field").hidden = true;
  $("#auth-form").code.value = "";
  $("#auth-form").password.focus();
}

$("#auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const password = form.password.value;
  try {
    if (setupMode) {
      if (password !== form.confirm.value) throw new Error("두 비밀번호가 서로 달라요");
      await call("/api/setup", { method: "POST", body: JSON.stringify({ password }) });
    } else {
      const r = await call("/api/login", { method: "POST", body: JSON.stringify({ password, code: form.code.value.trim() }) });
      if (r.needCode) {                                    // 비밀번호는 맞음 → 휴대폰 인증 앱 숫자도 물어보기
        $("#code-field").hidden = false;
        $("#auth-desc").textContent = "휴대폰 인증 앱에 나온 6자리 숫자를 넣어 주세요.";
        $("#auth-error").textContent = "";
        form.code.focus();
        return;
      }
    }
    form.reset();
    showApp();
  } catch (err) {
    $("#auth-error").textContent = err.message;
  }
});

$("#logout").addEventListener("click", async () => {
  if (dirty && !confirm("저장하지 않은 내용이 있어요. 로그아웃할까요?")) return;
  dirty = false;
  await call("/api/logout", { method: "POST" }).catch(() => {});
  showAuth(false);
});

async function showApp() {
  $("#auth").hidden = true;
  $("#app").hidden = false;
  try { await loadCategories(); } catch (err) { toast(err.message, "error"); }
  route();
  refreshDeployBadge();
}

// [배포 알림] "발행"은 내 컴퓨터 블로그에만 반영돼요. 인터넷(yongbi.cloud)에는 "배포"해야 올라가요.
//   → 아직 배포 안 된 변경이 있으면 왼쪽 🚀 배포하기 메뉴에 빨간 점 표시
async function refreshDeployBadge() {
  try {
    const { pending } = await call("/api/deploy");
    $('[data-nav="deploy"]').classList.toggle("pending", pending);
  } catch { /* 표시만 못 할 뿐 괜찮아요 */ }
}

// 발행·프로필 저장 뒤에 "인터넷에도 올릴까요?" 알림 (버튼을 누르면 배포하기 화면으로)
function toastDeploy(message) {
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span></span><a class="toast-action" href="#/deploy">🚀 지금 배포하기</a>`;
  el.querySelector("span").textContent = message;
  $("#toasts").append(el);
  setTimeout(() => el.remove(), 8000);
  refreshDeployBadge();
}

// ---------------------------------------------------------
// ③ 화면 이동 (주소의 # 부분으로 어떤 화면을 그릴지 결정)
//    #/posts  #/posts/new  #/posts/글번호  #/media  #/settings
// ---------------------------------------------------------
let dirty = false;                 // 편집 중인데 저장 안 한 내용이 있는지
let currentHash = location.hash;

window.addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });

window.addEventListener("hashchange", () => {
  if (dirty && !confirm("저장하지 않은 내용이 있어요. 이 화면을 떠날까요?")) {
    history.replaceState(null, "", currentHash);   // 주소를 원래대로 되돌림
    return;
  }
  dirty = false;
  route();
});

function route() {
  currentHash = location.hash || "#/posts";
  const [, section, id] = currentHash.split("/");
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const key = section === "posts" && id === "new" ? "new" : section;
    a.classList.toggle("active", a.dataset.nav === key);
  });
  if (section === "posts" && id) return pageEdit(id);
  if (section === "media") return pageMedia();
  if (section === "profile") return pageProfile();
  if (section === "categories") return pageCategories();
  if (section === "deploy") return pageDeploy();
  if (section === "settings") return pageSettings();
  if (section === "stats") return pageStats();
  return pagePosts();
}

// ---------------------------------------------------------
// ④ 글 목록
// ---------------------------------------------------------
// [글 고정] 고정 순서 숫자 (server.js 의 pinValue 와 같은 규칙). 0 = 고정 안 함, 작을수록 위
const pinValue = (p) => (p.pinned === true ? 1 : Number(p.pinned) || 0);
// 고정한 글이 먼저(고정한 순서대로), 나머지는 날짜 최신순
const byPin = (a, b) => (pinValue(a) || Infinity) - (pinValue(b) || Infinity) || b.date.localeCompare(a.date);

async function pagePosts() {
  let posts = (await call("/api/posts")).sort(byPin);
  const published = posts.filter((p) => p.status === "published").length;
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1>글 목록</h1>
        <p class="muted small">마음에 드는 글은 <b>고정</b>을 눌러 블로그 맨 위에 올려 두세요. 번호는 <b>카테고리마다 따로</b> 누른 순서대로 1, 2, 3… 이에요. 메인 화면 맨 위 대표 글은 고정과 상관없이 <b>가장 최신 글</b>이에요.</p>
        <p class="muted">전체 ${posts.length}개 · 발행 ${published}개 · 예약 ${posts.filter((p) => p.status === "scheduled").length}개 · 임시저장 ${posts.filter((p) => p.status === "draft").length}개</p>
      </div>
      <a class="btn primary" href="#/posts/new">＋ 새 글 쓰기</a>
    </header>

    <div class="filters">
      <div class="tabs" role="tablist">
        <button type="button" class="tab active" data-status="">전체</button>
        <button type="button" class="tab" data-status="published">발행</button>
        <button type="button" class="tab" data-status="scheduled">예약</button>
        <button type="button" class="tab" data-status="draft">임시저장</button>
      </div>
      <input type="search" id="q" placeholder="제목으로 검색" aria-label="제목으로 검색">
      <select id="fcat" aria-label="카테고리">
        <option value="">모든 카테고리</option>
        ${catOptions()}
      </select>
    </div>

    <!-- [여러 글 한 번에] 글을 하나 이상 체크하면 나타나는 도구줄 -->
    <div class="bulk-bar" id="bulk" role="toolbar" aria-label="고른 글 한 번에 처리" hidden>
      <strong id="bulk-count">0개 선택</strong>
      <button type="button" class="btn small" data-bulk="publish">발행</button>
      <button type="button" class="btn small" data-bulk="draft">임시저장으로</button>
      <label class="bulk-move">카테고리 이동
        <select id="bulk-cat" aria-label="옮길 카테고리">
          <option value="">고르기</option>
          ${catOptions()}
        </select>
      </label>
      <button type="button" class="btn small" data-bulk="pin">고정</button>
      <button type="button" class="btn small" data-bulk="unpin">고정 해제</button>
      <button type="button" class="btn small danger" data-bulk="delete">삭제</button>
      <button type="button" class="btn small ghost" data-bulk="clear">선택 해제</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead><tr><th class="check-col"><input type="checkbox" id="check-all" aria-label="보이는 글 모두 선택"></th><th></th><th>제목</th><th>카테고리</th><th>날짜</th><th>상태</th><th>마지막 수정</th><th></th></tr></thead>
        <tbody id="rows"></tbody>
      </table>
    </div>`;

  let status = "";
  // [여러 글 한 번에] 고른 글 번호들. 탭·검색으로 목록이 바뀌어도 고른 건 그대로 기억해요
  const selected = new Set();
  let lastClicked = null;   // Shift+클릭으로 사이 글을 한꺼번에 고를 때 기준
  let visible = [];         // 지금 화면에 보이는 글들 (모두 선택은 이 글들만)
  const drawBulk = () => {
    for (const id of [...selected]) if (!posts.some((p) => p.id === id)) selected.delete(id);
    $("#bulk").hidden = !selected.size;
    $("#bulk-count").textContent = `${selected.size}개 선택`;
    const all = $("#check-all");
    const shown = visible.filter((p) => selected.has(p.id)).length;
    all.checked = visible.length > 0 && shown === visible.length;
    all.indeterminate = shown > 0 && shown < visible.length;
  };
  const draw = () => {
    const q = $("#q").value.trim().toLowerCase();
    const cat = $("#fcat").value;
    // 고정 순서 번호: 고정한 글들 중 몇 번째인지 (1, 2, 3 …)
    // 고정 번호는 카테고리마다 1번부터 따로 (블로그의 각 카테고리 페이지에서 그 순서대로 맨 위에 놓여요)
    const pinNo = new Map();
    const perCat = {};
    for (const p of [...posts].filter(pinValue).sort((a, b) => pinValue(a) - pinValue(b)))
      pinNo.set(p.id, (perCat[p.category] = (perCat[p.category] || 0) + 1));
    // [고정 순서 직접 정하기] 고정 배지 = 번호 고르기 칸. 고르면 그 카테고리 고정 글 중 그 번째로 옮겨요
    //   카테고리 안 고정 글이 하나뿐이면 고를 게 없으니 그냥 배지
    const pinSelect = (p, no, total) => {
      const label = `${LABELS[p.category] || p.category} 카테고리 안 고정 순서`;
      if (total < 2) return `<span class="badge pin c-cat" style="--c:${esc(catColor(p.category))}" title="${esc(label)}">고정 1</span>`;
      const opts = Array.from({ length: total }, (_, i) => `<option value="${i + 1}"${i + 1 === no ? " selected" : ""}>고정 ${i + 1}</option>`).join("");
      return `<select class="badge pin pin-order c-cat" style="--c:${esc(catColor(p.category))}" data-pin-order aria-label="${esc(label)}" title="${esc(label)}: 번호를 고르면 그 자리로 옮겨요">${opts}</select>`;
    };
    const list = posts.filter((p) =>
      (!status || p.status === status) && (!cat || p.category === cat) && p.title.toLowerCase().includes(q));
    visible = list;
    $("#rows").innerHTML = list.map((p) => `
      <tr data-id="${esc(p.id)}" class="${pinNo.has(p.id) ? "pinned-row" : ""}${selected.has(p.id) ? " selected-row" : ""}">
        <td class="check-col"><input type="checkbox" data-check ${selected.has(p.id) ? "checked" : ""} aria-label="${esc(p.title)} 선택"></td>
        <td>${p.image ? `<img class="row-thumb" src="../${esc(p.image)}" alt="">`
          : MD.youtubeId(p.media || "") ? `<img class="row-thumb" src="https://i.ytimg.com/vi/${MD.youtubeId(p.media)}/hqdefault.jpg" alt="">`
          : '<span class="row-thumb empty"></span>'}</td>
        <td class="row-title"><a class="row-link" href="#/posts/${esc(p.id)}" title="눌러서 글 수정">${esc(p.title)}</a></td>
        <td><span class="cat c-cat" style="--c:${esc(catColor(p.category))}">${esc(LABELS[p.category] || p.category)}</span></td>
        <td>${esc(p.date)}</td>
        <td><div class="status-stack"><span class="badge ${p.status}">${esc(statusLabel(p))}</span>${pinNo.has(p.id) ? pinSelect(p, pinNo.get(p.id), perCat[p.category]) : ""}</div></td>
        <td class="muted small">${p.updatedAt ? fmtTime(p.updatedAt) : "-"}</td>
        <td class="row-actions">
          <button type="button" class="btn small${pinNo.has(p.id) ? " pin-on" : ""}" data-pin aria-pressed="${pinNo.has(p.id)}">${pinNo.has(p.id) ? "고정 해제" : "고정"}</button>
          <a class="btn small" href="#/posts/${esc(p.id)}">수정</a>
          <button type="button" class="btn small danger" data-delete>삭제</button>
        </td>
      </tr>`).join("") || `<tr><td colspan="8" class="empty-row">조건에 맞는 글이 없어요</td></tr>`;
    drawBulk();
  };

  // --- [여러 글 한 번에] 체크 칸 · 줄의 빈 곳 클릭 · Shift+클릭 · 모두 선택 ---
  //   제목 글씨(링크)를 누르면 → 글 수정 화면, 고정·수정·삭제 버튼은 원래 일
  //   그 밖의 빈 곳이나 체크 칸을 누르면 → 그 글 선택/해제
  //   Shift 를 누른 채 누르면 → 마지막으로 누른 글부터 지금 글까지 전부 선택 (체크 칸이면 그 칸 상태대로)
  // Shift+클릭할 때 브라우저가 글자를 파랗게 칠(선택)하지 않게
  $("#rows").addEventListener("mousedown", (e) => {
    if (e.shiftKey && e.target.closest("tr[data-id]") && !e.target.closest("a, button, input, select")) e.preventDefault();
  });
  $("#rows").addEventListener("click", (e) => {
    const row = e.target.closest("tr[data-id]");
    if (!row) return;
    const box = e.target.closest("[data-check]");
    if (!box && e.target.closest("a, button, input, select")) return;   // 제목 링크 · 버튼은 아래(원래 동작)로
    if (!box && getSelection().toString()) return;                       // 글자를 끌어서 고르는 중이었다면 선택은 그대로
    e.stopPropagation();
    const id = row.dataset.id;
    const ids = visible.map((p) => p.id);
    const shiftRange = e.shiftKey && lastClicked && ids.includes(lastClicked);
    const on = box ? box.checked : shiftRange ? true : !selected.has(id);
    const range = shiftRange
      ? ids.slice(Math.min(ids.indexOf(lastClicked), ids.indexOf(id)), Math.max(ids.indexOf(lastClicked), ids.indexOf(id)) + 1)
      : [id];
    for (const x of range) on ? selected.add(x) : selected.delete(x);
    lastClicked = id;
    draw();
  }, true);   // true: 아래의 고정·삭제 버튼 처리보다 먼저 받아요
  $("#check-all").addEventListener("change", (e) => {
    for (const p of visible) e.target.checked ? selected.add(p.id) : selected.delete(p.id);
    draw();
  });

  const runBulk = async (action, value) => {
    const ids = posts.filter((p) => selected.has(p.id)).map((p) => p.id);   // 화면 순서대로
    if (!ids.length) return;
    const names = posts.filter((p) => selected.has(p.id)).map((p) => "· " + p.title);
    const listText = names.slice(0, 8).join("\n") + (names.length > 8 ? `\n… 외 ${names.length - 8}개` : "");
    if (action === "delete" && !confirm(`고른 글 ${ids.length}개를 삭제할까요? 되돌릴 수 없어요.\n\n${listText}`)) return;
    if (action === "draft" && !confirm(`고른 글 ${ids.length}개를 임시저장으로 내릴까요? 블로그에서 안 보이게 돼요.\n\n${listText}`)) return;
    if (action === "publish" && !confirm(`고른 글 ${ids.length}개를 지금 발행할까요?\n\n${listText}`)) return;
    try {
      const r = await call("/api/posts/bulk", { method: "POST", body: JSON.stringify({ ids, action, value }) });
      const done = { publish: "발행했어요", draft: "임시저장으로 내렸어요", category: `${value}(으)로 옮겼어요`, pin: "고정했어요", unpin: "고정을 풀었어요", delete: "삭제했어요" }[action];
      toast(`${r.count}개 글을 ${done}`);
      if (action === "delete") selected.clear();
      posts = (await call("/api/posts")).sort(byPin);
      refreshDeployBadge();
      draw();
    } catch (err) { toast(err.message, "error"); }
  };
  $("#bulk").addEventListener("click", (e) => {
    const b = e.target.closest("[data-bulk]");
    if (!b) return;
    if (b.dataset.bulk === "clear") { selected.clear(); return draw(); }
    runBulk(b.dataset.bulk);
  });
  $("#bulk-cat").addEventListener("change", (e) => {
    const c = e.target.value;
    e.target.value = "";
    if (c) runBulk("category", c);
  });

  page.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
    page.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === t));
    status = t.dataset.status;
    draw();
  }));
  $("#q").addEventListener("input", draw);
  $("#fcat").addEventListener("change", draw);

  // 고정 순서 고르기 칸: 번호를 바꾸면 서버에 알리고 목록을 다시 받아요
  $("#rows").addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-pin-order]");
    if (!sel) return;
    const post = posts.find((p) => p.id === sel.closest("tr[data-id]").dataset.id);
    // 바뀌기 전 번호를 적어 둬요 → 다시 그린 뒤 번호가 바뀐 줄에 색을 칠해서 "어디로 갔는지" 보이게
    const ranks = () => new Map([...$("#rows").querySelectorAll("tr[data-id]")].map((tr) =>
      [tr.dataset.id, tr.querySelector("[data-pin-order]")?.value]));
    const before = ranks();
    before.set(post.id, null);   // 고른 칸은 이미 새 값이라 비교에서 빼요
    try {
      await call(`/api/posts/${post.id}/pin-order`, { method: "PUT", body: JSON.stringify({ rank: Number(sel.value) }) });
      posts = (await call("/api/posts")).sort(byPin);
      draw();
      // 옮긴 글 = 진한 색(pin-moved), 그 때문에 번호가 밀린 글 = 옅은 색(pin-shifted). 3초 뒤 천천히 사라져요
      for (const [id, no] of ranks()) {
        const tr = $("#rows").querySelector(`tr[data-id="${CSS.escape(id)}"]`);
        if (id === post.id) tr.classList.add("pin-moved");
        else if (no && before.get(id) && before.get(id) !== no) tr.classList.add("pin-shifted");
      }
      $("#rows").querySelector(".pin-moved")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      toast(`"${post.title}" 고정 ${sel.value}번으로 옮겼어요`);
      refreshDeployBadge();
    } catch (err) { toast(err.message, "error"); draw(); }
  });

  // 표 안 버튼: 고정 · 삭제
  $("#rows").addEventListener("click", async (e) => {
    const row = e.target.closest("tr[data-id]");
    if (!row) return;
    if (e.target.closest("[data-pin]")) {
      // [글 고정] 고정 ↔ 해제. 새로 고정한 글은 고정 목록의 맨 뒤(= 지금까지 고정한 글들 다음)에 붙어요
      const post = posts.find((p) => p.id === row.dataset.id);
      try {
        const saved = await call(`/api/posts/${post.id}/pin`, { method: "PUT", body: JSON.stringify({ pinned: !pinValue(post) }) });
        post.pinned = saved.pinned;
        posts.sort(byPin);
        draw();
        toast(saved.pinned ? `"${post.title}" 고정했어요` : "고정을 풀었어요");
        refreshDeployBadge();
      } catch (err) { toast(err.message, "error"); }
    } else if (e.target.closest("[data-delete]")) {
      const post = posts.find((p) => p.id === row.dataset.id);
      if (!confirm(`"${post.title}" 글을 삭제할까요? 되돌릴 수 없어요.`)) return;
      try {
        await call("/api/posts/" + post.id, { method: "DELETE" });
        toast("삭제했어요");
        refreshDeployBadge();
        pagePosts();
      } catch (err) { toast(err.message, "error"); }
    }   // 제목을 누르면 링크(#/posts/글번호)로 수정 화면에 가요. 줄의 빈 곳은 위에서 "선택"으로 처리해요
  });

  draw();
}

// ---------------------------------------------------------
// ⑤ 글 편집기 (새 글 / 수정) — 보이는 그대로 편집 (editor.js)
// ---------------------------------------------------------
const statusLabel = (p) => p.status === "published" ? "발행됨"
  : p.status === "scheduled" ? `예약됨 ${p.publishAt ? fmtTime(p.publishAt) : ""}` : "임시저장";

// "2026-11-30T09:00:00.000Z" ↔ 입력칸 모양 "2026-11-30T18:00" (내 컴퓨터 시각)
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

async function pageEdit(id) {
  const isNew = id === "new";
  let post = isNew
    ? { title: "", category: "blog", date: today(), image: "", media: "", excerpt: "", summary: "", content: "", html: "", tags: [], pinned: false, publishAt: "", status: "draft" }
    : await call("/api/posts/" + id);
  const draftKey = "by_yongbi:autosave:" + (isNew ? "new" : id);   // 자동 저장 칸 이름 (브라우저 안)
  let tags = [...(post.tags || [])];

  page.innerHTML = `
    <form id="editor" class="edit" novalidate>
      <header class="edit-head">
        <div>
          <a class="back" href="#/posts">← 글 목록</a>
          <h1>${isNew ? "새 글 쓰기" : "글 수정"}</h1>
        </div>
        <div class="edit-actions">
          <span class="badge ${post.status}" id="status-badge">${esc(statusLabel(post))}</span>
          <button type="button" class="btn" id="preview-post">미리보기</button>
          <button type="button" class="btn" data-save="draft">임시저장</button>
          <button type="button" class="btn primary" data-save="publish" id="primary-save">발행하기</button>
        </div>
      </header>

      <div id="restore"></div>

      <div class="edit-grid">
        <div class="edit-main">
          <input class="title-input" name="title" placeholder="제목을 입력하세요" maxlength="120" aria-label="제목">
          <label class="field">소제목 <span class="hint">글 페이지에서 제목 바로 아래 나오는 한 줄 (선택)</span>
            <textarea name="excerpt" rows="2" maxlength="300"></textarea>
          </label>
          <div id="rich"></div>
        </div>

        <aside class="edit-side">
          <section class="panel">
            <h2>정보</h2>
            <label class="field">카테고리
              <select name="category">${catOptions()}</select>
            </label>
            <label class="field">날짜 <span class="hint">최신 날짜 글이 메인 대표가 돼요</span>
              <input type="date" name="date">
            </label>
            <label class="check-row"><input type="checkbox" name="pinned"> 카테고리 맨 위에 고정 <span class="hint">글 목록의 고정 버튼과 같아요</span></label>
          </section>

          <section class="panel">
            <h2>요약 <span class="hint">검색 결과에 보이는 설명</span></h2>
            <label class="field"><span class="hint">검색 결과 설명 · 메인·카테고리 카드 · youtube 목록 · 카톡 링크 미리보기에 나와요. 비우면 본문 앞부분(약 100자)을 자동으로 써요</span>
              <textarea name="summary" rows="4" maxlength="300" aria-label="요약"></textarea>
            </label>
            <p class="muted small sum-count" id="sum-count"></p>
          </section>

          <section class="panel">
            <h2>발행 예약 <span class="hint">선택</span></h2>
            <label class="field">이 시각에 자동으로 발행
              <input type="datetime-local" name="publishAt">
            </label>
            <p class="muted small">관리자 서버(start-admin.cmd)가 켜져 있어야 그 시각에 발행·배포돼요.</p>
          </section>

          <section class="panel">
            <h2>태그</h2>
            <div class="tag-chips" id="tags"></div>
            <input id="tag-input" placeholder="입력하고 Enter (예: 여행)" maxlength="20" aria-label="태그 추가">
          </section>

          <section class="panel">
            <h2>대표 이미지</h2>
            <button type="button" class="cover" id="cover" aria-label="대표 이미지 고르기"></button>
            <input type="hidden" name="image">
            <input type="hidden" name="coverPos">
            <div class="row-buttons">
              <button type="button" class="btn small" id="pick-cover">미디어에서 고르기</button>
              <button type="button" class="btn small" id="edit-cover" hidden>편집</button>
              <button type="button" class="btn small" id="pos-cover" hidden>보일 부분 맞추기</button>
              <button type="button" class="btn small ghost" id="clear-cover">빼기</button>
            </div>
          </section>

          <section class="panel">
            <h2>대표 영상·음악 <span class="hint">선택</span></h2>
            <div class="media-slot" id="media-slot"></div>
            <input name="media" placeholder="유튜브 주소 붙여넣기" aria-label="대표 영상·음악 주소">
            <div class="row-buttons">
              <button type="button" class="btn small" id="pick-media">내 영상·음악 고르기</button>
              <button type="button" class="btn small ghost" id="clear-media">빼기</button>
            </div>
          </section>

          ${isNew ? "" : `
          <section class="panel">
            <h2>기록</h2>
            <p class="muted small">마지막 수정: ${post.updatedAt ? fmtTime(post.updatedAt) : "-"}</p>
            <button type="button" class="btn small danger wide" id="delete-post">이 글 삭제</button>
          </section>`}
        </aside>
      </div>
    </form>`;

  const form = $("#editor");
  for (const key of ["title", "excerpt", "summary", "category", "date", "image", "media", "coverPos"]) form[key].value = post[key] || "";
  form.pinned.checked = !!post.pinned;
  form.publishAt.value = toLocalInput(post.publishAt);

  // --- 본문 편집기 ---
  // 예전 방식(마크다운)으로 쓴 글은 HTML 로 바꿔서 불러와요
  const startHTML = post.html || (post.content ? MD.render(post.content, { base: "/" }) : "");
  // [이 글 사진만] 이 글의 표: 저장된 글은 글번호, 새 글은 임시표(처음 저장할 때 서버가 글번호로 바꿔요)
  const uploadKey = isNew ? "new-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) : post.id;
  // 이 글에 이미 들어 있는 파일들 (본문 · 대표 이미지 · 대표 영상) — 예전에 올려서 표가 없는 파일도 보이게
  const usedHere = () => new Set([...(ed.getHTML() + " " + form.image.value + " " + form.media.value)
    .matchAll(/assets\/(?:uploads|images|video|audio)\/[^"'\s)<>]+/g)].flatMap((m) => { try { return [m[0], decodeURI(m[0])]; } catch { return [m[0]]; } }));
  const scope = { owner: uploadKey, used: () => usedHere() };
  const ed = RichEditor.create($("#rich"), {
    html: startHTML,
    pick: (kind, multiple) => openPicker(kind, { multiple, scope }),
    upload: (files) => uploadFiles(files, uploadKey),
    editPhoto: (src) => editPhoto(src),
    linkPreview: (url) => call("/api/link-preview?url=" + encodeURIComponent(url)),
    coupangSearch: (q) => call("/api/coupang/search?q=" + encodeURIComponent(q)),
    onChange: () => { dirty = true; autosave(); },
  });

  // --- 발행 버튼 글자: 예약 시각이 미래면 "예약하기" ---
  const scheduledAt = () => {
    const v = form.publishAt.value;
    const d = v ? new Date(v) : null;
    return d && d > new Date() ? d : null;
  };
  const drawPrimary = () => {
    $("#primary-save").textContent = scheduledAt() ? "예약하기" : post.status === "published" ? "업데이트" : "발행하기";
  };
  drawPrimary();
  form.publishAt.addEventListener("input", drawPrimary);

  // --- 태그 ---
  const drawTags = () => {
    $("#tags").innerHTML = tags.map((t, i) =>
      `<span class="tag-chip">${esc(t)}<button type="button" data-i="${i}" aria-label="${esc(t)} 태그 빼기">✕</button></span>`).join("")
      || '<span class="muted small">아직 없어요</span>';
  };
  drawTags();
  $("#tag-input").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== ",") return;
    e.preventDefault();
    const t = e.target.value.replace(/[#,]/g, "").trim();
    if (t && !tags.includes(t) && tags.length < 10) { tags.push(t); dirty = true; autosave(); }
    e.target.value = "";
    drawTags();
  });
  $("#tags").addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    tags.splice(Number(b.dataset.i), 1);
    dirty = true; autosave(); drawTags();
  });

  // --- 대표 이미지 ---
  let coverV = "";                                     // 대표 사진을 편집(덮어쓰기)하면 화면에서 새 그림이 보이게 ?v= 를 붙여요
  const drawCover = () => {
    // 대표 이미지가 없고 유튜브 주소가 있으면 → 유튜브 썸네일을 자동으로 써요 (블로그에서도 똑같이)
    const yt = MD.youtubeId(form.media.value.trim());
    $("#cover").innerHTML = form.image.value ? `<img src="../${esc(form.image.value)}${coverV}" alt="">`
      : yt ? `<img src="https://i.ytimg.com/vi/${yt}/mqdefault.jpg" alt=""><span class="cover-note">유튜브 썸네일 자동 사용 · 눌러서 직접 고르기</span>`
      : `<span>＋<br>이미지 고르기</span>`;
    // 편집 버튼 (2026-12-23): 직접 고른 사진일 때만 (유튜브 자동 썸네일·움직이는 gif 는 빼요)
    $("#edit-cover").hidden = !form.image.value || /\.gif$/i.test(form.image.value);
    // 보일 부분 (2026-12-23): 메인 대표·카드는 세로 3:4 칸이라 가로 사진은 잘려요 → 보일 부분을 직접 정해요 (유튜브 썸네일도 됨)
    const img = $("#cover img");
    if (img) img.style.objectPosition = form.coverPos.value || "";
    $("#pos-cover").hidden = !img;
    $("#pos-cover").textContent = form.coverPos.value ? "보일 부분 다시 맞추기" : "보일 부분 맞추기";
  };
  // 사진이 바뀌면 예전 위치는 맞지 않아서 지워요 (편집으로 덮어쓴 건 같은 사진이라 그대로)
  const coverChanged = () => { form.coverPos.value = ""; drawCover(); dirty = true; autosave(); };
  drawCover();
  const pickCover = async () => {
    // 고르기 창 맨 앞 칸은 늘 "자동 사용"(유튜브 썸네일). 그 칸을 고르면 대표 이미지를 비워 둬요
    const yt = MD.youtubeId(form.media.value.trim());
    const m = await openPicker("image", { scope, auto: { thumb: yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : "", on: !form.image.value } });
    if (m?.auto) { form.image.value = ""; coverChanged(); }
    else if (m) { form.image.value = m.path; coverChanged(); }
  };
  $("#cover").addEventListener("click", pickCover);
  $("#pick-cover").addEventListener("click", pickCover);
  $("#edit-cover").addEventListener("click", async () => {
    const m = await editPhoto("../" + form.image.value);
    if (m) { coverV = fresh(m) || "?v=" + Date.now(); drawCover(); }   // 같은 파일을 덮어썼으니 글 내용은 그대로
  });
  $("#clear-cover").addEventListener("click", () => { form.image.value = ""; coverChanged(); });
  $("#pos-cover").addEventListener("click", async () => {
    const src = $("#cover img")?.getAttribute("src");
    if (!src) return;
    const pos = await askPhotoPos(src, form.coverPos.value, true, 3 / 4, "메인 대표 사진·카드에 보일 부분 맞추기");
    if (pos === null) return;                              // 취소
    form.coverPos.value = pos === "50% 50%" ? "" : pos;    // 가운데면 따로 적지 않아요 (원래 모양)
    drawCover(); dirty = true; autosave();
  });

  // --- 대표 영상·음악 ---
  const drawMedia = () => {
    const v = form.media.value.trim();
    const yt = MD.youtubeId(v);
    const ext = v.split(".").pop().toLowerCase();
    let html = '<span class="muted small">없음 — 상세 페이지에 대표 이미지가 나와요</span>';
    if (yt) html = `<img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt=""><span class="kind-icon">▶</span>`;
    else if (["mp4", "webm"].includes(ext)) html = `<video src="../${esc(v)}#t=0.5" muted preload="metadata"></video><span class="kind-icon">▶</span>`;
    else if (["mp3", "wav", "ogg"].includes(ext)) html = `<audio controls preload="none" src="../${esc(v)}"></audio>`;
    else if (v) html = '<span class="error small">유튜브 주소나 내 영상·음악 파일이 아니에요</span>';
    $("#media-slot").innerHTML = html;
    drawCover();   // 유튜브 주소가 바뀌면 자동 썸네일도 바꿔 보여 줘요
  };
  drawMedia();
  // 대표 영상을 넣거나 바꾸면 본문 편집기에도 플레이어가 들어가요 (본문 안에서 위치를 옮길 수 있게)
  //   "빼기"를 눌러도 본문에 들어간 플레이어는 그대로 둬요 (필요 없으면 본문에서 그 블록을 지우면 돼요)
  let syncedMedia = form.media.value.trim();
  let syncTimer = null;
  const syncMedia = () => {
    const v = form.media.value.trim();
    if (!v || v === syncedMedia) return;
    if (ed.syncFeatured(v, syncedMedia)) ed.note("대표 영상을 본문에도 넣었어요 · 블록을 골라 Alt+↑↓ 로 옮길 수 있어요");
    syncedMedia = v;
  };
  form.media.addEventListener("input", () => { drawMedia(); clearTimeout(syncTimer); syncTimer = setTimeout(syncMedia, 600); });
  $("#pick-media").addEventListener("click", async () => {
    const m = await openPicker("av", { scope });
    if (m) { form.media.value = m.path; drawMedia(); syncMedia(); dirty = true; autosave(); }
  });
  $("#clear-media").addEventListener("click", () => { form.media.value = ""; drawMedia(); dirty = true; autosave(); });

  // --- 모든 입력값 모으기 ---
  const collect = () => ({
    title: form.title.value, excerpt: form.excerpt.value, summary: form.summary.value, category: form.category.value, date: form.date.value,
    image: form.image.value, coverPos: form.coverPos.value, media: form.media.value, pinned: form.pinned.checked,
    publishAt: form.publishAt.value, tags: [...tags], html: ed.getHTML(),
  });

  // --- 자동 저장: 바뀌고 1초 뒤 브라우저 안에 보관 (창이 꺼져도 되살릴 수 있게) ---
  let autoTimer = null;
  function autosave() {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), data: collect() }));
        ed.note("자동 저장됨 " + new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }));
      } catch { ed.note("자동 저장 공간이 꽉 찼어요"); }
    }, 1000);
  }
  form.addEventListener("input", (e) => { if (!e.target.closest(".re")) { dirty = true; autosave(); } });
  form.addEventListener("change", (e) => { if (!e.target.closest(".re")) { dirty = true; autosave(); } });
  // 요약 글자 수 (검색 결과 설명은 길면 뒤가 잘려요)
  const sumCount = () => {
    const n = form.summary.value.trim().length;
    $("#sum-count").textContent = n ? `${n}자 · 검색 결과에는 보통 앞의 80~100자 정도가 보여요` : "비어 있어서 본문 앞부분을 자동으로 써요 (본문이 없으면 소제목)";
  };
  form.summary.addEventListener("input", sumCount);
  sumCount();

  // --- 저장하지 않고 닫았던 내용이 있으면 되살리기 안내 ---
  try {
    const local = JSON.parse(localStorage.getItem(draftKey) || "null");
    const serverAt = post.updatedAt ? Date.parse(post.updatedAt) : 0;
    if (local && local.at > serverAt && (local.data.html !== ed.getHTML() || local.data.title !== form.title.value)) {
      $("#restore").innerHTML = `
        <div class="restore-bar" role="status">
          <span>저장하지 않은 내용이 있어요 (${new Date(local.at).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" })})</span>
          <span class="row-buttons">
            <button type="button" class="btn small primary" data-restore="load">불러오기</button>
            <button type="button" class="btn small" data-restore="drop">버리기</button>
          </span>
        </div>`;
      $("#restore").addEventListener("click", (e) => {
        const act = e.target.closest("[data-restore]")?.dataset.restore;
        if (!act) return;
        if (act === "load") {
          const d = local.data;
          for (const key of ["title", "excerpt", "summary", "category", "date", "image", "media", "coverPos", "publishAt"]) form[key].value = d[key] || "";
          form.pinned.checked = !!d.pinned;
          tags = [...(d.tags || [])];
          ed.setHTML(d.html);
          drawTags(); drawCover(); drawMedia(); drawPrimary(); sumCount();
          syncedMedia = form.media.value.trim();   // 불러온 본문 그대로 (영상을 다시 넣지 않아요)
          dirty = true;
          toast("저장하지 않았던 내용을 불러왔어요");
        } else {
          localStorage.removeItem(draftKey);
        }
        $("#restore").innerHTML = "";
      });
    }
  } catch { /* 자동 저장 정보가 깨졌으면 무시 */ }

  // --- 저장 ---
  async function save(kind) {
    const data = collect();
    const when = scheduledAt();
    data.status = kind === "draft" ? "draft" : when ? "scheduled" : "published";
    data.publishAt = data.status === "scheduled" ? when.toISOString() : "";
    data.content = "";                                     // 이제 본문은 html 에 저장해요
    if (!data.title.trim()) { toast("제목을 입력해 주세요", "error"); form.title.focus(); return; }
    // 대표 이미지가 없어도 유튜브 주소가 있으면 발행 OK → 유튜브 썸네일을 자동으로 써요 (server.js 와 같은 규칙)
    if (data.status !== "draft" && !data.image && !MD.youtubeId(data.media.trim())) {
      toast("발행하려면 대표 이미지를 고르거나, 대표 영상에 유튜브 주소를 넣어 주세요", "error"); return;
    }
    try {
      const saved = isNew
        ? await call("/api/posts", { method: "POST", body: JSON.stringify({ ...data, uploadKey }) })
        : await call("/api/posts/" + post.id, { method: "PUT", body: JSON.stringify(data) });
      dirty = false;
      localStorage.removeItem(draftKey);                   // 서버에 저장됐으니 자동 저장본은 정리
      ed.note("저장됨");
      if (saved.status === "published") toastDeploy("발행했어요! 내 컴퓨터 블로그에 반영됐어요. 인터넷(yongbi.cloud)에도 올리려면 배포하기를 눌러 주세요");
      else if (saved.status === "scheduled") toast(`예약했어요. ${fmtTime(saved.publishAt)}에 자동으로 발행·배포돼요`);
      else { toast("임시저장했어요 (블로그엔 안 보여요)"); refreshDeployBadge(); }
      if (isNew) { location.hash = "#/posts/" + saved.id; return; }
      post = saved;
      const badge = $("#status-badge");
      badge.className = `badge ${saved.status}`;
      badge.textContent = statusLabel(saved);
      drawPrimary();
    } catch (err) {
      toast(err.message, "error");
    }
  }
  page.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", () => save(b.dataset.save)));

  // --- 미리보기: 저장하지 않은 지금 내용을 블로그 글 페이지 모양 그대로 (app.js 의 PREVIEW) ---
  $("#preview-post").addEventListener("click", () => {
    const data = collect();
    const preview = { ...post, ...data, id: post.id || "preview", content: "",
      title: data.title.trim() || "(제목 없음)", date: data.date || today() };
    try { localStorage.setItem("by_yongbi:preview", JSON.stringify(preview)); }
    catch { toast("미리보기를 준비할 공간이 부족해요", "error"); return; }
    const d = document.createElement("dialog");
    d.className = "post-preview";
    d.innerHTML = `
      <div class="post-preview-bar">
        <span><b>미리보기</b> <span class="muted small">저장하기 전 모습이에요 · 블로그엔 아직 안 보여요</span></span>
        <button type="button" class="btn small" data-close>닫기 (Esc)</button>
      </div>
      <iframe src="/index.html?preview=1&v=${Date.now()}" title="글 미리보기"></iframe>`;
    document.body.append(d);
    d.querySelector("[data-close]").addEventListener("click", () => d.close());
    d.addEventListener("close", () => { d.remove(); localStorage.removeItem("by_yongbi:preview"); });
    d.showModal();
  });

  // 단축키: Ctrl+S 저장 (지금 상태 그대로)
  form.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      save(post.status === "draft" ? "draft" : "publish");
    }
  });

  $("#delete-post")?.addEventListener("click", async () => {
    if (!confirm(`"${post.title}" 글을 삭제할까요? 되돌릴 수 없어요.`)) return;
    try {
      await call("/api/posts/" + post.id, { method: "DELETE" });
      dirty = false;
      localStorage.removeItem(draftKey);
      toast("삭제했어요");
      location.hash = "#/posts";
    } catch (err) { toast(err.message, "error"); }
  });

  if (isNew) form.title.focus();
}

// ---------------------------------------------------------
// ⑥ 미디어 라이브러리
// ---------------------------------------------------------
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/wav,audio/ogg,application/pdf";

async function pageMedia() {
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1>미디어 라이브러리</h1>
        <p class="muted">이미지·영상·음악을 한곳에서 관리해요. 파일을 이 화면에 끌어다 놓아도 올라가요.</p>
      </div>
      <div class="row-buttons">
        <button type="button" class="btn" id="media-cleanup">안 쓰는 파일 정리</button>
        <label class="btn primary">＋ 파일 올리기<input type="file" id="media-upload" multiple accept="${ACCEPT}" hidden></label>
      </div>
    </header>
    <div class="filters">
      <div class="tabs">
        <button type="button" class="tab active" data-kind="">전체</button>
        <button type="button" class="tab" data-kind="image">이미지</button>
        <button type="button" class="tab" data-kind="video">영상</button>
        <button type="button" class="tab" data-kind="audio">음악</button>
      </div>
    </div>
    <div class="media-grid" id="media-grid"></div>`;

  let kind = "";
  let items = [];
  const load = async () => { items = await call("/api/media"); draw(); };
  const draw = () => {
    const list = items.filter((m) => !kind || m.kind === kind);
    $("#media-grid").innerHTML = list.map((m) => `
      <figure class="media-card" data-path="${esc(m.path)}">
        <div class="media-thumb">${thumb(m)}</div>
        <figcaption>
          <strong title="${esc(m.name)}">${esc(m.name)}</strong>
          <span class="muted small">${KIND_LABEL[m.kind]} · ${fmtSize(m.size)}${m.deletable ? "" : " · 샘플"}</span>
          ${m.kind === "audio" ? `<audio controls preload="none" src="../${esc(m.path)}"></audio>` : ""}
          <div class="row-buttons">
            ${editable(m) ? '<button type="button" class="btn small" data-edit>편집</button>' : ""}
            <button type="button" class="btn small" data-copy>경로 복사</button>
            ${m.deletable ? '<button type="button" class="btn small danger" data-remove>삭제</button>' : ""}
          </div>
        </figcaption>
      </figure>`).join("") || '<p class="muted">파일이 없어요</p>';
  };

  page.querySelectorAll("[data-kind]").forEach((t) => t.addEventListener("click", () => {
    page.querySelectorAll("[data-kind]").forEach((x) => x.classList.toggle("active", x === t));
    kind = t.dataset.kind;
    draw();
  }));

  $("#media-upload").addEventListener("change", async (e) => { await uploadFiles([...e.target.files]); e.target.value = ""; load(); });
  $("#media-cleanup").addEventListener("click", async () => { if (await openCleanup()) load(); });

  // 끌어다 놓기(드래그 앤 드롭) 업로드
  page.ondragover = (e) => { e.preventDefault(); page.classList.add("dropping"); };
  page.ondragleave = (e) => { if (e.target === page) page.classList.remove("dropping"); };
  page.ondrop = async (e) => {
    e.preventDefault();
    page.classList.remove("dropping");
    if (!location.hash.startsWith("#/media")) return;
    await uploadFiles([...e.dataTransfer.files]);
    load();
  };

  $("#media-grid").addEventListener("click", async (e) => {
    const card = e.target.closest("[data-path]");
    if (!card) return;
    const p = card.dataset.path;
    if (e.target.closest("[data-edit]")) {
      const m = items.find((x) => x.path === p);
      if (await editPhoto("../" + p)) load();
      return;
    }
    if (e.target.closest("[data-copy]")) {
      await navigator.clipboard.writeText(p);
      toast("경로를 복사했어요: " + p);
    }
    if (e.target.closest("[data-remove]")) {
      if (!confirm("이 파일을 삭제할까요?")) return;
      try {
        await call("/api/media?path=" + encodeURIComponent(p), { method: "DELETE" });
        toast("삭제했어요");
        load();
      } catch (err) { toast(err.message, "error"); }
    }
  });

  load();
}

// 안 쓰는 파일 정리 창 (2026-12-23): 어떤 글(임시저장 포함)·프로필에도 안 쓰인 내가 올린 파일을 보여 주고, 고른 것만 지워요
//   최근 하루 안에 올린 파일은 목록에 안 나와요 (쓰는 중인 새 글 사진일 수 있어서). 지웠으면 true
function openCleanup() {
  return new Promise(async (resolve) => {
    let list;
    try { list = await call("/api/media/unused"); } catch (err) { toast(err.message, "error"); return resolve(false); }
    const dialog = document.createElement("dialog");
    dialog.className = "picker cleanup";
    const chosen = new Set(list.map((m) => m.path));
    dialog.innerHTML = `
      <header class="picker-head">
        <h2>안 쓰는 파일 정리</h2>
        <button type="button" class="close" aria-label="닫기">✕</button>
      </header>
      <p class="cleanup-desc muted small">어떤 글(임시저장·예약 글 포함)이나 프로필에도 쓰이지 않는 파일이에요. 지운 파일은 되살릴 수 없어요. 최근 하루 안에 올린 파일은 쓰는 중일 수 있어서 빼 두었어요.</p>
      <div class="media-grid picker-grid">${list.map((m) => `
        <button type="button" class="media-card pick picked" data-path="${esc(m.path)}" aria-pressed="true">
          <div class="media-thumb">${thumb(m)}<span class="pick-no">✓</span></div>
          <span class="small">${esc(m.name)} · ${fmtSize(m.size)}</span>
        </button>`).join("") || '<p class="muted">안 쓰는 파일이 없어요. 깔끔해요!</p>'}</div>
      ${list.length ? `<footer class="picker-foot">
        <button type="button" class="btn small ghost" data-all>모두 고르기 / 풀기</button>
        <span class="muted small" data-count></span>
        <button type="button" class="btn danger" data-del>삭제</button>
      </footer>` : ""}`;
    document.body.append(dialog);
    const count = () => {
      if (!list.length) return;
      const size = list.filter((m) => chosen.has(m.path)).reduce((a, m) => a + m.size, 0);
      $("[data-count]", dialog).textContent = `${chosen.size}개 골랐어요 (${fmtSize(size)})`;
      $("[data-del]", dialog).textContent = `${chosen.size}개 삭제`;
      $("[data-del]", dialog).disabled = !chosen.size;
      dialog.querySelectorAll("[data-path]").forEach((c) => {
        const on = chosen.has(c.dataset.path);
        c.classList.toggle("picked", on);
        c.setAttribute("aria-pressed", on);
        c.querySelector(".pick-no").hidden = !on;
      });
    };
    let done = false;
    dialog.addEventListener("click", async (e) => {
      const card = e.target.closest("[data-path]");
      if (card) { const p = card.dataset.path; chosen.has(p) ? chosen.delete(p) : chosen.add(p); count(); return; }
      if (e.target.closest("[data-all]")) { if (chosen.size === list.length) chosen.clear(); else list.forEach((m) => chosen.add(m.path)); count(); return; }
      if (e.target.closest("[data-del]")) {
        if (!confirm(`고른 파일 ${chosen.size}개를 지울까요? 지우면 되살릴 수 없어요.`)) return;
        try {
          const r = await call("/api/media/cleanup", { method: "POST", body: JSON.stringify({ paths: [...chosen] }) });
          toast(`${r.deleted}개 지웠어요` + (r.skipped ? ` · ${r.skipped}개는 그 사이 글에 쓰여서 남겨 뒀어요` : ""));
          done = true;
          dialog.close();
        } catch (err) { toast(err.message, "error"); }
        return;
      }
      if (e.target.closest(".close") || e.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => { dialog.remove(); resolve(done); });
    dialog.showModal();
    count();
  });
}

// 미디어 고르기 창 (편집기에서 사용). 고른 파일 정보를 돌려줌, 닫으면 null
//   onlyKind: "all" 전부 / "image" 사진만 / "av" 영상·음악만
const PICKER = {
  all: { title: "넣을 미디어 고르기", accept: ACCEPT, ok: (m) => m.kind !== "doc" },
  image: { title: "이미지 고르기", accept: "image/jpeg,image/png,image/webp,image/gif", ok: (m) => m.kind === "image" },
  av: { title: "영상·음악 고르기", accept: "video/mp4,video/webm,audio/mpeg,audio/wav,audio/ogg", ok: (m) => m.kind === "video" || m.kind === "audio" },
  doc: { title: "PDF 파일 고르기 (새 파일은 위 올리기로)", accept: "application/pdf", ok: (m) => m.kind === "doc" },
};

// auto: 대표 이미지 고르기 때만 { thumb: 유튜브 썸네일 주소 또는 "", on: 지금 자동 사용 중인지 } → 맨 앞에 "자동 사용" 칸
// scope: 글쓰기에서만 { owner: 이 글의 표, used: () => 이 글에 이미 들어 있는 파일 경로 Set }
//   → 이 글에서 올린 파일 + 이 글에 이미 들어 있는 파일만 보여요 (다른 글 사진은 "다른 글 사진도 보기"를 눌러야)
function openPicker(onlyKind = "all", { multiple = false, auto = null, scope = null } = {}) {
  const opt = PICKER[onlyKind];
  const chosen = [];                                     // 여러 장 고르기: 고른 순서대로
  let showAll = false;
  return new Promise(async (resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "picker";
    dialog.innerHTML = `
      <header class="picker-head">
        <h2>${opt.title}${multiple ? " (여러 개)" : ""}</h2>
        ${scope ? `<button type="button" class="btn small ghost" data-scope aria-pressed="false">${scope.more || "다른 글 사진도 보기"}</button>` : ""}
        <label class="btn small">＋ 새로 올리기<input type="file" multiple hidden accept="${opt.accept}"></label>
        <button type="button" class="close" aria-label="닫기">✕</button>
      </header>
      <div class="media-grid picker-grid"></div>
      ${multiple ? '<footer class="picker-foot"><span class="muted small" data-count>누른 순서대로 들어가요</span><button type="button" class="btn primary" data-done>선택 완료</button></footer>' : ""}`;
    document.body.append(dialog);

    let items = [];
    let all = null;                                      // 서버에서 받은 목록 (올리기 전까지 다시 안 받아요)
    // 고를 때는 다시 그리지 않고 번호·테두리만 바꿔요 → 누르자마자 바로 반응 (사진도 다시 안 불러와요)
    const mark = () => {
      $("[data-count]", dialog).textContent = chosen.length ? `${chosen.length}개 골랐어요` : "누른 순서대로 들어가요";
      dialog.querySelectorAll(".picker-grid [data-path]").forEach((card) => {
        const i = chosen.indexOf(card.dataset.path);
        card.classList.toggle("picked", i >= 0);
        card.setAttribute("aria-pressed", i >= 0);
        let no = card.querySelector(".pick-no");
        if (i < 0) { no?.remove(); return; }
        if (!no) { no = document.createElement("span"); no.className = "pick-no"; card.querySelector(".media-thumb").append(no); }
        no.textContent = i + 1;
      });
    };
    const draw = async (refetch = false) => {
      if (!all || refetch) all = (await call("/api/media")).filter(opt.ok);
      items = all;
      if (scope && !showAll) { const used = scope.used(); items = items.filter((m) => (m.owner && m.owner === scope.owner) || used.has(m.path) || chosen.includes(m.path)); }
      const autoCard = !auto ? "" : `
        <button type="button" class="media-card pick auto-pick${auto.on ? " picked" : ""}" data-auto aria-pressed="${auto.on}">
          <div class="media-thumb">${auto.thumb ? `<img src="${auto.thumb}" alt="">` : '<span class="auto-empty">유튜브 주소를 넣으면<br>그 썸네일이 들어가요</span>'}<span class="auto-label">자동</span></div>
          <span class="small">자동 사용 (유튜브 썸네일)</span>
        </button>`;
      $(".picker-grid", dialog).innerHTML = autoCard + items.map((m) => `
        <button type="button" class="media-card pick${chosen.includes(m.path) ? " picked" : ""}" data-path="${esc(m.path)}" aria-pressed="${chosen.includes(m.path)}">
          <div class="media-thumb">${thumb(m)}${chosen.includes(m.path) ? `<span class="pick-no">${chosen.indexOf(m.path) + 1}</span>` : ""}</div>
          <span class="small">${esc(m.name)}</span>
        </button>`).join("") || (scope && !showAll
          ? `<p class="muted">${scope.empty || "이 글에서 올린 파일이 아직 없어요."} 오른쪽 위 "새로 올리기"로 올려 주세요.</p>`
          : '<p class="muted">파일이 없어요. 오른쪽 위 "새로 올리기"로 올려 주세요.</p>');
    };

    dialog.addEventListener("click", (e) => {
      const sc = e.target.closest("[data-scope]");
      if (sc) {
        showAll = !showAll;
        sc.setAttribute("aria-pressed", showAll);
        sc.textContent = showAll ? (scope.less || "이 글 사진만 보기") : (scope.more || "다른 글 사진도 보기");
        draw();
        return;
      }
      if (e.target.closest("[data-auto]")) { resolve({ auto: true }); dialog.close(); return; }
      const pick = e.target.closest("[data-path]");
      if (pick && multiple) {
        const p = pick.dataset.path;
        chosen.includes(p) ? chosen.splice(chosen.indexOf(p), 1) : chosen.push(p);
        mark();
        return;
      }
      if (e.target.closest("[data-done]")) { resolve(chosen.map((p) => items.find((m) => m.path === p)).filter(Boolean)); dialog.close(); return; }
      if (pick) { resolve(items.find((m) => m.path === pick.dataset.path)); dialog.close(); }
      if (e.target.closest(".close") || e.target === dialog) dialog.close();
    });
    $("input[type=file]", dialog).addEventListener("change", async (e) => {
      const up = (await uploadFiles([...e.target.files], scope?.owner || "")).filter((m) => opt.ok(m));
      e.target.value = "";
      // 여러 장 고르기: 방금 올린 파일은 바로 골라 둬요 (올린 순서대로)
      if (multiple) {
        up.forEach((m) => { if (!chosen.includes(m.path)) chosen.push(m.path); });
        if (chosen.length) $("[data-count]", dialog).textContent = `${chosen.length}개 골랐어요`;
      }
      // PDF 하나 고르기: 올리면 바로 그 파일로 (한 번 더 누를 필요 없이, 2026-12-11)
      if (!multiple && onlyKind === "doc" && up.length === 1) { resolve(up[0]); dialog.close(); return; }
      draw(true);                                       // 새 파일이 생겼으니 목록을 다시 받아요
    });
    dialog.addEventListener("close", () => { dialog.remove(); resolve(null); });

    dialog.showModal();
    await draw();
  });
}

// 약력 카드 사진 위치 맞추기 (2026-12-03): 4:5 칸 안에서 사진을 끌어 보일 부분을 골라요
//   돌려주는 값 = CSS object-position "가로% 세로%" (블로그도 같은 값으로 그려서 보이는 그대로 나와요), 취소하면 null
//   always 가 아니면: 사진이 이미 4:5 에 맞을 때(움직일 곳이 거의 없을 때) 창을 띄우지 않고 가운데로
//   R = 칸 비율(가로÷세로, 기본 4:5) · title = 창 제목 (2026-12-23 메인 대표 사진 3:4 에도 씀)
function askPhotoPos(src, pos = "", always = false, R = 0.8, title = "사진 위치 맞추기") {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(pos || "50% 50%");
    img.onload = () => {
      const ratio = img.naturalWidth / img.naturalHeight;
      if (!always && Math.abs(ratio - R) < 0.02) return resolve("50% 50%");
      let [x, y] = (pos || "50% 50%").split(" ").map((v) => parseFloat(v));
      const wide = ratio > R;                        // 가로로 긴 사진 → 좌우로, 세로로 긴 사진 → 위아래로 움직여요
      const dialog = document.createElement("dialog");
      dialog.className = "picker ask photo-pos";
      dialog.innerHTML = `
        <div class="ask-body">
          <h2>${esc(title)}</h2>
          <p class="muted small">사진이 ${R === 0.8 ? "4:5" : R === 0.75 ? "3:4" : "보일"} 칸보다 ${wide ? "옆으로 길어요. 사진을 <b>좌우로</b>" : "위아래로 길어요. 사진을 <b>위아래로</b>"} 끌어서 보일 부분을 맞춰 주세요. 칸 안에 보이는 그대로 블로그에 나와요. (방향키로도 움직여요)</p>
          <div class="pos-frame" style="aspect-ratio: ${R}" tabindex="0" role="slider" aria-label="사진 위치" aria-valuemin="0" aria-valuemax="100">
            <img src="${esc(src)}" alt="" draggable="false">
          </div>
          <div class="row-buttons end">
            <button type="button" class="btn ghost" data-center>가운데로</button>
            <span class="spacer"></span>
            <button type="button" class="btn" data-cancel>취소</button>
            <button type="button" class="btn primary" data-ok>이대로 쓰기</button>
          </div>
        </div>`;
      document.body.append(dialog);
      const frame = $(".pos-frame", dialog), pic = $("img", frame);
      const draw = () => {
        x = Math.round(Math.min(100, Math.max(0, x))); y = Math.round(Math.min(100, Math.max(0, y)));
        pic.style.objectPosition = `${x}% ${y}%`;
        frame.setAttribute("aria-valuenow", wide ? x : y);
        frame.setAttribute("aria-valuetext", wide ? `왼쪽에서 ${x}%` : `위에서 ${y}%`);
      };
      // 끌기: 사진이 칸보다 남는 길이(넘치는 만큼)를 기준으로 % 를 바꿔요 → 손가락 아래 사진이 그대로 따라와요
      const over = () => {
        const W = frame.clientWidth, H = frame.clientHeight;
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        return [img.naturalWidth * s - W, img.naturalHeight * s - H];
      };
      frame.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        frame.setPointerCapture(e.pointerId);
        frame.classList.add("dragging");
        const [ox, oy] = over(), sx = e.clientX, sy = e.clientY, x0 = x, y0 = y;
        const move = (ev) => {
          if (ox > 1) x = x0 - ((ev.clientX - sx) / ox) * 100;
          if (oy > 1) y = y0 - ((ev.clientY - sy) / oy) * 100;
          draw();
        };
        const up = () => { frame.classList.remove("dragging"); frame.removeEventListener("pointermove", move); frame.removeEventListener("pointerup", up); frame.removeEventListener("pointercancel", up); };
        frame.addEventListener("pointermove", move);
        frame.addEventListener("pointerup", up);
        frame.addEventListener("pointercancel", up);
      });
      frame.addEventListener("keydown", (e) => {
        const step = e.shiftKey ? 10 : 2;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (!d) return;
        e.preventDefault();
        if (wide) x += d[0] || d[1]; else y += d[1] || d[0];   // 움직일 수 있는 방향으로만 (←↑ = 앞쪽, →↓ = 뒤쪽)
        draw();
      });
      let result = null;
      dialog.addEventListener("click", (e) => {
        if (e.target.closest("[data-center]")) { x = 50; y = 50; draw(); }
        if (e.target.closest("[data-cancel]")) dialog.close();
        if (e.target.closest("[data-ok]")) { result = `${x}% ${y}%`; dialog.close(); }
      });
      dialog.addEventListener("close", () => { dialog.remove(); resolve(result); });
      draw();
      dialog.showModal();
      frame.focus();
    };
    img.src = src;
  });
}

// [3단계] 유튜브 주소 입력 창. 올바른 주소면 그 주소를, 취소하면 null 을 돌려줌
function askYouTube() {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "picker ask";
    dialog.innerHTML = `
      <form method="dialog" class="ask-body">
        <h2>유튜브 영상 넣기</h2>
        <p class="muted small">유튜브에서 <b>공유 → 복사</b>한 주소를 붙여넣으세요. (쇼츠도 돼요)</p>
        <input name="url" placeholder="https://youtu.be/..." autocomplete="off" aria-label="유튜브 주소">
        <div class="yt-preview"></div>
        <div class="row-buttons end">
          <button type="button" class="btn" value="cancel" data-cancel>취소</button>
          <button class="btn primary" value="ok" disabled>넣기</button>
        </div>
      </form>`;
    document.body.append(dialog);
    const input = $("input", dialog);
    const ok = $("button[value=ok]", dialog);

    // 주소를 붙여넣는 즉시 썸네일로 확인
    input.addEventListener("input", () => {
      const id = MD.youtubeId(input.value);
      ok.disabled = !id;
      $(".yt-preview", dialog).innerHTML = id
        ? `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="영상 썸네일">`
        : input.value.trim() ? '<p class="error small">유튜브 영상 주소가 아니에요</p>' : "";
    });
    $("[data-cancel]", dialog).addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      const link = dialog.returnValue === "ok" && MD.youtubeId(input.value) ? input.value.trim() : null;
      dialog.remove();
      resolve(link);
    });
    dialog.showModal();
    input.focus();
  });
}

// ---------------------------------------------------------
// ⑥-2 프로필 (블로그의 yongbi 소개 페이지)
//      왼쪽에서 고치면 오른쪽 미리보기가 바로바로 바뀌어요
// ---------------------------------------------------------
async function pageProfile() {
  const profile = await call("/api/profile");
  let interests = [...(profile.interests || [])];
  let links = (profile.links || []).map((l) => ({ ...l }));
  // [약력 카드] yongbi 페이지에서 사진을 넘기며 보는 모습들 (직장인 · DJ · 퍼커셔니스트 …) — 최대 6개, 순서 = 01, 02, 03…
  //   카드마다: 사진 · 이름 · 한 줄 소개 · 설명 · 약력 줄 · 메인 색(color) · 포트폴리오 PDF(portfolio)
  const copyPersonas = (list) => (list || []).map((r) => ({ label: "", photo: "", photoPos: "", color: "", portfolio: "", headline: "", bio: "", ...r, history: (r.history || []).map((h) => ({ ...h })) }));
  let personas = copyPersonas(profile.personas);
  let cur = 0;   // 지금 고친 카드 번호
  const ROMAN = ["01", "02", "03", "04", "05", "06"];
  // 메인 색 고르기 칸 (어두운 배경에서 잘 보이는 색들 · 글자로 쓸 때는 블로그가 밝기를 자동으로 맞춰요)
  const SWATCHES = [["#c8a04e", "골드"], ["#ff7a59", "코랄"], ["#ff5c93", "로즈"], ["#9b7bff", "바이올렛"],
    ["#4d8dff", "블루"], ["#38c6f4", "스카이"], ["#2fd4a0", "민트"], ["#b8e04a", "라임"]];
  const fileName = (path) => (path || "").split("/").pop().replace(/^\d+-/, "");

  page.innerHTML = `
    <form id="profile-form" class="edit" novalidate>
      <header class="edit-head">
        <div>
          <p class="muted small">블로그 메뉴 yongbi 페이지</p>
          <h1>프로필</h1>
        </div>
        <div class="edit-actions">
          <a class="btn" href="${BLOG}#yongbi" target="_blank">블로그에서 보기 ↗</a>
          <button type="submit" class="btn primary">저장하기</button>
        </div>
      </header>

      <div class="profile-grid">
        <div class="profile-fields">
          <section class="panel persona-panel">
            <h2>약력 카드 <span class="hint">yongbi 페이지에서 사진을 넘기며 보는 모습들이에요 (최대 6개 · 순서대로 01, 02, 03…)</span></h2>
            <div class="persona-tabs" id="persona-tabs" role="tablist" aria-label="약력 카드"></div>
            <div id="persona-edit"></div>
          </section>

          <section class="panel">
            <h2>프로필 사진 <span class="hint">약력 카드가 하나도 없을 때만 yongbi 페이지에 나와요</span></h2>
            <div class="avatar-row">
              <button type="button" class="avatar-pick" id="avatar-button" aria-label="프로필 사진 고르기"></button>
              <div class="row-buttons">
                <button type="button" class="btn small" id="pick-avatar">미디어에서 고르기</button>
                <button type="button" class="btn small" id="move-avatar">위치 맞추기</button>
                <button type="button" class="btn small ghost" id="clear-avatar">빼기</button>
              </div>
            </div>
            <input type="hidden" name="avatar">
          </section>

          <section class="panel">
            <h2>소개 <span class="hint">인사말·소개글은 약력 카드가 없을 때만 나와요</span></h2>
            <div class="row-2">
              <label class="field">작은 제목 <span class="hint">예) ABOUT YONGBI</span>
                <input name="eyebrow" maxlength="40">
              </label>
              <label class="field">이름
                <input name="name" maxlength="40">
              </label>
            </div>
            <label class="field">인사말 (큰 제목)
              <input name="headline" maxlength="80" required>
            </label>
            <label class="field">소개글 <span class="hint">**굵게**, [링크](주소) 같은 본문 문법을 쓸 수 있어요</span>
              <textarea name="bio" rows="7" maxlength="5000"></textarea>
            </label>
          </section>

          <section class="panel">
            <h2>관심사 태그</h2>
            <div class="chips" id="chips"></div>
            <input id="chip-input" placeholder="입력하고 Enter (예: 사진)" maxlength="20" aria-label="관심사 추가">
          </section>

          <section class="panel">
            <h2>링크 <span class="hint">SNS, 이메일 등 (최대 8개)</span></h2>
            <div id="links" class="links-edit"></div>
            <button type="button" class="btn small" id="add-link">＋ 링크 추가</button>
          </section>
        </div>

        <aside class="profile-preview-wrap">
          <p class="side-label">미리보기</p>
          <div class="profile-preview" id="preview"></div>
        </aside>
      </div>
    </form>`;

  const form = $("#profile-form");
  for (const key of ["eyebrow", "name", "headline", "bio", "avatar"]) form[key].value = profile[key] || "";
  let avatarPos = profile.avatarPos || "";   // 프로필 사진 위치 (4:5 칸, "가로% 세로%")

  // --- 미리보기 (블로그 yongbi 페이지 모양 흉내) ---
  const drawPreview = () => {
    const v = (k) => form[k].value;
    const r = personas[cur];
    if (r) {
      $("#preview").style.setProperty("--pc", r.color || "var(--accent)");
      $("#preview").innerHTML = `
        <div class="pv-photo">${r.photo ? `<img src="../${esc(r.photo)}" alt="" style="object-position:${esc(r.photoPos || "50% 50%")}">` : ""}</div>
        <p class="pv-num">${ROMAN[cur]} / ${String(personas.length).padStart(2, "0")}</p>
        <h3 class="pv-role">${esc(r.label) || '<span class="muted">카드 이름</span>'}</h3>
        ${r.headline ? `<p class="pv-role-head">${esc(r.headline)}</p>` : ""}
        ${r.bio ? `<div class="md pv-bio">${MD.render(r.bio, { base: "../" })}</div>` : ""}
        ${r.history.some((h) => h.when || h.what) ? `<ol class="pv-history">${r.history.filter((h) => h.when || h.what)
          .map((h) => `<li><span>${esc(h.when)}</span><span>${esc(h.what)}</span></li>`).join("")}</ol>` : ""}
        ${r.portfolio ? `<span class="pv-dl">포트폴리오 받기 · PDF</span>` : ""}
        <div class="pv-chips">${interests.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
        <div class="pv-links">${links.filter((l) => l.label).map((l) => `<span>${esc(l.label)} ↗</span>`).join("")}</div>`;
      return;
    }
    $("#preview").innerHTML = `
      ${v("avatar") ? `<img class="pv-avatar" src="../${esc(v("avatar"))}" alt="" style="object-position:${esc(avatarPos || "50% 50%")}">` : '<div class="pv-avatar empty"></div>'}
      <p class="pv-eyebrow">${esc(v("eyebrow"))}</p>
      <h3 class="pv-headline">${esc(v("headline")) || '<span class="muted">인사말을 입력하세요</span>'}</h3>
      <div class="md pv-bio">${MD.render(v("bio"), { base: "../" })}</div>
      <div class="pv-chips">${interests.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <div class="pv-links">${links.filter((l) => l.label).map((l) => `<span>${esc(l.label)} ↗</span>`).join("")}</div>`;
  };

  const drawAvatar = () => {
    $("#avatar-button").innerHTML = form.avatar.value
      ? `<img src="../${esc(form.avatar.value)}" alt="" style="object-position:${esc(avatarPos || "50% 50%")}">`
      : "<span>＋<br>사진</span>";
    $("#move-avatar").hidden = !form.avatar.value;
  };

  // --- 관심사 태그 ---
  const drawChips = () => {
    $("#chips").innerHTML = interests.map((t, i) =>
      `<span class="chip">${esc(t)}<button type="button" data-i="${i}" aria-label="${esc(t)} 빼기">✕</button></span>`).join("")
      || '<span class="muted small">아직 없어요</span>';
  };
  $("#chip-input").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== ",") return;
    e.preventDefault();
    const t = e.target.value.trim().replace(/,/g, "");
    if (t && !interests.includes(t) && interests.length < 12) { interests.push(t); dirty = true; }
    e.target.value = "";
    drawChips(); drawPreview();
  });
  $("#chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-i]");
    if (!b) return;
    interests.splice(Number(b.dataset.i), 1);
    dirty = true;
    drawChips(); drawPreview();
  });

  // --- 링크 목록 ---
  const drawLinks = () => {
    $("#links").innerHTML = links.map((l, i) => `
      <div class="link-row" data-i="${i}">
        <input data-k="label" placeholder="이름 (예: Instagram)" maxlength="30" aria-label="링크 이름">
        <input data-k="url" placeholder="https://..." maxlength="300" aria-label="링크 주소">
        <button type="button" class="btn small danger" data-remove aria-label="링크 삭제">✕</button>
      </div>`).join("") || '<p class="muted small">링크가 없어요</p>';
    $("#links").querySelectorAll(".link-row").forEach((row) => {
      const l = links[row.dataset.i];
      row.querySelector('[data-k="label"]').value = l.label;
      row.querySelector('[data-k="url"]').value = l.url;
    });
    $("#add-link").disabled = links.length >= 8;
  };
  $("#links").addEventListener("input", (e) => {
    const row = e.target.closest(".link-row");
    if (row && e.target.dataset.k) { links[row.dataset.i][e.target.dataset.k] = e.target.value; drawPreview(); }
  });
  $("#links").addEventListener("click", (e) => {
    const row = e.target.closest(".link-row");
    if (!row || !e.target.closest("[data-remove]")) return;
    links.splice(Number(row.dataset.i), 1);
    dirty = true;
    drawLinks(); drawPreview();
  });
  $("#add-link").addEventListener("click", () => {
    links.push({ label: "", url: "https://" });
    dirty = true;
    drawLinks();
    $("#links .link-row:last-child input").focus();
  });

  // --- 고르기 창: 프로필에서 올린 파일 + 지금 프로필에 쓰는 파일만 (2026-12-03 사용자 요청, 글 사진은 "글에 올린 사진도 보기"로) ---
  const pscope = {
    owner: "profile",
    used: () => new Set([form.avatar.value, ...personas.flatMap((r) => [r.photo, r.portfolio])].filter(Boolean)),
    more: "글에 올린 사진도 보기", less: "프로필 사진만 보기", empty: "프로필에서 올린 파일이 아직 없어요.",
  };
  // --- 프로필 사진 고르기 ---
  const pickAvatar = async () => {
    const m = await openPicker("image", { scope: pscope });
    if (!m) return;
    const pos = await askPhotoPos("../" + m.path, "");          // 4:5 가 아니면 위치 맞추기 창 (취소하면 안 바뀜)
    if (pos === null) return;
    form.avatar.value = m.path; avatarPos = pos; dirty = true; drawAvatar(); drawPreview();
  };
  $("#move-avatar").addEventListener("click", async () => {
    const pos = await askPhotoPos("../" + form.avatar.value, avatarPos, true);
    if (pos === null) return;
    avatarPos = pos; dirty = true; drawAvatar(); drawPreview();
  });
  $("#avatar-button").addEventListener("click", pickAvatar);
  $("#pick-avatar").addEventListener("click", pickAvatar);
  $("#clear-avatar").addEventListener("click", () => { form.avatar.value = ""; avatarPos = ""; dirty = true; drawAvatar(); drawPreview(); });

  // --- 약력 카드 ---
  //   위: 카드 탭(누르면 그 카드 고치기) + "카드 추가" / 아래: 고르는 카드의 사진·이름·한 줄 소개·설명·약력 줄
  const drawPersonas = () => {
    $("#persona-tabs").innerHTML = personas.map((r, i) => `
      <button type="button" class="persona-tab${i === cur ? " on" : ""}" role="tab" aria-selected="${i === cur}" data-tab="${i}">
        <span class="pt-num">${ROMAN[i]}</span>${esc(r.label) || '<span class="muted">이름 없음</span>'}
      </button>`).join("") +
      (personas.length < 6 ? `<button type="button" class="persona-tab add" data-add>＋ 카드 추가</button>` : "");
    const r = personas[cur];
    if (!r) {
      $("#persona-edit").innerHTML = '<p class="muted small persona-empty">아직 카드가 없어요. "카드 추가"를 눌러 첫 카드를 만들어 보세요. (카드가 없으면 yongbi 페이지는 아래의 프로필 사진·소개글로 보여요)</p>';
      drawPreview();
      return;
    }
    $("#persona-edit").innerHTML = `
      <div class="persona-body" role="tabpanel">
        <div class="persona-photo">
          <button type="button" class="avatar-pick" data-photo aria-label="카드 사진 고르기">${r.photo ? `<img src="../${esc(r.photo)}" alt="" style="object-position:${esc(r.photoPos || "50% 50%")}">` : "<span>＋<br>사진</span>"}</button>
          <div class="row-buttons">
            <button type="button" class="btn small" data-photo>사진 고르기</button>
            ${r.photo ? `<button type="button" class="btn small" data-photo-pos>위치 맞추기</button><button type="button" class="btn small ghost" data-photo-clear>빼기</button>` : ""}
          </div>
          <p class="hint">세로 사진(4:5)이 가장 잘 맞아요. 비율이 다르면 고를 때 보일 부분을 직접 맞출 수 있어요. 모두 비슷한 분위기(배경·밝기)면 더 고급스러워 보여요</p>
        </div>
        <div class="persona-fields">
          <div class="row-2">
            <label class="field">카드 이름
              <input data-k="label" maxlength="20" required placeholder="예) DJ, 직장인">
            </label>
            <label class="field">한 줄 소개
              <input data-k="headline" maxlength="80" placeholder="예) 밤에는 음악을 트는 사람">
            </label>
          </div>
          <div class="field">메인 색 <span class="hint">이 모습의 탭 밑줄·연도·버튼 색이에요</span></div>
          <div class="pc-swatches" role="radiogroup" aria-label="메인 색">
            <button type="button" class="pc-swatch none${!r.color ? " on" : ""}" data-color="" role="radio" aria-checked="${!r.color}" title="기본 (사이트 골드)">기본</button>
            ${SWATCHES.map(([c, n]) => `<button type="button" class="pc-swatch${r.color === c ? " on" : ""}" data-color="${c}" role="radio" aria-checked="${r.color === c}" title="${n}" aria-label="${n}" style="--sw:${c}"></button>`).join("")}
            <label class="pc-swatch custom${r.color && !SWATCHES.some(([c]) => c === r.color) ? " on" : ""}" title="직접 고르기" style="--sw:${r.color || "#888888"}">
              <input type="color" data-color-custom value="${r.color || "#c8a04e"}" aria-label="색 직접 고르기">직접
            </label>
          </div>
          <div class="field">포트폴리오 <span class="hint">PDF 를 넣으면 이 모습 화면에 "포트폴리오 받기" 버튼이 생겨요</span></div>
          <div class="row-buttons portfolio-row">
            <span class="portfolio-name">${r.portfolio ? esc(fileName(r.portfolio)) : '<span class="muted small">없음</span>'}</span>
            <button type="button" class="btn small" data-pdf>PDF 고르기</button>
            ${r.portfolio ? `<button type="button" class="btn small ghost" data-pdf-clear>빼기</button>` : ""}
          </div>
          <label class="field">설명 <span class="hint">**굵게**, [링크](주소) 를 쓸 수 있어요</span>
            <textarea data-k="bio" rows="4" maxlength="3000"></textarea>
          </label>
          <div class="field">약력 <span class="hint">왼쪽 칸 = 언제 (예: 2026, 현재), 오른쪽 칸 = 한 일</span></div>
          <div class="history-edit" id="history-edit"></div>
          <div class="row-buttons persona-foot">
            <button type="button" class="btn small" data-hadd ${r.history.length >= 30 ? "disabled" : ""}>＋ 약력 줄 추가</button>
            <span class="spacer"></span>
            <button type="button" class="btn small ghost" data-move="-1" ${cur === 0 ? "disabled" : ""} aria-label="카드를 앞으로">← 앞으로</button>
            <button type="button" class="btn small ghost" data-move="1" ${cur === personas.length - 1 ? "disabled" : ""} aria-label="카드를 뒤로">뒤로 →</button>
            <button type="button" class="btn small danger" data-pdel>이 카드 삭제</button>
          </div>
        </div>
      </div>`;
    for (const k of ["label", "headline", "bio"]) $(`#persona-edit [data-k=${k}]`).value = r[k] || "";
    drawHistory();
    drawPreview();
  };
  const drawHistory = () => {
    const r = personas[cur];
    $("#history-edit").innerHTML = r.history.map((h, i) => `
      <div class="history-row" data-h="${i}">
        <input data-hk="when" maxlength="20" placeholder="언제" aria-label="${i + 1}번째 약력 — 언제">
        <input data-hk="what" maxlength="160" placeholder="한 일" aria-label="${i + 1}번째 약력 — 한 일">
        <button type="button" class="btn small ghost" data-hmove="-1" ${i === 0 ? "disabled" : ""} aria-label="위로">↑</button>
        <button type="button" class="btn small ghost" data-hmove="1" ${i === r.history.length - 1 ? "disabled" : ""} aria-label="아래로">↓</button>
        <button type="button" class="btn small danger" data-hdel aria-label="이 줄 삭제">✕</button>
      </div>`).join("") || '<p class="muted small">약력 줄이 없어요</p>';
    $("#history-edit").querySelectorAll(".history-row").forEach((row) => {
      const h = r.history[row.dataset.h];
      row.querySelector("[data-hk=when]").value = h.when || "";
      row.querySelector("[data-hk=what]").value = h.what || "";
    });
  };
  // 글자 입력: 화면을 다시 그리지 않고 값만 바꿔요 (커서가 튀지 않게)
  $("#persona-edit").addEventListener("input", (e) => {
    const r = personas[cur];
    if (!r) return;
    if (e.target.dataset.k) {
      r[e.target.dataset.k] = e.target.value;
      if (e.target.dataset.k === "label") $(`#persona-tabs [data-tab="${cur}"]`).innerHTML = `<span class="pt-num">${ROMAN[cur]}</span>${esc(e.target.value) || '<span class="muted">이름 없음</span>'}`;
    }
    const row = e.target.closest(".history-row");
    if (row && e.target.dataset.hk) r.history[row.dataset.h][e.target.dataset.hk] = e.target.value;
    if (e.target.hasAttribute("data-color-custom")) {
      r.color = e.target.value.toLowerCase(); dirty = true;
      $("#persona-edit .pc-swatches").querySelectorAll(".pc-swatch").forEach((b) => { b.classList.remove("on"); b.setAttribute?.("aria-checked", "false"); });
      const lab = e.target.closest(".pc-swatch"); lab.classList.add("on"); lab.style.setProperty("--sw", r.color);
      drawPreview();
    }
  });
  const pickPdf = async () => {
    const m = await openPicker("doc", { scope: pscope });
    if (m) { personas[cur].portfolio = m.path; dirty = true; drawPersonas(); }
  };
  // 사진을 고르면, 4:5 칸에 딱 맞지 않을 때 바로 "사진 위치 맞추기" 창이 떠요 (취소하면 사진을 안 바꿔요)
  const pickPhoto = async () => {
    const m = await openPicker("image", { scope: pscope });
    if (!m) return;
    const pos = await askPhotoPos("../" + m.path, "");
    if (pos === null) return;
    Object.assign(personas[cur], { photo: m.path, photoPos: pos }); dirty = true; drawPersonas();
  };
  const movePhoto = async () => {
    const r = personas[cur];
    const pos = await askPhotoPos("../" + r.photo, r.photoPos, true);
    if (pos === null) return;
    r.photoPos = pos; dirty = true; drawPersonas();
  };
  $("#persona-edit").addEventListener("click", (e) => {
    const r = personas[cur];
    const b = e.target.closest("button");
    if (!r || !b) return;
    if (b.hasAttribute("data-photo")) return pickPhoto();
    if (b.hasAttribute("data-photo-pos")) return movePhoto();
    if (b.hasAttribute("data-color")) { r.color = b.dataset.color; dirty = true; return drawPersonas(); }
    if (b.hasAttribute("data-pdf")) return pickPdf();
    if (b.hasAttribute("data-pdf-clear")) { r.portfolio = ""; dirty = true; return drawPersonas(); }
    if (b.hasAttribute("data-photo-clear")) { r.photo = ""; r.photoPos = ""; dirty = true; return drawPersonas(); }
    if (b.hasAttribute("data-hadd")) {
      r.history.push({ when: "", what: "" }); dirty = true; drawHistory(); drawPreview();
      return $("#history-edit .history-row:last-child input").focus();
    }
    const row = b.closest(".history-row");
    if (row && b.hasAttribute("data-hdel")) { r.history.splice(Number(row.dataset.h), 1); dirty = true; drawHistory(); return drawPreview(); }
    if (row && b.dataset.hmove) {
      const i = Number(row.dataset.h), j = i + Number(b.dataset.hmove);
      [r.history[i], r.history[j]] = [r.history[j], r.history[i]];
      dirty = true; drawHistory(); drawPreview();
      return $(`#history-edit [data-h="${j}"] [data-hmove="${b.dataset.hmove}"]`)?.focus();
    }
    if (b.dataset.move) {
      const j = cur + Number(b.dataset.move);
      [personas[cur], personas[j]] = [personas[j], personas[cur]];
      cur = j; dirty = true; return drawPersonas();
    }
    if (b.hasAttribute("data-pdel")) {
      if (!confirm(`"${r.label || ROMAN[cur] + "번"}" 카드를 지울까요?\n저장하기를 눌러야 실제로 지워져요. (저장 전이면 새로고침으로 되돌릴 수 있어요)`)) return;
      personas.splice(cur, 1);
      cur = Math.max(0, cur - 1); dirty = true; drawPersonas();
    }
  });
  $("#persona-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-add")) {
      personas.push({ label: "", photo: "", photoPos: "", color: "", portfolio: "", headline: "", bio: "", history: [{ when: "", what: "" }] });
      cur = personas.length - 1; dirty = true; drawPersonas();
      return $("#persona-edit [data-k=label]").focus();
    }
    cur = Number(b.dataset.tab); drawPersonas();
  });

  form.addEventListener("input", (e) => {
    if (e.target.id === "chip-input") return;
    dirty = true;
    drawPreview();
  });

  // --- 저장 ---
  const save = async () => {
    const data = {
      eyebrow: form.eyebrow.value, name: form.name.value, headline: form.headline.value,
      avatar: form.avatar.value, avatarPos, bio: form.bio.value,
      interests, links: links.filter((l) => l.label.trim() || l.url.trim().replace(/^https:\/\/$/, "")),
      personas: personas.map((r) => ({ ...r, history: r.history.filter((h) => h.when.trim() || h.what.trim()) })),
    };
    // 이름 없는 카드는 서버가 버리니까, 저장 전에 알려 줘요
    const noName = personas.findIndex((r) => !r.label.trim());
    if (noName >= 0) {
      cur = noName; drawPersonas();
      $("#persona-edit [data-k=label]").focus();
      return toast(`${ROMAN[noName]}번 카드의 이름을 입력해 주세요`, "error");
    }
    try {
      const saved = await call("/api/profile", { method: "PUT", body: JSON.stringify(data) });
      links = saved.links.map((l) => ({ ...l }));
      personas = copyPersonas(saved.personas);
      cur = Math.min(cur, Math.max(0, personas.length - 1));
      dirty = false;
      drawLinks(); drawPersonas();
      toastDeploy("프로필을 저장했어요! 인터넷(yongbi.cloud)에도 올리려면 배포하기를 눌러 주세요");
    } catch (err) { toast(err.message, "error"); }
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); save(); });
  form.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
  });

  drawAvatar(); drawChips(); drawLinks(); drawPersonas();
}

// ---------------------------------------------------------
// ⑥-3 [7단계] 배포하기 — 버튼 하나로 인터넷 블로그(GitHub Pages)에 반영
// ---------------------------------------------------------
async function pageDeploy() {
  const { last, url } = await call("/api/deploy");
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1>배포하기</h1>
        <p class="muted">내 컴퓨터에서 발행한 글을 인터넷 블로그에 반영해요.</p>
      </div>
      <a class="btn" href="${esc(url)}" target="_blank">🌍 인터넷 블로그 보기 ↗</a>
    </header>

    <div class="settings-grid">
      <section class="panel deploy-panel">
        <h2>지금 배포하기</h2>
        <p class="deploy-url"><a href="${esc(url)}" target="_blank">${esc(url)}</a></p>
        <p class="muted small" id="last-deploy">${last
          ? `마지막 배포: ${fmtTime(last.at)}${last.commit ? ` · ${esc(last.commit)}` : ""}`
          : "아직 배포한 적이 없어요"}</p>
        <button type="button" class="btn primary wide big" id="deploy-btn">🚀 블로그 배포하기</button>
        <pre class="deploy-log" id="deploy-log" hidden></pre>
      </section>

      <section class="panel">
        <h2>무엇이 공개되나요?</h2>
        <ul class="info-list">
          <li>✅ <b>공개돼요</b><br>발행한 글 · 프로필(yongbi 페이지) · 블로그 화면 · 샘플 미디어 · 글과 프로필에서 쓰는 사진·영상·음악</li>
          <li>🔒 <b>공개 안 돼요</b><br>관리자 페이지 · 비밀번호 · 임시저장 글 · 어디에도 안 쓰는 올린 파일</li>
        </ul>
        <p class="muted small">배포 후 인터넷 블로그에 반영되기까지 보통 1~2분 걸려요. 안 바뀌었으면 잠시 뒤 새로고침(F5) 해 보세요.</p>
      </section>
    </div>`;

  $("#deploy-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const log = $("#deploy-log");
    btn.disabled = true;
    btn.textContent = "배포하는 중… (10초쯤 걸려요)";
    log.hidden = false;
    log.textContent = "배포 준비 중…";
    try {
      const r = await call("/api/deploy", { method: "POST" });
      log.textContent = r.log.join("\n");
      $("#last-deploy").textContent = `마지막 배포: ${fmtTime(r.at)}${r.commit ? ` · ${r.commit}` : ""}`;
      toast(r.changed ? "배포했어요! 1~2분 뒤 인터넷 블로그에 반영돼요 🎉" : "바뀐 내용이 없어서 그대로예요");
      refreshDeployBadge();
    } catch (err) {
      log.textContent = err.message;
      toast("배포하지 못했어요", "error");
    }
    btn.disabled = false;
    btn.textContent = "🚀 블로그 배포하기";
  });
}

// ---------------------------------------------------------
// ⑥-2 카테고리 (2026-12-05): 이름 바꾸기 · 순서 바꾸기 · 새로 만들기 · 지우기 · 모양 · 메인에 보이기 · 색
//   저장하면 서버가 ../categories.js 를 다시 써요 → 블로그에 보이려면 배포
//   주소 이름(id = main/<id>)은 만들 때만 정해요 (바꾸면 예전 주소·링크가 끊겨서)
//   지울 카테고리에 글이 있으면(임시저장 포함) 옮길 카테고리를 꼭 골라야 저장돼요
// ---------------------------------------------------------
const CAT_PALETTE = ["#ffd43b", "#69db7c", "#ffa94d", "#b197fc", "#4dabf7", "#f783ac", "#63e6be", "#e599f7", "#a8a4ff", "#74c0fc", "#f28be0", "#63e6e2", "#ff8585"];

async function pageCategories() {
  let { categories: list, counts } = await call("/api/categories");
  list = list.map((c) => ({ ...c }));
  let removed = [];                                     // [{ cat, moveTo }] 지울 카테고리 (저장하기 전까지는 되살릴 수 있어요)
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1>카테고리</h1>
        <p class="muted small">이름·순서·모양을 바꾸고 <b>저장하기</b>를 누르세요. 블로그에 보이게 하려면 그다음 <b>배포</b>해요.<br>
          순서는 블로그 위 메뉴·사이드바·메인 화면 줄 순서예요. <b>주소 이름</b>(main/…)은 만들 때만 정할 수 있어요.</p>
      </div>
      <button type="button" class="btn primary" id="cat-save">저장하기</button>
    </header>
    <section class="panel">
      <div class="cat-list" id="cat-list"></div>
      <button type="button" class="btn small" id="cat-add">＋ 새 카테고리</button>
    </section>
    <section class="panel" id="cat-removed" hidden>
      <h2>지울 카테고리 <span class="hint">저장하기를 눌러야 실제로 지워져요</span></h2>
      <div id="cat-removed-list"></div>
    </section>`;

  const draw = () => {
    $("#cat-list").innerHTML = list.map((c, i) => `
      <div class="cat-item" data-i="${i}">
        <div class="cat-move">
          <button type="button" class="btn small ghost" data-move="-1" ${i === 0 ? "disabled" : ""} aria-label="${esc(c.name || "새 카테고리")} 위로">↑</button>
          <button type="button" class="btn small ghost" data-move="1" ${i === list.length - 1 ? "disabled" : ""} aria-label="${esc(c.name || "새 카테고리")} 아래로">↓</button>
        </div>
        <label class="cat-color" title="관리자 글 목록에서 쓰는 색" style="--sw:${esc(c.color)}">
          <input type="color" data-k="color" value="${esc(c.color)}" aria-label="${esc(c.name || "새 카테고리")} 색">
        </label>
        <label class="field cat-name">이름
          <input data-k="name" maxlength="30" placeholder="예) Music, 여행" value="${esc(c.name)}">
        </label>
        <label class="field cat-id">주소 이름
          ${c.isNew
            ? `<span class="cat-url">main/<input data-k="id" maxlength="30" placeholder="travel" value="${esc(c.id)}" pattern="[a-z0-9][a-z0-9\\-]*" aria-label="주소 이름 (영어 소문자·숫자·-)"></span>`
            : `<span class="cat-url muted">main/${esc(c.id)}</span>`}
        </label>
        <label class="field cat-layout">모양
          <select data-k="layout">
            <option value="grid"${c.layout === "grid" ? " selected" : ""}>사진 상자 (한 줄에 여러 개)</option>
            <option value="list"${c.layout === "list" ? " selected" : ""}>목록 (youtube 처럼 한 줄에 하나)</option>
          </select>
        </label>
        <label class="check-row cat-home"><input type="checkbox" data-k="home" ${c.home ? "checked" : ""}> 메인에 보이기</label>
        <span class="muted small cat-count">글 ${counts[c.id] || 0}개</span>
        <button type="button" class="btn small danger" data-del ${list.length <= 1 ? "disabled" : ""}>삭제</button>
      </div>`).join("");
    $("#cat-add").disabled = list.length >= 12;
    $("#cat-removed").hidden = !removed.length;
    $("#cat-removed-list").innerHTML = removed.map((r, i) => `
      <div class="cat-gone" data-r="${i}">
        <span><b>${esc(r.cat.name)}</b> <span class="muted small">main/${esc(r.cat.id)}</span></span>
        ${counts[r.cat.id]
          ? `<label class="field">글 ${counts[r.cat.id]}개를 옮길 곳 <span class="hint">임시저장 글 포함</span>
              <select data-move-to><option value="">고르기</option>${list.filter((c) => !c.isNew || c.id).map((c) => `<option value="${esc(c.id)}"${r.moveTo === c.id ? " selected" : ""}>${esc(c.name || c.id)}</option>`).join("")}</select>
            </label>`
          : `<span class="muted small">글이 없어요</span>`}
        <button type="button" class="btn small ghost" data-undo>되살리기</button>
      </div>`).join("");
  };

  $("#cat-list").addEventListener("input", (e) => {
    const row = e.target.closest(".cat-item"), k = e.target.dataset.k;
    if (!row || !k) return;
    const c = list[row.dataset.i];
    c[k] = e.target.type === "checkbox" ? e.target.checked : k === "id" ? e.target.value.trim().toLowerCase() : e.target.value;
    if (k === "color") row.querySelector(".cat-color").style.setProperty("--sw", c.color);
    dirty = true;
  });
  $("#cat-list").addEventListener("change", (e) => {
    const row = e.target.closest(".cat-item"), k = e.target.dataset.k;
    if (!row || !k) return;
    const c = list[row.dataset.i];
    c[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    dirty = true;
  });
  $("#cat-list").addEventListener("click", (e) => {
    const b = e.target.closest("button"), row = e.target.closest(".cat-item");
    if (!b || !row) return;
    const i = Number(row.dataset.i);
    if (b.dataset.move) {
      const j = i + Number(b.dataset.move);
      [list[i], list[j]] = [list[j], list[i]];
      dirty = true; draw();
      return $(`#cat-list [data-i="${j}"] [data-move="${b.dataset.move}"]`)?.focus();
    }
    if (b.hasAttribute("data-del")) {
      const [c] = list.splice(i, 1);
      if (!c.isNew) removed.push({ cat: c, moveTo: "" });          // 새로 만들다 만 건 그냥 없애요
      dirty = true; draw();
    }
  });
  $("#cat-removed-list").addEventListener("change", (e) => {
    const r = removed[e.target.closest("[data-r]")?.dataset.r];
    if (r && e.target.hasAttribute("data-move-to")) { r.moveTo = e.target.value; dirty = true; }
  });
  $("#cat-removed-list").addEventListener("click", (e) => {
    const box = e.target.closest("[data-r]");
    if (!box || !e.target.closest("[data-undo]")) return;
    const [r] = removed.splice(Number(box.dataset.r), 1);
    list.push(r.cat); draw();
  });
  $("#cat-add").addEventListener("click", () => {
    const used = new Set(list.map((c) => c.color));
    list.push({ id: "", name: "", layout: "grid", home: true, color: CAT_PALETTE.find((c) => !used.has(c)) || CAT_PALETTE[0], isNew: true });
    dirty = true; draw();
    $("#cat-list .cat-item:last-child [data-k=name]").focus();
  });
  $("#cat-save").addEventListener("click", async () => {
    // 저장 전에 화면에서 먼저 알려 줘요 (서버도 똑같이 검사해요)
    const bad = list.find((c) => !c.name.trim()) || list.find((c) => c.isNew && !/^[a-z0-9][a-z0-9-]{0,29}$/.test(c.id));
    if (bad) {
      toast(!bad.name.trim() ? "카테고리 이름을 적어 주세요" : "주소 이름은 영어 소문자·숫자·- 만 쓸 수 있어요 (예: travel)", "error");
      return $(`#cat-list [data-i="${list.indexOf(bad)}"] [data-k=${!bad.name.trim() ? "name" : "id"}]`)?.focus();
    }
    const lost = removed.find((r) => counts[r.cat.id] && !list.some((c) => c.id === r.moveTo));
    if (lost) { toast(`"${lost.cat.name}"의 글을 옮길 카테고리를 골라 주세요`, "error"); return $(`#cat-removed [data-r="${removed.indexOf(lost)}"] select`)?.focus(); }
    if (removed.length && !confirm(`카테고리 ${removed.map((r) => `"${r.cat.name}"`).join(", ")}을(를) 지울까요?${removed.some((r) => counts[r.cat.id]) ? "\n안에 있던 글은 고른 카테고리로 옮겨져요." : ""}`)) return;
    try {
      const r = await call("/api/categories", { method: "PUT", body: JSON.stringify({
        categories: list.map(({ isNew, ...c }) => c),
        moves: Object.fromEntries(removed.filter((x) => x.moveTo).map((x) => [x.cat.id, x.moveTo])),
      }) });
      dirty = false;
      await loadCategories();
      refreshDeployBadge();
      toastDeploy(`카테고리를 저장했어요${r.moved ? ` · 글 ${r.moved}개를 옮겼어요` : ""} · 블로그에 보이게 하려면 배포하세요`);
      pageCategories();
    } catch (err) { toast(err.message, "error"); }
  });
  draw();
}

// ---------------------------------------------------------
// ⑥-3 통계 (2026-12-17): 방문(유입 경로·조회수) + 구글 검색 성적(서치콘솔) 추이
//   데이터: 서버 /api/stats → 방문 기록(Cloudflare Worker) + 서치콘솔. 서버가 10분 동안 기억해 둬요
//   선 색은 dataviz 검사 통과(어두운 상자 #1c1a18 위): 구글 파랑 · 네이버 청록 · 그 외 주황
// ---------------------------------------------------------
const SRC = {
  google: "구글", naver: "네이버", daum: "다음·카카오", bing: "빙", youtube: "유튜브", sns: "SNS",
  direct: "직접 입력·즐겨찾기", other: "다른 사이트",
};
const SERIES = [
  { key: "google", name: "구글", color: "var(--s-google)" },
  { key: "naver", name: "네이버", color: "var(--s-naver)" },
  { key: "rest", name: "그 외", color: "var(--s-rest)" },
];
const num = (n) => Math.round(n || 0).toLocaleString("ko-KR");
// Cloudflare 가 주는 한국 시도 이름(영어) → 한글. 모르는 이름은 그대로
const KR_REGIONS = [
  ["seoul", "서울"], ["busan", "부산"], ["daegu", "대구"], ["incheon", "인천"], ["gwangju", "광주"], ["daejeon", "대전"],
  ["ulsan", "울산"], ["sejong", "세종"], ["gyeonggi", "경기"], ["gangwon", "강원"], ["north chungcheong", "충북"], ["chungcheongbuk", "충북"],
  ["south chungcheong", "충남"], ["chungcheongnam", "충남"], ["north jeolla", "전북"], ["jeollabuk", "전북"], ["jeonbuk", "전북"],
  ["south jeolla", "전남"], ["jeollanam", "전남"], ["north gyeongsang", "경북"], ["gyeongsangbuk", "경북"],
  ["south gyeongsang", "경남"], ["gyeongsangnam", "경남"], ["jeju", "제주"],
];
const krRegion = (r) => {
  const low = String(r || "").toLowerCase();
  if (!low) return "알 수 없음";
  const hit = KR_REGIONS.find(([en]) => low.includes(en));
  return hit ? hit[1] : r;
};
const srcGroup = (s) => (SRC[s] ? s : "other");
let statsDays = 30;

async function pageStats(fresh = false) {
  page.innerHTML = `
    <header class="page-head">
      <div><h1>통계</h1><p class="muted">어디서 들어왔는지, 어떤 글이 많이 읽히고 검색되는지 봐요.</p></div>
      <div class="st-controls">
        <div class="tabs" role="group" aria-label="기간">${[7, 30, 90].map((d) =>
          `<button type="button" class="tab${d === statsDays ? " active" : ""}" data-days="${d}">${d}일</button>`).join("")}</div>
        <button type="button" class="btn small ghost" id="st-fresh">새로 불러오기</button>
      </div>
    </header>
    <p class="muted" id="st-loading">불러오는 중…</p>`;
  page.querySelectorAll("[data-days]").forEach((b) => b.addEventListener("click", () => { statsDays = Number(b.dataset.days); pageStats(); }));
  $("#st-fresh").addEventListener("click", () => pageStats(true));

  let S;
  try { S = await call(`/api/stats?days=${statsDays}${fresh ? "&fresh=1" : ""}`); }
  catch (err) { $("#st-loading").textContent = err.message; return; }
  if (!location.hash.startsWith("#/stats")) return;
  $("#st-loading").remove();

  // 기간: 오늘(한국 시간)까지 days 일 / 그 앞 days 일(비교용)
  const dayList = (endIso, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(endIso) - (n - 1 - i) * 86400_000).toISOString().slice(0, 10));
  const cur = dayList(S.today, S.days), prevStart = dayList(S.today, S.days * 2)[0];
  const inCur = (d) => d >= cur[0], inPrev = (d) => d >= prevStart && d < cur[0];
  const V = S.visits.error ? { views: [], visits: [] } : S.visits;
  const sum = (rows, f) => rows.reduce((a, r) => a + (f(r) ? r.n : 0), 0);
  const firstDay = [...V.views, ...V.visits].reduce((m, r) => (r.d < m ? r.d : m), "9999");
  const hasPrev = firstDay < cur[0];
  const change = (c, p) => {
    if (!hasPrev) return `<span class="st-delta">비교할 앞 기간 기록 없음</span>`;
    if (!p) return c ? `<span class="st-delta">앞 ${S.days}일엔 0</span>` : `<span class="st-delta">—</span>`;
    const pct = Math.round(((c - p) / p) * 100);
    return `<span class="st-delta">앞 ${S.days}일보다 ${pct > 0 ? "▲" : pct < 0 ? "▼" : ""} ${Math.abs(pct)}%</span>`;
  };
  const tileRaw = (label, text, note) => `<div class="st-tile"><p class="st-label">${label}</p><p class="st-num">${text}</p>${note}</div>`;
  const tile = (label, c, p) => tileRaw(label, num(c), change(c, p));

  const pv = [sum(V.views, (r) => inCur(r.d)), sum(V.views, (r) => inPrev(r.d))];
  const vs = [sum(V.visits, (r) => inCur(r.d)), sum(V.visits, (r) => inPrev(r.d))];
  const by = (s) => [sum(V.visits, (r) => inCur(r.d) && r.s === s), sum(V.visits, (r) => inPrev(r.d) && r.s === s)];
  const g = by("google"), n = by("naver");

  // 날짜별 유입 (구글 · 네이버 · 그 외)
  const daily = Object.fromEntries(cur.map((d) => [d, { google: 0, naver: 0, rest: 0 }]));
  for (const r of V.visits) if (daily[r.d]) daily[r.d][r.s === "google" || r.s === "naver" ? r.s : "rest"] += r.n;

  // 유입 경로 순위 (+ 다른 사이트 이름)
  const srcTot = {}, refTot = {};
  for (const r of V.visits) if (inCur(r.d)) {
    const k = srcGroup(r.s);
    srcTot[k] = (srcTot[k] || 0) + r.n;
    if (r.s.startsWith("ref:")) refTot[r.s.slice(4)] = (refTot[r.s.slice(4)] || 0) + r.n;
  }
  const srcRows = Object.entries(srcTot).sort((a, b) => b[1] - a[1]);
  const srcMax = Math.max(1, ...srcRows.map((x) => x[1]));
  const refRows = Object.entries(refTot).sort((a, b) => b[1] - a[1]).slice(0, 8);

  // 글별 성적: 조회수 · 구글/네이버로 들어온 횟수 · 구글 검색 노출·클릭·평균 순위
  const G = S.gsc || {};
  const bySlug = Object.fromEntries(S.posts.map((p) => [p.slug, p]));
  const gscByPost = {};
  for (const r of G.pages || []) {
    let path = "";
    try { path = decodeURIComponent(new URL(r.url).pathname); } catch { continue; }
    const m = path.match(/^\/main\/post\/(.+?)(?:\.html)?\/?$/);
    const p = m && bySlug[m[1]];
    if (!p) continue;
    const o = (gscByPost[p.id] ||= { clicks: 0, impr: 0, posW: 0 });
    o.clicks += r.clicks; o.impr += r.impr; o.posW += r.pos * r.impr;
  }
  const postRows = S.posts.map((p) => {
    const key = "post:" + p.id, s = gscByPost[p.id];
    return {
      p, views: sum(V.views, (r) => inCur(r.d) && r.p === key),
      google: sum(V.visits, (r) => inCur(r.d) && r.p === key && r.s === "google"),
      naver: sum(V.visits, (r) => inCur(r.d) && r.p === key && r.s === "naver"),
      impr: s ? s.impr : 0, clicks: s ? s.clicks : 0, pos: s && s.impr ? Math.round((s.posW / s.impr) * 10) / 10 : null,
    };
  });
  // 글이 아닌 페이지 (메인·카테고리·소개 등)
  const pageTot = {};
  for (const r of V.views) if (inCur(r.d) && !r.p.startsWith("post:")) pageTot[r.p] = (pageTot[r.p] || 0) + r.n;
  const pageName = (k) => (k === "home" ? "메인" : k === "yongbi" || k === "profile" ? "소개 (profile)" : k === "contact" ? "문의하기" : k === "privacy" ? "개인정보처리방침"
    : k.startsWith("tag/") ? "#" + k.slice(4) : LABELS[k.split("/")[0]] ? `${LABELS[k.split("/")[0]]}${k.includes("/") ? " " + k.split("/")[1] + "쪽" : ""}` : k);

  // 구글 검색 날짜별 (노출 · 클릭)
  const gDaily = Object.fromEntries(cur.map((d) => [d, { impr: 0, clicks: 0 }]));
  for (const r of G.daily || []) if (gDaily[r.d]) gDaily[r.d] = { impr: r.impr, clicks: r.clicks };
  // 구글은 2~3일 늦게 알려 줘서, 그래프는 구글이 알려 준 마지막 날까지만 그려요 (끝이 0으로 뚝 떨어져 보이지 않게)
  const gLast = (G.daily || []).reduce((m, r) => (r.d > m ? r.d : m), "");
  const gDates = gLast ? cur.filter((d) => d <= gLast) : cur;
  const gSum = (f, inR) => (G.daily || []).reduce((a, r) => a + (inR(r.d) ? r[f] : 0), 0);
  const gc = [gSum("clicks", inCur), gSum("clicks", inPrev)], gi = [gSum("impr", inCur), gSum("impr", inPrev)];
  const gPosW = (G.pages || []).reduce((a, r) => a + r.pos * r.impr, 0), gImprP = (G.pages || []).reduce((a, r) => a + r.impr, 0);
  const gPos = gImprP ? Math.round((gPosW / gImprP) * 10) / 10 : null;

  // 검색어 (네이버·다음 등이 넘겨준 것, 블로그가 직접 셈) · 지역 (Cloudflare 가 IP 로 짐작한 나라·시도·도시)
  const kwTot = {};
  for (const r of V.kw || []) if (inCur(r.d)) {
    const k = r.s + "\n" + r.q;
    kwTot[k] = (kwTot[k] || 0) + r.n;
  }
  const kwRows = Object.entries(kwTot).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, v]) => [...k.split("\n"), v]);
  let regionName = (c) => c;
  try { const dn = new Intl.DisplayNames(["ko"], { type: "region" }); regionName = (c) => dn.of(c) || c; } catch { /* 옛 브라우저 */ }
  const countryTot = {}, krTot = {}, cityTot = {};
  for (const r of V.geo || []) if (inCur(r.d)) {
    countryTot[r.c] = (countryTot[r.c] || 0) + r.n;
    if (r.c === "KR") {
      const rg = krRegion(r.r);
      krTot[rg] = (krTot[rg] || 0) + r.n;
      if (r.t) cityTot[rg + " · " + r.t] = (cityTot[rg + " · " + r.t] || 0) + r.n;
    }
  }
  const bars = (rows, name) => {
    const max = Math.max(1, ...rows.map((x) => x[1]));
    return `<ul class="st-bars">${rows.map(([k, v]) => `
      <li><span class="st-bar-name">${esc(name(k))}</span><span class="st-bar"><i style="width:${(v / max) * 100}%"></i></span><span class="st-bar-num">${num(v)}</span></li>`).join("")}</ul>`;
  };
  const countryRows = Object.entries(countryTot).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const krRows = Object.entries(krTot).sort((a, b) => b[1] - a[1]);
  const cityRows = Object.entries(cityTot).sort((a, b) => b[1] - a[1]).slice(0, 20);

  const notrack = "https://yongbi.cloud/main?notrack=1";
  page.insertAdjacentHTML("beforeend", `
    <section class="panel st-block">
      <h2>방문</h2>
      ${S.visits.error ? `<p class="st-warn">방문 기록을 읽지 못했어요: ${esc(S.visits.error)}</p>` : ""}
      <div class="st-tiles">
        ${tile("페이지 조회", ...pv)}${tile("방문 (들어온 횟수)", ...vs)}${tile("구글에서 들어옴", ...g)}${tile("네이버에서 들어옴", ...n)}
      </div>
      <div class="st-chart-head"><h3>날짜별 들어온 경로</h3>${legend(SERIES)}</div>
      <div class="st-chart" id="st-visit-chart"></div>
      <details class="st-numbers"><summary>숫자로 보기</summary>
        <table class="table st-table"><thead><tr><th>날짜</th>${SERIES.map((x) => `<th class="r">${x.name}</th>`).join("")}</tr></thead>
        <tbody>${cur.slice().reverse().map((d) => `<tr><td>${d}</td>${SERIES.map((x) => `<td class="r">${num(daily[d][x.key])}</td>`).join("")}</tr>`).join("")}</tbody></table>
      </details>
      <div class="st-two">
        <div>
          <h3>유입 경로 (${S.days}일)</h3>
          ${srcRows.length ? `<ul class="st-bars">${srcRows.map(([k, v]) => `
            <li><span class="st-bar-name">${esc(SRC[k])}</span><span class="st-bar"><i style="width:${(v / srcMax) * 100}%"></i></span><span class="st-bar-num">${num(v)}</span></li>`).join("")}</ul>`
            : `<p class="muted small">아직 기록이 없어요.</p>`}
        </div>
        <div>
          <h3>다른 사이트</h3>
          ${refRows.length ? `<ul class="st-list">${refRows.map(([h, v]) => `<li><span>${esc(h)}</span><span class="st-bar-num">${num(v)}</span></li>`).join("")}</ul>`
            : `<p class="muted small">구글·네이버 같은 큰 곳 말고 다른 사이트에서 들어오면 여기에 이름이 나와요.</p>`}
        </div>
      </div>
      <p class="muted small st-foot">2026년 12월 17일부터 세기 시작했어요 (그 전 기록은 없어요). 같은 탭에서 처음 연 페이지가 "방문" 1번이에요. 검색 로봇과 자동 프로그램은 세지 않아요.
        내 방문을 빼려면 자주 쓰는 브라우저에서 <a href="${notrack}" target="_blank" rel="noopener">이 주소</a>를 한 번 열어 주세요.</p>
    </section>

    <section class="panel st-block">
      <h2>검색어 · 지역</h2>
      <div class="st-two">
        <div>
          <h3>검색하고 들어온 말 (${S.days}일)</h3>
          ${kwRows.length ? `<div class="table-wrap st-inner"><table class="table st-table"><thead><tr><th>검색어</th><th>어디서</th><th class="r">방문</th></tr></thead>
            <tbody>${kwRows.map(([s, q, v]) => `<tr><td>${esc(q)}</td><td>${esc(SRC[srcGroup(s)])}</td><td class="r">${num(v)}</td></tr>`).join("")}</tbody></table></div>`
            : `<p class="muted small">아직 기록이 없어요.</p>`}
          <p class="muted small st-foot">네이버·다음처럼 검색 사이트가 검색어를 함께 넘겨줄 때만 잡혀요.
            구글은 검색어를 넘겨주지 않아서, 구글 검색어는 아래 "구글 검색 → 많이 보인 검색어"에서 봐요.</p>
        </div>
        <div>
          <h3>나라 (${S.days}일)</h3>
          ${countryRows.length ? bars(countryRows, (c) => (c === "??" ? "알 수 없음" : regionName(c))) : `<p class="muted small">아직 기록이 없어요.</p>`}
          ${krRows.length ? `<h3 class="st-sub">국내 지역</h3>${bars(krRows, (k) => k)}` : ""}
          ${cityRows.length ? `<details class="st-numbers"><summary>도시까지 보기</summary>
            <ul class="st-list">${cityRows.map(([k, v]) => `<li><span>${esc(k)}</span><span class="st-bar-num">${num(v)}</span></li>`).join("")}</ul></details>` : ""}
          <p class="muted small st-foot">방문 1번마다 셉니다. 지역은 인터넷 주소로 짐작한 거라 대략이에요 (휴대폰 데이터는 서울로 잡히는 일이 많아요).</p>
        </div>
      </div>
    </section>

    <section class="panel st-block">
      <h2>구글 검색 (서치콘솔)</h2>
      ${G.connected ? `
        <div class="st-tiles">
          ${tile("검색 결과에 보인 횟수 (노출)", ...gi)}${tile("눌러서 들어온 횟수 (클릭)", ...gc)}
          ${tileRaw("클릭률", gi[0] ? ((gc[0] / gi[0]) * 100).toFixed(1) + "%" : "—", `<span class="st-delta">노출 중 눌린 비율</span>`)}
          ${tileRaw("평균 순위", gPos ?? "—", `<span class="st-delta">작을수록 위쪽 (1 = 맨 위)</span>`)}
        </div>
        <div class="st-two">
          <div><div class="st-chart-head"><h3>날짜별 노출</h3></div><div class="st-chart small" id="st-impr-chart"></div></div>
          <div><div class="st-chart-head"><h3>날짜별 클릭</h3></div><div class="st-chart small" id="st-click-chart"></div></div>
        </div>
        <h3>많이 보인 검색어 (${S.days}일)</h3>
        ${(G.queries || []).length ? `<div class="table-wrap st-inner"><table class="table st-table"><thead><tr><th>검색어</th><th class="r">노출</th><th class="r">클릭</th><th class="r">평균 순위</th></tr></thead>
          <tbody>${G.queries.slice(0, 20).map((r) => `<tr><td>${esc(r.q)}</td><td class="r">${num(r.impr)}</td><td class="r">${num(r.clicks)}</td><td class="r">${r.pos}</td></tr>`).join("")}</tbody></table></div>`
          : `<p class="muted small">아직 검색어 기록이 없어요. (구글은 2~3일 늦게 알려 줘요)</p>`}
        <p class="muted small st-foot">구글 검색 숫자는 2~3일 늦게 들어와요. 연결: ${esc(G.site)}</p>`
      : gscSetup(G)}
    </section>

    <section class="st-block">
      <div class="st-chart-head"><h3 class="st-h">글별 성적 (${S.days}일)</h3><p class="muted small">제목 위 칸을 누르면 그 순서로 정렬해요</p></div>
      <div class="table-wrap"><table class="table st-table st-posts">
        <thead><tr>
          <th data-sort="title">글</th><th class="r" data-sort="views">조회</th><th class="r" data-sort="google">구글 유입</th><th class="r" data-sort="naver">네이버 유입</th>
          <th class="r" data-sort="impr">검색 노출</th><th class="r" data-sort="clicks">검색 클릭</th><th class="r" data-sort="pos">평균 순위</th>
        </tr></thead><tbody id="st-post-rows"></tbody></table></div>
      ${Object.keys(pageTot).length ? `<details class="st-numbers"><summary>글이 아닌 페이지 조회 (메인·카테고리 등)</summary>
        <ul class="st-list">${Object.entries(pageTot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<li><span>${esc(pageName(k))}</span><span class="st-bar-num">${num(v)}</span></li>`).join("")}</ul></details>` : ""}
    </section>`);

  // 글별 표 정렬
  let sortKey = "views", desc = true;
  const drawRows = () => {
    const val = (r) => (sortKey === "title" ? r.p.title : sortKey === "pos" ? (r.pos ?? Infinity) : r[sortKey]);
    const rows = postRows.slice().sort((a, b) => {
      const x = val(a), y = val(b);
      const c = typeof x === "string" ? x.localeCompare(y, "ko") : x - y;
      return (desc ? -c : c) || b.views - a.views;
    });
    $("#st-post-rows").innerHTML = rows.map((r) => `
      <tr data-id="${esc(r.p.id)}">
        <td><span class="st-dot" style="--c:${catColor(r.p.category)}"></span>${esc(r.p.title)}<span class="muted small"> · ${esc(LABELS[r.p.category] || r.p.category)}</span></td>
        <td class="r">${num(r.views)}</td><td class="r">${num(r.google)}</td><td class="r">${num(r.naver)}</td>
        <td class="r">${num(r.impr)}</td><td class="r">${num(r.clicks)}</td><td class="r">${r.pos ?? "—"}</td>
      </tr>`).join("");
    page.querySelectorAll("[data-sort]").forEach((th) => {
      th.classList.toggle("on", th.dataset.sort === sortKey);
      th.setAttribute("aria-sort", th.dataset.sort === sortKey ? (desc ? "descending" : "ascending") : "none");
    });
  };
  page.querySelectorAll("[data-sort]").forEach((th) => th.addEventListener("click", () => {
    const k = th.dataset.sort;
    // 순위는 작을수록 좋으니 처음 누르면 작은 것부터
    if (k === sortKey) desc = !desc; else { sortKey = k; desc = !(k === "title" || k === "pos"); }
    drawRows();
  }));
  $("#st-post-rows").addEventListener("click", (e) => { const tr = e.target.closest("tr[data-id]"); if (tr) location.hash = "#/posts/" + tr.dataset.id; });
  drawRows();

  // 그래프 (창 크기가 바뀌면 다시 그려요)
  const charts = [
    ["#st-visit-chart", SERIES.map((x) => ({ ...x, values: cur.map((d) => daily[d][x.key]) }))],
    ["#st-impr-chart", [{ name: "노출", color: "var(--s-google)", values: gDates.map((d) => gDaily[d].impr) }], gDates],
    ["#st-click-chart", [{ name: "클릭", color: "var(--s-google)", values: gDates.map((d) => gDaily[d].clicks) }], gDates],
  ];
  const drawAll = () => charts.forEach(([sel, series, dates = cur]) => { const el = $(sel); if (el) lineChart(el, dates, series); });
  drawAll();
  const ro = new ResizeObserver(() => { if (!document.body.contains(page.querySelector(".st-chart"))) return ro.disconnect(); drawAll(); });
  ro.observe(page);
}

function legend(series) {
  return `<ul class="st-legend">${series.map((x) => `<li><i style="background:${x.color}"></i>${x.name}</li>`).join("")}</ul>`;
}

// 서치콘솔이 아직 연결 안 됐을 때 안내
function gscSetup(G) {
  return `
    ${G.error ? `<p class="st-warn">${esc(G.error)}</p>` : `<p class="muted">아직 연결 안 됐어요. 아래를 한 번만 하면 이 칸에 구글 검색 노출·클릭·순위가 나와요.</p>`}
    <ol class="st-steps">
      <li><a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">구글 클라우드</a>에서 새 프로젝트 만들기 (이름 아무거나, 예: yongbi-stats)</li>
      <li><a href="https://console.cloud.google.com/apis/library/searchconsole.googleapis.com" target="_blank" rel="noopener">Google Search Console API</a> → <b>사용</b> 누르기</li>
      <li><a href="https://console.cloud.google.com/iam-admin/serviceaccounts/create" target="_blank" rel="noopener">서비스 계정 만들기</a> → 이름만 넣고 완료 → 만든 계정 → <b>키</b> 탭 → 키 추가 → <b>JSON</b> → 파일이 내려받아져요</li>
      <li>그 파일 이름을 <code>gsc-key.json</code> 으로 바꿔서 <code>blog-practice/admin/data/</code> 폴더에 넣기 (인터넷·깃허브에 안 올라가는 폴더예요)</li>
      <li><a href="https://search.google.com/search-console/users" target="_blank" rel="noopener">서치콘솔 → 설정 → 사용자 및 권한</a> → 사용자 추가 → 서비스 계정 이메일${G.email ? ` (<code>${esc(G.email)}</code>)` : ""} → 권한 <b>제한됨</b></li>
      <li>이 화면에서 <b>새로 불러오기</b></li>
    </ol>`;
}

// 선 그래프: 한 축, 2px 선, 마우스를 올리면 세로선 + 날짜별 숫자
function lineChart(el, dates, series) {
  const W = Math.max(280, el.clientWidth), H = el.classList.contains("small") ? 160 : 220;
  const m = { t: 10, r: 12, b: 24, l: 36 };
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const step = niceStep(max / 4), top = Math.ceil(max / step) * step;
  const x = (i) => m.l + (dates.length < 2 ? 0 : (i / (dates.length - 1)) * (W - m.l - m.r));
  const y = (v) => H - m.b - (v / top) * (H - m.t - m.b);
  const ticks = []; for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const md = (d) => d.slice(5).replace("-", ".");
  const xl = [0, Math.floor((dates.length - 1) / 2), dates.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  el.innerHTML = `
    <svg width="${W}" height="${H}" role="img" aria-label="${esc(series.map((s) => s.name).join(", "))} 날짜별 그래프">
      ${ticks.map((v) => `<line class="st-grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="st-axis" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join("")}
      ${xl.map((i) => `<text class="st-axis" x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === dates.length - 1 ? "end" : "middle"}">${md(dates[i])}</text>`).join("")}
      ${series.map((s) => `<polyline fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`).join("")}
      <line class="st-cross" y1="${m.t}" y2="${H - m.b}" hidden/>
      ${series.map((s, k) => `<circle class="st-pt" data-k="${k}" r="4" fill="${s.color}" hidden/>`).join("")}
      <rect class="st-hit" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent"/>
    </svg>
    <div class="st-tip" hidden></div>`;
  const svg = el.querySelector("svg"), cross = svg.querySelector(".st-cross"), tip = el.querySelector(".st-tip");
  const pts = [...svg.querySelectorAll(".st-pt")];
  const show = (cx) => {
    const i = Math.max(0, Math.min(dates.length - 1, Math.round(((cx - m.l) / (W - m.l - m.r)) * (dates.length - 1))));
    cross.removeAttribute("hidden"); cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i));
    pts.forEach((p) => { const s = series[p.dataset.k]; p.removeAttribute("hidden"); p.setAttribute("cx", x(i)); p.setAttribute("cy", y(s.values[i])); });
    tip.hidden = false;
    tip.innerHTML = `<b>${dates[i]}</b>${series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}<em>${num(s.values[i])}</em></span>`).join("")}`;
    const left = Math.min(W - tip.offsetWidth - 4, Math.max(0, x(i) + 12 + tip.offsetWidth > W ? x(i) - tip.offsetWidth - 12 : x(i) + 12));
    tip.style.left = left + "px";
  };
  // SVG 안의 선·점은 .hidden 이 안 먹어서 hidden 속성을 직접 붙였다 뗐다 해요
  const hide = () => { cross.setAttribute("hidden", ""); pts.forEach((p) => p.setAttribute("hidden", "")); tip.hidden = true; };
  const hit = svg.querySelector(".st-hit");
  hit.addEventListener("pointermove", (e) => show(e.clientX - svg.getBoundingClientRect().left));
  hit.addEventListener("pointerleave", hide);
}
const niceStep = (raw) => { const p = 10 ** Math.floor(Math.log10(Math.max(raw, 1))); const f = raw / p; return Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p); };

// ---------------------------------------------------------
// ⑦ 설정
// ---------------------------------------------------------
function pageSettings() {
  page.innerHTML = `
    <header class="page-head"><div><h1>설정</h1><p class="muted">관리자 페이지 정보</p></div></header>
    <div class="settings-grid">
      <form class="panel" id="pw-form">
        <h2>비밀번호 바꾸기</h2>
        <label class="field">현재 비밀번호<input type="password" name="current" autocomplete="current-password" required></label>
        <label class="field">새 비밀번호 <span class="hint">8자 이상</span><input type="password" name="next" autocomplete="new-password" required></label>
        <label class="field">새 비밀번호 확인<input type="password" name="confirm" autocomplete="new-password" required></label>
        <button class="btn primary">비밀번호 바꾸기</button>
      </form>
      <section class="panel" id="tfa"><h2>2단계 인증</h2><p class="muted small">불러오는 중…</p></section>
      <section class="panel">
        <h2>저장 위치</h2>
        <ul class="info-list">
          <li><b>모든 글</b> (임시저장 포함)<br><code>admin/data/posts.json</code></li>
          <li><b>블로그에 보이는 글</b> (발행만)<br><code>posts.js</code> — 저장할 때마다 자동으로 바뀜</li>
          <li><b>프로필</b> (yongbi 페이지)<br><code>profile.js</code></li>
          <li><b>올린 파일</b><br><code>assets/uploads/</code></li>
          <li><b>비밀번호</b> (암호화되어 저장)<br><code>admin/data/auth.json</code></li>
        </ul>
        <p class="muted small">비밀번호를 잊어버렸다면: 관리자 서버를 끄고 <code>admin/data/auth.json</code> 파일을 지운 뒤 다시 켜면 새로 정할 수 있어요.</p>
      </section>
    </div>`;

  drawTfa();
  $("#pw-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.next.value !== f.confirm.value) return toast("새 비밀번호 두 개가 서로 달라요", "error");
    try {
      await call("/api/password", { method: "PUT", body: JSON.stringify({ current: f.current.value, next: f.next.value }) });
      f.reset();
      toast("비밀번호를 바꿨어요");
    } catch (err) { toast(err.message, "error"); }
  });
}

// 2단계 인증: 인터넷에서 로그인할 때 비밀번호 + 휴대폰 인증 앱 숫자 (서버 /api/2fa)
async function drawTfa() {
  const box = $("#tfa");
  let on;
  try { on = (await call("/api/2fa")).on; } catch (err) { box.lastElementChild.textContent = err.message; return; }
  const post = (what, body) => call("/api/2fa/" + what, { method: "POST", body: JSON.stringify(body) });
  box.innerHTML = `<h2>2단계 인증 · ${on ? "켜짐" : "꺼짐"}</h2>
    <p class="muted small">${on ? "인터넷(admin.yongbi.cloud)에서 로그인할 때 휴대폰 인증 앱의 숫자도 물어봐요. 끄기는 이 서버가 있는 컴퓨터(localhost)에서만 할 수 있어요."
      : "켜면 비밀번호가 새어 나가도 휴대폰이 없으면 인터넷에서 못 들어와요. 먼저 휴대폰에 Google Authenticator 앱을 설치해 주세요."}</p>
    <form><label class="field">현재 비밀번호<input type="password" name="pw" autocomplete="current-password" required></label>
    <button class="btn${on ? "" : " primary"}">${on ? "2단계 인증 끄기" : "2단계 인증 켜기"}</button></form>`;
  box.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await post(on ? "off" : "start", { password: e.target.pw.value });
      if (on) { toast("2단계 인증을 껐어요"); return drawTfa(); }
      box.innerHTML = `<h2>2단계 인증 켜기</h2>
        <ol class="st-steps">
          <li>휴대폰 Google Authenticator 앱에서 <b>+</b> → <b>설정 키 입력</b>을 눌러요.</li>
          <li>계정 이름은 <b>yongbi.cloud</b>, 키는 아래 글자를 넣어요. (띄어쓰기는 없어도 돼요)<br><code>${esc(r.key.match(/.{4}/g).join(" "))}</code></li>
          <li>앱에 나온 6자리 숫자를 아래에 넣어요.</li>
        </ol>
        <p class="muted small">휴대폰으로 이 화면을 보고 있다면 <a href="${esc(r.link)}">여기를 눌러 바로 추가</a>할 수 있어요. 키는 남에게 보여 주지 마세요.</p>
        <form><label class="field">6자리 숫자<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label>
        <button class="btn primary">확인하고 켜기</button></form>`;
      box.querySelector("form").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        try { await post("confirm", { code: ev.target.code.value }); toast("2단계 인증을 켰어요"); drawTfa(); }
        catch (err) { toast(err.message, "error"); }
      });
    } catch (err) { toast(err.message, "error"); }
  });
}

// ---------------------------------------------------------
// ⑧ 시작: 서버가 켜져 있는지 → 로그인했는지 확인
// ---------------------------------------------------------
(async function start() {
  try {
    const s = await call("/api/session");
    if (s.loggedIn) showApp();
    else showAuth(s.needsSetup);
  } catch {
    $("#offline").hidden = false;
  }
})();
