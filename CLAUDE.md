# by_yongbi 블로그: 작업 이어가기 안내

새 대화를 시작하면 Claude가 이 파일을 먼저 읽어요. 지금까지 한 일과 지켜야 할 규칙을 모아 두었어요.

## ⭐ 지금 상태 (2026-12-02 대화 끝날 때)
- **깃허브 `main`에 올라간 마지막 것:** `6314754` (관리자 글 목록 여러 글 처리·카테고리 색). 그 뒤 로컬 기준점 커밋 여러 개(마지막 `3188e09`)는 **아직 푸시 안 함** (사용자가 "배포해줘"만 함).
- **인터넷(yongbi.cloud)에 마지막 배포:** site `2965dec` (2026-12-02 15:06 KST, `node admin/deploy.js`). 링크 카드·HTML 버튼·쿠팡 상품 검색·미리보기·블록 지우기·쿠팡/네이버 안내 문구까지 모두 배포됨. 배포 뒤 관리자 서버도 다시 켬(새 `seo.js`·`server.js`).
- **커밋 안 한 변경 (VS Code 색칠):** `app.js`, `sanitize.js`, `admin/seo.js`, `CLAUDE.md` (쿠팡·네이버 안내 문구 나누기).
- **이번 대화(2026-12-02)에서 한 것** (자세한 건 아래 "프로젝트 한눈에 보기"):
  - 구글 서치콘솔·네이버 서치어드바이저·다음 웹마스터도구 등록, IndexNow 자동 알림(Bing·네이버), RSS.
  - 관리자 글 목록: 여러 글 한 번에 처리(체크·Shift·도구줄), 줄 빈 곳 클릭 = 선택 / 제목 = 수정, 고정 번호 카테고리별 + "메인 대표" 배지, 카테고리 색.
  - 링크 카드: 링크 정보 가져오기 고침(네이버 블로그·인스타 기호·EUC-KR, 정직한 접속 이름), 못 가져오면 직접 만들기 창, "카드 고치기", **글줄 한가운데에 넣으면 카드가 두 조각 나던 편집기 버그 고침**.
  - 쿠팡: iframe 탭·HTML 탭 코드를 붙여넣으면 쿠팡 박스, 파트너스 안내 문구 자동.
- **✅ 쿠팡 박스 확인 끝 (2026-12-02):** 사용자가 "나는 김영필이다" 글(`mx0cb21ra9e577`)의 깨진 박스를 지우고 iframe 탭 코드(`coupa.ng/cry4dX`, 120×240)로 다시 넣음 → 로컬 블로그 화면에서 상품 박스(이어폰·쇼핑하기 버튼)와 파트너스 안내 문구가 제대로 뜨는 걸 확인.
- **⚠ 바로 이어서 할 일:** 사용자가 "깃허브에 올려줘"라고 하면 → 지금까지 바뀐 코드를 `main`에 커밋·푸시 (배포는 이미 함).
- **보류:** 애드센스(사용자가 "나중에"), 약력 페이지 실제 사진·약력(사용자가 관리자 프로필 "약력 카드"에서 입력), Bing 웹마스터 통계 등록(IndexNow 로 Bing 노출은 이미 됨).
- **등록 표시는 지우지 말 것:** Cloudflare DNS TXT `google-site-verification`, `index.html`의 `naver-site-verification`, robots.txt 의 `#DaumWebMasterTool`(`seo.js` `DAUM_VERIFY`), IndexNow 열쇠 `c3b3ac3cca0653bbb62b78e2ebd05b27.txt`.
- **약력 내용은 아직 예시예요.** DJ 약력 첫 줄(LIGHT UP ON STAGE V, HOW R U COFFEE 대구)만 진짜.
- 시험용 복사본 폴더 `%TEMP%\yongbi-admintest`(가짜 비밀번호 testpass123, 포트 3001)가 남아 있어요. 지우려면 사용자 승인.
- **시험할 때 주의:** 사이트를 속이는 접속(브라우저·카톡 흉내 User-Agent)은 쓰지 않기. 배포는 사용자가 "배포해줘"라고 할 때만(안 그러면 권한 거부됨). 쿠팡 링크는 가짜 클릭이 되지 않게 직접 열어 보지 않기.

## 꼭 지킬 규칙
- **항상 한국어로 대답하기.** 사용자는 웹 개발을 배우는 초보라서 쉬운 말로 설명해야 해요.
- **무엇이든 지우기 전에는 먼저 승인받기.** 파일, 글, 저장소, 브랜치, DNS, 토큰이 모두 해당돼요.
- **`.env`의 `CLOUDFLARE_API_TOKEN`은 지우지도 덮어쓰지도 않기.** 토큰 값은 화면에 출력하지 말고 스크립트 안에서만 읽어요.
- **GitHub 푸시와 배포는 사용자가 요청할 때만 하기.**
- **작업을 시작할 때마다 먼저 "기준점: …" 커밋을 만들기.** 새로 바꾼 내용은 커밋하지 않고 남겨 둬요. 그래야 VS Code에서 바뀐 곳이 색칠돼 보여요.
- **올리면 안 되는 것:** `admin/data/`, `.env`, `C:\Users\kyp02\.cloudflared\`. 커밋에도 배포에도 넣지 않아요.

## 프로젝트 한눈에 보기
- 순수 HTML, CSS, JS로 만들었고 빌드 도구는 없어요. 관리자 서버는 Node.js 기본 기능만 써요.
- 블로그 메인 주소는 **https://yongbi.cloud/main** 이에요. 하위 주소는 `/main/yongbi`, `/main/music`, `/main/post/글-제목`, `/main/tag/태그` (2026-11-29에 `#` 방식에서 바꿈).
  - 글 주소는 제목으로 만들어요. 규칙은 `slug.js` 하나를 블로그와 배포가 같이 써요. 제목이 같으면 나중 글에 `-2`가 붙어요.
  - 배포 때 `admin/deploy.js`의 `writeRoutes()`가 주소마다 `index.html` 복사본(`main.html`, `main/music.html`, `main/post/제목.html`…)과 `404.html`을 만들어요.
  - `index.html`의 `<base href="/">` 덕분에 깊은 주소에서도 CSS·사진을 찾아요. 예전 `main#music`, `main#post/글번호` 주소는 새 주소로 자동으로 바뀌어요.
  - ⚠ 글 제목을 바꾸면 그 글 주소도 바뀌어요. 예전 제목 주소는 "찾을 수 없어요"가 돼요(글번호 주소는 계속 돼요).
- 블로그 사이트는 GitHub 저장소 `yongbi-artist/by_yongbi`의 **`site` 브랜치**를 GitHub Pages로 보여 주고, DNS는 Cloudflare에서 관리해요.
- 코드는 같은 저장소의 **`main` 브랜치**에 있어요. 저장소는 하나만 써요.
- 관리자 페이지는 https://admin.yongbi.cloud 예요. Cloudflare 터널 `by-yongbi-admin`을 거쳐요.
  - 이 PC에서 관리자 서버가 켜져 있을 때만 접속돼요.
  - `admin/start-hidden.vbs`: 창 없이 서버를 켜요. Windows 시작프로그램 폴더(`shell:startup`)에 바로가기 "by_yongbi admin server"가 있어서 로그인할 때마다 자동으로 켜져요(2026-11-29 등록). 서버 기록은 `admin/data/server.log`에 쌓여요.
  - **바탕화면 "관리자 서버 켜기·끄기"** → `admin-switch.cmd`: 켜져 있으면 끄고, 꺼져 있으면 켜는 스위치예요.
  - `stop-admin.cmd`: 보이지 않게 켜진 서버와 터널까지 꺼요. `start-admin.cmd`는 창이 보이게 켜는 예전 방법이에요.
  - 자동 실행을 그만두려면 시작프로그램 폴더의 그 바로가기를 지우면 돼요(지우기 전에 사용자 승인).
  - 컴퓨터 안에서는 http://localhost:3000/admin/ 으로 열 수 있어요.
- 디자인은 **골드 + 블랙**이에요(2026-11-29에 다크 초콜릿에서 바꿈). 글꼴은 한글 Pretendard, 영어 제목 Space Grotesk, 로고만 이탤릭 Playfair예요. **로고 글자는 "yongbi.cloud"** (2026-11-30에 "by_yongbi"에서 바꿈: 머리말·꼬리말 로고, © 줄, 브라우저 탭 제목, `deploy.js`가 만드는 페이지 제목. 글꼴·크기는 그대로). 관리자 페이지 로고·탭 제목도 "yongbi.cloud"(`admin/index.html`). GitHub 저장소 이름 `by_yongbi`, 브라우저 저장 칸 이름(`by_yongbi:autosave…`, 블록 복사 칸)은 그대로 둬요(바꾸면 배포·임시 저장이 끊겨요).
  - 관리자 페이지(`admin/admin.css`)도 같은 골드 + 블랙이에요.
  - 메뉴는 yongbi / music / blog / review / video / youtube / 검색이에요.
  - **youtube** (2026-11-30): 영상 포트폴리오 목록 페이지(`main/youtube`, 10개씩 `main/youtube/2` …). 왼쪽 16:9 썸네일 + 오른쪽 제목·설명(글의 "요약"), 사이에 흘러가는 필름 구분선. 썸네일에 마우스를 올리면 소리 없이 자동 재생, 누르면 글 본문으로 가요.
    - 관리자 글쓰기에서 카테고리 youtube + 대표 영상에 유튜브 주소. 대표 이미지를 안 고르면 유튜브 썸네일을 자동으로 써요(`app.js`의 `thumbOf`).
    - 메인 카테고리 줄에는 youtube를 넣지 않아요(`HOME_COLUMNS`). 흐르는 띠·대표 글에는 나올 수 있어요.
  - **yongbi(약력) 페이지** (2026-11-30, 배포함): 토성 고리를 따라 점성술(타로) 카드가 공전·자전해요. 카드를 누르면 정면으로 튀어나오며 커지고 오른쪽에 약력이 떠요(닫기·Esc·바깥 누르기로 닫음).
    - 데이터: `profile.js`의 `PROFILE.personas` = [{ label(직장인·DJ·퍼커셔니스트), photo, headline, bio, history: [{ when, what }] }]. 화면에 "페르소나"라는 말은 쓰지 않아요(사용자 요청).
    - 코드: `app.js`의 `renderAbout`, `saturnSVG`(토성 SVG), `tarotCard`. 공전은 `requestAnimationFrame`으로 타원 위치 계산. CSS는 `styles.css`의 "⑥-2 [약력]" 부분, 색은 `--sat-*`, `--tarot-*`, `--star*` 토큰.
    - (2026-11-30 밤티 점검 후) 고리 = 가는 고리 여러 줄(`RINGLETS`, `ringBright`: C·B·A 고리 + 카시니 틈), 배경과 미리 섞은 불투명 색이라 앞·뒤 이음매 없음. 별 = 씨앗 고정 SVG(`starsSVG`). 행성 빛 번짐 없앰. 카드 모서리 2px, 아치 창 `50% 50% / 34% 34%`. 열린 카드는 scale로 늘리지 않고 `--card-w` 자체를 키움(FLIP, transform만 애니메이션).
    - **역할 이름 글꼴 확정 (2026-11-30, 사용자 확정):** `--display` = 영어 Playfair Display 이탤릭 + 한글 **나눔명조 Bold**(반듯하게, `font-synthesis: none`). `.role-name`(큰 제목)·`.tarot-name`(카드 아래 이름)에 써요.
    - 관리자 서버는 `personas`를 받아서 검사·저장하고, 안 보내면 원래 것을 그대로 둬요(`server.js` PUT /api/profile). **관리자 → 프로필 → "약력 카드"**에서 고쳐요 (2026-11-30): 카드 탭(최대 6장, 추가·삭제·앞뒤 순서), 사진 고르기, 카드 이름·한 줄 소개·설명, 약력 줄 추가·삭제·↑↓. 오른쪽 미리보기는 고른 카드 모양. 이름 없는 카드는 저장 전에 막아요(`admin.js`의 `drawPersonas`).
  - **메인 아래쪽** (2026-11-30): 카테고리(Music·Blog·Review·Video)를 위에서 아래로 쌓고 줄마다 새 글 3개. 상자 = 3:4 사진 + 아래 제목·태그·날짜, 마우스를 올리면 사진이 어두워지고 설명이 위에서 그라데이션과 함께 내려와요(`catRow`, `boxCard`). 카테고리 제목은 로고와 같은 Playfair 이탤릭.
  - **카테고리 페이지 모양** (2026-12-01, 사용자 요청): music·blog·review·video 페이지도 메인 카테고리 줄과 같은 모양 — 이탤릭 Playfair 이름(2.5rem) + 흰 밑줄 + 오른쪽 "N개의 글", 아래 3:4 사진 상자(`boxCard`) **한 줄에 5개**(2026-12-01 사용자 요청, 상자 약 200~220px·글씨 한 단계 작게, 화면 따라 5→4→3→2개, `.cat-page .cat-cards`). 메인은 3개 그대로. youtube·yongbi는 자기 모양 그대로.
  - **카테고리 페이지 사이드바** (2026-11-30): 글 본문처럼 music·blog·review·video·youtube 페이지에도 왼쪽 사이드바(`sideBar`, `withSide`). 사이드바 글꼴 = 상단 메뉴와 같은 Pretendard 0.95rem.
  - **글 편집기** (2026-11-30): "영상·음악" 버튼에 링크(유튜브·사운드클라우드·스포티파이·비메오) 넣으면 플레이어로. 블록(사진·영상·링크 카드)을 고르고 Ctrl+X/C/V, Alt+↑↓, Ctrl+Z(블록 전용 되돌리기).
  - **대표 영상 ↔ 본문** (2026-11-30): 관리자에서 대표 영상을 넣거나 바꾸면 편집기 본문 맨 위에 플레이어가 자동으로 들어가요(`editor.js`의 `syncFeatured`, `admin.js`의 `syncMedia`). 옮겨 둔 뒤 영상을 바꾸면 그 자리에서 바뀌고, "빼기"는 본문 플레이어를 건드리지 않아요. 블로그는 본문에 같은 영상이 있으면 맨 위 플레이어를 빼요(`app.js`의 `heroMedia`).
  - **글 본문 크기** (2026-11-30 키움): 글 칸 1120px(`.post`), 글자 폭 `--post-text` 760px·글자 18.4px(한 줄 한글 약 48자), 본문 속 영상·갤러리·"전체" 사진은 1024px(맨 위 영상과 같은 폭, `100cqi`). 양옆 여백 최대 48px(`--post-pad`). 사이드바 칸 최소 220px.
  - **글 아래 이전·다음·추천·최신 글** (2026-11-30): 모두 **같은 카테고리** 안에서만 골라요(`renderPost`의 `same`, `moreLists`의 `pool`). 추천 = 태그가 많이 겹치는 글. 같은 카테고리에 다른 글이 없으면 아무것도 안 나와요.
  - **검색엔진(SEO) 준비** (2026-12-01, `admin/seo.js` + `deploy.js`의 `writeRoutes`): 배포 때 주소마다 만드는 HTML에
    - 글 본문 글자를 미리 넣어요(`<div class="prerender">`). 네이버처럼 자바스크립트를 잘 안 읽는 로봇용. 방문자 화면에서는 `index.html` 머리의 `.js .prerender {display:none}`로 숨기고 app.js가 그대로 그려요. 글 HTML은 제목·문단·목록·사진·링크만 글자로 다시 만들어요(`cleanBody`).
    - 대표 주소(canonical), 링크 미리보기(og·twitter, 대표 사진 = 글 사진 → 유튜브 썸네일 → 프로필 사진), 글 정보(JSON-LD BlogPosting).
    - `sitemap.xml`(메인·yongbi·카테고리·글), `robots.txt`. 404·태그 페이지는 `noindex`.
    - app.js `route()`도 탭 제목을 배포 HTML과 같게(`music · yongbi.cloud`, `#태그 · yongbi.cloud`).
    - 관리자: `admin/index.html`에 noindex, `server.js`는 admin.yongbi.cloud로 오면 X-Robots-Tag noindex·robots.txt 전부 금지·`/main…`은 yongbi.cloud로 301 (중복 사이트 막기).
    - ⚠ 관리자 서버는 `deploy.js`를 켤 때 한 번만 읽어요 → `server.js`·`deploy.js`를 고치면 서버를 다시 켜야 관리자 🚀 배포하기에 반영돼요.
  - **링크 카드 · 쿠팡 파트너스** (2026-12-02):
    - 링크 정보 가져오기(`server.js`의 `linkPreview`): 솔직한 이름(`yongbi.cloud-link-preview`)으로 접속 — **사이트를 속이는 이름(브라우저·카톡 흉내)은 쓰지 않아요**(시도했다가 권한 거부됨, 맞는 판단). EUC-KR 글자, `&#064;` 같은 기호 처리, 네이버 블로그는 공개 모바일 주소(m.blog.naver.com)로 읽어요. 쿠팡처럼 로봇을 막은 곳(403)은 "직접 넣어 주세요" 안내.
    - 편집기(`editor.js`): 못 가져오면 **카드 직접 만들기 창**(`askCard`: 주소·제목·설명·사이트·사진(주소/내 사진), 오른쪽 미리보기). 카드를 고르면 **"카드 고치기"** 버튼.
    - **쿠팡 = 쿠팡 파트너스가 주는 코드로 만든 박스** (2026-12-02): ⚠ **짧은 주소(link.coupang.com/a/코드)의 코드와 박스(coupa.ng/코드) 코드는 서로 달라요** — 짧은 주소로 박스를 만들면 쿠팡이 막아서 깨진 상자가 나와요(실제로 확인). 그래서 링크 카드·임베드에 **"링크 생성" 화면의 iframe 탭 코드**(→ `<figure class="embed coupang"><iframe src="https://coupa.ng/…">`) 또는 **HTML 탭 코드**(→ `<figure class="embed coupang"><a href="link.coupang.com/a/…"><img src="…coupangcdn.com/…">`)를 통째로 붙여넣어요. **편집기 버튼 역할 (2026-12-02 사용자 확정):**
      - **"HTML" 버튼**(예전 "임베드", `data-cmd="embed"` 그대로) = **HTML 코드만**. 여러 줄 입력칸. 쿠팡 iframe·HTML 탭 코드 → 쿠팡 박스, iframe 하나짜리 퍼가기 코드(유튜브 등) → 우리 플레이어 박스, 그 밖의 코드 → `Sanitize.clean` 후 `<div class="html-block">`(스크립트 등은 빠짐, 남는 게 없으면 거절). 주소만 넣으면 "링크 카드 버튼에" 안내(`htmlCodeBlock`).
      - **"링크 카드" 버튼** = **외부 링크만**. 유튜브·스포티파이·사운드클라우드·비메오·인스타그램 → iframe 플레이어 박스, 그 밖의 사이트 → 사이트가 보내는 og 태그(제목·설명·사진)로 **입력 창 없이 바로** 카드(목표: 각 사이트 기본 og 태그 그대로, 사용자 확정), 못 가져오면 주소 이름만 있는 기본 카드. 쿠팡 짧은 주소 → 서버가 열지 않고(열면 부정 클릭 + 403) 바로 "쿠팡에서 상품 보기" 기본 카드. 네이버 쇼핑 커넥트(brandconnect.naver.com/affiliates/…) → 열지 않고 "네이버 쇼핑에서 상품 보기 · 네이버 쇼핑" 기본 카드(2026-12-02: 커넥트 링크는 빈 JS 페이지, 스마트스토어는 로봇을 로그인 화면으로, 네이버 쇼핑 검색 API는 2026-07 종료·새 "검색" 신청 막힘, API HUB에도 상품 검색 없음 → 사진 자동은 불가). 내용은 나중에 "카드 고치기"로. 코드를 넣으면 "HTML 버튼에" 안내(`LINK_TO_CARD`, `CODE_TO_HTML`). 크기는 쿠팡이 준 width·height 그대로(편집기 `sizeCoupang`, app.js). 속이 빈 박스는 편집기·블로그에서 정리. 파트너스 관리 화면 주소·coupang.com 상품 주소는 막아요.
    - `sanitize.js`: iframe `coupa.ng/코드` 허락 + width·height(숫자) + 쿠팡 박스는 `referrerpolicy="unsafe-url"`. 쿠팡 글자 링크는 `rel="sponsored nofollow noopener"`.
    - **파트너스 안내 문구 자동**: 쿠팡 링크·박스가 있는 글은 본문 맨 위에 "이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."(`app.js` `.aff-note`, 검색엔진용 본문 `seo.js`에도). **(2026-12-02) 링크 주소마다 그 회사 문구:** 쿠팡(link.coupang.com·coupa.ng) → 위 쿠팡 문구, 네이버 쇼핑 커넥트(brandconnect.naver.com/affiliates/) → 네이버 블로그가 쓰는 "이 글에는 쇼핑 커넥트 상품이 포함되어 있으며, 상품 판매 시 크리에이터는 수수료를 받습니다.", 둘 다 있으면 두 줄. 목록은 `app.js`의 `affNotes`와 `seo.js`의 `AFF_NOTES`(같게 유지). 커넥트 링크도 `sanitize.js`에서 `rel="sponsored nofollow noopener"`.
    - **편집기 블록 넣기 버그 고침**(`insertBlock`): 글줄 한가운데서 카드를 넣으면 브라우저 기능이 카드를 두 조각(제목/사진·가격)으로 쪼개던 문제 → 문단에서는 직접 넣어요(빈 줄 자리 · 줄 끝 뒤 · 줄 앞 · 한가운데면 줄을 나눠 사이). Ctrl+Z 되돌리기 됨.
  - **단 나누기 (2단·3단)** (2026-12-02, 사용자 요청: 비율은 미리 정한 목록이 아니라 **끌어서 자유롭게**): 도구줄 "단 나누기" → 2단/3단(같은 폭으로 시작). 저장 모양 `<div class="cols" style="grid-template-columns: 50fr 35fr 15fr"><div class="col">…</div>…</div>` (`sanitize.js`는 `grid-template-columns`를 "숫자fr 2~3개"만 허락). 단 안을 누르면 위 버튼 줄(2단·3단 바꾸기, 같은 폭으로, 위로·아래로, 단만 풀기, 단 삭제) + 칸 사이 금색 선(`.col-handle`, 편집 중에만, 저장 때 빠짐) → 끌면 1% 단위, 한 칸 최소 15%(`MIN_COL`). 4px 넘게 움직여야 끌기로 침(그냥 누르면 안 바뀜). **비율 숫자 더블클릭 → 직접 입력**(`editFracs`: "50 : 35 : 15"·"60 40"·"6:4" 다 됨, 합이 100이 아니면 비율대로 맞춤, 칸 수가 다르거나 15% 미만이면 빨간 칸 + 안내, Enter 적용·Esc 취소·바깥 누르면 적용, Enter·Esc 뒤 커서를 단으로 돌려놔 금색 선 유지, 스크롤해도 따라감). 블로그: 본문보다 넓게 1024px(`styles.css`), 휴대폰(640px 이하)은 위아래로 쌓기(`content.css`). 칸 지키기: 칸 맨 앞 Backspace·맨 끝 Delete는 무시, 칸을 넘는 범위 지우기는 막고 안내, 칸 안 사진 지우기·옮기기는 그 칸 안에서만(`unitOf`). 코드: `editor.js`의 `drawHandles`·`placeHandles`·`pickLayout`·`readFracs`.
  - **"쿠팡 상품" 버튼 = 쿠팡 파트너스 공식 API** (2026-12-02): 편집기에서 상품 이름 검색 → 사진·이름·가격 10개 → 고르면 사진 든 링크 카드(`a.link-card`, 사이트 "쿠팡", 로켓배송이면 설명에 표시, 가격은 바뀌니 카드엔 안 넣음). 서버 `GET /api/coupang/search?q=`(`coupangSearch`, HMAC 서명, 같은 검색어 1시간 기억 — 쿠팡 API는 시간당 횟수 제한). 열쇠는 `.env`의 `COUPANG_ACCESS_KEY`·`COUPANG_SECRET_KEY`(서버만 읽음, 화면·블로그로 안 보냄). 
    - 왜 API인가: 짧은 주소는 열리지만(302) 쿠팡 상품 페이지가 정직한 접속을 403으로 막음(2026-12-02 실제 확인). 티스토리는 카카오 로봇이라 쿠팡이 허락해 줘서 사진 박스가 됨(사진은 카카오 서버에 복사. 글자는 정상 — 한때 "깨져 있다"고 한 건 터미널 출력 문제였음).
    - 시험용 복사본에서 쓸 때: 열쇠 파일은 복사하지 않고 scratchpad의 실행 도우미가 `.env`에서 읽어 메모리로만 넘김(`readEnv`가 실행 환경 값도 읽음).
  - **키보드로 블록 지우기** (2026-12-02, `editor.js`의 `keyDeleteBlocks`): 블록(사진·영상·쿠팡 박스·링크 카드)은 `contenteditable=false`라 브라우저 기본 지우기가 건너뛰어서 Ctrl+A+Delete로도 안 지워졌어요. 이제 ① 여러 줄·전체를 고르고 Delete/Backspace → 걸친 블록도 함께 지움 ② 블록 바로 아래 줄 맨 앞 Backspace / 바로 위 줄 끝 Delete → 블록을 먼저 고르고, 한 번 더 누르면 지움. Ctrl+Z 되돌리기 됨. (원래 방법: 블록 클릭 → Delete 또는 위 "블록 빼기")
  - **표·강조 상자·접는 글·인용 삭제 버튼** (2026-12-02): 그 안에 커서를 두면 편집기 위 버튼 줄(`.re-context`)에 빨간 "표 삭제 / 상자 삭제 / 접는 글 삭제 / 인용 삭제"(`wrap-del`, 안의 글까지 통째로, Ctrl+Z 됨). "…만 풀기"는 겉 상자만 벗기고 글은 남겨요(인용은 출처 줄도 문단으로).
  - **글쓰기 "미리보기" 버튼** (2026-12-02, 임시저장 왼쪽): 저장 안 한 지금 내용을 화면 가득한 창에서 진짜 블로그 글 페이지 모양으로. `admin.js`가 `collect()` 값을 브라우저 칸 `by_yongbi:preview`에 넣고 iframe으로 `/index.html?preview=1`을 열면, `app.js`의 `PREVIEW`가 그 글을 글 목록에 끼워 넣고 `renderPost`만 그려요(블로그 안 링크는 막음, 창 닫으면 칸 지움). `/index.html`은 admin.yongbi.cloud에서도 열려서 서버 수정 없음.
  - **배포할 때 디자인 파일 번호 붙이기**: `deploy.js`가 `styles.css?v=배포번호`, `content.css?v=…`로 바꿔 써요 → 배포 직후에도 새 디자인이 바로 보여요.
  - **글 여러 개 한 번에** (2026-12-02): 관리자 글 목록에 체크 칸 · "모두 선택"(지금 보이는 글만). **줄의 빈 곳을 누르면 선택/해제, Shift+빈 곳 = 범위 선택, 제목 글씨(링크)를 누르면 수정 화면**(2026-12-02 사용자 요청). 고르면 위에 도구줄: 발행 · 임시저장으로 · 카테고리 이동 · 고정 · 고정 해제 · 삭제 · 선택 해제(발행·내리기·삭제는 확인 창에 제목 목록). 서버 `POST /api/posts/bulk {ids, action, value}` 가 한 번에 처리하고 한 번만 저장해요(`admin.js`의 `pagePosts`, `runBulk`).
  - **글 고정** (2026-11-30): 관리자 글 목록의 "고정" 버튼(글쓰기의 "맨 위에 고정"과 같음). 여러 개 가능, 누른 순서대로 1, 2, 3…
    - (2026-12-02) 관리자 목록의 **고정 번호는 카테고리마다 1번부터 따로**(저장 값은 그대로 고정한 시각). 메인 대표 글 = 카테고리와 상관없이 가장 먼저 고정한 발행 글 → 목록에 골드 "메인 대표" 배지.
    - (2026-12-02) 관리자 **글 목록에서만** 카테고리 이름·고정 배지를 카테고리 색으로: youtube 빨강 `#ff8585` · review 분홍 `#f28be0` · music 보라 `#a8a4ff` · blog 하늘 `#74c0fc` · video 청록 `#63e6e2` (`admin.css`의 `--cat-*`). 골드·갈색·주황·발행 초록·삭제 빨강과 겹치지 않게, 가장 어두운 줄에서도 대비 5.0 이상. 메인 대표 배지는 골드 그대로.
    - `pinned` 값 = 고정한 시각(숫자), 0이면 고정 안 함. 예전 `true`는 1로 봐요. 다시 저장해도 순서는 그대로(`server.js`의 `setPin`).
    - 블로그: 1번 고정 글이 메인 대표 글, 메인 칼럼·카테고리 페이지·youtube 목록에서 고정 글이 맨 위(`app.js`의 `pinFirst`).

## 주요 파일
| 파일 | 역할 |
| --- | --- |
| `index.html`, `app.js`, `styles.css` | 블로그 화면 |
| `content.css` | 글 본문 모양. 블로그와 편집기가 같이 써요 |
| `slug.js` | 글 제목 → 주소 이름 (블로그와 배포가 같이 써요) |
| `sanitize.js` | 글 HTML 안전 검사기. 허락한 태그, 스타일, iframe(유튜브·사운드클라우드·스포티파이·비메오·인스타그램)만 남겨요 |
| `md.js` | 예전 마크다운 글 보여 주기 |
| `posts.js`, `profile.js` | 관리자 서버가 만드는 공개용 데이터 |
| `admin/server.js` | 관리자 서버. 로그인, API, 예약 발행, 링크 미리보기, 터널 실행을 맡아요 |
| `admin/admin.js`, `admin/index.html` | 관리자 페이지 화면 (글, 미디어, 프로필, 설정, 배포) |
| `admin/editor.js`, `admin/editor.css` | 보이는 그대로 편집하는 글쓰기 편집기 |
| `admin/deploy.js` | `site` 브랜치로 배포. 공개 파일 목록은 `PAGE_FILES`에 있어요 |
| `admin/data/` | 실제 글, 비밀번호, 터널 설정. **비공개** |
| `worker/search-stats.js` | 방문자 검색어를 모으는 Cloudflare Worker (stats.yongbi.cloud). 글 상세 사이드바 "많이 검색된 태그"에 써요 |
| `admin/deploy-worker.js` | 위 Worker를 Cloudflare에 올리기. **토큰에 Workers 스크립트·KV·Workers 경로 편집 권한이 필요해요 (2026-11-29 기준 아직 없음)** |
| `STEPS.md` | 단계별 학습 기록 |

## 지금까지 한 단계
1. 기본 블로그를 만들었어요. 다크 초콜릿 테마와 메뉴 6개예요.
2. 관리자 전용 페이지를 만들었어요. 로그인, 글 관리, 미디어 보관함, 프로필 수정, 설정을 할 수 있어요.
3. 미디어 기능을 넣었어요. 글 상세 페이지, 영상과 음악, 유튜브, 사진 크게 보기가 있어요.
4. 인터넷에 공개했어요.
   - GitHub Pages와 도메인 yongbi.cloud를 연결했고, admin.yongbi.cloud는 터널로 열었어요.
   - Hallmark로 디자인을 다듬었어요.
5. **편집기를 업그레이드했어요.** 관리자 사이드바에 실수로 넣었던 Codex 메뉴도 지웠어요.
   - 글자 꾸미기: 색, 형광펜, 크기, 정렬
   - 사진 기능: 크기와 위치 조절, 갤러리, 끌어다 놓기
   - 다른 사이트 화면 넣기: 유튜브, 스포티파이, 인스타그램
   - 글 구성 블록: 표, 강조 상자, 접는 글, 링크 카드, 인용과 출처
   - 편의 기능: 자동 저장, 태그, 대표 글 고정, 예약 발행
6. **메인 화면을 매거진 구조로 바꾸고, 골드 + 블랙 배색과 새 폰트로 바꿨어요.** (bombmagazine.org 참고) 2026-11-29에 깃허브에 올리고 배포까지 했어요.
   - 오른쪽에서 왼쪽으로 흘러가는 최신 글 띠(헤더 바로 아래) → 대표 글 → 카테고리별 칼럼 4칸
   - (2026-11-30) 아래쪽을 "카테고리를 위에서 아래로 쌓고, 줄마다 새 글 3개를 3:4 사진 상자로" 바꿨어요(chilloen.com/blog 참고 → 디자인 점검 후 매거진식으로, `app.js`의 `catRow`·`boxCard`)
   - 관리자 사이드바의 🚀 배포하기를 맨 위로 옮기고 주황색으로 강조했어요
7. **(2026-11-29~30) 주소·카테고리·관리자 기능을 키웠어요.** 주소를 `/main/…` 형식과 글 제목 주소로, youtube 포트폴리오 카테고리, 글 고정(여러 개·순서), 유튜브 썸네일 자동 사용(큰 크기부터), 편집기 링크 플레이어·블록 잘라내기, 카테고리 사이드바, 복사 막기(오른쪽 클릭·복사·끌기 금지, 검색창만 예외).
8. **(2026-11-30, 배포함) yongbi 약력 페이지 — 토성 공전 점성술 카드**, 관리자 약력 카드 편집기, 글 본문 키우기, 로고 yongbi.cloud.

## 다음에 할 수 있는 일
- **보류 (2026-12-01): 푸터에 구글 애드센스.** 사용자가 "나중에" 하기로 함. 순서: ① 사용자가 애드센스 가입 → 게시자 ID(`ca-pub-…`) 받기 ② `<head>`에 애드센스 스크립트 + 배포 때 `ads.txt` 생성 ③ 심사(예시 글 7개는 내리고 직접 쓴 글 10~20개 권장, 개인정보처리방침 페이지 권장) ④ 승인 후 광고 슬롯 번호로 푸터 광고 칸(사이트 디자인에 맞게).
- **yongbi 페이지 마무리:** ① 사용자가 관리자 프로필 "약력 카드"에서 실제 사진 3장 + 실제 약력 입력(같은 분위기 사진 권장) ② 사용자 확인 후 배포.
- **보류 중 (2026-11-29): "많이 검색된 태그" 박스.** `app.js`의 `SEARCH_TAGS_ON = false`로 꺼 뒀어요(박스 안 나옴, 검색어 안 보냄). 다시 하려면 ① Cloudflare 토큰에 Workers 권한 추가 → ② `node admin/deploy-worker.js` → ③ `SEARCH_TAGS_ON = true`. 그다음 구글 서치 콘솔 검색어 연결이 남아 있어요.
- **"배포해줘"**: 관리자 페이지의 🚀 배포하기와 같아요. 새 파일 `content.css`와 `sanitize.js`가 함께 올라가야 새 편집기로 쓴 글이 제대로 보여요.
- **"깃허브에 올려줘"**: 새로 바꾼 내용을 `main` 브랜치에 커밋하고 푸시해요.
- 정리할 것(**승인받은 뒤에만**):
  - `c:\Users\kyp02\my-homepage\.playwright-mcp\`: 테스트 스크린샷 폴더

## 알아두면 좋은 것
- **사용자가 "밤티"라고 하면** = 촌스럽고 어설퍼 보인다는 뜻이에요. 디자인 도구(`ui-ux-pro-max` 검색 + Hallmark `sloplint.mjs styles.css`)로 점검하고, Playwright로 크기·위치를 **실제로 재서** 원인을 표로 보여 준 뒤 고쳐요. 사이트 스타일은 평평한 매거진(모서리 0~2px, 얇은 선, 골드는 한 군데만)이라 둥근 앱 카드·기울어진 종이 더미·굵은 그림자는 안 어울려요.
- **Hallmark sloplint**: `node ~/.claude/skills/hallmark/scripts/sloplint.mjs styles.css` → 실패 0·경고 0 유지. 예외는 `styles.css` 맨 위에 `/* Hallmark · waive 규칙 · 근거 · 이유 */` 형식으로 기록(지금 38ii 하나: 메인 카테고리 제목 이탤릭).
- **미리보기는 웨일 전체화면으로**(크롬 아님): `Start-Process whale.exe -ArgumentList "--user-data-dir=$env:TEMP\yongbi-preview-whale","--start-fullscreen","--new-window","--no-first-run","--no-default-browser-check","주소"`
- **관리자 화면 시험용 복사본:** 블로그 파일과 `admin/*.js|css|html`, `admin/data/posts.json`만 임시 폴더에 복사 → `PORT=3001 node admin/server.js`. `auth.json`·`tunnel.yml`은 복사하지 않아요(비밀번호는 처음 화면에서 새로 정함, 터널 안 켜짐).
- **서버(`admin/server.js`)를 고치면 관리자 서버를 다시 켜야 반영돼요:** `stop-admin.cmd` → `wscript admin\start-hidden.vbs`. 블로그 화면 파일(app.js, styles.css 등)은 새로고침만 하면 돼요.
- 테스트할 때는 진짜 데이터 대신 복사본을 다른 포트(예: 3001)에서 띄워요. 브라우저 확인은 Playwright로 해요.
- 스크린샷은 `c:\Users\kyp02\my-homepage` 아래에만 저장할 수 있어요.
- 예약 발행은 그 시각에 관리자 서버가 켜져 있어야 해요. 서버는 60초마다 확인하고 자동으로 배포해요.
- 관리자 서버를 다시 켜면 다시 로그인해야 해요.
