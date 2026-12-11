/* =========================================================
   sanitize.js — 글 내용 안전 검사기 (블로그와 관리자 페이지가 같이 써요)
   글쓰기 편집기는 글을 HTML(태그)로 저장해요. HTML 에는 <script> 처럼
   위험한 것도 들어갈 수 있어서, 화면에 보여 주기 전에 "허락한 것만" 남겨요.

   - 허락한 태그만 남기고 나머지는 껍데기만 벗겨요 (안의 글자는 살림)
   - <script>, <style>, onclick 같은 위험한 것은 통째로 지워요
   - 스타일은 글자색·형광펜·정렬·글자 크기만 허락해요
   - <iframe>(다른 사이트 화면)은 유튜브·사운드클라우드·스포티파이·비메오·인스타그램 주소만 허락해요
   - 링크의 "내려받기(download)"는 우리 사이트에 올린 파일(assets/uploads)에만 허락해요
   ========================================================= */
(function () {
  // 태그 → 그 태그에 허락한 속성들
  const TAGS = {
    P: [], H2: [], H3: [], H4: [], BR: [], HR: [],
    STRONG: [], B: [], EM: [], I: [], U: [], S: [], DEL: [], STRIKE: [], MARK: [], SUB: [], SUP: [],
    CODE: [], PRE: [], BLOCKQUOTE: [], CITE: [],
    UL: [], OL: [], LI: [],
    A: ["href", "target", "rel", "referrerpolicy", "download"],   // download: 본문 파일 받기 카드 (우리 사이트에 올린 파일만, 아래에서 확인)
    SPAN: [], DIV: [],
    FIGURE: [], FIGCAPTION: [],
    IMG: ["src", "alt", "loading", "width", "height"],
    VIDEO: ["src", "controls", "playsinline", "preload", "poster"],
    AUDIO: ["src", "controls", "preload"],
    IFRAME: ["src", "title", "loading", "allow", "allowfullscreen", "referrerpolicy", "width", "height"],
    TABLE: [], THEAD: [], TBODY: [], TR: [], TH: ["colspan", "rowspan"], TD: ["colspan", "rowspan"],
    DETAILS: ["open"], SUMMARY: [],
  };
  const EVERY = ["class", "style"];                       // 모든 태그에 허락
  // 통째로 지울 태그 (안의 내용까지)
  const DROP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "OBJECT", "EMBED", "LINK", "META", "BASE",
    "FORM", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "SVG", "MATH", "FRAME", "FRAMESET", "APPLET", "TITLE", "HEAD"]);

  // 허락한 스타일과 그 값 모양
  const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.\s,%]+\))$/i;
  const STYLES = {
    "color": COLOR,
    "background-color": COLOR,
    "text-align": /^(left|center|right|justify)$/,
    "font-size": /^(x-small|small|medium|large|x-large|xx-large|\d{1,2}(\.\d+)?(px|rem|em|%))$/,
    "font-weight": /^(normal|bold|[1-9]00)$/,
    "font-style": /^(normal|italic)$/,
    "text-decoration-line": /^(none|underline|line-through|underline line-through)$/,
    // 단 나누기 칸 너비 (2~3칸, "숫자fr" 만) 예: "60fr 40fr", "25fr 50fr 25fr"
    "grid-template-columns": /^\d{1,3}fr( \d{1,3}fr){1,2}$/,
  };

  // 다른 사이트 화면(iframe)으로 허락하는 주소
  const FRAMES = [
    /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}(\?[\w=&;-]*)?$/,
    /^https:\/\/open\.spotify\.com\/embed\/(track|album|playlist|episode|show|artist)\/[A-Za-z0-9]+(\?[\w=&;-]*)?$/,
    /^https:\/\/www\.instagram\.com\/(p|reel)\/[\w-]+\/embed\/?$/,
    /^https:\/\/w\.soundcloud\.com\/player\/\?url=https%3A%2F%2F(on\.)?soundcloud\.com%2F[\w~%.&=;-]*$/,
    /^https:\/\/player\.vimeo\.com\/video\/\d+(\?[\w=&;-]*)?$/,
    /^https:\/\/coupa\.ng\/[A-Za-z0-9_-]+$/,                          // 쿠팡 파트너스 기본 상품 박스
  ];

  const badUrl = (u) => /^\s*(javascript|data|vbscript|file):/i.test(u);
  // 쿠팡 파트너스 수수료 링크 (링크 생성으로 받은 짧은 주소)
  const COUPANG = /^https:\/\/(link\.coupang\.com|coupa\.ng)\//i;
  // 네이버 쇼핑 커넥트 수수료 링크 → 광고 링크 표시(sponsored)만 (2026-12-02)
  const NAVER_CONNECT = /^https:\/\/brandconnect\.naver\.com\/affiliates\//i;

  function cleanAttrs(el) {
    const tag = el.tagName;
    for (const { name, value } of [...el.attributes]) {
      const n = name.toLowerCase();
      if (n.startsWith("on") || !(TAGS[tag].includes(n) || EVERY.includes(n))) { el.removeAttribute(name); continue; }
      if ((n === "href" || n === "src" || n === "poster") && badUrl(value)) { el.removeAttribute(name); continue; }
      if (n === "class") {
        const ok = value.split(/\s+/).filter((c) => /^[a-z][a-z0-9-]*$/.test(c)).join(" ");
        ok ? el.setAttribute("class", ok) : el.removeAttribute("class");
      }
    }
    // 스타일: 허락한 것만 다시 적기
    if (el.hasAttribute("style")) {
      const kept = [];
      for (const [prop, rule] of Object.entries(STYLES)) {
        const v = el.style.getPropertyValue(prop).trim();
        if (v && rule.test(v)) kept.push(`${prop}: ${v}`);
      }
      kept.length ? el.setAttribute("style", kept.join("; ")) : el.removeAttribute("style");
    }
    // [파일 받기] download 는 우리가 올린 파일(assets/uploads/…)에만, 받는 이름은 파일 이름에 못 쓰는 글자를 빼고
    if (tag === "A" && el.hasAttribute("download")) {
      if (!/^\/?assets\/uploads\/[^/?#]+$/.test(el.getAttribute("href") || "")) el.removeAttribute("download");
      else el.setAttribute("download", el.getAttribute("download").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim().slice(0, 120));
    }
    // 바깥으로 가는 링크는 새 탭 + 안전 설정
    if (tag === "A" && /^https?:/i.test(el.getAttribute("href") || "")) {
      el.setAttribute("target", "_blank");
      if (COUPANG.test(el.getAttribute("href"))) {
        // 쿠팡 파트너스 링크: 광고 링크 표시(sponsored · 검색엔진 규칙) + 쿠팡 안내대로 어디서 왔는지(referrer)를 함께 보내요
        el.setAttribute("rel", "sponsored nofollow noopener");
        el.setAttribute("referrerpolicy", "unsafe-url");
      } else if (NAVER_CONNECT.test(el.getAttribute("href"))) {
        el.setAttribute("rel", "sponsored nofollow noopener");
        el.removeAttribute("referrerpolicy");
      } else {
        el.setAttribute("rel", "noopener noreferrer");
        el.removeAttribute("referrerpolicy");
      }
    }
    // iframe 은 허락한 주소가 아니면 지움
    if (tag === "IFRAME" && !FRAMES.some((re) => re.test(el.getAttribute("src") || ""))) return false;
    if (tag === "IFRAME") {
      // 크기는 숫자(픽셀)만, 1200 까지
      for (const k of ["width", "height"]) if (el.hasAttribute(k) && !/^\d{2,4}$/.test(el.getAttribute(k)) || +el.getAttribute(k) > 1200) el.removeAttribute(k);
      // 쿠팡 박스: 쿠팡 안내대로 어디서 왔는지(referrer)를 보내야 수수료가 잡혀요
      if (/^https:\/\/coupa\.ng\//.test(el.getAttribute("src"))) el.setAttribute("referrerpolicy", "unsafe-url");
      else if (el.getAttribute("referrerpolicy") === "unsafe-url") el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    }
    return true;
  }

  function walk(parent) {
    for (const node of [...parent.childNodes]) {
      if (node.nodeType === 8) { node.remove(); continue; }            // 주석
      if (node.nodeType !== 1) continue;                               // 글자는 그대로
      if (DROP.has(node.tagName)) { node.remove(); continue; }
      if (!TAGS[node.tagName]) {                                       // 모르는 태그 → 껍데기만 벗기기
        walk(node);
        node.replaceWith(...node.childNodes);
        continue;
      }
      if (!cleanAttrs(node)) { node.remove(); continue; }
      walk(node);
    }
  }

  // options.plain: 붙여넣기용 — 스타일과 class 까지 모두 빼고 구조만 남기기
  function clean(html, options = {}) {
    const doc = new DOMParser().parseFromString(`<!doctype html><body>${html || ""}</body>`, "text/html");
    walk(doc.body);
    if (options.plain) doc.body.querySelectorAll("[style],[class]").forEach((el) => { el.removeAttribute("style"); el.removeAttribute("class"); });
    return doc.body.innerHTML;
  }

  // 글자만 꺼내기 (글자 수·읽는 시간 계산용)
  function text(html) {
    const doc = new DOMParser().parseFromString(`<body>${html || ""}</body>`, "text/html");
    return doc.body.textContent || "";
  }

  window.Sanitize = { clean, text, FRAMES };
})();
