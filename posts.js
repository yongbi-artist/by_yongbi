/* =========================================================
   글 데이터 — 관리자 페이지(start-admin.cmd)가 자동으로 만드는 파일이에요.
   여기를 직접 고치면 CMS에서 저장할 때 덮어써지니, 글은 관리자 페이지에서 써 주세요.
   (발행된 글만 들어 있어요. 임시저장 글은 admin/data/posts.json 에만 있어요.)
   ========================================================= */

const POSTS = [
  {
    "title": "mixmix",
    "category": "youtube",
    "date": "2026-12-02",
    "image": "",
    "media": "https://www.youtube.com/watch?v=DXimdoG9t5c&list=RDDXimdoG9t5c&start_radio=1",
    "excerpt": "라틴의 향연",
    "content": "",
    "html": "<figure class=\"embed youtube\"><iframe src=\"https://www.youtube-nocookie.com/embed/DXimdoG9t5c\" title=\"YouTube 영상\" loading=\"lazy\" referrerpolicy=\"strict-origin-when-cross-origin\" allowfullscreen=\"\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\"></iframe></figure>",
    "tags": [],
    "pinned": 1796183511575,
    "id": "mx5kyvuq37f422"
  },
  {
    "title": "light up onstage",
    "category": "youtube",
    "date": "2026-12-02",
    "image": "",
    "media": "https://youtu.be/ZZVU7lP2QB4?si=MCYP1e3j7_uYEPI7",
    "excerpt": "코로나를 이겨내는 법",
    "content": "",
    "html": "<figure class=\"embed youtube\"><iframe src=\"https://www.youtube-nocookie.com/embed/ZZVU7lP2QB4\" title=\"YouTube 영상\" loading=\"lazy\" referrerpolicy=\"strict-origin-when-cross-origin\" allowfullscreen=\"\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\"></iframe></figure>",
    "tags": [],
    "pinned": 1796183593136,
    "id": "mx5l0eic14a526"
  },
  {
    "title": "deepscene",
    "category": "youtube",
    "date": "2026-12-02",
    "image": "",
    "media": "https://youtu.be/JT9geHYfxGk?si=OiunuO6q0DFXbKG5",
    "excerpt": "노원 라우드",
    "content": "",
    "html": "<figure class=\"embed youtube\"><iframe src=\"https://www.youtube-nocookie.com/embed/JT9geHYfxGk\" title=\"YouTube 영상\" loading=\"lazy\" referrerpolicy=\"strict-origin-when-cross-origin\" allowfullscreen=\"\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\"></iframe></figure>",
    "tags": [],
    "pinned": 1796183515734,
    "id": "mx5l36ux92c385"
  },
  {
    "title": "yongbi",
    "category": "youtube",
    "date": "2026-12-02",
    "image": "",
    "media": "https://youtu.be/a8GAA6TNzWk",
    "excerpt": "yongbi",
    "content": "",
    "html": "<figure class=\"embed youtube\"><iframe src=\"https://www.youtube-nocookie.com/embed/a8GAA6TNzWk\" title=\"YouTube 영상\" loading=\"lazy\" referrerpolicy=\"strict-origin-when-cross-origin\" allowfullscreen=\"\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\"></iframe></figure>",
    "tags": [],
    "pinned": 1796183590466,
    "id": "mx5lbpg9944405"
  },
  {
    "title": "루프세터 대구편",
    "category": "youtube",
    "date": "2026-11-30",
    "image": "",
    "media": "https://youtu.be/JtrvXmEAx2g?si=jX3o_Iv2DHo5SRdz",
    "excerpt": "비오는 날 트라이벌하우스는 잘 어울렸나?",
    "content": "",
    "html": "<figure class=\"embed youtube\"><iframe src=\"https://www.youtube-nocookie.com/embed/JtrvXmEAx2g\" title=\"YouTube 영상\" loading=\"lazy\" referrerpolicy=\"strict-origin-when-cross-origin\" allowfullscreen=\"\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share\"></iframe></figure><p><a class=\"link-card\" href=\"https://www.youtube.com/watch?si=jX3o_Iv2DHo5SRdz&amp;v=JtrvXmEAx2g&amp;feature=youtu.be\" target=\"_blank\" rel=\"noopener noreferrer\"><span class=\"lc-text\"><span class=\"lc-title\">비오는날 카페에서 듣는 트라이벌 하우스 l Tribal House, Electronica DJ mix &amp; playlist l LIGHT UP ON STAGE V</span><span class=\"lc-desc\">LIGHT UP ON STAGE V | YONGBILive DJ Set at HOW R U COFFEE, Nam-gu, Daegu, South Korea.House / Tribal House / Electronic MusicProduced by LIGHT UP ON STAGE, L...</span><span class=\"lc-site\">YouTube</span></span><img src=\"https://i.ytimg.com/vi/JtrvXmEAx2g/hqdefault.jpg\" alt=\"\" loading=\"lazy\"></a></p><p><br></p><p>네 정말 잘 어울렸습니다.</p>",
    "tags": [],
    "pinned": 1796042953649,
    "id": "mx37u9pydda910"
  },
  {
    "title": "20261128 FC서울 VS 대전 하나 시티즌 손정범",
    "category": "blog",
    "date": "2026-11-29",
    "image": "assets/uploads/1795936525720-IMG_4498.jpg",
    "media": "",
    "excerpt": "서울의 일곱번째 별이 뜨던 날. 별과 함께 초신성이 뜨다.",
    "content": "",
    "html": "<figure class=\"img size-l align-center\"><img src=\"/assets/uploads/1795936525720-IMG_4498.jpg\" alt=\"\" loading=\"lazy\"></figure><p>서울의 일곱번째 별</p><p>그리고 서울의 초신성 손정범</p>",
    "tags": [
      "FC서울",
      "손정범",
      "상암월드컵경기장"
    ],
    "pinned": false,
    "id": "mx1i9k46393965"
  },
  {
    "title": "나는 김영필이다",
    "category": "blog",
    "date": "2026-11-28",
    "image": "assets/uploads/1795860076900-김영필.jpg",
    "media": "",
    "excerpt": "지구 최강의 남자기 되고싶었던 사람",
    "content": "",
    "html": "<a class=\"link-card no-image\" href=\"https://naver.me/5LQTErxQ\" target=\"_blank\" rel=\"noopener noreferrer\"><span class=\"lc-text\"><span class=\"lc-title\">네이버 브랜드 커넥트</span><span class=\"lc-site\">naver.me</span></span></a><p>하지만 그러지 못했쥬?</p><figure class=\"embed coupang\"><iframe src=\"https://coupa.ng/cry4dX\" width=\"120\" height=\"240\" title=\"쿠팡 상품\" loading=\"lazy\" referrerpolicy=\"unsafe-url\"></iframe></figure>",
    "tags": [],
    "pinned": 0,
    "id": "mx0cb21ra9e577"
  },
  {
    "title": "비 오는 밤, 로파이 한 곡",
    "category": "music",
    "date": "2026-11-27",
    "image": "assets/images/night-forest.jpg",
    "excerpt": "창밖에 빗소리가 들리는 밤이면 꼭 꺼내 듣는 잔잔한 곡. 별이 보이는 숲을 상상하며 들어보세요.",
    "id": "mx07eimbiqto",
    "content": ""
  },
  {
    "title": "해 뜨는 언덕, 8초의 기록",
    "category": "video",
    "date": "2026-11-24",
    "image": "assets/video/sunrise-poster.jpg",
    "excerpt": "새벽 다섯 시 반, 언덕 위에서 해가 떠오르는 순간을 짧은 영상으로 담았어요.",
    "id": "mx07eimb83i0",
    "content": ""
  },
  {
    "title": "노을 지는 산에 다녀왔어요",
    "category": "blog",
    "date": "2026-11-20",
    "image": "assets/images/sunset-mountains.jpg",
    "excerpt": "해가 산 뒤로 넘어가면서 하늘이 보라색으로 물들었어요. 정말 예뻤던 하루의 기록.",
    "id": "mx07eimbeoci",
    "content": ""
  },
  {
    "title": "바다 앞 작은 카페, 솔직 후기",
    "category": "review",
    "date": "2026-11-15",
    "image": "assets/images/coffee.jpg",
    "excerpt": "통창 너머로 바다가 보이는 카페. 라떼 맛, 좌석, 분위기까지 꼼꼼하게 적어봤어요.",
    "id": "mx07eimbny20",
    "content": ""
  },
  {
    "title": "요즘 자주 돌리는 LP 세 장",
    "category": "music",
    "date": "2026-11-11",
    "image": "assets/images/vinyl.jpg",
    "excerpt": "턴테이블을 들이고 나서 생긴 작은 습관. 아침마다 고르는 레코드 이야기.",
    "id": "mx07eimbae99",
    "content": ""
  },
  {
    "title": "바다를 보며 생각 정리하기",
    "category": "blog",
    "date": "2026-11-06",
    "image": "assets/images/ocean.jpg",
    "excerpt": "파도 소리를 들으면 머릿속이 조용해지는 느낌이 들어요.",
    "id": "mx07eimbtvbx",
    "content": ""
  },
  {
    "title": "도심 루프탑 야경 리뷰",
    "category": "review",
    "date": "2026-11-01",
    "image": "assets/images/city-sunset.jpg",
    "excerpt": "창문 불빛이 하나둘 켜질 때 가장 예쁜 곳. 해 질 녘 30분 전 도착을 추천해요.",
    "id": "mx07eimbn0a1",
    "content": ""
  }
];
