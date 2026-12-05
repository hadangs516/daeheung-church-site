/* 공통: 헤더·푸터·하위 메뉴·페이지 틀 렌더링 (시안용)
   불러오는 순서: data.js → store.js → ui.js → member.js → siteedit.js → site.js → affil.js (dept.html 은 끝에 dept.js) */
(function () {
  if (UI.enforceBan()) return;
  const Q = new URLSearchParams(location.search);
  const file = (location.pathname.split('/').pop() || 'home.html');
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MEMBER_PAGES = { 'login.html': ['로그인', 'login'], 'join.html': ['회원가입', 'join'], 'mypage.html': ['마이페이지', 'mypage'], 'profile.html': ['프로필', 'profile'] };

  /* v9: 메뉴는 Store.menu() (관리자가 사이트 편집에서 바꾼 것 반영). 일반 페이지는 Store.pageOf(slug) */
  const M = Store.menu();
  const pageSlug = file === 'page.html' ? (Q.get('p') || Q.get('s') || '') : '';
  const PG = file === 'page.html' ? Store.pageOf(pageSlug) : null;
  const extLink = h => /^https:/.test(h) ? ' target="_blank" rel="noopener"' : '';   // 메뉴의 바깥 주소는 새 창
  /* 현재 페이지가 어느 메뉴 항목인지 */
  function currentHref() {
    if (file === 'page.html') return PG ? PG.href : 'page.html?s=' + pageSlug;
    if (file === 'board.html' || file === 'board-view.html' || file === 'write.html') return 'board.html?b=' + Q.get('b');
    if (file.startsWith('sermon')) return 'sermons.html';
    if (file.startsWith('album')) return 'album.html';
    if (file === 'schedule.html') return 'schedule.html';
    if (file === 'dept.html') return 'dept.html?d=' + Q.get('d');   // v8 부서 페이지 (v9: 부서마다 메뉴 항목이 있다)
    return null;
  }
  const cur = currentHref();
  let curGroup = -1, curItem = null;
  M.forEach((g, gi) => g.items.forEach(it => { if (curGroup < 0 && it[1] === cur) { curGroup = gi; curItem = it; } }));
  /* 메뉴에 없는 부서·페이지는 비슷한 대메뉴를 빌려 쓴다 (부서 → 부서가 있는 대메뉴, 페이지 → PAGE_INFO 의 대메뉴 이름) */
  if (curGroup < 0 && file === 'dept.html') curGroup = M.findIndex(g => g.items.some(it => /^dept\.html/.test(it[1])));
  if (curGroup < 0 && PG && PG.group) curGroup = M.findIndex(g => g.label === PG.group);

  /* ---------- 헤더 + 로그인 영역 ---------- */
  const hd = $('#hd');
  // 홈에서도 함께 쓰는 최근 주보 주소. 공지 고정 순서가 아닌 날짜로 고른다.
  window.latestBulletinHref = () => {
    const posts = Store.allPosts('bulletin').filter(p => !p.locked && !p.hidden);
    const latest = posts.reduce((a, p) => !a || String(p.date) > String(a.date) ||
      (p.date === a.date && Number(p.id) > Number(a.id)) ? p : a, null);
    return latest ? 'board-view.html?b=bulletin&id=' + encodeURIComponent(latest.id) : 'board.html?b=bulletin';
  };
  const syncBigText = () => {
    const on = !!Store.prefs().bigText;
    document.documentElement.classList.toggle('big-text', on);
    document.querySelectorAll('[data-action="header-big-text"]').forEach(b => {
      b.setAttribute('aria-pressed', String(on));
      const state = b.querySelector('[data-text-state]'); if (state) state.textContent = on ? '켜짐' : '꺼짐';
    });
    document.querySelectorAll('input[data-action="big-text"]').forEach(input => { input.checked = on; });
  };
  Actions['header-big-text'] = () => { Store.setPref('bigText', !Store.prefs().bigText); syncBigText(); };
  // 마이페이지의 기존 change 처리 뒤에도 같은 저장값으로 머리글을 갱신한다.
  if (hd) document.addEventListener('change', e => { if (e.target.matches('input[data-action="big-text"]')) syncBigText(); });
  addEventListener('storage', syncBigText);
  if (hd) syncBigText();
  const bigTextButton = mobile => `<button type="button" class="text-size" data-action="header-big-text" aria-pressed="${!!Store.prefs().bigText}">글자 크게${mobile ? ' <span data-text-state>' + (Store.prefs().bigText ? '켜짐' : '꺼짐') + '</span>' : ''}</button>`;
  const here = encodeURIComponent(file + location.search);
  /* 알림함 종 아이콘 (로그인했거나 관리자 모드일 때) — PC는 위 줄 오른쪽 끝, 휴대폰은 ☰ 왼쪽 */
  const bellBtn = cls => Store.me() ? `<button type="button" class="bell ${cls}" data-action="notif-open" aria-label="알림함" aria-haspopup="dialog" aria-expanded="false"><span class="ms">notifications</span><i class="bell-n" hidden></i></button>` : '';
  function authLinks(mobile) {
    const m = Store.me();
    if (!m) return `<a href="login.html?next=${here}">로그인</a><a href="join.html?next=${here}">회원가입</a>`;
    return `<span class="who"><b>${esc(m.name)}</b>님</span><a href="mypage.html">마이페이지</a><button type="button" data-action="logout">로그아웃</button>` + (Store.isAdmin() ? '<em class="adm">관리자 모드</em>' : '') + (mobile ? '' : bellBtn('bell-d'));
  }
  if (hd) {
    hd.insertAdjacentHTML('beforebegin', `<div class="hd-top"><div class="wrap">${bigTextButton(false)}${authLinks()}</div></div>`);
    const headerBlock = document.createElement('div'); headerBlock.className = 'site-header';
    const topBar = hd.previousElementSibling; topBar.before(headerBlock); headerBlock.append(topBar, hd);
    hd.innerHTML = `<div class="wrap hd-in">
      <a class="logo" href="home.html"><img class="logo-img" src="img/brand/icon-192.png" alt=""><span class="logo-txt">${esc(CHURCH.name)}</span></a>
      <nav class="gnb" id="gnb" aria-label="전체 메뉴"><div class="gnb-access">${bigTextButton(true)}<button type="button" class="gnb-close" aria-label="메뉴 닫기">메뉴 닫기</button>
        <div class="gnb-quick" aria-label="빠른 길"><a href="page.html?s=worship-info">예배 시간</a><a href="${esc(latestBulletinHref())}">이번 주보</a><a href="sermons.html">설교 보기</a><a href="page.html?s=directions">오시는 길</a></div></div>
        <div class="gnb-user">${authLinks(true)}</div><ul>${M.map((g, gi) => `<li class="${gi === curGroup ? 'cur' : ''}"><a href="${esc(g.items[0][1])}" data-nav-group aria-controls="gnb-group-${gi}"${innerWidth <= 1024 ? ' role="button" aria-expanded="false"' : ''}${extLink(g.items[0][1])}>${esc(g.label)}</a>
        <ul class="sub" id="gnb-group-${gi}">${g.items.map(it => `<li><a href="${esc(it[1])}"${extLink(it[1])}${it === curItem ? ' class="on"' : ''}>${esc(it[0])}</a></li>`).join('')}</ul></li>`).join('')}</ul><a class="gnb-map" href="sitemap.html">사이트맵 <span class="ms" aria-hidden="true">chevron_right</span></a></nav>
      <div class="hd-r">${bellBtn('bell-m')}<button type="button" class="burger" id="burger" aria-label="메뉴 열기" aria-expanded="false" aria-controls="gnb"><span class="ms" aria-hidden="true">menu</span></button></div></div>`;
    const sizeHeader = () => document.documentElement.style.setProperty('--header-height', headerBlock.getBoundingClientRect().height + 'px');
    sizeHeader();
    if (window.ResizeObserver) new ResizeObserver(sizeHeader).observe(headerBlock);
    else addEventListener('resize', sizeHeader);
    const b = $('#burger'), g = $('#gnb');
    const closeButton = g.querySelector('.gnb-close');
    const setMenuOpen = (open, restore = true) => {
      g.classList.toggle('open', open); document.body.classList.toggle('lock', open);
      b.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      b.setAttribute('aria-expanded', String(open));
      b.querySelector('.ms').textContent = open ? 'close' : 'menu';
      if (open) closeButton.focus(); else if (restore) b.focus();
    };
    b.addEventListener('click', () => setMenuOpen(!g.classList.contains('open')));
    closeButton.addEventListener('click', () => setMenuOpen(false));
    g.addEventListener('keydown', e => {
      if (innerWidth > 1024 || !g.classList.contains('open')) return;
      if (e.key === 'Escape') { e.preventDefault(); setMenuOpen(false); }
      if (e.key === 'Tab') {
        const links = Array.from(g.querySelectorAll('a,button')).filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
        const first = links[0], last = links[links.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      if (e.key === ' ' && e.target.matches('[data-nav-group]')) { e.preventDefault(); e.target.click(); }
    });
    /* 모바일: 기본 접힘. 글자 확대 후에도 높이가 고정되지 않게 펼친다. */
    g.querySelectorAll(':scope > ul > li > a').forEach(a => a.addEventListener('click', e => {
      if (innerWidth > 1024) return;
      e.preventDefault();
      const li = a.parentElement, sb = li.querySelector('.sub'), open = !li.classList.contains('on');
      li.classList.toggle('on', open); a.setAttribute('aria-expanded', open);
      sb.style.height = open ? 'auto' : '0px';
    }));
    let wasMobile = innerWidth <= 1024;
    addEventListener('resize', () => {
      const mobile = innerWidth <= 1024;
      if (mobile === wasMobile) return;
      const hadFocus = g.contains(document.activeElement);
      setMenuOpen(false, mobile && hadFocus); wasMobile = mobile;
      g.querySelectorAll('[data-nav-group]').forEach(a => {
        a.parentElement.classList.remove('on');
        a.parentElement.querySelector('.sub').style.height = '';
        if (mobile) { a.setAttribute('role', 'button'); a.setAttribute('aria-expanded', 'false'); }
        else { a.removeAttribute('role'); a.removeAttribute('aria-expanded'); }
      });
    });
  }

  /* ---------- 알림함 ---------- */
  function refreshBells() {
    const n = Store.me() ? Store.unreadCount() : 0;
    document.querySelectorAll('.bell').forEach(b => { const i = b.querySelector('.bell-n'); i.hidden = !n; i.textContent = n > 99 ? '99+' : n; b.setAttribute('aria-label', n ? '알림함, 안 읽은 알림 ' + n + '개' : '알림함'); });
  }
  refreshBells();
  addEventListener('storage', refreshBells);
  addEventListener('pdh-notifs', refreshBells);
  Actions['notif-open'] = btn => {
    if (document.querySelector('.np-bg')) return;
    const bg = document.createElement('div'), mobile = matchMedia('(max-width:720px)').matches;
    bg.className = 'np-bg'; bg.innerHTML = '<div class="np" role="dialog" aria-label="알림함"></div>';
    const np = bg.firstChild;
    const draw = () => {
      const L = Store.myNotifs({ unreadOnly: true });
      np.innerHTML = `<div class="np-hd"><b>알림</b>${L.length ? `<span class="np-n">${L.length}</span>` : ''}<button type="button" class="np-all" data-np="all"${L.length ? '' : ' disabled'}>모두 읽음</button><button type="button" class="np-x" data-np="close" aria-label="닫기"><span class="ms">close</span></button></div>
        ${L.length ? `<ul class="np-list">${L.map(n => `<li><a class="np-it" href="${esc(n.link || '#')}" data-np-id="${n.id}"><span class="np-t"><b>${esc(n.text)}</b><em title="${UI.abs(n.at)}">${UI.rel(n.at)}</em></span></a></li>`).join('')}</ul>`
          : '<p class="np-none">새 알림이 없습니다</p>'}
        <a class="np-more" href="mypage.html#settings/notif">지난 알림 보기</a>`;
    };
    const close = () => { document.removeEventListener('keydown', key, true); removeEventListener('resize', close); bg.remove(); btn.setAttribute('aria-expanded', 'false'); refreshBells(); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    bg.addEventListener('click', e => {
      if (e.target === bg) return close();
      const a = e.target.closest('[data-np]');
      if (a) { if (a.dataset.np === 'close') close(); else if (a.dataset.np === 'all') { Store.readAllNotifs(); draw(); refreshBells(); toast('모두 읽음으로 바꿨습니다. 지난 알림은 마이페이지에서 볼 수 있어요.', 'info'); } return; }
      const it = e.target.closest('[data-np-id]'); if (it) { Store.readNotif(it.dataset.npId); if (!it.getAttribute('href') || it.getAttribute('href') === '#') { e.preventDefault(); draw(); refreshBells(); } }
    });
    draw(); document.body.append(bg); btn.setAttribute('aria-expanded', 'true'); document.addEventListener('keydown', key, true);
    if (mobile) { bg.classList.add('mob'); requestAnimationFrame(() => bg.classList.add('open')); }
    else { const r = btn.getBoundingClientRect(), w = np.offsetWidth; np.style.top = r.bottom + 8 + 'px'; np.style.left = Math.min(Math.max(8, r.right - w), innerWidth - w - 8) + 'px'; addEventListener('resize', close); }
  };

  /* ---------- 푸터 ---------- */
  const legalPages = [['개인정보 처리방침', 'privacy.html'], ['이용약관', 'terms.html'], ['사이트맵', 'sitemap.html']];   // v9: 사이트맵
  const legalPage = legalPages.find(it => it[1] === file);
  const ft = $('#ft');
  /* v11: 푸터에서 예배 시간 줄을 뺐다. 교회 이름·주소·전화·팩스는 관리자가 고친 값이 CHURCH 에 반영되어 있다 */
  if (ft) ft.innerHTML = `<div class="wrap ft-in">
      <div class="ft-logo">${esc(CHURCH.name)}</div>
      <div class="ft-info"><p>${esc(CHURCH.address)}</p><p>${CHURCH.phone ? `<span>전화 ${churchTel() ? `<a href="tel:${churchTel()}">${esc(CHURCH.phone)}</a>` : esc(CHURCH.phone)}</span>` : ''}${CHURCH.fax ? `<span>팩스 ${esc(CHURCH.fax)}</span>` : ''}</p></div>
      <div class="ft-visit"><p class="lb">방문자</p><p>오늘 <b>${CHURCH.visitorToday}</b><i></i>전체 <b>${CHURCH.visitorTotal}</b></p></div>
    </div><div class="wrap ft-copy"><nav class="ft-legal" aria-label="이용 안내">${legalPages.map(([label, url]) => `<a href="${url}">${label}</a>`).join('')}</nav>Copyright © ${CHURCH.name}. All Rights Reserved. <small>v${APP_VERSION}</small></div>`;

  /* ---------- 홈: 공지사항은 저장된 글까지 포함해서 보여줌 ---------- */
  const hn = $('[data-slot="home-notice"]');
  if (hn) hn.innerHTML = Store.allPosts('notice').slice(0, 6).map(p => `<li><a href="board-view.html?b=notice&id=${p.id}"><span class="t">${esc(p.title)}</span>${UI.hiddenBadge(p)}<span class="d">${p.date.slice(5)}</span></a></li>`).join('');

  function drawHome() {
    const contact = $('[data-slot="home-contact"]');
    if (contact) contact.innerHTML = renderChurchContact(true);
    const events = $('[data-slot="home-events"]');
    if (events) {
      const list = homeUpcomingEvents();
      events.innerHTML = list.length ? list.map(e => {
        const d = new Date(e.date + 'T00:00:00');
        return `<li><a href="schedule.html?ev=${encodeURIComponent(e.id)}"><span class="ev-d"><b>${e.date.slice(5).replace('-', '.')}</b>${['주일', '월', '화', '수', '목', '금', '토'][d.getDay()]}</span><span class="ev-t"><b>${esc(e.title)}</b>${e.dept ? esc(Store.eventDeptName(e.dept)) + ' · ' : ''}${esc(e.place || '장소 미정')}</span></a></li>`;
      }).join('') : '<li class="unavailable-note">다가오는 일정이 없습니다</li>';
    }
    const bulletin = $('[data-slot="home-bulletin"]'), quick = $('[data-slot="home-quick-bulletin"]');
    if (!bulletin && !quick) return;
    const posts = Store.allPosts('bulletin').filter(p => !p.locked && !p.hidden).slice().sort((a, b) => b.date.localeCompare(a.date));
    const latest = posts[0], href = p => 'board-view.html?b=bulletin&id=' + encodeURIComponent(p.id);
    const dateLabel = p => { const parts = p.date.split(/[.-]/); return Number(parts[1]) + '월 ' + Number(parts[2]) + '일 주보'; };
    if (quick) quick.innerHTML = `<a href="${latest ? href(latest) : 'board.html?b=bulletin'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/></svg><span><b>이번 주보</b><small>${latest ? dateLabel(latest) : '주보 목록 보기'}</small></span></a>`;
    if (bulletin) bulletin.innerHTML = latest ? `<a class="bulletin" href="${href(latest)}"><strong class="b-current">이번 주보</strong><span class="b-cover"><span class="b-church">${esc(CHURCH.name)}</span><span class="b-title">주 보</span><span class="b-no">${esc(latest.date)}</span><img src="img/album-5.jpg" alt=""></span><span class="b-info"><strong>${dateLabel(latest)}</strong></span></a><h3 class="b-past">지난 주보</h3><ul class="list">${posts.slice(1, 3).map(p => `<li><a href="${href(p)}"><span class="t">${dateLabel(p)}</span></a></li>`).join('')}</ul>` : '<p class="unavailable-note">등록된 주보가 없습니다</p>';
  }
  if (file === 'home.html') {
    drawHome();
    addEventListener('storage', drawHome);
    addEventListener('pageshow', drawHome);
  }

  /* ---------- 하위 페이지 공통 틀 ---------- */
  const sub = $('#sub');
  if (!sub) return;

  /* 로그인·가입·마이페이지 (왼쪽 메뉴 없는 틀) */
  if (MEMBER_PAGES[file]) {
    const [ttl, fn] = MEMBER_PAGES[file];
    document.title = ttl + ' | ' + CHURCH.name;
    sub.insertAdjacentHTML('beforebegin', `<section class="sv" style="background-image:url(img/hero-interior.jpg)"><div class="wrap sv-in"><p class="sv-group">회원</p><h1 class="sv-title">${ttl}</h1></div></section>`);
    sub.innerHTML = `<div class="wrap mb-wrap${fn === 'mypage' ? ' wide' : ''}"><div id="content"></div></div>`;
    Member[fn]($('#content'));
    return;
  }

  if (legalPage) curItem = legalPage;
  const legalArticle = legalPage && sub.querySelector('.legal-doc');
  const legalTitle = legalArticle?.querySelector('h1').textContent;
  /* v9: 메뉴에 없는 페이지는 그 페이지 하나만 있는 '안내' 묶음, 없는 페이지는 '이용 안내'(사이트맵 포함) 묶음 */
  if (file === 'page.html' && PG && curGroup < 0) curItem = [PG.title, PG.href];
  const LEGAL = { label: '이용 안내', items: legalPages };
  const group = legalPage || (file === 'page.html' && !PG) ? LEGAL : M[curGroup] || (file === 'page.html' ? { label: '안내', items: [curItem] } : M[0]);
  const title = file === 'page.html' ? (PG ? PG.title : '없는 페이지') : curItem ? curItem[0] : '';
  const heading = file === 'write.html' ? (Q.get('edit') ? '글 수정' : '글쓰기') : title;
  const titleTag = ['dept.html', 'board-view.html', 'sermon-view.html', 'album-view.html'].includes(file) ? 'p' : 'h1';
  document.title = heading + ' | ' + CHURCH.name;
  sub.insertAdjacentHTML('beforebegin', `<section class="sv" style="background-image:url(${GROUP_IMG[curGroup] || GROUP_IMG[0]})">
      <div class="wrap sv-in"><p class="sv-group">${esc(group.label)}</p><${titleTag} class="sv-title">${legalTitle || esc(title)}</${titleTag}></div></section>
    <nav class="snb-m" aria-label="${esc(group.label)} 하위 메뉴"><div class="wrap"><ul>${group.items.map(it => `<li><a href="${esc(it[1])}"${extLink(it[1])}${it === curItem ? ' class="on"' : ''}>${esc(it[0])}</a></li>`).join('')}</ul></div></nav>`);
  sub.innerHTML = `<div class="wrap sub-wrap">
      <aside class="snb"><h2>${esc(group.label)}</h2><ul>${group.items.map(it => `<li><a href="${esc(it[1])}"${extLink(it[1])}${it === curItem ? ' class="on"' : ''}>${esc(it[0])}<span class="ms">chevron_right</span></a></li>`).join('')}</ul></aside>
      <main class="sub-main"><div class="sub-hd"><h2>${esc(heading)}</h2><p class="crumb">홈<span class="ms">chevron_right</span>${esc(group.label)}<span class="ms">chevron_right</span>${file === 'write.html' ? esc(title) + '<span class="ms">chevron_right</span>' : ''}<b>${esc(heading)}</b></p></div>
      <div id="content"></div></main></div>`;
  const C = $('#content');
  const mobileSubnav = $('.snb-m');
  const sizeSubnav = () => document.documentElement.style.setProperty('--subnav-height', (mobileSubnav ? mobileSubnav.getBoundingClientRect().height : 0) + 'px');
  sizeSubnav();
  if (mobileSubnav && window.ResizeObserver) new ResizeObserver(sizeSubnav).observe(mobileSubnav);
  else addEventListener('resize', sizeSubnav);
  const onChip = $('.snb-m a.on'); if (onChip) { const ul = onChip.closest('ul'); ul.scrollLeft = onChip.offsetLeft - (ul.clientWidth - onChip.offsetWidth) / 2; }

  /* 페이지 넘김 (실제 개수만큼) */
  const pageUrl = p => { const u = new URLSearchParams(location.search); if (p > 1) u.set('p', p); else u.delete('p'); const s = u.toString(); return file + (s ? '?' + s : ''); };
  const pager = (total, size, cur) => {
    const n = Math.ceil(total / size); if (n <= 1) return '';
    const from = Math.max(1, Math.min(cur - 2, n - 4)), to = Math.min(n, from + 4);
    let h = `<a class="pg prev" href="${pageUrl(Math.max(1, cur - 1))}" aria-label="이전 쪽"${cur === 1 ? ' aria-disabled="true"' : ''}><span class="ms">chevron_left</span></a>`;
    for (let i = from; i <= to; i++) h += `<a class="pg${i === cur ? ' on' : ''}" href="${pageUrl(i)}"${i === cur ? ' aria-current="page"' : ''}>${i}</a>`;
    return `<nav class="pager" aria-label="쪽 이동">${h}<a class="pg next" href="${pageUrl(Math.min(n, cur + 1))}" aria-label="다음 쪽"${cur === n ? ' aria-disabled="true"' : ''}><span class="ms">chevron_right</span></a></nav>`;
  };
  const curPage = total => Math.min(Math.max(1, +Q.get('p') || 1), Math.max(1, Math.ceil(total / 1)));
  const canWrite = b => { const r = WRITE_RULE[b]; return r === 'all' || (r === 'admin' && Store.isAdmin()); };

  /* ---------- 글 페이지 ---------- */
  if (legalArticle) {
    legalArticle.querySelector('h1').remove();
    C.append(legalArticle);
  }
  /* v9 사이트맵 (그리는 것은 siteedit.js) */
  if (file === 'sitemap.html') { if (window.SiteEdit) SiteEdit.sitemap(C); else C.innerHTML = ''; }
  /* v9: 일반 페이지 = Store.pageOf(slug). 관리자·페이지 담당자에게 '이 페이지 편집', ?edit=1 이면 편집 화면 */
  if (file === 'page.html') {
    const canEdit = !!PG && Store.canEditPage(pageSlug) && !!window.SiteEdit;
    if (canEdit && Q.get('edit') === '1') SiteEdit.pageEditor(C, pageSlug);
    else C.innerHTML = PG ? (canEdit ? SiteEdit.editBar(pageSlug) : '') + `<div class="page-body">${PG.body}</div>`
      : `<div class="empty-page"><p class="empty">찾으시는 페이지가 없습니다.<br>주소가 바뀌었거나 지워진 페이지일 수 있습니다.</p>${Store.isAdmin() ? '<p class="fld-h" style="text-align:center">관리자: 지운 페이지는 마이페이지 &gt; 관리 &gt; 사이트 편집 &gt; 페이지에서 되살릴 수 있습니다.</p>' : ''}<div class="btn-row center"><a class="btn" href="home.html">홈으로</a><a class="btn line" href="sitemap.html">사이트맵 보기</a></div></div>`;
    /* 편집본에는 저장 당시의 연락처가 들어 있다. 교통·주차 등 편집 내용은 두고 기본 정보만 갱신한다. */
    if (PG && pageSlug === 'directions' && Q.get('edit') !== '1') {
      const body = C.querySelector('.page-body');
      if (body) {
        let contact = body.querySelector('.church-contact');
        if (!contact) {
          // v15까지 저장된 본문에는 연락처 영역 표시가 없으므로 알려진 연락처 줄·지도 링크만 교체한다.
          body.querySelectorAll('.info > div').forEach(row => {
            const label = row.querySelector('dt');
            if (label && ['주소', '전화', '팩스'].includes(label.textContent.trim())) row.remove();
          });
          body.querySelectorAll('a,button').forEach(link => {
            if (/^(?:카카오맵(?:으로 보기)?|네이버(?: 지도로 보기| 지도)?|티맵(?:으로 보기)?|지도 열기|전화하기|주소 복사)$/.test(link.textContent.trim()) || /^https:\/\/map\.(?:kakao|naver)\.com\//.test(link.getAttribute('href') || '')) link.remove();
          });
          contact = document.createElement('div'); contact.className = 'church-contact';
          const map = body.querySelector('.map-big');
          if (map) map.after(contact); else body.prepend(contact);
        }
        contact.innerHTML = renderChurchContact();
      }
    }
    const table = PG && !PG.edited && ['praise1', 'praise2'].includes(pageSlug) && Q.get('edit') !== '1' ? C.querySelector('.tbl-wrap') : null;   // 고친 페이지엔 찬양 검색 없음
    if (table) {
      table.insertAdjacentHTML('beforebegin', '<label class="archive-search">지난 찬양 검색<input type="search" data-oninput="praise-search" placeholder="날짜 또는 곡 이름 (예: 11월, 11.08)"></label><p class="empty" data-praise-empty hidden role="status">검색 결과가 없습니다.</p>');
      Actions['praise-search'] = input => {
        let count = 0;
        table.querySelectorAll('tbody tr').forEach(row => {
          const cells = row.querySelectorAll('td');
          row.hidden = !Store.matchesSearch(cells[0].textContent, cells[1].textContent, input.value);
          if (!row.hidden) count++;
        });
        table.hidden = !count; C.querySelector('[data-praise-empty]').hidden = !!count;
      };
    }
  }

  /* ---------- 글쓰기 ---------- */
  if (file === 'write.html') Member.write(C, Q.get('b'), Q.get('edit'));

  /* ---------- 게시판 목록 ---------- */
  if (file === 'board.html') {
    const b = Q.get('b'), B = BOARDS[b];
    if (!B) { C.innerHTML = '<p class="empty">없는 게시판입니다.</p>'; return; }
    const q = (Q.get('q') || '').trim(), size = B.bulletin ? 8 : 10;
    const now = Date.now(), before = Store.visitBoard(b, now);
    const newBadge = p => !p.locked && Store.isNewPost(p, before, now) ? '<em class="new-badge" aria-label="새 글">N</em>' : '';
    let posts = Store.allPosts(b);
    if (q) posts = posts.filter(p => !p.locked && Store.matchesSearch(p.date, p.title + ' ' + p.author, q));
    const total = posts.length, page = Math.min(Math.max(1, +Q.get('p') || 1), Math.max(1, Math.ceil(total / size)));
    const view = posts.slice((page - 1) * size, page * size);
    const tools = `<div class="bd-tools"><p class="bd-count">${q ? `“${esc(q)}” 검색 결과 ` : '전체 '}<b>${total}</b>건${q ? ` · <a class="bd-all" href="board.html?b=${b}">${esc(B.title)} 전체 보기</a>` : ''}</p>
      <form class="bd-search" action="board.html" method="get" role="search"><input type="hidden" name="b" value="${b}"><input type="search" name="q" value="${esc(q)}" placeholder="검색어를 입력하세요" aria-label="검색어"><button type="submit" aria-label="검색"><span class="ms">search</span></button></form></div>`;
    const foot = pg => `<div class="bd-foot"><span></span>${pg || '<span></span>'}${canWrite(b) ? `<a class="btn" href="write.html?b=${b}">글쓰기</a>` : '<span></span>'}</div>`;
    if (!total) { C.innerHTML = tools + `<p class="empty">${q ? '검색 결과가 없습니다.' : '등록된 글이 없습니다.'}</p>` + foot(''); }
    else if (B.bulletin) {
      C.innerHTML = tools + `<ul class="bul-grid">${view.map(p => `<li><a href="board-view.html?b=${b}&id=${p.id}">
        <span class="b-cover"><span class="b-church">${CHURCH.name}</span><span class="b-title">주 보</span><span class="b-no">${esc(p.title.replace(' 주보', ''))}</span><img src="${PHOTOS[(+p.id + 3) % 5]}" alt=""></span>
        <span class="bul-t">${p.pinned ? '<em class="pin-badge">공지</em>' : ''}${esc(p.title)}${newBadge(p)}${UI.hiddenBadge(p)}</span></a></li>`).join('')}</ul>` + foot(pager(total, size, page));
    } else {
      C.innerHTML = tools + `<ul class="bd-list"><li class="bd-head"><span class="no">번호</span><span class="t">제목</span><span class="w">글쓴이</span><span class="d">날짜</span><span class="v">조회</span></li>
        ${view.map((p, i) => `<li${p.pinned ? ' class="pin"' : ''}><span class="no">${p.pinned ? '<em>공지</em>' : total - ((page - 1) * size + i)}</span>
        ${p.locked ? `<span class="t prayer-locked"><span class="t-txt">${Store.prayerMessage(p)}</span></span>` : `<a class="t" href="board-view.html?b=${b}&id=${p.id}"><span class="t-txt">${esc(p.title)}</span>${newBadge(p)}${UI.audienceBadge(p)}${UI.hiddenBadge(p)}${p.comments ? `<span class="cmt-n" aria-label="댓글 ${p.comments}개">[${p.comments}]</span>` : ''}${p.hasFile ? '<span class="ms att" title="첨부파일">attach_file</span>' : ''}${p.hasPhoto ? '<span class="ms att" title="사진">image</span>' : ''}${p.user && Store.isMine(p.owner) ? '<em class="me">내 글</em>' : ''}</a>`}
        <span class="w">${esc(p.author)}</span><span class="d">${p.date}</span><span class="v">${p.views}</span></li>`).join('')}</ul>` + foot(pager(total, size, page));
    }
  }

  /* ---------- 게시판 상세 ---------- */
  if (file === 'board-view.html') {
    const b = Q.get('b'), B = BOARDS[b], posts = B ? Store.allPosts(b) : [];
    const id = String(Q.get('id') || '1'), i = posts.findIndex(p => p.id === id), p = posts[i];
    if (!p) {
      const stored = B && Store.getPost(id);
      const hidden = stored && stored.board === b && !Store.canSeePost(stored);
      C.innerHTML = `<p class="empty">${hidden ? '숨겨진 글입니다.' : '글을 찾을 수 없습니다. 삭제되었을 수 있습니다.'}</p><div class="btn-row center"><a class="btn line" href="board.html?b=${encodeURIComponent(b)}">목록으로</a></div>`;
      return;
    }
    if (p.locked || !Store.canReadPost(p)) {
      C.innerHTML = `<p class="empty"> ${Store.prayerMessage(p)}</p><div class="btn-row center"><a class="btn line" href="board.html?b=${b}">목록으로</a></div>`;
      return;
    }
    const U = p.user ? Store.getPost(id) : null;
    if (U) { Store.addView(id); p.views = (U.views || 0) + 1; }
    const mine = !!U && Store.isMine(U.owner), canDel = mine || (!!U && Store.isAdmin());
    let body = '';
    if (B.bulletin) {
      const heads = ['예배 순서', '교회 소식', '이번 주 말씀', '섬기는 분들'];
      body = `<p class="unavailable-note">이 주보는 이 화면에서 바로 읽을 수 있습니다</p><div class="bul-pages">${heads.map((h, n) => `<figure class="bul-page"><div class="paper"><p class="pp-hd">${CHURCH.name} 주보 · ${p.date}</p><p class="pp-t">${h}</p>${'<i></i>'.repeat(9)}</div><figcaption>${n + 1}면</figcaption></figure>`).join('')}</div>
        <p class="unavailable-note">PDF 저장은 정식 사이트에서 제공됩니다</p>`;
    } else if (U) {
      body = `<div class="rt" data-gallery>${Store.sanitize(U.html).replace(/<img /g, '<img data-view loading="lazy" ')}</div>`;
    } else if (b === 'prayer') {
      body = `<div class="prose"><p>${esc(p.title)} 기도 부탁드립니다.</p><p>이 시간을 잘 지나갈 수 있도록 함께 기도해 주세요. 주님의 평안과 지혜를 구합니다.</p></div>`;
    } else {
      const pb = POST_BODY[b];
      body = `<div class="prose">${pb ? pb.map(t => `<p>${t}</p>`).join('') : `<p>${esc(p.title)} 내용을 알려 드립니다.</p>
        <p>성도 여러분의 많은 관심과 기도 부탁드립니다.</p>
        <p>· 일시: 2026년 11월 22일(주일) 오후 3:30<br>· 장소: 본당<br>· 문의: 교회 사무실 ${CHURCH.phone}</p>`}</div>
        ${B.photo ? `<div class="post-photos" data-gallery>${PHOTOS.slice(1, 4).map(s => `<img src="${s}" alt="" data-view>`).join('')}</div>` : ''}
        ${B.file || p.hasFile ? '<div class="attach"><a href="#" data-action="soon">안내문.pdf</a><span class="size">(320KB)</span><button type="button" class="btn sm line" data-action="soon">내려받기</button></div>' : ''}`;
    }
    /* 같은 게시판의 다른 글 (현재 글과 가까운 5개) */
    const others = posts.map((x, k) => ({ x, k })).filter(o => o.x.id !== id && !o.x.locked).sort((a, c) => Math.abs(a.k - i) - Math.abs(c.k - i)).slice(0, 5).sort((a, c) => a.k - c.k).map(o => o.x);
    /* 작성자 줄 (네이버 블로그처럼): 둥근 사진 + 이름 + 날짜·조회. 회원이면 프로필로 이동, 익명·게스트는 링크 없음 */
    const who = UI.who(p.authorId), nm = esc(p.author);
    const byAv = who.href ? `<a class="by-av" href="${who.href}" aria-label="${nm} 프로필 보기">${UI.avatar(who.card, p.author)}</a>` : `<span class="by-av">${UI.avatar(null, p.author)}</span>`;
    const byNm = who.href ? `<a class="by-name" href="${who.href}">${nm}</a>` : `<span class="by-name">${nm}</span>`;
    const au = U && Store.isAdmin() ? Store.sanctionTarget('post', b, id) : null;   // 관리자에게만: 글쓴이 이용 제재 (게스트·샘플 글·본인 글은 없음)
    Actions['post-more'] = btn => UI.menu(btn, [
      Store.isAdmin() && { label: p.pinned ? '고정 해제' : '상단 고정', icon: 'push_pin', onClick: () => {
        const result = Store.setPostPinned(b, id, !p.pinned);
        if (!result.ok) return toast(result.error, 'info');
        toastLater(p.pinned ? '고정을 해제했습니다' : '상단에 고정했습니다'); location.reload();
      } },
      mine && { label: '수정', icon: 'edit', onClick: () => { location.href = `write.html?b=${b}&edit=${id}`; } },
      canDel && { label: U.hidden ? '숨김 해제' : '숨기기', icon: U.hidden ? 'visibility' : 'visibility_off', onClick: () => {
        if (U.hidden && U.hiddenBy === 'admin' && !Store.isAdmin()) return UI.appeal(id);
        if (!Store.setPostHidden(id, !U.hidden)) return toast('숨김 상태를 변경하지 못했습니다', 'error');
        toastLater(U.hidden ? '숨김을 해제했습니다' : '글을 숨겼습니다'); location.reload();
      } },
      canDel && { label: '삭제', icon: 'delete', danger: true, onClick: () => Actions['post-del']({ dataset: { id, board: b } }) },
      canDel && { sep: true },
      au && au.kind === 'member' && { label: au.banned ? '작성자 제재 해제' : '작성자 이용 제재', icon: 'gavel', danger: true, onClick: () => Actions[au.banned ? 'sanction-lift' : 'sanction-open']({ dataset: { id: au.id } }) },
      { label: '신고하기', icon: 'flag', danger: true, onClick: () => UI.report({ kind: 'post', id: b + ':' + id, label: p.title }) }
    ]);
    C.innerHTML = `<article class="post" data-img-ctx="post:${b}:${id}" data-img-label="${esc(p.title)}"><header class="post-hd"><p class="detail-kind">${esc(B.title)}</p><h1>${esc(p.title)}${UI.audienceBadge(p)}${UI.hiddenBadge(p)}</h1>
        <div class="post-tools"><button type="button" class="share-btn" data-action="share" data-title="${esc(p.title)}" aria-label="공유"><span class="ms">share</span></button>
        <button type="button" class="more-btn" data-action="post-more" aria-label="글 메뉴" aria-haspopup="menu" aria-expanded="false"><span class="ms">more_vert</span></button></div>
        <div class="post-by">${byAv}<div class="by-tx">${byNm}<p class="post-meta"><span>${p.date}</span><span>조회 ${p.views}</span>${B.bulletin ? '' : `<span>댓글 <b data-cmt-count>${p.comments}</b></span>`}${U && U.edited ? '<span>수정됨</span>' : ''}</p></div></div></header>
        <div class="post-body">${body}</div></article>
      <div class="post-actions"><span class="pa-l">
        ${mine ? `<a class="btn line" href="write.html?b=${b}&edit=${id}">수정</a>` : ''}${canDel ? `<button type="button" class="btn line danger-t" data-action="post-del" data-id="${id}" data-board="${b}">삭제</button>` : ''}</span>
        <a class="btn" href="board.html?b=${b}">목록</a></div>
      ${B.bulletin ? '' : '<div id="cmt"></div>'}
      ${others.length ? `<section class="related" aria-label="같은 게시판의 다른 글"><h3 class="rel-h">${B.title}의 다른 글</h3><ul class="rel-list">${others.map(x => `<li><a href="board-view.html?b=${b}&id=${x.id}"><span class="rel-t">${esc(x.title)}${UI.hiddenBadge(x)}${x.comments ? `<span class="cmt-n">(${x.comments})</span>` : ''}</span><span class="rel-m">${esc(x.author)}<i></i>${x.date}</span></a></li>`).join('')}</ul></section>` : ''}`;
    if (!B.bulletin) Member.comments($('#cmt'), b, id);
  }

  /* ---------- 설교 목록 ---------- */
  const sermonCard = s => `<li><a href="sermon-view.html?id=${s.id}"><span class="thumb"><img src="${s.thumb}" alt=""><span class="play"><span class="ms">play_arrow</span></span><span class="dur">${s.dur}</span></span>
      <span class="sc-cat">${s.cat}</span><span class="sc-t">${s.title}</span><span class="sc-m">${s.passage}</span><span class="sc-m">${s.preacher} · ${s.date}</span></a></li>`;
  if (file === 'sermons.html') {
    const c = SERMON_CATS.includes(Q.get('c')) ? Q.get('c') : SERMON_CATS[0], size = 6;
    const q = (Q.get('q') || '').trim();
    const list = SERMONS.filter(s => s.cat === c && Store.matchesSearch(s.date, s.title + ' ' + s.passage + ' ' + s.preacher, q)), page = Math.min(Math.max(1, +Q.get('p') || 1), Math.max(1, Math.ceil(list.length / size)));
    C.innerHTML = `<div class="tabs">${SERMON_CATS.map(k => `<a href="sermons.html?c=${encodeURIComponent(k)}"${k === c ? ' class="on"' : ''}>${k}</a>`).join('')}</div>
      <div class="bd-tools"><p class="bd-count">검색 결과 <b>${list.length}</b>건</p><form class="bd-search" action="sermons.html" method="get" role="search"><input type="hidden" name="c" value="${esc(c)}"><input type="search" name="q" value="${esc(q)}" placeholder="날짜·제목·본문 검색" aria-label="설교 검색"><button type="submit" aria-label="검색"><span class="ms">search</span></button></form></div>
      ${list.length ? `<ul class="sermon-grid">${list.slice((page - 1) * size, page * size).map(sermonCard).join('')}</ul>` : '<p class="empty">검색 결과가 없습니다.</p>'}` + pager(list.length, size, page);
  }

  /* ---------- 설교 상세 ---------- */
  if (file === 'sermon-view.html') {
    const s = SERMONS.find(x => x.id === +Q.get('id')) || SERMONS[0];
    const more = SERMONS.filter(x => x.cat === s.cat && x.id !== s.id).slice(0, 3);
    C.innerHTML = `<figure class="sv-player unavailable-video"><img src="${s.thumb}" alt="예배당"><figcaption class="yt-note">영상은 정식 사이트에서 볼 수 있습니다</figcaption></figure>
      <div class="sv-info"><span class="sc-cat">${s.cat}</span><h1>${s.title}</h1>
        <button type="button" class="share-btn" data-action="share" data-title="${esc(s.title)}" aria-label="공유"><span class="ms">share</span></button>
        <p class="sv-meta"><span>${s.passage}</span><span>${s.preacher}</span><span>${s.date}</span></p>
        <p class="unavailable-note">${s.hasQuestion ? '질문지는 정식 사이트에서 받을 수 있습니다' : '이 설교는 질문지가 없습니다'}</p>
        <p class="unavailable-note">설교 본문은 정식 사이트에서 읽을 수 있습니다</p></div>
      <h3 class="h3">${s.cat} 다른 설교</h3><ul class="sermon-grid three">${more.map(sermonCard).join('')}</ul>
      <div class="btn-row center"><a class="btn line" href="sermons.html?c=${encodeURIComponent(s.cat)}">목록으로</a></div>`;
  }

  /* ---------- 포토앨범 ---------- */
  if (file === 'album.html') {
    /* v8: 교회 앨범 + 부서 앨범(부서 게시판의 사진 글)을 날짜순으로. 위 칩으로 고르기(?f=) */
    const F = [['all', '전체'], ['church', '교회']].concat(DEPTS.map(d => [d.id, d.name]));
    const f = F.some(x => x[0] === Q.get('f')) ? Q.get('f') : 'all';
    const list = Store.allAlbums(f), size = 9, page = Math.min(Math.max(1, +Q.get('p') || 1), Math.max(1, Math.ceil(list.length / size)));
    const href = a => a.dept ? 'album-view.html?a=' + encodeURIComponent(a.key) : 'album-view.html?a=' + a.id;
    const cmts = a => a.dept ? Store.commentCount(a.board, a.postId) : Store.commentCount('album', a.id);
    C.innerHTML = `<nav class="tabs al-filter" aria-label="앨범 고르기">${F.map(([k, label]) => `<a href="album.html${k === 'all' ? '' : '?f=' + k}"${k === f ? ' class="on" aria-current="true"' : ''}>${label}</a>`).join('')}</nav>
      ${list.length ? `<ul class="album-grid">${list.slice((page - 1) * size, page * size).map(a => `<li><a href="${href(a)}"><span class="cover ph"><img class="ph-bg" src="${a.cover}" alt="" aria-hidden="true" loading="lazy"><img class="ph-fg" src="${a.cover}" alt="" loading="lazy"><span class="cnt">${a.photos.length}장</span></span>
      <span class="al-t">${a.dept ? `<em class="chip" style="margin-right:8px;vertical-align:2px;font-size:14px;padding:3px 10px">${esc(a.deptName)}</em>` : ''}${esc(a.title)}</span><span class="al-d">${a.date} · 댓글 ${cmts(a)}개</span></a></li>`).join('')}</ul>` : '<p class="empty">아직 올라온 앨범이 없습니다.</p>'}` + pager(list.length, size, page);
  }
  if (file === 'album-view.html' && /^p:/.test(Q.get('a') || '')) {
    /* v8 부서 앨범: 사진 크게 + 원글 보기(댓글은 원글에서) */
    const a = Store.deptAlbum(Q.get('a'));
    if (!a) { C.innerHTML = '<p class="empty">앨범을 찾을 수 없습니다. 원글이 지워졌거나 숨겨졌을 수 있습니다.</p><div class="btn-row center"><a class="btn line" href="album.html">앨범 목록</a></div>'; return; }
    const post = `board-view.html?b=${a.board}&id=${encodeURIComponent(a.postId)}`;
    C.innerHTML = `<div class="al-hd"><h1><em class="chip" style="margin-right:10px;vertical-align:4px">${esc(a.deptName)}</em>${esc(a.title)}</h1><p>${a.date} · 사진 ${a.photos.length}장 · 댓글 ${Store.commentCount(a.board, a.postId)}개</p></div>
      <ul class="photo-list" data-gallery data-img-ctx="album:${esc(a.key)}" data-img-label="${esc(a.title)}">${a.photos.map((p, i) => `<li><figure><button type="button" data-view data-src="${esc(p)}" aria-label="사진 ${i + 1} 크게 보기"><img src="${esc(p)}" alt="${esc(a.title)} 사진 ${i + 1}" loading="lazy"></button><figcaption>${i + 1} / ${a.photos.length}</figcaption></figure></li>`).join('')}</ul>
      <div class="btn-row center"><a class="btn" href="${post}">원글 보기 · 댓글</a><a class="btn line" href="dept.html?d=${a.dept}#photos">${esc(a.deptName)} 사진</a><a class="btn line" href="album.html?f=${a.dept}">앨범 목록</a></div>`;
  }
  else if (file === 'album-view.html') {
    const k = Math.max(0, ALBUMS.findIndex(x => x.id === +Q.get('a'))), a = ALBUMS[k], prev = ALBUMS[k + 1], next = ALBUMS[k - 1];
    C.innerHTML = `<div class="al-hd"><h1>${a.title}</h1><p>${a.date} · 사진 ${a.photos.length}장 · 댓글 <b data-cmt-count>${Store.commentCount('album', a.id)}</b></p></div>
      <ul class="photo-list" data-gallery data-img-ctx="album:${a.id}" data-img-label="${esc(a.title)}">${a.photos.map((p, i) => `<li><figure><button type="button" data-view data-src="${p}" aria-label="사진 ${i + 1} 크게 보기"><img src="${p}" alt="${esc(a.title)} 사진 ${i + 1}" loading="lazy"></button><figcaption>${i + 1} / ${a.photos.length}</figcaption></figure></li>`).join('')}</ul>
      <div id="cmt"></div>
      <div class="btn-row center">${next ? `<a class="btn line" href="album-view.html?a=${next.id}"><span class="ms">chevron_left</span>이전 앨범</a>` : ''}<a class="btn line" href="album.html">앨범 목록</a>${prev ? `<a class="btn line" href="album-view.html?a=${prev.id}">다음 앨범<span class="ms">chevron_right</span></a>` : ''}</div>`;
    Member.comments($('#cmt'), 'album', String(a.id));
  }

  /* ---------- 교회 일정 ---------- */
  if (file === 'schedule.html') {
    const pad = n => String(n).padStart(2, '0'), WD = ['일', '월', '화', '수', '목', '금', '토'];
    const now = new Date(), todayS = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    const member = Store.me(), viewKey = (member ? member.id : 'guest') + ':layout';
    const savedViews = () => { try { const value = JSON.parse(localStorage.getItem('pdh_schedview') || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch (e) { return {}; } };
    const savedView = savedViews()[viewKey];
    let y = now.getFullYear(), m = now.getMonth(), view = ['cal', 'list'].includes(savedView) ? savedView : (typeof matchMedia === 'function' && matchMedia('(max-width:599px)').matches ? 'list' : 'cal'), sel = Store.eventView();
    const mine = member ? DEPTS.filter(d => (member.groups || []).some(g => g.id === d.id && g.status === 'approved') || Store.leaderOf(member.id).groups.includes(d.id)).map(d => d.id) : [];
    const defaults = Store.eventViewDefault();
    let detailsOpen = sel.some(Boolean) && (sel.length !== defaults.length || sel.some(id => !defaults.includes(id)));
    if (!Store.events().some(e => e.date.startsWith(y + '-' + pad(m + 1)))) { y = 2026; m = 10; }   // 시안 자료가 있는 달로
    const linked = Q.get('ev') && Store.events().find(e => e.id === Q.get('ev'));
    if (linked) { const d = new Date(linked.date + 'T00:00:00'); y = d.getFullYear(); m = d.getMonth(); if (!sel.includes(linked.dept)) sel = sel.concat(linked.dept); }
    const inDay = (e, ds) => e.end ? (ds >= e.date && ds <= e.end) : e.date === ds;
    const deptChoices = () => [{ id: '', name: '교회 전체' }].concat(DEPTS.map(d => ({ id: d.id, name: d.name })));
    const badge = e => e.dept ? `<em class="ev-badge dept-${esc(e.dept)}">${esc(Store.eventDeptName(e.dept))}</em>` : '';
    const refocus = q => { try { const b = C.querySelector(q); if (b && b.focus) b.focus(); } catch (err) {} };
    function filterBar() {
      const opts = deptChoices();
      const churchOnly = sel.length === 1 && sel[0] === '', mySelection = mine.length && sel.length === mine.length + 1 && sel.includes('') && mine.every(id => sel.includes(id));
      return `<section class="ev-filter" aria-label="보여 줄 일정 고르기"><div class="ev-quick" role="group" aria-label="빠른 일정 선택"><button type="button" class="ev-qchip${churchOnly ? ' on' : ''}" data-action="ev-church" aria-pressed="${churchOnly}">교회 전체</button>${mine.length ? `<button type="button" class="ev-qchip${mySelection ? ' on' : ''}" data-action="ev-mine" aria-pressed="${!!mySelection}">내 부서</button>` : ''}</div>
        <details class="ev-details" data-event-details${detailsOpen ? ' open' : ''}><summary>부서별로 고르기</summary><div class="ev-filter-hd"><h3 class="h3">보여 줄 일정 고르기</h3><p class="ev-filter-n">${opts.length}개 중 ${sel.length}개 보는 중</p><div class="ev-filter-act"><button type="button" class="btn sm line" data-action="ev-all">모두 보기</button><button type="button" class="btn sm line" data-action="ev-none">모두 끄기</button></div></div>
        <div class="ev-chips" role="group" aria-label="일정 구분 (여러 개 선택 가능)">${opts.map(d => `<button type="button" class="ev-fchip dept-${d.id || 'church'}${sel.includes(d.id) ? ' on' : ''}" data-action="ev-toggle" data-dept="${esc(d.id)}" aria-pressed="${sel.includes(d.id)}">${esc(d.name)}</button>`).join('')}</div></details></section>`;
    }
    function draw() {
      const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), ym = y + '-' + pad(m + 1);
      const all = Store.events({ depts: sel }), last = ym + '-' + pad(days);
      const evs = all.filter(e => e.date <= last && (e.end || e.date) >= ym + '-01');
      const upcoming = homeUpcomingEvents(todayS, 4, sel);
      let cells = '';
      for (let i = 0; i < first; i++) cells += '<div class="cd blank"></div>';
      for (let d = 1; d <= days; d++) {
        const ds = ym + '-' + pad(d), wd = (first + d - 1) % 7, es = all.filter(e => inDay(e, ds));
        cells += `<div class="cd${wd === 0 ? ' sun' : wd === 6 ? ' sat' : ''}${ds === todayS ? ' today' : ''}${es.length ? ' has' : ''}"${es.length ? ` role="button" tabindex="0" data-action="day-open" data-date="${ds}" aria-label="${m + 1}월 ${d}일 일정 ${es.length}건"` : ''}><span class="n">${d}</span>${es.map(e => `<span class="ev-chip${e.dept ? ' dept-' + esc(e.dept) : ''}" title="${esc((e.dept ? Store.eventDeptName(e.dept) + ' · ' : '') + e.title)}">${badge(e)}${esc(e.title)}</span>`).join('')}</div>`;
      }
      const rest = (7 - (first + days) % 7) % 7;
      for (let i = 0; i < rest; i++) cells += '<div class="cd blank"></div>';
      const list = evs.length ? `<ul class="ev-list">${evs.map(e => { const d = new Date(e.date + 'T00:00'); const dl = e.dept ? `<a class="ev-badge dept-${esc(e.dept)}" href="dept.html?d=${esc(e.dept)}#events" aria-label="${esc(Store.eventDeptName(e.dept))} 일정 페이지">${esc(Store.eventDeptName(e.dept))}</a>` : ''; return `<li><span class="ev-d"><b>${pad(d.getMonth() + 1)}.${pad(d.getDate())}</b>${WD[d.getDay()]}</span><div class="ev-main">${dl}<button type="button" class="ev-t" data-action="event-open" data-id="${e.id}"><b>${esc(e.title)}</b>${e.end ? '~ ' + e.end.slice(5).replace('-', '.') + ' · ' : ''}${esc(e.place)}</button></div></li>`; }).join('')}</ul>` : `<p class="empty">${sel.length ? '등록된 일정이 없습니다.' : '선택한 일정이 없습니다. 위에서 보고 싶은 일정을 골라 주세요.'}</p>`;
      C.innerHTML = `${filterBar()}${Q.get('ev') && !linked ? '<p class="unavailable-note">일정을 찾을 수 없습니다. 삭제되었을 수 있습니다.</p>' : ''}<section class="upcoming"><h3 class="h3">다가오는 일정</h3>${upcoming.length ? `<ul class="upcoming-events">${upcoming.map(e => `<li><button type="button" data-action="event-open" data-id="${e.id}">${badge(e)}<time datetime="${e.date}">${e.date.replaceAll('-', '.')}${e.end ? ' ~ ' + e.end.replaceAll('-', '.') : ''}</time><b>${esc(e.title)}</b><span>${esc(e.place)}</span></button></li>`).join('')}</ul>` : '<p class="empty">다가오는 일정이 없습니다.</p>'}</section>
        <div class="cal-tools"><div class="seg" role="group" aria-label="보기 방식"><button type="button" data-action="cal-view" data-v="cal"${view === 'cal' ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>달력형</button><button type="button" data-action="cal-view" data-v="list"${view === 'list' ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>목록형</button></div>
          <div class="cal-actions">${Store.canAddEvent() ? '<button type="button" class="btn sm" data-action="event-add">일정 추가</button>' : ''}<button type="button" class="btn sm line" data-action="cal-today">오늘</button></div></div>
        <div class="cal-hd"><button class="cal-nav" data-action="cal-nav" data-d="-1" aria-label="이전 달"><span class="ms">chevron_left</span></button><h3>${y}년 ${m + 1}월</h3><button class="cal-nav" data-action="cal-nav" data-d="1" aria-label="다음 달"><span class="ms">chevron_right</span></button></div>
        ${view === 'cal' ? `<div class="cal"><div class="cal-grid">${WD.map((w, i) => `<div class="wd${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}">${w}</div>`).join('')}${cells}</div></div><h3 class="h3">${m + 1}월 일정</h3>` : ''}${list}`;
      const details = C.querySelector('[data-event-details]');
      if (details) details.addEventListener('toggle', () => { detailsOpen = details.open; });
    }
    Actions['cal-nav'] = el => { m += +el.dataset.d; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); };
    Actions['cal-view'] = el => { if (!['cal', 'list'].includes(el.dataset.v)) return; view = el.dataset.v; try { const saved = savedViews(); saved[viewKey] = view; localStorage.setItem('pdh_schedview', JSON.stringify(saved)); } catch (e) {} draw(); refocus('[data-action="cal-view"][data-v="' + view + '"]'); };
    Actions['cal-today'] = () => { y = now.getFullYear(); m = now.getMonth(); draw(); };
    Actions['ev-toggle'] = el => {
      const d = el.dataset.dept || '';
      sel = sel.includes(d) ? sel.filter(x => x !== d) : sel.concat(d);
      detailsOpen = true;
      Store.setEventView(sel); draw(); refocus('[data-action="ev-toggle"][data-dept="' + d + '"]');
    };
    Actions['ev-all'] = () => { sel = deptChoices().map(d => d.id); Store.setEventView(sel); draw(); refocus('[data-action="ev-all"]'); };
    Actions['ev-none'] = () => { sel = []; Store.setEventView(sel); draw(); refocus('[data-action="ev-none"]'); };
    Actions['ev-church'] = () => { sel = ['']; detailsOpen = false; Store.setEventView(sel); draw(); refocus('[data-action="ev-church"]'); };
    Actions['ev-mine'] = () => { if (!mine.length) return; sel = [''].concat(mine); detailsOpen = false; Store.setEventView(sel); draw(); refocus('[data-action="ev-mine"]'); };
    async function editEvent(event) {
      const e = event || {}, choices = Store.eventDeptChoices();
      if (!choices.length || (event && !Store.canEditEventDept(e.dept))) return;
      const cur = choices.some(c => c.id === (e.dept || '')) ? (e.dept || '') : choices[0].id;
      const deptField = `<label class="fld">구분<select name="dept"${choices.length === 1 ? ' disabled' : ''}>${choices.map(c => `<option value="${esc(c.id)}"${c.id === cur ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>${choices.length === 1 ? `<input type="hidden" name="dept" value="${esc(cur)}">` : ''}`;
      const values = await UI.formDialog({ title: event ? '일정 수정' : '일정 추가', body: `<label class="fld">제목<input name="title" maxlength="100" value="${esc(e.title || '')}" required autofocus></label>${deptField}<label class="fld">시작일<input type="date" name="date" value="${e.date || todayS}" required></label><label class="fld">종료일 (선택)<input type="date" name="end" value="${e.end || ''}"></label><label class="fld">장소<input name="place" maxlength="100" value="${esc(e.place || '')}"></label>`, submit: '저장', validate: Store.eventError });
      if (!values) return;
      const r = Store.saveEvent({ ...values, id: e.id });
      if (!r.ok) return toast(r.error, 'error');
      if (!sel.includes(r.event.dept)) { sel = sel.concat(r.event.dept); Store.setEventView(sel); }   // 방금 올린 구분이 꺼져 있으면 켜서 바로 보이게
      const d = new Date(r.event.date + 'T00:00'); y = d.getFullYear(); m = d.getMonth(); draw(); toast(event ? '일정을 수정했습니다' : '일정을 추가했습니다');
    }
    Actions['event-add'] = () => editEvent();
    Actions['event-open'] = async el => {
      const e = Store.events().find(e => e.id === el.dataset.id); if (!e) return;
      const can = Store.canEditEventDept(e.dept), dn = e.dept ? esc(Store.eventDeptName(e.dept)) : '교회 전체';
      const action = await Modal.open({ title: e.title, body: `<p>${e.date.replaceAll('-', '.')}${e.end ? ' ~ ' + e.end.replaceAll('-', '.') : ''}</p><p>${esc(e.place || '장소 미정')}</p><p>구분: <b>${dn}</b>${e.dept ? ` · <a href="dept.html?d=${esc(e.dept)}#events">${dn} 페이지 보기</a>` : ''}</p>`, actions: (can ? [{ label: '수정', value: 'edit', kind: 'line' }, { label: '삭제', value: 'delete', kind: 'line danger-t' }] : []).concat([{ label: '닫기', value: null }]) });
      if (action === 'edit') return editEvent(e);
      if (action === 'delete' && can && await Modal.confirm('이 일정을 삭제할까요?', { title: '일정 삭제', ok: '삭제', danger: true })) {
        const r = Store.deleteEvent(e.id); if (!r.ok) return toast(r.error, 'error'); draw(); toast('일정을 삭제했습니다');
      }
    };
    Actions['day-open'] = async el => {
      const ds = el.dataset.date, es = Store.events({ depts: sel }).filter(e => inDay(e, ds)), d = new Date(ds + 'T00:00');
      if (es.length === 1) return Actions['event-open']({ dataset: { id: es[0].id } });
      const id = await Modal.open({ title: `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]}) 일정`, body: '<p>자세히 볼 일정을 선택해 주세요.</p>', actions: es.map(e => ({ label: (e.dept ? Store.eventDeptName(e.dept) + ' · ' : '') + e.title, value: e.id, kind: 'line' })).concat([{ label: '닫기', value: null }]) });
      if (id) return Actions['event-open']({ dataset: { id } });
    };
    draw();
    if (linked) Actions['event-open']({ dataset: { id: linked.id } });
  }
})();
