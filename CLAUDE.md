# by_yongbi 블로그: 작업 이어가기 안내

새 대화를 시작하면 Claude가 이 파일을 먼저 읽어요. 지금까지 한 일과 지켜야 할 규칙을 모아 두었어요.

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
- 디자인은 **골드 + 블랙**이에요(2026-11-29에 다크 초콜릿에서 바꿈). 글꼴은 한글 Pretendard, 영어 제목 Space Grotesk, 로고만 이탤릭 Playfair "by_yongbi"예요.
  - 관리자 페이지(`admin/admin.css`)도 같은 골드 + 블랙이에요.
  - 메뉴는 yongbi / music / blog / review / video / youtube / 검색이에요.
  - **youtube** (2026-11-30): 영상 포트폴리오 목록 페이지(`main/youtube`, 10개씩 `main/youtube/2` …). 왼쪽 16:9 썸네일 + 오른쪽 제목·설명(글의 "요약"), 사이에 흘러가는 필름 구분선. 썸네일에 마우스를 올리면 소리 없이 자동 재생, 누르면 글 본문으로 가요.
    - 관리자 글쓰기에서 카테고리 youtube + 대표 영상에 유튜브 주소. 대표 이미지를 안 고르면 유튜브 썸네일을 자동으로 써요(`app.js`의 `thumbOf`).
    - 메인 칼럼 4칸에는 youtube를 넣지 않아요(`HOME_COLUMNS`). 흐르는 띠·대표 글에는 나올 수 있어요.
  - 메인 화면에는 최신 글, 또는 고정한 글이 대표로 나와요.

## 주요 파일
| 파일 | 역할 |
| --- | --- |
| `index.html`, `app.js`, `styles.css` | 블로그 화면 |
| `content.css` | 글 본문 모양. 블로그와 편집기가 같이 써요 |
| `slug.js` | 글 제목 → 주소 이름 (블로그와 배포가 같이 써요) |
| `sanitize.js` | 글 HTML 안전 검사기. 허락한 태그, 스타일, iframe만 남겨요 |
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
   - 관리자 사이드바의 🚀 배포하기를 맨 위로 옮기고 주황색으로 강조했어요

## 다음에 할 수 있는 일
- **보류 중 (2026-11-29): "많이 검색된 태그" 박스.** `app.js`의 `SEARCH_TAGS_ON = false`로 꺼 뒀어요(박스 안 나옴, 검색어 안 보냄). 다시 하려면 ① Cloudflare 토큰에 Workers 권한 추가 → ② `node admin/deploy-worker.js` → ③ `SEARCH_TAGS_ON = true`. 그다음 구글 서치 콘솔 검색어 연결이 남아 있어요.
- **"배포해줘"**: 관리자 페이지의 🚀 배포하기와 같아요. 새 파일 `content.css`와 `sanitize.js`가 함께 올라가야 새 편집기로 쓴 글이 제대로 보여요.
- **"깃허브에 올려줘"**: 새로 바꾼 내용을 `main` 브랜치에 커밋하고 푸시해요.
- 정리할 것(**승인받은 뒤에만**):
  - `c:\Users\kyp02\my-homepage\.playwright-mcp\`: 테스트 스크린샷 폴더

## 알아두면 좋은 것
- 테스트할 때는 진짜 데이터 대신 복사본을 다른 포트(예: 3001)에서 띄워요. 브라우저 확인은 Playwright로 해요.
- 스크린샷은 `c:\Users\kyp02\my-homepage` 아래에만 저장할 수 있어요.
- 예약 발행은 그 시각에 관리자 서버가 켜져 있어야 해요. 서버는 60초마다 확인하고 자동으로 배포해요.
- 관리자 서버를 다시 켜면 다시 로그인해야 해요.
