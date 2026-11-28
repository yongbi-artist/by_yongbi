/* =========================================================
   md.js — 아주 작은 마크다운 변환기
   본문을 "**굵게**" 같은 간단한 기호로 쓰면 HTML로 바꿔 줍니다.
   CMS 미리보기와 (3단계) 글 상세 페이지에서 함께 씁니다.

   지원하는 문법
     # 제목1   ## 제목2   ### 제목3
     **굵게**   *기울임*   `코드`
     [링크 글자](https://주소)
     ![설명](assets/images/사진.jpg)   ← .mp4 면 영상, .mp3 면 음악 플레이어
     > 인용        - 목록        1. 번호 목록        --- 구분선
   ========================================================= */
(function () {
  // HTML 기호를 글자로 바꿔서, 본문에 쓴 <script> 같은 게 실행되지 않게 막기
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function render(text, options = {}) {
    const base = options.base || "";              // 상대 경로 앞에 붙일 경로 (CMS 화면에선 "../")

    const url = (u) => {
      if (/^\s*(javascript|data|vbscript):/i.test(u)) return "#";   // 위험한 링크 차단
      return /^(https?:|\/|#|mailto:)/i.test(u) ? u : base + u;
    };

    const media = (alt, src) => {
      const ext = src.split(".").pop().toLowerCase();
      if (["mp4", "webm"].includes(ext)) return `<video controls preload="metadata" src="${url(src)}"></video>`;
      if (["mp3", "wav", "ogg"].includes(ext)) return `<figure class="md-audio"><figcaption>♪ ${alt}</figcaption><audio controls preload="metadata" src="${url(src)}"></audio></figure>`;
      return `<img src="${url(src)}" alt="${alt}" loading="lazy">`;
    };

    const inline = (t) =>
      t.replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => media(alt, src))
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) =>
          `<a href="${url(href)}"${/^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : ""}>${label}</a>`)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");

    const out = [];
    let para = [], list = null, quote = [];

    const flush = () => {
      if (para.length) out.push(`<p>${para.map(inline).join("<br>")}</p>`);
      if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`);
      if (quote.length) out.push(`<blockquote>${quote.map(inline).join("<br>")}</blockquote>`);
      para = []; list = null; quote = [];
    };

    for (const raw of esc(String(text || "")).split(/\r?\n/)) {
      const line = raw.trimEnd();
      let m;
      if (!line.trim()) { flush(); continue; }
      if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { flush(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
      if (/^-{3,}$/.test(line)) { flush(); out.push("<hr>"); continue; }
      if ((m = line.match(/^&gt;\s?(.*)$/))) { if (!quote.length) flush(); quote.push(m[1]); continue; }
      const ul = line.match(/^[-*]\s+(.*)$/), ol = line.match(/^\d+\.\s+(.*)$/);
      if (ul || ol) {
        const tag = ul ? "ul" : "ol";
        if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
        list.items.push((ul || ol)[1]);
        continue;
      }
      if (list || quote.length) flush();
      para.push(line);
    }
    flush();
    return out.join("\n");
  }

  window.MD = { render };
})();
