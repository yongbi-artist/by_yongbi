# by_yongbi 블로그: 작업 이어가기 안내

새 대화를 시작하면 Claude가 이 파일을 먼저 읽어요. 지금까지 한 일과 지켜야 할 규칙을 모아 두었어요.

## ⭐ 지금 상태 (2026-12-07, 대화 끝날 때 정리)
- **인터넷(yongbi.cloud)에 마지막 배포:** site `c260aec` (2026-12-11, 파일 85개 — 본문 PDF 받기 카드 모양·안전 검사까지)
- **2026-12-07: 고정 순서 직접 정하기 (배포함 `97b0823`, 깃허브 main 푸시함, 관리자 서버 다시 켬):** 관리자 글 목록의 "고정 N" 배지 = 번호 고르는 칸(`admin.js` `pinSelect`, 카테고리 안 고정 글 2개 이상일 때만, `admin.css` `select.pin-order`). 고르면 `PUT /api/posts/:id/pin-order {rank}`(`server.js`) → 그 카테고리 고정 글들의 pinned 숫자를 새 순서대로 나눠 줌(다른 카테고리 그대로, 새로 고정한 글은 여전히 맨 뒤). 시험용 3001 에서 API·화면 확인함. ⚠ 사용자가 "반영 안 됨"이라 한 건 블로그에 배포를 안 해서였음(관리자 순서 ≠ 인터넷 posts.js) — 순서 바꾼 뒤 배포해야 블로그에 보인다고 안내. 그 뒤 **번호 바꾼 직후 색 표시** 추가(옮긴 줄 `pin-moved` 진한 골드 + 왼쪽 굵은 띠, 밀려난 줄 `pin-shifted` 옅은 골드, 3초 뒤 원래 색, `admin.css` `@keyframes pin-flash`). 상태 칸 `.status-stack`(inline-grid): 고정 칸 폭 = 위 발행됨 배지 폭(고정 칸에 `contain: inline-size`, 51.9px 같음 확인). Playwright MCP 가 다른 창에 잡혀 있으면 scratchpad `pin-ui-test.js` 처럼 npx 캐시의 playwright 로 크롬을 따로 띄워 시험.
- **2026-12-07 (배포함 `4b9d17a`, 깃허브 main `ee13997` 푸시함):** ① 메인 아래 카테고리 줄 = 대표 글 포함 그 카테고리 최신 글(`renderHome` 의 `catRow(cat, pinFirst(sorted))`, 대표 글은 흐르는 띠에서만 뺌). ② 영상(본문 속·맨 위 대표 영상) = 본문 글 폭 760px(`styles.css` `.post-hero:has(.embed, video)`, 넓게 규칙에서 youtube·vimeo·video 뺌). 갤러리·전체 사진·단 나누기는 그대로 1024px.
- **깃허브 `main`에 올라간 마지막 것:** `d719ce0` (2026-12-07). 코드 변경은 전부 푸시됨. 이 `CLAUDE.md` 마지막 정리만 커밋 안 함(다음 작업 기준점 커밋에 같이 넣으면 됨).
- **관리자 서버:** 2026-12-05 에 최신 server·deploy·seo 로 다시 켬. 그 뒤 서버 쪽 파일은 안 고침 → 다시 켤 필요 없음. 관리자 화면 파일(admin.js·css)은 새로고침만 하면 됨.
- **시험용 복사본** `%TEMP%yongbi-admintest` (포트 3001): 대화 끝에 꺼 둠. 다시 쓸 땐 진짜 블로그 파일·`posts.js`·`categories.js`·`assets/uploads/` 를 먼저 복사(새로 올린 사진이 없으면 썸네일이 깨져 보임 — 12-07 사용자가 "에러"로 착각). 웨일로 휴대폰·태블릿 보기: `--app=주소 --window-size=420,900`(휴대폰)·`784,1000`(태블릿).
- **지금 카테고리(사용자가 관리자에서 정함, 12-05):** youtube · music · life(id `blog`, 이름만 Life) · review. Video 지움. 메뉴는 yongbi 다음 이 순서.
- **커밋 안 한 것 (일부러):** `posts.js`·`profile.js`(관리자가 자동으로 만드는 공개 데이터, 배포에는 들어감), `assets/uploads/` 사진들(약 31MB+, 사용자가 나중에 직접 백업하겠다고 함 — 묻기 전엔 올리지 않기).
- **⚠ 다음에 할 수 있는 일 / 보류**
  1. **애드센스 (2026-12-07 연결 시작):** 게시자 ID `ca-pub-3180242427929834`. `index.html` 머리에 애드센스 코드, `deploy.js` 가 `ads.txt` 만듦(관리자 서버 다시 켬). 다음: 배포 → 사용자가 애드센스에서 "사이트 확인"·심사 요청 → 승인 뒤 광고 자리. ⚠ 따라다니는 바닥글 안에 광고 단위를 직접 넣는 건 정책 위반 가능성 → 화면 아래 광고는 구글 자동 광고의 "앵커 광고" 추천(그러면 바닥글 높이 원래대로 가능). **개인정보처리방침 (2026-12-07, 배포함 `4484ec3`, 깃허브 main 푸시함):** 새 파일 `privacy.js`(`PRIVACY` = 제목·설명·본문 HTML, 문의 이메일은 맨 위 `CONTACT` 한 곳 — 비면 이메일 줄 안 나옴. 지금 `contact@yongbi.cloud` = 사용자가 Cloudflare 이메일 라우팅으로 만든 공개 문의 주소, 토큰에 이메일 읽기 권한 없음). 주소 `/main/privacy`(`app.js` `renderPrivacy`, `deploy.js` 가 `main/privacy.html` + 검색엔진용 본문, `PAGE_FILES` 에 privacy.js), 바닥글 링크 `.footer-link`(800px 이하에선 © 뒤 "yongbi.cloud" 숨겨 한 줄 유지), `server.js` `CAT_RESERVED` 에 privacy(관리자 서버 다시 켬). 내용: 직접 수집 없음 · 애드센스 쿠키/맞춤광고 끄기 · 구글 번역 googtrans 쿠키 · 글꼴 · 플레이어 · 제휴 링크 · GitHub Pages/Cloudflare. 바깥 서비스가 바뀌면 같이 고치기.
  2. **메인 대표 사진 잘림:** 정사각형 앨범 사진이 3:4 대표 칸에서 오른쪽이 잘림(12-07 알려 줌, 답 없음). 원하면 대표 칸 사진 위치 맞추기(약력 `photoPos` 같은 방식) 또는 칸 모양 바꾸기.
  3. **통계(12-05 질문만, 미착수):** 일일 조회수·유입 경로 = Cloudflare Web Analytics 제안, 구글 서치콘솔은 서비스 계정 + API 로 관리자에 불러오기 가능, 네이버 서치어드바이저는 공개 API 없음. 사용자가 "하자"고 안 함.
  4. **번역:** 지금은 구글 번역 위젯(공식 지원 끝난 방식). 멈추거나 검색 노출이 필요하면 "배포 때 언어별 페이지(/en/…) 만들기" 방식 제안해 둠.
  5. 약력 페이지: 사용자가 "일단 보류"(12-03). 실제 사진·약력·PDF 넣으면 배포, 카드 3개 `photoPos` 비어 있음.
- **2026-12-05: 관리자 "카테고리" 화면 (배포함 site `c20f505`, 파일 75개 · 깃허브 main 에 푸시함)**: 사이드바 ☰ 카테고리 → 이름 바꾸기, ↑↓ 순서, 색, 모양(사진 상자/목록=youtube 처럼), 메인에 보이기, 새로 만들기(최대 12개, 주소 이름은 만들 때만 정함: 영어 소문자·숫자·-), 지우기(글이 있으면 옮길 카테고리를 꼭 골라야 저장됨, 임시저장 글도 옮김). 목록은 새 파일 **`categories.js`**(서버가 씀, 배포에 포함) → `app.js`(메뉴·메인 줄·카테고리/목록 페이지), `seo.js`(`catList`), `deploy.js`(메뉴 링크 `data-cat` 다시 쓰기, `main/<id>.html`, 목록형은 10개씩 페이지), `server.js`(`GET/PUT /api/categories`, `cleanCats`), `admin.js`(`pageCategories`, 셀렉트·목록 색). 글이 없는 카테고리는 sitemap 에서 빠짐. 지운 카테고리 주소는 "찾을 수 없어요". 시험용(3001)에서 전부 확인, 진짜 관리자 서버 다시 켬(다시 로그인 필요).
- **2026-12-05: 국기 번역 + 모바일 머리말 (배포함 site `979720a` 파일 73개, 깃허브 main 에 푸시함)**:
  - 검색창 옆 국기 버튼 🇰🇷 🇬🇧(영국, 사용자 요청) 🇨🇳 🇯🇵 = 구글 번역 위젯(`index.html` `.langs` + `#google_translate_element`, `app.js` `langSwitch`). 구글 스크립트는 국기를 누르거나 쿠키 `googtrans`가 있을 때만 받음. 고른 말은 쿠키로 다른 페이지에도 유지, 한국어 국기 = 쿠키 지우고 새로고침. 구글 흰 상자·위 띠·말풍선은 CSS로 숨김. **메뉴·로고·카테고리 사이드바는 번역 안 함**(`notranslate`, 사용자 요청: 카테고리는 영어 유지). 구글이 이 위젯을 새 사이트에 공식 지원하지 않음 → 멈추면 다른 방법 필요. 기계 번역 실수 있음("결"→Conclusion).
  - 메뉴 링크를 `<div class="nav-links">`로 감쌈(넓은 화면은 `display: contents`라 그대로). CSS `.nav > a` → `:is(.nav, .nav-links) > a`. `buildNav`는 yongbi 링크 뒤에 넣음. 배포 `data-cat` 다시 쓰기 정상.
  - 휴대폰(700px 이하): 국기는 로고 줄 오른쪽, 메뉴는 한 줄 + 손가락 옆으로 밀기(오른쪽 흐림 = 더 있음, 끝이면 `at-end`로 없앰, 지금 메뉴가 밀려 있으면 보이게 옮김).
  - 대표 글 사진: 휴대폰(600px 이하) 3:4 폭 가득, 태블릿(601~800) **16:10 폭 가득**(사용자가 B안 고름, 바탕화면 tablet-*.png 비교), 컴퓨터 그대로.
  - sloplint 실패 0.
- **2026-12-07: 바닥글 늘 화면 아래에 붙어 따라다님**(사용자 요청: 나중에 바닥글에 광고 넣을 것) `.site-footer { position: sticky; bottom: 0 }`, 늘 보이니 낮게(컴퓨터 61px·휴대폰 53px 한 줄, 위 선). 광고 넣을 때 높이 다시 정하기. 배포함 site `3ef50be`(아래 두 항목도 같이), 깃허브 main 에 푸시함.
- **2026-12-07: 페이지마다 너비가 15px 다르던 것 고침**: 글이 짧아 스크롤바 없는 페이지(music·life·review) vs 긴 페이지(메인·youtube·yongbi) → `styles.css` `html { scrollbar-gutter: stable; }` 로 스크롤바 자리 늘 비워 둠. 배포·푸시함(3ef50be / d719ce0).
- **2026-12-07: 메인 대표 글 = 가장 최신 글**(사용자 결정: 메인 대표는 따로 정하지 않고, 고정은 카테고리 안에서만). `app.js` `renderHome` 의 `first = sorted[0]`, 관리자 글 목록 "메인 대표" 배지 없앰, 글쓰기 체크 이름 "카테고리 맨 위에 고정". 배포·푸시함(3ef50be / d719ce0).
- **2026-12-07: 메인 대표 글 아래 글 = 소제목**(`excerpt`, 없으면 요약 → 본문 앞부분, `app.js` 대표 글 `lead`). 카드·검색 설명은 그대로 요약. 배포함 site `693b9e9`, 깃허브 main 에 푸시함.
- **2026-12-03 대화에서 한 것** (전부 배포·푸시됨):
  - **사진 고르기 창:** 번호 원 숫자 가운데(이름 칸 `span` 여백을 물려받던 것, `editor.css` `.pick-no`) · 누르면 바로 선택(1~2초 걸리던 것 → `openPicker`의 `mark()`가 테두리·번호만 바꿈, 서버 목록은 올리기 때만 `draw(true)`).
  - **편집기: 영상 넣은 뒤 글이 안 써지던 문제** (`editor.js`): 블록(영상·사진·카드)은 `contenteditable=false`라 블록 옆·아래 빈 곳이나 블록 위를 누르면 커서가 갈 곳이 없었음. → `caretAfter(블록, before)`: 블록 아래(맨 위 블록 위 빈 곳이면 위) 줄로 커서, 줄이 없으면 빈 줄 만듦. 본문 여백 `mousedown`(누른 높이의 줄, 맨 아래보다 아래, 맨 위보다 위, 줄 사이 틈) + 블록을 고른 채 글자·한글(keyCode 229)·Enter → `keydown`에서 아래 줄로. 설명칸·Backspace 두 번 지우기는 그대로. 사용자가 "영상 아래 까만 곳"을 짚어 줘서 두 번째로 고침(첫 수정은 옆만 고쳤음 — 시험은 **아래 줄 없는 상태**도 꼭).
  - **프로필 고르기 창 = 프로필 사진만:** 프로필 화면의 고르기 창(프로필 사진·약력 카드 사진·PDF)은 프로필에서 올린 파일(주인 `profile`) + 지금 프로필에 쓰는 파일만, "글에 올린 사진도 보기"로 펼침(`admin.js`의 `pscope`, `openPicker` scope 에 `more`·`less`·`empty`).
  - **사진 위치 맞추기 (약력 카드·프로필 사진):** 고른 사진이 4:5 가 아니면 바로 `askPhotoPos` 창(4:5 칸에서 끌기·방향키(움직일 수 있는 방향만), 가운데로/취소/이대로 쓰기, 취소하면 안 바뀜) + "위치 맞추기" 버튼. 값 = CSS object-position "가로% 세로%" → 카드 `photoPos`, 프로필 `avatarPos`(`server.js`가 검사). 블로그 `renderAbout`·`renderAboutSimple`, 관리자 미리보기·사진 칸이 같은 값. 블로그 프로필 사진(`.portrait img`)은 원래 비율 → **4:5 cover** 로 바뀜(약력 카드가 없을 때만 보임). og 이미지는 원본 그대로.
  - **소제목 / 요약 나누기:** 글쓰기 제목 아래 칸 "요약" → **"소제목"**(데이터 이름 그대로 `excerpt`, 글 페이지 제목 아래 `.post-lead`만). 사이드바 새 **"요약"**(`summary`, 300자, 글자 수 안내 `#sum-count`) = 검색 결과 설명(meta description·og)·메인/카테고리 카드·youtube 목록·RSS·검색엔진용 목록. **요약이 비면 본문 앞부분 약 100자**(사용자 확정: 소제목이 있어도 본문 먼저, 본문 글자가 없을 때만 소제목). 영상·사진·쿠팡 박스·링크 카드 글자는 빼고 figure 안 설명(figcaption) 글자는 남김. 규칙은 `app.js`의 `sumOf`/`bodyLead` 와 `seo.js`의 `summaryOf`/`textOnly` 두 곳 — **같이 고치기**. AI 요약은 안 함(사용자가 고르지 않음).
  - **알려 준 것:** 태그는 검색 순위에 직접 효과 거의 없음(태그 페이지는 noindex, JSON-LD keywords 에만 들어감, 구글은 keywords 메타 무시) → 추천 글·내부 링크로 간접 효과. 실제로 효과 있는 건 제목·요약(설명)·본문 글자.
  - 배포 파일 수 변화 확인: 52→51 은 mixmix 글을 사용자가 임시저장으로 돌린 것(의도), 54→61 은 mixmix 다시 발행 + 새 태그 페이지 6개. 사용자가 "루프세터 대구편" 제목을 바꿔서 예전 주소는 찾을 수 없음(사용자 의도).
- **보류:** 애드센스(사용자가 "나중에"), Bing 웹마스터 통계 등록(IndexNow 로 Bing 노출은 이미 됨), "많이 검색된 태그"(Workers 권한 필요).
- **지난 대화(2026-12-02)에서 한 것** (자세한 건 아래 "프로젝트 한눈에 보기"):
  - 검색엔진 등록(구글·네이버·다음), IndexNow 자동 알림, RSS. 관리자 글 목록 여러 글 처리·카테고리 색.
  - **편집기 버튼 정리:** "HTML"(코드만: 쿠팡 iframe·HTML 코드, 퍼가기 코드) / "링크 카드"(링크만: 플레이어 또는 og 태그 사진 카드, 입력 창 없이 바로, 쿠팡·네이버 커넥트는 열지 않고 기본 카드) / **"쿠팡 상품"(쿠팡 파트너스 공식 API 검색 → 사진 박스, 사진은 광고차단에 안 막히게 coupangcdn 주소로)** / **"단 나누기"(2단·3단, 금색 선 끌기 + 비율 숫자 더블클릭 입력)**.
  - 편집기: 미리보기 버튼, 키보드로 블록 지우기, 표·강조 상자·접는 글·인용·단 **모서리 "✕ 삭제" 버튼**, 사진 버튼 **여러 장 고르기**, 고르기 창은 **이 글 사진만**(다른 글 사진도 보기 버튼).
  - 블로그: 수수료 안내 문구 자동(쿠팡/네이버 커넥트 각각), 링크 카드 사진 왼쪽, youtube 제목 이탤릭.
  - **약력(yongbi) 페이지 처음부터 새로 짬:** 토성·타로 카드 없앰 → 이름 탭 + 왼쪽 사진(버튼·스와이프) + 오른쪽 약력·포트폴리오 PDF 받기, 페르소나마다 메인 색(직장인 하얀색·DJ 짙은 남색·퍼커셔니스트 짙은 녹색). PDF 올리기 허락.
- **알아낸 사실(다시 조사하지 않아도 됨):**
  - 쿠팡: 짧은 주소는 열리지만 상품 페이지가 정직한 접속을 403으로 막음 → 링크만으로 사진 불가, 그래서 공식 API. API 링크의 `lptag=AF3061988` = 사용자 파트너스 ID(수수료 사용자에게 감). 링크를 열면 클릭이 잡히니 직접 열지 않기.
  - 네이버 쇼핑 커넥트: 커넥트 링크는 빈 JS 페이지, 스마트스토어는 로봇을 로그인 화면으로, 네이버 쇼핑 검색 API는 2026-07 종료(개발자센터 "검색" 새 신청 막힘, API HUB에도 상품 검색 없음) → 사진 자동 불가, 기본 카드 + "카드 고치기".
  - 티스토리·네이버 블로그 박스 글자는 정상이었음(한때 "깨졌다"고 한 건 터미널 출력 문제).
- **`.env`에 들어 있는 것:** `CLOUDFLARE_API_TOKEN`, `COUPANG_ACCESS_KEY`, `COUPANG_SECRET_KEY` (2026-12-02 정상 확인). 값은 절대 화면에 찍지 않기, 지우거나 덮어쓰지 않기. 칸 이름은 밑줄(_) 필수.
- **등록 표시는 지우지 말 것:** Cloudflare DNS TXT `google-site-verification`, `index.html`의 `naver-site-verification`, robots.txt 의 `#DaumWebMasterTool`(`seo.js` `DAUM_VERIFY`), IndexNow 열쇠 `c3b3ac3cca0653bbb62b78e2ebd05b27.txt`.
- **시험 방법:** 사용자에게 보여 줄 땐 **진짜 관리자**(새로고침)로 확인하게 하기 — 시험용 복사본 비밀번호(testpass123)를 설명 없이 알려 주면 "비밀번호를 바꿨냐"고 오해함. 내 시험은 `%TEMP%\yongbi-admintest`(포트 3001)에서. 쿠팡 검색 시험은 scratchpad 의 `run-test-server.js`가 `.env`에서 열쇠를 메모리로만 넘김(파일 복사 안 함). 시험용 복사본의 글·사진 데이터는 진짜와 다름(예전 깨진 쿠팡 박스 등).
- **시험할 때 주의:** 사이트를 속이는 접속(브라우저·카톡 흉내 User-Agent) 쓰지 않기. 배포·푸시는 사용자가 말할 때만. `server.js`·`deploy.js`·`seo.js`를 고치면 관리자 서버를 다시 켜야 함(`stop-admin.cmd` 전체 경로로 실행 → `wscript admin\start-hidden.vbs`), 다시 켜면 사용자가 다시 로그인해야 한다고 꼭 알리기.
- `c:\Users\kyp02\my-homepage\` 의 시험 스크린샷 png 111개는 2026-12-07 사용자 승인으로 휴지통에 보냄. 새로 생기는 스크린샷도 지우려면 사용자 승인. `.playwright-mcp\` 폴더는 그대로 둠.

- **2026-12-08: 편집기 제목 바꾸기 고침 (깃허브 main 푸시함, 관리자 화면 파일만 → 새로고침):** 글자 크기(span font-size)가 걸린 글을 골라 "큰/중간/작은 제목"으로 바꾸면 브라우저가 `font-weight: normal`까지 붙여 본문과 똑같이 보였음(사용자: "반응이 없어", aespa 글의 h4 "차갑고 강렬한…"이 실제로 그렇게 저장됨). `editor.js` `cleanHeadings`: 제목으로 바꾼 뒤 고른 범위의 h2~h4 안 font-size·font-weight 지우고 빈 span 풀기. 이미 저장된 그 줄은 사용자가 골라서 "본문" → "작은 제목"으로 다시 고르면 고쳐짐(시험함).

- **2026-12-08: youtube 목록에 소제목 (배포함 `d43ffe3`, 깃허브 main 푸시함):** 제목과 설명(요약) 사이에 글의 소제목(`excerpt`)을 금색(`--accent`)으로(`app.js` `ytItem` 의 `.yt-lead`, `styles.css`). 소제목이 없으면 안 나옴, 설명이 소제목과 같으면 설명은 뺌. youtube 글 5개 모두 소제목 있음.

- **2026-12-08: 구글 애널리틱스(GA4) 준비만 함 (측정 ID 기다리는 중, 배포·푸시 아직):** 사용자가 analytics.google.com 에서 속성·웹 스트림 만들고 측정 ID(G-…) 주기로 함(내가 GA 계정에 못 들어감). ID 받으면 ① `index.html` 의 `GA_ID = ""` 에 넣기 ② `privacy.js` 의 `ANALYTICS = true` + `UPDATED` 날짜 바꾸기(방문 통계 절 3번이 생기고 뒤 번호가 밀림) ③ 배포. 코드는 yongbi.cloud·www 에서만, `?preview=1` 이면 안 셈. 주소만 바뀌는 페이지 이동은 GA4 기본 "브라우저 기록 기반 페이지 변경"이 셈(GA 화면 향상된 측정 켜져 있는지 확인).

- **2026-12-11: 본문 PDF 파일 받기 (배포함 `c260aec`, 깃허브 main 푸시함, 서버 안 고침 → 관리자 새로고침만):** 편집기 "파일" 버튼(`editor.js` `actions.file`, `ICON.file`) → PDF 고르기 창(`admin.js` `PICKER.doc`, PDF 하나 고르기는 올리면 바로 들어감) → 본문에 `<figure class="file"><a class="file-dl" href="/assets/uploads/…pdf" download="이름.pdf">` 카드(`fileHTML`: PDF 표시 · 이름 · 크기 · 골드 "내려받기 ↓"). 카드를 누르면 "이름 바꾸기"(보이는 이름 + 저장 이름 같이, `file-name`). `sanitize.js`: a 에 `download` 허락하되 `assets/uploads/` 파일에만. 모양 `content.css` "파일 받기 카드". 배포는 `usedUploads` 가 글 속 PDF 를 자동으로 올림(서버 업로드 한도 100MB, GitHub 파일 한도도 100MB). 시험용 3001 에서 올리기 → 카드 → 이름 바꾸기 → 발행 → 블로그에서 "용비 포트폴리오 2026.pdf"로 내려받기까지 확인. 발행엔 대표 이미지/영상이 필요(원래 규칙).

- **2026-12-17: 문의하기 페이지 (Worker 올림 + 블로그 배포 26cd9aa 완료, 진짜 메일 도착 확인됨(사용자 테스트 OK), 푸시 아직. 토큰 "yongbi.cloud" 에 계정·Workers 스크립트 편집 / 영역·Workers 경로 편집 / 영역·이메일 라우팅 규칙 읽기 추가함. 새 Cloudflare 화면 캡처는 SetProcessDPIAware 해야 전체가 찍힘):** 메뉴 맨 끝 고정 링크 `contact`(`index.html` `data-fixed`, `buildNav` 가 안 지움) → `/main/contact`(`app.js` `renderContact`, `deploy.js` 가 `main/contact.html`, `server.js` `CAT_RESERVED` 에 contact). 양식(이름·답장 이메일·내용 + 숨은 칸 `website`) → **Cloudflare Worker `by-yongbi-contact`**(`worker/contact.js`, 주소 `contact.yongbi.cloud/send`) → Turnstile 확인(hostname yongbi.cloud) → `send_email` 로 `contact@yongbi.cloud` 규칙이 넘겨주는 메일함에(Reply-To = 문의한 사람). 올리기 `node admin/deploy-contact.js`(Email Routing 규칙에서 받는 주소를 찾아 묶음, 주소 화면에 안 찍음). **진행 (12-17):** 사이트 키 `app.js` 에 넣음, 비밀 키 `.env` 에 사용자가 넣음(35자 확인), `privacy.js` FORM=true·날짜 12월 17일로(배포 전). 토큰은 아직 DNS 권한만 → deploy-contact 실패(10000). **남은 일:** ① (끝남) 사용자가 Cloudflare Turnstile 위젯 만들기(호스트 yongbi.cloud) → 사이트 키는 `app.js` `CONTACT_FORM.siteKey`, 비밀 키는 사용자가 `.env` 에 `TURNSTILE_SECRET=` 한 줄 직접 추가 ② API 토큰에 권한 추가: 계정 Workers 스크립트(편집) / 영역 Workers 경로(편집)·DNS(편집)·이메일 라우팅 규칙(읽기) ③ `node admin/deploy-contact.js` ④ `privacy.js` `FORM = true` + `UPDATED` 날짜 ⑤ 블로그 배포. siteKey 가 비어 있는 동안은 페이지에 메일 주소만 보임. 시험: Worker 는 가짜 환경에서 11가지(정상·숨은 칸·Turnstile 실패·다른 출처·머리 주입 등) 통과, 페이지는 Cloudflare 시험용 키(1x000…AA)로 양식·실패·성공 화면 확인.
- **2026-12-17: 관리자 "통계" 페이지 (Worker 올림 · 서치콘솔 연결됨 · 블로그 배포함 57663c3, 실제 방문 1 셈 확인(privacy, 내 확인용) · 푸시 아직):** 사이드바 관리 > ↗ 통계 (`#/stats`, `admin.js` `pageStats`·`lineChart`·`gscSetup`, `admin.css` `.st-*`, 선 색 `--s-google/--s-naver/--s-rest` = dataviz 검사 통과). 기간 7·30·90일, 앞 기간 대비 %.
  - **방문 세기:** 블로그 `app.js` `countView`(route 끝에서, 글은 `post:<id>`, 메인 `home`) → `navigator.sendBeacon` → Worker `contact.yongbi.cloud/pv` (`worker/contact.js`, **Durable Object `Stats` SQLite**, 토큰 권한 추가 없이 됨). 저장 = 날짜(KST)·페이지·유입 종류(google/naver/daum/bing/youtube/sns/direct/`ref:사이트`)·횟수만, 400일 보관. 탭 첫 페이지만 "방문"(sessionStorage `yb_v`). yongbi.cloud 에서만, preview·webdriver·봇 UA 안 셈. **내 방문 빼기 = `yongbi.cloud/main?notrack=1`** (localStorage `yb_notrack`, `?track=1` 로 되돌림).
  - 읽기: 관리자 서버 `GET /api/stats?days=` (`server.js` `siteStats`, 10분 기억, `fresh=1`) → Worker `/stats` + `Authorization: Bearer STATS_KEY`(.env, `deploy-contact.js` 가 없으면 만들어 덧붙임). `test:` 로 시작하는 페이지는 점검용이라 뺌.
  - **구글 서치콘솔:** 서비스 계정 JSON 을 `admin/data/gsc-key.json` 에 두고 서치콘솔 사용자에 그 이메일 "제한됨" 추가 → `gscStats`(JWT RS256 직접 서명, 사이트 `sc-domain:yongbi.cloud` 우선). 연결 전엔 화면에 6단계 안내. 구글 숫자는 2~3일 늦어서 그래프는 마지막 보고일까지만. 네이버 서치어드바이저는 공개 API 없음 → 네이버는 유입 횟수만.
  - Cloudflare: Durable Object 때문에 계정에 workers.dev 이름 `yongbi-cloud` 만듦(API). 개인정보처리방침 `privacy.js` `VISITS = true` → 3번 "방문 통계 (직접 집계)" 절, 뒤 번호 `X` 만큼 밀림.
  - **서치콘솔 연결 완료 (12-17):** 구글 클라우드 프로젝트 `yongbi-cloud-stats`, 서비스 계정 `stats-reader@yongbi-cloud-stats.iam.gserviceaccount.com`, 열쇠 `admin/data/gsc-key.json`. 서치콘솔 "사용자 추가"는 "이메일 찾을 수 없음"으로 실패 → 대신 **Site Verification API 로 서비스 계정을 yongbi.cloud 소유자로 확인**(Cloudflare DNS 에 TXT `google-site-verification=…` 한 줄 추가, 코멘트 "Google Search Console 통계용…") + webmasters `sites.add sc-domain:yongbi.cloud` → `siteOwner`. ⚠ **이 TXT 줄을 지우면 통계 연결이 끊김** (사용자 원래 TXT 도 그대로 둠). 스크립트는 scratchpad 의 gsc-verify.js 였음(다시 필요하면 같은 순서: token → TXT 추가 → webResource insert → sites PUT).
  - 시험: 시험용 복사본 + 가짜 통계 서버(scratchpad mock-stats.js, MOCK_GSC)로 화면·정렬·툴팁·기간 확인. 실제 Worker `/pv`·`/stats` 확인(다른 사이트·봇 안 셈, 열쇠 없으면 401).

## 꼭 지킬 규칙
- **항상 한국어로 대답하기.** 사용자는 웹 개발을 배우는 초보라서 쉬운 말로 설명해야 해요.
- **무엇이든 지우기 전에는 먼저 승인받기.** 파일, 글, 저장소, 브랜치, DNS, 토큰이 모두 해당돼요.
- **`.env`(`CLOUDFLARE_API_TOKEN`, `COUPANG_ACCESS_KEY`, `COUPANG_SECRET_KEY`)는 지우지도 덮어쓰지도 않기.** 값은 화면에 출력하지 말고 스크립트 안에서만 읽어요.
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
  - 메뉴는 yongbi 다음 카테고리(관리자 "카테고리" 화면 순서, 2026-12-07 기준 youtube · music · life · review) / 검색 / 국기예요.
  - **youtube** (2026-11-30): 영상 포트폴리오 목록 페이지(`main/youtube`, 10개씩 `main/youtube/2` …). 왼쪽 16:9 썸네일 + 오른쪽 제목·설명(글의 "요약"), 사이에 흘러가는 필름 구분선. 썸네일에 마우스를 올리면 소리 없이 자동 재생, 누르면 글 본문으로 가요.
    - 관리자 글쓰기에서 카테고리 youtube + 대표 영상에 유튜브 주소. 대표 이미지를 안 고르면 유튜브 썸네일을 자동으로 써요(`app.js`의 `thumbOf`).
    - 메인 카테고리 줄에는 youtube를 넣지 않아요(`HOME_COLUMNS`). 흐르는 띠·대표 글에는 나올 수 있어요.
  - **yongbi(약력) 페이지 = 페르소나 소개** (2026-12-02 처음부터 새로 짬. 예전 토성·타로 카드는 "안 예쁘다"는 평을 듣고 없앰, 배포함):
    - 위: 이름 탭(`01 직장인` …, role=tablist, ← → Home End) / 왼쪽: 4:5 사진 + 아래 `02 / 03`·이전·다음 버튼(48px), 사진을 가로로 40px 넘게 밀어도 넘어감(세로 스크롤 유지), 저절로 넘어가지 않음 / 오른쪽: 이름(`--display`)·한 줄 소개·메인 색 짧은 선·설명·약력(연도는 메인 색)·**포트폴리오 받기(PDF)** 버튼(이 페이지의 유일한 주된 버튼, PDF 있을 때만). 아래 관심사·링크.
    - **페르소나마다 메인 색**(`color`): 탭 밑줄·번호·연도·구분선·사진 아래 줄·받기 버튼에만. `app.js`의 `personaColors`가 `--pc`(고른 색)·`--pc-text`(어두운 배경 위 글자로 4.5:1 될 때까지 흰색을 섞음)·`--pc-ink`(버튼 글자 검정/흰색) 계산. 색 없으면 사이트 골드. (2026-12-02) 짙은 색 대비: `--pc-line` = 배경과 3:1 될 만큼만 밝힌 선용 색(탭 밑줄·짧은 선·사진 아래 줄·버튼 테두리), 버튼 바탕은 고른 색 그대로. **사용자 지정 색:** 직장인 `#ffffff`(하얀색) · DJ `#1f3a7a`(짙은 남색) · 퍼커셔니스트 `#1b5e3f`(짙은 녹색).
    - 주소 `?p=2`로 그 페르소나 바로 열기(공유용, replaceState). 바꿀 때 사진은 방향에 맞춰 밀려 들어오고 글은 아래에서 올라옴, 움직임 줄이기 설정이면 없음. 화면 읽기용 안내(aria-live).
    - 코드: `app.js`의 `renderAbout`(+`personaColors`), CSS는 `styles.css`의 "⑥-2 [약력]". 860px 이하는 위아래(탭→사진→글). sloplint 실패 0.
    - 데이터: `profile.js`의 `PROFILE.personas` = [{ label(직장인·DJ·퍼커셔니스트), photo, color("#rrggbb"), portfolio(assets/uploads/…pdf), headline, bio, history: [{ when, what }] }]. 화면에 "페르소나"라는 말은 쓰지 않아요(사용자 요청).
    - **역할 이름 글꼴 확정 (2026-11-30, 사용자 확정):** `--display` = 영어 Playfair Display 이탤릭 + 한글 **나눔명조 Bold**(반듯하게, `font-synthesis: none`). `.role-name`에 써요.
    - **PDF 올리기** (2026-12-02): 미디어에 `.pdf`(kind `doc`) 허락, 앞부분이 `%PDF-`가 아니면 거절. 관리자 고르기 창 `openPicker("doc")`. 쓰는 중인 PDF·카드 사진은 미디어 삭제가 막혀요(`usedBy`). 배포는 profile.js 에 적힌 uploads 파일을 자동으로 올려요.
    - 관리자 서버는 `personas`를 받아서 검사·저장하고, 안 보내면 원래 것을 그대로 둬요(`server.js` PUT /api/profile). **관리자 → 프로필 → "약력 카드"**에서 고쳐요: 카드 탭(최대 6개, 추가·삭제·앞뒤 순서), 사진 고르기, 카드 이름·한 줄 소개, **메인 색**(골드·코랄·로즈·바이올렛·블루·스카이·민트·라임 + 직접 고르기, `.pc-swatch`), **포트폴리오 PDF** 고르기·빼기, 설명, 약력 줄 추가·삭제·↑↓. 오른쪽 미리보기는 새 페이지 모양(사진+메인 색). 이름 없는 카드는 저장 전에 막아요(`admin.js`의 `drawPersonas`).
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
    - **사진 주소 (2026-12-02 고침):** API의 `productImage`는 `ads-partners.coupang.com/image1/…` = 광고 연결 주소(302로 진짜 사진 `…coupangcdn.com/…`에 넘겨줌)라서 광고 차단기에 막혀 박스에 사진이 안 보였어요(사용자 화면에서 실제 발생). `coupangSearch`가 검색 때 HEAD로 진짜 사진 주소를 알아내 바꿔 넣어요(못 알아내면 원래 주소). 차단기 흉내(ads-partners 막기)로 시험해서 사진 보임 확인.
    - **링크 카드 사진은 왼쪽** (2026-12-02 사용자 요청, `content.css`의 `.rich a.link-card` 160px 사진 | 글, 휴대폰은 사진 위). 모든 링크 카드(쿠팡·네이버·일반)에 똑같이 적용.
    - 수수료: API가 주는 링크(`link.coupang.com/re/AFFSDP?lptag=AF3061988…`)의 lptag 가 사용자 짧은 주소와 같은 `AF3061988` → 사용자 계정으로 잡힘(2026-12-02 확인).
    - 왜 API인가: 짧은 주소는 열리지만(302) 쿠팡 상품 페이지가 정직한 접속을 403으로 막음(2026-12-02 실제 확인). 티스토리는 카카오 로봇이라 쿠팡이 허락해 줘서 사진 박스가 됨(사진은 카카오 서버에 복사. 글자는 정상 — 한때 "깨져 있다"고 한 건 터미널 출력 문제였음).
    - 시험용 복사본에서 쓸 때: 열쇠 파일은 복사하지 않고 scratchpad의 실행 도우미가 `.env`에서 읽어 메모리로만 넘김(`readEnv`가 실행 환경 값도 읽음).
  - **글쓰기 사진 고르기 = 여러 장 + 이 글 사진만** (2026-12-02): "사진" 버튼도 여러 장(누른 순서대로 한 장씩 들어감, 한 칸에 모으려면 "갤러리"). 고르기 창에서 새로 올린 파일은 바로 골라짐. 글쓰기의 모든 고르기 창(사진·갤러리·영상·대표 이미지·대표 영상)은 **이 글에서 올린 파일 + 이 글에 이미 들어 있는 파일만** 보이고, 위 "다른 글 사진도 보기"로 펼침. 서버가 올린 파일의 주인(글번호, 새 글은 `new-…` 임시표 → 처음 저장 때 글번호로)을 `admin/data/media-owners.json`에 기록(`OWNER_FILE`, `POST /api/media?owner=`, 새 글 저장 때 `uploadKey`). 이 기능 전에 올린 파일은 주인이 없어서, 글에 들어 있지 않으면 "다른 글 사진도 보기"에서만 보여요. 코드: `admin.js`의 `openPicker`(`scope`), `pageEdit`의 `uploadKey`·`usedHere`. 미디어 라이브러리·프로필 고르기 창은 전부 보여요.
  - **키보드로 블록 지우기** (2026-12-02, `editor.js`의 `keyDeleteBlocks`): 블록(사진·영상·쿠팡 박스·링크 카드)은 `contenteditable=false`라 브라우저 기본 지우기가 건너뛰어서 Ctrl+A+Delete로도 안 지워졌어요. 이제 ① 여러 줄·전체를 고르고 Delete/Backspace → 걸친 블록도 함께 지움 ② 블록 바로 아래 줄 맨 앞 Backspace / 바로 위 줄 끝 Delete → 블록을 먼저 고르고, 한 번 더 누르면 지움. Ctrl+Z 되돌리기 됨. (원래 방법: 블록 클릭 → Delete 또는 위 "블록 빼기")
  - **표·강조 상자·접는 글·인용 삭제 버튼** (2026-12-02): 그 안에 커서를 두면 편집기 위 버튼 줄(`.re-context`)에 빨간 "표 삭제 / 상자 삭제 / 접는 글 삭제 / 인용 삭제"(`wrap-del`, 안의 글까지 통째로, Ctrl+Z 됨). "…만 풀기"는 겉 상자만 벗기고 글은 남겨요(인용은 출처 줄도 문단으로). **(2026-12-02 추가) 사용자가 "삭제 버튼이 안 보인다" → 고른 상자(표·강조 상자·접는 글·인용·단)의 오른쪽 위 모서리에 빨간 "✕ ○○ 삭제" 버튼**(`.block-del`, `placeBlockDel`·`deleteBox`, 편집기 밖 레이어라 글에 안 섞임). 올리면 지울 상자에 빨간 테두리(`.del-preview`), 지운 직후엔 다음 클릭·키 입력까지 숨김(두 번 눌러 옆 상자까지 지우지 않게).
  - **글쓰기 "미리보기" 버튼** (2026-12-02, 임시저장 왼쪽): 저장 안 한 지금 내용을 화면 가득한 창에서 진짜 블로그 글 페이지 모양으로. `admin.js`가 `collect()` 값을 브라우저 칸 `by_yongbi:preview`에 넣고 iframe으로 `/index.html?preview=1`을 열면, `app.js`의 `PREVIEW`가 그 글을 글 목록에 끼워 넣고 `renderPost`만 그려요(블로그 안 링크는 막음, 창 닫으면 칸 지움). `/index.html`은 admin.yongbi.cloud에서도 열려서 서버 수정 없음.
  - **배포할 때 디자인 파일 번호 붙이기**: `deploy.js`가 `styles.css?v=배포번호`, `content.css?v=…`로 바꿔 써요 → 배포 직후에도 새 디자인이 바로 보여요.
  - **글 여러 개 한 번에** (2026-12-02): 관리자 글 목록에 체크 칸 · "모두 선택"(지금 보이는 글만). **줄의 빈 곳을 누르면 선택/해제, Shift+빈 곳 = 범위 선택, 제목 글씨(링크)를 누르면 수정 화면**(2026-12-02 사용자 요청). 고르면 위에 도구줄: 발행 · 임시저장으로 · 카테고리 이동 · 고정 · 고정 해제 · 삭제 · 선택 해제(발행·내리기·삭제는 확인 창에 제목 목록). 서버 `POST /api/posts/bulk {ids, action, value}` 가 한 번에 처리하고 한 번만 저장해요(`admin.js`의 `pagePosts`, `runBulk`).
  - **글 고정** (2026-11-30): 관리자 글 목록의 "고정" 버튼(글쓰기의 "맨 위에 고정"과 같음). 여러 개 가능, 누른 순서대로 1, 2, 3…
    - (2026-12-02) 관리자 목록의 **고정 번호는 카테고리마다 1번부터 따로**(저장 값은 그대로 고정한 시각). (2026-12-07부터 메인 대표 글은 고정과 상관없이 가장 최신 글, "메인 대표" 배지 없음)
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
