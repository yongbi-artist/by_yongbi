/* =========================================================
   카테고리 목록 — 관리자 페이지 "카테고리" 화면이 자동으로 만드는 파일이에요.
   블로그(app.js)·관리자·배포·검색엔진용 페이지가 모두 이 목록을 읽어요.
   (id = 주소 이름 main/<id> · name = 화면에 보이는 이름 · layout = "grid"(사진 상자) 또는 "list"(youtube 같은 영상 목록)
    home = 메인 화면 카테고리 줄에 보이기 · color = 관리자 글 목록 색)
   ========================================================= */

const CATEGORIES = [
  {
    "id": "youtube",
    "name": "YouTube",
    "layout": "list",
    "home": true,
    "color": "#ff8585"
  },
  {
    "id": "music",
    "name": "Music",
    "layout": "grid",
    "home": true,
    "color": "#a8a4ff"
  },
  {
    "id": "creative",
    "name": "Creative",
    "layout": "grid",
    "home": true,
    "color": "#ffd43b"
  },
  {
    "id": "review",
    "name": "Review",
    "layout": "grid",
    "home": true,
    "color": "#f28be0"
  },
  {
    "id": "blog",
    "name": "Life",
    "layout": "grid",
    "home": true,
    "color": "#74c0fc"
  },
  {
    "id": "about",
    "name": "About",
    "layout": "grid",
    "home": false,
    "color": "#63e6e2"
  }
];
