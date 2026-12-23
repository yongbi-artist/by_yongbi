/* =========================================================
   editor.js — 보이는 그대로 편집하는 글쓰기 편집기 (네이버 블로그·노션 같은 방식)

   원리: <div contenteditable="true"> 안에서 브라우저가 글자 편집을 해 주고,
         버튼을 누르면 document.execCommand(...) 로 굵게·색·정렬 등을 적용해요.
         사진·표·유튜브 같은 "덩어리(블록)" 는 HTML 을 직접 끼워 넣어요.

   쓰는 법 (admin.js):
     const ed = RichEditor.create(상자, { html, onChange, pick, upload, linkPreview });
     ed.getHTML()  → 저장할 HTML (안전 검사 후)
     ed.stats()    → { chars, minutes }
   ========================================================= */
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // ---------- 팔레트 ----------
  const COLORS = [
    ["기본색", ""], ["크림", "#f3e9dc"], ["카라멜", "#d9a066"], ["장미", "#e98a74"],
    ["세이지", "#9cc48a"], ["하늘", "#8ec5e8"], ["라벤더", "#b9a3e3"], ["모래", "#bfa896"],
  ];
  const HIGHLIGHTS = [
    ["형광펜 없음", ""], ["카라멜", "rgba(217, 160, 102, 0.35)"], ["장미", "rgba(233, 138, 116, 0.35)"],
    ["세이지", "rgba(156, 196, 138, 0.35)"], ["하늘", "rgba(142, 197, 232, 0.35)"], ["라벤더", "rgba(185, 163, 227, 0.35)"],
  ];
  // execCommand("fontSize") 는 1~7 숫자를 받아요 → 2 작게, 3 보통, 4 크게, 5 아주 크게
  const SIZES = [["작게", "2"], ["보통", "3"], ["크게", "4"], ["아주 크게", "5"]];

  // ---------- 아이콘 (SVG, 선 굵기 통일) ----------
  const I = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    undo: I('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>'),
    redo: I('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h4"/>'),
    left: I('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
    center: I('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
    right: I('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
    ul: I('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
    ol: I('<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 5h1v4M4 9h2M4 14.5a1 1 0 0 1 2 0c0 1-2 1.5-2 3h2"/>'),
    link: I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    hr: I('<path d="M3 12h18"/><path d="M8 7h8M8 17h8" opacity=".4"/>'),
    color: I('<path d="m6 17 5-13h2l5 13"/><path d="M8 12h8"/>'),
    marker: I('<path d="m15 5 4 4-9 9H6v-4z"/><path d="M4 21h16" stroke-width="3"/>'),
    clear: I('<path d="M6 6l12 12M4 20h8"/><path d="m14 4 6 6-7 7-6-6z"/>'),
    image: I('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
    gallery: I('<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>'),
    media: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>'),
    embed: I('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13 6l-2 12"/>'),
    file: I('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6M9.5 14.5 12 17l2.5-2.5"/>'),
    card: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h6M7 14h4"/><rect x="15" y="9" width="3" height="6"/>'),
    shop: I('<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
    cols: I('<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M12 4v16"/>'),
    table: I('<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>'),
    callout: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14" stroke-width="3"/>'),
    toggle: I('<path d="m8 9 4 4 4-4"/><path d="M4 19h16" opacity=".4"/>'),
    quote: I('<path d="M5 17h4V11H6a3 3 0 0 1 3-3M14 17h4V11h-3a3 3 0 0 1 3-3"/>'),
  };

  // ---------- 다른 사이트 화면(임베드) 주소 읽기 ----------
  function parseEmbed(url) {
    url = String(url || "").trim();
    const yt = window.MD && MD.youtubeId(url);
    if (yt) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt}`, title: "YouTube 영상" };
    let m = url.match(/^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);
    if (m) return { kind: "spotify", tall: !["track", "episode"].includes(m[1]), src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, title: "Spotify" };
    m = url.match(/^https?:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([\w-]+)/);
    if (m) return { kind: "instagram", src: `https://www.instagram.com/${m[1]}/${m[2]}/embed/`, title: "Instagram 게시물" };
    // 사운드클라우드: 곡 주소(soundcloud.com/아티스트/곡) 또는 짧은 주소(on.soundcloud.com/…). 앨범·플레이리스트(/sets/)는 크게
    m = url.match(/^https?:\/\/(?:www\.|m\.)?((?:on\.)?soundcloud\.com\/[\w~%.-]+(?:\/[\w~%.-]+)*)\/?(?:[?#].*)?$/);
    if (m) {
      const page = "https://" + m[1].replace(/^m\./, "");
      return { kind: "soundcloud", tall: /\/sets\//.test(page), title: "SoundCloud",
        src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(page)}&color=%23c8a04e&auto_play=false&hide_related=true&show_comments=false&show_reposts=false&visual=false` };
    }
    // 비메오: vimeo.com/숫자
    m = url.match(/^https?:\/\/(?:www\.)?vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return { kind: "vimeo", src: `https://player.vimeo.com/video/${m[1]}`, title: "Vimeo 영상" };
    return null;
  }

  function embedHTML(e) {
    const allow = e.kind === "youtube"
      ? "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      : "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    return `<figure class="embed ${e.kind}${e.tall ? " tall" : ""}"><iframe src="${esc(e.src)}" title="${esc(e.title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen allow="${allow}"></iframe><figcaption></figcaption></figure>`;
  }

  // 사진·영상·음악 경로: 관리자 페이지(/admin/)에서도 블로그에서도 똑같이 보이게 "/" 로 시작
  const rootPath = (p) => (/^(https?:)?\//.test(p) ? p : "/" + p);

  function mediaHTML(m) {
    const src = esc(rootPath(m.path));
    if (m.kind === "image") return `<figure class="img size-l align-center"><img src="${src}" alt="" loading="lazy"><figcaption></figcaption></figure>`;
    if (m.kind === "video") return `<figure class="media video"><video src="${src}" controls playsinline preload="metadata"></video><figcaption></figcaption></figure>`;
    return `<figure class="media audio"><audio src="${src}" controls preload="metadata"></audio><figcaption></figcaption></figure>`;
  }

  // [파일 받기 카드] (2026-12-11) 본문에서 PDF 를 내려받게: 누르면 파일이 저장돼요(download)
  //   m = 미디어 목록의 파일 { path, name, size }, label = 카드에 보일 이름(없으면 파일 이름에서 올린 시각을 뺀 것)
  const fileLabel = (m) => m.name.replace(/^\d{10,}-/, "").replace(/\.[^.]+$/, "").replace(/_/g, " ").trim() || "파일";
  const fileSize = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + "MB" : Math.max(1, Math.round(n / 1024)) + "KB");
  function fileHTML(m, label = fileLabel(m)) {
    const ext = (m.name.match(/\.([^.]+)$/) || [, "file"])[1].toUpperCase();
    return `<figure class="file"><a class="file-dl" href="${esc(rootPath(m.path))}" download="${esc(label)}.${esc(ext.toLowerCase())}">` +
      `<span class="file-ic">${esc(ext)}</span>` +
      `<span class="file-info"><strong class="file-name">${esc(label)}</strong><small class="file-meta">${esc(ext)} · ${fileSize(m.size || 0)}</small></span>` +
      `<span class="file-btn">내려받기</span></a></figure>`;
  }

  function galleryHTML(images) {
    const cols = images.length >= 4 && images.length % 4 === 0 ? 4 : images.length === 2 || images.length === 4 ? 2 : 3;
    return `<figure class="gallery cols-${cols}"><div class="gallery-grid">${images
      .map((m) => `<img src="${esc(rootPath(m.path))}" alt="" loading="lazy">`).join("")}</div><figcaption></figcaption></figure>`;
  }

  // ---------- 링크 카드 ----------
  //   c = { url, title, description, site, image }
  function linkCardHTML(c) {
    const host = (() => { try { return new URL(c.url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
    return `<a class="link-card${c.image ? "" : " no-image"}" href="${esc(c.url)}"><span class="lc-text"><span class="lc-title">${esc(c.title || host)}</span>${
      c.description ? `<span class="lc-desc">${esc(c.description)}</span>` : ""}<span class="lc-site">${esc(c.site || host)}</span></span>${
      c.image ? `<img src="${esc(c.image)}" alt="" loading="lazy">` : ""}</a>`;
  }
  // 본문에 있는 카드 → 다시 c 모양으로 (카드 고치기 창에 채워 넣으려고)
  function readCard(a) {
    const t = (sel) => a.querySelector(sel)?.textContent.trim() || "";
    return { url: a.getAttribute("href") || "", title: t(".lc-title"), description: t(".lc-desc"), site: t(".lc-site"),
      image: a.querySelector("img")?.getAttribute("src") || "" };
  }

  // ---------- 쿠팡 파트너스 기본 상품 박스 ----------
  //   쿠팡 박스는 "링크 생성" 화면이 주는 코드로만 만들 수 있어요 (짧은 주소의 코드와 박스 코드는 서로 달라요)
  //   받는 모양
  //     ① iframe 탭 코드: <iframe src="https://coupa.ng/코드" width="120" height="240" …></iframe>  → 쿠팡 박스 그대로
  //     ② HTML 탭 코드:   <a href="https://link.coupang.com/a/…"><img src="https://…coupangcdn.com/…" alt="상품" width height></a> → 상품 사진 박스
  //     ③ 짧은 주소만(link.coupang.com/a/…): 박스는 못 만들어요 → 링크 카드 버튼에서 링크 카드로
  function parseCoupang(raw) {
    const v = String(raw || "").trim();
    const num = (re) => (v.match(re) || [])[1];
    let m = v.match(/<iframe[^>]*\ssrc=["'](https:\/\/coupa\.ng\/[A-Za-z0-9_-]+)["']/i);
    if (m) return { kind: "frame", src: m[1], w: num(/\swidth=["']?(\d{2,4})/i) || "120", h: num(/\sheight=["']?(\d{2,4})/i) || "240" };
    const href = (v.match(/<a[^>]*\shref=["'](https:\/\/(?:link\.coupang\.com\/a|coupa\.ng)\/[A-Za-z0-9_-]+[^"']*)["']/i) || [])[1];
    const img = (v.match(/<img[^>]*\ssrc=["'](https:\/\/[\w.-]*coupangcdn\.com\/[^"']+)["']/i) || [])[1];
    if (href && img) return { kind: "image", href, img, alt: (v.match(/<img[^>]*\salt=["']([^"']*)["']/i) || [])[1] || "쿠팡 상품",
      w: num(/<img[^>]*\swidth=["']?(\d{2,4})/i) || "", h: num(/<img[^>]*\sheight=["']?(\d{2,4})/i) || "" };
    if (/^https:\/\/(?:link\.coupang\.com\/a|coupa\.ng)\/[A-Za-z0-9_-]+\/?(?:[?#].*)?$/i.test(v)) return { kind: "link" };
    return null;
  }
  const isCoupangConsole = (v) => /^https?:\/\/([\w-]+\.)?partners\.coupang\.com\//i.test(String(v).trim());
  // 버튼 역할 (2026-12-02 사용자 요청)
  //   HTML 버튼   = HTML 코드만 (쿠팡 iframe·HTML 코드 → 상품 박스, iframe 코드 → 플레이어, 그 밖의 코드 → 안전 검사 후 그대로)
  //   링크 카드   = 외부 링크만 (플레이어가 되는 주소 → iframe 박스, 그 밖의 주소 → 사진 달린 카드)
  const LINK_TO_CARD = "주소(링크)는 \"링크 카드\" 버튼에 넣어 주세요. 여기에는 <로 시작하는 HTML 코드를 붙여넣어요";
  const CODE_TO_HTML = "HTML 코드는 \"HTML\" 버튼에 넣어 주세요. 링크 카드에는 https:// 로 시작하는 주소를 넣어요";

  // HTML 버튼: 붙여넣은 코드 → 본문에 넣을 HTML (안 되면 { err })
  function htmlCodeBlock(code) {
    code = String(code || "").trim();
    if (!/<[a-z][\s\S]*>/i.test(code)) return { err: LINK_TO_CARD };
    const cp = parseCoupang(code);
    if (cp && cp.kind !== "link") return { html: coupangHTML(cp), note: "쿠팡 상품 박스를 넣었어요 · 블로그에 파트너스 안내 문구가 자동으로 붙어요" };
    // iframe 하나짜리 코드(유튜브·스포티파이·사운드클라우드·비메오·인스타그램 "퍼가기" 코드) → 우리 플레이어 박스로
    const tpl = document.createElement("template");
    tpl.innerHTML = code;
    const frames = tpl.content.querySelectorAll("iframe");
    if (frames.length === 1 && !tpl.content.textContent.trim()) {
      const src = frames[0].getAttribute("src") || "";
      const e = parseEmbed(src) || (Sanitize.FRAMES.some((re) => re.test(src)) && { src, title: frames[0].getAttribute("title") || "",
        kind: (src.match(/(youtube|spotify|instagram|soundcloud|vimeo)/) || [, "frame"])[1], tall: /\/sets\/|spotify\.com\/embed\/(album|playlist|show|artist)/.test(src) });
      if (e) return { html: embedHTML(e) };
    }
    const clean = Sanitize.clean(code).trim();
    const probe = document.createElement("template");
    probe.innerHTML = clean;
    if (!probe.content.textContent.trim() && !probe.content.querySelector("img, iframe, video, audio, hr, table"))
      return { err: "이 코드에는 블로그에 넣을 수 있는 내용이 없어요 (스크립트·허락 안 된 사이트 화면은 안전을 위해 빠져요)" };
    const dropped = /<(script|style|form|input|button|svg|object|embed)\b/i.test(code)
      || frames.length > probe.content.querySelectorAll("iframe").length;
    return { html: `<div class="html-block">${clean}</div>`,
      note: dropped ? "HTML을 넣었어요 · 스크립트나 허락 안 된 부분은 안전을 위해 빠졌어요" : "HTML을 넣었어요" };
  }
  // 쿠팡 박스 크기: 쿠팡이 준 width·height 숫자대로 (CSS 의 "영상·사진은 꽉 차게" 규칙이 덮어쓰지 않게, 보여 줄 때만 붙여요)
  function sizeCoupang(root) {
    root.querySelectorAll("figure.coupang iframe, figure.coupang img").forEach((f) => {
      const w = f.getAttribute("width"), h = f.getAttribute("height");
      f.style.width = w ? w + "px" : f.tagName === "IFRAME" ? "120px" : "";
      f.style.height = h ? h + "px" : f.tagName === "IFRAME" ? "240px" : "";
    });
  }
  function coupangHTML(c) {
    const size = (c.w ? ` width="${esc(c.w)}"` : "") + (c.h ? ` height="${esc(c.h)}"` : "");
    if (c.kind === "image")
      return `<figure class="embed coupang"><a href="${esc(c.href)}"><img src="${esc(c.img)}" alt="${esc(c.alt)}"${size} loading="lazy"></a><figcaption></figcaption></figure>`;
    return `<figure class="embed coupang"><iframe src="${esc(c.src)}"${size} title="쿠팡 상품" loading="lazy" referrerpolicy="unsafe-url"></iframe><figcaption></figcaption></figure>`;
  }

  // ---------- 작은 입력 창 ----------
  function ask({ title, hint = "", placeholder = "", value = "", check, multiline = false }) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "picker ask";
      d.innerHTML = `
        <form method="dialog" class="ask-body">
          <h2>${esc(title)}</h2>
          ${hint ? `<p class="muted small">${hint}</p>` : ""}
          ${multiline
            ? `<textarea name="v" rows="8" spellcheck="false" class="code-input" placeholder="${esc(placeholder)}" aria-label="${esc(title)}"></textarea>`
            : `<input name="v" autocomplete="off" placeholder="${esc(placeholder)}" aria-label="${esc(title)}">`}
          <p class="error small" data-err></p>
          <div class="row-buttons end">
            <button type="button" class="btn" data-cancel>취소</button>
            <button class="btn primary" value="ok">넣기</button>
          </div>
        </form>`;
      document.body.append(d);
      const input = d.querySelector("[name=v]");
      input.value = value;
      d.querySelector("form").addEventListener("submit", (e) => {
        const err = check ? check(input.value.trim()) : "";
        if (err) { e.preventDefault(); d.querySelector("[data-err]").textContent = err; }
      });
      d.querySelector("[data-cancel]").addEventListener("click", () => d.close());
      d.addEventListener("close", () => {
        const v = d.returnValue === "ok" ? input.value.trim() : null;
        d.remove();
        resolve(v || null);
      });
      d.showModal();
      input.focus();
      input.select();
    });
  }

  // [링크 카드] 직접 고치기 창: 제목·설명·사진·사이트 이름. 오른쪽에 카드가 바로 보여요
  //   자동으로 못 가져온 사이트나, 가져온 내용을 고치고 싶을 때 써요. 돌려주는 값: 카드 정보 c 또는 null(취소)
  // ---------- 쿠팡 상품 검색 창 (쿠팡 파트너스 공식 API · 서버 /api/coupang/search) ----------
  //   검색 → 사진·이름·가격 목록 → 하나 고르면 { name, image, url, rocket } 을 돌려줘요 (취소면 null)
  function askCoupang(search) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "picker ask coupang-ask";
      d.innerHTML = `
        <form class="ask-body" data-search>
          <h2>쿠팡 상품 넣기</h2>
          <p class="muted small">상품 이름을 검색해서 고르면 <b>상품 사진이 든 박스</b>가 들어가요. 링크는 내 파트너스 수수료 링크예요.</p>
          <div class="cp-search">
            <input name="q" autocomplete="off" placeholder="예) DDJ FLX4" aria-label="쿠팡 상품 검색">
            <button class="btn primary">검색</button>
          </div>
          <p class="small muted" data-msg></p>
          <ul class="cp-list" data-list></ul>
          <div class="row-buttons end"><button type="button" class="btn" data-cancel>닫기</button></div>
        </form>`;
      document.body.append(d);
      let items = [], result = null;
      const msg = (t, err) => { const m = d.querySelector("[data-msg]"); m.textContent = t; m.classList.toggle("error", !!err); };
      d.querySelector("[data-search]").addEventListener("submit", async (e) => {
        e.preventDefault();
        const q = d.querySelector("[name=q]").value.trim();
        if (!q) return msg("검색어를 넣어 주세요", true);
        msg("쿠팡에서 찾는 중…");
        d.querySelector("[data-list]").innerHTML = "";
        try {
          items = (await search(q)).items || [];
          msg(items.length ? `${items.length}개 찾았어요 · 넣을 상품을 누르세요` : "찾은 상품이 없어요. 다른 이름으로 검색해 보세요");
          d.querySelector("[data-list]").innerHTML = items.map((p, i) => `
            <li><button type="button" class="cp-item" data-i="${i}">
              <img src="${esc(p.image)}" alt="" loading="lazy">
              <span class="cp-name">${esc(p.name)}</span>
              <span class="cp-price">${p.price ? p.price.toLocaleString("ko-KR") + "원" : ""}${p.rocket ? ' <span class="cp-rocket">로켓배송</span>' : ""}</span>
            </button></li>`).join("");
        } catch (err) { msg(err.message || "검색에 실패했어요", true); }
      });
      d.querySelector("[data-list]").addEventListener("click", (e) => {
        const b = e.target.closest("[data-i]");
        if (!b) return;
        result = items[Number(b.dataset.i)];
        d.close();
      });
      d.querySelector("[data-cancel]").addEventListener("click", () => d.close());
      d.addEventListener("close", () => { d.remove(); resolve(result); });
      d.showModal();
      d.querySelector("[name=q]").focus();
    });
  }

  function askCard(init, { pick, note = "" } = {}) {
    return new Promise((resolve) => {
      const c = { url: "", title: "", description: "", site: "", image: "", ...init };
      const d = document.createElement("dialog");
      d.className = "picker ask card-ask";
      d.innerHTML = `
        <form method="dialog" class="ask-body">
          <h2>링크 카드 ${init.title ? "고치기" : "만들기"}</h2>
          ${note ? `<p class="small card-note">${esc(note)}</p>` : ""}
          <div class="card-ask-grid">
            <div class="card-fields">
              <label class="field">이동할 주소 <input name="url" placeholder="https://" autocomplete="off"></label>
              <label class="field">제목 <input name="title" maxlength="200"></label>
              <label class="field">설명 <span class="hint">(선택)</span> <textarea name="description" rows="2" maxlength="300"></textarea></label>
              <label class="field">사이트 이름 <span class="hint">(비우면 주소에서 자동)</span> <input name="site" maxlength="60"></label>
              <div class="field">사진 <span class="hint">(선택) 사진 주소를 붙여넣거나 내 사진에서 골라요</span>
                <div class="row-buttons"><input name="image" placeholder="https:// 또는 비워 두기" autocomplete="off">
                  ${pick ? `<button type="button" class="btn small" data-pick>내 사진</button>` : ""}</div></div>
            </div>
            <div class="card-preview"><p class="side-label">미리보기</p><div class="rich" data-preview></div></div>
          </div>
          <p class="error small" data-err></p>
          <div class="row-buttons end">
            <button type="button" class="btn" data-cancel>취소</button>
            <button class="btn primary" value="ok">${init.title ? "고치기" : "넣기"}</button>
          </div>
        </form>`;
      document.body.append(d);
      const f = d.querySelector("form");
      const keys = ["url", "title", "description", "site", "image"];
      for (const k of keys) f[k].value = c[k] || "";
      const read = () => Object.fromEntries(keys.map((k) => [k, f[k].value.trim()]));
      const draw = () => {
        const v = read();
        d.querySelector("[data-preview]").innerHTML = /^https?:\/\//.test(v.url) && v.title
          ? Sanitize.clean(linkCardHTML(v))
          : '<p class="muted small">주소와 제목을 넣으면 카드가 보여요</p>';
      };
      f.addEventListener("input", draw);
      d.querySelector("[data-pick]")?.addEventListener("click", async () => {
        const m = await pick("image");
        if (m) { f.image.value = rootPath(m.path); draw(); }
      });
      f.addEventListener("submit", (e) => {
        const v = read();
        let err = "";
        if (!/^https?:\/\/\S+$/i.test(v.url)) err = "이동할 주소를 https:// 로 넣어 주세요";
        else if (!v.title) err = "제목을 넣어 주세요";
        else if (v.image && !/^(https:\/\/|\/assets\/)/.test(v.image)) err = "사진 주소는 https:// 로 시작하거나 내 사진에서 골라 주세요";
        if (err && e.submitter?.value === "ok") { e.preventDefault(); d.querySelector("[data-err]").textContent = err; }
      });
      d.querySelector("[data-cancel]").addEventListener("click", () => d.close());
      d.addEventListener("close", () => {
        const v = d.returnValue === "ok" ? read() : null;
        d.remove();
        resolve(v);
      });
      draw();
      d.showModal();
      (f.url.value ? f.title : f.url).focus();
    });
  }

  // [영상·음악] 링크로 넣기 창: 유튜브·사운드클라우드·스포티파이·비메오 주소를 붙여넣으면 플레이어를 미리 보여 줘요
  //   돌려주는 값: { url } 링크 넣기 / { pick: true } 내 파일에서 고르기 / null 취소
  function askMedia() {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "picker ask";
      d.innerHTML = `
        <form method="dialog" class="ask-body">
          <h2>영상·음악 넣기</h2>
          <p class="muted small">유튜브, 사운드클라우드, 스포티파이, 비메오 주소를 붙여넣으면 본문에 플레이어가 들어가요.</p>
          <input name="v" autocomplete="off" placeholder="https://" aria-label="영상·음악 주소">
          <p class="error small" data-err></p>
          <div class="ask-preview" data-preview></div>
          <div class="row-buttons ask-foot">
            <button type="button" class="btn ghost" data-pick>내 영상·음악 파일에서 고르기</button>
            <span class="spacer"></span>
            <button type="button" class="btn" data-cancel>취소</button>
            <button class="btn primary" value="ok" disabled>넣기</button>
          </div>
        </form>`;
      document.body.append(d);
      const input = d.querySelector("input");
      const ok = d.querySelector("button[value=ok]");
      let result = null;
      input.addEventListener("input", () => {
        const v = input.value.trim();
        const e = parseEmbed(v);
        ok.disabled = !e;
        d.querySelector("[data-err]").textContent = v && !e ? "유튜브·사운드클라우드·스포티파이·비메오 주소가 아니에요" : "";
        d.querySelector("[data-preview]").innerHTML = e ? embedHTML(e) : "";
      });
      d.querySelector("form").addEventListener("submit", () => { result = { url: input.value.trim() }; });
      d.querySelector("[data-pick]").addEventListener("click", () => { result = { pick: true }; d.close(); });
      d.querySelector("[data-cancel]").addEventListener("click", () => d.close());
      d.addEventListener("close", () => { d.remove(); resolve(result); });
      d.showModal();
      input.focus();
    });
  }

  // =========================================================
  function create(root, opts = {}) {
    root.classList.add("re");
    const btn = (cmd, label, inner, extra = "") => `<button type="button" class="re-btn" data-cmd="${cmd}" title="${label}" aria-label="${label}" ${extra}>${inner}</button>`;
    root.innerHTML = `
      <div class="re-toolbar" role="toolbar" aria-label="글 꾸미기">
        <div class="re-group">
          ${btn("undo", "되돌리기 (Ctrl+Z)", ICON.undo)}${btn("redo", "다시 하기 (Ctrl+Y)", ICON.redo)}
        </div>
        <div class="re-group">
          <select data-block aria-label="문단 모양" title="문단 모양">
            <option value="p">본문</option><option value="h2">큰 제목</option><option value="h3">중간 제목</option>
            <option value="h4">작은 제목</option><option value="blockquote">인용</option><option value="pre">코드 블록</option>
          </select>
          <select data-size aria-label="글자 크기" title="글자 크기">
            ${SIZES.map(([l, v]) => `<option value="${v}"${v === "3" ? " selected" : ""}>${l}</option>`).join("")}
          </select>
        </div>
        <div class="re-group">
          ${btn("bold", "굵게 (Ctrl+B)", "<b>B</b>")}${btn("italic", "기울임 (Ctrl+I)", "<i>I</i>")}
          ${btn("underline", "밑줄 (Ctrl+U)", "<u>U</u>")}${btn("strikeThrough", "취소선", "<s>S</s>")}
          ${btn("code", "글 속 코드", "<code>&lt;/&gt;</code>")}
          ${btn("color", "글자색", ICON.color, 'aria-haspopup="true"')}${btn("highlight", "형광펜", ICON.marker, 'aria-haspopup="true"')}
        </div>
        <div class="re-group">
          ${btn("justifyLeft", "왼쪽 정렬", ICON.left)}${btn("justifyCenter", "가운데 정렬", ICON.center)}${btn("justifyRight", "오른쪽 정렬", ICON.right)}
        </div>
        <div class="re-group">
          ${btn("insertUnorderedList", "목록", ICON.ul)}${btn("insertOrderedList", "번호 목록", ICON.ol)}
          ${btn("link", "링크 (Ctrl+K)", ICON.link)}${btn("insertHorizontalRule", "구분선", ICON.hr)}
          ${btn("removeFormat", "꾸미기 지우기", ICON.clear)}
        </div>
        <div class="re-group re-insert">
          ${btn("image", "사진", ICON.image + "<span>사진</span>")}
          ${btn("gallery", "사진 여러 장", ICON.gallery + "<span>갤러리</span>")}
          ${btn("media", "영상·음악 (링크 또는 내 파일)", ICON.media + "<span>영상·음악</span>")}
          ${opts.pick ? btn("file", "파일 받기 (PDF 를 올리거나 골라서, 방문자가 내려받는 카드)", ICON.file + "<span>파일</span>") : ""}
          ${btn("embed", "HTML 코드 넣기 (쿠팡 파트너스 iframe·HTML 코드, 퍼가기 코드 등)", ICON.embed + "<span>HTML</span>")}
          ${btn("card", "링크 카드 (외부 링크 → 플레이어 또는 사진 카드)", ICON.card + "<span>링크 카드</span>")}
          ${opts.coupangSearch ? btn("coupang", "쿠팡 상품 검색해서 사진 박스 넣기 (파트너스 링크)", ICON.shop + "<span>쿠팡 상품</span>") : ""}
          ${btn("layout", "단 나누기 (2단·3단, 칸 사이 선을 끌어 너비 조절)", ICON.cols + "<span>단 나누기</span>")}
          ${btn("table", "표", ICON.table + "<span>표</span>")}
          ${btn("callout", "강조 상자", ICON.callout + "<span>강조 상자</span>")}
          ${btn("toggle", "접는 글", ICON.toggle + "<span>접는 글</span>")}
          ${btn("quote", "인용 + 출처", ICON.quote + "<span>인용·출처</span>")}
        </div>
      </div>
      <div class="re-context" role="toolbar" aria-label="선택한 블록 꾸미기" hidden></div>
      <div class="re-body rich" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문"></div>
      <div class="re-status"><span data-count></span><span data-note></span></div>`;

    const body = root.querySelector(".re-body");
    const ctx = root.querySelector(".re-context");
    const blockSel = root.querySelector("[data-block]");
    const sizeSel = root.querySelector("[data-size]");
    // 도구줄 높이를 재서, 블록 전용 도구줄이 그 바로 아래에 붙게 (화면 너비에 따라 줄 수가 바뀌니까 계속 재요)
    const toolbar = root.querySelector(".re-toolbar");
    new ResizeObserver(() => root.style.setProperty("--re-tools-h", toolbar.offsetHeight + "px")).observe(toolbar);
    let saved = null;          // 마지막 커서 위치 (버튼을 누르면 커서가 사라져서 기억해 둬요)
    let selectedBlock = null;  // 클릭해서 고른 사진·표 같은 블록
    let pickedImg = null;      // 갤러리 안에서 눌러 고른 사진 하나 (그 사진만 편집할 때, 2026-12-23)

    // ---------- 커서 기억 / 되돌리기 ----------
    const inBody = (n) => n && body.contains(n.nodeType === 1 ? n : n.parentNode);
    function saveRange() {
      const s = getSelection();
      if (s.rangeCount && inBody(s.anchorNode)) saved = s.getRangeAt(0).cloneRange();
    }
    function restoreRange() {
      body.focus({ preventScroll: true });
      const s = getSelection();
      if (saved && body.contains(saved.startContainer)) { s.removeAllRanges(); s.addRange(saved); return; }
      const r = document.createRange();
      r.selectNodeContents(body);
      r.collapse(false);
      s.removeAllRanges();
      s.addRange(r);
    }

    function exec(cmd, value = null) {
      restoreRange();
      // 색·형광펜·크기만 style 로 (옛날식 <font> 대신), 굵게·기울임 등은 <b> <i> 같은 제대로 된 태그로
      document.execCommand("styleWithCSS", false, ["foreColor", "hiliteColor", "fontSize"].includes(cmd));
      document.execCommand(cmd, false, value);
      changed();
    }

    // ---------- 블록 끼워 넣기 ----------
    // 블록(사진·카드·영상·표…)을 커서 자리에 넣기
    //   브라우저 기본 기능(insertHTML)은 글줄 한가운데에 넣으면 카드 같은 블록을 두 조각으로 쪼개 버려요
    //   (제목만 한 조각, 사진·가격은 다른 조각). 그래서 문단(p·제목)에서는 직접 넣어요:
    //   빈 줄이면 그 줄 자리에 · 줄 끝이면 그 줄 뒤에 · 줄 맨 앞이면 그 줄 앞에 · 한가운데면 커서에서 줄을 나눠 사이에
    function insertBlock(html) {
      restoreRange();
      const s = getSelection();
      const at = s.anchorNode && inBody(s.anchorNode) ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode) : null;
      const holder = at && at.closest("figure, a.link-card");
      const para = !holder && at && at.closest("p, h2, h3, h4");
      const inside = para && para.parentElement === body;      // 본문 바로 아래 문단일 때만 (표·강조 상자 안은 기본 기능으로)
      if (!holder && !inside && at) {
        document.execCommand("insertHTML", false, html + "<p><br></p>");
        prepare();
        changed();
        return;
      }
      snapshot();                                               // Ctrl+Z 로 되돌릴 수 있게
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      const nodes = [...tpl.content.childNodes];
      const next = Object.assign(document.createElement("p"), { innerHTML: "<br>" });   // 블록 아래 이어 쓸 빈 줄
      if (holder || !at) {
        const ref = holder ? unitOf(holder) : null;
        ref ? ref.after(...nodes, next) : body.append(...nodes, next);
      } else {
        const r = s.getRangeAt(0);
        const before = document.createRange(); before.selectNodeContents(para); before.setEnd(r.startContainer, r.startOffset);
        const after = document.createRange(); after.selectNodeContents(para); after.setStart(r.endContainer, r.endOffset);
        const empty = (rg) => !rg.toString().trim() && !rg.cloneContents().querySelector?.("img");
        if (!para.textContent.trim() && !para.querySelector("img")) para.replaceWith(...nodes, next);   // 빈 줄
        else if (empty(after)) para.after(...nodes, next);                                              // 줄 끝
        else if (empty(before)) { para.before(...nodes); next.remove(); }                               // 줄 맨 앞
        else {                                                                                           // 한가운데: 줄 나누기
          const tail = para.cloneNode(false);
          tail.append(after.extractContents());
          para.after(...nodes, tail);
          next.remove();
        }
      }
      // 커서는 넣은 블록 바로 다음 줄로
      const land = nodes[nodes.length - 1]?.nextElementSibling;
      if (land) {
        const c = document.createRange();
        c.selectNodeContents(land);
        c.collapse(true);
        s.removeAllRanges();
        s.addRange(c);
        saveRange();
      }
      prepare();
      changed();
    }

    // 저장된 HTML 을 편집기에 넣을 때: 블록은 통째로 다루고, 설명(캡션)칸만 글쓰기 가능하게
    function prepare() {
      body.querySelectorAll("figure.embed").forEach((f) => { if (!f.querySelector("iframe, img")) f.remove(); });   // 속이 빈 영상·쿠팡 박스 정리
      body.querySelectorAll("figure, a.link-card").forEach((f) => f.setAttribute("contenteditable", "false"));
      sizeCoupang(body);
      body.querySelectorAll("figure.img, figure.gallery, figure.media, figure.embed").forEach((f) => {
        if (!f.querySelector(":scope > figcaption")) f.append(document.createElement("figcaption"));
      });
      body.querySelectorAll("figure > figcaption").forEach((c) => {
        c.setAttribute("contenteditable", "true");
        c.dataset.placeholder = "설명 쓰기 (선택)";
      });
      body.querySelectorAll("details.toggle").forEach((d) => (d.open = true));
      // 단 나누기: 빈 칸에도 커서를 둘 수 있게 빈 줄을 하나씩
      body.querySelectorAll(".cols > .col").forEach((c) => { if (!c.firstElementChild && !c.textContent.trim()) c.innerHTML = "<p><br></p>"; });
    }

    // ---------- 바뀔 때마다 ----------
    let changeTimer = null;
    function changed() {
      updateCount();
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => opts.onChange && opts.onChange(), 400);
    }
    function stats() {
      const chars = (body.textContent || "").replace(/\s/g, "").length;
      return { chars, minutes: Math.max(1, Math.round(chars / 500)) };   // 한국어는 1분에 약 500자
    }
    function updateCount() {
      const { chars, minutes } = stats();
      root.querySelector("[data-count]").textContent = `글자 ${chars.toLocaleString()}자 / 읽는 시간 약 ${minutes}분`;
    }
    function note(text) { root.querySelector("[data-note]").textContent = text; }

    // ---------- 버튼 상태 (굵게 중이면 굵게 버튼에 불 켜기) ----------
    function updateState() {
      for (const c of ["bold", "italic", "underline", "strikeThrough", "justifyLeft", "justifyCenter", "justifyRight", "insertUnorderedList", "insertOrderedList"]) {
        const b = root.querySelector(`[data-cmd="${c}"]`);
        let on = false;
        try { on = document.queryCommandState(c); } catch {}
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on);
      }
      const v = (document.queryCommandValue("formatBlock") || "p").toLowerCase().replace(/[<>]/g, "");
      blockSel.value = ["h2", "h3", "h4", "blockquote", "pre"].includes(v) ? v : "p";
      showContext();
    }

    // ---------- 색 고르기 작은 창 ----------
    function palette(button, list, onPick) {
      root.querySelector(".re-pop")?.remove();
      const pop = document.createElement("div");
      pop.className = "re-pop";
      pop.setAttribute("role", "dialog");
      pop.innerHTML = list.map(([name, v]) =>
        `<button type="button" class="swatch${v ? "" : " none"}" data-v="${esc(v)}" title="${esc(name)}" aria-label="${esc(name)}" style="${v ? `--sw: ${esc(v)}` : ""}"></button>`).join("");
      root.querySelector(".re-toolbar").append(pop);
      pop.style.left = button.offsetLeft + "px";
      pop.style.top = button.offsetTop + button.offsetHeight + 6 + "px";
      pop.addEventListener("mousedown", (e) => e.preventDefault());
      pop.addEventListener("click", (e) => {
        const s = e.target.closest("[data-v]");
        if (!s) return;
        onPick(s.dataset.v);
        pop.remove();
      });
      setTimeout(() => document.addEventListener("mousedown", function off(e) {
        if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener("mousedown", off); }
      }), 0);
      pop.querySelector("button").focus();
    }

    // ---------- 도구 버튼 동작 ----------
    const actions = {
      undo: () => exec("undo"),
      redo: () => exec("redo"),
      bold: () => exec("bold"), italic: () => exec("italic"), underline: () => exec("underline"),
      strikeThrough: () => exec("strikeThrough"),
      justifyLeft: () => exec("justifyLeft"), justifyCenter: () => exec("justifyCenter"), justifyRight: () => exec("justifyRight"),
      insertUnorderedList: () => exec("insertUnorderedList"), insertOrderedList: () => exec("insertOrderedList"),
      insertHorizontalRule: () => { exec("insertHorizontalRule"); },
      removeFormat: () => { exec("removeFormat"); exec("unlink"); },
      code: () => {
        restoreRange();
        const t = getSelection().toString() || "코드";
        exec("insertHTML", `<code>${esc(t)}</code>&#8203;`);
      },
      color: (b) => palette(b, COLORS, (v) => exec("foreColor", v || "#f3e9dc")),
      highlight: (b) => palette(b, HIGHLIGHTS, (v) => exec("hiliteColor", v || "transparent")),
      link: async () => {
        saveRange();
        const text = saved ? saved.toString() : "";
        const url = await ask({ title: "링크 걸기", hint: "주소를 붙여넣으세요. 글자를 먼저 고르고 누르면 그 글자에 링크가 걸려요.", placeholder: "https://",
          check: (v) => (/^(https?:\/\/|mailto:|#|\/)/i.test(v) ? "" : "https:// 로 시작하는 주소를 넣어 주세요") });
        if (!url) return restoreRange();
        if (text) exec("createLink", url);
        else exec("insertHTML", `<a href="${esc(url)}">${esc(url)}</a>&nbsp;`);
      },
      image: async () => {
        // 여러 장 고르기 (2026-12-02): 누른 순서대로 사진이 한 장씩 차례로 들어가요 (한 칸에 모으려면 "갤러리")
        saveRange();
        const list = await opts.pick("image", true);
        if (list && list.length) {
          insertBlock(list.map(mediaHTML).join(""));
          if (list.length > 1) note(`사진 ${list.length}장을 넣었어요`);
        } else restoreRange();
      },
      gallery: async () => {
        saveRange();
        const list = await opts.pick("image", true);
        if (list && list.length) insertBlock(list.length === 1 ? mediaHTML(list[0]) : galleryHTML(list));
      },
      media: async () => {
        saveRange();
        const how = await askMedia();
        if (how?.url) { insertBlock(embedHTML(parseEmbed(how.url))); return; }
        if (how?.pick) {
          const m = await opts.pick("av");
          if (m) { insertBlock(mediaHTML(m)); return; }
        }
        restoreRange();
      },
      file: async () => {
        // 고르기 창에서 PDF 를 올리거나 고르면 → 내려받기 카드 (카드 이름은 "이름 바꾸기"로 고쳐요)
        saveRange();
        const m = await opts.pick("doc");
        if (m) { insertBlock(fileHTML(m)); note("파일 받기 카드를 넣었어요. 카드를 누르면 이름을 바꿀 수 있어요"); }
        else restoreRange();
      },
      embed: async () => {
        saveRange();
        const code = await ask({ title: "HTML 코드 넣기", multiline: true,
          hint: "HTML 코드를 통째로 붙여넣으세요. 예) 쿠팡 파트너스 <b>링크 생성</b> 화면의 <b>iframe 탭·HTML 탭</b> 코드, 유튜브·스포티파이 <b>퍼가기</b> 코드.<br>스크립트처럼 위험한 부분은 안전을 위해 빠져요. 주소(링크)는 <b>링크 카드</b> 버튼에 넣어요.",
          placeholder: "<iframe src=\"…\"></iframe>", check: (v) => htmlCodeBlock(v).err || "" });
        if (!code) return restoreRange();
        const r = htmlCodeBlock(code);
        insertBlock(r.html);
        if (r.note) note(r.note);
      },
      card: async () => {
        saveRange();
        const url = await ask({ title: "링크 카드",
          hint: "외부 링크를 넣으면 누르면 그 링크로 넘어가는 박스를 만들어요.<br>· 유튜브·스포티파이·사운드클라우드·비메오·인스타그램 → <b>플레이어(iframe) 박스</b><br>· 그 밖의 사이트 → 제목·설명·대표 사진을 가져와 <b>사진 카드</b><br>· 쿠팡 짧은 주소(link.coupang.com/a/…) → 상품 이름·사진을 직접 넣는 카드",
          placeholder: "https://",
          check: (v) => parseCoupang(v)?.kind === "link" || parseEmbed(v) ? ""
            : /^\s*</.test(v) ? CODE_TO_HTML
            : isCoupangConsole(v) ? "이건 파트너스 관리 화면 주소예요. \"링크 생성\"으로 받은 link.coupang.com/a/… 주소를 넣어 주세요"
            : /^https?:\/\/(www\.)?coupang\.com\//i.test(v) ? "쿠팡은 \"링크 생성\"으로 받은 link.coupang.com/a/… 주소여야 수수료가 쌓여요"
            : /^https?:\/\/\S+$/i.test(v) ? "" : "https:// 로 시작하는 주소를 넣어 주세요" });
        if (!url) return restoreRange();
        // 플레이어가 되는 주소(유튜브·스포티파이·사운드클라우드·비메오·인스타그램) → iframe 박스
        const emb = parseEmbed(url);
        if (emb) { insertBlock(embedHTML(emb)); note("플레이어 박스를 넣었어요"); return; }
        // 입력 창 없이 바로 카드 (2026-12-02 사용자 요청): 사이트가 보내는 og 태그(제목·설명·사진)로 만들고,
        // 못 가져오면 주소 이름만 있는 기본 카드. 내용은 나중에 "카드 고치기"로 바꿀 수 있어요.
        // 네이버 쇼핑 커넥트(brandconnect.naver.com/affiliates/…): 빈 페이지라 정보가 없고, 열면 클릭이 잡혀요 → 열지 않고 기본 카드
        if (/^https:\/\/brandconnect\.naver\.com\/affiliates\//i.test(url)) {
          insertBlock(linkCardHTML({ url, title: "네이버 쇼핑에서 상품 보기", site: "네이버 쇼핑" }));
          note("네이버 쇼핑 카드를 넣었어요 · 사진·상품명은 \"카드 고치기\"로 바꿀 수 있어요");
          return;
        }
        // 쿠팡 짧은 주소: 서버가 열면 그것만으로 클릭이 잡혀(부정 클릭) + 쿠팡이 로봇을 막아요(403) → 열지 않고 기본 카드
        if (parseCoupang(url)?.kind === "link") {
          insertBlock(linkCardHTML({ url, title: "쿠팡에서 상품 보기", site: "쿠팡" }));
          note("쿠팡 카드를 넣었어요 · 블로그에 파트너스 안내 문구가 자동으로 붙어요 · 사진·이름은 \"카드 고치기\"로 바꿀 수 있어요");
          return;
        }
        note("링크 정보를 가져오는 중…");
        let info = {};
        try { info = (await opts.linkPreview(url)) || {}; } catch { info = {}; }
        insertBlock(linkCardHTML({ ...info, url }));
        note(info.title || info.image ? "카드를 넣었어요 · 카드를 고르고 \"카드 고치기\"로 내용을 바꿀 수 있어요"
          : "이 사이트는 정보를 주지 않아서 기본 카드로 넣었어요 · \"카드 고치기\"로 제목·사진을 넣을 수 있어요");
      },
      coupang: async () => {
        saveRange();
        const p = await askCoupang(opts.coupangSearch);
        if (!p) return restoreRange();
        insertBlock(linkCardHTML({ url: p.url, title: p.name, description: p.rocket ? "로켓배송" : "", site: "쿠팡", image: p.image }));
        note("쿠팡 상품 박스를 넣었어요 · 블로그에 파트너스 안내 문구가 자동으로 붙어요");
      },
      table: () => {
        const cells = (tag, n) => Array.from({ length: n }, () => `<${tag}><br></${tag}>`).join("");
        insertBlock(`<table><thead><tr>${cells("th", 3)}</tr></thead><tbody><tr>${cells("td", 3)}</tr><tr>${cells("td", 3)}</tr></tbody></table>`);
      },
      callout: () => insertBlock(`<div class="callout"><p>강조하고 싶은 내용을 쓰세요</p></div>`),
      toggle: () => insertBlock(`<details class="toggle"><summary>제목 (누르면 펼쳐져요)</summary><p>펼치면 보이는 내용</p></details>`),
      quote: () => insertBlock(`<blockquote><p>인용할 문장</p><cite>출처</cite></blockquote>`),
      layout: async (b) => {
        saveRange();
        const n = await pickLayout(b);
        if (!n) return restoreRange();
        // 단 안에서 누르면 단 안에 단을 만들지 않고 그 단 바로 아래에 넣어요
        const s = getSelection();
        const inLay = s.anchorNode && inBody(s.anchorNode) && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode).closest(".cols");
        if (inLay) { const r = document.createRange(); r.setStartAfter(topBlock(inLay)); r.collapse(true); saved = r; }
        const before = new Set(body.querySelectorAll(".cols"));
        insertBlock(layHTML(evenFracs(n)));
        // 첫 칸에 커서 → 바로 쓰기 시작
        const lay = [...body.querySelectorAll(".cols")].find((x) => !before.has(x));
        const first = lay?.querySelector(".col p");
        if (first) { const r = document.createRange(); r.selectNodeContents(first); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
        showContext();
        note(`${n}단을 넣었어요 · 칸 사이 금색 선을 끌어 너비를 바꿀 수 있어요`);
      },
    };

    // 버튼을 눌러도 커서(글자 선택)가 사라지지 않게
    root.querySelector(".re-toolbar").addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) e.preventDefault();
    });
    root.querySelector(".re-toolbar").addEventListener("click", (e) => {
      const b = e.target.closest("[data-cmd]");
      if (b) actions[b.dataset.cmd](b);
    });
    blockSel.addEventListener("change", () => {
      exec("formatBlock", blockSel.value);
      if (/^h[234]$/.test(blockSel.value)) cleanHeadings();
    });
    // [제목 모양 지키기] (2026-12-08 사용자: 글을 골라 제목으로 바꿔도 반응이 없어요)
    //   본문 글자에 크기(span style="font-size")가 걸려 있으면 브라우저가 제목으로 바꾸면서
    //   그 크기에 "font-weight: normal" 까지 붙여 원래 모양을 지켜 버려요 → 제목이 돼도 본문과 똑같이 보였어요
    //   → 고른 범위에 걸친 제목 안의 글자 크기·굵기 설정을 지워 제목 모양이 그대로 보이게 해요
    function cleanHeadings() {
      const s = getSelection();
      if (!s.rangeCount) return;
      const r = s.getRangeAt(0);
      let touched = false;
      const hit = [...body.querySelectorAll("h2, h3, h4")].filter((h) => r.intersectsNode(h));
      for (const h of hit) {
        for (const el of h.querySelectorAll("[style]")) {
          el.style.removeProperty("font-size");
          el.style.removeProperty("font-weight");
          if (!el.getAttribute("style").trim()) el.removeAttribute("style");
          touched = true;
        }
        for (const el of h.querySelectorAll("span:not([class]):not([style])")) el.replaceWith(...el.childNodes);   // 빈 껍데기 span 풀기
        for (const el of h.querySelectorAll("font[size]")) el.removeAttribute("size");
      }
      if (!touched) return;
      // span 을 풀면 고른 범위가 흐트러질 수 있어서, 바꾼 제목들 전체를 다시 골라 둬요
      const nr = document.createRange();
      nr.setStart(hit[0], 0);
      nr.setEnd(hit[hit.length - 1], hit[hit.length - 1].childNodes.length);
      s.removeAllRanges();
      s.addRange(nr);
      saveRange();
      changed();
    }
    sizeSel.addEventListener("change", () => exec("fontSize", sizeSel.value));

    // ---------- 고른 블록 전용 도구 (사진 크기, 표 줄 추가 등) ----------
    const topBlock = (el) => { while (el && el.parentNode !== body) el = el.parentNode; return el; };
    // 블록 한 덩어리: 단의 칸(.col) 안이면 그 칸 바로 아래 덩어리, 아니면 본문 바로 아래 덩어리
    //   (칸 안 사진을 지우거나 옮길 때 단 전체가 움직이지 않게)
    function unitOf(el) {
      const col = el && !el.matches?.(".cols") && el.closest?.(".col");
      if (!col) return topBlock(el);
      while (el && el.parentNode !== col) el = el.parentNode;
      return el;
    }
    const cbtn = (act, label, on = false) => `<button type="button" class="re-btn text${on ? " on" : ""}" data-act="${act}">${label}</button>`;

    // 사진 편집은 원본 파일에 덮어써요(2026-12-23) → 주소가 같아서 브라우저가 예전 그림을 보여 줘요
    //   본문에서 그 사진을 쓰는 곳 모두 뒤에 ?v=시각 을 붙여 새로 받게 해요. 저장할 때(getHTML)는 떼어 내요
    function refreshPhoto(p) {
      const want = rootPath(p), v = "?v=" + Date.now();
      body.querySelectorAll("img").forEach((i) => { if ((i.getAttribute("src") || "").split("?")[0] === want) i.setAttribute("src", want + v); });
    }

    function selectBlock(el) {
      body.querySelectorAll(".is-selected").forEach((x) => x.classList.remove("is-selected"));
      body.querySelectorAll(".img-picked").forEach((x) => x.classList.remove("img-picked"));
      selectedBlock = el;
      if (!el || !pickedImg || !el.contains(pickedImg)) pickedImg = null;   // 고른 갤러리 밖이면 사진 고르기도 풀어요
      if (el) {
        el.classList.add("is-selected");
        pickedImg?.classList.add("img-picked");
        // 블록을 고르면 키보드(Ctrl+X 등)가 편집기로 오게
        if (document.activeElement !== body) body.focus({ preventScroll: true });
      }
      showContext();
    }

    // 블록(영상·사진·카드) 바로 아래 줄 맨 앞에 커서를 둬요. 아래가 글줄이 아니면 빈 줄을 새로 만들어요
    //   (2026-12-03) 블록은 글을 쓸 수 없는 칸이라, 블록이나 그 옆을 누르면 커서가 갈 곳이 없어서
    //   글자·한글이 아무 데도 안 들어갔어요 → 이 함수로 커서를 아래 줄로 보내요
    //   before: true 면 블록 바로 위 줄 끝으로 (블록 위 빈 곳을 눌렀을 때)
    function caretAfter(block, before = false) {
      const u = unitOf(block);
      let line = before ? u.previousElementSibling : u.nextElementSibling;
      if (!line || !line.matches("p, h2, h3, h4")) {
        snapshot();
        line = Object.assign(document.createElement("p"), { innerHTML: "<br>" });
        before ? u.before(line) : u.after(line);
        changed();
      }
      selectBlock(null);
      body.focus({ preventScroll: true });
      const r = document.createRange();
      r.selectNodeContents(line);
      r.collapse(!before);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      saveRange();
      showContext();
    }

    function showContext() {
      const s = getSelection();
      const at = s.anchorNode && inBody(s.anchorNode) ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode) : null;
      const b = selectedBlock && body.contains(selectedBlock) ? selectedBlock : null;
      const cell = at && at.closest("td, th");
      const callout = at && at.closest(".callout");
      const toggle = at && at.closest("details.toggle");
      const quote = at && at.closest("blockquote");
      const lay = at && at.closest(".cols");
      const del =(label) => `<span class="sep"></span>` + `<button type="button" class="re-btn text danger" data-act="wrap-del">${label}</button>`;
      let html = "";
      const move = cbtn("up", "위로") + cbtn("down", "아래로") + `<span class="sep"></span>` +
        cbtn("cut", "잘라내기") + cbtn("copy", "복사") + cbtn("remove", "블록 빼기") +
        `<span class="hint-keys">Ctrl+X · Ctrl+C · Ctrl+V · Alt+↑↓</span>`;
      if (b && b.matches("figure.img")) {
        const size = ["s", "m", "l", "full"].find((x) => b.classList.contains("size-" + x)) || "l";
        const align = ["left", "center", "right"].find((x) => b.classList.contains("align-" + x)) || "center";
        html = `<span class="label">사진</span>` +
          [["s", "작게"], ["m", "보통"], ["l", "크게"], ["full", "꽉 차게"]].map(([k, l]) => cbtn("size-" + k, l, size === k)).join("") +
          `<span class="sep"></span>` +
          [["left", "왼쪽"], ["center", "가운데"], ["right", "오른쪽"]].map(([k, l]) => cbtn("align-" + k, l, align === k)).join("") +
          // 사진 편집 (2026-12-23): 자르기·회전·필터·모자이크 → 새 사진으로 바꿔 끼워요 (움직이는 gif 는 빼요)
          (opts.editPhoto && !/\.gif(\?|$)/i.test(b.querySelector("img")?.getAttribute("src") || "") ? `<span class="sep"></span>` + cbtn("photo-edit", "✎ 사진 편집") : "") +
          `<span class="sep"></span>` + move;
      } else if (b && b.matches("figure.gallery")) {
        const cols = [2, 3, 4].find((n) => b.classList.contains("cols-" + n)) || 3;
        // 갤러리 사진 편집 (2026-12-23): 갤러리 안 사진 하나를 누르면 그 사진에 골드 테두리 + "이 사진 편집"
        const galEdit = !opts.editPhoto ? "" : `<span class="sep"></span>` + (pickedImg && !/\.gif(\?|$)/i.test(pickedImg.getAttribute("src") || "")
          ? cbtn("gal-photo-edit", "✎ 이 사진 편집")
          : `<span class="hint-keys">편집할 사진을 눌러 골라요</span>`);
        html = `<span class="label">갤러리</span>` + [2, 3, 4].map((n) => cbtn("cols-" + n, n + "열", cols === n)).join("") +
          cbtn("add-images", "사진 더하기") + galEdit + `<span class="sep"></span>` + move;
      } else if (b) {
        const name = b.matches("a.link-card") ? "링크 카드" : b.matches("figure.file") ? "파일 받기" : b.matches("figure.embed") ? "임베드" : "영상·음악";
        html = `<span class="label">${name}</span>` + (b.matches("a.link-card") ? cbtn("card-edit", "카드 고치기") + `<span class="sep"></span>`
          : b.matches("figure.file") ? cbtn("file-name", "이름 바꾸기") + `<span class="sep"></span>` : "") + move;
      } else if (cell) {
        html = `<span class="label">표</span>` + cbtn("row-add", "줄 추가") + cbtn("col-add", "칸 추가") +
          cbtn("row-del", "줄 빼기") + cbtn("col-del", "칸 빼기") + del("표 삭제");
      } else if (callout) {
        const kind = callout.classList.contains("tip") ? "tip" : callout.classList.contains("warn") ? "warn" : "info";
        html = `<span class="label">강조 상자</span>` + cbtn("callout-info", "정보", kind === "info") + cbtn("callout-tip", "팁", kind === "tip") +
          cbtn("callout-warn", "주의", kind === "warn") + `<span class="sep"></span>` + cbtn("unwrap", "상자만 풀기") + del("상자 삭제");
      } else if (toggle) {
        html = `<span class="label">접는 글</span>` + cbtn("unwrap", "접는 글만 풀기") + del("접는 글 삭제");
      } else if (quote) {
        html = `<span class="label">인용·출처</span>` + cbtn("unwrap", "인용만 풀기") + del("인용 삭제");
      } else if (lay) {
        const n = lay.querySelectorAll(":scope > .col").length;
        html = `<span class="label">${n}단</span>` + cbtn("lay-2", "2단", n === 2) + cbtn("lay-3", "3단", n === 3) +
          cbtn("lay-even", "같은 폭으로") + `<span class="sep"></span>` + cbtn("up", "위로") + cbtn("down", "아래로") +
          `<span class="sep"></span>` + cbtn("lay-unwrap", "단만 풀기") + del("단 삭제") +
          `<span class="hint-keys">칸 사이 금색 선을 끌어 너비 조절</span>`;
      }
      ctx.innerHTML = html;
      ctx.hidden = !html;
      // 표는 칸이 아니라 표 전체를 지우도록 (wrap-del), 줄·칸 버튼은 칸(cell)을 그대로 써요
      ctx._target = b || cell || callout || toggle || quote || lay;
      // 고른 상자의 오른쪽 위 모서리에도 "✕ 삭제" 버튼 (위 버튼 줄은 멀어서 잘 안 보여요 — 2026-12-02 사용자 요청)
      const box = b ? null : (cell && cell.closest("table")) || callout || toggle || quote || lay;
      const boxName = !box ? "" : box.matches("table") ? "표" : box.matches(".callout") ? "강조 상자" : box.matches("details") ? "접는 글" : box.matches("blockquote") ? "인용" : "단";
      placeBlockDel(box, boxName);
      drawHandles(!b && lay);
    }

    // ---------- [단 나누기] 2단·3단 + 칸 사이 선 끌어서 너비 조절 (2026-12-02) ----------
    //   저장 모양: <div class="cols" style="grid-template-columns: 60fr 40fr"><div class="col">…</div>…</div>
    //   너비는 1% 단위, 한 칸은 최소 15%. 금색 선(.col-handle)은 편집 중에만 있고 저장할 때 빠져요
    const MIN_COL = 15;
    function colsOf(lay) { return [...lay.querySelectorAll(":scope > .col")]; }
    function readFracs(lay) {
      const n = colsOf(lay).length;
      const v = (lay.style.gridTemplateColumns || "").match(/\d+(?=fr)/g)?.map(Number) || [];
      if (v.length !== n) return Array.from({ length: n }, (_, i) => evenFracs(n)[i]);
      const sum = v.reduce((a, b) => a + b, 0) || 1;
      const f = v.map((x) => Math.round((x / sum) * 100));
      f[n - 1] = 100 - f.slice(0, -1).reduce((a, b) => a + b, 0);
      return f;
    }
    function evenFracs(n) { return n === 3 ? [33, 34, 33] : [50, 50]; }
    function setFracs(lay, f) { lay.style.gridTemplateColumns = f.map((x) => x + "fr").join(" "); }
    function layHTML(f) {
      return `<div class="cols" style="grid-template-columns: ${f.map((x) => x + "fr").join(" ")}">${f.map(() => `<div class="col"><p><br></p></div>`).join("")}</div>`;
    }

    var activeLay = null;   // (var: 처음 그릴 때 먼저 불려도 되게)
    function drawHandles(lay) {
      if (lay && lay === activeLay && lay.querySelector(":scope > .col-handle")) return placeHandles(lay);
      body.querySelectorAll(".col-handle").forEach((h) => h.remove());
      body.querySelectorAll(".cols.is-active").forEach((x) => x !== lay && x.classList.remove("is-active"));
      activeLay = lay || null;
      if (!lay) return;
      lay.classList.add("is-active");
      for (let i = 0; i < colsOf(lay).length - 1; i++) {
        const h = document.createElement("span");
        h.className = "col-handle";
        h.contentEditable = "false";
        h.dataset.i = i;
        h.title = "끌어서 칸 너비 조절 · 숫자를 더블클릭하면 직접 입력";
        lay.append(h);
      }
      placeHandles(lay);
    }
    // 선 위치·비율 글자만 다시 맞추기 (끄는 중에도 같은 선을 계속 잡고 있게)
    function placeHandles(lay) {
      const cols = colsOf(lay);
      const f = readFracs(lay);
      const box = lay.getBoundingClientRect();
      lay.querySelectorAll(":scope > .col-handle").forEach((h) => {
        const i = Number(h.dataset.i);
        const a = cols[i]?.getBoundingClientRect(), b2 = cols[i + 1]?.getBoundingClientRect();
        if (!a || !b2) return;
        h.style.left = ((a.right + b2.left) / 2 - box.left) + "px";
        h.dataset.label = f.join(" : ");          // 글자는 CSS(::after)로 보여 줘요 → 글자 수 세기에 안 섞이게
      });
    }
    // 금색 선 끌기
    body.addEventListener("pointerdown", (e) => {
      const h = e.target.closest(".col-handle");
      if (!h) return;
      e.preventDefault();
      const lay = h.parentElement;
      const i = Number(h.dataset.i);
      const n = colsOf(lay).length;
      const gap = parseFloat(getComputedStyle(lay).columnGap) || 0;
      const pad = parseFloat(getComputedStyle(lay).paddingLeft) || 0;
      let f = readFracs(lay);
      let moved = false;                                          // 그냥 누르기·더블클릭은 끌기로 치지 않아요
      h.setPointerCapture(e.pointerId);
      lay.classList.add("is-dragging");
      const startX = e.clientX;
      const move = (ev) => {
        if (!moved) {
          if (Math.abs(ev.clientX - startX) < 4) return;             // 살짝 흔들린 건 끌기가 아니에요 (누르기만 해도 1% 바뀌던 것 막기)
          snapshot(); moved = true;
        }
        const box = lay.getBoundingClientRect();
        const inner = box.width - pad * 2;
        const avail = inner - gap * (n - 1);
        const x = ev.clientX - box.left - pad - i * gap - gap / 2;              // 선 i 의 위치 → 앞 칸들 너비 합
        const before = f.slice(0, i).reduce((a, b) => a + b, 0);
        const pair = f[i] + f[i + 1];
        let left = Math.round((x / avail) * 100) - before;
        left = Math.max(MIN_COL, Math.min(pair - MIN_COL, left));
        f = [...f.slice(0, i), left, pair - left, ...f.slice(i + 2)];
        setFracs(lay, f);
        placeHandles(lay);
      };
      const up = () => {
        h.removeEventListener("pointermove", move);
        lay.classList.remove("is-dragging");
        if (!moved) return;
        changed();
        note(`칸 너비 ${f.join(" : ")}`);
      };
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up, { once: true });
      h.addEventListener("pointercancel", up, { once: true });
    });
    window.addEventListener("resize", () => activeLay && body.contains(activeLay) && placeHandles(activeLay));

    // 비율 숫자 더블클릭 → 직접 입력 (예: "50 : 35 : 15", "60 40", "6:4" 처럼 써도 돼요. 합이 100이 아니면 비율대로 맞춰요)
    body.addEventListener("dblclick", (e) => {
      const h = e.target.closest(".col-handle");
      if (!h) return;
      e.preventDefault();
      editFracs(h.parentElement, h);
    });
    function editFracs(lay, h) {
      const n = colsOf(lay).length;
      const inp = document.createElement("input");
      inp.className = "lay-input";
      inp.value = readFracs(lay).join(" : ");
      inp.setAttribute("aria-label", "칸 너비 비율 입력");
      inp.title = `숫자 ${n}개 · Enter 적용 · Esc 취소`;
      const follow = () => {                       // 화면을 스크롤해도 숫자 자리를 따라가요
        const rr = h.getBoundingClientRect();
        inp.style.left = rr.left + rr.width / 2 + "px";
        inp.style.top = rr.top + "px";
      };
      follow();
      window.addEventListener("scroll", follow, true);
      document.body.append(inp);
      inp.focus();
      inp.select();
      note(`비율을 입력하고 Enter (예: ${n === 3 ? "50 : 30 : 20" : "60 : 40"}) · Esc 는 취소`);
      // 입력이 끝나면 커서를 원래 자리(없으면 그 단 첫 칸)로 돌려놓아요 → 단 선택·금색 선이 그대로 남아요
      const sel = getSelection();
      const back = sel.rangeCount && lay.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
      let closed = false;
      const close = (restore = true) => {          // 다른 곳을 눌러 닫힐 때(restore=false)는 누른 곳을 그대로 둬요
        if (closed) return;
        closed = true;
        inp.remove();
        window.removeEventListener("scroll", follow, true);
        if (!restore || !body.contains(lay)) return;
        body.focus({ preventScroll: true });
        let r = back;
        if (!r || !lay.contains(r.startContainer)) {
          r = document.createRange();
          r.selectNodeContents(lay.querySelector(":scope > .col > :last-child") || lay.querySelector(":scope > .col"));
          r.collapse(false);
        }
        sel.removeAllRanges(); sel.addRange(r);
        showContext();
      };
      const apply = (fromBlur) => {
        if (closed) return;
        const v = (inp.value.match(/\d+(\.\d+)?/g) || []).map(Number);
        const sum = v.reduce((a, b) => a + b, 0);
        let err = v.length !== n ? `숫자 ${n}개를 넣어 주세요 (예: ${n === 3 ? "50 : 30 : 20" : "60 : 40"})` : !sum ? "0 보다 큰 숫자를 넣어 주세요" : "";
        let p = [];
        if (!err) {
          p = v.map((x) => Math.round((x / sum) * 100));
          p[n - 1] = 100 - p.slice(0, -1).reduce((a, b) => a + b, 0);
          if (p.some((x) => x < MIN_COL)) err = `한 칸은 ${MIN_COL}% 보다 좁게 할 수 없어요`;
        }
        if (err) {
          note(err);
          if (fromBlur) close(false); else { inp.classList.add("bad"); inp.focus(); }
          return;
        }
        close(!fromBlur);
        snapshot();
        setFracs(lay, p);
        placeHandles(lay);
        changed();
        note(`칸 너비 ${p.join(" : ")}` + (Math.round(sum) !== 100 ? " (합이 100이 되게 맞췄어요)" : ""));
      };
      inp.addEventListener("input", () => inp.classList.remove("bad"));
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); apply(false); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); note(""); }
      });
      inp.addEventListener("blur", () => apply(true));
    }

    // 단 나누기 버튼 → 2단·3단 고르는 작은 목록
    function pickLayout(anchor) {
      return new Promise((resolve) => {
        const m = document.createElement("div");
        m.className = "lay-menu";
        const shape = (f) => `<span class="lay-shape" style="grid-template-columns:${f.map((x) => x + "fr").join(" ")}">${f.map(() => "<i></i>").join("")}</span>`;
        m.innerHTML = `<p class="lay-head">단 나누기</p>
          <button type="button" data-n="2">${shape([50, 50])}<span>2단<small>칸 사이 선을 끌어 너비 조절</small></span></button>
          <button type="button" data-n="3">${shape([33, 34, 33])}<span>3단<small>선 두 개를 끌어 너비 조절</small></span></button>`;
        document.body.append(m);
        const r = anchor.getBoundingClientRect();
        m.style.left = r.left + window.scrollX + "px";
        m.style.top = r.bottom + window.scrollY + 6 + "px";
        const done = (v) => { m.remove(); document.removeEventListener("mousedown", outside, true); document.removeEventListener("keydown", esc, true); resolve(v); };
        const outside = (e) => { if (!m.contains(e.target)) done(null); };
        const esc = (e) => { if (e.key === "Escape") { e.preventDefault(); done(null); } };
        m.addEventListener("mousedown", (e) => e.preventDefault());
        m.addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (b) done(Number(b.dataset.n)); });
        setTimeout(() => { document.addEventListener("mousedown", outside, true); document.addEventListener("keydown", esc, true); });
      });
    }

    // ---------- 상자 통째로 지우기 (표·강조 상자·접는 글·인용·단) ----------
    function deleteBox(box) {
      if (!box || !body.contains(box)) return;
      snapshot();
      const next = box.nextElementSibling || box.previousElementSibling;
      box.remove();
      if (!body.firstElementChild) body.innerHTML = "<p><br></p>";
      const r = document.createRange();
      r.selectNodeContents(next && body.contains(next) ? next : body.firstElementChild);
      r.collapse(true);
      getSelection().removeAllRanges(); getSelection().addRange(r);
      changed(); showContext();
      note("지웠어요 · Ctrl+Z 로 되돌릴 수 있어요");
    }
    // 고른 상자 모서리의 "✕ 삭제" 버튼 (편집기 밖 레이어에 하나만 두고 자리만 옮겨요 → 글에는 안 섞여요)
    var blockDel = Object.assign(document.createElement("button"), { type: "button", className: "block-del", hidden: true });   // var: 먼저 불려도 되게
    root.append(blockDel);
    var delBox = null;
    var delHold = false;   // 방금 지웠으면 다음 클릭·키 입력 전까지 버튼을 숨겨요 (두 번 눌러 옆 상자까지 지워지지 않게)
    function placeBlockDel(box, name) {
      if (!blockDel) return;
      if (delBox && delBox !== box) delBox.classList.remove("del-preview");
      delBox = box && body.contains(box) && !delHold ? box : null;
      blockDel.hidden = !delBox;
      if (!delBox) return;
      blockDel.textContent = `✕ ${name} 삭제`;
      blockDel.setAttribute("aria-label", `${name} 통째로 삭제 (Ctrl+Z 로 되돌리기)`);
      const r = delBox.getBoundingClientRect(), rr = root.getBoundingClientRect();
      blockDel.style.top = r.top - rr.top + "px";
      blockDel.style.left = r.right - rr.left + "px";
    }
    blockDel.addEventListener("mousedown", (e) => e.preventDefault());      // 누를 때 커서가 상자 밖으로 나가지 않게
    blockDel.addEventListener("click", () => { const b2 = delBox; delHold = true; placeBlockDel(null); deleteBox(b2); });
    ["mousedown", "keydown"].forEach((ev) => body.addEventListener(ev, () => { if (delHold) { delHold = false; setTimeout(showContext); } }));
    blockDel.addEventListener("mouseenter", () => delBox?.classList.add("del-preview"));
    blockDel.addEventListener("mouseleave", () => delBox?.classList.remove("del-preview"));
    body.addEventListener("input", () => delBox && placeBlockDel(delBox, blockDel.textContent.replace(/^✕ | 삭제$/g, "")));
    window.addEventListener("resize", () => delBox && placeBlockDel(delBox, blockDel.textContent.replace(/^✕ | 삭제$/g, "")));

    ctx.addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
    ctx.addEventListener("click", async (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      const t = ctx._target;
      if (!act || !t) return;
      const block = t.matches?.("figure, a.link-card") ? t : null;
      if (act.startsWith("size-")) { block.classList.remove("size-s", "size-m", "size-l", "size-full"); block.classList.add(act); }
      else if (act.startsWith("align-")) { block.classList.remove("align-left", "align-center", "align-right"); block.classList.add(act); }
      else if (act.startsWith("cols-")) { block.classList.remove("cols-2", "cols-3", "cols-4"); block.classList.add(act); }
      else if (act === "add-images") {
        const list = await opts.pick("image", true);
        (list || []).forEach((m) => block.querySelector(".gallery-grid").insertAdjacentHTML("beforeend", `<img src="${esc(rootPath(m.path))}" alt="" loading="lazy">`));
      }
      else if (act === "gal-photo-edit") {
        const img = pickedImg;
        if (!img || !block.contains(img)) return;
        const m = await opts.editPhoto(img.getAttribute("src"));
        if (m) refreshPhoto(m.path);
      }
      else if (act === "photo-edit") {
        const img = block.querySelector("img");
        const m = await opts.editPhoto(img.getAttribute("src"));
        if (m) refreshPhoto(m.path);                         // 원본 자리에 덮어썼어요 → 화면만 새 그림으로 (주소는 그대로)
      }
      else if (act === "file-name") {
        // 파일 받기 카드: 보이는 이름 + 받을 때 저장되는 파일 이름을 같이 바꿔요
        const a = block.querySelector("a.file-dl");
        const ext = (a.getAttribute("download").match(/\.[^.]+$/) || [".pdf"])[0];
        const v = await ask({ title: "파일 이름 바꾸기", hint: "카드에 보이는 이름이에요. 방문자가 내려받을 때도 이 이름으로 저장돼요.",
          value: block.querySelector(".file-name").textContent, check: (x) => (x.trim() ? "" : "이름을 넣어 주세요") });
        if (!v) return;
        snapshot();
        const label = v.replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 100) || "파일";
        block.querySelector(".file-name").textContent = label;
        a.setAttribute("download", label + ext);
        changed();
      }
      else if (act === "card-edit") {
        const c = await askCard(readCard(block), { pick: opts.pick });
        if (!c) return;
        snapshot();
        const tpl = document.createElement("template");
        tpl.innerHTML = linkCardHTML(c);
        const fresh = tpl.content.firstElementChild;
        block.replaceWith(fresh);
        prepare();
        selectedBlock = fresh;
        fresh.classList.add("is-selected");
      }
      else if (act === "cut") { copyBlock(block); removeBlock(block); return; }
      else if (act === "copy") { copyBlock(block); return; }
      else if (act === "up") { snapshot(); const tb = unitOf(t); tb.previousElementSibling && tb.previousElementSibling.before(tb); }
      else if (act === "down") { snapshot(); const tb = unitOf(t); tb.nextElementSibling && tb.nextElementSibling.after(tb); }
      else if (act === "remove") { removeBlock(t); return; }
      else if (act === "lay-2" || act === "lay-3" || act === "lay-even") {
        // 2단 ↔ 3단 바꾸기 (3단 → 2단이면 셋째 칸 내용을 둘째 칸 아래로 옮겨요), 같은 폭으로
        snapshot();
        const cols = colsOf(t);
        const n = act === "lay-even" ? cols.length : Number(act.slice(4));
        if (n > cols.length) t.querySelector(":scope > .col:last-of-type").after(Object.assign(document.createElement("div"), { className: "col", innerHTML: "<p><br></p>" }));
        if (n < cols.length) { const last = cols[cols.length - 1]; cols[cols.length - 2].append(...last.childNodes); last.remove(); }
        setFracs(t, evenFracs(n));
        drawHandles(null);
      }
      else if (act === "lay-unwrap") {
        // 단만 풀기: 칸 안의 내용을 차례대로 꺼내 보통 글로
        snapshot();
        const kids = colsOf(t).flatMap((c) => [...c.childNodes]);
        drawHandles(null);
        t.replaceWith(...kids);
        if (!body.firstElementChild) body.innerHTML = "<p><br></p>";
      }
      else if (act === "wrap-del") { deleteBox(t.matches("td, th") ? t.closest("table") : t); return; }
      else if (act.startsWith("callout-")) { t.classList.remove("tip", "warn"); if (act !== "callout-info") t.classList.add(act.slice(8)); }
      else if (act === "unwrap") {
        if (t.matches("blockquote")) t.querySelectorAll(":scope > cite").forEach((c) => c.replaceWith(Object.assign(document.createElement("p"), { innerHTML: c.innerHTML })));
        if (t.matches("details")) t.querySelector("summary")?.replaceWith(Object.assign(document.createElement("p"), { innerHTML: t.querySelector("summary").innerHTML }));
        t.replaceWith(...t.childNodes);
      }
      else tableAction(act, t);
      changed();
      showContext();
    });

    function tableAction(act, cell) {
      const table = cell.closest("table");
      const row = cell.parentElement;
      const idx = cell.cellIndex;
      const rows = [...table.rows];
      const empty = (tag) => Object.assign(document.createElement(tag), { innerHTML: "<br>" });
      if (act === "row-add") {
        const tr = document.createElement("tr");
        for (let i = 0; i < rows[0].cells.length; i++) tr.append(empty("td"));
        if (row.parentElement.tagName === "THEAD") table.tBodies[0].prepend(tr); else row.after(tr);
      } else if (act === "col-add") {
        rows.forEach((r) => r.cells[idx].after(empty(r.parentElement.tagName === "THEAD" ? "th" : "td")));
      } else if (act === "row-del") {
        if (row.parentElement.tagName !== "THEAD" && table.tBodies[0].rows.length > 1) row.remove();
      } else if (act === "col-del") {
        if (rows[0].cells.length > 1) rows.forEach((r) => r.cells[idx].remove());
      } else if (act === "table-del") {
        table.remove();
      }
    }

    // ---------- [블록 잘라내기·복사·붙여넣기] ----------
    //   사진·영상·링크 카드 같은 블록을 눌러 고른 뒤 Ctrl+X / Ctrl+C → 원하는 자리에서 Ctrl+V
    //   블록 내용은 따로 기억해 두고, 컴퓨터 클립보드에는 "블록 표시 글자"만 넣어 둬요
    //   → Ctrl+V 때 클립보드에 그 표시가 그대로 있으면 블록을 붙이고, 그사이 다른 글을 복사했다면 그 글을 붙여요
    //   블록 내용은 브라우저 저장소(localStorage)에 적어 둬서, 새로고침하거나 다른 글로 옮겨 가서 붙여도 돼요
    const CLIP_KEY = "by_yongbi-block-clip";
    const CLIP_MARK = "[by_yongbi 편집기 블록]";
    const getClip = () => { try { return localStorage.getItem(CLIP_KEY); } catch { return null; } };
    function blockHTML(el) {
      const c = unitOf(el).cloneNode(true);
      c.classList?.remove("is-selected");
      c.querySelectorAll?.(".img-picked").forEach((x) => x.classList.remove("img-picked"));
      [c, ...c.querySelectorAll("[contenteditable]")].forEach((x) => x.removeAttribute?.("contenteditable"));
      return c.outerHTML;
    }
    function copyBlock(el, clipboardData) {
      try { localStorage.setItem(CLIP_KEY, blockHTML(el)); } catch { /* 저장소를 못 쓰면 붙이기 안 됨 */ }
      if (clipboardData) clipboardData.setData("text/plain", CLIP_MARK);
      else navigator.clipboard?.writeText(CLIP_MARK).catch(() => {});
      note("블록을 기억했어요 — 넣을 자리를 누르고 Ctrl+V");
    }
    // [블록 되돌리기] 블록을 빼거나 옮기기 직전의 본문을 적어 둬요 → Ctrl+Z 로 되돌려요
    //   (브라우저의 기본 되돌리기는 블록 빼기·옮기기를 기억하지 못해서 따로 만들었어요)
    //   글자를 새로 쓰면(input) 그때부터는 브라우저 기본 되돌리기가 맡아요
    let blockUndo = [];
    function snapshot() {
      body.querySelectorAll(".is-selected").forEach((x) => x.classList.remove("is-selected"));
      pickedImg?.classList.remove("img-picked");
      blockUndo.push(body.innerHTML);
      if (selectedBlock) selectedBlock.classList.add("is-selected");
      pickedImg?.classList.add("img-picked");
      if (blockUndo.length > 30) blockUndo.shift();
    }
    function undoBlock() {
      body.innerHTML = blockUndo.pop();
      selectedBlock = null;
      prepare();
      changed();
      showContext();
      note("되돌렸어요");
    }
    body.addEventListener("input", () => { blockUndo = []; });

    function removeBlock(el) {
      snapshot();
      unitOf(el).remove();
      prepare();                                                // 칸이 비면 빈 줄을 다시 넣어요
      selectedBlock = null;
      changed();
      showContext();
      note("블록을 지웠어요 · Ctrl+Z 로 되돌릴 수 있어요");
    }
    // [키보드로 블록 지우기] (2026-12-02 사용자 요청: 쿠팡 박스가 지워지지 않는다)
    //   블록(사진·영상·쿠팡 박스·링크 카드)은 글자처럼 고칠 수 없게 막아 둬서, 브라우저 기본 지우기가 건너뛰어요.
    //   ① 여러 줄을 고르고(Ctrl+A 포함) Delete·Backspace → 고른 범위에 걸친 블록도 함께 지워요
    //   ② 블록 바로 아래 줄 맨 앞에서 Backspace / 바로 위 줄 끝에서 Delete → 그 블록을 먼저 골라요 (한 번 더 누르면 지워짐)
    const BLOCK = "figure, a.link-card";
    function keyDeleteBlocks(e) {
      const s = getSelection();
      if (!s.rangeCount || !inBody(s.anchorNode)) return;
      const r = s.getRangeAt(0);
      const anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentNode;
      if (anc.closest("figcaption")) return;                           // 사진 설명 칸 안에서는 글자 지우기 그대로
      const elOf = (n) => (n.nodeType === 1 ? n : n.parentNode);
      if (!r.collapsed) {
        // 단 안에서 한 칸을 넘어 다른 칸까지 고른 채 지우면 칸이 깨져요 → 막고 안내
        const sCol = elOf(r.startContainer).closest(".col"), eCol = elOf(r.endContainer).closest(".col");
        if (sCol && eCol && sCol !== eCol && sCol.parentElement === eCol.parentElement) {
          e.preventDefault();
          note("칸을 넘어서 한 번에 지울 수 없어요 · 칸마다 지우거나, 위 버튼 줄의 \"단 삭제\"를 써요");
          return;
        }
        // 걸친 블록(사진·카드) + 걸친 단(범위가 그 단 안에만 있는 게 아닐 때)을 통째로
        const blocks = [...body.querySelectorAll(BLOCK + ", .cols")]
          .filter((b) => r.intersectsNode(b) && !(b.matches(".cols") && b.contains(anc)))
          .map((b) => (b.matches(".cols") || !b.closest(".col") ? topBlock(b) : b));
        if (!blocks.length) return;
        e.preventDefault();
        snapshot();
        blocks.forEach((b) => b.remove());
        r.deleteContents();
        [...body.children].forEach((el) => { if (el.matches("p, h2, h3, h4") && !el.textContent && !el.querySelector("img, br")) el.remove(); });
        if (!body.firstElementChild) body.innerHTML = "<p><br></p>";
        prepare();
        selectedBlock = null;
        changed();
        showContext();
        note("지웠어요 · Ctrl+Z 로 되돌릴 수 있어요");
        return;
      }
      // 지금 줄: 본문 바로 아래 줄, 또는 단의 칸(.col) 바로 아래 줄
      const col = anc.closest(".col");
      const box = col || body;
      let line = anc;
      while (line && line.parentNode !== box) line = line.parentNode;
      if (!line || line === body || line.matches?.(BLOCK)) return;
      const side = document.createRange();
      side.selectNodeContents(line);
      if (e.key === "Backspace") side.setEnd(r.startContainer, r.startOffset); else side.setStart(r.endContainer, r.endOffset);
      if (side.toString() !== "" || side.cloneContents().querySelector("img, iframe")) return;   // 줄 맨 앞·끝이 아니면 그대로
      const back = e.key === "Backspace";
      const near = back ? line.previousElementSibling : line.nextElementSibling;
      // 칸의 맨 앞에서 Backspace / 맨 끝에서 Delete → 옆 칸과 합쳐지지 않게 아무것도 안 해요
      if (!near && col) { e.preventDefault(); return; }
      // 단 바로 아래 줄 맨 앞에서 Backspace (또는 위 줄 끝에서 Delete) → 단 안으로 합쳐지지 않게
      if (near?.matches(".cols")) {
        e.preventDefault();
        const empty = !line.textContent.trim() && !line.querySelector("img, iframe");
        if (empty) { snapshot(); line.remove(); changed(); }
        const target = back ? near.querySelector(":scope > .col:last-of-type") : near.querySelector(":scope > .col");
        const rr = document.createRange();
        rr.selectNodeContents((back ? target?.lastElementChild : target?.firstElementChild) || target);
        rr.collapse(!back);
        s.removeAllRanges(); s.addRange(rr);
        return;
      }
      if (!near?.matches(BLOCK)) return;
      e.preventDefault();
      selectBlock(near);
      note("블록을 골랐어요 · 한 번 더 누르면 지워져요");
    }
    function pasteBlock() {
      // 블록을 고른 상태면 그 블록 바로 뒤에, 아니면 커서 자리에
      if (selectedBlock && body.contains(selectedBlock)) {
        const r = document.createRange();
        r.setStartAfter(unitOf(selectedBlock));
        r.collapse(true);
        saved = r;
        selectBlock(null);
      } else saveRange();
      // 저장해 둔 블록도 한 번 더 안전 검사를 거쳐서 넣어요
      insertBlock(Sanitize.clean(getClip() || ""));
      note("블록을 붙였어요");
    }
    body.addEventListener("copy", (e) => {
      if (!selectedBlock || e.target.closest?.("figcaption")) return;
      e.preventDefault();
      copyBlock(selectedBlock, e.clipboardData);
    });
    body.addEventListener("cut", (e) => {
      if (!selectedBlock || e.target.closest?.("figcaption")) return;
      e.preventDefault();
      copyBlock(selectedBlock, e.clipboardData);
      removeBlock(selectedBlock);
    });

    // ---------- 클릭·키보드 ----------
    body.addEventListener("click", (e) => {
      const b = e.target.closest("figure, a.link-card");
      pickedImg = e.target.matches?.("figure.gallery .gallery-grid img") ? e.target : null;
      if (b && !e.target.closest("figcaption")) { e.preventDefault(); selectBlock(b); }
      else selectBlock(null);
      if (e.target.closest("summary")) e.preventDefault();   // 편집 중엔 접는 글이 접히지 않게
    });
    // 블록 옆·아래·위 빈 곳(본문 여백)을 누르면: 브라우저는 커서를 둘 곳을 못 찾아요 → 그 블록 아래(위) 줄로
    //   (2026-12-03 추가) 본문이 영상 하나뿐일 때 영상 아래 까만 빈 곳을 눌러도 커서가 안 생기던 것까지
    body.addEventListener("mousedown", (e) => {
      if (e.target !== body || e.button !== 0) return;
      const kids = [...body.children].filter((c) => !c.matches(".col-handle, .block-del"));
      if (!kids.length) return;
      const y = e.clientY;
      // 누른 높이에 있는 줄 → 없으면 맨 아래보다 아래면 마지막 줄, 맨 위보다 위면 첫 줄
      let row = kids.find((c) => { const r = c.getBoundingClientRect(); return y >= r.top && y <= r.bottom; });
      let before = false;
      if (!row) {
        const last = kids[kids.length - 1], first = kids[0];
        if (y > last.getBoundingClientRect().bottom) row = last;
        else if (y < first.getBoundingClientRect().top) { row = first; before = true; }
        else row = kids.find((c) => c.getBoundingClientRect().top > y)?.previousElementSibling;   // 두 줄 사이 틈
      }
      if (!row?.matches(BLOCK)) return;
      e.preventDefault();
      caretAfter(row, before);
    });
    body.addEventListener("keydown", (e) => {
      // 블록을 고른 채(또는 커서가 블록 위에 있는 채) 글자·한글·Enter 를 치면 → 블록 아래 줄로 가서 거기에 써요
      if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === "Process" || e.key === "Enter" || e.keyCode === 229)
          && !e.target.closest?.("figcaption")) {
        const s = getSelection();
        const n = s.anchorNode && inBody(s.anchorNode) ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode) : null;
        const blk = (selectedBlock && body.contains(selectedBlock) && selectedBlock) || (n && !n.closest("figcaption") && n.closest(BLOCK));
        if (blk) {
          caretAfter(blk);
          if (e.key === "Enter") e.preventDefault();             // 이미 아래 줄에 와 있으니 줄을 또 바꾸지 않아요
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); actions.link(); }
      // Ctrl+Z: 방금 블록을 빼거나 옮겼으면 그걸 되돌려요 (아니면 브라우저 기본 되돌리기)
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && blockUndo.length) {
        e.preventDefault();
        undoBlock();
        return;
      }
      // Alt + ↑ / ↓ : 고른 블록을 위·아래로 옮기기
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && selectedBlock && !e.target.closest?.("figcaption")) {
        e.preventDefault();
        snapshot();
        const tb = unitOf(selectedBlock);
        if (e.key === "ArrowUp") tb.previousElementSibling?.before(tb); else tb.nextElementSibling?.after(tb);
        tb.scrollIntoView({ block: "nearest" });
        changed();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedBlock && !e.target.closest?.("figcaption")) { e.preventDefault(); removeBlock(selectedBlock); return; }
        keyDeleteBlocks(e);
      }
    });
    body.addEventListener("input", changed);
    document.addEventListener("selectionchange", () => {
      if (inBody(getSelection().anchorNode)) { saveRange(); updateState(); }
    });

    // ---------- 붙여넣기 · 끌어다 놓기 ----------
    async function insertUploaded(files) {
      note("올리는 중…");
      const items = (await opts.upload(files)).filter(Boolean);
      const images = items.filter((m) => m.kind === "image");
      const others = items.filter((m) => m.kind !== "image");
      if (images.length > 1) insertBlock(galleryHTML(images));
      else if (images.length) insertBlock(mediaHTML(images[0]));
      others.forEach((m) => insertBlock(mediaHTML(m)));
      note(items.length ? `${items.length}개 올렸어요` : "");
    }

    body.addEventListener("paste", (e) => {
      if (e.target.closest?.("figcaption")) {                       // 설명칸엔 글자만
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        return;
      }
      // 편집기에서 잘라내거나 복사한 블록 붙이기
      if (e.clipboardData.getData("text/plain").trim() === CLIP_MARK) {
        e.preventDefault();
        if (getClip()) pasteBlock(); else note("붙일 블록이 없어요 — 블록을 다시 잘라내거나 복사해 주세요");
        return;
      }
      const files = [...e.clipboardData.files].filter((f) => /^(image|video|audio)\//.test(f.type));
      if (files.length) { e.preventDefault(); saveRange(); insertUploaded(files); return; }
      const text = e.clipboardData.getData("text/plain").trim();
      const emb = /^\S+$/.test(text) && parseEmbed(text);
      if (emb) { e.preventDefault(); saveRange(); insertBlock(embedHTML(emb)); return; }
      const html = e.clipboardData.getData("text/html");
      if (html) {                                                    // 다른 곳에서 복사한 글: 모양은 빼고 구조만
        e.preventDefault();
        document.execCommand("insertHTML", false, Sanitize.clean(html, { plain: true }));
        prepare();
        changed();
      }
    });

    body.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); root.classList.add("dropping"); } });
    body.addEventListener("dragleave", () => root.classList.remove("dropping"));
    body.addEventListener("drop", (e) => {
      root.classList.remove("dropping");
      const files = [...e.dataTransfer.files];
      if (!files.length) return;
      e.preventDefault();
      const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
      if (r && inBody(r.startContainer)) saved = r;
      insertUploaded(files);
    });

    // ---------- 내용 넣고 빼기 ----------
    function setHTML(html) {
      body.innerHTML = Sanitize.clean(html) || "<p><br></p>";
      prepare();
      updateCount();
    }

    function getHTML() {
      const clone = body.cloneNode(true);
      clone.querySelectorAll("[contenteditable]").forEach((x) => x.removeAttribute("contenteditable"));
      clone.querySelectorAll("[data-placeholder]").forEach((x) => x.removeAttribute("data-placeholder"));
      clone.querySelectorAll(".is-selected").forEach((x) => x.classList.remove("is-selected"));
      clone.querySelectorAll(".img-picked").forEach((x) => x.classList.remove("img-picked"));
      clone.querySelectorAll('img[src*="?v="]').forEach((i) => i.setAttribute("src", i.getAttribute("src").replace(/\?v=\d+$/, "")));
      clone.querySelectorAll(".col-handle").forEach((x) => x.remove());
      clone.querySelectorAll(".del-preview").forEach((x) => x.classList.remove("del-preview"));                  // 단 나누기 금색 선(편집 중에만)
      clone.querySelectorAll(".cols").forEach((x) => x.classList.remove("is-active", "is-dragging"));
      clone.querySelectorAll("details.toggle").forEach((d) => d.removeAttribute("open"));
      clone.querySelectorAll("figcaption").forEach((c) => { if (!c.textContent.trim()) c.remove(); });
      return Sanitize.clean(clone.innerHTML)
        .replace(/​/g, "")
        .replace(/(<p>(<br>|\s|&nbsp;)*<\/p>\s*)+$/g, "")
        .trim();
    }

    // ---------- 대표 영상을 본문에도 넣기 ----------
    // 관리자 글쓰기의 "대표 영상·음악" 칸과 본문을 이어 줘요. 본문에 들어간 플레이어는 다른 블록처럼
    // Alt+↑↓ 나 잘라내기·붙여넣기로 자리를 옮길 수 있고, 블로그는 본문에 같은 영상이 있으면 맨 위 플레이어를 빼요.
    //   - 새 영상이 이미 본문에 있으면 → 그대로
    //   - 예전 대표 영상이 본문에 있으면 → 그 자리에서 새 영상으로 바꿔요 (옮겨 둔 위치 유지)
    //   - 둘 다 없으면 → 본문 맨 위에 넣어요
    function featuredBlock(url) {
      url = String(url || "").trim();
      const e = parseEmbed(url);
      if (e && (e.kind === "youtube" || e.kind === "vimeo")) return { html: embedHTML(e), find: () => body.querySelector(`iframe[src="${CSS.escape(e.src)}"]`)?.closest("figure") };
      const ext = url.split(".").pop().toLowerCase();
      const kind = ["mp4", "webm"].includes(ext) ? "video" : ["mp3", "wav", "ogg"].includes(ext) ? "audio" : "";
      if (!kind || /^https?:/.test(url)) return null;
      const src = rootPath(url);
      return { html: mediaHTML({ kind, path: url }), find: () => body.querySelector(`${kind}[src="${CSS.escape(src)}"]`)?.closest("figure") };
    }
    function syncFeatured(newUrl, oldUrl = "") {
      const now = featuredBlock(newUrl);
      if (!now || now.find()) return false;
      const t = document.createElement("template");
      t.innerHTML = now.html;
      const fig = t.content.firstElementChild;
      const before = featuredBlock(oldUrl)?.find();
      if (before) before.replaceWith(fig);
      else {
        // 본문이 비어 있으면 빈 줄을 하나 남겨서 영상 아래에 바로 글을 쓸 수 있게
        body.prepend(fig);
        if (!fig.nextElementSibling) fig.after(Object.assign(document.createElement("p"), { innerHTML: "<br>" }));
      }
      prepare();
      changed();
      return true;
    }

    try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch {}
    setHTML(opts.html || "");
    return { getHTML, setHTML, stats, syncFeatured, focus: () => body.focus(), note, element: body };
  }

  window.RichEditor = { create, parseEmbed };
})();
