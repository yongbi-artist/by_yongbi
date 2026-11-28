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
const LABELS = { music: "Music", blog: "Blog", review: "Review", video: "Video" };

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
async function uploadFiles(files) {
  const done = [];
  for (const file of files) {
    try {
      done.push(await call("/api/media?name=" + encodeURIComponent(file.name), { method: "POST", body: file }));
      toast(`올렸어요: ${file.name}`);
    } catch (err) {
      toast(`${file.name} — ${err.message}`, "error");
    }
  }
  return done;
}

// 미디어 썸네일 HTML
function thumb(m) {
  if (m.kind === "image") return `<img src="../${esc(m.path)}" alt="" loading="lazy">`;
  if (m.kind === "video") return `<video src="../${esc(m.path)}#t=0.5" muted preload="metadata"></video><span class="kind-icon">▶</span>`;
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
      await call("/api/login", { method: "POST", body: JSON.stringify({ password }) });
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

function showApp() {
  $("#auth").hidden = true;
  $("#app").hidden = false;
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
  if (section === "deploy") return pageDeploy();
  if (section === "settings") return pageSettings();
  return pagePosts();
}

// ---------------------------------------------------------
// ④ 글 목록
// ---------------------------------------------------------
async function pagePosts() {
  const posts = await call("/api/posts");
  const published = posts.filter((p) => p.status === "published").length;
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1>글 목록</h1>
        <p class="muted">전체 ${posts.length}개 · 발행 ${published}개 · 임시저장 ${posts.length - published}개</p>
      </div>
      <a class="btn primary" href="#/posts/new">＋ 새 글 쓰기</a>
    </header>

    <div class="filters">
      <div class="tabs" role="tablist">
        <button type="button" class="tab active" data-status="">전체</button>
        <button type="button" class="tab" data-status="published">발행</button>
        <button type="button" class="tab" data-status="draft">임시저장</button>
      </div>
      <input type="search" id="q" placeholder="제목으로 검색" aria-label="제목으로 검색">
      <select id="fcat" aria-label="카테고리">
        <option value="">모든 카테고리</option>
        ${Object.keys(LABELS).map((c) => `<option value="${c}">${c}</option>`).join("")}
      </select>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead><tr><th></th><th>제목</th><th>카테고리</th><th>날짜</th><th>상태</th><th>마지막 수정</th><th></th></tr></thead>
        <tbody id="rows"></tbody>
      </table>
    </div>`;

  let status = "";
  const draw = () => {
    const q = $("#q").value.trim().toLowerCase();
    const cat = $("#fcat").value;
    const list = posts.filter((p) =>
      (!status || p.status === status) && (!cat || p.category === cat) && p.title.toLowerCase().includes(q));
    $("#rows").innerHTML = list.map((p) => `
      <tr data-id="${esc(p.id)}">
        <td>${p.image ? `<img class="row-thumb" src="../${esc(p.image)}" alt="">` : '<span class="row-thumb empty"></span>'}</td>
        <td class="row-title">${esc(p.title)}</td>
        <td><span class="cat">${esc(p.category)}</span></td>
        <td>${esc(p.date)}</td>
        <td><span class="badge ${p.status}">${p.status === "published" ? "발행" : "임시저장"}</span></td>
        <td class="muted small">${p.updatedAt ? fmtTime(p.updatedAt) : "-"}</td>
        <td class="row-actions">
          <a class="btn small" href="#/posts/${esc(p.id)}">수정</a>
          <button type="button" class="btn small danger" data-delete>삭제</button>
        </td>
      </tr>`).join("") || `<tr><td colspan="7" class="empty-row">조건에 맞는 글이 없어요</td></tr>`;
  };

  page.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
    page.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === t));
    status = t.dataset.status;
    draw();
  }));
  $("#q").addEventListener("input", draw);
  $("#fcat").addEventListener("change", draw);

  // 표 안 클릭: 삭제 버튼이면 삭제, 아니면 그 글 편집하러 가기
  $("#rows").addEventListener("click", async (e) => {
    const row = e.target.closest("tr[data-id]");
    if (!row) return;
    if (e.target.closest("[data-delete]")) {
      const post = posts.find((p) => p.id === row.dataset.id);
      if (!confirm(`"${post.title}" 글을 삭제할까요? 되돌릴 수 없어요.`)) return;
      try {
        await call("/api/posts/" + post.id, { method: "DELETE" });
        toast("삭제했어요");
        refreshDeployBadge();
        pagePosts();
      } catch (err) { toast(err.message, "error"); }
    } else if (!e.target.closest("a")) {
      location.hash = "#/posts/" + row.dataset.id;
    }
  });

  draw();
}

// ---------------------------------------------------------
// ⑤ 글 편집기 (새 글 / 수정)
// ---------------------------------------------------------
async function pageEdit(id) {
  const isNew = id === "new";
  let post = isNew
    ? { title: "", category: "blog", date: today(), image: "", excerpt: "", content: "", status: "draft" }
    : await call("/api/posts/" + id);

  page.innerHTML = `
    <form id="editor" class="edit" novalidate>
      <header class="edit-head">
        <div>
          <a class="back" href="#/posts">← 글 목록</a>
          <h1>${isNew ? "새 글 쓰기" : "글 수정"}</h1>
        </div>
        <div class="edit-actions">
          <span class="badge ${post.status}" id="status-badge">${post.status === "published" ? "발행됨" : "임시저장"}</span>
          <button type="button" class="btn" data-save="draft">임시저장</button>
          <button type="button" class="btn primary" data-save="published">${post.status === "published" ? "업데이트" : "발행하기"}</button>
        </div>
      </header>

      <div class="edit-grid">
        <div class="edit-main">
          <input class="title-input" name="title" placeholder="제목을 입력하세요" maxlength="120" aria-label="제목">

          <label class="field">요약 <span class="hint">메인 카드에 보이는 한두 문장</span>
            <textarea name="excerpt" rows="2" maxlength="300"></textarea>
          </label>

          <div class="field">
            <div class="editor-bar">
              <div class="tools" role="toolbar" aria-label="본문 꾸미기">
                <button type="button" data-tool="bold" title="굵게"><b>B</b></button>
                <button type="button" data-tool="italic" title="기울임"><i>I</i></button>
                <button type="button" data-tool="h2" title="큰 제목">H2</button>
                <button type="button" data-tool="h3" title="작은 제목">H3</button>
                <span class="sep"></span>
                <button type="button" data-tool="quote" title="인용">❝</button>
                <button type="button" data-tool="ul" title="목록">•</button>
                <button type="button" data-tool="ol" title="번호 목록">1.</button>
                <button type="button" data-tool="hr" title="구분선">―</button>
                <span class="sep"></span>
                <button type="button" data-tool="link" title="링크">🔗</button>
                <button type="button" data-tool="media" title="사진·영상·음악 넣기">🖼 미디어</button>
                <button type="button" data-tool="youtube" title="유튜브 영상 넣기">▶ 유튜브</button>
              </div>
              <div class="tabs small">
                <button type="button" class="tab active" data-view="write">작성</button>
                <button type="button" class="tab" data-view="preview">미리보기</button>
              </div>
            </div>
            <textarea name="content" class="editor-input" rows="18" aria-label="본문"
              placeholder="본문을 쓰세요.&#10;&#10;위 버튼으로 꾸미거나, **굵게** 처럼 기호를 직접 써도 돼요."></textarea>
            <div class="editor-preview md" hidden></div>
          </div>
        </div>

        <aside class="edit-side">
          <section class="panel">
            <h2>정보</h2>
            <label class="field">카테고리
              <select name="category">${Object.keys(LABELS).map((c) => `<option value="${c}">${c}</option>`).join("")}</select>
            </label>
            <label class="field">날짜 <span class="hint">최신 날짜 글이 메인 대표가 돼요</span>
              <input type="date" name="date">
            </label>
          </section>

          <section class="panel">
            <h2>대표 이미지</h2>
            <button type="button" class="cover" id="cover" aria-label="대표 이미지 고르기"></button>
            <input type="hidden" name="image">
            <div class="row-buttons">
              <button type="button" class="btn small" id="pick-cover">미디어에서 고르기</button>
              <button type="button" class="btn small ghost" id="clear-cover">빼기</button>
            </div>
          </section>

          <!-- [3단계] 글 상세 페이지 맨 위에 나오는 영상·음악 (없으면 대표 이미지가 나와요) -->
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
  const content = form.content;
  const preview = $(".editor-preview");

  // 폼에 값 채우기 (HTML에 직접 넣지 않고 .value 로 넣어야 특수문자도 안전)
  for (const key of ["title", "excerpt", "content", "category", "date", "image", "media"]) form[key].value = post[key] || "";
  const drawCover = () => {
    $("#cover").innerHTML = form.image.value
      ? `<img src="../${esc(form.image.value)}" alt="">`
      : `<span>＋<br>이미지 고르기</span>`;
  };
  drawCover();

  form.addEventListener("input", () => (dirty = true));
  form.addEventListener("change", () => (dirty = true));

  // 대표 이미지 고르기
  const pickCover = async () => {
    const m = await openPicker("image");
    if (m) { form.image.value = m.path; drawCover(); dirty = true; }
  };
  $("#cover").addEventListener("click", pickCover);
  $("#pick-cover").addEventListener("click", pickCover);
  $("#clear-cover").addEventListener("click", () => { form.image.value = ""; drawCover(); dirty = true; });

  // [3단계] 대표 영상·음악: 유튜브면 썸네일, 영상 파일이면 영상, 음악이면 플레이어로 미리보기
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
  };
  drawMedia();
  form.media.addEventListener("input", drawMedia);
  $("#pick-media").addEventListener("click", async () => {
    const m = await openPicker("av");
    if (m) { form.media.value = m.path; drawMedia(); dirty = true; }
  });
  $("#clear-media").addEventListener("click", () => { form.media.value = ""; drawMedia(); dirty = true; });

  // --- 본문 도구 버튼 ---
  // 선택한 글자 앞뒤에 기호 감싸기 (예: **선택한 글자**)
  const wrap = (before, after = before, placeholder = "글자") => {
    const { selectionStart: s, selectionEnd: e, value } = content;
    const selected = value.slice(s, e) || placeholder;
    content.setRangeText(before + selected + after, s, e, "end");
    content.focus();
    content.setSelectionRange(s + before.length, s + before.length + selected.length);
    dirty = true;
  };
  // 커서가 있는 줄 맨 앞에 기호 넣기 (예: ## 제목)
  const prefix = (mark) => {
    const lineStart = content.value.lastIndexOf("\n", content.selectionStart - 1) + 1;
    content.setRangeText(mark, lineStart, lineStart, "end");
    content.focus();
    dirty = true;
  };
  // 커서 위치에 그대로 넣기
  const insert = (text) => {
    content.setRangeText(text, content.selectionStart, content.selectionEnd, "end");
    content.focus();
    dirty = true;
  };

  const tools = {
    bold: () => wrap("**"),
    italic: () => wrap("*"),
    h2: () => prefix("## "),
    h3: () => prefix("### "),
    quote: () => prefix("> "),
    ul: () => prefix("- "),
    ol: () => prefix("1. "),
    hr: () => insert("\n\n---\n\n"),
    link: () => wrap("[", "](https://)", "링크 글자"),
    media: async () => {
      const pos = [content.selectionStart, content.selectionEnd];
      const m = await openPicker("all");
      if (!m) return;
      content.setSelectionRange(...pos);
      // [ ] 안의 글자가 사진 아래 캡션이 돼요 → 파일 이름으로 채워 두니 원하는 설명으로 바꾸세요
      insert(`\n\n![${m.name.replace(/^\d+-/, "").replace(/\.[^.]+$/, "")}](${m.path})\n\n`);
    },
    // [3단계] 유튜브: 주소를 받아서 한 줄로 넣으면 블로그에서 영상 화면이 돼요
    youtube: async () => {
      const pos = [content.selectionStart, content.selectionEnd];
      const link = await askYouTube();
      if (!link) return;
      content.setSelectionRange(...pos);
      insert(`\n\n${link}\n\n`);
    },
  };
  $(".tools").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tool]");
    if (btn) tools[btn.dataset.tool]();
  });

  // 단축키: Ctrl+B 굵게, Ctrl+I 기울임, Ctrl+S 임시저장
  form.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "s") { e.preventDefault(); save(post.status === "published" ? "published" : "draft"); }
    if (e.target === content && k === "b") { e.preventDefault(); tools.bold(); }
    if (e.target === content && k === "i") { e.preventDefault(); tools.italic(); }
  });

  // 작성 / 미리보기 전환
  page.querySelectorAll("[data-view]").forEach((tab) => tab.addEventListener("click", () => {
    const isPreview = tab.dataset.view === "preview";
    page.querySelectorAll("[data-view]").forEach((t) => t.classList.toggle("active", t === tab));
    content.hidden = isPreview;
    preview.hidden = !isPreview;
    $(".tools").classList.toggle("disabled", isPreview);
    if (isPreview) preview.innerHTML = MD.render(content.value, { base: "../" }) || '<p class="muted">본문이 비어 있어요</p>';
  }));

  // --- 저장 ---
  async function save(status) {
    const data = Object.fromEntries(new FormData(form));
    data.status = status;
    if (!data.title.trim()) { toast("제목을 입력해 주세요", "error"); form.title.focus(); return; }
    if (status === "published" && !data.image) { toast("발행하려면 대표 이미지를 골라 주세요", "error"); return; }
    try {
      const saved = isNew
        ? await call("/api/posts", { method: "POST", body: JSON.stringify(data) })
        : await call("/api/posts/" + post.id, { method: "PUT", body: JSON.stringify(data) });
      dirty = false;
      if (status === "published") toastDeploy("발행했어요! 내 컴퓨터 블로그에 반영됐어요. 인터넷(yongbi.cloud)에도 올리려면 배포하기를 눌러 주세요");
      else { toast("임시저장했어요 (블로그엔 안 보여요)"); refreshDeployBadge(); }
      if (isNew) { location.hash = "#/posts/" + saved.id; return; }   // 새 글 → 수정 화면으로
      post = saved;
      const badge = $("#status-badge");
      badge.className = `badge ${saved.status}`;
      badge.textContent = saved.status === "published" ? "발행됨" : "임시저장";
      page.querySelector('[data-save="published"]').textContent = saved.status === "published" ? "업데이트" : "발행하기";
    } catch (err) {
      toast(err.message, "error");
    }
  }
  page.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", () => save(b.dataset.save)));

  $("#delete-post")?.addEventListener("click", async () => {
    if (!confirm(`"${post.title}" 글을 삭제할까요? 되돌릴 수 없어요.`)) return;
    try {
      await call("/api/posts/" + post.id, { method: "DELETE" });
      dirty = false;
      toast("삭제했어요");
      location.hash = "#/posts";
    } catch (err) { toast(err.message, "error"); }
  });

  if (isNew) form.title.focus();
}

// ---------------------------------------------------------
// ⑥ 미디어 라이브러리
// ---------------------------------------------------------
const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/wav,audio/ogg";

async function pageMedia() {
  page.innerHTML = `
    <header class="page-head">
      <div>
        <h1>미디어 라이브러리</h1>
        <p class="muted">이미지·영상·음악을 한곳에서 관리해요. 파일을 이 화면에 끌어다 놓아도 올라가요.</p>
      </div>
      <label class="btn primary">＋ 파일 올리기<input type="file" id="media-upload" multiple accept="${ACCEPT}" hidden></label>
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

// 미디어 고르기 창 (편집기에서 사용). 고른 파일 정보를 돌려줌, 닫으면 null
//   onlyKind: "all" 전부 / "image" 사진만 / "av" 영상·음악만
const PICKER = {
  all: { title: "넣을 미디어 고르기", accept: ACCEPT, ok: () => true },
  image: { title: "이미지 고르기", accept: "image/jpeg,image/png,image/webp,image/gif", ok: (m) => m.kind === "image" },
  av: { title: "영상·음악 고르기", accept: "video/mp4,video/webm,audio/mpeg,audio/wav,audio/ogg", ok: (m) => m.kind !== "image" },
};

function openPicker(onlyKind = "all") {
  const opt = PICKER[onlyKind];
  return new Promise(async (resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "picker";
    dialog.innerHTML = `
      <header class="picker-head">
        <h2>${opt.title}</h2>
        <label class="btn small">＋ 새로 올리기<input type="file" multiple hidden accept="${opt.accept}"></label>
        <button type="button" class="close" aria-label="닫기">✕</button>
      </header>
      <div class="media-grid picker-grid"></div>`;
    document.body.append(dialog);

    let items = [];
    const draw = async () => {
      items = (await call("/api/media")).filter(opt.ok);
      $(".picker-grid", dialog).innerHTML = items.map((m) => `
        <button type="button" class="media-card pick" data-path="${esc(m.path)}">
          <div class="media-thumb">${thumb(m)}</div>
          <span class="small">${esc(m.name)}</span>
        </button>`).join("") || '<p class="muted">파일이 없어요. 오른쪽 위 "새로 올리기"로 올려 주세요.</p>';
    };

    dialog.addEventListener("click", (e) => {
      const pick = e.target.closest("[data-path]");
      if (pick) { resolve(items.find((m) => m.path === pick.dataset.path)); dialog.close(); }
      if (e.target.closest(".close") || e.target === dialog) dialog.close();
    });
    $("input[type=file]", dialog).addEventListener("change", async (e) => {
      await uploadFiles([...e.target.files]);
      draw();
    });
    dialog.addEventListener("close", () => { dialog.remove(); resolve(null); });

    dialog.showModal();
    await draw();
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
          <section class="panel">
            <h2>프로필 사진</h2>
            <div class="avatar-row">
              <button type="button" class="avatar-pick" id="avatar-button" aria-label="프로필 사진 고르기"></button>
              <div class="row-buttons">
                <button type="button" class="btn small" id="pick-avatar">미디어에서 고르기</button>
                <button type="button" class="btn small ghost" id="clear-avatar">빼기</button>
              </div>
            </div>
            <input type="hidden" name="avatar">
          </section>

          <section class="panel">
            <h2>소개</h2>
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

  // --- 미리보기 (블로그 yongbi 페이지 모양 흉내) ---
  const drawPreview = () => {
    const v = (k) => form[k].value;
    $("#preview").innerHTML = `
      ${v("avatar") ? `<img class="pv-avatar" src="../${esc(v("avatar"))}" alt="">` : '<div class="pv-avatar empty"></div>'}
      <p class="pv-eyebrow">${esc(v("eyebrow"))}</p>
      <h3 class="pv-headline">${esc(v("headline")) || '<span class="muted">인사말을 입력하세요</span>'}</h3>
      <div class="md pv-bio">${MD.render(v("bio"), { base: "../" })}</div>
      <div class="pv-chips">${interests.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <div class="pv-links">${links.filter((l) => l.label).map((l) => `<span>${esc(l.label)} ↗</span>`).join("")}</div>`;
  };

  const drawAvatar = () => {
    $("#avatar-button").innerHTML = form.avatar.value
      ? `<img src="../${esc(form.avatar.value)}" alt="">`
      : "<span>＋<br>사진</span>";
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

  // --- 프로필 사진 고르기 ---
  const pickAvatar = async () => {
    const m = await openPicker("image");
    if (m) { form.avatar.value = m.path; dirty = true; drawAvatar(); drawPreview(); }
  };
  $("#avatar-button").addEventListener("click", pickAvatar);
  $("#pick-avatar").addEventListener("click", pickAvatar);
  $("#clear-avatar").addEventListener("click", () => { form.avatar.value = ""; dirty = true; drawAvatar(); drawPreview(); });

  form.addEventListener("input", (e) => {
    if (e.target.id === "chip-input") return;
    dirty = true;
    drawPreview();
  });

  // --- 저장 ---
  const save = async () => {
    const data = {
      eyebrow: form.eyebrow.value, name: form.name.value, headline: form.headline.value,
      avatar: form.avatar.value, bio: form.bio.value,
      interests, links: links.filter((l) => l.label.trim() || l.url.trim().replace(/^https:\/\/$/, "")),
    };
    try {
      const saved = await call("/api/profile", { method: "PUT", body: JSON.stringify(data) });
      links = saved.links.map((l) => ({ ...l }));
      dirty = false;
      drawLinks(); drawPreview();
      toastDeploy("프로필을 저장했어요! 인터넷(yongbi.cloud)에도 올리려면 배포하기를 눌러 주세요");
    } catch (err) { toast(err.message, "error"); }
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); save(); });
  form.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
  });

  drawAvatar(); drawChips(); drawLinks(); drawPreview();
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
