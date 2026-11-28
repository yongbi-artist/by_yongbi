/* =========================================================
   md.js — 아주 작은 마크다운 변환기
   본문을 "**굵게**" 같은 간단한 기호로 쓰면 HTML로 바꿔 줍니다.
   CMS 미리보기와 (3단계) 글 상세 페이지에서 함께 씁니다.

   지원하는 문법
     # 제목1   ## 제목2   ### 제목3
     **굵게**   *기울임*   `코드`
     [링크 글자](https://주소)
     ![설명](assets/images/사진.jpg)   ← .mp4 면 영상, .mp3 면 음악 플레이어
                                        (한 줄에 혼자 있으면 설명이 사진 아래 캡션이 돼요)
     https://youtu.be/영상아이디         ← 유튜브 주소만 한 줄에 쓰면 영상 화면으로
     > 인용        - 목록        1. 번호 목록        --- 구분선
   ========================================================= */
(function () {
  // HTML 기호를 글자로 바꿔서, 본문에 쓴 <script> 같은 게 실행되지 않게 막기
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // 유튜브 주소에서 영상 아이디(11글자)만 꺼내기. 유튜브 주소가 아니면 null
  //   https://www.youtube.com/watch?v=아이디 · https://youtu.be/아이디 · /shorts/아이디 · /live/아이디
  function youtubeId(u) {
    const m = String(u || "").trim().match(
      /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:\S*?&(?:amp;)?)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#]\S*)?$/i);
    return m ? m[1] : null;
  }

  // 유튜브 영상 화면 (아이디만 넣어서 우리가 직접 주소를 만들기 때문에 안전)
  function youtubeEmbed(id) {
    return `<div class="embed"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube 영상"
      loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"></iframe></div>`;
  }

  function render(text, options = {}) {
    const base = options.base || "";              // 상대 경로 앞에 붙일 경로 (CMS 화면에선 "../")

    const url = (u) => {
      if (/^\s*(javascript|data|vbscript):/i.test(u)) return "#";   // 위험한 링크 차단
      return /^(https?:|\/|#|mailto:)/i.test(u) ? u : base + u;
    };

    // ![설명](파일) → 확장자를 보고 영상 / 음악 / 사진 / 유튜브로
    //   block=true : 한 줄에 혼자 있을 때 → <figure>로 감싸고 설명을 캡션으로
    const media = (alt, src, block = false) => {
      const yt = youtubeId(src);
      if (yt) return youtubeEmbed(yt);
      const ext = src.split(/[?#]/)[0].split(".").pop().toLowerCase();
      const cap = block && alt ? `<figcaption>${alt}</figcaption>` : "";
      if (["mp4", "webm"].includes(ext))
        return `<figure class="md-video"><video controls playsinline preload="metadata" src="${url(src)}"></video>${cap}</figure>`;
      if (["mp3", "wav", "ogg"].includes(ext))
        return `<figure class="md-audio"><figcaption>♪ ${alt || "음악"}</figcaption><audio controls preload="metadata" src="${url(src)}"></audio></figure>`;
      const img = `<img src="${url(src)}" alt="${alt}" loading="lazy">`;
      return block ? `<figure class="md-image">${img}${cap}</figure>` : img;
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
      // 유튜브 주소만 있는 줄 → 영상 화면
      if (youtubeId(line)) { flush(); out.push(youtubeEmbed(youtubeId(line))); continue; }
      // ![설명](파일) 만 있는 줄 → 캡션 달린 큰 미디어
      if ((m = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) { flush(); out.push(media(m[1], m[2], true)); continue; }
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

  window.MD = { render, youtubeId, youtubeEmbed };
})();
