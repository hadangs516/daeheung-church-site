/* ============================================================
   v9 사이트 편집 (B 담당)
   - 사이트맵(sitemap.html), 일반 페이지 편집(page.html?…&edit=1), 관리자 사이트 편집(mypage.html#admin/site)
   - 저장은 모두 Store.* 로만 한다(나중에 서버로 옮길 때 이 파일은 그대로 둔다).
   - 불러오는 순서: data.js → store.js → ui.js → member.js → siteedit.js → site.js (site.js 가 그릴 때 SiteEdit 를 부른다)
   - 쉬운 말, 큰 버튼, 되돌리기: 메뉴는 '바로 전으로 되돌리기'(10번), 페이지는 '이전 내용으로'(3번)·'기본 내용으로',
     사이트 전체는 내려받기·불러오기·처음 상태로(불러오기/처음 상태로는 한 번 되돌릴 수 있음).
   ============================================================ */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const dotTime = t => { const d = new Date(t); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const isExt = h => /^https:/.test(h || '');
  const SE = window.SiteEdit = {};

  /* ================= 사이트맵 ================= */
  SE.sitemap = C => {
    const M = Store.menu(), m = Store.me(), admin = Store.isAdmin(), mine = m ? Store.myPages() : [];
    const link = (label, href) => `<li><a href="${esc(href)}"${isExt(href) ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}${isExt(href) ? '<small class="sm-ext">(새 창)</small>' : ''}</a></li>`;
    const others = [['홈', 'home.html']].concat(m ? [['마이페이지', 'mypage.html'], ['알림 설정', 'mypage.html#settings/notif']] : [['로그인', 'login.html'], ['회원가입', 'join.html']], [['개인정보 처리방침', 'privacy.html'], ['이용약관', 'terms.html']]);
    C.innerHTML = `${admin ? `<div class="se-bar"><p>관리자에게만 보입니다. 메뉴를 바꾸면 이 사이트맵도 바로 바뀝니다.</p><div class="se-bar-btns"><a class="btn sm" href="mypage.html#admin/site">사이트맵·메뉴 편집</a></div></div>` : ''}
      <p class="sm-lead">홈페이지의 모든 메뉴를 한눈에 볼 수 있습니다. 가고 싶은 곳을 누르세요.</p>
      <div class="sm-grid">${M.map(g => `<section class="sm-col"><h3 class="sm-h">${esc(g.label)}</h3><ul class="sm-list">${g.items.map(it => link(it[0], it[1])).join('')}</ul></section>`).join('')}</div>
      ${mine.length ? `<section class="sm-other"><h3 class="sm-h">내가 맡은 페이지</h3><ul class="sm-list sm-wide">${mine.map(p => link(p.title, p.href)).join('')}</ul></section>` : ''}
      <section class="sm-other"><h3 class="sm-h">그 밖의 페이지</h3><ul class="sm-list sm-wide">${others.map(x => link(x[0], x[1])).join('')}</ul></section>`;
  };

  /* ================= 일반 페이지: 편집 안내 줄 ================= */
  SE.editBar = slug => {
    const p = Store.pageOf(slug), admin = Store.isAdmin(); if (!p) return '';
    return `<div class="se-bar"><p>${admin ? '관리자' : '이 페이지 담당자'}에게만 보입니다.${p.edited ? ' <em class="chip">고친 내용</em>' : ''}${p.at ? ` <small>마지막 수정 ${dotTime(p.at)} ${esc(p.byName)}</small>` : ''}</p>
      <div class="se-bar-btns"><a class="btn sm" href="${esc(p.href)}&amp;edit=1">이 페이지 편집</a>${admin ? '<a class="btn sm line" href="mypage.html#admin/site">사이트 편집</a>' : ''}</div></div>`;
  };

  /* ================= 페이지 편집기 (글쓰기 편집기와 같은 수준 + 소제목·목록·링크) ================= */
  const COLORS = [['ink', '기본'], ['red', '빨강'], ['orange', '주황'], ['green', '초록'], ['blue', '파랑'], ['gray', '회색']];
  const toolbar = () => `<div class="ed-tb se-tb" role="toolbar" aria-label="본문 꾸미기">
      <span class="tb-g"><button type="button" class="tb-img" data-action="se-img" aria-label="사진 넣기" title="사진 넣기"><span class="ms">add_photo_alternate</span><span class="lbl">사진</span></button><input type="file" accept="image/*" multiple hidden data-action="se-img-file"></span>
      <span class="tb-g"><button type="button" class="se-txt" data-action="se-block" data-tag="h3" title="소제목으로">소제목</button><button type="button" class="se-txt" data-action="se-block" data-tag="p" title="보통 글로">보통 글</button></span>
      <span class="tb-g"><button type="button" data-action="se-cmd" data-cmd="bold" aria-label="굵게" title="굵게"><span class="ms">format_bold</span></button>
        <button type="button" data-action="se-cmd" data-cmd="underline" aria-label="밑줄" title="밑줄"><span class="ms">format_underlined</span></button>
        <button type="button" data-action="se-cmd" data-cmd="insertUnorderedList" aria-label="점 목록" title="점 목록"><span class="ms">format_list_bulleted</span></button>
        <button type="button" data-action="se-cmd" data-cmd="insertOrderedList" aria-label="번호 목록" title="번호 목록"><span class="ms">format_list_numbered</span></button></span>
      <span class="tb-g" aria-label="글자 크기"><button type="button" class="sz n" data-action="se-size" data-size="n" aria-label="글자 보통" title="보통">가</button><button type="button" class="sz l" data-action="se-size" data-size="l" aria-label="글자 크게" title="크게">가</button><button type="button" class="sz xl" data-action="se-size" data-size="xl" aria-label="글자 아주 크게" title="아주 크게">가</button></span>
      <span class="tb-g" aria-label="글자 색">${COLORS.map(c => `<button type="button" class="sw-c c-${c[0]}" data-action="se-color" data-color="${c[0]}" aria-label="글자색 ${c[1]}" title="${c[1]}"><i></i></button>`).join('')}</span>
      <span class="tb-g"><button type="button" class="se-txt" data-action="se-link" aria-label="링크 넣기" title="선택한 글자에 링크 넣기"><span class="ms">link</span><span class="lbl">링크</span></button></span>
    </div>`;
  let SAVED = null;
  const edEl = () => $('#se-ed');
  document.addEventListener('selectionchange', () => {
    const ed = edEl(); if (!ed) return;
    const s = getSelection(); if (!s.rangeCount) return;
    const r = s.getRangeAt(0); if (ed.contains(r.commonAncestorContainer)) SAVED = r.cloneRange();
  });
  function focusEd() {
    const ed = edEl(); ed.focus();
    const s = getSelection(); s.removeAllRanges();
    if (SAVED && ed.contains(SAVED.commonAncestorContainer)) s.addRange(SAVED);
    else { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); s.addRange(r); }
    return ed;
  }
  Actions['se-cmd'] = el => { focusEd(); document.execCommand(el.dataset.cmd); };
  Actions['se-block'] = el => { focusEd(); document.execCommand('formatBlock', false, '<' + el.dataset.tag + '>'); };
  function applyClass(kind, val) {
    const ed = focusEd(), s = getSelection();
    if (!s.rangeCount || s.isCollapsed) { toast('먼저 바꿀 글자를 끌어서 선택해 주세요', 'info'); return; }
    if (kind === 'size') document.execCommand('fontSize', false, '7'); else document.execCommand('foreColor', false, '#010203');
    ed.querySelectorAll('font').forEach(f => {
      if (f.getAttribute('size') !== '7' && f.getAttribute('color') !== '#010203') return;
      const sp = document.createElement('span'); sp.className = (kind === 'size' ? 'fs-' : 'fc-') + val;
      while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp);
    });
  }
  Actions['se-size'] = el => applyClass('size', el.dataset.size);
  Actions['se-color'] = el => applyClass('color', el.dataset.color);
  Actions['se-img'] = el => el.parentElement.querySelector('[data-action="se-img-file"]').click();
  Actions['se-img-file'] = async el => { const files = [].slice.call(el.files || []); el.value = ''; await insertImages(files); };
  async function insertImages(files) {
    const ed = edEl(); if (!ed) return;
    for (const f of files) {
      if (ed.innerHTML.length > 2400000) { toast('이 페이지에는 사진이 너무 많아 더 넣을 수 없습니다', 'warning'); break; }
      try { const src = await Store.resizeImage(f, 1200, { quality: 0.8 }); focusEd(); document.execCommand('insertHTML', false, '<p><img src="' + src + '"></p><p><br></p>'); }
      catch (e) { toast(e.message, 'error'); }
    }
  }
  const linkOkError = u => /^https:\/\/\S{3,}$/.test(u) || /^[a-z0-9-]+\.html(\?[A-Za-z0-9_=&%.-]*)?(#[A-Za-z0-9_-]*)?$/.test(u) ? '' : '주소는 https:// 로 시작하거나, 이 홈페이지 안의 주소(예: page.html?s=greeting)여야 합니다.';
  Actions['se-link'] = async () => {
    const ed = edEl(); if (!ed) return;
    const s = getSelection(), range = s.rangeCount && ed.contains(s.getRangeAt(0).commonAncestorContainer) ? s.getRangeAt(0).cloneRange() : SAVED;
    if (!range || range.collapsed) return toast('먼저 링크로 만들 글자를 끌어서 선택해 주세요', 'info');
    const v = await UI.formDialog({ title: '링크 넣기', body: '<p>선택한 글자를 누르면 갈 주소를 써 주세요.</p><label class="fld">주소<input name="url" inputmode="url" placeholder="https://" required autofocus></label><p class="fld-h">바깥 주소는 새 창으로 열립니다.</p>', submit: '넣기', validate: x => linkOkError(String(x.url || '').trim()) });
    if (!v) return;
    SAVED = range; focusEd(); document.execCommand('createLink', false, String(v.url).trim());
  };
  function initEditor(ed) {
    $('.se-tb').addEventListener('mousedown', e => { if (!e.target.closest('input')) e.preventDefault(); });   // 눌러도 글 선택이 풀리지 않게
    ed.addEventListener('paste', e => {
      e.preventDefault();
      const files = [].slice.call(e.clipboardData.files || []).filter(f => /^image\//.test(f.type));
      if (files.length) return insertImages(files);
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    });
    ed.addEventListener('drop', e => { e.preventDefault(); const files = [].slice.call(e.dataTransfer.files || []).filter(f => /^image\//.test(f.type)); if (files.length) insertImages(files); });
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
  }
  SE.pageEditor = (C, slug) => {
    const p = Store.pageOf(slug), admin = Store.isAdmin();
    if (!p || !Store.canEditPage(slug)) { C.innerHTML = '<p class="empty">이 페이지를 고칠 권한이 없습니다.</p>'; return; }
    const special = !p.edited && !p.custom && /<button|data-action|data-copy|style="/.test(p.body);
    C.innerHTML = `<form class="se-ed" data-action="se-page-save" data-slug="${esc(slug)}" novalidate>
      <div class="se-bar"><p><b>페이지 편집</b> · ${admin ? '관리자' : '페이지 담당자'}</p><div class="se-bar-btns"><a class="btn sm line" href="${esc(p.href)}">편집 그만두기</a></div></div>
      ${special ? '<p class="note-box">이 페이지에는 버튼·영상 같은 특별한 기능이 들어 있습니다. 저장하면 글·사진·표만 남고 그 기능은 빠집니다. 걱정되면 저장하지 말고 ‘편집 그만두기’를 누르세요. 저장한 뒤에도 ‘기본 내용으로 되돌리기’로 처음 상태로 돌릴 수 있습니다.</p>' : ''}
      ${admin ? `<label class="fld">페이지 제목<input name="title" maxlength="40" value="${esc(p.title)}" required></label>` : `<p class="fld-h">페이지 제목: <b>${esc(p.title)}</b> (제목과 메뉴는 관리자만 바꿀 수 있습니다)</p>`}
      <p class="fld-h">주소: ${esc(p.href)}</p>
      <div class="ed-wrap">${toolbar()}<div class="ed se-area" id="se-ed" contenteditable="true" role="textbox" aria-multiline="true" aria-label="페이지 본문" data-placeholder="내용을 입력하세요."></div></div>
      <p class="wr-hint">사진은 긴 변 1200px로 줄여 저장됩니다. 다른 곳에서 붙여넣으면 글자 모양은 지워지고 글자만 들어갑니다. 저장하면 바로 홈페이지에 보입니다.</p>
      <p class="field-err" data-err="form" role="alert"></p>
      <div class="btn-row end se-ed-act">
        ${!p.custom && p.edited ? `<button type="button" class="btn line" data-action="se-page-reset" data-slug="${esc(slug)}">기본 내용으로 되돌리기</button>` : ''}
        ${p.hist ? `<button type="button" class="btn line" data-action="se-page-undo" data-slug="${esc(slug)}">이전 내용으로 되돌리기</button>` : ''}
        <a class="btn line" href="${esc(p.href)}">취소</a><button class="btn" type="submit">저장</button></div></form>`;
    const ed = edEl(); ed.innerHTML = Store.sanitizePage(p.body);   // 저장될 모습 그대로 보여 준다
    SAVED = null; initEditor(ed);
  };
  Actions['se-page-save'] = form => {
    const err = form.querySelector('[data-err="form"]'); err.textContent = '';
    const ed = edEl(), slug = form.dataset.slug, admin = Store.isAdmin();
    if (!ed.textContent.trim() && !ed.querySelector('img')) { err.textContent = '내용을 입력해 주세요.'; ed.focus(); return; }
    const f = { body: ed.innerHTML }; if (admin && form.elements.title) f.title = form.elements.title.value;
    const r = Store.savePage(slug, f);
    if (!r.ok) { err.textContent = r.error; return; }
    toastLater(r.same ? '바뀐 내용이 없습니다' : '페이지를 저장했습니다'); location.href = r.href;
  };
  Actions['se-page-reset'] = async el => {
    const slug = el.dataset.slug;
    if (!await Modal.confirm('이 페이지를 처음(기본) 내용으로 되돌릴까요?<br>지금 내용은 ‘이전 내용’으로 남아서 다시 되돌릴 수 있습니다.', { title: '기본 내용으로 되돌리기', ok: '되돌리기' })) return;
    const r = Store.resetPage(slug); if (!r.ok) return toast(r.error, 'error');
    const p = Store.pageOf(slug); toastLater('기본 내용으로 되돌렸습니다'); location.href = p ? p.href : 'sitemap.html';
  };
  Actions['se-page-undo'] = async el => {
    const slug = el.dataset.slug;
    if (!await Modal.confirm('바로 전에 저장한 내용으로 되돌릴까요?', { title: '이전 내용으로 되돌리기', ok: '되돌리기' })) return;
    const r = Store.undoPage(slug); if (!r.ok) return toast(r.error, 'error');
    const p = Store.pageOf(slug); toastLater('이전 내용으로 되돌렸습니다'); location.href = p ? p.href : 'sitemap.html';
  };

  /* ================= 관리자: 사이트 편집 (마이페이지 > 관리 > 사이트 편집) ================= */
  const TABS = [['menu', '메뉴'], ['pages', '페이지'], ['info', '기본 정보'], ['backup', '백업·되돌리기']];
  let TAB = 'menu';
  try { const t = sessionStorage.getItem('pdh_se_tab'); if (TABS.some(x => x[0] === t)) TAB = t; } catch (e) {}
  SE.adminPanel = () => Store.isAdmin() ? `<div id="se-root" class="se-root">${draw()}</div>` : '<p class="ap-none">관리자만 쓸 수 있습니다.</p>';
  function draw() {
    const body = TAB === 'pages' ? drawPages() : TAB === 'info' ? drawInfo() : TAB === 'backup' ? drawBackup() : drawMenu();
    return `<div class="se-tabs" role="tablist" aria-label="사이트 편집 항목">${TABS.map(([k, l]) => `<button type="button" role="tab" data-action="se-tab" data-tab="${k}" aria-selected="${k === TAB}"${k === TAB ? ' class="on"' : ''}>${l}</button>`).join('')}</div><div class="se-panel" role="tabpanel">${body}</div>`;
  }
  function redraw(focusSel) {
    if (DRAG) finishDrag(false);
    const r = $('#se-root'); if (!r) return; r.innerHTML = draw();
    if (focusSel) { const f = r.querySelector(focusSel); if (f && f.focus) f.focus({ preventScroll: true }); }
  }
  Actions['se-tab'] = el => { TAB = el.dataset.tab; try { sessionStorage.setItem('pdh_se_tab', TAB); } catch (e) {} redraw('[data-tab="' + TAB + '"]'); };

  /* ---------- 메뉴 ---------- */
  const copy = o => JSON.parse(JSON.stringify(o));   // structuredClone 은 옛 휴대폰에서 안 됨
  const findG = (menu, gid) => menu.find(g => g.id === gid);
  function linkText(href, links) {
    if (isExt(href)) return { text: '바깥 주소 · ' + href, missing: false };
    const slugM = /^page\.html\?[sp]=([A-Za-z0-9_-]+)$/.exec(href);
    if (slugM && !Store.pageOf(slugM[1])) return { text: '연결된 페이지가 지워져서 메뉴에 보이지 않습니다', missing: true };
    const l = links.find(x => x.href === href);
    return { text: l ? '연결 · ' + l.kind + ' · ' + l.label : '연결 · ' + href, missing: false };
  }
  // aria-disabled keeps focus on the same arrow after moving to the first/last row.
  const moveBtns = (kind, id, i, n, name) => [-1, 1].map(d => `<button type="button" class="se-icon" data-action="se-move" data-kind="${kind}" data-id="${esc(id)}" data-d="${d}" aria-disabled="${d < 0 ? i === 0 : i === n - 1}" aria-label="‘${esc(name)}’ ${d < 0 ? '위로' : '아래로'}" title="${d < 0 ? '위로' : '아래로'}"><span class="ms" aria-hidden="true">${d < 0 ? 'arrow_upward' : 'arrow_downward'}</span></button>`).join('');
  const dragBtn = (kind, id, name) => `<button type="button" class="se-icon se-drag" data-action="se-drag" data-kind="${kind}" data-id="${esc(id)}" aria-label="‘${esc(name)}’ 끌어서 순서 바꾸기" aria-describedby="se-drag-help" title="꾹 눌러 끌기"><span class="ms" aria-hidden="true">drag_indicator</span></button>`;
  function drawMenu() {
    const D = Store.siteData(), menu = D.menu, links = Store.siteLinks();
    const item = (g, it, ii) => { const st = linkText(it.href, links);
      return `<li class="se-item${it.hidden || st.missing ? ' is-off' : ''}" data-se-key="item:${esc(it.id)}"><div class="se-item-t"><b>${esc(it.label)}</b>${it.hidden ? ' <em class="chip">숨김</em>' : ''}${st.missing ? ' <em class="chip no">지운 페이지</em>' : ''}</div>
        <div class="se-controls">${moveBtns('item', it.id, ii, g.items.length, it.label)}<button type="button" class="se-icon" data-action="se-item-more" data-gid="${esc(g.id)}" data-iid="${esc(it.id)}" aria-label="‘${esc(it.label)}’ 고치기" title="고치기" aria-haspopup="menu" aria-expanded="false"><span class="ms" aria-hidden="true">edit</span></button>${dragBtn('item', it.id, it.label)}</div><span class="se-link">${esc(st.text)}</span></li>`; };
    const group = (g, gi) => { const shown = g.items.filter(it => !it.hidden && !linkText(it.href, links).missing).length;
      return `<li class="se-group" data-se-key="group:${esc(g.id)}"><div class="se-group-hd"><h4><span class="se-no">${gi + 1}</span><span>${esc(g.label)}</span></h4>
        <div class="se-controls">${moveBtns('group', g.id, gi, menu.length, g.label)}<button type="button" class="se-icon" data-action="se-group-more" data-gid="${esc(g.id)}" aria-label="‘${esc(g.label)}’ 고치기" title="고치기" aria-haspopup="menu" aria-expanded="false"><span class="ms" aria-hidden="true">edit</span></button>${dragBtn('group', g.id, g.label)}</div></div>
        ${shown ? '' : '<p class="se-warn">보이는 하위 항목이 없어서 이 대메뉴는 홈페이지에 나타나지 않습니다. 아래에서 하위 항목을 추가해 주세요.</p>'}
        ${g.items.length ? `<ul class="se-items">${g.items.map((it, ii) => item(g, it, ii)).join('')}</ul>` : ''}
        ${g.items.length < D.maxItems ? `<button type="button" class="btn sm line se-add" data-action="se-item-add" data-gid="${esc(g.id)}">+ ‘${esc(g.label)}’에 하위 항목 추가</button>` : `<p class="fld-h">하위 항목은 ${D.maxItems}개까지 둘 수 있습니다.</p>`}</li>`; };
    return `<p class="se-help">여기서 바꾼 메뉴는 바로 저장되어 홈페이지 맨 위 메뉴와 사이트맵에 반영됩니다(지금 보는 화면의 맨 위 메뉴는 새로고침하면 바뀝니다). 잘못 바꿨으면 <b>‘바로 전으로 되돌리기’</b>를 누르세요.</p>
      <div class="se-acts"><button type="button" class="btn sm line" data-action="se-menu-undo"${D.menuUndo ? '' : ' disabled'}>바로 전으로 되돌리기${D.menuUndo ? ' (' + D.menuUndo + '번 가능)' : ''}</button><button type="button" class="btn sm line" data-action="se-menu-reset"${D.customMenu ? '' : ' disabled'}>처음 메뉴로</button><a class="btn sm line" href="sitemap.html">사이트맵에서 보기</a></div>
      <p class="se-help" id="se-drag-help">화살표로 순서를 바꾸세요. 오른쪽 손잡이를 꾹 눌러 위아래로 끌어도 됩니다. 하위 항목은 같은 대메뉴 안에서 옮깁니다.</p>
      <ol class="se-groups">${menu.map(group).join('')}</ol>
      ${menu.length < D.maxGroups ? '<button type="button" class="btn line se-add" data-action="se-group-add">+ 대메뉴 추가</button>' : `<p class="note-box">대메뉴는 ${D.maxGroups}개까지 둘 수 있습니다. 더 많으면 컴퓨터 화면 맨 위 메뉴 줄이 넘칩니다. 새 대메뉴가 필요하면 다른 대메뉴를 지우거나 합쳐 주세요.</p>`}`;
  }
  /* 메뉴를 고쳐서 바로 저장. fn 이 false 를 돌려주면 저장하지 않는다 */
  function mutate(fn, note, okMsg, focusSel) {
    const menu = copy(Store.siteData().menu);
    if (fn(menu) === false) return false;
    const r = Store.saveMenu(menu, note);
    if (!r.ok) { toast(r.error, 'error'); return false; }
    redraw(focusSel); if (okMsg) toast(okMsg); return true;
  }
  const menuList = (menu, kind, id) => kind === 'group' ? menu : (menu.find(g => g.items.some(it => it.id === id)) || { items: [] }).items;
  const rowSelector = kind => '[data-se-key^="' + kind + ':"]';
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motions = new WeakMap();
  function stopMotion(row) {
    const motion = motions.get(row);
    if (motion) { motion.animation.cancel(); motions.delete(row); }
  }
  function layoutRect(row) {
    const motion = motions.get(row);
    return motion ? { top: motion.top - window.pageYOffset, height: motion.height } : row.getBoundingClientRect();
  }
  function positions(rows) {
    const rects = new Map();
    Array.prototype.forEach.call(rows, row => rects.set(row.dataset.seKey, row.getBoundingClientRect()));
    return rects;
  }
  // FLIP: measure before drawing, then animate from the old positions to the new ones.
  function flip(rows, before, movedKey) {
    Array.prototype.forEach.call(rows, row => {
      if (row.dataset.seKey === movedKey) {
        row.classList.add('se-moved');
        setTimeout(() => row.classList.remove('se-moved'), 1100);
      }
      stopMotion(row);
      const old = before.get(row.dataset.seKey); if (!old || reducedMotion() || !row.animate) return;
      const now = row.getBoundingClientRect(), dx = old.left - now.left, dy = old.top - now.top;
      if (dx || dy) {
        const animation = row.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(0,0)' }], { duration: 250, easing: 'ease-out' });
        motions.set(row, { animation, top: now.top + window.pageYOffset, height: now.height });
        animation.onfinish = () => { if (motions.get(row) && motions.get(row).animation === animation) motions.delete(row); };
      }
    });
  }
  function reorder(kind, id, to, focusSel, before) {
    const root = $('#se-root');
    before = before || positions(root ? root.querySelectorAll(rowSelector(kind)) : []);
    const ok = mutate(menu => {
      const list = menuList(menu, kind, id), from = list.findIndex(x => x.id === id);
      if (from < 0 || to < 0 || to >= list.length || to === from) return false;
      list.splice(to, 0, list.splice(from, 1)[0]);
    }, '순서 바꾸기', '메뉴 순서를 바꿨습니다', focusSel);
    if (ok && root) flip(root.querySelectorAll(rowSelector(kind)), before, kind + ':' + id);
    return ok;
  }
  Actions['se-move'] = el => {
    const d = +el.dataset.d, id = el.dataset.id, kind = el.dataset.kind;
    if (d !== -1 && d !== 1) return;
    const list = menuList(Store.siteData().menu, kind, id), from = list.findIndex(x => x.id === id);
    if (from < 0) return;
    reorder(kind, id, from + d, '[data-action="se-move"][data-id="' + id + '"][data-d="' + d + '"]');
  };
  /* Pointer capture stays on the root; the handle itself never needs to move in the DOM. */
  let DRAG = null;
  function dragPeers(d) {
    return Array.prototype.filter.call(d.parent.children, row => row !== d.row && row.hasAttribute('data-se-key'));
  }
  function startDrag(d) {
    if (DRAG !== d || !d.root.isConnected) return finishDrag(false);
    d.active = true;
    // A transformed ancestor would change the containing block of the fixed row.
    d.root.querySelectorAll('[data-se-key]').forEach(stopMotion);
    const r = d.row.getBoundingClientRect();
    d.top = r.top; d.startY = d.y;
    d.placeholder = document.createElement('li');
    d.placeholder.className = 'se-placeholder'; d.placeholder.style.height = r.height + 'px';
    d.placeholder.setAttribute('aria-hidden', 'true');
    d.parent.insertBefore(d.placeholder, d.row);
    d.originalStyle = d.row.getAttribute('style');
    d.row.classList.add('se-floating');
    d.row.style.position = 'fixed'; d.row.style.top = r.top + 'px';
    d.row.style.left = r.left + 'px'; d.row.style.width = r.width + 'px';
    d.row.style.margin = '0';
    document.body.classList.add('se-dragging');
    d.handle.focus({ preventScroll: true });
    d.frame = requestAnimationFrame(dragFrame);
  }
  function placeDrag(d, autoScroll = true) {
    d.row.style.top = d.top + d.y - d.startY + 'px';
    // Scripted scrolling still works while native wheel/touch scrolling is blocked.
    const edge = 72, speed = d.y < edge ? -Math.ceil((edge - Math.max(0, d.y)) / 5) : d.y > innerHeight - edge ? Math.ceil((Math.min(innerHeight, d.y) - innerHeight + edge) / 5) : 0;
    if (autoScroll && speed) window.scrollBy(0, speed);
    const peers = dragPeers(d), children = Array.prototype.slice.call(d.parent.children);
    const slot = children.indexOf(d.placeholder), prev = peers.filter(row => children.indexOf(row) < slot).pop();
    const next = peers.find(row => children.indexOf(row) > slot);
    const before = positions(peers);
    let changed = false;
    if (prev) {
      const r = layoutRect(prev);
      if (d.y < r.top + r.height / 2) { d.parent.insertBefore(d.placeholder, prev); changed = true; }
    }
    if (!changed && next) {
      const r = layoutRect(next);
      if (d.y > r.top + r.height / 2) { d.parent.insertBefore(d.placeholder, next.nextSibling); changed = true; }
    }
    if (changed) flip(peers, before);
    return changed;
  }
  function dragFrame() {
    const d = DRAG; if (!d || !d.active) return;
    if (!d.root.isConnected) return finishDrag(false);
    placeDrag(d);
    d.frame = requestAnimationFrame(dragFrame);
  }
  function finishDrag(commit) {
    const d = DRAG; if (!d) return;
    DRAG = null; clearTimeout(d.timer); cancelAnimationFrame(d.frame);
    const focusSel = '[data-action="se-drag"][data-id="' + d.id + '"]';
    let before, to = -1;
    if (d.active) {
      const children = Array.prototype.slice.call(d.parent.children), slot = children.indexOf(d.placeholder);
      to = dragPeers(d).filter(row => children.indexOf(row) < slot).length;
      before = positions(d.root.querySelectorAll(rowSelector(d.kind)));
      d.placeholder.remove(); d.row.classList.remove('se-floating');
      if (d.originalStyle === null) d.row.removeAttribute('style'); else d.row.setAttribute('style', d.originalStyle);
      document.body.classList.remove('se-dragging');
    }
    if (d.root.hasPointerCapture && d.root.hasPointerCapture(d.pointerId)) d.root.releasePointerCapture(d.pointerId);
    if (d.active) {
      if (!commit || !reorder(d.kind, d.id, to, focusSel, before)) {
        flip(d.root.querySelectorAll(rowSelector(d.kind)), before);
        d.handle.focus({ preventScroll: true });
      }
    }
  }
  document.addEventListener('pointerdown', e => {
    if (DRAG || e.isPrimary === false || e.button !== 0) return;
    const handle = e.target.closest('[data-action="se-drag"]'), root = handle && handle.closest('#se-root');
    if (!root || !Store.isAdmin()) return;
    const row = handle.closest('[data-se-key]');
    const d = DRAG = { root, handle, row, parent: row.parentNode, kind: handle.dataset.kind, id: handle.dataset.id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, active: false };
    root.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') { e.preventDefault(); startDrag(d); }
    else d.timer = setTimeout(() => startDrag(d), 300);
  });
  document.addEventListener('pointermove', e => {
    const d = DRAG; if (!d || d.pointerId !== e.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.active && (Math.abs(d.x - d.startX) > 10 || Math.abs(d.y - d.startY) > 10)) return finishDrag(false);
    if (d.active) e.preventDefault();
  }, { passive: false });
  document.addEventListener('pointerup', e => {
    const d = DRAG; if (!d || d.pointerId !== e.pointerId) return;
    if (d.active) {
      d.y = e.clientY;
      // Include a last move that arrived between animation frames, even across several rows.
      const count = dragPeers(d).length;
      for (let i = 0; i < count; i++) { if (!placeDrag(d, false)) break; }
    }
    finishDrag(true);
  });
  document.addEventListener('pointercancel', e => { if (DRAG && DRAG.pointerId === e.pointerId) finishDrag(false); });
  document.addEventListener('lostpointercapture', e => { if (DRAG && DRAG.pointerId === e.pointerId) finishDrag(false); });
  document.addEventListener('keydown', e => { if (DRAG && e.key === 'Escape') { e.preventDefault(); finishDrag(false); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishDrag(false); });
  const blockDragScroll = e => { if (DRAG && DRAG.active) e.preventDefault(); };
  document.addEventListener('touchmove', blockDragScroll, { passive: false });
  document.addEventListener('wheel', blockDragScroll, { passive: false });
  window.addEventListener('blur', () => finishDrag(false));
  window.addEventListener('pagehide', () => finishDrag(false));
  window.addEventListener('resize', () => finishDrag(false));
  document.addEventListener('contextmenu', e => { if (e.target.closest('.se-drag')) e.preventDefault(); });
  Actions['se-drag'] = () => {};
  Actions['se-menu-undo'] = async () => {
    if (!await Modal.confirm('바로 전에 바꾼 메뉴를 취소하고 그 전 메뉴로 돌아갈까요?', { title: '바로 전으로 되돌리기', ok: '되돌리기' })) return;
    const r = Store.undoMenu(); if (!r.ok) return toast(r.error, 'error'); redraw(); toast('바로 전 메뉴로 되돌렸습니다');
  };
  Actions['se-menu-reset'] = async () => {
    if (!await Modal.confirm('메뉴를 홈페이지를 처음 만들었을 때의 메뉴로 되돌릴까요?<br>페이지 내용은 그대로이고, 이것도 ‘바로 전으로 되돌리기’로 취소할 수 있습니다.', { title: '처음 메뉴로', ok: '처음 메뉴로' })) return;
    const r = Store.resetMenu(); if (!r.ok) return toast(r.error, 'error'); redraw(); toast('처음 메뉴로 되돌렸습니다');
  };
  const nameField = (label, value, max) => `<label class="fld">${label}<input name="label" maxlength="${max}" value="${esc(value || '')}" required autofocus></label>`;
  const nameError = max => v => { const t = String(v.label || '').trim(); return !t ? '이름을 입력해 주세요.' : t.length > max ? max + '자까지 쓸 수 있습니다.' : /[<>]/.test(t) ? '< > 기호는 쓸 수 없습니다.' : ''; };
  Actions['se-group-add'] = async () => {
    const v = await UI.formDialog({ title: '대메뉴 추가', body: nameField('대메뉴 이름', '', 20) + '<p class="fld-h">예: 교회소개, 예배·찬양. 맨 끝에 추가되고, ‘위로’ 버튼으로 자리를 옮길 수 있습니다.</p>', submit: '추가', validate: nameError(20) });
    if (!v) return;
    const label = v.label.trim();
    mutate(menu => { menu.push({ label, items: [] }); }, '대메뉴 추가: ' + label, '‘' + label + '’ 대메뉴를 만들었습니다. 이제 하위 항목을 추가해 주세요.');
  };
  Actions['se-group-more'] = el => {
    const g = findG(Store.siteData().menu, el.dataset.gid); if (!g) return;
    UI.menu(el, [
      { label: '이름 바꾸기', onClick: () => renameGroup(g) },
      { label: '하위 항목 추가', onClick: () => itemDialog(g.id) },
      { sep: true },
      { label: '이 대메뉴 지우기', danger: true, onClick: () => deleteGroup(g) }
    ]);
  };
  async function renameGroup(g) {
    const v = await UI.formDialog({ title: '대메뉴 이름 바꾸기', body: nameField('새 이름', g.label, 20), submit: '바꾸기', validate: nameError(20) });
    if (!v) return; const label = v.label.trim();
    mutate(menu => { const x = findG(menu, g.id); if (!x) return false; x.label = label; }, '대메뉴 이름: ' + g.label + ' → ' + label, '이름을 바꿨습니다');
  }
  async function deleteGroup(g) {
    if (Store.siteData().menu.length <= 1) return toast('대메뉴가 하나는 있어야 합니다', 'info');
    if (!await Modal.confirm(`‘${esc(g.label)}’ 대메뉴와 그 아래 하위 항목 ${g.items.length}개를 메뉴에서 뺄까요?<br>페이지 자체는 지워지지 않습니다. 잘못 뺐으면 ‘바로 전으로 되돌리기’로 되살릴 수 있습니다.`, { title: '대메뉴 지우기', ok: '지우기', danger: true })) return;
    mutate(menu => { const i = menu.findIndex(x => x.id === g.id); if (i < 0) return false; menu.splice(i, 1); }, '대메뉴 지우기: ' + g.label, '대메뉴를 지웠습니다');
  }
  /* 하위 항목 추가·고치기 창: 이름 + 어디로 갈지(① 있는 페이지 ② 새 페이지 ③ 바깥 주소) */
  async function itemDialog(gid, it) {
    const links = Store.siteLinks(), href = it ? it.href : '', kindNow = it ? (isExt(href) ? 'url' : 'page') : 'page';
    const kinds = ['페이지', '부서', '게시판', '기능'];
    const known = links.some(l => l.href === href);
    const opts = (it && !isExt(href) && !known ? `<option value="${esc(href)}" selected>지금 연결: ${esc(href)}</option>` : '') +
      kinds.map(k => `<optgroup label="${k}">${links.filter(l => l.kind === k).map(l => `<option value="${esc(l.href)}"${l.href === href ? ' selected' : ''}>${esc(l.label)}</option>`).join('')}</optgroup>`).join('');
    const body = nameField('메뉴에 보일 이름', it ? it.label : '', 30) +
      `<fieldset class="se-pick"><legend>누르면 어디로 갈까요?</legend>
        <label class="se-opt"><input type="radio" name="kind" value="page"${kindNow === 'page' ? ' checked' : ''}> 이미 있는 페이지·부서·게시판</label>
        <select name="page" aria-label="연결할 곳">${opts}</select>
        <label class="se-opt"><input type="radio" name="kind" value="new"> 새 페이지 만들기 <small>(이름과 같은 제목의 빈 페이지를 만들고 연결합니다)</small></label>
        <label class="se-opt"><input type="radio" name="kind" value="url"${kindNow === 'url' ? ' checked' : ''}> 바깥 주소 (유튜브·지도 등, 새 창으로 열림)</label>
        <input name="url" inputmode="url" placeholder="https://" value="${isExt(href) ? esc(href) : ''}" aria-label="바깥 주소"></fieldset>`;
    const v = await UI.formDialog({ title: it ? '하위 항목 고치기' : '하위 항목 추가', body, submit: it ? '저장' : '추가', validate: x => {
      const e = nameError(30)(x); if (e) return e;
      if (x.kind === 'url') { const u = String(x.url || '').trim(); if (!/^https:\/\//.test(u)) return '바깥 주소는 https:// 로 시작해야 합니다.'; return Store.menuHrefError(u); }
      if (x.kind === 'page' && !x.page) return '연결할 곳을 골라 주세요.';
      return '';
    } });
    if (!v) return;
    const label = v.label.trim();
    let target = v.kind === 'url' ? String(v.url).trim() : v.page, made = null;
    if (v.kind === 'new') {
      const r = Store.savePage('', { title: label.slice(0, 40), body: '' });
      if (!r.ok) return toast(r.error, 'error');
      target = r.href; made = r;
    }
    const ok = mutate(menu => {
      const g = findG(menu, gid); if (!g) return false;
      if (it) { const x = g.items.find(y => y.id === it.id); if (!x) return false; x.label = label; x.href = target; }
      else g.items.push({ label, href: target });
    }, (it ? '하위 항목 고치기: ' : '하위 항목 추가: ') + label, made ? '' : it ? '저장했습니다' : '‘' + label + '’을(를) 추가했습니다');
    if (ok && made && await Modal.confirm('‘' + esc(label) + '’ 새 페이지를 만들고 메뉴에 넣었습니다.<br>지금 페이지 내용을 쓰러 갈까요?', { title: '새 페이지', ok: '내용 쓰러 가기', cancel: '나중에' })) location.href = made.href + '&edit=1';
  }
  Actions['se-item-add'] = el => itemDialog(el.dataset.gid);
  Actions['se-item-more'] = el => {
    const menu = Store.siteData().menu, g = findG(menu, el.dataset.gid), it = g && g.items.find(x => x.id === el.dataset.iid); if (!it) return;
    const slugM = /^page\.html\?[sp]=([A-Za-z0-9_-]+)$/.exec(it.href), page = slugM && Store.pageOf(slugM[1]);
    UI.menu(el, [
      { label: '이름·연결 바꾸기', onClick: () => itemDialog(g.id, it) },
      { label: it.hidden ? '다시 보이기' : '숨기기 (메뉴에서 잠시 감춤)', onClick: () => mutate(m => { const x = findG(m, g.id).items.find(y => y.id === it.id); x.hidden = !it.hidden; if (!x.hidden) delete x.hidden; }, (it.hidden ? '다시 보이기: ' : '숨기기: ') + it.label, it.hidden ? '다시 보이게 했습니다' : '숨겼습니다. 홈페이지 메뉴에서 보이지 않습니다.') },
      menu.length > 1 && { label: '다른 대메뉴로 옮기기', onClick: () => moveItem(g, it) },
      page && { label: '이 페이지 내용 편집', onClick: () => { location.href = page.href + '&edit=1'; } },
      { sep: true },
      { label: '메뉴에서 빼기', danger: true, onClick: async () => {
        if (!await Modal.confirm(`메뉴에서 ‘${esc(it.label)}’을(를) 뺄까요?<br>연결된 페이지는 지워지지 않습니다.`, { title: '메뉴에서 빼기', ok: '빼기', danger: true })) return;
        mutate(m => { const x = findG(m, g.id); x.items = x.items.filter(y => y.id !== it.id); }, '하위 항목 빼기: ' + it.label, '메뉴에서 뺐습니다');
      } }
    ]);
  };
  async function moveItem(g, it) {
    const menu = Store.siteData().menu;
    const to = await Modal.open({ title: '어느 대메뉴로 옮길까요?', body: `<p>‘${esc(it.label)}’을(를) 옮길 대메뉴를 누르세요. 그 대메뉴의 맨 끝으로 갑니다.</p>`, actionLayout: 'list', actions: menu.map(x => ({ label: x.label, detail: '하위 항목 ' + x.items.length + '개' + (x.id === g.id ? ' · 지금 여기' : ''), value: x.id, kind: 'line', disabled: x.id === g.id })).concat([{ label: '취소', value: null }]) });
    if (!to) return;
    const dest = findG(menu, to);
    mutate(m => {
      const a = findG(m, g.id), b = findG(m, to); if (!a || !b) return false;
      if (b.items.length >= Store.siteData().maxItems) { toast('그 대메뉴에는 더 넣을 수 없습니다', 'info'); return false; }
      a.items = a.items.filter(y => y.id !== it.id); b.items.push(it);
    }, '옮기기: ' + it.label + ' → ' + (dest ? dest.label : ''), '‘' + (dest ? dest.label : '') + '’(으)로 옮겼습니다');
  }

  /* ---------- 페이지 ---------- */
  function drawPages() {
    const L = Store.pageList(), live = L.filter(p => !p.deleted), gone = L.filter(p => p.deleted);
    const chips = p => (p.custom ? '<em class="chip">새 페이지</em>' : p.edited ? '<em class="chip">고친 내용</em>' : '<em class="chip">기본 내용</em>') + (p.inMenu ? '' : ' <em class="chip wait">메뉴에 없음</em>');
    return `<p class="se-help">‘편집’을 누르면 그 페이지에서 바로 내용을 고칩니다. <b>페이지 담당자</b>를 정하면 그 사람도 그 페이지 내용을 고칠 수 있습니다(메뉴·제목은 관리자만).</p>
      <div class="se-acts"><button type="button" class="btn sm" data-action="se-page-new">+ 새 페이지 만들기</button></div>
      <ul class="my-list se-pages">${live.map(p => `<li><div class="se-item-t"><b>${esc(p.title)}</b> ${chips(p)}<span class="se-link">${esc(p.href)}${p.at ? ' · 마지막 수정 ' + dotTime(p.at) + ' ' + esc(p.byName) : ''}</span><span class="se-link">담당자: ${p.managers.length ? p.managers.map(m => esc(m.name)).join(', ') : '없음 (관리자만 고칠 수 있음)'}</span></div>
        <div class="se-row-btns"><a class="btn sm line" href="${esc(p.href)}" aria-label="${esc(p.title)} 페이지 보기">페이지 보기</a><a class="btn sm" href="${esc(p.href)}&amp;edit=1" aria-label="${esc(p.title)} 페이지 편집">편집</a><button type="button" class="btn sm line" data-action="se-page-more" data-slug="${esc(p.slug)}" aria-label="${esc(p.title)} 페이지 관리" aria-haspopup="menu" aria-expanded="false">페이지 관리</button></div></li>`).join('')}</ul>
      ${gone.length ? `<h4 class="se-h">지운 페이지</h4><p class="fld-h">지운 페이지는 메뉴와 홈페이지에서 보이지 않습니다. ‘되살리기’를 누르면 원래대로 돌아옵니다.</p><ul class="my-list se-pages">${gone.map(p => `<li><div class="se-item-t"><b>${esc(p.title)}</b><span class="se-link">${esc(p.href)}</span></div>
        <div class="se-row-btns"><button type="button" class="btn sm" data-action="se-page-restore" data-slug="${esc(p.slug)}">되살리기</button>${p.custom ? `<button type="button" class="btn sm line danger-t" data-action="se-page-purge" data-slug="${esc(p.slug)}">완전히 지우기</button>` : ''}</div></li>`).join('')}</ul>` : ''}`;
  }
  const groupOptions = () => '<option value="">메뉴에 넣지 않음</option>' + Store.siteData().menu.map(g => `<option value="${esc(g.id)}">‘${esc(g.label)}’ 아래 맨 끝</option>`).join('');
  Actions['se-page-new'] = async () => {
    const v = await UI.formDialog({ title: '새 페이지 만들기', submit: '만들기', body: `<label class="fld">페이지 제목<input name="title" maxlength="40" required autofocus></label>
      <label class="fld">주소 (영문, 비워 두면 자동)<input name="slug" maxlength="40" placeholder="예: summer-camp" autocapitalize="off" spellcheck="false"></label>
      <p class="fld-h">주소는 영문 소문자·숫자·하이픈(-)만 쓸 수 있습니다. 만든 뒤에는 바꿀 수 없습니다.</p>
      <label class="fld">메뉴에 넣을 곳<select name="group">${groupOptions()}</select></label>`, validate: x => {
        const t = String(x.title || '').trim(), s = String(x.slug || '').trim();
        if (!t || t.length > 40 || /[<>]/.test(t)) return '페이지 제목은 1~40자로 써 주세요. (< > 기호는 쓸 수 없습니다)';
        if (s && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)) return '주소는 영문 소문자·숫자·하이픈(-)만 쓸 수 있습니다. (예: summer-camp)';
        return '';
      } });
    if (!v) return;
    const title = v.title.trim(), r = Store.savePage(String(v.slug || '').trim(), { title, body: '' });
    if (!r.ok) return toast(r.error, 'error');
    if (v.group && !mutate(m => { const g = findG(m, v.group); if (!g) return false; g.items.push({ label: title.slice(0, 30), href: r.href }); }, '하위 항목 추가: ' + title)) toast('페이지는 만들었지만 메뉴에는 넣지 못했습니다. 메뉴 탭에서 넣어 주세요.', 'info');
    toastLater('새 페이지를 만들었습니다. 내용을 써 주세요.'); location.href = r.href + '&edit=1';
  };
  Actions['se-page-more'] = el => {
    const slug = el.dataset.slug, p = Store.pageList().find(x => x.slug === slug); if (!p) return;
    UI.menu(el, [
      { label: '담당자 정하기', onClick: () => managersDialog(slug) },
      !p.inMenu && { label: '메뉴에 넣기', onClick: () => addToMenu(p) },
      p.hist && { label: '이전 내용으로 되돌리기', onClick: () => Actions['se-page-undo']({ dataset: { slug } }) },
      !p.custom && p.edited && { label: '기본 내용으로 되돌리기', onClick: () => Actions['se-page-reset']({ dataset: { slug } }) },
      { sep: true },
      { label: '페이지 지우기', danger: true, onClick: async () => {
        if (!await Modal.confirm(`‘${esc(p.title)}’ 페이지를 지울까요?<br>메뉴에서도 보이지 않게 됩니다. 아래 ‘지운 페이지’에서 언제든 되살릴 수 있습니다.`, { title: '페이지 지우기', ok: '지우기', danger: true })) return;
        const r = Store.deletePage(slug); if (!r.ok) return toast(r.error, 'error'); redraw(); toast('페이지를 지웠습니다');
      } }
    ]);
  };
  async function addToMenu(p) {
    const menu = Store.siteData().menu;
    const to = await Modal.open({ title: '어느 대메뉴에 넣을까요?', body: `<p>‘${esc(p.title)}’ 페이지를 넣을 대메뉴를 누르세요. 그 대메뉴의 맨 끝에 들어갑니다.</p>`, actionLayout: 'list', actions: menu.map(g => ({ label: g.label, detail: '하위 항목 ' + g.items.length + '개', value: g.id, kind: 'line' })).concat([{ label: '취소', value: null }]) });
    if (!to) return;
    mutate(m => { const g = findG(m, to); if (!g) return false; g.items.push({ label: p.title.slice(0, 30), href: p.href }); }, '하위 항목 추가: ' + p.title, '메뉴에 넣었습니다');
  }
  Actions['se-page-restore'] = el => { const r = Store.restorePage(el.dataset.slug); if (!r.ok) return toast(r.error, 'error'); redraw(); toast('페이지를 되살렸습니다'); };
  Actions['se-page-purge'] = async el => {
    if (!await Modal.confirm('이 페이지를 완전히 지울까요?<br><b>이건 되돌릴 수 없습니다.</b> 걱정되면 먼저 ‘백업·되돌리기’에서 사이트 설정을 내려받아 두세요.', { title: '완전히 지우기', ok: '완전히 지우기', danger: true })) return;
    const r = Store.purgePage(el.dataset.slug); if (!r.ok) return toast(r.error, 'error'); redraw(); toast('완전히 지웠습니다');
  };
  async function managersDialog(slug) {
    const p = Store.pageList().find(x => x.slug === slug); if (!p) return;
    const cur = new Set(p.managers.map(m => m.id));
    const all = Store.allMembers().filter(m => m.status === 'approved' || cur.has(m.id)).sort((a, b) => (cur.has(b.id) ? 1 : 0) - (cur.has(a.id) ? 1 : 0) || String(a.name).localeCompare(String(b.name)));
    const row = m => `<label class="se-mrow" data-name="${esc((m.name + ' ' + m.username).toLowerCase())}"><input type="checkbox" name="u_${esc(m.id)}"${cur.has(m.id) ? ' checked' : ''}><span><b>${esc(m.name)}</b> <small>${esc(m.rank || '')}${m.rank ? ' · ' : ''}${esc(m.username)}</small></span></label>`;
    const body = `<p>‘${esc(p.title)}’ 페이지 내용을 고칠 사람을 고르세요(10명까지). 정해진 사람에게 알림이 갑니다. 메뉴와 제목은 관리자만 바꿀 수 있습니다.</p>
      <label class="fld">이름으로 찾기<input type="search" data-se-msearch placeholder="이름 또는 아이디"></label>
      <div class="se-mlist">${all.length ? all.map(row).join('') : '<p class="ap-none">승인된 회원이 없습니다.</p>'}</div>`;
    const pr = UI.formDialog({ title: '페이지 담당자 정하기', body, submit: '저장', validate: x => Object.keys(x).filter(k => k.indexOf('u_') === 0).length > 10 ? '담당자는 10명까지 정할 수 있습니다.' : '' });
    const dlgs = document.querySelectorAll('dialog.form-dialog'), dlg = dlgs[dlgs.length - 1], q = dlg && dlg.querySelector('[data-se-msearch]');
    if (q) {
      q.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });   // 찾기에서 Enter 를 눌러도 저장되지 않게
      q.addEventListener('input', () => { const v = q.value.trim().toLowerCase(); dlg.querySelectorAll('.se-mrow').forEach(r => { r.hidden = !!v && r.dataset.name.indexOf(v) < 0; }); });
    }
    const values = await pr; if (!values) return;
    const r = Store.setPageManagers(slug, Object.keys(values).filter(k => k.indexOf('u_') === 0).map(k => k.slice(2)));
    if (!r.ok) return toast(r.error, 'error');
    redraw(); toast(r.added.length || r.removed.length ? '담당자를 저장했습니다' : '바뀐 것이 없습니다');
  }

  /* ---------- 기본 정보 ---------- */
  function drawInfo() {
    const i = Store.siteInfo(), d = Store.siteInfoDefault();
    const f = (k, label, max, hint) => `<label class="fld">${label}<input name="${k}" maxlength="${max}" value="${esc(i[k])}"${k === 'name' ? ' required' : ''}></label><p class="fld-h">${hint ? hint + ' · ' : ''}처음 값: ${esc(d[k] || '(없음)')}</p>`;
    return `<p class="se-help">홈페이지 맨 아래(푸터)와 맨 위 교회 이름에 쓰이는 정보입니다. 비워 두면 그 줄은 보이지 않습니다(교회 이름은 꼭 써야 합니다).</p>
      <form class="mb-form se-info" data-action="se-info-save" novalidate>
        ${f('name', '교회 이름', 30)}${f('address', '주소', 100)}${f('phone', '전화', 20, '숫자와 - 만')}${f('fax', '팩스', 20, '숫자와 - 만')}
        <p class="field-err" data-err="form" role="alert"></p>
        <div class="btn-row end"><button type="button" class="btn line" data-action="se-info-reset">처음 값으로</button><button class="btn" type="submit">저장</button></div></form>`;
  }
  Actions['se-info-save'] = form => {
    const patch = {}; ['name', 'address', 'phone', 'fax'].forEach(k => { patch[k] = form.elements[k].value; });
    const r = Store.saveSiteInfo(patch), err = form.querySelector('[data-err="form"]');
    if (!r.ok) { err.textContent = r.error; return; }
    toastLater('기본 정보를 저장했습니다'); location.reload();   // 머리글·푸터에 바로 보이게
  };
  Actions['se-info-reset'] = async () => {
    if (!await Modal.confirm('교회 이름·주소·전화·팩스를 처음 값으로 되돌릴까요?', { title: '처음 값으로', ok: '되돌리기' })) return;
    const r = Store.resetSiteInfo(); if (!r.ok) return toast(r.error, 'error'); toastLater('처음 값으로 되돌렸습니다'); location.reload();
  };

  /* ---------- 백업·되돌리기 ---------- */
  function drawBackup() {
    return `<section class="se-sec"><h4 class="se-h">사이트 설정 내려받기 (백업)</h4><p>메뉴·페이지 내용·새 페이지·기본 정보·페이지 담당자·부서별 위원을 파일 하나(.json)로 내려받습니다. 큰 변경 전에 한 번씩 받아 두세요. 회원·글·댓글은 들어가지 않습니다.</p>
        <button type="button" class="btn" data-action="se-export">사이트 설정 내려받기</button></section>
      <section class="se-sec"><h4 class="se-h">불러오기</h4><p>내려받아 둔 파일로 사이트 설정을 바꿉니다. 지금 설정은 덮어써지지만, 불러온 뒤 ‘그 전 상태로 돌아가기’로 한 번 되돌릴 수 있습니다.</p>
        <button type="button" class="btn line" data-action="se-import">파일 골라 불러오기</button><input type="file" accept=".json,application/json" hidden data-action="se-import-file"></section>
      ${Store.hasSiteUndo() ? `<section class="se-sec"><h4 class="se-h">그 전 상태로 돌아가기</h4><p>방금 한 ‘불러오기’ 또는 ‘처음 상태로 되돌리기’를 취소합니다.</p><button type="button" class="btn line" data-action="se-site-undo">그 전 상태로 돌아가기</button></section>` : ''}
      <section class="se-sec se-danger"><h4 class="se-h">처음 상태로 되돌리기</h4><p>관리자가 바꾼 메뉴·페이지 내용·새 페이지·기본 정보·페이지 담당자를 모두 지우고 홈페이지를 처음 상태로 돌립니다. 회원·글·댓글·부서 정보는 그대로입니다.</p>
        <button type="button" class="btn danger" data-action="se-site-reset">처음 상태로 되돌리기</button></section>`;
  }
  Actions['se-export'] = () => {
    const json = Store.exportSite(); if (!json) return toast('관리자만 내려받을 수 있습니다', 'error');
    const d = new Date(), name = 'site-backup-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('사이트 설정 파일(' + name + ')을 내려받았습니다');
  };
  Actions['se-import'] = el => el.parentElement.querySelector('[data-action="se-import-file"]').click();
  Actions['se-import-file'] = async el => {
    const f = el.files && el.files[0]; el.value = ''; if (!f) return;
    let text = ''; try { text = await f.text(); } catch (e) { return toast('파일을 읽을 수 없습니다', 'error'); }
    if (!await Modal.confirm(`‘${esc(f.name)}’ 파일로 사이트 설정(메뉴·페이지·기본 정보·담당자)을 바꿀까요?<br>지금 설정은 덮어써지지만 한 번 되돌릴 수 있습니다.`, { title: '불러오기', ok: '불러오기' })) return;
    const r = Store.importSite(text); if (!r.ok) return Modal.alert('<p>' + esc(r.error) + '</p>', { title: '불러오지 못했습니다' });
    toastLater(r.undo ? '불러왔습니다. 잘못 불러왔으면 ‘그 전 상태로 돌아가기’를 누르세요.' : '불러왔습니다'); location.reload();
  };
  Actions['se-site-undo'] = async () => {
    if (!await Modal.confirm('방금 한 불러오기·처음 상태로 되돌리기를 취소하고 그 전 상태로 돌아갈까요?', { title: '그 전 상태로', ok: '돌아가기' })) return;
    const r = Store.undoSite(); if (!r.ok) return toast(r.error, 'error'); toastLater('그 전 상태로 돌아갔습니다'); location.reload();
  };
  Actions['se-site-reset'] = async () => {
    if (!await Modal.confirm('홈페이지의 메뉴·페이지 내용·새 페이지·기본 정보·페이지 담당자를 모두 처음 상태로 되돌릴까요?<br>되돌리기 전에 ‘사이트 설정 내려받기’로 백업해 두기를 권합니다.', { title: '처음 상태로 되돌리기 (1/2)', ok: '다음', danger: true })) return;
    if (!await Modal.confirm('<b>정말로 처음 상태로 되돌릴까요?</b><br>마지막 확인입니다. (바로 뒤에 ‘그 전 상태로 돌아가기’로 한 번 취소할 수 있습니다)', { title: '처음 상태로 되돌리기 (2/2)', ok: '처음 상태로 되돌리기', danger: true })) return;
    const r = Store.resetSite(); if (!r.ok) return toast(r.error, 'error'); toastLater('처음 상태로 되돌렸습니다'); location.reload();
  };
})();
