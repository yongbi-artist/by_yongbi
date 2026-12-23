/* =========================================================
   by_yongbi CMS 서버 (Strapi 스타일)
   - 내 컴퓨터(127.0.0.1)에서만 접속 가능 + 비밀번호 로그인
   - 모든 글(임시저장 포함)은 admin/data/posts.json 에 보관
   - "발행"된 글만 ../posts.js 로 내보내서 블로그에 보이게 함
   - Node.js 기본 기능만 사용 (설치할 패키지 없음)
   실행: start-admin.cmd 더블클릭  또는  node admin/server.js
   ========================================================= */
const http = require("http");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const { exec } = require("child_process");
const deployer = require("./deploy");                       // [7단계] 인터넷에 올리기

// ---------- 설정 ----------
const ROOT = path.resolve(__dirname, "..");                 // 블로그 폴더
const DATA_DIR = path.join(__dirname, "data");              // CMS 전용 데이터 (인터넷에 올리지 않음)
const DB_FILE = path.join(DATA_DIR, "posts.json");          // 모든 글 (임시저장 포함)
const AUTH_FILE = path.join(DATA_DIR, "auth.json");         // 비밀번호 (암호화된 값만 저장)
const PUBLIC_FILE = path.join(ROOT, "posts.js");            // 블로그가 읽는 파일 (발행 글만)
const PROFILE_FILE = path.join(ROOT, "profile.js");         // 블로그 yongbi(소개) 페이지가 읽는 프로필
const UPLOAD_DIR = path.join(ROOT, "assets", "uploads");
const HOST = "127.0.0.1";                                   // ★ 내 컴퓨터에서만 접속 허용
const PORT = Number(process.env.PORT) || 3000;                   // 보통 3000번 (테스트할 때만 바꿈)
// [인터넷 관리자] Cloudflare 터널을 통해 https://admin.yongbi.cloud 로 들어오는 접속도 받아요.
//   서버는 여전히 127.0.0.1 에서만 듣고, 바깥 접속은 오직 터널(cloudflared)을 거쳐서만 들어와요.
const ADMIN_HOST = "admin.yongbi.cloud";
const ALLOWED = [`localhost:${PORT}`, `127.0.0.1:${PORT}`, ADMIN_HOST];
const isRemote = (req) => req.headers.host === ADMIN_HOST;          // 인터넷(터널)으로 들어온 접속인지
// 요청을 보낸 페이지 주소(Origin)가 "지금 이 주소"와 같은지 → 다른 사이트가 몰래 보내는 요청 차단
const originOk = (req) => req.headers.origin === (isRemote(req) ? `https://${ADMIN_HOST}` : `http://${req.headers.host}`);
// [카테고리] (2026-12-05) 목록은 ../categories.js (블로그·배포·검색엔진용이 같이 읽어요). 관리자 "카테고리" 화면에서 고쳐요
const CAT_DEFAULT = [
  { id: "music", name: "Music", layout: "grid", home: true, color: "#a8a4ff" },
  { id: "blog", name: "Blog", layout: "grid", home: true, color: "#74c0fc" },
  { id: "review", name: "Review", layout: "grid", home: true, color: "#f28be0" },
  { id: "video", name: "Video", layout: "grid", home: true, color: "#63e6e2" },
  { id: "youtube", name: "YouTube", layout: "list", home: false, color: "#ff8585" },
];
const CAT_RESERVED = ["yongbi", "profile", "privacy", "contact", "post", "tag", "main", "admin", "assets", "index", "404"];   // 블로그가 다른 데 쓰는 주소 이름
const SESSION_HOURS = 8;                                    // 로그인 유지 시간

// 확장자 → 미디어 종류
const MEDIA_KIND = {
  ".jpg": "image", ".jpeg": "image", ".png": "image", ".webp": "image", ".gif": "image",
  ".mp4": "video", ".webm": "video",
  ".mp3": "audio", ".wav": "audio", ".ogg": "audio",
  ".pdf": "doc",                                            // 포트폴리오 PDF (yongbi 페이지 "포트폴리오 받기", 2026-12-02)
};
const MEDIA_DIRS = ["assets/images", "assets/video", "assets/audio", "assets/uploads"];
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".md": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg",
  ".pdf": "application/pdf",
};

const newId = () => Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
const now = () => new Date().toISOString();

// =========================================================
// 1. 글 저장소
// =========================================================
function loadPosts() {
  if (!fs.existsSync(DB_FILE)) importFromPublic();          // 처음 한 번: 기존 posts.js 를 가져옴
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function importFromPublic() {
  const src = fs.readFileSync(PUBLIC_FILE, "utf8");
  const posts = vm.runInNewContext(src + "\n;POSTS", {});   // posts.js 를 안전한 별도 공간에서 실행해 배열만 꺼냄
  for (const p of posts) {
    p.id ||= newId();
    p.content ||= "";
    p.status = "published";
    p.updatedAt = now();
  }
  savePosts(posts);
  console.log(`  기존 글 ${posts.length}개를 관리자 페이지로 가져왔어요`);
}

function savePosts(posts) {
  posts.sort((a, b) => b.date.localeCompare(a.date));
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(posts, null, 2), "utf8");
  exportPublic(posts);
}

// ---------- 카테고리 (categories.js) ----------
const CAT_FILE = path.join(ROOT, "categories.js");
function loadCats() {
  try { return vm.runInNewContext(fs.readFileSync(CAT_FILE, "utf8") + ";CATEGORIES", {}); }
  catch { return CAT_DEFAULT.map((c) => ({ ...c })); }
}
const catIds = () => loadCats().map((c) => c.id);
function saveCats(list) {
  const header = `/* =========================================================
   카테고리 목록 — 관리자 페이지 "카테고리" 화면이 자동으로 만드는 파일이에요.
   블로그(app.js)·관리자·배포·검색엔진용 페이지가 모두 이 목록을 읽어요.
   (id = 주소 이름 main/<id> · name = 화면에 보이는 이름 · layout = "grid"(사진 상자) 또는 "list"(youtube 같은 영상 목록)
    home = 메인 화면 카테고리 줄에 보이기 · color = 관리자 글 목록 색)
   ========================================================= */

`;
  fs.writeFileSync(CAT_FILE, header + "const CATEGORIES = " + JSON.stringify(list, null, 2) + ";\n", "utf8");
}
// 받은 목록 검사 → { list } 또는 { error }
function cleanCats(raw) {
  if (!Array.isArray(raw) || !raw.length) return { error: "카테고리가 하나 이상 있어야 해요" };
  if (raw.length > 12) return { error: "카테고리는 12개까지 만들 수 있어요" };
  const list = [], seen = new Set();
  for (const c of raw) {
    const id = String(c?.id || "").trim().toLowerCase();
    const name = String(c?.name || "").trim().slice(0, 30);
    if (!/^[a-z0-9][a-z0-9-]{0,29}$/.test(id)) return { error: `주소 이름 "${id}"은(는) 영어 소문자·숫자·- 만 쓸 수 있어요 (30자까지, 맨 앞은 글자나 숫자)` };
    if (CAT_RESERVED.includes(id)) return { error: `"${id}"은(는) 블로그가 이미 쓰는 주소라 쓸 수 없어요` };
    if (seen.has(id)) return { error: `주소 이름 "${id}"이(가) 두 번 있어요` };
    if (!name) return { error: `"${id}" 카테고리의 이름을 적어 주세요` };
    seen.add(id);
    list.push({ id, name, layout: c.layout === "list" ? "list" : "grid", home: !!c.home,
      color: /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color.toLowerCase() : "#c8a04e" });
  }
  return { list };
}

// 발행된 글만 골라 블로그용 posts.js 로 내보내기
function exportPublic(posts) {
  const published = posts
    .filter((p) => p.status === "published")
    .map(({ status, updatedAt, publishAt, ...p }) => p);    // 블로그에 필요 없는 정보는 빼기
  const header = `/* =========================================================
   글 데이터 — 관리자 페이지(start-admin.cmd)가 자동으로 만드는 파일이에요.
   여기를 직접 고치면 CMS에서 저장할 때 덮어써지니, 글은 관리자 페이지에서 써 주세요.
   (발행된 글만 들어 있어요. 임시저장 글은 admin/data/posts.json 에만 있어요.)
   ========================================================= */

`;
  fs.writeFileSync(PUBLIC_FILE, header + "const POSTS = " + JSON.stringify(published, null, 2) + ";\n", "utf8");
}

// 유튜브 영상 주소인지 확인 (md.js 의 youtubeId 와 같은 규칙)
const isYouTube = (u) =>
  /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:\S*?&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)[\w-]{11}(?:[?&#]\S*)?$/i.test(u);

// [글 고정] 여러 글을 고정할 수 있고, 고정 버튼을 누른 순서대로 맨 위에 와요
//   pinned 에는 "고정한 시각(숫자)"을 적어요. 0 이면 고정 안 함. 숫자가 작을수록(먼저 고정할수록) 위에 와요
//   (예전 방식 pinned: true 는 가장 먼저 고정한 글로 봐요 → 1)
const pinValue = (p) => (p && p.pinned === true ? 1 : Number(p && p.pinned) || 0);
// 글을 저장할 때: 이미 고정된 글이면 원래 순서를 그대로, 새로 고정하면 지금 시각으로
function setPin(post, prev) {
  post.pinned = post.pinned ? (pinValue(prev) || Date.now()) : 0;
}

// 본문 HTML 1차 청소 (서버엔 화면이 없어서 위험한 것만 거칠게 지우고,
// 꼼꼼한 검사는 블로그가 보여 주기 직전에 sanitize.js 가 한 번 더 해요)
function roughClean(html) {
  return String(html || "")
    .slice(0, 500000)
    .replace(/<\s*(script|style|object|embed|form|noscript|template)\b[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, "")   // 여는 태그~닫는 태그 통째로
    .replace(/<\/?\s*(script|style|object|embed|form|noscript|template|base|meta|link)\b[^>]*>/gi, "")   // 짝 없이 남은 태그
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*(javascript|data|vbscript):[^"']*\2/gi, '$1="#"');
}

// 글 입력값 검사 → 문제가 있으면 오류 문장을 돌려줌
function cleanPost(b) {
  const post = {
    title: String(b.title || "").trim().slice(0, 120),
    category: String(b.category || ""),
    date: String(b.date || ""),
    image: String(b.image || ""),
    coverPos: /^(100|\d{1,2})% (100|\d{1,2})%$/.test(b.coverPos || "") ? b.coverPos : "",   // 대표 사진 보일 부분 (3:4 칸 object-position, 2026-12-23)
    media: String(b.media || "").trim().slice(0, 300),     // [3단계] 대표 영상·음악 (파일 또는 유튜브 주소)
    excerpt: String(b.excerpt || "").trim().slice(0, 300),  // 소제목 (글 페이지 제목 바로 아래) — 예전 이름 "요약"
    summary: String(b.summary || "").trim().slice(0, 300),  // 요약 (검색 결과 설명·카드·목록·링크 미리보기, 비면 소제목)
    content: String(b.content || ""),
    html: roughClean(b.html),                               // 보이는 그대로 편집기로 쓴 본문
    tags: [...new Set((Array.isArray(b.tags) ? b.tags : []).map((t) => String(t).replace(/[#,]/g, "").trim().slice(0, 20)).filter(Boolean))].slice(0, 10),
    pinned: !!b.pinned,                                     // 맨 위 고정 (저장할 때 setPin 이 순서 숫자로 바꿔요)
    status: ["published", "scheduled"].includes(b.status) ? b.status : "draft",
    publishAt: "",                                          // 예약 발행 시각
  };
  if (post.status === "scheduled") {
    const at = new Date(String(b.publishAt || ""));
    if (isNaN(at)) return { error: "예약 시각을 다시 골라 주세요" };
    if (at <= new Date()) post.status = "published";        // 이미 지난 시각이면 바로 발행
    else post.publishAt = at.toISOString();
  }
  if (!post.title) return { error: "제목을 입력해 주세요" };
  if (!catIds().includes(post.category)) return { error: "카테고리를 골라 주세요" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date)) return { error: "날짜 형식이 달라요" };
  if (post.image && !listMedia().some((m) => m.path === post.image && m.kind === "image"))
    return { error: "대표 이미지를 찾을 수 없어요" };
  if (post.media && !isYouTube(post.media) &&
      !listMedia().some((m) => m.path === post.media && (m.kind === "video" || m.kind === "audio")))
    return { error: "대표 영상·음악은 미디어 라이브러리의 영상·음악 파일이나 유튜브 주소만 넣을 수 있어요" };
  // 유튜브 주소가 있으면 대표 이미지가 없어도 돼요 → 블로그가 유튜브 썸네일을 자동으로 써요
  if (post.status !== "draft" && !post.image && !isYouTube(post.media))
    return { error: "발행하려면 대표 이미지를 고르거나, 대표 영상에 유튜브 주소를 넣어 주세요" };
  return { post };
}

// =========================================================
// 2. 미디어 라이브러리
// =========================================================
// [이 글 사진만] 올린 파일이 어느 글에서 올라왔는지 기록 (2026-12-02) — { "assets/uploads/파일": "글번호" 또는 "new-임시표" }
//   글쓰기의 고르기 창은 이 기록으로 "이 글에서 올린 파일"만 보여 줘요. 비공개 폴더(admin/data)에 둬요
const OWNER_FILE = path.join(DATA_DIR, "media-owners.json");
const OWNER_RE = /^[\w-]{1,40}$/;
function loadOwners() { try { return JSON.parse(fs.readFileSync(OWNER_FILE, "utf8")); } catch { return {}; } }
function saveOwners(o) { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(OWNER_FILE, JSON.stringify(o, null, 1), "utf8"); }

function listMedia() {
  const owners = loadOwners();
  const out = [];
  for (const dir of MEDIA_DIRS) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    for (const name of fs.readdirSync(abs)) {
      const kind = MEDIA_KIND[path.extname(name).toLowerCase()];
      if (!kind) continue;
      const st = fs.statSync(path.join(abs, name));
      out.push({ path: `${dir}/${name}`, name, kind, size: st.size, updatedAt: st.mtime, deletable: dir === "assets/uploads", owner: owners[`${dir}/${name}`] || "" });
    }
  }
  return out.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

// 이 파일을 쓰고 있는 글 제목들 (+ 프로필 사진이면 "프로필")
function usedBy(mediaPath) {
  const users = loadPosts()
    .filter((p) => p.image === mediaPath || p.media === mediaPath || (p.content || "").includes(mediaPath) || (p.html || "").includes(mediaPath))
    .map((p) => p.title);
  const prof = loadProfile();
  if (prof.avatar === mediaPath) users.push("프로필 사진");
  for (const r of prof.personas || []) {
    if (r.photo === mediaPath) users.push(`약력 카드 사진 (${r.label})`);
    if (r.portfolio === mediaPath) users.push(`포트폴리오 (${r.label})`);
  }
  return users;
}

// 어디에도 안 쓰는 "내가 올린 파일" (assets/uploads) — 글(발행·임시저장·예약 전부)·프로필을 한 번에 읽어서 찾아요
//   최근 하루 안에 올린 파일은 빼요: 새 글을 쓰는 중이라 아직 저장 안 한 사진일 수 있어서
const UNUSED_GRACE_MS = 24 * 60 * 60 * 1000;
function unusedMedia() {
  const text = JSON.stringify(loadPosts()) + JSON.stringify(loadProfile());
  const now = Date.now();
  return listMedia().filter((m) => m.deletable
    && now - new Date(m.updatedAt).getTime() > UNUSED_GRACE_MS
    && !text.includes(m.path) && !text.includes(encodeURI(m.path)));
}

// =========================================================
// 2-1. 프로필 (블로그 yongbi 페이지) — profile.js 파일 하나로 관리
// =========================================================
function loadProfile() {
  const src = fs.readFileSync(PROFILE_FILE, "utf8");
  return vm.runInNewContext(src + "\n;PROFILE", {});
}

function saveProfile(profile) {
  const header = `/* =========================================================
   프로필 데이터 — 관리자 페이지의 "프로필" 메뉴에서 저장하면 자동으로 바뀌는 파일이에요.
   블로그 메뉴 중 yongbi(소개) 페이지가 이 내용을 보여 줍니다.
   ========================================================= */

`;
  fs.writeFileSync(PROFILE_FILE, header + "const PROFILE = " + JSON.stringify(profile, null, 2) + ";\n", "utf8");
}

// 프로필 입력값 검사
function cleanProfile(b) {
  const text = (v, max) => String(v ?? "").trim().slice(0, max);
  const profile = {
    eyebrow: text(b.eyebrow, 40),
    name: text(b.name, 40),
    headline: text(b.headline, 80),
    avatar: text(b.avatar, 200),
    avatarPos: /^(100|\d{1,2})% (100|\d{1,2})%$/.test(b.avatarPos || "") ? b.avatarPos : "",   // 프로필 사진 위치 (4:5 칸, object-position)
    bio: String(b.bio ?? "").slice(0, 5000),
    interests: (Array.isArray(b.interests) ? b.interests : []).map((t) => text(t, 20)).filter(Boolean).slice(0, 12),
    links: (Array.isArray(b.links) ? b.links : [])
      .map((l) => ({ label: text(l?.label, 30), url: text(l?.url, 300) }))
      .filter((l) => l.label || l.url)
      .slice(0, 8),
  };
  // [약력] yongbi 페이지의 역할별 소개 (직장인 · DJ · 퍼커셔니스트 …): 사진 · 이름 · 한 줄 소개 · 설명 · 약력 줄들
  if (Array.isArray(b.personas)) {
    profile.personas = b.personas.slice(0, 6).map((r) => ({
      label: text(r?.label, 20),
      photo: text(r?.photo, 200),
      // 사진 위치 (4:5 칸에서 보일 부분, CSS object-position "가로% 세로%") · 없으면 가운데
      photoPos: /^(100|\d{1,2})% (100|\d{1,2})%$/.test(r?.photoPos || "") ? r.photoPos : "",
      color: /^#[0-9a-f]{6}$/i.test(r?.color || "") ? r.color.toLowerCase() : "",   // 페르소나 메인 색 (없으면 사이트 골드)
      portfolio: text(r?.portfolio, 200),                                             // 포트폴리오 PDF (올린 파일 경로)
      headline: text(r?.headline, 80),
      bio: String(r?.bio ?? "").slice(0, 3000),
      history: (Array.isArray(r?.history) ? r.history : [])
        .map((h) => ({ when: text(h?.when, 20), what: text(h?.what, 160) }))
        .filter((h) => h.when || h.what)
        .slice(0, 30),
    })).filter((r) => r.label);
    for (const r of profile.personas) {
      if (r.photo && !listMedia().some((m) => m.path === r.photo && m.kind === "image"))
        return { error: `사진을 찾을 수 없어요 (${r.label})` };
      if (r.portfolio && !listMedia().some((m) => m.path === r.portfolio && m.kind === "doc"))
        return { error: `포트폴리오 PDF 를 찾을 수 없어요 (${r.label})` };
    }
  }
  if (!profile.headline) return { error: "인사말(큰 제목)을 입력해 주세요" };
  if (profile.avatar && !listMedia().some((m) => m.path === profile.avatar && m.kind === "image"))
    return { error: "프로필 사진을 찾을 수 없어요" };
  for (const l of profile.links) {
    if (!l.label || !l.url) return { error: "링크는 이름과 주소를 둘 다 적어 주세요" };
    if (!/^(https?:\/\/|mailto:)/i.test(l.url)) return { error: `링크 주소는 https:// 또는 mailto: 로 시작해야 해요 (${l.label})` };
  }
  return { profile };
}

// =========================================================
// 3. 로그인 (비밀번호는 scrypt 로 암호화해서 저장 — 원래 비밀번호는 어디에도 안 남음)
// =========================================================
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString("hex");
const readAuth = () => (fs.existsSync(AUTH_FILE) ? JSON.parse(fs.readFileSync(AUTH_FILE, "utf8")) : null);

function setPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ ...(readAuth() || {}), salt, hash: hashPw(pw, salt) }));   // 2단계 인증 설정(totp)은 그대로 둬요
}

// ---------- 2단계 인증 (2026-12-21): 휴대폰 인증 앱(Google Authenticator 등)의 6자리 숫자 ----------
//   표준 방식(TOTP, RFC 6238): 열쇠 + 지금 시각으로 30초마다 새 숫자. 인터넷(admin.yongbi.cloud)으로 로그인할 때만 물어봐요
//   휴대폰을 잃어버리면: 이 컴퓨터의 http://localhost:3000/admin/ 은 비밀번호만으로 들어가지니, 설정에서 끄면 돼요
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const newTotpKey = () => Array.from(crypto.randomBytes(32), (b) => B32[b & 31]).join("");
function totpAt(key, step) {
  let bits = "";
  for (const c of key) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  const buf = Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", buf).update(msg).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
let totpUsed = 0;                                          // 마지막으로 쓴 숫자의 시각 → 같은 숫자를 두 번 못 쓰게
function checkTotp(key, code) {
  code = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return false;
  const now30 = Math.floor(Date.now() / 30_000);
  for (const step of [now30, now30 - 1, now30 + 1])        // 휴대폰 시계가 30초쯤 달라도 되게
    if (step > totpUsed && crypto.timingSafeEqual(Buffer.from(totpAt(key, step)), Buffer.from(code))) { totpUsed = step; return true; }
  return false;
}
let totpPending = "";                                      // 켜는 중인 열쇠 (숫자를 확인하면 그때 저장)
const saveTotp = (key) => { const a = readAuth(); if (key) a.totp = key; else delete a.totp; fs.writeFileSync(AUTH_FILE, JSON.stringify(a)); };

function checkPassword(pw) {
  const auth = readAuth();
  if (!auth) return false;
  const a = Buffer.from(hashPw(pw, auth.salt), "hex");
  const b = Buffer.from(auth.hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const sessions = new Map();                                // 로그인표(토큰) → 만료 시각
// 비밀번호를 여러 번 틀리면 잠깐 잠금 — "접속한 사람(IP)별로" 따로 셈
//   인터넷에서 누가 틀려도 그 사람만 잠기고, 내 컴퓨터(local)는 영향 없음
const failures = new Map();                                // 사람 → { count, until }
//   IPv6 는 한 사람이 주소를 수없이 바꿀 수 있어서 앞 네 칸(/64, 한 집 단위)까지만 봐요
const ipGroup = (ip) => (ip.includes(":") ? ip.split("::")[0].split(":").slice(0, 4).join(":") : ip);
const clientKey = (req) => (isRemote(req) ? "web:" + ipGroup(String(req.headers["cf-connecting-ip"] || "?")) : "local");
const LOCK = { local: { tries: 5, ms: 60_000 }, web: { tries: 5, ms: 15 * 60_000 } };   // 인터넷은 15분 잠금

function startSession(req, res) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + SESSION_HOURS * 3600 * 1000);
  // HttpOnly: 자바스크립트로 못 훔쳐감 / SameSite=Strict: 다른 사이트에서 보낸 요청엔 안 붙음
  // Secure: https 로만 보냄 (인터넷 접속일 때)
  const secure = isRemote(req) ? "; Secure" : "";
  res.setHeader("Set-Cookie", `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 3600}${secure}`);
}

function sessionToken(req) {
  const m = (req.headers.cookie || "").match(/(?:^|;\s*)sid=([a-f0-9]{64})/);
  if (!m) return null;
  const exp = sessions.get(m[1]);
  if (!exp || exp < Date.now()) { sessions.delete(m[1]); return null; }
  return m[1];
}

// =========================================================
// 4. 요청 처리 도우미
// =========================================================
function send(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

function readRaw(req, limitMB) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limitMB * 1024 * 1024) { reject(new Error(`파일이 너무 커요 (최대 ${limitMB}MB)`)); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  try { return JSON.parse((await readRaw(req, 2)).toString("utf8") || "{}"); }
  catch (e) { throw new Error(e.message.includes("MB") ? e.message : "잘못된 요청이에요"); }
}

// =========================================================
// 5. API
// =========================================================
async function api(req, res, url) {
  const { pathname } = url;
  const method = req.method;

  // 보안: 주소창 이름 확인 + 다른 웹사이트가 몰래 보내는 요청 차단
  if (!ALLOWED.includes(req.headers.host)) return send(res, 403, { error: "허용되지 않은 접속" });
  if (method !== "GET" && !originOk(req))
    return send(res, 403, { error: "허용되지 않은 출처" });

  // --- 로그인 없이 쓸 수 있는 것 ---
  if (method === "GET" && pathname === "/api/session")
    return send(res, 200, { needsSetup: !readAuth(), loggedIn: !!sessionToken(req) });

  if (method === "POST" && pathname === "/api/setup") {       // 처음 비밀번호 정하기
    if (readAuth()) return send(res, 403, { error: "이미 비밀번호가 있어요" });
    // 비밀번호 파일이 없는 순간에 모르는 사람이 먼저 정해 버리지 못하게, 처음 정하기는 이 컴퓨터에서만
    if (isRemote(req)) return send(res, 403, { error: "처음 비밀번호는 서버가 있는 컴퓨터(localhost)에서만 정할 수 있어요" });
    const { password } = await readJson(req);
    if (String(password || "").length < 8) return send(res, 400, { error: "비밀번호는 8자 이상으로 정해 주세요" });
    setPassword(String(password));
    startSession(req, res);
    return send(res, 200, { ok: true });
  }

  if (method === "POST" && pathname === "/api/login") {
    const key = clientKey(req);
    const rule = isRemote(req) ? LOCK.web : LOCK.local;
    const { password, code } = await readJson(req);          // 먼저 다 읽고 나서 잠금 확인 → 한꺼번에 수백 개를 보내 잠금을 피하지 못하게
    const f = failures.get(key) || { count: 0, until: 0 };
    if (Date.now() < f.until)
      return send(res, 429, { error: `너무 많이 틀렸어요. ${Math.ceil((f.until - Date.now()) / 60000)}분 뒤에 다시 해 주세요` });
    const pwOk = checkPassword(String(password || ""));
    const totp = isRemote(req) && readAuth()?.totp;
    if (pwOk && totp && !code) return send(res, 200, { needCode: true });
    if (!pwOk || (totp && !checkTotp(totp, code))) {
      f.count++;
      if (f.count >= rule.tries) { f.until = Date.now() + rule.ms; f.count = 0; }
      failures.set(key, f);
      if (isRemote(req)) {
        console.log(`  ⚠ 인터넷 로그인 실패 (${key})`);
        await new Promise((r) => setTimeout(r, 1000));      // 마구 찍어 보기(무차별 대입)를 느리게
      }
      return send(res, 400, { error: pwOk ? "인증 숫자가 맞지 않아요. 앱에 새로 나온 숫자를 넣어 주세요" : "비밀번호가 맞지 않아요" });
    }
    failures.delete(key);
    if (isRemote(req)) console.log(`  🌐 인터넷에서 로그인 (${key})`);
    startSession(req, res);
    return send(res, 200, { ok: true });
  }

  if (method === "POST" && pathname === "/api/logout") {
    sessions.delete(sessionToken(req));
    res.setHeader("Set-Cookie", "sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
    return send(res, 200, { ok: true });
  }

  // --- 여기부터는 로그인한 사람만 ---
  if (!sessionToken(req)) return send(res, 401, { error: "로그인이 필요해요" });

  // 글 목록 / 글 하나
  if (method === "GET" && pathname === "/api/posts") return send(res, 200, loadPosts());
  const idMatch = pathname.match(/^\/api\/posts\/([a-z0-9]+)$/);
  if (method === "GET" && idMatch) {
    const post = loadPosts().find((p) => p.id === idMatch[1]);
    return post ? send(res, 200, post) : send(res, 404, { error: "글을 찾을 수 없어요" });
  }

  // 새 글
  if (method === "POST" && pathname === "/api/posts") {
    const body = await readJson(req);
    const { post, error } = cleanPost(body);
    if (error) return send(res, 400, { error });
    Object.assign(post, { id: newId(), updatedAt: now() });
    // 새 글을 쓰는 동안 임시표(new-…)로 올린 파일들 → 이제 이 글 번호로
    const tmp = String(body.uploadKey || "");
    if (/^new-[\w-]{1,36}$/.test(tmp)) {
      const o = loadOwners();
      let moved = 0;
      for (const k of Object.keys(o)) if (o[k] === tmp) { o[k] = post.id; moved++; }
      if (moved) saveOwners(o);
    }
    const posts = loadPosts();
    setPin(post, null);
    posts.push(post);
    savePosts(posts);
    console.log(`  ✏️  새 글 (${post.status === "published" ? "발행" : "임시저장"}): ${post.title}`);
    return send(res, 201, post);
  }

  // 글 수정
  if (method === "PUT" && idMatch) {
    const posts = loadPosts();
    const i = posts.findIndex((p) => p.id === idMatch[1]);
    if (i < 0) return send(res, 404, { error: "글을 찾을 수 없어요" });
    const { post, error } = cleanPost(await readJson(req));
    if (error) return send(res, 400, { error });
    setPin(post, posts[i]);
    posts[i] = { ...post, id: posts[i].id, updatedAt: now() };
    savePosts(posts);
    console.log(`  📝 글 수정 (${post.status === "published" ? "발행" : "임시저장"}): ${post.title}`);
    return send(res, 200, posts[i]);
  }

  // [여러 글 한 번에] 글 목록에서 체크한 글들을 한꺼번에 처리 → 한 번만 저장해요
  //   { ids: [...], action: "publish" | "draft" | "category" | "pin" | "unpin" | "delete", value }
  //   publish  : 발행 (예약 글도 지금 바로 발행)   draft : 임시저장으로 내리기 (블로그에서 안 보여요)
  //   category : value 카테고리로 옮기기            pin / unpin : 고정 · 고정 해제 (새로 고정하면 보낸 순서대로 뒤에 붙어요)
  //   delete   : 삭제 (되돌릴 수 없어요)
  if (method === "POST" && pathname === "/api/posts/bulk") {
    const { ids, action, value } = await readJson(req);
    const pick = new Set(Array.isArray(ids) ? ids.map(String) : []);
    if (!pick.size) return send(res, 400, { error: "글을 하나 이상 골라 주세요" });
    if (action === "category" && !catIds().includes(value)) return send(res, 400, { error: "옮길 카테고리를 골라 주세요" });
    const posts = loadPosts();
    const hit = posts.filter((p) => pick.has(p.id));
    if (!hit.length) return send(res, 404, { error: "고른 글을 찾을 수 없어요" });
    let left = posts;
    if (action === "delete") left = posts.filter((p) => !pick.has(p.id));
    else if (action === "publish") for (const p of hit) { p.status = "published"; p.publishAt = ""; p.updatedAt = now(); }
    else if (action === "draft") for (const p of hit) { p.status = "draft"; p.publishAt = ""; p.updatedAt = now(); }
    else if (action === "category") for (const p of hit) { p.category = value; p.updatedAt = now(); }
    else if (action === "pin") {
      let t = Date.now();
      const order = [...pick];   // 화면에서 고른 순서대로 고정 번호를 줘요
      for (const p of [...hit].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))) if (!pinValue(p)) p.pinned = t++;
    }
    else if (action === "unpin") for (const p of hit) p.pinned = 0;
    else return send(res, 400, { error: "할 일을 알 수 없어요" });
    savePosts(left);
    console.log(`  📚 여러 글 ${action}${action === "category" ? "→" + value : ""}: ${hit.length}개`);
    return send(res, 200, { ok: true, count: hit.length });
  }

  // [글 고정] 글 목록의 고정 버튼: { pinned: true } 고정 / { pinned: false } 풀기
  const pinMatch = pathname.match(/^\/api\/posts\/([a-z0-9]+)\/pin$/);
  if (method === "PUT" && pinMatch) {
    const posts = loadPosts();
    const post = posts.find((p) => p.id === pinMatch[1]);
    if (!post) return send(res, 404, { error: "글을 찾을 수 없어요" });
    const { pinned } = await readJson(req);
    post.pinned = pinned ? (pinValue(post) || Date.now()) : 0;   // 이미 고정된 글은 순서 유지
    savePosts(posts);
    console.log(`  📌 ${pinned ? "고정" : "고정 해제"}: ${post.title}`);
    return send(res, 200, post);
  }

  // [고정 순서 바꾸기] { rank: 2 } → 이 글을 같은 카테고리 고정 글 중 2번째로
  //   그 카테고리 고정 글들이 가진 순서 숫자들을 그대로 두고, 새 순서대로 나눠 줘요
  //   → 다른 카테고리는 그대로, 나중에 새로 고정한 글은 여전히 맨 뒤에 붙어요
  const orderMatch = pathname.match(/^\/api\/posts\/([a-z0-9]+)\/pin-order$/);
  if (method === "PUT" && orderMatch) {
    const posts = loadPosts();
    const post = posts.find((p) => p.id === orderMatch[1]);
    if (!post) return send(res, 404, { error: "글을 찾을 수 없어요" });
    if (!pinValue(post)) return send(res, 400, { error: "고정한 글만 순서를 바꿀 수 있어요" });
    const group = posts.filter((p) => p.category === post.category && pinValue(p)).sort((a, b) => pinValue(a) - pinValue(b));
    const rank = Math.round(Number((await readJson(req)).rank));
    if (!(rank >= 1 && rank <= group.length)) return send(res, 400, { error: `1부터 ${group.length} 사이로 골라 주세요` });
    const values = group.map(pinValue);
    for (let i = 1; i < values.length; i++) if (values[i] <= values[i - 1]) values[i] = values[i - 1] + 1;   // 같은 숫자(예전 true=1)가 겹치지 않게
    const order = group.filter((p) => p !== post);
    order.splice(rank - 1, 0, post);
    order.forEach((p, i) => { p.pinned = values[i]; });
    savePosts(posts);
    console.log(`  📌 고정 순서 ${rank}번: ${post.title}`);
    return send(res, 200, { ok: true });
  }

  // 글 삭제
  if (method === "DELETE" && idMatch) {
    const posts = loadPosts();
    const left = posts.filter((p) => p.id !== idMatch[1]);
    if (left.length === posts.length) return send(res, 404, { error: "글을 찾을 수 없어요" });
    savePosts(left);
    console.log(`  🗑  글 삭제: ${idMatch[1]}`);
    return send(res, 200, { ok: true });
  }

  // 미디어 목록
  if (method === "GET" && pathname === "/api/media") return send(res, 200, listMedia());

  // 미디어 올리기: 파일 내용을 그대로(body) 받고, 이름은 ?name= 으로 받음
  if (method === "POST" && pathname === "/api/media") {
    const original = String(url.searchParams.get("name") || "");
    const ext = path.extname(original).toLowerCase();
    if (!MEDIA_KIND[ext]) return send(res, 400, { error: "이미지(jpg·png·webp·gif), 영상(mp4·webm), 음악(mp3·wav·ogg), 포트폴리오(pdf)만 올릴 수 있어요" });
    const data = await readRaw(req, 100);
    if (!data.length) return send(res, 400, { error: "빈 파일이에요" });
    // PDF 는 이름만 .pdf 인 다른 파일이 아닌지 앞부분(%PDF-)을 확인해요
    if (ext === ".pdf" && data.subarray(0, 5).toString("latin1") !== "%PDF-") return send(res, 400, { error: "PDF 파일이 아니에요" });
    const safe = path.basename(original, path.extname(original)).replace(/[^\w가-힣-]/g, "_").slice(0, 40) || "file";
    const name = `${Date.now()}-${safe}${ext}`;
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOAD_DIR, name), data);
    const owner = String(url.searchParams.get("owner") || "");
    if (OWNER_RE.test(owner)) { const o = loadOwners(); o[`assets/uploads/${name}`] = owner; saveOwners(o); }
    console.log(`  🖼  업로드: ${name}`);
    return send(res, 201, listMedia().find((m) => m.name === name));
  }

  // 미디어 삭제 (내가 올린 파일만)
  if (method === "DELETE" && pathname === "/api/media") {
    const target = String(url.searchParams.get("path") || "");
    const item = listMedia().find((m) => m.path === target);
    if (!item) return send(res, 404, { error: "파일을 찾을 수 없어요" });
    if (!item.deletable) return send(res, 403, { error: "기본 샘플 파일은 지울 수 없어요" });
    const users = usedBy(target);
    if (users.length) return send(res, 409, { error: `이 파일을 쓰는 글이 있어요: ${users.join(", ")}` });
    fs.unlinkSync(path.join(ROOT, target));
    const o = loadOwners();
    if (o[target]) { delete o[target]; saveOwners(o); }
    return send(res, 200, { ok: true });
  }

  // 안 쓰는 파일 정리 (2026-12-23): 어떤 글(임시저장 포함)·프로필에도 안 쓰인 "내가 올린 파일" 목록 / 고른 것 지우기
  //   지울 때 서버가 한 번 더 확인해요 (그 사이 글에 넣었으면 안 지워요)
  if (method === "GET" && pathname === "/api/media/unused") return send(res, 200, unusedMedia());
  if (method === "POST" && pathname === "/api/media/cleanup") {
    const body = await readJson(req);
    const want = new Set(Array.isArray(body.paths) ? body.paths.map(String) : []);
    const ok = unusedMedia().filter((m) => want.has(m.path));
    const o = loadOwners();
    for (const m of ok) { fs.unlinkSync(path.join(ROOT, m.path)); delete o[m.path]; }
    saveOwners(o);
    console.log(`  🗑  안 쓰는 파일 정리: ${ok.length}개`);
    return send(res, 200, { deleted: ok.length, skipped: want.size - ok.length });
  }

  // 사진 편집 저장 = 원본 덮어쓰기 (2026-12-23, 사용자 요청: 새 파일을 만들지 않고 원본 자리에 바로)
  //   ?path=assets/uploads/파일 · body = 편집한 사진. 같은 주소 그대로라 그 사진을 쓰는 글이 모두 바뀌어요
  //   내가 올린 사진(jpg·png·webp)만, 내용이 정말 같은 종류의 사진인지 앞부분으로 확인해요
  if (method === "PUT" && pathname === "/api/media") {
    const target = String(url.searchParams.get("path") || "");
    const item = listMedia().find((m) => m.path === target);
    if (!item) return send(res, 404, { error: "파일을 찾을 수 없어요" });
    if (!item.deletable) return send(res, 403, { error: "기본 샘플 파일은 바꿀 수 없어요" });
    const ext = path.extname(target).toLowerCase();
    const data = await readRaw(req, 100);
    const head = data.subarray(0, 12);
    const ok = { ".jpg": head[0] === 0xff && head[1] === 0xd8, ".jpeg": head[0] === 0xff && head[1] === 0xd8,
      ".png": head.subarray(1, 4).toString("latin1") === "PNG",
      ".webp": head.subarray(0, 4).toString("latin1") === "RIFF" && head.subarray(8, 12).toString("latin1") === "WEBP" }[ext];
    if (!ok) return send(res, 400, { error: "편집한 사진 형식이 원본과 달라요 (jpg·png·webp 만 덮어쓸 수 있어요)" });
    const file = path.join(ROOT, target);
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, data);                       // 다 쓴 뒤에 바꿔치기 → 쓰다가 끊겨도 원본이 반쪽이 되지 않게
    fs.renameSync(tmp, file);
    console.log(`  ✏  사진 편집(덮어쓰기): ${path.basename(file)}`);
    return send(res, 200, listMedia().find((m) => m.path === target));
  }

  // 링크 미리보기 카드: 그 페이지의 제목·설명·대표 사진 가져오기
  if (method === "GET" && pathname === "/api/link-preview") {
    try { return send(res, 200, await linkPreview(String(url.searchParams.get("url") || ""))); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }

  // 쿠팡 파트너스 상품 검색 (편집기 "쿠팡 상품" 버튼)
  if (method === "GET" && pathname === "/api/coupang/search") {
    try { return send(res, 200, await coupangSearch(String(url.searchParams.get("q") || ""))); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }

  // 통계 (2026-12-17): 방문 기록(Cloudflare Worker) + 구글 검색 성적(서치콘솔)
  if (method === "GET" && pathname === "/api/stats") {
    try { return send(res, 200, await siteStats(Number(url.searchParams.get("days")) || 30, url.searchParams.get("fresh") === "1")); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }

  // [7단계] 배포: 마지막 기록 보기 / 지금 배포하기
  if (method === "GET" && pathname === "/api/deploy")
    return send(res, 200, { last: deployer.lastDeploy(), url: deployer.SITE_URL, pending: deployer.pending() });
  if (method === "POST" && pathname === "/api/deploy") {
    const lines = [];
    try {
      const result = deployer.deploy((m) => { lines.push(m); console.log("  🚀 " + m); });
      return send(res, 200, { ...result, log: lines });
    } catch (e) {
      console.log("  ⚠ 배포 실패: " + e.message);
      return send(res, 500, { error: e.message, log: lines });
    }
  }

  // 프로필 보기 / 저장
  // [카테고리] 목록 보기 · 저장하기
  //   PUT body = { categories: [...], moves: { 지울카테고리: 옮길카테고리 } }
  //   목록에서 빠진(지운) 카테고리에 글이 있으면(임시저장 글 포함) moves 로 옮길 곳을 꼭 알려 줘야 해요. 주소 이름(id)은 바꾸지 않아요
  if (method === "GET" && pathname === "/api/categories") {
    const counts = {};
    for (const p of loadPosts()) counts[p.category] = (counts[p.category] || 0) + 1;
    return send(res, 200, { categories: loadCats(), counts });
  }
  if (method === "PUT" && pathname === "/api/categories") {
    const b = await readJson(req);
    const r = cleanCats(b.categories);
    if (r.error) return send(res, 400, { error: r.error });
    const keep = new Set(r.list.map((c) => c.id));
    const moves = b.moves && typeof b.moves === "object" ? b.moves : {};
    const posts = loadPosts();
    let moved = 0;
    for (const p of posts) {
      if (keep.has(p.category)) continue;
      const to = String(moves[p.category] || "");
      if (!keep.has(to)) return send(res, 400, { error: `"${p.category}" 카테고리의 글을 옮길 곳을 골라 주세요` });
      p.category = to; p.updatedAt = now(); moved++;
    }
    saveCats(r.list);
    if (moved) savePosts(posts);
    return send(res, 200, { categories: r.list, moved });
  }

  if (method === "GET" && pathname === "/api/profile") return send(res, 200, loadProfile());
  if (method === "PUT" && pathname === "/api/profile") {
    const { profile, error } = cleanProfile(await readJson(req));
    if (error) return send(res, 400, { error });
    // 관리자 화면이 약력(personas)을 보내지 않았으면 원래 있던 약력을 그대로 둬요 (저장하다 지워지지 않게)
    if (!profile.personas) { const old = loadProfile().personas; if (old) profile.personas = old; }
    saveProfile(profile);
    console.log("  👤 프로필 저장");
    return send(res, 200, profile);
  }

  // 비밀번호 바꾸기
  if (method === "PUT" && pathname === "/api/password") {
    const { current, next } = await readJson(req);
    if (!checkPassword(String(current || ""))) return send(res, 400, { error: "현재 비밀번호가 맞지 않아요" });
    if (String(next || "").length < 8) return send(res, 400, { error: "새 비밀번호는 8자 이상으로 정해 주세요" });
    setPassword(String(next));
    const mine = sessionToken(req);
    for (const t of sessions.keys()) if (t !== mine) sessions.delete(t);      // 다른 곳에 로그인된 것은 모두 내보내기
    return send(res, 200, { ok: true });
  }

  // 2단계 인증 켜기·끄기 (비밀번호를 한 번 더 확인)
  if (method === "GET" && pathname === "/api/2fa") return send(res, 200, { on: !!readAuth()?.totp });
  if (method === "POST" && pathname === "/api/2fa/start") {
    const { password } = await readJson(req);
    if (!checkPassword(String(password || ""))) return send(res, 400, { error: "비밀번호가 맞지 않아요" });
    if (readAuth().totp) return send(res, 400, { error: "이미 켜져 있어요" });
    totpPending = newTotpKey();
    return send(res, 200, { key: totpPending, link: `otpauth://totp/yongbi.cloud:admin?secret=${totpPending}&issuer=yongbi.cloud` });
  }
  if (method === "POST" && pathname === "/api/2fa/confirm") {
    const { code } = await readJson(req);
    if (!totpPending || !checkTotp(totpPending, code)) return send(res, 400, { error: "숫자가 맞지 않아요. 앱에 지금 나온 6자리를 넣어 주세요" });
    saveTotp(totpPending); totpPending = "";
    return send(res, 200, { ok: true });
  }
  if (method === "POST" && pathname === "/api/2fa/off") {
    const { password } = await readJson(req);
    if (isRemote(req)) return send(res, 403, { error: "끄기는 서버가 있는 컴퓨터(localhost:3000/admin)에서만 할 수 있어요" });
    if (!checkPassword(String(password || ""))) return send(res, 400, { error: "비밀번호가 맞지 않아요" });
    saveTotp("");
    return send(res, 200, { ok: true });
  }

  send(res, 404, { error: "없는 주소" });
}

// =========================================================
// 6. 정적 파일 (블로그 화면)
// =========================================================
// [보안 2026-12-21] "보여 줘도 되는 파일"만 내보내요. 여기 없는 이름은 전부 404.
//   예전엔 "막을 폴더"를 이름으로 비교했는데, 윈도우는 대소문자를 안 가리고(DATA = data) 짧은 이름(ENV~1 = .env)도 있어서
//   비밀 파일이 새어 나갈 수 있었어요. 새 화면 파일을 만들면 이 목록에 꼭 더해 주세요
const STATIC_FILES = new Set([
  ...["index.html", "styles.css", "content.css", "app.js", "slug.js", "md.js", "sanitize.js", "posts.js", "profile.js", "categories.js", "privacy.js"],
  ...["index.html", "admin.js", "admin.css", "editor.js", "editor.css", "photo-edit.js", "vendor/filerobot-image-editor.min.js"].map((f) => "admin/" + f),
]);
function serveFile(req, res, pathname) {
  const no = () => { res.writeHead(404); res.end("Not found"); };
  if (pathname.endsWith("/")) pathname += "index.html";
  let rel;
  try { rel = decodeURIComponent(pathname).slice(1); } catch { return no(); }
  if (!STATIC_FILES.has(rel)) {
    // 사진·영상·PDF: 정해진 폴더 바로 아래의 미디어 파일만 (하위 폴더, "..", "\\", ":", "~숫자" 같은 별명은 안 됨)
    const cut = rel.lastIndexOf("/"), dir = rel.slice(0, cut), name = rel.slice(cut + 1);
    if (!MEDIA_DIRS.includes(dir) || !MEDIA_KIND[path.extname(name).toLowerCase()] || /[\\:\0]|^\.|~\d/.test(name)) return no();
    // 올린 사진에는 아직 발행 안 한 글의 것도 있어서, 인터넷에서는 로그인한 사람만 (방문자용 사진은 yongbi.cloud 에서 봐요)
    if (dir === "assets/uploads" && isRemote(req) && !sessionToken(req)) return no();
  }
  const file = path.join(ROOT, rel);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
}

// =========================================================
// 5-1. 링크 미리보기 — 다른 사이트의 제목·설명·대표 사진(og 태그) 읽어 오기
//      안전: http(s) 주소만, 내 컴퓨터·공유기 안쪽(사설 주소)으로는 절대 접속하지 않아요
// =========================================================
const dns = require("dns").promises;
const net = require("net");

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") ||
    (v.startsWith("::ffff:") && isPrivateIp(v.slice(7)));
}

async function safeUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error("주소 모양이 이상해요"); }
  if (!/^https?:$/.test(u.protocol)) throw new Error("http:// 나 https:// 주소만 돼요");
  const addrs = await dns.lookup(u.hostname, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error("그 주소를 찾을 수 없어요");
  if (addrs.some((a) => isPrivateIp(a.address))) throw new Error("내부 주소는 가져올 수 없어요");
  return u;
}

// 우리가 누구인지 솔직하게 밝혀요 (사이트를 속이는 이름은 쓰지 않아요). 로봇을 막아 둔 사이트(예: 쿠팡)는 직접 입력으로
const PREVIEW_UA = "Mozilla/5.0 (compatible; yongbi.cloud-link-preview/1.0; +https://yongbi.cloud)";
// &amp; &#064; &#x2022; 같은 표시를 글자로
const decodeEntities = (t) => String(t || "")
  .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(Number(d)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

async function linkPreview(raw) {
  let u = await safeUrl(raw);
  // 네이버 블로그: PC 주소는 글이 안쪽 작은 창(iframe)에 있어서 정보가 없어요 → 같은 글의 모바일 주소(공개 페이지)를 읽어요
  if (/^(www\.)?blog\.naver\.com$/i.test(u.hostname)) u = await safeUrl("https://m.blog.naver.com" + u.pathname + u.search);
  let res;
  for (let hop = 0; hop < 4; hop++) {                       // 다른 주소로 넘어가면 그때마다 다시 검사
    res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": PREVIEW_UA, "Accept": "text/html", "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.5" } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      u = await safeUrl(new URL(res.headers.get("location"), u).href);
      continue;
    }
    break;
  }
  if (res.status === 401 || res.status === 403 || res.status === 429)
    throw new Error("이 사이트는 자동으로 정보를 가져가는 걸 막아 두었어요. 제목·사진을 직접 넣어 주세요");
  if (!res.ok) throw new Error(`페이지를 열 수 없어요 (${res.status})`);
  // 앞부분 1MB 만 읽기
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  while (size < 1_000_000) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    chunks.push(value);
  }
  reader.cancel().catch(() => {});
  const buf = Buffer.concat(chunks);
  // 글자 방식: 응답 머리 → 페이지 안 <meta charset> → 기본 UTF-8 (옛 한국 사이트는 EUC-KR 이 많아요)
  let charset = ((res.headers.get("content-type") || "").match(/charset=["']?([\w-]+)/i) || [])[1]
    || (buf.toString("latin1", 0, 4096).match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1] || "utf-8";
  charset = charset.toLowerCase().replace(/^(ks_c_5601-1987|ksc5601|cp949)$/, "euc-kr");
  let html;
  try { html = new TextDecoder(charset).decode(buf); } catch { html = new TextDecoder("utf-8").decode(buf); }
  const meta = (key) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)\\s*=\\s*["']${key}["'][^>]*>`, "i");
    const tag = html.match(re)?.[0];
    const val = tag && (tag.match(/content\s*=\s*"([^"]*)"/i) || tag.match(/content\s*=\s*'([^']*)'/i));
    return val ? decodeEntities(val[1]).trim() : "";
  };
  const title = meta("og:title") || meta("twitter:title") || decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || "").trim();
  const description = meta("og:description") || meta("description") || meta("twitter:description");
  let image = meta("og:image") || meta("twitter:image");
  if (image) { try { image = new URL(image, u).href; } catch { image = ""; } }
  if (image && !/^https?:/.test(image)) image = "";
  // 카드가 가리킬 주소는 사용자가 넣은 원래 주소 (네이버 모바일 주소로 바꿔 읽었어도)
  return { url: new URL(raw).href, title: title.slice(0, 200), description: description.slice(0, 300), image, site: meta("og:site_name").slice(0, 60) };
}

// =========================================================
// 5-1-2. 쿠팡 파트너스 공식 API — 상품 검색 (2026-12-02)
//   쿠팡 상품 페이지는 로봇 접속을 막아서(403) 링크만으로는 사진을 못 가져와요 → 쿠팡이 공식으로 주는 API 를 써요
//   열쇠: 블로그 폴더의 .env (COUPANG_ACCESS_KEY · COUPANG_SECRET_KEY). 서버 안에서만 쓰고 화면·블로그로 보내지 않아요
//   쿠팡 API 는 한 시간에 쓸 수 있는 횟수가 정해져 있어서, 같은 검색어는 1시간 동안 기억해 둔 결과를 다시 써요
// =========================================================
function readEnv() {
  const env = { COUPANG_ACCESS_KEY: process.env.COUPANG_ACCESS_KEY, COUPANG_SECRET_KEY: process.env.COUPANG_SECRET_KEY };   // 시험용: 실행 환경 값
  try {
    for (const line of fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch { /* .env 가 없으면 빈 값 */ }
  return env;
}
// =========================================================
// 통계 (2026-12-17) — 관리자 "통계" 화면
//   ① 방문 기록: Cloudflare Worker(worker/contact.js) 의 /stats 를 .env 의 STATS_KEY 로 읽어요 (블로그 app.js 가 페이지마다 /pv 로 셈)
//   ② 구글 검색 성적: 서치콘솔 API. 구글 클라우드 "서비스 계정" 열쇠 파일을 admin/data/gsc-key.json 에 두고,
//      서치콘솔 > 설정 > 사용자 및 권한 에 그 서비스 계정 이메일을 "제한됨" 으로 추가하면 읽혀요 (admin/data 는 인터넷·깃허브에 안 올라가요)
//   같은 기간은 10분 동안 기억해 둔 결과를 다시 써요 ("새로 불러오기" 를 누르면 바로 다시 읽음)
// =========================================================
const STATS_URL = "https://contact.yongbi.cloud/stats";
const GSC_KEY_FILE = path.join(DATA_DIR, "gsc-key.json");
const statsCache = new Map();                                // 기간 → { at, data }
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600_000).toISOString().slice(0, 10);

async function siteStats(days, fresh) {
  days = Math.min(365, Math.max(7, Math.round(days)));
  const hit = statsCache.get(days);
  if (!fresh && hit && Date.now() - hit.at < 600_000) return hit.data;
  const [visits, gsc] = await Promise.all([
    visitStats(days * 2).catch((e) => ({ error: e.message })),          // 앞 기간과 비교하려고 두 배로 받아요
    gscStats(days).catch((e) => ({ connected: false, error: e.message, email: gscKey()?.client_email || "" })),
  ]);
  const vm = require("vm");
  const POSTS = vm.runInNewContext(fs.readFileSync(PUBLIC_FILE, "utf8") + ";POSTS");
  const slugs = require(path.join(ROOT, "slug.js")).map(POSTS);
  const posts = POSTS.map((p) => ({ id: p.id, title: p.title, category: p.category, date: p.date, slug: slugs[p.id] }));
  const data = { days, today: kstDay(), at: now(), visits, gsc, posts };
  statsCache.set(days, { at: Date.now(), data });
  return data;
}

async function visitStats(days) {
  const { STATS_KEY } = readEnv();
  if (!STATS_KEY) throw new Error(".env 에 STATS_KEY 가 없어요 (node admin/deploy-contact.js 를 한 번 실행하면 만들어져요)");
  const r = await fetch(`${STATS_URL}?days=${days}`, { headers: { Authorization: "Bearer " + STATS_KEY }, signal: AbortSignal.timeout(15000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "방문 기록을 읽지 못했어요");
  const test = (x) => String(x.p).startsWith("test:");   // 점검할 때 넣은 기록은 빼요
  // geo(지역)·kw(검색어)는 2026-12-17 에 더함. 점검용 검색어 "test:" 도 빼요
  return { views: d.views.filter((x) => !test(x)), visits: d.visits.filter((x) => !test(x)),
    geo: (d.geo || []).filter((x) => !String(x.r).startsWith("test:")), kw: (d.kw || []).filter((x) => !String(x.q).startsWith("test:")) };
}

function gscKey() {
  try { const k = JSON.parse(fs.readFileSync(GSC_KEY_FILE, "utf8")); return k.client_email && k.private_key ? k : null; }
  catch { return null; }
}
let gscTok = { value: "", until: 0 };
async function gscToken(key) {
  if (gscTok.value && Date.now() < gscTok.until) return gscTok.value;
  const t = Math.floor(Date.now() / 1000);
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = b64u({ alg: "RS256", typ: "JWT" }) + "." + b64u({
    iss: key.client_email, scope: "https://www.googleapis.com/auth/webmasters.readonly",
    aud: "https://oauth2.googleapis.com/token", iat: t, exp: t + 3600,
  });
  const jwt = unsigned + "." + crypto.createSign("RSA-SHA256").update(unsigned).sign(key.private_key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    signal: AbortSignal.timeout(15000),
  });
  const d = await r.json().catch(() => ({}));
  if (!d.access_token) throw new Error("구글 로그인에 실패했어요. 열쇠 파일(gsc-key.json)을 다시 받아 주세요");
  gscTok = { value: d.access_token, until: Date.now() + (d.expires_in - 120) * 1000 };
  return gscTok.value;
}
async function gscApi(tok, p, body) {
  const r = await fetch("https://www.googleapis.com/webmasters/v3" + p, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + tok, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = d.error?.message || "";
    if (/has not been used|is disabled/i.test(msg)) throw new Error("구글 클라우드에서 \"Google Search Console API\" 를 사용 설정해 주세요");
    throw new Error(msg || "서치콘솔을 읽지 못했어요");
  }
  return d;
}
async function gscStats(days) {
  const key = gscKey();
  if (!key) return { connected: false };
  const tok = await gscToken(key);
  const sites = ((await gscApi(tok, "/sites")).siteEntry || []).filter((x) => /yongbi\.cloud/.test(x.siteUrl) && x.permissionLevel !== "siteUnverifiedUser");
  const site = (sites.find((x) => x.siteUrl === "sc-domain:yongbi.cloud") || sites[0])?.siteUrl;
  if (!site) return { connected: false, email: key.client_email, error: "서치콘솔에 이 서비스 계정이 아직 사용자로 추가되지 않았어요" };
  // 구글 검색 기록은 2~3일 늦게 들어와요. 기간 = 오늘까지 days 일 (앞 기간 비교용으로 두 배)
  const end = kstDay(), start = kstDay(Date.now() - (days * 2 - 1) * 86400_000), half = kstDay(Date.now() - (days - 1) * 86400_000);
  const q = (body) => gscApi(tok, `/sites/${encodeURIComponent(site)}/searchAnalytics/query`, { startDate: start, endDate: end, dataState: "all", ...body }).then((d) => d.rows || []);
  const [daily, pages, queries] = await Promise.all([
    q({ dimensions: ["date"], rowLimit: 1000 }),
    q({ startDate: half, dimensions: ["page"], rowLimit: 500 }),
    q({ startDate: half, dimensions: ["query"], rowLimit: 50 }),
  ]);
  const row = (r) => ({ clicks: r.clicks, impr: r.impressions, pos: Math.round(r.position * 10) / 10 });
  return {
    connected: true, site, email: key.client_email,
    daily: daily.map((r) => ({ d: r.keys[0], ...row(r) })),
    pages: pages.map((r) => ({ url: r.keys[0], ...row(r) })),
    queries: queries.map((r) => ({ q: r.keys[0], ...row(r) })),
  };
}

const coupangCache = new Map();                              // 검색어 → { at, data }
async function coupangSearch(q) {
  q = q.trim().slice(0, 50);
  if (!q) throw new Error("검색어를 넣어 주세요");
  const hit = coupangCache.get(q);
  if (hit && Date.now() - hit.at < 3600_000) return hit.data;
  const { COUPANG_ACCESS_KEY: ak, COUPANG_SECRET_KEY: sk } = readEnv();
  if (!ak || !sk) throw new Error(".env 에 쿠팡 파트너스 API 열쇠(COUPANG_ACCESS_KEY · COUPANG_SECRET_KEY)가 없어요");
  const apiPath = "/v2/providers/affiliate_open_api/apis/openapi/products/search";
  const query = `keyword=${encodeURIComponent(q)}&limit=10`;
  const signedDate = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "").slice(2);   // 예: 261202T053000Z
  const signature = crypto.createHmac("sha256", sk).update(signedDate + "GET" + apiPath + query).digest("hex");
  const r = await fetch(`https://api-gateway.coupang.com${apiPath}?${query}`, {
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: `CEA algorithm=HmacSHA256, access-key=${ak}, signed-date=${signedDate}, signature=${signature}` },
  });
  const j = await r.json().catch(() => null);
  if (r.status === 429) throw new Error("쿠팡 검색을 너무 많이 했어요. 조금 뒤에 다시 해 주세요 (쿠팡이 한 시간 횟수를 정해 둬요)");
  if (!r.ok || !j || String(j.rCode) !== "0") throw new Error(`쿠팡 검색에 실패했어요 (${r.status}${j?.rMessage ? " · " + j.rMessage : ""})`);
  const items = (j.data?.productData || [])
    .filter((p) => /^https:\/\/link\.coupang\.com\//.test(p.productUrl || "") && /^https:\/\//.test(p.productImage || ""))
    .map((p) => ({ name: String(p.productName || "").slice(0, 200), price: Number(p.productPrice) || 0,
      image: p.productImage, url: p.productUrl, rocket: !!p.isRocket, free: !!p.isFreeShipping }));
  // 쿠팡이 주는 사진 주소(ads-partners.coupang.com/…)는 광고 연결 주소라 광고 차단기에 자주 막혀요 (2026-12-02 실제로 사진이 안 보였음)
  //   → 그 주소가 넘겨주는 진짜 사진 주소(…coupangcdn.com/…)로 바꿔 둬요. 못 알아내면 원래 주소 그대로
  await Promise.all(items.map(async (it) => {
    if (!/^https:\/\/ads-partners\.coupang\.com\//.test(it.image)) return;
    try {
      const r = await fetch(it.image, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(5000), headers: { "User-Agent": PREVIEW_UA } });
      const loc = r.headers.get("location") || "";
      if (r.status >= 300 && r.status < 400 && /^https:\/\/[\w.-]*coupangcdn\.com\/[^\s"'<>]+$/.test(loc)) it.image = loc;
    } catch { /* 그대로 둬요 */ }
  }));
  const data = { items };
  coupangCache.set(q, { at: Date.now(), data });
  return data;
}

// =========================================================
// 5-2. 예약 발행 — 1분마다 확인해서 시각이 된 글을 발행하고, 인터넷 블로그에도 배포
// =========================================================
function publishDue() {
  const posts = loadPosts();
  const due = posts.filter((p) => p.status === "scheduled" && p.publishAt && new Date(p.publishAt) <= new Date());
  if (!due.length) return;
  for (const p of due) { p.status = "published"; p.publishAt = ""; p.updatedAt = now(); }
  savePosts(posts);
  console.log(`  ⏰ 예약 발행: ${due.map((p) => p.title).join(", ")}`);
  try { deployer.deploy((m) => console.log("  🚀 " + m)); }
  catch (e) { console.log("  ⚠ 예약 발행 후 배포 실패: " + e.message + " — 관리자 페이지에서 배포하기를 눌러 주세요"); }
}

// =========================================================
// 6-1. [인터넷 관리자] Cloudflare 터널 같이 켜기
//      admin/data/tunnel.yml 이 있으면 cloudflared 를 실행해서
//      https://admin.yongbi.cloud → 이 서버(127.0.0.1:3000) 로 연결해요
// =========================================================
const TUNNEL_CONFIG = path.join(DATA_DIR, "tunnel.yml");
let tunnel = null;

function startTunnel() {
  if (!fs.existsSync(TUNNEL_CONFIG)) return;
  const exe = ["C:\\Program Files (x86)\\cloudflared\\cloudflared.exe", "C:\\Program Files\\cloudflared\\cloudflared.exe"]
    .find((p) => fs.existsSync(p)) || "cloudflared";
  const { spawn } = require("child_process");
  tunnel = spawn(exe, ["tunnel", "--no-autoupdate", "--config", TUNNEL_CONFIG, "run"], { stdio: "ignore", windowsHide: true });
  tunnel.on("error", () => console.log("  ⚠ 터널을 켜지 못했어요 (cloudflared 가 설치돼 있는지 확인)"));
  tunnel.on("exit", (code) => { if (code) console.log(`  ⚠ 터널이 꺼졌어요 (코드 ${code}) — 인터넷 관리자 주소가 잠시 안 열릴 수 있어요`); });
  console.log(`  인터넷 관리자: https://${ADMIN_HOST}  (이 창이 켜져 있는 동안만)`);
}

// 서버가 꺼질 때 터널도 같이 끄기 (Ctrl+C, 창 닫기)
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
  process.on(sig, () => { if (tunnel) tunnel.kill(); process.exit(0); });
}
process.on("exit", () => { if (tunnel) tunnel.kill(); });

// =========================================================
// 7. 서버 켜기
// =========================================================
http.createServer(async (req, res) => {
  // [보안 2026-12-21] 모르는 주소 이름으로 온 접속은 파일도 안 줘요 + 모든 응답에 보안 머리말
  if (!ALLOWED.includes(req.headers.host)) { res.writeHead(403); return res.end(); }
  res.setHeader("X-Content-Type-Options", "nosniff");                             // 파일 종류를 브라우저가 멋대로 짐작하지 않게
  res.setHeader("X-Frame-Options", "SAMEORIGIN");                                 // 다른 사이트가 관리자 화면을 몰래 겹쳐 띄우지 못하게 (글 미리보기 창은 같은 주소라 됨)
  res.setHeader("Content-Security-Policy", "frame-ancestors 'self'; object-src 'none'; base-uri 'self'");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (isRemote(req)) res.setHeader("Strict-Transport-Security", "max-age=31536000");   // 이 주소는 늘 https 로만
  let url;
  try { url = new URL(req.url, `http://${HOST}`); } catch { res.writeHead(400); return res.end(); }
  // 인터넷에서 http:// (자물쇠 없이) 로 들어오면 https:// 로 보내기
  const proto = req.headers["x-forwarded-proto"] || (/"scheme":"(\w+)"/.exec(req.headers["cf-visitor"] || "") || [])[1];
  if (isRemote(req) && proto === "http") {
    res.writeHead(301, { Location: `https://${ADMIN_HOST}${req.url}` });
    return res.end();
  }
  // [검색엔진] admin.yongbi.cloud 는 검색에 나오면 안 돼요
  //   - 모든 응답에 "검색하지 마세요" 표시 (X-Robots-Tag)
  //   - robots.txt = 전부 금지
  //   - 블로그 주소(/main…)로 들어오면 진짜 블로그(yongbi.cloud)로 보내요 → 같은 글이 두 주소에 있는 "중복"이 안 생겨요
  if (isRemote(req)) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (url.pathname === "/robots.txt") { res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("User-agent: *\nDisallow: /\n"); }
    if (url.pathname === "/main" || url.pathname.startsWith("/main/")) { res.writeHead(301, { Location: `https://yongbi.cloud${req.url}` }); return res.end(); }
  }
  try {
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    if (url.pathname === "/admin") { res.writeHead(301, { Location: "/admin/" }); return res.end(); }
    // admin.yongbi.cloud 로 들어오면 바로 관리자 페이지로
    if (isRemote(req) && url.pathname === "/") { res.writeHead(302, { Location: "/admin/" }); return res.end(); }
    // 블로그 메인 주소 /main → index.html (인터넷에서는 GitHub Pages 가 main.html 을 /main 으로 보여 줘요)
    // 블로그 주소 /main, /main/music, /main/post/글-제목 … 는 모두 같은 화면(index.html). 어떤 화면인지는 app.js 가 주소를 보고 정해요
    if (url.pathname === "/main" || url.pathname.startsWith("/main/")) return serveFile(req, res, "/index.html");
    serveFile(req, res, url.pathname);
  } catch (e) {
    if (!res.headersSent) send(res, 400, { error: e.message });
  }
}).listen(PORT, HOST, () => {
  loadPosts();                                               // 처음이면 기존 글 가져오기
  const site = `http://localhost:${PORT}/`;
  console.log("\n  by_yongbi 관리자 서버가 켜졌어요");
  console.log(`  블로그:        ${site}`);
  console.log(`  관리자 페이지: ${site}admin/`);
  startTunnel();
  publishDue();                                              // 꺼져 있는 동안 지난 예약이 있으면 바로
  setInterval(publishDue, 60_000);                           // 그다음부터 1분마다 확인
  console.log("  끄려면 이 창에서 Ctrl + C\n");
  if (process.argv.includes("--open")) exec(`start "" "${site}admin/"`);
}).on("error", (e) => {
  if (e.code === "EADDRINUSE") console.log("\n  ⚠ 서버가 이미 켜져 있어요. 다른 CMD 창을 확인하거나, 브라우저에서 http://localhost:3000/admin/ 을 여세요.\n");
  else throw e;
});
