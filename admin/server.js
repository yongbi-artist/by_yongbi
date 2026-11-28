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
const CATEGORIES = ["music", "blog", "review", "video"];
const SESSION_HOURS = 8;                                    // 로그인 유지 시간

// 확장자 → 미디어 종류
const MEDIA_KIND = {
  ".jpg": "image", ".jpeg": "image", ".png": "image", ".webp": "image", ".gif": "image",
  ".mp4": "video", ".webm": "video",
  ".mp3": "audio", ".wav": "audio", ".ogg": "audio",
};
const MEDIA_DIRS = ["assets/images", "assets/video", "assets/audio", "assets/uploads"];
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".md": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg",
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

// 발행된 글만 골라 블로그용 posts.js 로 내보내기
function exportPublic(posts) {
  const published = posts
    .filter((p) => p.status === "published")
    .map(({ status, updatedAt, ...p }) => p);               // 블로그에 필요 없는 정보는 빼기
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

// 글 입력값 검사 → 문제가 있으면 오류 문장을 돌려줌
function cleanPost(b) {
  const post = {
    title: String(b.title || "").trim().slice(0, 120),
    category: String(b.category || ""),
    date: String(b.date || ""),
    image: String(b.image || ""),
    media: String(b.media || "").trim().slice(0, 300),     // [3단계] 대표 영상·음악 (파일 또는 유튜브 주소)
    excerpt: String(b.excerpt || "").trim().slice(0, 300),
    content: String(b.content || ""),
    status: b.status === "published" ? "published" : "draft",
  };
  if (!post.title) return { error: "제목을 입력해 주세요" };
  if (!CATEGORIES.includes(post.category)) return { error: "카테고리를 골라 주세요" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date)) return { error: "날짜 형식이 달라요" };
  if (post.image && !listMedia().some((m) => m.path === post.image && m.kind === "image"))
    return { error: "대표 이미지를 찾을 수 없어요" };
  if (post.media && !isYouTube(post.media) &&
      !listMedia().some((m) => m.path === post.media && (m.kind === "video" || m.kind === "audio")))
    return { error: "대표 영상·음악은 미디어 라이브러리의 영상·음악 파일이나 유튜브 주소만 넣을 수 있어요" };
  if (post.status === "published" && !post.image) return { error: "발행하려면 대표 이미지를 골라 주세요" };
  return { post };
}

// =========================================================
// 2. 미디어 라이브러리
// =========================================================
function listMedia() {
  const out = [];
  for (const dir of MEDIA_DIRS) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    for (const name of fs.readdirSync(abs)) {
      const kind = MEDIA_KIND[path.extname(name).toLowerCase()];
      if (!kind) continue;
      const st = fs.statSync(path.join(abs, name));
      out.push({ path: `${dir}/${name}`, name, kind, size: st.size, updatedAt: st.mtime, deletable: dir === "assets/uploads" });
    }
  }
  return out.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

// 이 파일을 쓰고 있는 글 제목들 (+ 프로필 사진이면 "프로필")
function usedBy(mediaPath) {
  const users = loadPosts()
    .filter((p) => p.image === mediaPath || p.media === mediaPath || p.content.includes(mediaPath))
    .map((p) => p.title);
  if (loadProfile().avatar === mediaPath) users.push("프로필 사진");
  return users;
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
    bio: String(b.bio ?? "").slice(0, 5000),
    interests: (Array.isArray(b.interests) ? b.interests : []).map((t) => text(t, 20)).filter(Boolean).slice(0, 12),
    links: (Array.isArray(b.links) ? b.links : [])
      .map((l) => ({ label: text(l?.label, 30), url: text(l?.url, 300) }))
      .filter((l) => l.label || l.url)
      .slice(0, 8),
  };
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
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ salt, hash: hashPw(pw, salt) }));
}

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
const clientKey = (req) => (isRemote(req) ? "web:" + (req.headers["cf-connecting-ip"] || "?") : "local");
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
    const { password } = await readJson(req);
    if (String(password || "").length < 8) return send(res, 400, { error: "비밀번호는 8자 이상으로 정해 주세요" });
    setPassword(String(password));
    startSession(req, res);
    return send(res, 200, { ok: true });
  }

  if (method === "POST" && pathname === "/api/login") {
    const key = clientKey(req);
    const rule = isRemote(req) ? LOCK.web : LOCK.local;
    const f = failures.get(key) || { count: 0, until: 0 };
    if (Date.now() < f.until)
      return send(res, 429, { error: `너무 많이 틀렸어요. ${Math.ceil((f.until - Date.now()) / 60000)}분 뒤에 다시 해 주세요` });
    const { password } = await readJson(req);
    if (!checkPassword(String(password || ""))) {
      f.count++;
      if (f.count >= rule.tries) { f.until = Date.now() + rule.ms; f.count = 0; }
      failures.set(key, f);
      if (isRemote(req)) {
        console.log(`  ⚠ 인터넷 로그인 실패 (${key})`);
        await new Promise((r) => setTimeout(r, 1000));      // 마구 찍어 보기(무차별 대입)를 느리게
      }
      return send(res, 400, { error: "비밀번호가 맞지 않아요" });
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
    const { post, error } = cleanPost(await readJson(req));
    if (error) return send(res, 400, { error });
    Object.assign(post, { id: newId(), updatedAt: now() });
    const posts = loadPosts();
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
    posts[i] = { ...post, id: posts[i].id, updatedAt: now() };
    savePosts(posts);
    console.log(`  📝 글 수정 (${post.status === "published" ? "발행" : "임시저장"}): ${post.title}`);
    return send(res, 200, posts[i]);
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
    if (!MEDIA_KIND[ext]) return send(res, 400, { error: "이미지(jpg·png·webp·gif), 영상(mp4·webm), 음악(mp3·wav·ogg)만 올릴 수 있어요" });
    const data = await readRaw(req, 100);
    if (!data.length) return send(res, 400, { error: "빈 파일이에요" });
    const safe = path.basename(original, path.extname(original)).replace(/[^\w가-힣-]/g, "_").slice(0, 40) || "file";
    const name = `${Date.now()}-${safe}${ext}`;
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOAD_DIR, name), data);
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
    return send(res, 200, { ok: true });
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
  if (method === "GET" && pathname === "/api/profile") return send(res, 200, loadProfile());
  if (method === "PUT" && pathname === "/api/profile") {
    const { profile, error } = cleanProfile(await readJson(req));
    if (error) return send(res, 400, { error });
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
    return send(res, 200, { ok: true });
  }

  send(res, 404, { error: "없는 주소" });
}

// =========================================================
// 6. 정적 파일 (블로그 화면)
// =========================================================
function serveFile(res, pathname) {
  if (pathname.endsWith("/")) pathname += "index.html";
  const file = path.resolve(ROOT, "." + decodeURIComponent(pathname));
  // 블로그 폴더 밖, CMS 데이터 폴더(비밀번호·임시저장 글), 점(.)으로 시작하는 숨김 파일(.env 등)은 보여주지 않음
  const hidden = path.relative(ROOT, file).split(path.sep).some((part) => part.startsWith("."));
  if (!file.startsWith(ROOT + path.sep) || file.startsWith(DATA_DIR) || hidden) { res.writeHead(404); return res.end("Not found"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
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
  const url = new URL(req.url, `http://${HOST}`);
  // 인터넷에서 http:// (자물쇠 없이) 로 들어오면 https:// 로 보내기
  const proto = req.headers["x-forwarded-proto"] || (/"scheme":"(\w+)"/.exec(req.headers["cf-visitor"] || "") || [])[1];
  if (isRemote(req) && proto === "http") {
    res.writeHead(301, { Location: `https://${ADMIN_HOST}${req.url}` });
    return res.end();
  }
  try {
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    if (url.pathname === "/admin") { res.writeHead(301, { Location: "/admin/" }); return res.end(); }
    // admin.yongbi.cloud 로 들어오면 바로 관리자 페이지로
    if (isRemote(req) && url.pathname === "/") { res.writeHead(302, { Location: "/admin/" }); return res.end(); }
    serveFile(res, url.pathname);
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
  console.log("  끄려면 이 창에서 Ctrl + C\n");
  if (process.argv.includes("--open")) exec(`start "" "${site}admin/"`);
}).on("error", (e) => {
  if (e.code === "EADDRINUSE") console.log("\n  ⚠ 서버가 이미 켜져 있어요. 다른 CMD 창을 확인하거나, 브라우저에서 http://localhost:3000/admin/ 을 여세요.\n");
  else throw e;
});
