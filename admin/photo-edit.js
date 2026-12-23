/* =========================================================
   photo-edit.js — 사진 편집 창 (2026-12-23)

   [편집] 탭   = Filerobot Image Editor 4.9.1 (admin/vendor, MIT 무료, 한국어로 바꿔 씀)
                 자르기·회전·뒤집기·크기·밝기 등 세부 조정·필터·글자·도형·워터마크
   [모자이크] 탭 = 직접 만든 부분 모자이크: 가릴 곳을 네모나게 끌면 그 부분만 모자이크

   쓰는 법 (admin.js):
     const file = await PhotoEdit.open("/assets/uploads/사진.jpg", "사진.jpg");
     → 저장하면 File(편집한 사진), 취소하면 null. 받은 쪽(admin.js editPhoto)이 원본 자리에 덮어써요 (2026-12-23 사용자 요청)

   편집기 파일(약 900KB)은 이 창을 처음 열 때만 받아요 → 관리자 첫 화면은 느려지지 않아요.
   편집기는 바깥 서버에 아무것도 보내지 않아요 (번역 서버 쓰기 끔: useBackendTranslations false)
   ========================================================= */
(function () {
  // ---------- 편집기 화면 글자 (영어 → 한국어) ----------
  const KO = {
    name: "이름", save: "저장", saveAs: "다른 이름으로 저장", back: "뒤로", loading: "불러오는 중…",
    resetOperations: "편집한 것 모두 되돌리기",
    changesLoseWarningHint: "되돌리기를 누르면 지금까지 편집한 것이 사라져요. 계속할까요?",
    discardChangesWarningHint: "창을 닫으면 마지막 편집은 저장되지 않아요.",
    cancel: "취소", apply: "적용", warning: "알림", confirm: "확인", discardChanges: "편집 버리기",
    undoTitle: "되돌리기", redoTitle: "다시 하기", showImageTitle: "원본 보기 (누르고 있는 동안)",
    zoomInTitle: "크게 보기", zoomOutTitle: "작게 보기", toggleZoomMenuTitle: "보기 크기 고르기",
    adjustTab: "자르기·회전", finetuneTab: "보정", filtersTab: "필터", watermarkTab: "워터마크",
    annotateTabLabel: "그리기·글자", resize: "크기", resizeTab: "크기",
    imageName: "사진 이름", invalidImageError: "사진을 열 수 없어요.", uploadImageError: "사진을 올리지 못했어요.",
    areNotImages: "사진이 아니에요", isNotImage: "사진이 아니에요", toBeUploaded: "올릴 파일",
    cropTool: "자르기", original: "원본 비율", custom: "자유롭게", square: "정사각형", landscape: "가로",
    portrait: "세로", ellipse: "타원", classicTv: "TV (4:3)", cinemascope: "시네마 (21:9)",
    arrowTool: "화살표", blurTool: "흐림", brightnessTool: "밝기", contrastTool: "대비", ellipseTool: "원",
    unFlipX: "좌우 뒤집기 풀기", flipX: "좌우 뒤집기", unFlipY: "상하 뒤집기 풀기", flipY: "상하 뒤집기",
    hsvTool: "색조·채도", hue: "색조", brightness: "밝기", saturation: "채도", value: "명도",
    imageTool: "사진 넣기", importing: "가져오는 중…", addImage: "+ 사진 넣기", uploadImage: "사진 올리기",
    fromGallery: "갤러리에서", lineTool: "선", penTool: "펜", polygonTool: "다각형", sides: "변 수",
    rectangleTool: "네모", cornerRadius: "모서리 둥글기",
    resizeWidthTitle: "가로 (픽셀)", resizeHeightTitle: "세로 (픽셀)", toggleRatioLockTitle: "비율 고정 켜기/끄기",
    resetSize: "원래 크기로", rotateTool: "회전", textTool: "글자", textSpacings: "글자 간격",
    textAlignment: "글자 정렬", fontFamily: "글꼴", size: "크기", letterSpacing: "자간", lineHeight: "줄 간격",
    warmthTool: "색온도", addWatermark: "+ 워터마크 넣기", addTextWatermark: "+ 글자 워터마크",
    addWatermarkTitle: "워터마크 종류 고르기", uploadWatermark: "워터마크 사진 올리기", addWatermarkAsText: "글자로 넣기",
    padding: "여백", paddings: "여백", shadow: "그림자", horizontal: "가로", vertical: "세로", blur: "흐림",
    opacity: "불투명도", transparency: "투명도", position: "위치", stroke: "테두리",
    saveAsModalTitle: "다른 이름으로 저장", extension: "확장자", format: "형식", nameIsRequired: "이름을 넣어 주세요.",
    quality: "화질", imageDimensionsHoverTitle: "저장될 사진 크기 (가로 × 세로)",
    cropSizeLowerThanResizedWarning: "자른 부분이 바꾼 크기보다 작아서 화질이 떨어질 수 있어요",
    actualSize: "실제 크기 (100%)", fitSize: "화면에 맞추기", addImageTitle: "넣을 사진 고르기…",
    mutualizedFailedToLoadImg: "사진을 불러오지 못했어요.", tabsMenu: "메뉴", download: "내려받기",
    width: "가로", height: "세로", plus: "+", cropItemNoEffect: "이 비율은 미리보기가 없어요",
  };

  // 필터 이름: 편집기에 번역 칸이 없어서, 화면에 그려진 뒤 글자만 바꿔요 (Clarendon 같은 이름은 고유 이름이라 그대로)
  const FILTER_KO = { "Original": "원본", "Invert": "색 반전", "Black & White": "흑백", "Sepia": "세피아", "Solarize": "솔라리제이션" };
  function koFilterNames(root) {
    const fix = () => root.querySelectorAll(".FIE_filters-item-label .SfxLabel-text, .FIE_filters-item-label").forEach((el) => {
      if (el.childElementCount === 0 && FILTER_KO[el.textContent.trim()]) el.textContent = FILTER_KO[el.textContent.trim()];
    });
    const mo = new MutationObserver(fix);
    mo.observe(root, { childList: true, subtree: true });
    return mo;
  }

  // 관리자 화면과 같은 골드 + 블랙 (admin.css 의 :root 색)
  const THEME = {
    palette: {
      "bg-primary": "#1c1a18", "bg-secondary": "#121110", "bg-primary-active": "#2e2a26", "bg-hover": "#26231f",
      "bg-stateless": "#1c1a18", "bg-active": "#2e2a26",
      "accent-primary": "#c8a04e", "accent-primary-active": "#d8b468", "accent-primary-hover": "#d8b468",
      "accent-stateless": "#c8a04e",
      "icons-primary": "#f5f2ec", "icons-primary-hover": "#c8a04e", "icons-secondary": "#9a938a",
      "icons-secondary-hover": "#f5f2ec", "icons-muted": "#6f685f", "icons-placeholder": "#6f685f", "icons-invert": "#0e0d0c",
      "txt-primary": "#f5f2ec", "txt-secondary": "#9a938a", "txt-placeholder": "#6f685f",
      "txt-primary-invert": "#0e0d0c", "txt-secondary-invert": "#0e0d0c",
      "link-primary": "#f5f2ec", "link-secondary": "#9a938a", "link-hover": "#c8a04e", "link-active": "#c8a04e",
      "link-pressed": "#c8a04e", "link-stateless": "#9a938a", "link-muted": "#6f685f",
      "borders-primary": "#3a352f", "borders-secondary": "#2e2a26", "borders-strong": "#5a534a",
      "borders-button": "#3a352f", "borders-item": "#2e2a26",
      "light-shadow": "rgba(0, 0, 0, 0.45)",
      "active-secondary": "#26231f", "active-secondary-hover": "#2e2a26",
    },
    typography: { fontFamily: '"Pretendard Variable", Pretendard, sans-serif' },
  };

  // 편집기 파일은 처음 한 번만 받아요
  let loading = null;
  function loadLib() {
    if (window.FilerobotImageEditor) return Promise.resolve();
    return (loading ||= new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "vendor/filerobot-image-editor.min.js";
      s.onload = ok;
      s.onerror = () => { loading = null; no(new Error("편집기를 불러오지 못했어요")); };
      document.head.append(s);
    }));
  }

  const loadImage = (src) => new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => no(new Error("사진을 열 수 없어요"));
    img.src = src;
  });

  // ---------- 모자이크: 네모 칸 안을 큰 사각 조각으로 ----------
  // block = 조각 한 변 (사진 픽셀). 줄였다가(평균 색) 부드럽게 하지 않고 다시 키우는 방법이라 큰 사진도 빨라요
  function pixelate(ctx, src, r, block) {
    const tw = Math.max(1, Math.ceil(r.w / block)), th = Math.max(1, Math.ceil(r.h / block));
    const t = document.createElement("canvas");
    t.width = tw; t.height = th;
    const tc = t.getContext("2d");
    tc.imageSmoothingQuality = "high";
    tc.drawImage(src, r.x, r.y, tw * block, th * block, 0, 0, tw, th);
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(t, 0, 0, tw, th, r.x, r.y, tw * block, th * block);
    ctx.restore();
  }

  const MOSAIC_SIZES = [["작게", 70], ["보통", 40], ["크게", 22]];   // 사진 긴 변을 몇 조각으로 나누는지

  // ---------- 창 열기 ----------
  function open(src, name = "photo.jpg") {
    return new Promise(async (resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "photo-edit";
      dialog.innerHTML = `
        <header class="pe-head">
          <h2>사진 편집</h2>
          <div class="tabs" role="tablist">
            <button type="button" class="tab active" role="tab" aria-selected="true" data-mode="edit">편집</button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-mode="mosaic">모자이크</button>
          </div>
          <span class="pe-note muted small" data-note>저장하면 원본 사진이 바뀌어요 · 이 사진을 쓰는 다른 글도 같이 바뀌어요</span>
          <span class="spacer"></span>
          <button type="button" class="btn" data-cancel>취소</button>
          <button type="button" class="btn primary" data-save disabled>저장 (원본 바꾸기)</button>
        </header>
        <div class="pe-stage">
          <div class="pe-fie"><p class="pe-loading muted">편집기를 불러오는 중…</p></div>
          <div class="pe-mosaic" hidden>
            <div class="pe-mosaic-bar">
              <span class="muted small">가릴 곳을 마우스로 <b>네모나게 끌어요</b> (여러 군데 가능)</span>
              <span class="spacer"></span>
              <span class="small">조각 크기</span>
              <div class="seg" role="radiogroup" aria-label="모자이크 조각 크기">
                ${MOSAIC_SIZES.map(([l, n], i) => `<button type="button" class="btn small${i === 1 ? " on" : ""}" role="radio" aria-checked="${i === 1}" data-size="${n}">${l}</button>`).join("")}
              </div>
              <button type="button" class="btn small" data-undo disabled>↶ 되돌리기</button>
              <button type="button" class="btn small" data-clear disabled>모두 지우기</button>
            </div>
            <div class="pe-canvas-area"><div class="pe-canvas-wrap"><canvas></canvas><div class="pe-sel" hidden></div></div></div>
          </div>
        </div>`;
      document.body.append(dialog);
      dialog.showModal();

      const $ = (s) => dialog.querySelector(s);
      const fieBox = $(".pe-fie"), mosaicBox = $(".pe-mosaic"), canvas = $(".pe-mosaic canvas"), sel = $(".pe-sel");
      const saveBtn = $("[data-save]");
      const isPng = /\.png$/i.test(name), isWebp = /\.webp$/i.test(name);
      let mode = "edit";
      let fie = null;            // Filerobot 편집기
      let touched = false;       // 편집 탭에서 뭔가 바꿨는지 (취소할 때 물어보려고)
      let base = null;           // 모자이크 탭의 바탕 사진 (canvas)
      let rects = [];            // 모자이크 칸들 [{x,y,w,h,block}] — 되돌리기는 하나씩 빼고 다시 그려요
      let mosaicN = 40;
      let busy = false;
      let nameFix = null;        // 필터 이름 바꾸기 감시

      const finish = (file) => {
        try { fie?.terminate(); } catch {}
        nameFix?.disconnect();
        dialog.remove();
        resolve(file);
      };

      // Filerobot 띄우기 (source = 사진 주소 또는 data URL)
      const startFie = (source) => {
        try { fie?.terminate(); } catch {}
        fieBox.innerHTML = "";
        const { TABS, TOOLS } = window.FilerobotImageEditor;
        fie = new window.FilerobotImageEditor(fieBox, {
          source,
          translations: KO,
          language: "en",                          // 글자는 위 KO 가 덮어써요
          useBackendTranslations: false,           // 번역을 바깥 서버에서 받아 오지 않게
          theme: THEME,
          removeSaveButton: true,                  // 저장은 위쪽 "저장 (원본 바꾸기)" 하나로
          tabsIds: [TABS.ADJUST, TABS.FINETUNE, TABS.FILTERS, TABS.RESIZE, TABS.ANNOTATE, TABS.WATERMARK],
          defaultTabId: TABS.ADJUST,
          defaultToolId: TOOLS.CROP,
          Rotate: { angle: 90, componentType: "slider" },
          Text: { text: "글자를 입력하세요", fontSize: 48, fontFamily: "Pretendard Variable", fonts: [
            { label: "프리텐다드", value: "Pretendard Variable" }, { label: "명조", value: "Nanum Myeongjo" }, { label: "Arial", value: "Arial" }] },
          savingPixelRatio: 1,
          previewPixelRatio: window.devicePixelRatio || 1,
          onModify: () => { touched = true; },
        });
        fie.render();
        nameFix ||= koFilterNames(fieBox);
        saveBtn.disabled = false;
      };

      // Filerobot 에서 지금 모습을 원래 해상도 canvas 로 꺼내요
      const fieCanvas = () => {
        const out = fie.getCurrentImgData({ name: "photo", extension: isPng ? "png" : "jpg" }, 1, false);
        return out?.imageData?.imageCanvas || null;
      };

      // 모자이크 그리기: 바탕 → 칸들 차례로
      const drawMosaic = () => {
        const ctx = canvas.getContext("2d");
        ctx.drawImage(base, 0, 0);
        rects.forEach((r) => pixelate(ctx, base, r, r.block));
        $("[data-undo]").disabled = $("[data-clear]").disabled = !rects.length;
      };
      const toMosaic = () => {
        const c = fieCanvas();
        if (!c) { window.alert("지금 사진을 꺼내지 못했어요. 잠시 뒤 다시 눌러 주세요."); return false; }
        base = document.createElement("canvas");
        base.width = c.width; base.height = c.height;
        base.getContext("2d").drawImage(c, 0, 0);
        canvas.width = base.width; canvas.height = base.height;
        rects = [];
        drawMosaic();
        return true;
      };

      const setMode = (m) => {
        if (m === mode || busy) return;
        if (m === "mosaic" && !toMosaic()) return;
        if (m === "edit" && rects.length) {
          // 모자이크한 사진으로 편집기를 다시 열어요 (그 전 편집은 사진에 이미 들어가 있어요)
          touched = true;
          startFie(canvas.toDataURL("image/png"));
        }
        mode = m;
        dialog.querySelectorAll("[data-mode]").forEach((b) => { b.classList.toggle("active", b.dataset.mode === m); b.setAttribute("aria-selected", b.dataset.mode === m); });
        fieBox.hidden = m !== "edit";
        mosaicBox.hidden = m !== "mosaic";
        $("[data-note]").textContent = m === "mosaic" ? "편집 탭으로 돌아가도 모자이크는 남아요" : "저장하면 원본 사진이 바뀌어요 · 이 사진을 쓰는 다른 글도 같이 바뀌어요";
      };

      // ---------- 모자이크: 끌어서 네모 그리기 ----------
      const toImg = (e) => {
        const b = canvas.getBoundingClientRect();
        return [
          Math.min(canvas.width, Math.max(0, ((e.clientX - b.left) / b.width) * canvas.width)),
          Math.min(canvas.height, Math.max(0, ((e.clientY - b.top) / b.height) * canvas.height)),
        ];
      };
      canvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        const [x0, y0] = toImg(e);
        const scale = canvas.getBoundingClientRect().width / canvas.width;
        let r = null;
        const move = (ev) => {
          const [x1, y1] = toImg(ev);
          r = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
          Object.assign(sel.style, { left: r.x * scale + "px", top: r.y * scale + "px", width: r.w * scale + "px", height: r.h * scale + "px" });
          sel.hidden = false;
        };
        const up = () => {
          canvas.removeEventListener("pointermove", move);
          canvas.removeEventListener("pointerup", up);
          canvas.removeEventListener("pointercancel", up);
          sel.hidden = true;
          if (!r || r.w < 4 || r.h < 4) return;                       // 그냥 누르기만 한 건 무시
          r.block = Math.max(4, Math.round(Math.max(canvas.width, canvas.height) / mosaicN));
          rects.push(r);
          drawMosaic();
        };
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerup", up);
        canvas.addEventListener("pointercancel", up);
      });

      dialog.addEventListener("click", async (e) => {
        const t = e.target;
        const modeBtn = t.closest("[data-mode]");
        if (modeBtn) return setMode(modeBtn.dataset.mode);
        const size = t.closest("[data-size]");
        if (size) {
          mosaicN = Number(size.dataset.size);
          dialog.querySelectorAll("[data-size]").forEach((b) => { b.classList.toggle("on", b === size); b.setAttribute("aria-checked", b === size); });
          return;
        }
        if (t.closest("[data-undo]")) { rects.pop(); drawMosaic(); return; }
        if (t.closest("[data-clear]")) { if (window.confirm("모자이크를 모두 지울까요?")) { rects = []; drawMosaic(); } return; }
        if (t.closest("[data-cancel]")) return cancel();
        if (t.closest("[data-save]")) {
          if (busy) return;
          busy = true;
          saveBtn.disabled = true;
          saveBtn.textContent = "저장하는 중…";
          try {
            const c = mode === "mosaic" ? canvas : fieCanvas();
            if (!c) throw new Error("사진을 꺼내지 못했어요");
            const type = isPng ? "image/png" : isWebp ? "image/webp" : "image/jpeg";
            const blob = await new Promise((ok) => c.toBlob(ok, type, 0.9));
            if (!blob) throw new Error("사진을 만들지 못했어요");
            // 이름: 앞의 올린 시각 숫자와 예전 "-편집" 은 빼고 "-편집" 을 붙여요 (서버가 다시 시각 숫자를 붙여요)
            const stem = name.replace(/\.[^.]+$/, "").replace(/^\d{10,}-/, "").replace(/-편집$/, "") || "photo";
            const ext = isPng ? "png" : isWebp ? "webp" : "jpg";
            finish(new File([blob], `${stem}-편집.${ext}`, { type }));
          } catch (err) {
            window.alert(err.message);
            busy = false;
            saveBtn.disabled = false;
            saveBtn.textContent = "저장 (원본 바꾸기)";
          }
        }
      });

      const cancel = () => {
        if ((touched || rects.length) && !window.confirm("편집한 내용을 버리고 닫을까요?")) return;
        finish(null);
      };
      // Esc 키: 바로 닫지 않고 취소 버튼처럼 (편집한 게 있으면 물어봐요)
      dialog.addEventListener("cancel", (e) => { e.preventDefault(); cancel(); });
      dialog.addEventListener("keydown", (e) => {
        if (mode === "mosaic" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && rects.length) { e.preventDefault(); rects.pop(); drawMosaic(); }
      });

      try {
        await Promise.all([loadImage(src), loadLib()]);    // 사진이 열리는지 먼저 확인
        startFie(src);                                     // 같은 서버의 사진이라 그대로 넘겨요 (화질 손실 없이)
      } catch (err) {
        fieBox.innerHTML = `<p class="pe-loading">${err.message}</p>`;
      }
    });
  }

  window.PhotoEdit = { open };
})();
