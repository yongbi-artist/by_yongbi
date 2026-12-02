/* =========================================================
   indexnow.js — 배포할 때 "새 글·바뀐 글"을 검색엔진에 바로 알리기 (IndexNow)
   한 번 보내면 IndexNow 에 참여한 검색엔진(Bing · 네이버 · Yandex · Seznam 등)이 같이 받아요.
   (구글·다음은 IndexNow 를 쓰지 않아요 → 구글은 sitemap, 다음은 웹마스터도구로 따로 등록했어요)

   어떻게 동작해요?
   ① 배포할 때 페이지마다 "지문"(제목 + 설명 + 본문 글자로 만든 짧은 값)을 만들어요
   ② 지난번에 알린 지문(admin/data/indexnow.json)과 비교해서, 새로 생겼거나 바뀌었거나 사라진 주소만 골라요
   ③ GitHub Pages 에 새 버전이 올라갈 때까지(보통 1분 안팎) 기다렸다가 보내요
      — 너무 빨리 보내면 검색엔진이 예전 페이지를 가져가니까요
   ④ 잘 보내지면 이번 지문을 저장해요 (실패하면 저장하지 않아서 다음 배포 때 다시 보내요)

   열쇠(KEY): "이 사이트 주인이 보낸 게 맞다"는 표시예요. 사이트에 KEY.txt 로 공개해 두는 값이라 비밀이 아니에요.
   ========================================================= */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const KEY = "c3b3ac3cca0653bbb62b78e2ebd05b27";
const HOST = "yongbi.cloud";
const KEY_FILE = `${KEY}.txt`;
const STATE = path.join(__dirname, "data", "indexnow.json");   // 지난번에 알린 지문 (비공개 폴더)
const ENDPOINT = "https://api.indexnow.org/indexnow";

const fingerprint = (...parts) => crypto.createHash("sha1").update(parts.join("\u0000")).digest("hex").slice(0, 16);

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE, "utf8")); } catch { return {}; }
}

// 이번 배포의 지문들(prints: { 주소: 지문 })과 지난번을 비교해서 알릴 주소 고르기
function changedUrls(prints) {
  const old = loadState();
  const urls = Object.keys(prints).filter((u) => old[u] !== prints[u]);   // 새로 생김 · 바뀜
  for (const u of Object.keys(old)) if (!(u in prints)) urls.push(u);     // 사라짐 (검색엔진이 지우게)
  return urls;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 새 버전이 인터넷에 올라왔는지: 열쇠 파일이 열리고, 첫 번째 바뀐 주소가 새 내용을 보여 주면 OK
async function waitUntilLive(check, log) {
  for (let i = 0; i < 12; i++) {             // 최대 약 6분
    await wait(30000);
    try { if (await check()) return true; } catch { /* 아직이면 다시 */ }
  }
  log("IndexNow: 사이트에 새 버전이 아직 안 보여서 이번엔 알리지 않았어요 (다음 배포 때 다시 알려요)");
  return false;
}

// 배포가 끝난 뒤 부르기. 기다리는 동안 배포 화면을 막지 않게 따로(비동기로) 돌아요
async function notify(prints, { log = console.log, liveText } = {}) {
  const urls = changedUrls(prints);
  if (!urls.length) { log("IndexNow: 새로 알릴 글이 없어요"); return { sent: 0 }; }
  log(`IndexNow: 바뀐 주소 ${urls.length}개 — 사이트에 반영되면 검색엔진에 알릴게요`);
  const live = await waitUntilLive(async () => {
    const k = await fetch(`https://${HOST}/${KEY_FILE}?t=${Date.now()}`, { cache: "no-store" });
    if (!k.ok || (await k.text()).trim() !== KEY) return false;
    if (!liveText) return true;
    const p = await fetch(liveText.url + `?t=${Date.now()}`, { cache: "no-store" });
    return p.ok && (await p.text()).includes(liveText.text);
  }, log);
  if (!live) return { sent: 0 };

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY_FILE}`, urlList: urls.slice(0, 10000) }),
  });
  if (res.status === 200 || res.status === 202) {
    fs.mkdirSync(path.dirname(STATE), { recursive: true });
    fs.writeFileSync(STATE, JSON.stringify(prints, null, 2));
    log(`IndexNow: 검색엔진에 ${urls.length}개 주소를 알렸어요 (응답 ${res.status})`);
    return { sent: urls.length, status: res.status };
  }
  log(`IndexNow: 알리기 실패 (응답 ${res.status}) — 다음 배포 때 다시 알려요`);
  return { sent: 0, status: res.status };
}

module.exports = { KEY, KEY_FILE, fingerprint, changedUrls, notify };
