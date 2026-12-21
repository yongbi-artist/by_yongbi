// 개인정보처리방침 (2026-12-07 처음 만듦) — 블로그 /main/privacy 페이지와 배포(검색엔진용 본문)가 같이 써요
//   문의 이메일은 CONTACT 한 곳만 바꾸면 돼요. 비어 있으면 이메일 줄은 안 나와요
//   ⚠ 블로그가 쓰는 바깥 서비스(광고·번역·글꼴·플레이어·제휴 링크)가 바뀌면 이 내용도 같이 고쳐요
const PRIVACY = (() => {
  const CONTACT = "contact@yongbi.cloud";
  const UPDATED = "2026년 12월 17일";
  // 구글 애널리틱스를 켜면(index.html 의 GA_ID 를 넣으면) 같이 true 로 → 방문 통계 안내가 나와요. 켤 때 UPDATED 날짜도 바꿔요
  const ANALYTICS = false;
  // 문의 양식을 켜면(app.js 의 CONTACT_FORM.siteKey 를 넣으면) 같이 true 로 → 1번에 문의 양식 안내, 바깥 서비스에 Turnstile 이 나와요
  const FORM = true;
  // 블로그가 직접 방문을 세면(app.js countView → worker/contact.js /pv, 2026-12-17) true → "방문 통계 (직접 집계)" 절이 나와요
  const VISITS = true;
  const X = (ANALYTICS ? 1 : 0) + (VISITS ? 1 : 0);   // 3번 뒤 절 번호가 밀리는 만큼
  const a = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text || href}</a>`;
  const html = `
<p>yongbi.cloud(이하 "이 블로그")는 방문자의 개인정보를 소중히 여기며, 「개인정보 보호법」 등 관련 법령을 지키기 위해 노력합니다. 이 방침은 이 블로그를 이용할 때 어떤 정보가 어떻게 다루어지는지 알려 드립니다.</p>

<h2>1. 이 블로그가 직접 모으는 개인정보</h2>
${FORM ? `<p>이 블로그에는 회원가입과 댓글이 없습니다. 개인정보는 방문자가 <a href="main/contact">문의하기</a> 양식으로 직접 보낼 때만 받습니다.</p>
<ul>
<li><strong>받는 항목</strong> — 이름, 답장 받을 이메일, 문의 내용</li>
<li><strong>쓰는 곳</strong> — 문의에 답장하는 데에만 씁니다.</li>
<li><strong>처리 방법</strong> — 보낸 내용은 Cloudflare를 거쳐 운영자의 이메일함으로 바로 전달되며, 이 블로그에는 따로 저장하지 않습니다.</li>
<li><strong>보관 기간</strong> — 답장을 마치고 더 필요 없어지면 이메일함에서 지웁니다. 지워 달라고 요청하면 바로 지웁니다.</li>
</ul>` : `<p>이 블로그에는 회원가입, 댓글, 문의 양식이 없습니다. 그래서 이름, 이메일, 전화번호 같은 개인정보를 직접 모으거나 저장하지 않습니다.</p>`}

<h2>2. 광고 (Google 애드센스)</h2>
<p>이 블로그는 Google 애드센스 광고를 싣습니다.</p>
<ul>
<li>Google을 비롯한 제3자 광고 업체는 쿠키를 사용하여, 방문자가 이 블로그나 다른 웹사이트를 이전에 방문한 기록을 바탕으로 광고를 보여 줍니다.</li>
<li>Google은 광고 쿠키를 사용하여 방문자가 이 블로그나 인터넷의 다른 사이트를 방문한 기록에 따라 Google과 파트너가 광고를 보여 줄 수 있게 합니다.</li>
<li>맞춤 광고는 ${a("https://adssettings.google.com", "Google 광고 설정")}에서 끌 수 있습니다. 제3자 업체의 맞춤 광고 쿠키는 ${a("https://www.aboutads.info/choices/", "www.aboutads.info")}에서 끌 수 있습니다.</li>
<li>Google이 이 정보를 어떻게 쓰는지는 ${a("https://policies.google.com/technologies/partner-sites", "Google 파트너 사이트 정보 사용 방식")}에서 볼 수 있습니다.</li>
</ul>

${ANALYTICS ? `
<h2>3. 방문 통계 (Google 애널리틱스)</h2>
<p>이 블로그는 방문자 수와 많이 읽힌 글을 알기 위해 Google 애널리틱스를 씁니다.</p>
<ul>
<li>Google 애널리틱스는 쿠키를 사용해 방문한 페이지, 머문 시간, 들어온 경로, 기기·브라우저 종류, 대략적인 지역 같은 정보를 모읍니다. 이 정보로 특정 개인을 알아보지 않으며, 통계로만 봅니다.</li>
<li>Google이 이 정보를 어떻게 쓰는지는 ${a("https://policies.google.com/technologies/partner-sites", "Google 파트너 사이트 정보 사용 방식")}에서 볼 수 있습니다.</li>
<li>${a("https://tools.google.com/dlpage/gaoptout", "Google 애널리틱스 차단 브라우저 부가 기능")}을 설치하면 통계 수집을 거부할 수 있습니다.</li>
</ul>
` : ""}${VISITS ? `
<h2>${ANALYTICS ? 4 : 3}. 방문 통계 (이 블로그가 직접 집계)</h2>
<p>어떤 글이 많이 읽히는지 알기 위해, 페이지를 볼 때마다 횟수를 셉니다.</p>
<ul>
<li><strong>세는 것</strong> — 본 페이지, 날짜, 들어온 경로의 종류(예: 구글 검색, 네이버, 직접 방문)와 들어온 사이트 이름, 검색 사이트가 함께 넘겨준 검색어, 그리고 접속 주소로 짐작한 대략적인 지역(나라·시도·도시 이름)</li>
<li><strong>세지 않는 것</strong> — IP 주소, 쿠키, 브라우저·기기 정보처럼 개인을 알아볼 수 있는 정보는 저장하지 않습니다. 지역은 Cloudflare가 접속 주소로 짐작한 이름만 남기고, 접속 주소 자체는 저장하지 않습니다. 같은 탭에서 처음 본 페이지인지 구분하려고 브라우저의 세션 저장소에 표시 하나를 남기며, 탭을 닫으면 지워집니다.</li>
<li><strong>처리·보관</strong> — 날짜별 합계만 Cloudflare에 저장하며, 400일이 지나면 지웁니다.</li>
</ul>
` : ""}
<h2>${3 + X}. 그 밖에 이 블로그가 쓰는 바깥 서비스</h2>
<p>아래 서비스는 각 회사의 서버에서 직접 불러옵니다. 이때 방문자의 IP 주소, 브라우저 정보 같은 접속 정보가 그 회사에 전달될 수 있으며, 각 회사의 개인정보처리방침을 따릅니다.</p>
<ul>
<li><strong>번역 (Google 번역)</strong> — 위쪽 국기 버튼을 누르면 Google 번역을 불러오고, 고른 언어를 기억하기 위해 <code>googtrans</code> 쿠키를 저장합니다. 한국어 국기를 누르면 이 쿠키를 지웁니다.</li>
<li><strong>글꼴 (Google Fonts, jsDelivr)</strong> — 글자 모양 파일을 받아 옵니다.</li>
<li><strong>영상·음악 (YouTube, Vimeo, SoundCloud, Spotify, Instagram)</strong> — 글 안에 들어간 플레이어와 썸네일은 각 서비스에서 불러오며, 재생할 때 그 서비스의 쿠키가 쓰일 수 있습니다.</li>
<li><strong>제휴 링크 (쿠팡 파트너스, 네이버 쇼핑 커넥트)</strong> — 일부 글에는 제휴 링크가 있으며, 이를 통해 구매하면 이 블로그 운영자가 일정액의 수수료를 받습니다. 링크를 누르면 해당 쇼핑몰이 쿠키로 구매를 확인하며, 이 블로그는 구매자의 개인정보를 받지 않습니다.</li>
${FORM ? `<li><strong>로봇 확인 (Cloudflare Turnstile)</strong> — 문의하기 페이지에서 사람이 보낸 것인지 확인하기 위해 브라우저 정보를 Cloudflare에 보냅니다.</li>\n` : ""}<li><strong>사이트 운영 (GitHub Pages, Cloudflare)</strong> — 이 블로그는 GitHub Pages에 올려 두고, 도메인은 Cloudflare로 연결합니다. 이 과정에서 보안과 운영을 위해 접속 기록(IP 주소, 접속 시각, 브라우저 정보)이 남을 수 있습니다.</li>
</ul>

<h2>${4 + X}. 쿠키를 거부하는 방법</h2>
<p>브라우저 설정에서 쿠키 저장을 거부하거나 저장된 쿠키를 지울 수 있습니다. 쿠키를 거부해도 글을 읽는 데에는 문제가 없지만, 번역 언어 기억이나 일부 플레이어가 제대로 동작하지 않을 수 있습니다.</p>

<h2>${5 + X}. 문의</h2>
<p>개인정보와 관련한 문의는 아래로 연락해 주세요.</p>
<ul>
<li>운영자: yongbi</li>
${CONTACT ? `<li>이메일: <a href="mailto:${CONTACT}">${CONTACT}</a></li>` : ""}
</ul>

<h2>${6 + X}. 방침의 변경</h2>
<p>이 방침이 바뀌면 이 페이지에 바로 알립니다.</p>
<p>시행일: ${UPDATED}</p>
`;
  return { title: "개인정보처리방침", desc: "yongbi.cloud 개인정보처리방침: 광고(Google 애드센스)·쿠키·바깥 서비스 안내", html };
})();
