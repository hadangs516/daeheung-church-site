/* v8 부서 페이지 (dept.html?d=<id>) — 유튜브 채널 홈 구조를 교회식으로
   배너 → 원형 대표 이미지 + 이름 + 정보 → 탭(홈·게시글·사진·일정·섬기는 분들)
   공통 틀(머리글·메뉴·푸터)은 site.js가 그리고, 이 파일은 #content 안만 그린다.
   불러오는 순서: data.js → store.js → ui.js → member.js → site.js → dept.js */
(function () {
  const C = document.getElementById('content');
  if (!C || !window.Store || Store.activeBan()) return;
  const Q = new URLSearchParams(location.search), id = Q.get('d') || '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0'), WD = ['일', '월', '화', '수', '목', '금', '토'];
  const now = new Date(), todayS = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());

  if (!Store.dept(id)) {
    C.innerHTML = '<p class="empty">없는 부서입니다.</p><div class="btn-row center"><a class="btn line" href="page.html?s=education">교육부서 보기</a></div>';
    return;
  }
  const board = 'dept-' + id;
  const MARK = { infant: '유아', kinder: '유치', elem1: '초등1', elem2: '초등2', youth: '중고등', young1: '청년1', young2: '청년2', young3: '청년3' };
  const TABS = [['home', '홈'], ['posts', '게시글'], ['photos', '사진'], ['events', '일정'], ['staff', '섬기는 분들']];
  const tabNow = () => { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) ? h : 'home'; };
  let rosterEditing = false;

  /* 공통 틀의 제목을 부서 이름으로 */
  function setTitles(D) {
    document.title = D.name + ' | ' + CHURCH.name;
    const h2 = document.querySelector('.sub-hd h2'), crumb = document.querySelector('.sub-hd .crumb b'), sv = document.querySelector('.sv-title');
    if (h2) h2.textContent = D.name;
    if (crumb) crumb.textContent = D.name;
    if (sv) sv.textContent = D.name;
  }

  /* 배너 위 작은 경로 한 줄: 홈 > 메뉴 묶음 > 부서 (메뉴에 부서가 없으면 교육부서 묶음) */
  function crumbHtml(D) {
    const has = h => g => g.items.some(it => it[1] === h);
    const M = Store.menu ? Store.menu() : MENU;   // v9(B): 관리자가 바꾼 메뉴 기준
    const g = M.find(has('dept.html?d=' + id)) || M.find(has('page.html?s=education'));
    const sep = '<span class="ms" aria-hidden="true">chevron_right</span>';
    return `<p class="dp-crumb"><a href="home.html">홈</a>${sep}${g ? esc(g.label) + sep : ''}<b>${esc(D.name)}</b></p>`;
  }

  /* ---------- 자료 ---------- */
  const fmtDay = s => { const d = new Date(s + 'T00:00'); return pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' (' + WD[d.getDay()] + ')'; };
  const myEvents = () => Store.events({ dept: id }).filter(e => (e.dept || '') === id);   // B의 dept 구분이 없을 때도 안전하게
  const upcoming = () => myEvents().filter(e => (e.end || e.date) >= todayS);
  const posts = () => Store.allPosts(board).filter(p => !p.locked);

  /* ---------- 조각 ---------- */
  /* v9 사진 틀: 가로형 4:3, 사진은 통째로(contain) + 같은 사진을 흐리게 깐 배경. 틀 CSS는 home.css의 .ph */
  const albumCard = a => `<li><a href="album-view.html?a=${encodeURIComponent(a.key)}"><span class="dp-cover ph"><img class="ph-bg" src="${esc(a.cover)}" alt="" aria-hidden="true" loading="lazy"><img class="ph-fg" src="${esc(a.cover)}" alt="" loading="lazy"><span class="dp-cnt">${a.photos.length}장</span></span>
      <span class="dp-at">${esc(a.title)}</span><span class="dp-ad">${a.date}</span></a></li>`;
  const eventItem = (e, edit) => `<li class="dp-ev"><span class="dp-ev-d">${fmtDay(e.date)}</span><span class="dp-ev-t"><b>${esc(e.title)}</b><span>${e.end ? '~ ' + fmtDay(e.end) + ' · ' : ''}${esc(e.place || '장소 미정')}</span></span>
      ${edit ? `<span class="dp-ev-act"><button type="button" class="btn sm line" data-action="dept-ev-edit" data-id="${esc(e.id)}">수정</button><button type="button" class="btn sm line danger-t" data-action="dept-ev-del" data-id="${esc(e.id)}">삭제</button></span>` : ''}</li>`;
  const postItem = p => `<li${p.pinned ? ' class="pin"' : ''}><a href="board-view.html?b=${board}&id=${encodeURIComponent(p.id)}">
      <span class="dp-pt">${p.pinned ? '<em class="pin-badge">공지</em>' : ''}<span class="dp-pt-t">${esc(p.title)}</span>${UI.hiddenBadge(p)}${p.comments ? `<span class="cmt-n" aria-label="댓글 ${p.comments}개">[${p.comments}]</span>` : ''}${p.hasPhoto ? '<span class="dp-tag">사진</span>' : ''}</span>
      <span class="dp-pm">${esc(p.author)}<i></i>${p.date}</span></a></li>`;
  const secHd = (title, more) => `<div class="dp-sec-hd"><h3>${title}</h3>${more || ''}</div>`;

  function homeTab(can) {
    const ev = upcoming().slice(0, 3), albums = Store.deptAlbums(id).slice(0, 12), ps = posts().slice(0, 5);
    return `<section class="dp-sec">${secHd('다가오는 일정', '<a class="dp-more-link" href="#events">전체 일정 보기</a>')}
        ${ev.length ? `<ul class="dp-evs">${ev.map(e => eventItem(e, false)).join('')}</ul>` : '<p class="dp-empty">예정된 일정이 없습니다.</p>'}</section>
      <section class="dp-sec">${secHd('최근 사진', '<a class="dp-more-link" href="#photos">사진 모두 보기</a>')}
        ${albums.length ? `<div class="dp-row"><button type="button" class="dp-nav prev" data-action="dept-strip" data-d="-1" aria-label="앞 사진 보기" hidden><span class="ms">chevron_left</span></button>
          <ul class="dp-strip">${albums.map(albumCard).join('')}</ul>
          <button type="button" class="dp-nav next" data-action="dept-strip" data-d="1" aria-label="다음 사진 보기"><span class="ms">chevron_right</span></button></div>`
          : `<p class="dp-empty">아직 올라온 사진이 없습니다.${Store.canPhotoDept(id) ? ' 사진 탭에서 올릴 수 있습니다.' : ''}</p>`}</section>
      <section class="dp-sec">${secHd('최근 글', '<a class="dp-more-link" href="#posts">게시글 전체 보기</a>')}
        ${ps.length ? `<ul class="dp-posts">${ps.map(postItem).join('')}</ul>` : '<p class="dp-empty">아직 올라온 글이 없습니다.</p>'}</section>
      <section class="dp-sec">${secHd('섬기는 분들', '<a class="dp-more-link" href="#staff">섬기는 분들 전체 보기</a>')}
        <p class="dp-roster-preview">${Store.deptRoster(id).filter(x => x.role === '담당 목사' || x.role === '부장').map(x => `<span>${esc(x.role)} <b>${esc(x.name)}</b>${x.title ? ' · ' + esc(x.title) : ''}</span>`).join('') || '아직 등록된 분이 없습니다.'}</p></section>`;
  }
  function postsTab(can) {
    const ps = posts(), shown = ps.slice(0, 15);
    return `<section class="dp-sec">${secHd(`${esc(Store.dept(id).name)} 게시판 <small>${ps.length}건</small>`, Store.canWriteDept(id) ? `<a class="btn" href="write.html?b=${board}">글쓰기</a>` : '')}
        ${shown.length ? `<ul class="dp-posts">${shown.map(postItem).join('')}</ul>` : '<p class="dp-empty">아직 올라온 글이 없습니다.</p>'}
        <div class="btn-row center"><a class="btn line" href="board.html?b=${board}">게시판에서 전체 보기 · 검색</a></div></section>`;
  }
  function photosTab(can) {
    const albums = Store.deptAlbums(id), canP = Store.canPhotoDept(id);
    return `<section class="dp-sec">${secHd(`사진 <small>${albums.length}개 앨범</small>`, canP ? `<a class="btn" href="write.html?b=${board}&photo=1">사진 올리기</a>` : '')}
        ${canP ? '<p class="dp-note">사진이 들어간 글을 올리면 이 부서 사진과 교회 포토앨범에 함께 실립니다. 글을 지우거나 숨기면 앨범에서도 빠집니다.</p>' : ''}
        ${albums.length ? `<ul class="dp-grid">${albums.map(albumCard).join('')}</ul>` : '<p class="dp-empty">아직 올라온 사진이 없습니다.</p>'}
        <div class="btn-row center"><a class="btn line" href="album.html?f=${id}">교회 포토앨범에서 보기</a></div></section>`;
  }
  function eventsTab(can) {
    const all = myEvents(), next = all.filter(e => (e.end || e.date) >= todayS), past = all.filter(e => (e.end || e.date) < todayS).reverse();
    return `<section class="dp-sec">${secHd('일정', can ? '<button type="button" class="btn" data-action="dept-ev-add">일정 추가</button>' : '')}
        ${next.length ? `<ul class="dp-evs">${next.map(e => eventItem(e, can)).join('')}</ul>` : '<p class="dp-empty">예정된 일정이 없습니다.</p>'}
        ${past.length ? `<details class="dp-past"><summary>지난 일정 ${past.length}개 보기</summary><ul class="dp-evs">${past.map(e => eventItem(e, can)).join('')}</ul></details>` : ''}
        <div class="btn-row center"><a class="btn line" href="schedule.html">교회 일정 달력 보기</a></div></section>`;
  }

  /* ---------- 섬기는 분들: 공개 명단, 회원 권한 담당자와 별개 ---------- */
  const ROSTER_ORDER = ['담당 목사', '전도사', '부장', '회장', '부회장', '총무', '서기', '회계', '교사', '리더'];
  const rosterCard = x => `<li class="dp-roster-card"><span class="dp-roster-photo" aria-hidden="true"><span class="ms">person</span></span><div><b>${esc(x.name)}</b>${x.title ? `<span>${esc(x.title)}</span>` : ''}</div></li>`;
  const rosterRow = x => `<li class="dp-roster-row"><label>역할<input name="role" maxlength="12" value="${esc(x.role)}" required></label><label>이름<input name="name" maxlength="20" value="${esc(x.name)}" required></label><label>직분 (선택)<input name="title" maxlength="12" value="${esc(x.title)}"></label>
      <div class="dp-roster-actions"><button type="button" class="btn line" data-action="dept-roster-up" aria-label="이 줄 위로 옮기기">위로</button><button type="button" class="btn line" data-action="dept-roster-down" aria-label="이 줄 아래로 옮기기">아래로</button><button type="button" class="btn line" data-action="dept-roster-del" aria-label="이 줄 삭제">삭제</button></div></li>`;
  function rosterTab(can) {
    const rows = Store.deptRoster(id);
    if (rosterEditing && can) return `<section class="dp-sec dp-roster">${secHd('명단 고치기')}
      <form class="dp-roster-form" data-action="dept-roster-save" novalidate>
        <p class="dp-note">역할과 이름을 적어 주세요. 직분은 비워도 됩니다. 같은 역할은 한데 모아, 적은 순서대로 보입니다. 저장을 눌러야 바뀝니다.</p>
        <ol class="dp-roster-rows">${rows.map(rosterRow).join('')}</ol>
        <div class="btn-row"><button type="button" class="btn line" data-action="dept-roster-add">줄 추가</button></div>
        <p class="field-err" data-roster-error role="alert" tabindex="-1"></p>
        <div class="btn-row end"><button type="button" class="btn line" data-action="dept-roster-reset">처음 명단으로</button><button type="button" class="btn line" data-action="dept-roster-cancel">취소</button><button type="submit" class="btn">저장</button></div>
      </form></section>`;
    const groups = [];
    rows.forEach(x => { let g = groups.find(g => g.role === x.role); if (!g) { g = { role: x.role, rows: [] }; groups.push(g); } g.rows.push(x); });
    const rank = role => { const i = ROSTER_ORDER.indexOf(role); return i < 0 ? ROSTER_ORDER.length : i; };
    groups.sort((a, b) => rank(a.role) - rank(b.role));
    const lead = groups.find(g => g.role === '담당 목사');
    const others = groups.filter(g => g !== lead);
    const singles = others.filter(g => g.rows.length === 1 && g.role !== '교사' && g.role !== '리더');
    const teams = others.filter(g => singles.indexOf(g) < 0);
    const person = x => `<b>${esc(x.name)}</b>${x.title ? `<span>${esc(x.title)}</span>` : ''}`;
    return `<section class="dp-sec dp-roster">${secHd('섬기는 분들', can ? '<button type="button" class="btn line" data-action="dept-roster-edit">명단 고치기</button>' : '')}
      ${groups.length ? `<div class="dp-roster-layout${lead ? '' : ' dp-roster-no-lead'}">
        ${lead ? `<section class="dp-roster-group dp-roster-lead"><h4>담당 목사</h4><ul class="dp-roster-grid">${lead.rows.map(rosterCard).join('')}</ul></section>` : ''}
        ${others.length ? `<section class="dp-roster-together"><h4>함께 섬기는 분들</h4>
          ${singles.length ? `<ul class="dp-roster-list">${singles.map(g => `<li class="dp-roster-line"><span class="dp-roster-tag">${esc(g.role)}</span><span class="dp-roster-person">${person(g.rows[0])}</span></li>`).join('')}</ul>` : ''}
          ${teams.map(g => `<section class="dp-roster-team"><h5>${esc(g.role)} ${g.rows.length}명</h5><ul class="dp-roster-chips">${g.rows.map(x => `<li class="dp-roster-chip">${person(x)}</li>`).join('')}</ul></section>`).join('')}</section>` : ''}
        </div>` : '<p class="dp-empty">아직 등록된 분이 없습니다.</p>'}</section>`;
  }
  const rosterFocus = selector => { const el = C.querySelector(selector); if (el) el.focus(); };
  Actions['dept-roster-edit'] = () => {
    if (!Store.canManageDept(id)) return;
    rosterEditing = true; draw(); rosterFocus('.dp-roster-row input');
  };
  Actions['dept-roster-cancel'] = () => { rosterEditing = false; draw(); rosterFocus('[data-action="dept-roster-edit"]'); };
  Actions['dept-roster-add'] = btn => {
    if (!Store.canManageDept(id)) return;
    const ul = btn.closest('form').querySelector('.dp-roster-rows');
    if (ul.children.length >= 60) return toast('한 부서에는 60명까지 적을 수 있습니다.', 'error');
    ul.insertAdjacentHTML('beforeend', rosterRow({ role: id.indexOf('young') === 0 ? '리더' : '교사', name: '', title: '' }));
    ul.lastElementChild.querySelector('[name="name"]').focus();
  };
  Actions['dept-roster-del'] = btn => {
    if (!Store.canManageDept(id)) return;
    const li = btn.closest('.dp-roster-row'), next = li.nextElementSibling || li.previousElementSibling;
    li.remove();
    if (next) next.querySelector('input').focus(); else rosterFocus('[data-action="dept-roster-add"]');
  };
  function moveRoster(btn, down) {
    if (!Store.canManageDept(id)) return;
    const li = btn.closest('.dp-roster-row'), other = down ? li.nextElementSibling : li.previousElementSibling;
    if (other) { li.parentNode.insertBefore(down ? other : li, down ? li : other); btn.focus(); }
  }
  Actions['dept-roster-up'] = btn => moveRoster(btn, false);
  Actions['dept-roster-down'] = btn => moveRoster(btn, true);
  Actions['dept-roster-save'] = form => {
    if (!Store.canManageDept(id)) return toast('이 부서의 명단을 고칠 권한이 없습니다.', 'error');
    const rows = Array.prototype.map.call(form.querySelectorAll('.dp-roster-row'), li => ({ role: li.querySelector('[name="role"]').value, name: li.querySelector('[name="name"]').value, title: li.querySelector('[name="title"]').value }));
    const r = Store.saveDeptRoster(id, rows);
    if (!r.ok) { const err = form.querySelector('[data-roster-error]'); err.textContent = r.error; err.focus(); return; }
    rosterEditing = false; draw(); rosterFocus('[data-action="dept-roster-edit"]'); toast('명단을 저장했습니다');
  };
  Actions['dept-roster-reset'] = async () => {
    if (!Store.canManageDept(id)) return;
    if (!await Modal.confirm('이 부서의 명단을 처음 명단으로 되돌릴까요? 지금 명단과 고치던 내용은 사라집니다.', { title: '처음 명단으로', ok: '되돌리기' })) return;
    const r = Store.resetDeptRoster(id); if (!r.ok) return toast(r.error, 'error');
    rosterEditing = false; draw(); rosterFocus('[data-action="dept-roster-edit"]'); toast('처음 명단으로 되돌렸습니다');
  };

  /* ---------- 그리기 ---------- */
  function draw() {
    const D = Store.dept(id), can = Store.canManageDept(id), tab = tabNow(), role = Store.deptRole(id);
    setTitles(D);
    const av = D.avatar ? `<img src="${esc(D.avatar)}" alt="${esc(D.name)} 대표 이미지">` : `<span class="dp-mark" aria-hidden="true">${esc(MARK[id] || D.name.charAt(0))}</span>`;
    if (tab !== 'staff' || !can) rosterEditing = false;
    const body = { home: homeTab, posts: postsTab, photos: photosTab, events: eventsTab, staff: rosterTab }[tab](can);
    C.innerHTML = `<div class="dp">
      ${crumbHtml(D)}
      <div class="dp-banner"><img src="${esc(D.banner)}" alt=""></div>
      <div class="dp-head">
        <div class="dp-av">${av}</div>
        <div class="dp-tx">
          <h1 class="dp-name">${esc(D.name)}${role ? `<span class="dp-role" data-role="${role}" title="이 부서에서 내 역할">${esc(Store.DEPT_ROLE_LABEL[role])}</span>` : ''}</h1>
          <p class="dp-meta"><span>${esc(D.target)}</span><span>${esc(D.time)}</span><span>${esc(D.place)}</span></p>
          <div class="dp-intro"><p class="dp-intro-t" id="dp-intro">${esc(D.intro)}</p><button type="button" class="dp-intro-more" data-action="dept-intro" aria-expanded="false" aria-controls="dp-intro" hidden>소개 더 보기</button></div>
        </div>
        ${can ? '<button type="button" class="btn line dp-manage" data-action="dept-manage">부서 관리</button>' : ''}
      </div>
      <nav class="dp-tabs" aria-label="${esc(D.name)} 메뉴">${TABS.map(([k, label]) => `<a href="#${k === 'home' ? '' : k}"${k === tab ? ' class="on" aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
      <div class="dp-body">${body}</div></div>`;
    requestAnimationFrame(() => {
      const t = C.querySelector('.dp-intro-t'), b = C.querySelector('.dp-intro-more');
      if (t && b) b.hidden = t.scrollWidth <= t.clientWidth + 1;
      stripNav();
    });
    const strip = C.querySelector('.dp-strip');
    if (strip) strip.addEventListener('scroll', stripNav, { passive: true });
  }
  /* 탭 이동: 주소 #은 남기고(새로고침해도 그 탭), 화면이 맨 위로 튀지 않게 직접 다시 그린다 */
  C.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    e.preventDefault();
    const k = a.getAttribute('href').slice(1);
    history.replaceState(null, '', location.pathname + location.search + (k ? '#' + k : ''));
    draw();
    const tabs = C.querySelector('.dp-tabs');
    if (tabs && a.closest('.dp-body')) tabs.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  addEventListener('hashchange', draw);

  function stripNav() {
    const s = C.querySelector('.dp-strip'); if (!s) return;
    const prev = C.querySelector('.dp-nav.prev'), next = C.querySelector('.dp-nav.next');
    prev.hidden = s.scrollLeft < 4;
    next.hidden = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4;
  }
  Actions['dept-strip'] = btn => { const s = C.querySelector('.dp-strip'); if (s) s.scrollBy({ left: (+btn.dataset.d) * s.clientWidth * 0.8, behavior: 'smooth' }); };
  Actions['dept-intro'] = btn => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    C.querySelector('.dp-intro').classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open); btn.textContent = open ? '소개 접기' : '소개 더 보기';
  };

  /* ---------- 일정 (B의 Store.saveEvent / deleteEvent, dept 고정) ---------- */
  async function editEvent(e) {
    if (!Store.canManageDept(id)) return;
    e = e || {};
    const v = await UI.formDialog({ title: (e.id ? '일정 수정' : '일정 추가') + ' · ' + Store.dept(id).name,
      body: `<label class="fld">제목<input name="title" maxlength="100" value="${esc(e.title || '')}" required autofocus></label><label class="fld">시작일<input type="date" name="date" value="${e.date || todayS}" required></label><label class="fld">종료일 (선택)<input type="date" name="end" value="${e.end || ''}"></label><label class="fld">장소<input name="place" maxlength="100" value="${esc(e.place || '')}"></label>`,
      submit: '저장', validate: Store.eventError });
    if (!v) return;
    const r = Store.saveEvent({ title: v.title, date: v.date, end: v.end, place: v.place, id: e.id, dept: id });
    if (!r.ok) return toast(r.error, 'error');
    draw(); toast(e.id ? '일정을 수정했습니다' : '일정을 추가했습니다');
  }
  Actions['dept-ev-add'] = () => editEvent();
  Actions['dept-ev-edit'] = btn => { const e = myEvents().find(x => x.id === btn.dataset.id); if (e) editEvent(e); };
  Actions['dept-ev-del'] = async btn => {
    const e = myEvents().find(x => x.id === btn.dataset.id); if (!e || !Store.canManageDept(id)) return;
    if (!(await Modal.confirm('“' + esc(e.title) + '” 일정을 삭제할까요?', { title: '일정 삭제', ok: '삭제', danger: true }))) return;
    const r = Store.deleteEvent(e.id); if (!r.ok) return toast(r.error, 'error');
    draw(); toast('일정을 삭제했습니다');
  };

  /* ---------- 담당자 영역 (부서 관리 창 안) ----------
     대표·관리자는 공동 관리·글·사진 담당·사진 담당을, 공동 관리자는 글·사진 담당·사진 담당을 주고 뺀다.
     담당자 변경은 위쪽 [저장]과 상관없이 누르는 즉시 저장된다. 창 안에서는 toast가 가려지므로 안내를 창 안에 적는다.
     입력칸·선택칸은 form="dp-st-none"으로 부서 관리 폼과 떼어 둔다(Enter로 폼이 저장되지 않게). */
  const ROLE_ORDER = ['photo', 'writer', 'manager'];            // 약한 것부터: 새 담당자의 기본 선택은 사진 담당
  const roleOpts = sel => ROLE_ORDER.filter(r => Store.grantableRoles(id).indexOf(r) >= 0).map(r => `<option value="${r}"${r === sel ? ' selected' : ''}>${esc(Store.DEPT_ROLE_LABEL[r])}</option>`).join('');
  const who = (name, rank, note) => `<span class="dp-st-who"><b>${esc(name)}</b>${rank || note ? `<small>${esc([rank, note].filter(Boolean).join(' · '))}</small>` : ''}</span>`;
  function staffRows() {
    const list = Store.deptStaff(id);
    if (!list.length) return '<li class="dp-st-none">아직 정해진 담당자가 없습니다.</li>';
    return list.map(s => s.editable
      ? `<li class="dp-st-row">${who(s.name, s.rank)}<select class="dp-st-sel" form="dp-st-none" data-action="dept-staff-role" data-uid="${esc(s.id)}" aria-label="${esc(s.name)} 역할">${roleOpts(s.role)}</select><button type="button" class="btn sm line danger-t" data-action="dept-staff-del" data-uid="${esc(s.id)}" aria-label="${esc(s.name)} 담당자에서 빼기">빼기</button></li>`
      : `<li class="dp-st-row">${who(s.name, s.rank)}<span class="dp-st-fixed">${esc(Store.DEPT_ROLE_LABEL[s.role])}</span></li>`).join('');
  }
  function foundRows(q) {
    q = String(q || '').trim(); if (!q) return '';
    const found = Store.deptCandidates(id, q);
    if (!found.length) return '<li class="dp-st-none">찾는 회원이 없습니다. 가입 승인이 끝난 회원만 나옵니다.</li>';
    return found.map(c => `<li class="dp-st-row">${who(c.name, c.rank, c.mine ? '이 부서 소속' : '')}<select class="dp-st-sel" form="dp-st-none" aria-label="${esc(c.name)} 역할">${roleOpts('photo')}</select><button type="button" class="btn sm" data-action="dept-staff-add" data-uid="${esc(c.id)}" aria-label="${esc(c.name)} 담당자로 추가">추가</button></li>`).join('');
  }
  function staffSection() {
    const may = Store.grantableRoles(id); if (!may.length) return '';
    return `<fieldset class="dp-staff"><legend>담당자</legend>
      <p class="fld-h">${Store.deptRole(id) === 'manager' ? '글·사진 담당과 사진 담당을 정할 수 있습니다. 공동 관리는 부서 대표나 관리자만 줄 수 있습니다.' : '부서 일을 나눠 맡을 회원을 정합니다.'} 바꾸면 위의 [저장]을 누르지 않아도 바로 적용되고, 받는 회원에게 알림이 갑니다.</p>
      <ul class="dp-st-list">${staffRows()}</ul>
      <label class="fld">회원 이름으로 찾기<input type="search" class="dp-st-q" form="dp-st-none" data-oninput="dept-staff-q" maxlength="20" autocomplete="off" placeholder="이름 일부를 적어 주세요"></label>
      <ul class="dp-st-found" aria-live="polite"></ul>
      <p class="dp-st-msg" role="status"></p>
      <dl class="dp-st-desc">${ROLE_ORDER.slice().reverse().filter(r => may.indexOf(r) >= 0).map(r => `<div><dt>${esc(Store.DEPT_ROLE_LABEL[r])}</dt><dd>${esc(Store.DEPT_ROLE_DESC[r])}</dd></div>`).join('')}</dl></fieldset>`;
  }
  function staffRefresh(box, msg, bad) {
    box.querySelector('.dp-st-list').innerHTML = staffRows();
    box.querySelector('.dp-st-found').innerHTML = foundRows(box.querySelector('.dp-st-q').value);
    const m = box.querySelector('.dp-st-msg'); m.textContent = msg || ''; m.classList.toggle('bad', !!bad);
  }
  Actions['dept-staff-q'] = el => { el.closest('.dp-staff').querySelector('.dp-st-found').innerHTML = foundRows(el.value); };
  const staffName = el => { const b = el.closest('li').querySelector('.dp-st-who b'); return b ? b.textContent : ''; };
  Actions['dept-staff-add'] = btn => {
    const box = btn.closest('.dp-staff'), role = btn.closest('li').querySelector('select').value, name = staffName(btn);
    const r = Store.setDeptRole(id, btn.dataset.uid, role);
    if (!r.ok) return staffRefresh(box, r.error, true);
    box.querySelector('.dp-st-q').value = '';
    staffRefresh(box, name + '님을 담당자로 추가했습니다. (' + Store.DEPT_ROLE_LABEL[role] + ')');
  };
  Actions['dept-staff-role'] = sel => {
    const box = sel.closest('.dp-staff'), name = staffName(sel), r = Store.setDeptRole(id, sel.dataset.uid, sel.value);
    staffRefresh(box, r.ok ? name + '님의 역할을 바꿨습니다. (' + Store.DEPT_ROLE_LABEL[sel.value] + ')' : r.error, !r.ok);
  };
  Actions['dept-staff-del'] = btn => {
    const box = btn.closest('.dp-staff'), name = staffName(btn), r = Store.setDeptRole(id, btn.dataset.uid, '');
    staffRefresh(box, r.ok ? name + '님을 담당자에서 뺐습니다.' : r.error, !r.ok);
  };

  /* ---------- 부서 관리 창: 배너·대표 이미지·소개 글 + 담당자 ---------- */
  Actions['dept-manage'] = async () => {
    if (!Store.canManageDept(id)) return;
    const D = Store.dept(id);
    const v = await UI.formDialog({ title: D.name + ' 관리',
      body: `<label class="fld">배너 사진 <i class="opt">가로로 긴 사진이 좋아요</i><input type="file" name="banner" accept="image/*"></label>
        <label class="fld">대표 이미지 <i class="opt">정사각형으로 잘려 둥글게 보입니다</i><input type="file" name="avatar" accept="image/*"></label>
        <label class="fld">소개 글<textarea name="intro" rows="5" maxlength="1000">${esc(D.intro)}</textarea></label>
        <label class="dp-reset"><input type="checkbox" name="reset" value="1"> 배너·대표 이미지·소개 글을 모두 처음 상태로 되돌리기</label>
        <p class="fld-h">사진은 이 기기에 줄여서 저장됩니다. 저장 공간이 부족하면 더 작은 사진을 골라 주세요.</p>${staffSection()}`,
      submit: '저장' });
    if (!v) return;
    if (v.reset) {
      if (!(await Modal.confirm('배너, 대표 이미지, 소개 글을 모두 처음 상태로 되돌릴까요?', { title: '기본으로 되돌리기', ok: '되돌리기' }))) return;
      const r = Store.resetDept(id); if (!r.ok) return Modal.alert(esc(r.error), { title: '저장하지 못했습니다' });
      draw(); return toast('처음 상태로 되돌렸습니다');
    }
    const patch = {};
    if (v.intro !== D.intro) patch.intro = v.intro;
    try {
      if (v.banner && v.banner.size) patch.banner = await Store.resizeImage(v.banner, 1600, { quality: 0.82 });
      if (v.avatar && v.avatar.size) patch.avatar = await Store.resizeImage(v.avatar, 400, { square: true, quality: 0.82 });
    } catch (er) { return Modal.alert(esc(er.message), { title: '사진을 넣지 못했습니다' }); }
    const r = Store.saveDept(id, patch);
    if (!r.ok) return Modal.alert(esc(r.error), { title: '저장하지 못했습니다' });
    draw(); toast(r.changed.length ? '부서 페이지를 바꿨습니다' : '바뀐 내용이 없습니다', r.changed.length ? undefined : 'info');
  };

  draw();
})();
