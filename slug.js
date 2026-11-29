/* =========================================================
   slug.js — 글 제목으로 주소 만들기
   예) "20261128 FC서울 VS 대전" → yongbi.cloud/main/post/20261128-FC서울-VS-대전
   - 블로그 화면(app.js)과 배포(admin/deploy.js)가 똑같은 규칙을 쓰도록 이 파일 하나를 같이 써요
   - 주소에 쓰면 안 되는 기호(/ ? # % 따옴표 등)는 빼고, 띄어쓰기는 - 로 바꿔요
   - 제목이 같은 글이 있으면 나중에 쓴 글 뒤에 -2, -3 을 붙여요 (먼저 쓴 글 주소는 그대로)
   ========================================================= */
const Slug = (() => {
  function make(title) {
    return String(title || "")
      .normalize("NFC")
      .replace(/[\\/:*?"<>|#%&+=.,!'`^~;@$(){}\[\]]/g, " ")   // 주소·파일 이름에 곤란한 기호 → 띄어쓰기
      .trim()
      .replace(/\s+/g, "-")                                    // 띄어쓰기 → -
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);
  }

  // 글 목록 전체 → { 글id: 주소이름 }
  function map(posts) {
    const out = {};
    const used = new Set();
    // 오래된 글부터 이름을 정해야, 새 글이 생겨도 예전 글 주소가 바뀌지 않아요
    const old = [...posts].sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
    for (const p of old) {
      const base = make(p.title) || String(p.id);
      let s = base, n = 2;
      while (used.has(s.toLowerCase())) s = `${base}-${n++}`;
      used.add(s.toLowerCase());
      out[p.id] = s;
    }
    return out;
  }

  return { make, map };
})();

if (typeof module !== "undefined") module.exports = Slug;   // Node(배포 스크립트)에서도 쓰게
