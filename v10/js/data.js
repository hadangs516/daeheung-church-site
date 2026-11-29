/* v10: 교회 공개 자료 + 가상 성도 예시. 일반 성도는 모두 가상 인물입니다. */
// x.y.z: 주 버전 = 사이트 구조 세대(v1, v2, v4(폐기), v3는 네 번째 구조 → 4), 부 버전 = 기능 업데이트, 패치 = 작은 수정.
const APP_VERSION = '4.5.0';
const CHURCH = {
  name: '포항대흥교회',
  denomination: '대한예수교장로회(고신)',
  address: '37659 경북 포항시 남구 희망대로 466(이동)',
  phone: '054-275-3121',
  fax: '054-282-7211',
  visitorToday: '128',
  visitorTotal: '356,420'
};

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
  { id: 'infant', name: '유아부', target: '영유아(1~4세)', time: '주일 오전 9:30', place: '2층 4교육예배실', intro: '부모와 함께 드리는 예배', banner: 'img/dept-infant.jpg' },
  { id: 'kinder', name: '유치부', target: '미취학 아동(5~7세)', time: '주일 오전 9:30', place: '1층 2교육예배실', intro: '노래와 율동, 성경 이야기', banner: 'img/dept-kinder.jpg' },
  { id: 'elem1', name: '초등1부', target: '초등 1~3학년', time: '주일 오전 9:30', place: '지하 1교육예배실', intro: '말씀 암송과 공과 공부', banner: 'img/dept-elem1.jpg' },
  { id: 'elem2', name: '초등2부', target: '초등 4~6학년', time: '주일 오전 9:30', place: '4층 5교육예배실', intro: '큐티와 소그룹 나눔', banner: 'img/dept-elem2.jpg' },
  { id: 'youth', name: '중고등부', target: '중·고등학생', time: '주일 오전 10:30', place: '1층 소예배실', intro: '찬양과 말씀, 수련회', banner: 'img/dept-youth.jpg' },
  { id: 'young1', name: '제1청년부', target: '대학생', time: '주일 오후 1:40', place: '지하 콘서트홀', intro: '대학생 청년들이 함께 찬양하고 교제하는 공동체입니다. 주일 예배 후 모임과 봉사 활동을 합니다.', banner: 'img/dept-young1.jpg' },
  { id: 'young2', name: '제2청년부', target: '대학 졸업 이후 ~ 결혼 전 청년', time: '주일 오후 1:40', place: '1층 소예배실', intro: '대학 졸업 이후 결혼 전까지의 청년들이 함께 말씀을 나누고 교제하는 공동체입니다.', banner: 'img/dept-young2.jpg' },
  { id: 'young3', name: '제3청년부', target: '결혼 후 3년까지 신혼부부', time: '주일 오후 1:40', place: '1층 2교육예배실', intro: '결혼 후 3년까지의 신혼부부들이 함께 가정을 세워 가는 공동체입니다.', banner: 'img/dept-young3.jpg' }
];
const deptOf = id => DEPTS.find(d => d.id === id) || null;

/* 메뉴 순서와 무관하게 Store의 기본 대메뉴 id로 사진을 찾는다. */
const GROUP_IMG = ['img/sub-about.jpg', 'img/sub-worship.jpg', 'img/sub-edu.jpg', 'img/sub-mission.jpg', 'img/sub-fellowship.jpg'];

/* 공개 명단과 제공된 로컬 사진. */
const STAFF = [
  {"name":"권준","role":"담임목사","duty":"주일 설교·수요기도회 인도","group":"담임목사","photo":"img/staff/staff-00.jpg"},
  {"name":"이승혁","role":"목사","duty":"부목사","group":"교역자","photo":"img/staff/staff-01.jpg"},
  {"name":"염덕균","role":"목사","duty":"부목사","group":"교역자","photo":"img/staff/staff-02.jpg"},
  {"name":"심강열","role":"목사","duty":"부목사(주일 오후예배 인도)","group":"교역자","photo":"img/staff/staff-03.jpg"},
  {"name":"박윤상","role":"목사","duty":"부목사","group":"교역자","photo":"img/staff/staff-04.jpg"},
  {"name":"이요한","role":"목사","duty":"부목사","group":"교역자","photo":"img/staff/staff-05.jpg"},
  {"name":"공경민","role":"기관목사","duty":"기관목사","group":"교역자","photo":"img/staff/staff-06.jpg"},
  {"name":"안종한","role":"전도사","duty":"교육전도사","group":"교역자","photo":"img/staff/staff-07.jpg"},
  {"name":"남영섭","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-08.jpg"},
  {"name":"이정엽","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-09.jpg"},
  {"name":"김정곤","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-10.jpg"},
  {"name":"서영민","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-11.jpg"},
  {"name":"서석일","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-12.jpg"},
  {"name":"최진현","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-13.jpg"},
  {"name":"서일권","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-14.jpg"},
  {"name":"김재복","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-15.jpg"},
  {"name":"백은석","role":"장로","duty":"시무장로","group":"시무장로","photo":"img/staff/staff-16.jpg"},
  {"name":"김광길","role":"장로","duty":"시무장로(주보 기준, 직원 소개 페이지엔 없음)","group":"시무장로","photo":""},
  {"name":"김병태","role":"장로","duty":"시무장로(주보 기준, 직원 소개 페이지엔 없음)","group":"시무장로","photo":""},
  {"name":"박용규","role":"장로","duty":"휴무장로","group":"휴무장로","photo":"img/staff/staff-19.jpg"},
  {"name":"신원혁","role":"장로","duty":"휴무장로","group":"휴무장로","photo":"img/staff/staff-20.jpg"},
  {"name":"한윤식","role":"협동장로","duty":"협동장로(주보 기준)","group":"협동장로","photo":""},
  {"name":"손송정","role":"장로","duty":"원로장로","group":"원로장로","photo":"img/staff/staff-22.jpg"},
  {"name":"장만호","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"장승언","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"김창수","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"장명호","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"김영진","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"김용호","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"최낙종","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"김호용","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"김장수","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"구본철","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"장영균","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"박현","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"신용태","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"임철문","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"류인식","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"박형곤","role":"장로","duty":"은퇴장로","group":"은퇴장로","photo":""},
  {"name":"이온경","role":"찬양대원","duty":"에셀찬양대 지휘","group":"찬양대(주보 기준)","photo":""},
  {"name":"임현아","role":"찬양대원","duty":"에셀찬양대 피아노","group":"찬양대(주보 기준)","photo":""},
  {"name":"이선희","role":"찬양대원","duty":"에셀찬양대 오르간","group":"찬양대(주보 기준)","photo":""},
  {"name":"윤재덕","role":"찬양대원","duty":"할렐루야찬양대 지휘","group":"찬양대(주보 기준)","photo":""},
  {"name":"장홍주","role":"찬양대원","duty":"할렐루야찬양대 피아노","group":"찬양대(주보 기준)","photo":""},
  {"name":"김혜경","role":"찬양대원","duty":"할렐루야찬양대 오르간","group":"찬양대(주보 기준)","photo":""}
];
const STAFF_GROUPS = ['담임목사', '교역자', '시무장로', '협동장로', '휴무장로', '원로장로', '은퇴장로', '찬양대(주보 기준)'];
function staffBody() {
  const cards = ['담임목사', '교역자', '시무장로', '휴무장로', '원로장로'];
  return STAFF_GROUPS.map(group => {
    const people = STAFF.filter(p => p.group === group), card = cards.includes(group);
    return '<section class="staff-section"><h3 class="h3">' + group.replace('(주보 기준)', '') + '</h3><ul class="' + (card ? 'staff-cards' : 'staff-names') + '">' + people.map(p =>
      '<li data-staff-name="' + p.name + '">' + (card ? (p.photo ? '<img src="' + p.photo + '" alt="' + p.name + ' ' + p.role + '" loading="lazy">' : '<span class="staff-initial" aria-hidden="true">' + p.name.slice(0, 1) + '</span>') : '') +
      '<b>' + p.name + '</b><span>' + (card ? p.duty.replace(/\\([^)]*주보[^)]*\\)/g, '') : group.indexOf('찬양대') === 0 ? p.duty : p.role) + '</span></li>').join('') + '</ul></section>';
  }).join('');
}

/* 11185번 첨부는 새가족 사진이므로 주보 원본 확인 전 비워 둔다. */
const BULLETINS = [
  {"date":"2026.11.29","title":"2026.11.29 주보","issue":"통권 76-48","images":["img/bulletin/20261129_1.jpg","img/bulletin/20261129_2.jpg"],"summary":["설교: 대접을 받고자 하는 대로 대접하라! · 마태복음 7:12 · 권준 목사","대강절 첫째주일입니다. 정기당회와 새가족 수료식이 있으며, 하반기 회계 감사 자료는 12월 6일까지 제출합니다.","교회학교 교사와 2027년 예배위원을 모집합니다. 12월 13일 선교위원회, 12월 20일 정기당회, 12월 25일 성탄절 예배가 예정되어 있습니다."]},
  {"date":"2026.11.22","title":"2026.11.22 주보","issue":"","images":["img/bulletin/20261122_1.jpg","img/bulletin/20261122_2.jpg"],"summary":["설교: 구하라 찾으라 두드리라! · 마태복음 7:7-11 · 권준 목사","초등2부 6학년의 날은 11월 27~28일 경주에서 진행됩니다. 교회학교 교사 전체모임 안내를 확인해 주세요.","금요성경학당은 11월 27일 종강합니다. 함께 말씀을 배운 모든 분께 감사드립니다."]},
  {"date":"2026.11.15","title":"2026.11.15 주보","issue":"","images":["img/bulletin/20261115_1.jpg","img/bulletin/20261115_2.jpg"],"summary":["설교: 비판하지 말라! · 마태복음 7:1-6 · 권준 목사","추수감사주일입니다. 한 해 동안 지켜 주신 은혜를 돌아보며 함께 예배드립니다.","제33회 여전도회 협의회 총회가 열립니다. 각 기관은 총회와 신임원 선출 결과를 교회 사무실에 알려 주세요."]},
  {"date":"2026.11.08","title":"2026.11.08 주보","issue":"","images":["img/bulletin/20261108_1.jpg","img/bulletin/20261108_2.jpg"],"summary":["설교: 그의 나라와 그의 의를 구하라! · 마태복음 6:25-34 · 권준 목사","예결산 위원 임명과 2027년 예산안 제출 안내가 있습니다. 권사회 정기총회 일정을 확인해 주세요.","제1청년부 우행밥(우리들의 행복한 밥상)과 리더 MT, 정책당회와 여전도회 협의회 총회를 위해 기도해 주세요."]},
  {"date":"2026.11.01","title":"2026.11.01 주보","issue":"","images":["img/bulletin/20261101_1.jpg","img/bulletin/20261101_2.jpg"],"summary":[]},
  {"date":"2026.10.25","title":"2026.10.25 주보","issue":"","images":["img/bulletin/20261025_1.jpg","img/bulletin/20261025_2.jpg"],"summary":[]},
  {"date":"2026.10.18","title":"2026.10.18 주보","issue":"","images":["img/bulletin/20261018_1.jpg","img/bulletin/20261018_2.jpg"],"summary":[]},
  {"date":"2026.10.11","title":"2026.10.11 주보","issue":"","images":["img/bulletin/20261011_1.jpg","img/bulletin/20261011_2.jpg"],"summary":[]},
  {"date":"2026.10.04","title":"2026.10.04 주보","issue":"","images":["img/bulletin/20261004_1.jpg","img/bulletin/20261004_2.jpg"],"summary":[]},
  {"date":"2026.09.27","title":"2026.09.27 주보","issue":"","images":["img/bulletin/20260927_1.jpg","img/bulletin/20260927_2.jpg"],"summary":[]},
  {"date":"2026.09.18","title":"2026.09.18 등록 주보 (자료 확인 중)","issue":"","images":[],"summary":[],"unavailable":true,"note":"이 주보는 날짜와 원본 이미지를 확인하고 있습니다. 등록일은 2026년 9월 18일입니다."},
  {"date":"2026.09.13","title":"2026.09.13 주보","issue":"","images":["img/bulletin/20260913_1.jpg","img/bulletin/20260913_2.jpg"],"summary":[]}
];

/* 프로필·작성자 예시 전용 가상 인물. 로그인 비밀번호는 없다. */
const SAMPLE_MEMBERS = [
  {"id":"sample-01","username":"sample01","name":"김영숙","rank":"권사","birth":"1957-03-12","phone":"010-0000-0000","bio":"여전도회에서 반찬 나눔을 돕고 있습니다. 예배 후 반갑게 인사 나누어요.","photo":"","status":"approved","groups":[{"id":"women3","role":"member","status":"approved"}],"parish":{"id":"p1","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-02","username":"sample02","name":"박정호","rank":"안수집사","birth":"1963-08-21","phone":"010-0000-0000","bio":"남전도회와 주차 안내 봉사로 섬깁니다. 함께할 수 있어 감사합니다.","photo":"","status":"approved","groups":[{"id":"men3","role":"member","status":"approved"}],"parish":{"id":"p2","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-03","username":"sample03","name":"이서연","rank":"청년","birth":"2003-04-18","phone":"010-0000-0000","bio":"대학 생활 속에서 말씀을 배우고 있습니다. 청년부 소그룹에서 함께 나눠요.","photo":"","status":"approved","groups":[{"id":"young1","role":"member","status":"approved"}],"parish":{"id":"p3","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-04","username":"sample04","name":"최민준","rank":"청년","birth":"2000-09-07","phone":"010-0000-0000","bio":"직장 생활을 시작한 청년입니다. 찬양과 산책을 좋아합니다.","photo":"","status":"approved","groups":[{"id":"young2","role":"member","status":"approved"}],"parish":{"id":"p4","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-05","username":"sample05","name":"정은희","rank":"서리집사","birth":"1973-01-25","phone":"010-0000-0000","bio":"초등1부 아이들과 말씀을 배우는 교사입니다. 아이들의 한 주를 위해 기도합니다.","photo":"","status":"approved","groups":[{"id":"elem1","role":"teacher","status":"approved"}],"parish":{"id":"p5","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-06","username":"sample06","name":"한도윤","rank":"성도","birth":"1994-06-14","phone":"010-0000-0000","bio":"가정 예배를 조금씩 배워 가는 신혼 가정입니다. 제3청년부에서 함께합니다.","photo":"","status":"approved","groups":[{"id":"young3","role":"member","status":"approved"}],"parish":{"id":"p6","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-07","username":"sample07","name":"오미정","rank":"서리집사","birth":"1981-11-02","phone":"010-0000-0000","bio":"유치부에서 성경 이야기와 만들기 활동을 준비합니다. 새로 온 가정을 환영합니다.","photo":"","status":"approved","groups":[{"id":"kinder","role":"teacher","status":"approved"}],"parish":{"id":"p7","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-08","username":"sample08","name":"윤지훈","rank":"성도","birth":"1983-02-17","phone":"010-0000-0000","bio":"에셀찬양대에서 찬양하며 섬깁니다. 서로의 일상을 위해 기도하고 싶습니다.","photo":"","status":"approved","groups":[{"id":"choir1","role":"member","status":"approved"}],"parish":{"id":"p8","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-09","username":"sample09","name":"조순자","rank":"권사","birth":"1950-05-09","phone":"010-0000-0000","bio":"새벽기도와 노인대학 모임이 큰 기쁨입니다. 처음 오신 분도 편히 인사해 주세요.","photo":"","status":"approved","groups":[{"id":"women1","role":"member","status":"approved"}],"parish":{"id":"p1","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""},
  {"id":"sample-10","username":"sample10","name":"배성호","rank":"안수집사","birth":"1970-12-04","phone":"010-0000-0000","bio":"작은 수리와 교회 환경 정리를 돕습니다. 이웃을 섬기는 일에 함께하겠습니다.","photo":"","status":"approved","groups":[{"id":"men2","role":"member","status":"approved"}],"parish":{"id":"p2","status":"approved"},"privacy":{"position":"all","groups":"all","parish":"all","birth":"none","phone":"none","bio":"all","posts":"all"},"sample":true,"salt":"","hash":""}
];

/* ---------- 게시판 ---------- */
const BOARDS = {
  prayer: { title: '기도 제목 나눔', titles: ['어머니 수술이 잘 되도록', '취업 준비 중입니다', '가정의 평안을 위해', '이웃의 회복을 위해', '새 학기를 잘 시작하도록', '마음에 쉼을 얻도록', '감사의 기도를 나눕니다'], anon: true },
  notice:    { title: '공지사항', titles: ['추수감사주일 안내','성탄절 찬양대 연습 일정','겨울 성경학교 교사 모집','교회 주차장 공사 안내','새가족 환영회 안내','가을 대심방 일정 안내','2027년 교회 달력 신청','교회 차량 운행 시간 변경','제직회 모임 안내','장학금 신청 안내','교회 도서실 이용 안내','여름 수련회 결과 보고'], pinned: 2, file: true },
  bulletin:  { title: '주보', titles: BULLETINS.map(p => p.title), bulletin: true },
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
const BOARD_DATES = ['2026.11.29','2026.11.27','2026.11.22','2026.11.20','2026.11.15','2026.11.08','2026.11.01','2026.10.25','2026.10.18','2026.10.11','2026.10.04','2026.09.27'];
const PHOTOS = ['img/album-thanks.jpg','img/album-newfamily.jpg','img/album-kimchi.jpg','img/album-craft.jpg','img/album-retreat.jpg','img/hero-interior.jpg','img/hero-exterior-dusk.jpg'];
const BOARD_PHOTOS = {
  newfamily: ['img/album-newfamily.jpg'], domestic: ['img/album-mission.jpg','img/album-kimchi.jpg'], overseas: ['img/album-mission.jpg'],
  elder: ['img/album-elder.jpg','img/album-picnic.jpg'], men: ['img/album-men.jpg'], women: ['img/album-women.jpg','img/album-kimchi.jpg'],
  'dept-infant': ['img/dp-infant-1.jpg','img/dp-infant-2.jpg','img/dp-infant-3.jpg','img/dept-infant.jpg'],
  'dept-kinder': ['img/dp-kinder-1.jpg','img/dp-kinder-2.jpg','img/dp-kinder-3.jpg','img/dept-kinder.jpg'],
  'dept-elem1': ['img/dp-elem1-1.jpg','img/dp-elem1-2.jpg','img/dp-elem1-3.jpg','img/dept-elem1.jpg'],
  'dept-elem2': ['img/dp-elem2-1.jpg','img/dp-elem2-2.jpg','img/dp-elem2-3.jpg','img/dept-elem2.jpg'],
  'dept-youth': ['img/dp-youth-1.jpg','img/dp-youth-2.jpg','img/dp-youth-3.jpg','img/dept-youth.jpg'],
  'dept-young1': ['img/dp-young1-1.jpg','img/dp-young1-2.jpg','img/dp-young1-3.jpg','img/dept-young1.jpg'],
  'dept-young2': ['img/dp-young2-1.jpg','img/dp-young2-2.jpg','img/dp-young2-3.jpg','img/dept-young2.jpg'],
  'dept-young3': ['img/dp-young3-1.jpg','img/dp-young3-2.jpg','img/dp-young3-3.jpg','img/dept-young3.jpg']
};
const boardPhotos = b => BOARD_PHOTOS[b] || PHOTOS.slice(0, 3);

function boardPosts(b) {
  const B = BOARDS[b]; if (!B) return [];
  if (B.bulletin) return BULLETINS.map((p, i) => Object.assign({}, p, { id: i + 1, board: b, author: '교회 사무실', views: 160 - i * 7, hasPhoto: p.images.length > 0 }));
  return B.titles.map((title, i) => {
    const member = SAMPLE_MEMBERS[(i + b.length) % SAMPLE_MEMBERS.length], anon = !!B.anon && i % 3 === 0;
    return { id: i + 1, title, date: BOARD_DATES[i % BOARD_DATES.length], board: b,
      audience: b === 'prayer' ? ['all', 'approved', 'staff'][i % 3] : 'all', anon,
      pinned: i < (B.pinned || 0), author: anon ? '익명' : b === 'notice' ? '교회 사무실' : member.name,
      authorId: anon || b === 'notice' ? null : member.id,
      views: 120 - i * 9 + (i % 3) * 4, hasFile: !!B.file && i % 2 === 0, hasPhoto: !!B.photo || !!BOARD_PHOTOS[b] };
  });
}

/* ---------- 설교 ---------- */
const SERMON_CATS = ['주일오전', '주일오후', '수요기도회'];
const SERMONS = [
  ["대접을 받고자 하는 대로 대접하라!","마태복음 7:12","2026.11.29"],
  ["구하라 찾으라 두드리라!","마태복음 7:7-11","2026.11.22"],
  ["비판하지 말라!","마태복음 7:1-6","2026.11.15"],
  ["그의 나라와 그의 의를 구하라!","마태복음 6:25-34","2026.11.08"]
].map((s, i) => ({ id: i + 1, cat: '주일오전', title: s[0], passage: s[1], date: s[2], preacher: '권준 목사',
  thumb: 'img/sermon-' + (i % 3 + 1) + '.jpg', dur: '' }));

/* ---------- 포토앨범 (가상 행사 사진 예시) ---------- */
const ALBUMS = [
  ["추수감사주일 예배","2026.11.15","thanks"],
  ["새가족 수료와 환영","2026.11.29","newfamily"],
  ["이웃과 나누는 김장","2026.11.28","kimchi"],
  ["유치부 말씀 만들기","2026.11.22","craft"],
  ["세례와 입교 감사","2026.11.01","baptism"],
  ["성탄 축하 찬양","2025.12.24","christmas"],
  ["청년부 말씀 수련회","2026.10.24","retreat"],
  ["노인대학 가을 나들이","2026.10.20","elder"],
  ["마르투스전도대 이웃 섬김","2026.10.18","mission"],
  ["교회학교 가을 소풍","2026.10.11","picnic"],
  ["함께 드리는 새벽기도","2026.10.07","dawn"],
  ["남전도회 봉사 모임","2026.10.04","men"],
  ["찬양대 연습 시간","2026.09.27","choir"]
].map((a, i) => ({ id: i + 1, title: a[0], date: a[1], photos: ['img/album-' + a[2] + '.jpg'] }));

/* ---------- 교회 일정 ---------- */
const EVENTS = [
  ['2026-11-04','','수요기도회 특별 찬양','본당'],
  ['2026-11-08','','제직회','교육관'],
  ['2026-11-15','','추수감사주일','본당'],
  ['2026-11-22','','교회학교 교사 전체모임','교회학교'],
  ['2026-11-23','2026-11-27','가을 특별새벽기도회','본당'],
  ['2026-11-29','','새가족 수료식','2층 본당'],
  ['2026-12-06','','성찬 주일','본당'],
  ['2026-12-12','','여전도회 김장 나눔','친교실'],
  ['2026-12-20','','정기당회','3층 당회실'],
  ['2026-12-24','','성탄 전야 축하 행사','본당'],
  ['2026-12-25','','성탄절 예배','본당'],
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
  ['2026-11-22','','유아부 감사 예배','유아부실','infant'],
  ['2026-12-01','','마르투스전도대 방학','교회'],
  ['2026-12-13','','선교위원회','교회']
].map(e => ({ date: e[0], end: e[1], title: e[2], place: e[3], dept: e[4] || '' }));

/* ---------- 글 페이지 ---------- */
const TBL = (head, rows) => '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
const VIDEO = (title) => '<div class="video-ph" data-action="soon" role="button" tabindex="0" aria-label="' + title + ' 영상 재생 (시안)"><img src="img/praise-1.jpg" alt=""><span class="play"><span class="ms">play_arrow</span></span><span class="cap" aria-live="polite">' + title + '</span></div>';
const PRAISE = (title, rows) => VIDEO(title) + '<h3 class="h3">지난 찬양</h3>' + TBL(['날짜', '찬양'], rows.map(([date, name]) => [date, name + ' <button type="button" class="btn sm line praise-play" data-action="praise-play" data-title="' + date + ' · ' + name + '" aria-label="' + date + ' ' + name + ' 영상 보기">영상 보기</button>']));

const PAGES = {
  greeting: { body: `
    <div class="greet">
      <figure class="greet-img"><img src="img/hero-exterior.jpg" alt="교회 전경"></figure>
      <div class="prose">
        <p class="lead">샬롬! 하나님 앞에서 믿음을 지키며<br>이웃과 복음의 기쁨을 나눕니다.</p>
        <p>포항대흥교회 홈페이지를 찾아 주신 여러분을 주님의 이름으로 환영합니다.</p>
        <p>대한예수교장로회 고신 교단에 속한 우리 교회는 바른 신앙과 정직한 삶을 소중히 여깁니다. 하나님 앞에 서 있다는 코람데오의 마음으로 예배하고, 서로를 돌보며 복음의 기쁨을 함께 배워 갑니다.</p>
        <p>세대와 세대가 함께 예배하며 다음 세대를 믿음으로 세우고, 이웃과 열방을 향해 그리스도의 사랑을 전하는 교회가 되도록 기도와 관심으로 함께해 주십시오.</p>
        <p>여러분의 가정과 일터 위에 하나님의 은혜와 평강이 늘 함께하시기를 기도합니다.</p>
        <p class="sign">포항대흥교회 담임목사 <b>권준</b></p>
      </div>
    </div><figure class="img-wide"><img src="img/hero-interior.jpg" alt="교회 예배 공간" loading="lazy"></figure>` },
  vision: { body: `
    <p class="page-lead">그리스도 안에서 생명을 누리며 포항의 이웃에게 복음을 전합니다.</p>
    <ul class="vision">
      <li><b>복음 안에 서는 공동체</b><p>하나님의 자녀로서 구원의 확신을 갖고, 성경의 진리를 일상에서 배웁니다.</p></li>
      <li><b>함께 자라는 제자</b><p>구역 모임과 기도, 말씀 훈련으로 서로를 돌보며 십자가를 따르는 삶을 익힙니다.</p></li>
      <li><b>이웃을 섬기는 빛의 자녀</b><p>포항의 소외된 이웃을 찾아 섬기고, 각자의 자리에서 복음을 전할 소명을 실천합니다.</p></li>
    </ul>
    <h3 class="h3">2026년 표어</h3>
    <p class="motto">하나님 나라를 증거하라! <small>(마태복음 5:14-15)</small></p>
    <figure class="img-wide"><img src="img/hero-exterior-dusk.jpg" alt="저녁 빛의 교회 전경" loading="lazy"></figure>` },
  history: { body: TBL(['연월일','내용'], [
    ['1951.4.1','포항대흥교회 창립'], ['1992.5.3','흥해대흥교회 개척설립예배와 교회설립 40주년 기념식'],
    ['1993.6.6','포항북교회 개척설립예배'], ['1994.12','최낙보 목사 부임 (2008.6 사임)'],
    ['1997.12.14','태국 타이 캄보디안 종족 입양예배'], ['1998.8.3','제1회 전교인 하기수련회 (경주)'],
    ['2008.9.18','아산 월만한 교회 개척설립예배'], ['2009.5.31','김성원 담임목사 부임'],
    ['2009.10.28','담임목사 위임 및 원로장로 추대'], ['2012.6.3','죽도동 예배당에서 마지막 주일예배'],
    ['2012.6.10','이동 신축 예배당에서 첫 예배'], ['2012.7.7','이동 예배당 입당감사예배']]) },
  'worship-info': { body: '<h3 class="h3">주일 예배</h3>' + TBL(['예배','시간','장소'], [
      ['주일 1부 예배','오전 9:30','2·3층 본당'],['주일 2부 예배','낮 12:00','2·3층 본당'],['주일 오후 예배','오후 3:30','2·3층 본당']]) +
    '<h3 class="h3">기도회</h3>' + TBL(['모임','시간','장소'], [
      ['수요기도회','수요일 오후 7:30','2·3층 본당'],['새벽기도회','월~토 오전 5:00','1층 소예배실'],['새가족부기도회','매주 화요일 오전 5:30','새가족실'],['선교위원회기도회','매주 금요일 오전 5:30','새가족실'],['모닥불 기도회','토요일 오후 7:30','교회 마당']]) +
    '<h3 class="h3">교회학교</h3>' + TBL(['부서','시간','장소'], [
      ['유아부','주일 오전 9:30','2층 4교육예배실'],['유치부','주일 오전 9:30','1층 2교육예배실'],['초등1부','주일 오전 9:30','지하 1교육예배실'],['초등2부','주일 오전 9:30','4층 5교육예배실'],['중고등부','주일 오전 10:30','1층 소예배실']]) +
    '<h3 class="h3">양육</h3>' + TBL(['모임','시간','장소'], [
      ['제1청년부','주일 오후 1:40','지하 콘서트홀'],['제2청년부','주일 오후 1:40','1층 소예배실'],['제3청년부','주일 오후 1:40','1층 2교육예배실'],['새가족반','주일 1·2부 예배 후','2층 새가족실'],['권찰회','매주 금요일 오전 10:00','1층 소예배실'],['양육과정','매주 목요일 저녁 7:00','1층 소예배실']]) +
    '<h3 class="h3">자치기관</h3>' + TBL(['모임','시간','장소'], [
      ['남전도회·여전도회 월례회','매월 마지막 주일 2부 예배 후','각 전도회 교실']]) },
  staff: { body: staffBody() },
  directions: { body: `
    <div class="map-big"><img src="img/map.jpg" alt="교회 위치 지도"></div>
    <dl class="info">
      <div><dt>주소</dt><dd>37659 경북 포항시 남구 희망대로 466(이동)</dd></div>
      <div><dt>전화</dt><dd>054-275-3121</dd></div>
      <div><dt>팩스</dt><dd>054-282-7211</dd></div>
      <div><dt>버스</dt><dd>이동 희망대로 방면 · 정류장과 노선은 교회 사무실로 문의해 주세요.</dd></div>
      <div><dt>주차</dt><dd>교회 앞마당 및 교육관 뒤편 주차장 이용</dd></div>
    </dl>
    <div class="btn-row"><button type="button" class="btn" data-action="soon">카카오맵으로 보기</button><button type="button" class="btn line" data-action="soon">네이버 지도로 보기</button><button type="button" class="btn line" data-action="soon">티맵으로 보기</button><a class="btn line" href="#" data-copy="경북 포항시 남구 희망대로 466">주소 복사</a></div>` },
  shuttle: { body: '<p class="page-lead">교회 차량 이용은 교회 사무실로 문의해 주세요.</p><div class="prose"><p>출발 장소와 시간은 예배와 운행 상황에 따라 달라질 수 있습니다. 처음 이용하시는 분은 방문 전에 승차 장소와 시간을 확인해 주세요.</p></div><p class="note-box">차량 문의: 교회 사무실 054-275-3121</p>' },
  sns: { body: '<p class="page-lead">교회 소식을 SNS에서도 만나보세요.</p><ul class="sns">' +
    [['smart_display','유튜브','설교 실황 영상','#e62117'],['photo_camera','인스타그램','교회 사진과 소식','#c13584'],['chat','카카오톡 채널','공지와 주보 알림','#f5c400'],['groups','네이버 밴드','부서별 모임 소식','#2db400']]
      .map(s => '<li><a href="#" data-action="soon" style="border-left:6px solid ' + s[3] + '"><b>' + s[1] + '</b><span>' + s[2] + '</span></a></li>').join('') + '</ul>' },
  praise1: { body: PRAISE('11월 15일 주일 1부 예배 찬양', [['2026.11.15','감사 찬양 (찬양팀)'],['2026.11.08','주 은혜임을 (찬양팀)'],['2026.11.01','은혜 아니면 (찬양팀)'],['2026.10.25','내 영혼이 은총 입어 (찬양팀)']]) },
  praise2: { body: PRAISE('11월 15일 주일 2부 예배 찬양', [['2026.11.15','감사의 노래 (찬양대)'],['2026.11.08','주의 사랑 (찬양대)'],['2026.11.01','거룩하신 주 (찬양대)'],['2026.10.25','평화의 기도 (찬양대)']]) },
  bonfire: { body: `
    <figure class="img-wide"><img src="img/bonfire.jpg" alt=""></figure>
    <div class="prose"><p>모닥불 기도회는 매주 토요일 저녁, 교회 마당에 모여 함께 찬양하고 기도하는 시간입니다. 온 가족이 함께 참여할 수 있습니다.</p></div>
    <dl class="info"><div><dt>일시</dt><dd>토요일 오후 7:30</dd></div><div><dt>장소</dt><dd>교회 마당 (비가 오면 본당)</dd></div><div><dt>대상</dt><dd>온 성도와 가족</dd></div></dl>` },
  education: { body: '<p class="page-lead">다음 세대를 믿음의 사람으로 세웁니다.</p><ul class="dept">' +
    [['유아부','영유아(1~4세)','주일 오전 9:30 · 2층 4교육예배실','부모와 함께 드리는 예배'],['유치부','미취학 아동(5~7세)','주일 오전 9:30 · 1층 2교육예배실','노래와 율동, 성경 이야기'],['초등1부','초등 1~3학년','주일 오전 9:30 · 지하 1교육예배실','말씀 암송과 공과 공부'],['초등2부','초등 4~6학년','주일 오전 9:30 · 4층 5교육예배실','큐티와 소그룹 나눔'],['중고등부','중·고등학생','주일 오전 10:30 · 1층 소예배실','찬양과 말씀, 수련회']]
      .map(d => '<li><div class="dept-hd"><b>' + d[0] + '</b><span>' + d[1] + '</span></div><p>' + d[3] + '</p><p class="dept-meta"><span class="ms">schedule</span>' + d[2] + '</p><a class="dept-go" href="dept.html?d=' + (DEPTS.find(x => x.name === d[0]) || {}).id + '" style="display:inline-block;margin-top:12px;padding:6px 0;font-size:17px;font-weight:700;color:var(--navy);text-decoration:underline;text-underline-offset:4px">부서 페이지 보기 →</a></li>').join('') + '</ul>' },
  care: { body: `
    <div class="prose"><p>교회에 처음 오신 분들이 신앙의 기초를 다지고 교회 공동체에 잘 정착하실 수 있도록 5주 과정의 새가족 양육을 진행합니다.</p></div>
    <ol class="steps">
      <li><b>1주</b>구원의 확신</li><li><b>2주</b>하나님과의 교제</li><li><b>3주</b>말씀과 기도</li><li><b>4주</b>교회 공동체</li><li><b>5주</b>섬김과 수료</li>
    </ol>
    <dl class="info"><div><dt>시간</dt><dd>주일 1·2부 예배 후 (5주)</dd></div><div><dt>장소</dt><dd>2층 새가족실</dd></div></dl>` },
  youth1: { body: `
    <figure class="img-wide"><img src="img/album-retreat.jpg" alt=""></figure>
    <div class="prose"><p>제1청년부는 대학생 청년들이 함께 찬양하고 교제하는 공동체입니다. 주일 예배 후 모임과 봉사 활동을 합니다.</p></div>
    <dl class="info"><div><dt>대상</dt><dd>대학생</dd></div><div><dt>모임</dt><dd>주일 오후 1:40 · 지하 콘서트홀</dd></div><div><dt>문의</dt><dd>교회 사무실 054-275-3121</dd></div></dl>` },
  youth2: { body: `
    <figure class="img-wide"><img src="img/album-mission.jpg" alt=""></figure>
    <div class="prose"><p>제2청년부는 대학 졸업 이후 결혼 전까지의 청년들이 함께 말씀을 나누고 교제하는 공동체입니다.</p></div>
    <dl class="info"><div><dt>대상</dt><dd>대학 졸업 이후 ~ 결혼 전 청년</dd></div><div><dt>모임</dt><dd>주일 오후 1:40 · 1층 소예배실</dd></div><div><dt>문의</dt><dd>교회 사무실 054-275-3121</dd></div></dl>` },
  youth3: { body: `
    <figure class="img-wide"><img src="img/album-newfamily.jpg" alt=""></figure>
    <div class="prose"><p>제3청년부는 결혼 후 3년까지의 신혼부부들이 함께 가정을 세워 가는 공동체입니다.</p></div>
    <dl class="info"><div><dt>대상</dt><dd>결혼 후 3년까지 신혼부부</dd></div><div><dt>모임</dt><dd>주일 오후 1:40 · 1층 2교육예배실</dd></div><div><dt>문의</dt><dd>교회 사무실 054-275-3121</dd></div></dl>` }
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
const SITE_INFO_DEFAULT = { worship: '주일 1부 오전 9:30 · 2부 낮 12:00 · 오후 예배 3:30 · 수요기도회 오후 7:30 · 새벽기도회 월~토 오전 5:00' };

/* 게시판 글 본문 (종류별 예시) */
const POST_BODY = {
  newfamily: ['김영숙·박정호·이서연 성도를 환영합니다. 예배 후 2층 새가족실에서 인사를 나눴습니다.', '새가족 양육은 주일 1·2부 예배 후 2층 새가족실에서 진행합니다. 교회 생활이 궁금하시면 편하게 들러 주세요.', '이 소개의 성도 이름과 사진은 시안을 위한 가상 예시입니다.'],
  men: ['월례회에서는 다음 달 주차 안내와 교회 환경 정리 봉사 일정을 함께 정합니다.', '함께하실 분은 예배 후 남전도회 모임에서 박정호 집사에게 말씀해 주세요. 처음 참여하시는 분도 환영합니다.'],
  women: ['김장 나눔을 준비하며 재료와 봉사 시간을 함께 나누고 있습니다.', '참여를 원하시면 여전도회 모임에서 김영숙 권사에게 알려 주세요. 이웃에게 따뜻한 한 끼를 전하는 일에 함께해 주세요.'],
  notice: ['정기당회와 새가족 수료식, 교회학교 교사 모집 등 이번 주 소식을 전합니다.', '자세한 날짜와 준비 사항은 최신 주보를 확인해 주세요. 문의는 교회 사무실로 부탁드립니다.'],
  events: ['예배와 모임에 함께할 성도 여러분을 기다립니다.', '모임별 시간과 장소는 교회 일정과 최신 주보를 확인해 주세요. 변경 사항은 교회 사무실에서 안내해 드립니다.'],
  freeboard: ['지난 수요기도회 말씀을 듣고 마음에 큰 위로를 받았습니다.', '요즘 힘든 일이 많았는데 함께 기도해 주시는 분들 덕분에 힘을 얻습니다. 모두 감사합니다.', '작은 안부와 기도가 한 주를 살아가는 힘이 됩니다.'],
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
