/* =========================================================
   deploy.js — 블로그를 인터넷(GitHub Pages)에 올리기
   - 블로그 "화면"에 필요한 파일만 골라서 by_yongbi 저장소의 site 브랜치에 올려요
   - 관리자 페이지, 비밀번호, 임시저장 글은 절대 올라가지 않아요
   주소: https://yongbi.cloud  (예전 주소 https://yongbi-artist.github.io 도 자동으로 이리로 와요)

   쓰는 곳 2군데
   ① 관리자 페이지 > 🚀 배포하기 버튼 (server.js 가 이 파일을 불러서 씀)
   ② deploy.cmd 더블클릭 (= node admin/deploy.js)
   ========================================================= */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const IndexNow = require("./indexnow.js");   // 배포 뒤 바뀐 글을 검색엔진에 바로 알리기

// 이번 배포에서 만든 페이지들의 지문 { 주소: 지문 } 과 배포 번호 (IndexNow 가 "바뀐 글"을 고르고, 반영됐는지 확인할 때 써요)
let prints = {};
let lastVer = "";

const ROOT = path.resolve(__dirname, "..");                        // 블로그 폴더
const DATA_DIR = path.join(__dirname, "data");
const OUT = path.join(DATA_DIR, "site");                           // 배포용 복사본 (따로 Git 저장소)
const LOG_FILE = path.join(DATA_DIR, "deploy.json");               // 마지막 배포 기록
// 저장소 하나로 운영: 코드는 by_yongbi 의 main 브랜치, 인터넷 블로그는 같은 저장소의 site 브랜치
const REPO = "https://github.com/yongbi-artist/by_yongbi.git";
const BRANCH = "site";
const DOMAIN = "yongbi.cloud";                                    // Cloudflare 에서 산 내 도메인
const SITE_URL = `https://${DOMAIN}/`;

// 블로그 화면에 필요한 파일 (이것만 공개돼요)
const PAGE_FILES = ["index.html", "styles.css", "content.css", "app.js", "slug.js", "md.js", "sanitize.js", "posts.js", "profile.js", "categories.js", "privacy.js"];
// 샘플 미디어 폴더는 통째로
const SAMPLE_DIRS = ["assets/images", "assets/video", "assets/audio"];
// assets/uploads 는 "발행된 글·프로필에서 실제로 쓰는 파일"만 → 임시저장 글의 사진은 안 올라가요

function git(args, opts = {}) {
  return execFileSync("git", args, { cwd: OUT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
}

// 배포 폴더 준비: 처음이면 Git 저장소로 만들기
function prepare() {
  fs.mkdirSync(OUT, { recursive: true });
  if (!fs.existsSync(path.join(OUT, ".git"))) {
    git(["init", "-q", "-b", "main"]);
    git(["config", "user.name", "yongbi"]);
    git(["config", "user.email", "yongbi@localhost"]);
    git(["remote", "add", "origin", REPO]);
  }
  git(["remote", "set-url", "origin", REPO]);   // 예전 주소로 연결돼 있었어도 by_yongbi 로 맞춰 둬요
  // .git 을 뺀 나머지는 지우고 새로 채움 (지운 글의 파일이 남지 않게)
  for (const name of fs.readdirSync(OUT)) {
    if (name !== ".git") fs.rmSync(path.join(OUT, name), { recursive: true, force: true });
  }
}

function copy(rel) {
  const from = path.join(ROOT, rel);
  if (!fs.existsSync(from)) return 0;
  fs.cpSync(from, path.join(OUT, rel), { recursive: true });
  return fs.statSync(from).isDirectory() ? fs.readdirSync(from).length : 1;
}

// posts.js · profile.js 안에 적힌 assets/uploads/파일 들을 찾기
function usedUploads() {
  const text = ["posts.js", "profile.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  const found = new Set();
  // 글 HTML 안에서는 따옴표가 \" 로 적혀 있어서, 역슬래시(\) 앞에서도 멈춰요
  for (const m of text.matchAll(/assets\/uploads\/[^"'\\\s)\]<>]+/g)) found.add(m[0]);
  return [...found].filter((p) => fs.existsSync(path.join(ROOT, p)));
}

// [주소] GitHub Pages 는 실제로 있는 파일만 보여 줘요. 그래서 주소마다 같은 화면(index.html)을 한 장씩 복사해 둬요
//   main.html            → yongbi.cloud/main           (".html" 은 주소에서 안 보여요)
//   main/music.html      → yongbi.cloud/main/music
//   main/post/제목.html  → yongbi.cloud/main/post/제목  (글 제목 주소 규칙은 slug.js)
//   main/tag/태그.html   → yongbi.cloud/main/tag/태그
//   404.html             → 그 밖의 주소 (제목을 바꾼 글의 예전 주소 등)도 일단 화면을 띄우고 app.js 가 알아서 처리
// 페이지마다 <title> 과 설명을 그 글 내용으로 바꿔 두면 검색엔진·카톡 링크 미리보기에 제목이 제대로 나와요
function writeRoutes() {
  const Slug = require(path.join(ROOT, "slug.js"));
  // [디자인 파일 새로 받기] 브라우저는 styles.css 같은 파일을 기억해 두고 다시 써요(GitHub Pages 는 10분).
  //   그러면 배포해도 한동안 예전 디자인이 보여요 → 배포할 때마다 주소 끝에 ?v=배포번호 를 붙여서
  //   "새 파일"로 알아보게 해요. (같은 배포 안에서는 번호가 같아서, 페이지를 옮겨 다닐 땐 기억해 둔 걸 그대로 써요)
  const ver = Date.now().toString(36);
  lastVer = ver;
  prints = {};
  const vm = require("vm");
  const SEO = require("./seo.js");
  const CATS = SEO.catList();                                  // 관리자 "카테고리" 화면에서 정한 목록·순서
  const escH = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // (2026-12-23 속도) 화면 코드 파일들: 맨 아래에서 "볼 때마다 새로 받기(?v=지금 시각)" 하던 것을
  //   머리말의 <script defer> 로 → 브라우저가 페이지를 읽자마자 미리 받기 시작하고, 같은 배포 안에서는 기억해 둔 걸 써요
  const loader = /[ \t]*<script>\s*const v = Date\.now\(\);[\s\S]*?<\/script>\r?\n/;
  const src = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const files = (src.match(loader) || [""])[0].match(/"[\w.-]+\.js"/g);
  if (!files || files.length < 5) throw new Error("index.html 의 화면 코드 목록을 못 찾았어요 (deploy.js writeRoutes 확인)");
  const html = src.replace(loader, "")
    .replace("  </head>", () => files.map((f) => `    <script defer src="${f.slice(1, -1)}?v=${ver}"></script>\n`).join("") + "  </head>")
    .replace(/href="(styles|content)\.css"/g, `href="$1.css?v=${ver}"`)
    // 머리말 메뉴의 카테고리 링크를 지금 목록·순서로 (자바스크립트를 안 읽는 검색 로봇도 같은 메뉴를 봐요)
    .replace(/(?:[ \t]*<a href="main\/[^"]*" data-cat>[^<]*<\/a>\r?\n)+/, (m) => {
      const pad = (m.match(/^[ \t]*/) || [""])[0];
      return CATS.map((c) => `${pad}<a href="main/${escH(c.id)}" data-cat>${escH(c.name.toLowerCase())}</a>
`).join("");
    });
  const POSTS = vm.runInNewContext(fs.readFileSync(path.join(ROOT, "posts.js"), "utf8") + ";POSTS");
  const PROFILE = vm.runInNewContext(fs.readFileSync(path.join(ROOT, "profile.js"), "utf8") + ";PROFILE");
  const escHtml = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const slugs = Slug.map(POSTS);
  const B = SEO.bodies(POSTS, PROFILE, slugs);
  // 링크 미리보기 기본 사진: 프로필 사진 → 첫 약력 카드 사진
  const siteImage = PROFILE.avatar ? SEO.assetUrl(PROFILE.avatar)
    : (PROFILE.personas || []).find((r) => r.photo) ? SEO.assetUrl(PROFILE.personas.find((r) => r.photo).photo) : "";
  const SITE_DESC = "용비가 쓰는 글, 곡, 리뷰, 영상의 기록.";
  // 메인 대표 사진(가장 최신 글) 미리 받기 — app.js 의 thumbOf 와 같은 주소여야 두 번 받지 않아요
  const latest = [...POSTS].sort((a, b) => b.date.localeCompare(a.date))[0];
  const ytId = latest && !latest.image && SEO.youtubeId(latest.media);
  const heroSrc = !latest ? "" : latest.image ? latest.image : ytId ? `https://i.ytimg.com/vi_webp/${ytId}/maxresdefault.webp` : "";
  const heroTag = heroSrc ? `    <link rel="preload" as="image" href="${escHtml(heroSrc)}" fetchpriority="high">\n` : "";

  // 한 주소의 HTML: 탭 제목 · 설명 · 머리말 표시(대표 주소·미리보기) · 검색엔진용 본문
  //   o = { title, desc, url(사이트 안 주소), body, image, type, post, noindex }
  const page = (o = {}) => {
    const desc = o.desc || SITE_DESC;
    const full = o.title ? o.title + " · yongbi.cloud" : "yongbi.cloud";
    if (o.body && !o.noindex) prints[SEO.abs(o.url || "main")] = IndexNow.fingerprint(full, desc, o.body);   // 검색에 넣는 페이지만
    return html
      .replace("<title>yongbi.cloud</title>", () => `<title>${escHtml(full)}</title>`)   // () => : 글에 $ 가 있어도 그대로
      .replace(/(<meta name="description" content=")[^"]*/, (m, a) => a + escHtml(desc))
      .replace("  </head>", () => SEO.headTags({ url: SEO.abs(o.url || "main"), title: o.title || "yongbi.cloud", desc,
        image: o.image || siteImage, type: o.type, post: o.post, noindex: o.noindex, home: o.home }) + "\n" + (o.home ? heroTag : "") + "  </head>")
      .replace('<main id="view"></main>', () => `<main id="view">${o.body ? `<div class="prerender">\n${o.body}\n</div>` : ""}</main>`);
  };
  const safeName = (n) => n && !/[\\/:*?"<>|]/.test(n) && !/^\.+$/.test(n);   // 윈도우·주소에서 문제없는 이름만
  let n = 0;
  const write = (rel, content) => {
    const file = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    n++;
  };

  // yongbi.cloud/ 와 /main 은 같은 화면 → 대표 주소는 /main 하나로
  write("index.html", page({ url: "main", body: B.main, home: true }));
  write("main.html", page({ url: "main", body: B.main, home: true }));
  write("main/index.html", page({ url: "main", body: B.main, home: true }));
  write("404.html", page({ noindex: true }));           // 없는 주소는 검색에 넣지 않아요
  write("main/profile.html", page({ title: "profile", url: "main/profile", body: B.yongbi,
    desc: (PROFILE.personas || []).map((r) => r.label).filter(Boolean).join(" · ") || PROFILE.headline }));
  // 예전 소개 주소(/main/yongbi, 2026-12-23 에 profile 로 바뀜) → 새 주소로 바로 넘겨줘요. 검색엔진도 새 주소로 옮겨 적어요
  write("main/yongbi.html", `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>profile · yongbi.cloud</title>
<link rel="canonical" href="${SEO.abs("main/profile")}"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=/main/profile">
<script>location.replace("/main/profile" + location.search + location.hash)</script>
</head><body><a href="/main/profile">profile 페이지로 이동</a></body></html>
`);
  // 개인정보처리방침 (2026-12-07): 내용은 privacy.js 하나로 블로그 화면과 같게
  const PRIVACY = vm.runInNewContext(fs.readFileSync(path.join(ROOT, "privacy.js"), "utf8") + ";PRIVACY");
  write("main/privacy.html", page({ title: PRIVACY.title, desc: PRIVACY.desc, url: "main/privacy", body: `<h1>${escHtml(PRIVACY.title)}</h1>\n${PRIVACY.html}` }));
  // 문의하기 (2026-12-17): 양식은 app.js 가 그려요. 검색엔진용 본문은 안내 한 줄 + 메일 주소
  write("main/contact.html", page({ title: "contact", url: "main/contact", desc: "yongbi 에게 공연·작업 제안이나 궁금한 점을 보내는 곳",
    body: `<h1>Contact</h1>\n<p>공연·작업 제안이나 궁금한 점은 이 페이지의 양식이나 <a href="mailto:contact@yongbi.cloud">contact@yongbi.cloud</a> 로 보내 주세요.</p>` }));
  for (const c of CATS) {
    const name = c.name.toLowerCase();
    write(`main/${c.id}.html`, page({ title: name, url: "main/" + c.id, body: B[c.id] }));
    // 목록형(youtube 같은) 카테고리는 10개씩 페이지를 나눠요 → main/youtube/2.html … (대표 주소는 첫 페이지)
    if (c.layout !== "list") continue;
    const pages = Math.ceil(POSTS.filter((p) => p.category === c.id).length / 10);
    for (let i = 2; i <= pages; i++) write(`main/${c.id}/${i}.html`, page({ title: `${name} ${i}페이지`, url: "main/" + c.id }));
  }
  for (const p of POSTS)
    write(`main/post/${slugs[p.id]}.html`, page({ title: p.title, desc: SEO.summaryOf(p), url: "main/post/" + slugs[p.id],
      body: B.post(p), image: SEO.thumbOf(p), type: "article", post: p }));
  const tags = new Set(POSTS.flatMap((p) => p.tags || []));
  // 태그 페이지는 글 목록뿐이라 검색 결과에는 넣지 않아요(noindex), 링크는 따라가게 둬요
  for (const t of tags) if (safeName(t)) write(`main/tag/${t}.html`, page({ title: "#" + t, url: "main/tag/" + t, body: B.tag(t), noindex: true }));

  // 검색 로봇용: 사이트 글 목록표 + 안내문
  write("sitemap.xml", SEO.sitemap(POSTS, slugs));
  write("robots.txt", SEO.robots());
  write("rss.xml", SEO.rss(POSTS, slugs));
  write(IndexNow.KEY_FILE, IndexNow.KEY);   // IndexNow 열쇠 파일 (공개용)
  // 구글 애드센스 판매자 확인 파일 (2026-12-07): "이 사이트 광고는 이 게시자 것" 이라고 알려요. ID 는 index.html 의 애드센스 코드와 같게
  write("ads.txt", "google.com, pub-3180242427929834, DIRECT, f08c47fec0942fa0\n");
  // 보안 문제를 발견한 사람이 연락할 곳 (표준 RFC 9116). 유효 기간은 배포할 때마다 180일 뒤로
  write(".well-known/security.txt", `Contact: mailto:contact@yongbi.cloud\nExpires: ${new Date(Date.now() + 180 * 86400_000).toISOString()}\nPreferred-Languages: ko, en\nCanonical: https://yongbi.cloud/.well-known/security.txt\n`);
  return n;
}

function deploy(log = () => {}) {
  log("배포 준비 중…");
  prepare();

  let count = 0;
  for (const f of PAGE_FILES) count += copy(f);
  for (const d of SAMPLE_DIRS) count += copy(d);
  const uploads = usedUploads();
  for (const u of uploads) count += copy(u);

  // 주소별 페이지: yongbi.cloud/main, /main/music, /main/post/글-제목 …
  count += writeRoutes();

  // .nojekyll: GitHub 가 파일을 멋대로 가공하지 않고 그대로 보여 주게 하는 표시
  fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
  // CNAME: "이 블로그는 yongbi.cloud 주소로 보여 줘" 라는 표시. 배포할 때마다 꼭 같이 올려야 도메인이 유지돼요
  fs.writeFileSync(path.join(OUT, "CNAME"), DOMAIN + "\n");
  fs.writeFileSync(path.join(OUT, "README.md"),
    "# by_yongbi\n\n골드 + 블랙 블로그 —" + SITE_URL + "\n\n이 저장소는 관리자 페이지의 **배포하기** 버튼이 자동으로 만들어요. 직접 고치지 마세요.\n");
  log(`파일 ${count}개 준비 (올린 파일 중 사용 중인 것 ${uploads.length}개)`);

  // GitHub 쪽에 우리가 모르는 변경(예: GitHub 가 자동으로 만든 CNAME)이 있어도 충돌하지 않게,
  // 먼저 GitHub 의 최신 기록을 받아서 그 위에 "지금 파일들"을 새 기록으로 얹어요
  try {
    git(["fetch", "-q", "origin", BRANCH], { timeout: 60000 });
    git(["reset", "-q", "--soft", "origin/" + BRANCH]);
  } catch { /* 아직 GitHub 에 아무것도 없는 첫 배포면 그냥 넘어가요 */ }

  git(["add", "-A"]);
  const changed = git(["status", "--porcelain"]);
  if (!changed) {
    log("바뀐 내용이 없어서 올릴 게 없어요");
    return save({ ok: true, changed: false, url: SITE_URL });
  }

  const stamp = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  git(["commit", "-q", "-m", `🚀 배포: ${stamp}`]);
  log("GitHub 에 올리는 중…");
  try {
    git(["push", "-u", "origin", "HEAD:" + BRANCH], { timeout: 120000 });
  } catch (e) {
    const msg = String(e.stderr || e.message);
    throw new Error("GitHub 에 올리지 못했어요. 인터넷 연결과 GitHub 로그인을 확인해 주세요.\n" + msg.slice(0, 300));
  }
  const commit = git(["rev-parse", "--short", "HEAD"]);
  log(`완료! (${commit}) 1~2분 뒤 ${SITE_URL} 에 반영돼요`);
  // 사이트에 반영되면(새 배포 번호가 보이면) 바뀐 글만 검색엔진에 알려요. 기다리는 동안 배포 화면은 막지 않아요
  IndexNow.notify({ ...prints }, { log: (m) => console.log("  🔎 " + m), liveText: { url: SITE_URL + "main", text: `?v=${lastVer}` } })
    .catch((e) => console.log("  🔎 IndexNow: 알리기 중 문제 — " + e.message));
  log("검색엔진(IndexNow) 알림은 사이트에 반영되면 자동으로 보내요");
  return save({ ok: true, changed: true, commit, url: SITE_URL, files: count });
}

function save(result) {
  const record = { ...result, at: new Date().toISOString() };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(LOG_FILE, JSON.stringify(record, null, 2));
  return record;
}

function lastDeploy() {
  return fs.existsSync(LOG_FILE) ? JSON.parse(fs.readFileSync(LOG_FILE, "utf8")) : null;
}

// 마지막 배포 뒤에 블로그 파일(글·프로필·화면·올린 파일)이 바뀌었는지 → "배포 안 된 변경 있음" 표시용
function pending() {
  const last = lastDeploy();
  if (!last) return true;
  const since = new Date(last.at).getTime();
  const files = [...PAGE_FILES.map((f) => path.join(ROOT, f)), path.join(ROOT, "assets", "uploads")];
  return files.some((f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > since);
}

module.exports = { deploy, lastDeploy, pending, SITE_URL };

// deploy.cmd 로 직접 실행했을 때
if (require.main === module) {
  try {
    deploy((m) => console.log("  " + m));
  } catch (e) {
    console.error("\n  ⚠ " + e.message);
    process.exitCode = 1;
  }
}
