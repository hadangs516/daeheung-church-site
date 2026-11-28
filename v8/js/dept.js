/* v8 부서 페이지 (dept.html?d=<id>) — 유튜브 채널 홈 구조를 교회식으로
   배너 → 원형 대표 이미지 + 이름 + 정보 → 탭(홈·게시글·사진·일정)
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
  const TABS = [['home', '홈'], ['posts', '게시글'], ['photos', '사진'], ['events', '일정']];
  const tabNow = () => { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) ? h : 'home'; };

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
    const g = MENU.find(has('dept.html?d=' + id)) || MENU.find(has('page.html?s=education'));
    const sep = '<span class="ms" aria-hidden="true">chevron_right</span>';
    return `<p class="dp-crumb"><a href="home.html">홈</a>${sep}${g ? esc(g.label) + sep : ''}<b>${esc(D.name)}</b></p>`;
  }

  /* ---------- 자료 ---------- */
  const fmtDay = s => { const d = new Date(s + 'T00:00'); return pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' (' + WD[d.getDay()] + ')'; };
  const myEvents = () => Store.events({ dept: id }).filter(e => (e.dept || '') === id);   // B의 dept 구분이 없을 때도 안전하게
  const upcoming = () => myEvents().filter(e => (e.end || e.date) >= todayS);
  const posts = () => Store.allPosts(board).filter(p => !p.locked);

  /* ---------- 조각 ---------- */
  const albumCard = a => `<li><a href="album-view.html?a=${encodeURIComponent(a.key)}"><span class="dp-cover"><img src="${esc(a.cover)}" alt="" loading="lazy"><span class="dp-cnt">${a.photos.length}장</span></span>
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
          : `<p class="dp-empty">아직 올라온 사진이 없습니다.${can ? ' 사진 탭에서 올릴 수 있습니다.' : ''}</p>`}</section>
      <section class="dp-sec">${secHd('최근 글', '<a class="dp-more-link" href="#posts">더보기</a>')}
        ${ps.length ? `<ul class="dp-posts">${ps.map(postItem).join('')}</ul>` : '<p class="dp-empty">아직 올라온 글이 없습니다.</p>'}</section>`;
  }
  function postsTab(can) {
    const ps = posts(), shown = ps.slice(0, 15);
    return `<section class="dp-sec">${secHd(`${esc(Store.dept(id).name)} 게시판 <small>${ps.length}건</small>`, can ? `<a class="btn" href="write.html?b=${board}">글쓰기</a>` : '')}
        ${shown.length ? `<ul class="dp-posts">${shown.map(postItem).join('')}</ul>` : '<p class="dp-empty">아직 올라온 글이 없습니다.</p>'}
        <div class="btn-row center"><a class="btn line" href="board.html?b=${board}">게시판에서 전체 보기 · 검색</a></div></section>`;
  }
  function photosTab(can) {
    const albums = Store.deptAlbums(id);
    return `<section class="dp-sec">${secHd(`사진 <small>${albums.length}개 앨범</small>`, can ? `<a class="btn" href="write.html?b=${board}&photo=1">사진 올리기</a>` : '')}
        ${can ? '<p class="dp-note">사진이 들어간 글을 올리면 이 부서 사진과 교회 포토앨범에 함께 실립니다. 글을 지우거나 숨기면 앨범에서도 빠집니다.</p>' : ''}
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

  /* ---------- 그리기 ---------- */
  function draw() {
    const D = Store.dept(id), can = Store.canManageDept(id), tab = tabNow();
    setTitles(D);
    const av = D.avatar ? `<img src="${esc(D.avatar)}" alt="${esc(D.name)} 대표 이미지">` : `<span class="dp-mark" aria-hidden="true">${esc(MARK[id] || D.name.charAt(0))}</span>`;
    const body = { home: homeTab, posts: postsTab, photos: photosTab, events: eventsTab }[tab](can);
    C.innerHTML = `<div class="dp">
      ${crumbHtml(D)}
      <div class="dp-banner"><img src="${esc(D.banner)}" alt=""></div>
      <div class="dp-head">
        <div class="dp-av">${av}</div>
        <div class="dp-tx">
          <h3 class="dp-name">${esc(D.name)}</h3>
          <p class="dp-meta"><span>${esc(D.target)}</span><span>${esc(D.time)}</span><span>${esc(D.place)}</span></p>
          <div class="dp-intro"><p class="dp-intro-t" id="dp-intro">${esc(D.intro)}</p><button type="button" class="dp-intro-more" data-action="dept-intro" aria-expanded="false" aria-controls="dp-intro" hidden>…더보기</button></div>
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
    btn.setAttribute('aria-expanded', open); btn.textContent = open ? '접기' : '…더보기';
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

  /* ---------- 부서 관리 창: 배너·대표 이미지·소개 글 ---------- */
  Actions['dept-manage'] = async () => {
    if (!Store.canManageDept(id)) return;
    const D = Store.dept(id);
    const v = await UI.formDialog({ title: D.name + ' 관리',
      body: `<label class="fld">배너 사진 <i class="opt">가로로 긴 사진이 좋아요</i><input type="file" name="banner" accept="image/*"></label>
        <label class="fld">대표 이미지 <i class="opt">정사각형으로 잘려 둥글게 보입니다</i><input type="file" name="avatar" accept="image/*"></label>
        <label class="fld">소개 글<textarea name="intro" rows="5" maxlength="1000">${esc(D.intro)}</textarea></label>
        <label class="dp-reset"><input type="checkbox" name="reset" value="1"> 배너·대표 이미지·소개 글을 모두 처음 상태로 되돌리기</label>
        <p class="fld-h">사진은 이 기기에 줄여서 저장됩니다. 저장 공간이 부족하면 더 작은 사진을 골라 주세요.</p>`,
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
