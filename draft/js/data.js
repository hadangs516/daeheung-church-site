/* 시안용 가짜 데이터 (실제 성도 이름·사진 없음) */
// x.y.z: 주 버전 = 사이트 구조 세대(v1, v2, v4(폐기), v3는 네 번째 구조 → 4), 부 버전 = 기능 업데이트, 패치 = 작은 수정.
const APP_VERSION = '4.10.0';
const CHURCH = {
  name: '포항대흥교회',
  address: '경북 포항시 남구 희망대로 466',
  phone: '054-275-3121',
  fax: '054-282-7211',
  visitorToday: '128',
  visitorTotal: '356,420'
};

/* 기본 정보 저장 뒤에도 현재 CHURCH 값을 읽는다. URL과 본문은 각각 알맞게 이스케이프한다. */
const churchText = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const churchTel = () => String(CHURCH.phone || '').replace(/[^0-9-]/g, '');
function renderChurchContact(compact = false) {
  const address = churchText(CHURCH.address), phone = churchText(CHURCH.phone), tel = churchTel();
  const maps = encodeURIComponent(CHURCH.address || '');
  const phoneLink = tel ? `<a href="tel:${tel}">${phone}</a>` : (phone || '교회 전화번호가 등록되지 않았습니다');
  return (compact ? `<p class="addr">${address}</p><p class="tel">${phoneLink}</p>` : `
    <dl class="info">
      <div><dt>주소</dt><dd>${address}</dd></div>
      <div><dt>전화</dt><dd>${phoneLink}</dd></div>
      <div><dt>팩스</dt><dd>${churchText(CHURCH.fax)}</dd></div>
    </dl>`) + `
    <div class="${compact ? 'map-btns' : 'btn-row'}">${maps ? `<a class="btn" href="https://map.kakao.com/link/search/${maps}" target="_blank" rel="noopener">지도 열기</a>` : ''}${tel ? `<a class="btn line" href="tel:${tel}">전화하기</a>` : ''}</div>
    ${maps ? `<p class="contact-other">다른 지도 앱: <a href="https://map.naver.com/p/search/${maps}" target="_blank" rel="noopener">네이버 지도</a></p><button type="button" class="contact-copy" data-copy="${address}">주소 복사</button>` : '<p class="unavailable-note">교회 주소가 등록되지 않았습니다</p>'}`;
}

/* 홈과 달력의 다가오는 일정은 같은 필터·정렬을 쓴다. Store는 호출할 때만 읽는다. */
function homeUpcomingEvents(today, limit = 4, depts) {
  if (!today) { const d = new Date(); today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  return Store.events({ depts: depts || Store.eventView() }).filter(e => e.date >= today).slice(0, limit);
}

/* 기본 메뉴 (v9). 관리자가 사이트 편집에서 바꾸면 저장된 메뉴가 쓰인다 → 화면 코드는 MENU 대신 Store.menu() 를 읽는다.
   v9: 교육·양육 = 새가족양육 → 유아부~중고등부 → 제1~3청년부. '교육부서'·'평신도사역훈련' 메뉴는 지웠다. */
const MENU = [
  { label: '교회소개', items: [
    ['인사말', 'page.html?s=greeting'], ['목회비전', 'page.html?s=vision'], ['교회연혁', 'page.html?s=history'],
    ['예배안내', 'page.html?s=worship-info'], ['섬기는 분들', 'page.html?s=staff'], ['찾아오시는 길', 'page.html?s=directions'],
    ['차량 안내', 'page.html?s=shuttle'], ['교회 SNS', 'page.html?s=sns'], ['교회 일정', 'schedule.html']
  ]},
  { label: '예배·찬양', items: [
    ['설교', 'sermons.html'], ['1부 예배 찬양', 'page.html?s=praise1'], ['2부 예배 찬양', 'page.html?s=praise2'],
    ['주보', 'board.html?b=bulletin'], ['새벽기도회', 'board.html?b=dawn'], ['모닥불 기도회', 'page.html?s=bonfire']
  ]},
  { label: '교육·양육', items: [
    ['새가족양육', 'page.html?s=care'],
    ['유아부', 'dept.html?d=infant'], ['유치부', 'dept.html?d=kinder'], ['초등1부', 'dept.html?d=elem1'], ['초등2부', 'dept.html?d=elem2'], ['중고등부', 'dept.html?d=youth'],
    ['제1청년부', 'dept.html?d=young1'], ['제2청년부', 'dept.html?d=young2'], ['제3청년부', 'dept.html?d=young3']
  ]},
  { label: '선교·봉사', items: [
    ['국내선교', 'board.html?b=domestic'], ['해외선교', 'board.html?b=overseas'], ['노인대학', 'board.html?b=elder']
  ]},
  { label: '성도의 교제', items: [
    ['공지사항', 'board.html?b=notice'], ['새가족소개', 'board.html?b=newfamily'], ['포토앨범', 'album.html'],
    ['자유게시판', 'board.html?b=freeboard'], ['기도 제목 나눔', 'board.html?b=prayer'], ['남전도회', 'board.html?b=men'], ['여전도회', 'board.html?b=women'],
    ['행사·집회 안내', 'board.html?b=events']
  ]}
];

/* ---------- v8 부서 페이지 (A 담당) ---------- id는 Store.GROUP_NAMES와 같다 */
const DEPTS = [
  { id: 'infant', name: '유아부', target: '영유아(1~4세)', time: '주일 오전 9:30', place: '2층 4교육예배실', intro: '부모와 함께 드리는 예배', banner: 'img/album-2.jpg' },
  { id: 'kinder', name: '유치부', target: '미취학 아동(5~7세)', time: '주일 오전 9:30', place: '1층 2교육예배실', intro: '노래와 율동, 성경 이야기', banner: 'img/album-4.jpg' },
  { id: 'elem1', name: '초등1부', target: '초등 1~3학년', time: '주일 오전 9:30', place: '지하 1교육예배실', intro: '말씀 암송과 공과 공부', banner: 'img/album-3.jpg' },
  { id: 'elem2', name: '초등2부', target: '초등 4~6학년', time: '주일 오전 9:30', place: '4층 5교육예배실', intro: '큐티와 소그룹 나눔', banner: 'img/album-5.jpg' },
  { id: 'youth', name: '중고등부', target: '중·고등학생', time: '주일 오전 10:30', place: '1층 소예배실', intro: '찬양과 말씀, 수련회', banner: 'img/hero-interior.jpg' },
  { id: 'young1', name: '제1청년부', target: '대학생', time: '주일 오후 1:40', place: '지하 콘서트홀', intro: '대학생 청년들이 함께 찬양하고 교제하는 공동체입니다. 주일 예배 후 모임과 봉사 활동을 합니다.', banner: 'img/album-1.jpg' },
  { id: 'young2', name: '제2청년부', target: '대학 졸업 이후 ~ 결혼 전 청년', time: '주일 오후 1:40', place: '1층 소예배실', intro: '대학 졸업 이후 결혼 전까지의 청년들이 함께 말씀을 나누고 교제하는 공동체입니다.', banner: 'img/album-3.jpg' },
  { id: 'young3', name: '제3청년부', target: '결혼 후 3년까지 신혼부부', time: '주일 오후 1:40', place: '1층 2교육예배실', intro: '결혼 후 3년까지의 신혼부부들이 함께 가정을 세워 가는 공동체입니다.', banner: 'img/album-5.jpg' }
];
const deptOf = id => DEPTS.find(d => d.id === id) || null;

const GROUP_IMG = ['img/hero-exterior.jpg', 'img/hero-interior.jpg', 'img/album-2.jpg', 'img/album-3.jpg', 'img/album-5.jpg'];

/* ---------- 게시판 ---------- */
const BOARDS = {
  prayer: { title: '기도 제목 나눔', titles: ['어머니 수술이 잘 되도록', '취업 준비 중입니다', '가정의 평안을 위해', '이웃의 회복을 위해', '새 학기를 잘 시작하도록', '마음에 쉼을 얻도록', '감사의 기도를 나눕니다'], anon: true },
  notice:    { title: '공지사항', titles: ['추수감사주일 안내','성탄절 찬양대 연습 일정','겨울 성경학교 교사 모집','교회 주차장 공사 안내','새가족 환영회 안내','가을 대심방 일정 안내','2027년 교회 달력 신청','교회 차량 운행 시간 변경','제직회 모임 안내','장학금 신청 안내','교회 도서실 이용 안내','여름 수련회 결과 보고'], pinned: 2, file: true },
  bulletin:  { title: '주보', titles: ['2026년 11월 15일 주보','2026년 11월 8일 주보','2026년 11월 1일 주보','2026년 10월 25일 주보','2026년 10월 18일 주보','2026년 10월 11일 주보','2026년 10월 4일 주보','2026년 9월 27일 주보'], bulletin: true },
  dawn:      { title: '새벽기도회', titles: ['11월 셋째 주 새벽기도 말씀 (시편 23편)','11월 둘째 주 새벽기도 말씀 (시편 91편)','11월 첫째 주 새벽기도 말씀 (빌립보서 4장)','10월 넷째 주 새벽기도 말씀 (요한복음 15장)','10월 셋째 주 새벽기도 말씀 (마태복음 6장)','특별새벽기도회 안내','10월 둘째 주 새벽기도 말씀 (로마서 8장)','10월 첫째 주 새벽기도 말씀 (이사야 40장)'] },
  newfamily: { title: '새가족소개', titles: ['11월 셋째 주 새가족을 환영합니다','11월 둘째 주 새가족을 환영합니다','11월 첫째 주 새가족을 환영합니다','10월 넷째 주 새가족을 환영합니다','10월 셋째 주 새가족을 환영합니다','10월 둘째 주 새가족을 환영합니다'], photo: true },
  freeboard: { title: '자유게시판', titles: ['수요기도회 말씀에 은혜 받았습니다','교회 화단 꽃이 참 예쁩니다','주차 안내 봉사 감사드려요','성경 통독 같이 하실 분','청년부 수련회 사진 잘 봤습니다','기도 부탁드립니다','노인대학 소풍 즐거웠어요','찬양대 연주 감동이었습니다'], anon: true },
  men:       { title: '남전도회', titles: ['11월 남전도회 월례회 안내','교회 대청소 봉사 결과','연합 체육대회 참가 안내','10월 월례회 기도 제목','남전도회 임원 선출 안내','가을 야유회 사진'] },
  women:     { title: '여전도회', titles: ['김장 나눔 봉사 안내','11월 여전도회 월례회','바자회 수익금 사용 보고','선교 헌금 모금 안내','10월 월례회 기도 제목','가을 바자회 준비 모임'] },
  events:    { title: '행사·집회 안내', titles: ['성탄 전야 축하 행사 안내','추수감사절 연합 찬양제','가을 부흥사경회 안내','새가족 환영회','송구영신 기도회 안내','겨울 성경학교 일정','청년부 수련회 안내'] },
  domestic:  { title: '국내선교', titles: ['농어촌 교회 방문 보고','지역 독거노인 반찬 나눔','미자립 교회 후원 안내','여름 농촌 봉사 결과','지역 아동센터 방문','국내선교 기도 제목'], photo: true },
  overseas:  { title: '해외선교', titles: ['필리핀 선교사님 소식','캄보디아 단기선교 보고','몽골 선교지 기도 제목','해외선교 후원 안내','선교사 가정 방문 소식','단기선교팀 모집'], photo: true },
  elder:     { title: '노인대학', titles: ['2학기 종강식 안내','가을 소풍 다녀왔습니다','건강 체조 시간 사진','한글 교실 작품 전시','노인대학 봉사자 모집','2학기 개강 안내'], photo: true }
};
/* 글쓰기 권한: all=누구나(게스트 포함) / admin=관리자 모드에서만 / none=글쓰기 없음 */
const WRITE_RULE = { prayer: 'all', freeboard: 'all', men: 'all', women: 'all', notice: 'admin', dawn: 'admin', newfamily: 'admin', events: 'admin', domestic: 'admin', overseas: 'admin', elder: 'admin', bulletin: 'none' };
const RANKS = ['목사','전도사','장로','안수집사','권사','서리집사','성도','새가족','청년','학생'];
const BOARD_DATES = ['2026.11.15','2026.11.12','2026.11.08','2026.11.03','2026.10.29','2026.10.25','2026.10.18','2026.10.11','2026.10.04','2026.09.27','2026.09.20','2026.09.13'];
const PHOTOS = ['img/album-1.jpg','img/album-2.jpg','img/album-3.jpg','img/album-4.jpg','img/album-5.jpg','img/hero-interior.jpg','img/hero-exterior.jpg'];

function boardPosts(b) {
  const B = BOARDS[b]; if (!B) return [];
  return B.titles.map((t, i) => ({
    id: i + 1, title: t, date: B.bulletin ? t.replace(/(\d{4})년 (\d{1,2})월 (\d{1,2})일 주보/, (_, y, m, d) => y + '.' + m.padStart(2, '0') + '.' + d.padStart(2, '0')) : BOARD_DATES[i % BOARD_DATES.length],
    board: b, audience: b === 'prayer' ? ['all', 'approved', 'staff', 'all', 'approved', 'staff', 'all'][i] : 'all',
    anon: b === 'prayer' ? i % 2 === 0 : !!B.anon,
    pinned: i < (B.pinned || 0), author: b === 'prayer' ? (i % 2 === 0 ? '익명' : '예시 교우') : B.anon ? '익명' : (b === 'notice' || b === 'bulletin' ? '교회 사무실' : '관리자'),
    views: 120 - i * 9 + (i % 3) * 4, hasFile: B.file && i % 2 === 0, hasPhoto: (B.photo || B.bulletin) && true
  }));
}

/* ---------- 설교 ---------- */
const SERMON_CATS = ['주일오전', '주일오후', '수요기도회'];
const SERMONS = [
  ['주일오전','감사로 드리는 삶','시편 100:1-5','2026.11.15'],
  ['주일오전','믿음으로 사는 사람','히브리서 11:1-6','2026.11.08'],
  ['주일오전','기도의 자리로','누가복음 18:1-8','2026.11.01'],
  ['주일오전','선한 목자','요한복음 10:11-18','2026.10.25'],
  ['주일오전','세상의 빛과 소금','마태복음 5:13-16','2026.10.18'],
  ['주일오전','두려워하지 말라','이사야 41:10-13','2026.10.11'],
  ['주일오후','말씀 위에 세운 집','마태복음 7:24-27','2026.11.15'],
  ['주일오후','서로 사랑하라','요한일서 4:7-12','2026.11.08'],
  ['주일오후','쉬지 말고 기도하라','데살로니가전서 5:16-18','2026.11.01'],
  ['주일오후','작은 일에 충성','누가복음 16:10-13','2026.10.25'],
  ['수요기도회','주의 손에 맡기라','시편 37:3-6','2026.11.11'],
  ['수요기도회','새 힘을 얻으리니','이사야 40:27-31','2026.11.04'],
  ['수요기도회','항상 기뻐하라','빌립보서 4:4-7','2026.10.28'],
  ['수요기도회','여호와는 나의 목자','시편 23:1-6','2026.10.21']
].map((s, i) => ({ id: i + 1, cat: s[0], title: s[1], passage: s[2], date: s[3], preacher: '담임목사',
  thumb: ['img/hero-interior.jpg','img/album-1.jpg','img/hero-exterior.jpg','img/album-5.jpg','img/album-2.jpg'][i % 5],
  dur: ['38:24','41:10','35:52','39:07','36:45'][i % 5], hasQuestion: i % 2 === 0 }));

/* ---------- 포토앨범 ---------- */
const ALBUMS = [
  { id: 1, title: '추수감사 찬양', date: '2026.11.15', photos: ['img/album-1.jpg','img/hero-interior.jpg','img/album-5.jpg','img/hero-exterior.jpg','img/album-2.jpg','img/album-3.jpg','img/album-4.jpg','img/album-1.jpg'] },
  { id: 2, title: '새가족 양육 수업', date: '2026.11.10', photos: ['img/album-2.jpg','img/hero-interior.jpg','img/album-1.jpg','img/album-5.jpg'] },
  { id: 3, title: '사랑 나눔 봉사', date: '2026.11.07', photos: ['img/album-3.jpg','img/album-2.jpg','img/album-4.jpg','img/album-5.jpg','img/hero-exterior.jpg'] },
  { id: 4, title: '주일학교 공과', date: '2026.11.01', photos: ['img/album-4.jpg','img/album-3.jpg','img/album-2.jpg'] },
  { id: 5, title: '본당 새 단장', date: '2026.10.25', photos: ['img/hero-interior.jpg','img/hero-exterior.jpg','img/album-1.jpg','img/album-5.jpg','img/album-2.jpg','img/album-4.jpg'] },
  { id: 6, title: '봄 교회 정원', date: '2026.05.10', photos: ['img/album-5.jpg','img/hero-exterior.jpg','img/album-4.jpg','img/album-3.jpg'] },
  { id: 7, title: '교회 전경', date: '2026.04.20', photos: ['img/hero-exterior.jpg','img/album-5.jpg','img/hero-interior.jpg'] },
  { id: 8, title: '찬양대 연습', date: '2026.04.12', photos: ['img/album-1.jpg','img/hero-interior.jpg','img/album-2.jpg','img/album-3.jpg'] },
  { id: 9, title: '부활절 연합 행사', date: '2026.04.05', photos: ['img/hero-interior.jpg','img/album-1.jpg','img/album-5.jpg'] }
];

/* ---------- 교회 일정 ---------- */
const EVENTS = [
  ['2026-11-04','','수요기도회 특별 찬양','본당'],
  ['2026-11-08','','제직회','교육관'],
  ['2026-11-15','','추수감사 찬양제','본당'],
  ['2026-11-22','','추수감사주일','본당'],
  ['2026-11-23','2026-11-27','가을 특별새벽기도회','본당'],
  ['2026-11-29','','새가족 환영회','교육관'],
  ['2026-12-06','','성찬 주일','본당'],
  ['2026-12-12','','여전도회 김장 나눔','친교실'],
  ['2026-12-20','','성탄 찬양 발표회','본당'],
  ['2026-12-24','','성탄 전야 축하 행사','본당'],
  ['2026-12-25','','성탄절 기념 행사','본당'],
  ['2026-12-31','','송구영신 기도회','본당'],
  ['2027-01-09','2027-01-10','겨울 성경학교','교육관'],
  ['2026-10-18','','가을 야유회','형산강 둔치'],
  ['2026-10-25','','종교개혁주일','본당'],
  /* 부서 일정 (5번째 칸 = 부서 id, 비우면 교회 전체). 맨 뒤에 덧붙여 기존 일정 id 가 바뀌지 않게 한다. */
  ['2026-11-21','','중고등부 연합 찬양 모임','1층 소예배실','youth'],
  ['2026-11-28','','유치부 성탄 발표회 연습','유치부실','kinder'],
  ['2026-12-05','','제1청년부 성탄 준비 모임','교육관 2층','young1'],
  ['2026-12-13','','초등1부 성경 퀴즈 대회','교육관','elem1'],
  ['2026-12-19','','유치부 성탄 발표회','본당','kinder'],
  ['2026-12-27','','제2청년부 송년 나눔','친교실','young2'],
  ['2027-01-03','','제3청년부 새해 첫 예배','교육관 2층','young3'],
  ['2027-01-16','2027-01-18','중고등부 겨울 수련회','경주 수련원','youth'],
  ['2027-01-24','','청년부 연합 예배','본당','young1'],
  ['2026-11-22','','유아부 감사 예배','유아부실','infant']
].map(e => ({ date: e[0], end: e[1], title: e[2], place: e[3], dept: e[4] || '' }));

/* ---------- 글 페이지 ---------- */
const TBL = (head, rows) => '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
const VIDEO = title => '<figure class="video-ph unavailable-video"><img src="img/hero-interior.jpg" alt="예배당"><figcaption class="cap"><span>' + churchText(title) + '</span><strong>영상은 정식 사이트에서 볼 수 있습니다</strong></figcaption></figure>';
const PRAISE = (title, rows) => VIDEO(title) + '<h3 class="h3">지난 찬양</h3>' + TBL(['날짜', '찬양'], rows.map(([date, name]) => [date, name + '<span class="unavailable-note">영상은 정식 사이트에서 볼 수 있습니다</span>']));

const PAGES = {
  greeting: { body: `
    <div class="greet">
      <figure class="greet-img"><img src="img/hero-exterior.jpg" alt="교회 전경"></figure>
      <div class="prose">
        <p class="lead">“수고하고 무거운 짐 진 자들아 다 내게로 오라<br>내가 너희를 쉬게 하리라” <small>(마태복음 11:28)</small></p>
        <p>포항대흥교회 홈페이지를 찾아 주신 여러분을 주님의 이름으로 환영합니다.</p>
        <p>우리 교회는 하나님의 말씀 위에 바로 서서, 예배로 하나 되고 사랑으로 섬기는 공동체가 되기를 소망합니다. 처음 오신 분도, 오랫동안 함께해 오신 분도 이곳에서 따뜻한 쉼과 회복을 누리시기를 바랍니다.</p>
        <p>세대와 세대가 함께 예배하며 다음 세대를 믿음으로 세우고, 이웃과 열방을 향해 그리스도의 사랑을 전하는 교회가 되도록 기도와 관심으로 함께해 주십시오.</p>
        <p>여러분의 가정과 일터 위에 하나님의 은혜와 평강이 늘 함께하시기를 기도합니다.</p>
        <p class="sign">포항대흥교회 담임목사 <b>○○○</b></p>
      </div>
    </div>` },
  vision: { body: `
    <p class="page-lead">말씀과 기도로 세워지고, 사랑으로 세상을 섬기는 교회</p>
    <ul class="vision">
      <li><b>말씀의 교회</b><p>성경을 삶의 기준으로 삼고 말씀대로 살아가는 성도를 세웁니다.</p></li>
      <li><b>기도의 교회</b><p>새벽과 수요, 금요 기도로 하나님과 동행하는 공동체가 됩니다.</p></li>
      <li><b>다음 세대의 교회</b><p>어린이와 청소년, 청년을 믿음의 사람으로 키웁니다.</p></li>
      <li><b>선교하는 교회</b><p>지역과 열방을 향해 복음과 사랑을 나눕니다.</p></li>
    </ul>
    <h3 class="h3">2027년 표어</h3>
    <p class="motto">“너희는 먼저 그의 나라와 그의 의를 구하라” <small>(마태복음 6:33)</small></p>` },
  history: { body: TBL(['연도','내용'], [
    ['1972','포항대흥교회 설립, 첫 모임'],['1985','제1교육관 준공'],['1994','본당 신축 입당식'],
    ['2003','노인대학 개강'],['2011','해외선교 시작 (필리핀)'],['2018','교회 차량 운행 확대'],
    ['2024','본당 리모델링'],['2026','교회 홈페이지 새 단장']]) },
  'worship-info': { body: '<h3 class="h3">주일 예배</h3>' + TBL(['예배','시간','장소'], [
      ['주일 1부 예배','오전 9:30','2·3층 본당'],['주일 2부 예배','낮 12:00','2·3층 본당'],['주일 오후 예배','오후 3:30','2·3층 본당']]) +
    '<h3 class="h3">기도회</h3>' + TBL(['모임','시간','장소'], [
      ['수요기도회','수요일 오후 8:00','2·3층 본당'],['새벽기도회','월~토 오전 5:00','1층 소예배실'],['새가족부기도회','매주 화요일 오전 5:30','새가족실'],['선교위원회기도회','매주 금요일 오전 5:30','새가족실'],['모닥불 기도회','토요일 오후 7:30','교회 마당']]) +
    '<h3 class="h3">교회학교</h3>' + TBL(['부서','시간','장소'], [
      ['유아부','주일 오전 9:30','2층 4교육예배실'],['유치부','주일 오전 9:30','1층 2교육예배실'],['초등1부','주일 오전 9:30','지하 1교육예배실'],['초등2부','주일 오전 9:30','4층 5교육예배실'],['중고등부','주일 오전 10:30','1층 소예배실']]) +
    '<h3 class="h3">양육</h3>' + TBL(['모임','시간','장소'], [
      ['제1청년부','주일 오후 1:40','지하 콘서트홀'],['제2청년부','주일 오후 1:40','1층 소예배실'],['제3청년부','주일 오후 1:40','1층 2교육예배실'],['새가족반','주일 1·2부 예배 후','2층 새가족실'],['권찰회','매주 금요일 오전 10:00','1층 소예배실'],['양육과정','매주 목요일 저녁 7:00','1층 소예배실']]) +
    '<h3 class="h3">자치기관</h3>' + TBL(['모임','시간','장소'], [
      ['남전도회·여전도회 월례회','매월 마지막 주일 2부 예배 후','각 전도회 교실']]) },
  staff: { body: '<h3 class="h3">교역자</h3><ul class="staff">' +
      [['담임목사','○○○'],['부목사','○○○'],['교육목사','○○○'],['전도사','○○○']].map(s => '<li><span class="avatar" aria-hidden="true"></span><b>' + s[1] + '</b><span>' + s[0] + '</span></li>').join('') + '</ul>' +
    '<h3 class="h3">장로</h3>' + TBL(['직분','이름','섬기는 곳'], [['시무장로','○○○','재정부'],['시무장로','○○○','교육부'],['시무장로','○○○','선교부'],['시무장로','○○○','관리부']]) },
  directions: { get body() { return `
    <div class="map-big"><img src="img/map.jpg" alt="교회 위치 지도"></div>
    <div class="church-contact">${renderChurchContact()}</div>
    <dl class="info">
      <div><dt>버스</dt><dd>○○ 정류장 하차 후 도보 3분 (시내버스 ○○○번, ○○○번)</dd></div>
      <div><dt>주차</dt><dd>교회 앞마당 및 교육관 뒤편 주차장 이용</dd></div>
    </dl>`; } },
  shuttle: { get body() { return '<p class="page-lead">주일 오전에 교회 차량이 운행됩니다. 이용하실 분은 교회 사무실로 연락해 주세요.</p>' +
    '<h3 class="h3">1호차 (주일 1부)</h3>' + TBL(['정류장','시간'], [['○○아파트 정문','오전 8:50'],['○○시장 앞','오전 9:00'],['○○초등학교','오전 9:10'],['교회 도착','오전 9:20']]) +
    '<h3 class="h3">2호차 (주일 2부)</h3>' + TBL(['정류장','시간'], [['○○동 행정복지센터','오전 11:15'],['○○병원 앞','오전 11:25'],['○○아파트 후문','오전 11:35'],['교회 도착','오전 11:45']]) +
    '<p class="note-box">차량 문의: 교회 사무실 ' + (churchTel() ? '<a href="tel:' + churchTel() + '">' + churchText(CHURCH.phone) + '</a>' : churchText(CHURCH.phone)) + '</p>'; } },
  sns: { body: '<p class="page-lead">교회 소식을 SNS에서도 만나보세요.</p><ul class="sns">' +
    [['smart_display','유튜브','설교 실황 영상','#e62117'],['photo_camera','인스타그램','교회 사진과 소식','#c13584'],['chat','카카오톡 채널','공지와 주보 알림','#f5c400'],['groups','네이버 밴드','부서별 모임 소식','#2db400']]
      .map(s => '<li><a href="#" data-action="soon" style="border-left:6px solid ' + s[3] + '"><b>' + s[1] + '</b><span>' + s[2] + '</span></a></li>').join('') + '</ul>' },
  praise1: { body: PRAISE('11월 15일 주일 1부 예배 찬양', [['2026.11.15','감사 찬양 (찬양팀)'],['2026.11.08','주 은혜임을 (찬양팀)'],['2026.11.01','은혜 아니면 (찬양팀)'],['2026.10.25','내 영혼이 은총 입어 (찬양팀)']]) },
  praise2: { body: PRAISE('11월 15일 주일 2부 예배 찬양', [['2026.11.15','감사의 노래 (찬양대)'],['2026.11.08','주의 사랑 (찬양대)'],['2026.11.01','거룩하신 주 (찬양대)'],['2026.10.25','평화의 기도 (찬양대)']]) },
  bonfire: { body: `
    <figure class="img-wide"><img src="img/album-5.jpg" alt=""></figure>
    <div class="prose"><p>모닥불 기도회는 매주 토요일 저녁, 교회 마당에 모여 함께 찬양하고 기도하는 시간입니다. 온 가족이 함께 참여할 수 있습니다.</p></div>
    <dl class="info"><div><dt>일시</dt><dd>토요일 오후 7:30</dd></div><div><dt>장소</dt><dd>교회 마당 (비가 오면 본당)</dd></div><div><dt>대상</dt><dd>온 성도와 가족</dd></div></dl>` },
  education: { body: '<p class="page-lead">다음 세대를 믿음의 사람으로 세웁니다.</p><ul class="dept">' +
    [['유아부','영유아(1~4세)','주일 오전 9:30 · 2층 4교육예배실','부모와 함께 드리는 예배'],['유치부','미취학 아동(5~7세)','주일 오전 9:30 · 1층 2교육예배실','노래와 율동, 성경 이야기'],['초등1부','초등 1~3학년','주일 오전 9:30 · 지하 1교육예배실','말씀 암송과 공과 공부'],['초등2부','초등 4~6학년','주일 오전 9:30 · 4층 5교육예배실','큐티와 소그룹 나눔'],['중고등부','중·고등학생','주일 오전 10:30 · 1층 소예배실','찬양과 말씀, 수련회']]
      .map(d => '<li><div class="dept-hd"><b>' + d[0] + '</b><span>' + d[1] + '</span></div><p>' + d[3] + '</p><p class="dept-meta"><span class="ms">schedule</span>' + d[2] + '</p><a class="dept-go" href="dept.html?d=' + (DEPTS.find(x => x.name === d[0]) || {}).id + '">부서 페이지 보기 →</a></li>').join('') + '</ul>' },
  care: { body: `
    <div class="prose"><p>교회에 처음 오신 분들이 신앙의 기초를 다지고 교회 공동체에 잘 정착하실 수 있도록 5주 과정의 새가족 양육을 진행합니다.</p></div>
    <ol class="steps">
      <li><b>1주</b>구원의 확신</li><li><b>2주</b>하나님과의 교제</li><li><b>3주</b>말씀과 기도</li><li><b>4주</b>교회 공동체</li><li><b>5주</b>섬김과 수료</li>
    </ol>
    <dl class="info"><div><dt>시간</dt><dd>주일 1·2부 예배 후 (5주)</dd></div><div><dt>장소</dt><dd>2층 새가족실</dd></div></dl>` },
  youth1: { get body() { return `
    <figure class="img-wide"><img src="img/album-1.jpg" alt=""></figure>
    <div class="prose"><p>제1청년부는 대학생 청년들이 함께 찬양하고 교제하는 공동체입니다. 주일 예배 후 모임과 봉사 활동을 합니다.</p></div>
    <dl class="info"><div><dt>대상</dt><dd>대학생</dd></div><div><dt>모임</dt><dd>주일 오후 1:40 · 지하 콘서트홀</dd></div><div><dt>문의</dt><dd>교회 사무실 <a href="tel:${churchTel()}">${churchText(CHURCH.phone)}</a></dd></div></dl>`; } },
  youth2: { get body() { return `
    <figure class="img-wide"><img src="img/album-3.jpg" alt=""></figure>
    <div class="prose"><p>제2청년부는 대학 졸업 이후 결혼 전까지의 청년들이 함께 말씀을 나누고 교제하는 공동체입니다.</p></div>
    <dl class="info"><div><dt>대상</dt><dd>대학 졸업 이후 ~ 결혼 전 청년</dd></div><div><dt>모임</dt><dd>주일 오후 1:40 · 1층 소예배실</dd></div><div><dt>문의</dt><dd>교회 사무실 <a href="tel:${churchTel()}">${churchText(CHURCH.phone)}</a></dd></div></dl>`; } },
  youth3: { get body() { return `
    <figure class="img-wide"><img src="img/album-5.jpg" alt=""></figure>
    <div class="prose"><p>제3청년부는 결혼 후 3년까지의 신혼부부들이 함께 가정을 세워 가는 공동체입니다.</p></div>
    <dl class="info"><div><dt>대상</dt><dd>결혼 후 3년까지 신혼부부</dd></div><div><dt>모임</dt><dd>주일 오후 1:40 · 1층 2교육예배실</dd></div><div><dt>문의</dt><dd>교회 사무실 <a href="tel:${churchTel()}">${churchText(CHURCH.phone)}</a></dd></div></dl>`; } }
};
/* v9 사이트 편집(B): 기본 페이지의 제목과, 메뉴에 없을 때 빌려 쓸 대메뉴 이름. [제목, 대메뉴 이름?]
   평신도사역훈련(training)은 v9에서 지웠다 → page.html?s=training 은 "없는 페이지" 안내가 나온다. */
const PAGE_INFO = {
  greeting: ['인사말'], vision: ['목회비전'], history: ['교회연혁'], 'worship-info': ['예배안내'], staff: ['섬기는 분들'],
  directions: ['찾아오시는 길'], shuttle: ['차량 안내'], sns: ['교회 SNS'], praise1: ['1부 예배 찬양'], praise2: ['2부 예배 찬양'],
  bonfire: ['모닥불 기도회'], education: ['교육부서', '교육·양육'], care: ['새가족양육'],
  youth1: ['제1청년부 안내', '교육·양육'], youth2: ['제2청년부 안내', '교육·양육'], youth3: ['제3청년부 안내', '교육·양육']
};
/* 사이트 기본 정보 기본값 (푸터 등). 관리자가 바꾸면 Store.siteInfo() 가 저장된 값을 돌려준다 */
const SITE_INFO_DEFAULT = { worship: '주일 1부 오전 9:30 · 2부 낮 12:00 · 오후 예배 3:30 · 수요기도회 오후 8:00 · 새벽기도회 월~토 오전 5:00' };
/* 부서의 공개 명단 기본값. 로그인 회원의 담당 권한 명단과는 별개다. */
const DEPT_ROSTERS = {};
DEPTS.forEach(d => {
  const roles = d.id.indexOf('young') === 0
    ? [['담당 목사', '목사'], ['부장', '장로'], ['회장', '청년'], ['부회장', '청년'], ['총무', '청년'], ['서기', '청년'], ['회계', '청년'], ['리더', '청년'], ['리더', '청년'], ['리더', '청년']]
    : [['담당 목사', '목사'], ['전도사', '전도사'], ['부장', '장로'], ['총무', '집사'], ['서기', '집사'], ['회계', '집사'], ['교사', '집사'], ['교사', '집사'], ['교사', '성도']];
  DEPT_ROSTERS[d.id] = roles.map(r => ({ role: r[0], name: '○○○', title: r[1] }));
});

/* 게시판 글 본문 (종류별 예시) */
const POST_BODY = {
  newfamily: ['이번 주 우리 교회에 새로 오신 가족을 소개합니다.', '처음 오신 분들이 낯설지 않도록 따뜻하게 맞아 주세요. 새가족 양육(5주)은 주일 오후 1시 새가족실에서 시작됩니다.', '※ 사진과 이름은 본인 동의를 받은 경우에만 올립니다.'],
  freeboard: ['지난 수요기도회 말씀을 듣고 마음에 큰 위로를 받았습니다.', '요즘 힘든 일이 많았는데 함께 기도해 주시는 분들 덕분에 힘을 얻습니다. 모두 감사합니다.', '— 익명으로 남깁니다.'],
  dawn: ['오늘 새벽기도회 말씀을 나눕니다.', '“여호와는 나의 목자시니 내게 부족함이 없으리로다” (시편 23:1)', '하루를 시작하며 주님께 모든 것을 맡기는 성도 되시길 바랍니다.'],
  domestic: ['이번 달 국내선교 활동을 알려 드립니다.', '지역의 홀로 계신 어르신 댁을 방문하여 반찬을 나누고 함께 기도드렸습니다. 함께해 주신 성도님들께 감사드립니다.'],
  overseas: ['선교지에서 소식을 전해 왔습니다.', '현지 교회 주일학교가 꾸준히 성장하고 있으며, 새 모임 처소를 위해 기도를 부탁드립니다.'],
  elder: ['노인대학 소식을 전합니다.', '어르신들과 함께 즐거운 시간을 보냈습니다. 봉사해 주신 선생님들께 감사드립니다.']
};

/* ---------- v8 부서 게시판 (A 담당) ----------
   부서마다 board.html?b=dept-<id> 게시판. 샘플 글은 가짜(사진 포함).
   글쓰기 규칙 'dept' = 그 부서에서 글·사진을 올릴 수 있는 사람(Store.canPhotoDept: 관리자·대표·공동 관리·글·사진 담당·사진 담당).
   사진 담당은 사진이 든 글만 저장된다(Store.postError).
   기존 화면 코드(member.js 글쓰기, site.js 글쓰기 버튼)는 'all'/'admin'만 알기 때문에,
   읽는 순간 관리자면 'all', 아니면 'admin'으로 바뀌어 보이게 한다(관리자 모드는 원래 통과). */
const DEPT_POSTS = {
  infant: ['11월 부모님과 함께한 예배', '유아부 성탄 선물 준비', '아기 찬양 율동 연습', '유아부 새 교재 안내'],
  kinder: ['성탄 발표회 연습 사진', '유치부 가을 소풍', '이달의 암송 말씀', '유치부 부모 모임 안내'],
  elem1: ['초등1부 달란트 시장', '11월 암송 대회', '공과 공부 시간 사진', '겨울 성경학교 미리 보기'],
  elem2: ['초등2부 큐티 나눔', '소그룹 나눔 시간 사진', '친구 초청 주일', '겨울 성경학교 준비'],
  youth: ['겨울 수련회 준비 모임', '11월 셋째 주 예배 스케치', '시험 기간 응원 간식 나눔', '찬양팀 연습 사진'],
  young1: ['청년부 연합 예배 사진', '대학 청년 소그룹 시작', '가을 봉사 활동 다녀왔습니다', '성탄 준비 모임 안내'],
  young2: ['직장 청년 말씀 나눔', '11월 둘째 주 모임 사진', '청년부 연합 예배 안내', '송년 모임 준비'],
  young3: ['신혼부부 가정 예배 나눔', '부부 소그룹 모임 사진', '가정 세미나 안내', '성탄 가족 사진 촬영']
};
const deptBoard = id => 'dept-' + id;
DEPTS.forEach(d => {
  const key = deptBoard(d.id);
  BOARDS[key] = { title: d.name + ' 게시판', titles: DEPT_POSTS[d.id], photo: true, dept: d.id };
  Object.defineProperty(WRITE_RULE, key, { enumerable: true, configurable: true,
    get: () => (typeof window !== 'undefined' && window.Store && window.Store.canPhotoDept && window.Store.canPhotoDept(d.id)) ? 'all' : 'admin' });
  POST_BODY[key] = [d.name + ' 소식을 전합니다.', '함께해 주신 선생님들과 부모님, 성도님들께 감사드립니다. 앞으로도 ' + d.name + '를 위해 기도해 주세요.'];
});
const deptRule = b => (BOARDS[b] && BOARDS[b].dept) ? 'dept' : (WRITE_RULE[b] || 'none');   // 규칙 이름이 필요할 때
