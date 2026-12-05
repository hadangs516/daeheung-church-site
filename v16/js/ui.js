/* ============================================================
   공통 UI 도구: 알림(toast) · 확인창(Modal) · 사진 크게 보기 · 버튼 동작 연결
   - 버튼·폼의 동작은 class가 아니라 data-action="이름" 으로 연결합니다.
     (스타일을 바꿔도 동작이 깨지지 않게 하기 위함 — 기능-목록.md 참고)
   - 동작 등록: Actions['이름'] = (요소, 이벤트) => { ... }
   ============================================================ */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const Actions = window.Actions = {};

  /* ---------- 알림 ---------- */
  window.toast = (msg, icon) => {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.dataset.icon = icon || 'check_circle'; t.innerHTML = '<span></span>'; t.lastChild.textContent = msg;
    document.body.append(t); requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2400);
  };
  /* "준비 중" 안내는 이 하나로 통일 */
  window.soon = () => toast('준비 중입니다. 정식 사이트에서 연결됩니다.', 'construction');
  Actions.soon = (el, e) => { e && e.preventDefault(); soon(); };
  /* 다음 화면에서 보여줄 알림 */
  window.toastLater = msg => { try { sessionStorage.setItem('pdh_flash', msg); } catch (e) {} };
  try { const f = sessionStorage.getItem('pdh_flash'); if (f) { sessionStorage.removeItem('pdh_flash'); setTimeout(() => toast(f), 250); } } catch (e) {}

  /* ---------- 확인창 ---------- */
  const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const focusable = root => Array.from(root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')).filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  const trapTab = (e, root) => {
    if (e.key !== 'Tab') return;
    const list = focusable(root), first = list[0], last = list[list.length - 1];
    if (!first) { e.preventDefault(); root.focus(); return; }
    if (!root.contains(document.activeElement) || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
      e.preventDefault(); (e.shiftKey ? last : first).focus();
    }
  };
  const hideBackground = overlay => {
    const previous = Array.from(document.body.children).filter(el => el !== overlay && !/^(SCRIPT|STYLE)$/.test(el.tagName)).map(el => [el, el.getAttribute('aria-hidden')]);
    previous.forEach(([el]) => el.setAttribute('aria-hidden', 'true'));
    return () => previous.forEach(([el, value]) => { if (value === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', value); });
  };
  const Modal = window.Modal = {
    open({ title, body, actions, actionLayout }) {
      return new Promise(resolve => {
        const prev = document.activeElement;
        const m = document.createElement('div'); m.className = 'modal' + (actionLayout === 'list' ? ' se-choice-modal' : ''); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.setAttribute('aria-label', title || '확인'); m.tabIndex = -1;
        m.innerHTML = '<div class="modal-box">' + (title ? '<h3 class="modal-t">' + escH(title) + '</h3>' : '') + '<div class="modal-body">' + body + '</div><div class="modal-act">' +
          actions.map((a, i) => '<button type="button" class="btn ' + (a.kind || '') + '" data-modal="' + i + '"' + (a.disabled ? ' disabled' : '') + '>' + (actionLayout === 'list' ? '<span>' + escH(a.label) + '</span>' + (a.detail ? '<small>' + escH(a.detail) + '</small>' : '') : escH(a.label)) + '</button>').join('') + '</div></div>';
        const done = v => { document.removeEventListener('keydown', key); m.remove(); document.body.classList.remove('lock'); prev && prev.focus && prev.focus(); resolve(v); };
        const key = e => {
          if (e.key === 'Escape') done(null);
          if (e.key === 'Tab') {
            const buttons = m.querySelectorAll('[data-modal]:not([disabled])'), first = buttons[0], last = buttons[buttons.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          }
        };
        m.addEventListener('click', e => { const b = e.target.closest('[data-modal]'); if (b && !actions[+b.dataset.modal].disabled) done(actions[+b.dataset.modal].value); else if (e.target === m) done(null); });
        document.addEventListener('keydown', key); document.body.append(m); document.body.classList.add('lock');
        const f = m.querySelector('[data-modal]:last-child'); f && f.focus();
      });
    },
    /* 확인/취소 → true/false */
    async confirm(msg, o = {}) {
      const r = await Modal.open({ title: o.title, body: '<p>' + msg + '</p>', actions: [{ label: o.cancel || '취소', value: false, kind: 'line' }, { label: o.ok || '확인', value: true, kind: o.danger ? 'danger' : '' }] });
      return r === true;
    },
    alert(msg, o = {}) { return Modal.open({ title: o.title, body: msg, actions: [{ label: '확인', value: true }] }); }
  };

  /* ===== v3-B: UI 도구 — 점 세 개 메뉴 · 작성자 사진 · 상대 시간 · 신고 ===== */
  const UI = window.UI = window.UI || {};
  // 모든 페이지에서 같은 차단 화면 사용. 기본 dialog가 배경과 포커스를 격리한다.
  UI.enforceBan = () => {
    const ban = Store.activeBan(); if (!ban) return false;
    if (document.querySelector('.ban-screen')) return true;
    const dialog = document.createElement('dialog'); dialog.className = 'ban-screen';
    dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'ban-title');
    dialog.setAttribute('aria-describedby', 'ban-description');
    const time = ban.until === null ? '영구' : (() => {
      const d = new Date(ban.until), pad = n => String(n).padStart(2, '0');
      return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '까지';
    })();
    dialog.innerHTML = `<div class="ban-card"><h1 id="ban-title">이용이 제한된 계정입니다</h1><div id="ban-description"><p>기간: ${escH(time)}</p><p class="ban-reason">사유: ${escH(ban.reason)}</p><p>계속 이용하려면 로그아웃해 주세요.</p></div><button type="button" class="btn" autofocus>로그아웃</button></div>`;
    const button = dialog.querySelector('button');
    button.addEventListener('click', () => { Store.logout(); location.replace('home.html'); });
    dialog.addEventListener('cancel', e => e.preventDefault());
    dialog.addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); button.focus(); }
    });
    document.documentElement.classList.add('account-blocked');
    document.body.append(dialog); dialog.showModal(); button.focus();
    return true;
  };
  UI.audienceBadge = p => p.board === 'prayer' && p.audience !== 'all' && !p.locked ? `<em class="audience-badge">${p.audience === 'staff' ? '교역자 공개' : '회원 공개'}</em>` : '';
  UI.hiddenBadge = post => post.hidden ? '<em class="post-hidden">숨김</em>' + (post.id && Store.isMine(post.owner) && Store.pendingAppeal(post.id) ? '<em class="post-hidden">이의신청 검토 중</em>' : '') : '';
  // 새 관리·이의신청 폼: 기본 dialog가 포커스 이동·복귀, Escape, 배경 비활성화를 맡는다.
  let formDialogSeq = 0;
  UI.formDialog = ({ title, body, submit, validate }) => new Promise(resolve => {
    const dialog = document.createElement('dialog'); dialog.className = 'form-dialog';
    dialog.id = 'form-dialog-' + (++formDialogSeq);
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `<form class="mb-form"><h3 class="modal-t">${escH(title)}</h3><div class="modal-body">${body}</div><p class="field-err" role="alert" data-dialog-error></p><div class="modal-act"><button type="button" class="btn line" command="close" commandfor="${dialog.id}" data-dialog-cancel>취소</button><button type="submit" class="btn">${escH(submit)}</button></div></form>`;
    let result = null;
    // 취소는 command="close"(Invoker Commands)가 맡는다. 지원하지 않는 옛 브라우저에서만 예전 방식으로 닫는다.
    if (!('commandForElement' in HTMLButtonElement.prototype)) dialog.querySelector('[data-dialog-cancel]').addEventListener('click', () => dialog.close());
    dialog.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.currentTarget));
      const error = validate ? validate(values) : '';
      if (error) { dialog.querySelector('[data-dialog-error]').textContent = error; return; }
      result = values; dialog.close();
    });
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, { once: true });
    document.body.append(dialog); dialog.showModal();
  });
  UI.appeal = async postId => {
    if (Store.pendingAppeal(postId)) return toast('이미 이의신청 검토 중입니다', 'info');
    const values = await UI.formDialog({ title: '이의신청', body: '<p>관리자가 숨긴 글은 직접 해제할 수 없어요. 이의신청을 보내면 관리자가 확인합니다.</p><label class="fld">신청 사유<textarea name="text" rows="5" maxlength="500" required autofocus></textarea></label>', submit: '이의신청 보내기', validate: v => v.text.trim() ? '' : '신청 사유를 입력해 주세요.' });
    if (!values) return;
    const r = Store.submitAppeal(postId, values.text);
    if (!r.ok) return toast(r.error, 'error');
    toastLater('이의신청을 보냈습니다'); location.reload();
  };
  const mk = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
  let menuClose = null;
  /* ⋮ · ⋯ 팝업 메뉴. items: [{label, icon, danger, onClick}] (PC는 버튼 옆 팝업, 휴대폰은 아래에서 올라오는 목록) */
  UI.menu = (anchor, items) => {
    if (menuClose) menuClose();
    items = (items || []).filter(Boolean);
    const bg = mk('div', 'menu-bg'), pop = mk('div', 'menu-pop'); pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', anchor.getAttribute('aria-label') || '더 보기');
    pop.innerHTML = items.map((it, i) => it.sep ? '<hr role="separator">' : '<button type="button" role="menuitem" tabindex="-1" class="menu-it' + (it.danger ? ' danger' : '') + '" data-i="' + i + '">' + '<span>' + escH(it.label) + '</span></button>').join('');
    const mobile = matchMedia('(max-width:720px)').matches;
    const close = () => { menuClose = null; document.removeEventListener('keydown', key, true); removeEventListener('resize', close); removeEventListener('scroll', onScroll, true); bg.remove(); anchor && anchor.setAttribute && anchor.setAttribute('aria-expanded', 'false'); anchor && anchor.focus && anchor.focus({ preventScroll: true }); };
    const key = e => {
      const buttons = Array.from(pop.querySelectorAll('.menu-it'));
      const index = buttons.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      // 원래 단추로 돌아간 뒤 브라우저의 기본 Tab 순서로 이어 간다.
      if (e.key === 'Tab') { close(); return; }
      let next;
      if (e.key === 'ArrowDown') next = (index + 1) % buttons.length;
      if (e.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = buttons.length - 1;
      if (next !== undefined && buttons[next]) { e.preventDefault(); buttons[next].focus(); }
      if ((e.key === 'Enter' || e.key === ' ') && buttons[index]) { e.preventDefault(); buttons[index].click(); }
    };
    const onScroll = e => { if (!pop.contains(e.target)) close(); };
    bg.addEventListener('click', e => {
      if (e.target === bg) return close();
      const b = e.target.closest('.menu-it'); if (!b) return;
      const it = items[+b.dataset.i]; close(); if (it && it.onClick) it.onClick();
    });
    bg.append(pop); document.body.append(bg); menuClose = close;
    if (anchor && anchor.setAttribute) { anchor.setAttribute('aria-haspopup', 'menu'); anchor.setAttribute('aria-expanded', 'true'); }
    if (mobile) { bg.classList.add('mob'); requestAnimationFrame(() => bg.classList.add('open')); }
    else {
      const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      let left = Math.min(Math.max(8, r.right - w), innerWidth - w - 8), top = r.bottom + 6;
      if (top + h > innerHeight - 8 && r.top - h - 6 > 8) top = r.top - h - 6;
      pop.style.left = left + 'px'; pop.style.top = top + 'px';
      addEventListener('resize', close); addEventListener('scroll', onScroll, true);
    }
    document.addEventListener('keydown', key, true);
    const f = pop.querySelector('.menu-it'); f && f.focus({ preventScroll: true });
    return close;
  };
  /* 작성자 사진: 사진이 있으면 사진, 이름만 있으면 머리글자 원, 익명·게스트는 기본 사진 */
  const AV_COLORS = ['var(--brand)', '#2f8a4f', '#b8613a', '#7a4fb0', '#1f7f8c', '#a8455f'];
  UI.avatar = (card, name, cls) => {
    const c = cls ? ' ' + cls : '';
    if (card && card.avatar) return '<span class="av' + c + '"><img src="' + escH(card.avatar) + '" alt=""></span>';
    const n = (card && card.name) || '';
    if (!n || n === '익명' || n === '게스트') return '<span class="av none' + c + '"></span>';
    let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 997;
    return '<span class="av ini' + c + '" style="background:' + AV_COLORS[h % AV_COLORS.length] + '">' + escH([...n][0]) + '</span>';
  };
  UI.profileHref = id => 'profile.html?u=' + encodeURIComponent(id);
  /* id가 있으면 {card, href}, 익명·게스트는 {card:null, href:''} */
  UI.who = id => { const card = id && window.Store && Store.userCard ? Store.userCard(id) : null; return { card, href: card ? UI.profileHref(card.id) : '' }; };
  /* 댓글 상대 시간: 방금 → n분 → n시간 → n일(1~6) → n주(7일~한 달 전) → n개월(1~11) → n년 */
  UI.rel = (at, now) => {
    now = now || Date.now(); const s = Math.max(0, (now - at) / 1000);
    if (s < 60) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    const days = Math.floor(s / 86400); if (days < 7) return days + '일 전';
    const a = new Date(at), b = new Date(now);
    let mo = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
    const ann = new Date(a); ann.setMonth(a.getMonth() + mo); if (ann > b) mo--;   // 달력상 한 달이 지났는지
    if (mo < 1) return Math.floor(days / 7) + '주 전';
    return mo < 12 ? mo + '개월 전' : Math.floor(mo / 12) + '년 전';
  };
  UI.abs = at => { const d = new Date(at), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  /* 신고하기: 사유 고르기 → Store.report. o = {kind:'post'|'comment'|'image', id, label, link} */
  const REASONS = ['광고·홍보 글이에요', '욕설이나 다툼이 있어요', '개인 정보가 나와 있어요', '교회와 관계없는 내용이에요', '기타'];
  UI.report = o => {
    if (Store.writeError()) { toast(Store.writeError(), 'block'); return Promise.resolve(false); }
    let reason = REASONS[0], text = '';
    const what = { post: '글', comment: '댓글', image: '사진' }[o.kind] || '내용';
    const p = Modal.open({ title: what + ' 신고하기', body: '<p class="rp-q">어떤 점이 불편하셨나요?</p><div class="rp-list" role="radiogroup">' + REASONS.map((r, i) => '<label class="rp-it"><input type="radio" name="rp" value="' + i + '"' + (i === 0 ? ' checked' : '') + '><span>' + escH(r) + '</span></label>').join('') + '</div><textarea class="rp-text" rows="3" maxlength="200" placeholder="자세한 내용을 적어 주세요 (선택)" aria-label="자세한 내용"></textarea><p class="rp-n">신고 내용은 관리자만 볼 수 있어요.</p>', actions: [{ label: '취소', value: false, kind: 'line' }, { label: '신고하기', value: true }] });
    const m = document.querySelector('.modal:last-of-type');
    if (m) { m.addEventListener('change', e => { if (e.target.name === 'rp') reason = REASONS[+e.target.value]; }); m.addEventListener('input', e => { if (e.target.classList.contains('rp-text')) text = e.target.value; }); }
    return p.then(ok => { if (ok !== true) return false; const r = Store.report({ kind: o.kind, id: o.id, reason, text: text.trim(), link: o.link || (location.pathname.split('/').pop() + location.search), label: o.label || '' }); if (!r) { toast(Store.writeError() || '신고를 저장하지 못했습니다', 'error'); return false; } toast('신고해 주셔서 고맙습니다. 관리자가 확인할게요.', 'info'); return true; });
  };

  /* ---------- 클릭·입력 연결 (data-action) ---------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]'); if (!el || /^(INPUT|SELECT|TEXTAREA|FORM)$/.test(el.tagName)) return;
    const fn = Actions[el.dataset.action]; if (fn) { if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('change', e => { const el = e.target.closest('[data-action]'); if (el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && Actions[el.dataset.action]) Actions[el.dataset.action](el, e); });
  document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-oninput]'); if (el && Actions[el.dataset.oninput]) Actions[el.dataset.oninput](el, e); });
  document.addEventListener('submit', e => { const f = e.target.closest('form[data-action]'); if (f && Actions[f.dataset.action]) { e.preventDefault(); Actions[f.dataset.action](f, e); } });
  document.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('[role="button"][data-action]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); } });
  /* 주소 복사 (공유) */
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]'); if (!c) return; e.preventDefault();
    const text = c.dataset.copy === 'page' ? location.href : c.dataset.copy;
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).catch(() => { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch (er) {} t.remove(); });
    toast('주소를 복사했습니다');
  });


  /* ---------- 공유 ----------
     휴대폰(터치 기기)은 기본 공유 창(navigator.share), 그 밖(PC 등)은 아래 하단 시트를 띄운다. */
  const Sheet = window.Sheet = {
    open(html) {
      const previous = document.activeElement, locked = document.body.classList.contains('lock');
      const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', '공유');
      bg.innerHTML = '<div class="sheet"><span class="sheet-grip"></span><button type="button" class="btn sm line" data-sheet-close>공유 닫기</button>' + html + '</div>';
      let restoreBackground = () => {};
      const close = () => {
        document.removeEventListener('keydown', key); bg.remove(); restoreBackground(); document.body.classList.toggle('lock', locked);
        if (previous && previous.isConnected) previous.focus({ preventScroll: true });
      };
      bg.closeSheet = close;
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); close(); return; } trapTab(e, bg); };
      bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-sheet-close]')) close(); });
      document.addEventListener('keydown', key); document.body.append(bg); document.body.classList.add('lock');
      bg.querySelector('[data-sheet-close]').focus(); restoreBackground = hideBackground(bg);
      requestAnimationFrame(() => requestAnimationFrame(() => bg.classList.add('open')));
      return close;
    }
  };
  const copyText = text => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).catch(() => { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch (er) {} t.remove(); });
  UI.copy = copyText;
  Actions.share = async el => {
    const title = el.dataset.title || document.title, url = location.href;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) {
      try { await navigator.share({ title, text: title, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }   // 실패하면 아래 시트로
    }
    const enc = encodeURIComponent, body = title + ' ' + url;
    Sheet.open('<div class="sheet-head"><div class="sheet-t"><b>' + escH(title) + '</b><span>' + escH(url) + '</span></div></div>' +
      '<button type="button" class="sheet-copy" data-action="share-copy">복사</button>' +
      '<p class="fld-h">카카오톡 공유는 정식 사이트에서 이용할 수 있습니다.</p><div class="sheet-row">' +
      '<a class="s" href="sms:?&body=' + enc(body) + '" data-sheet-close><i><span class="ms">sms</span></i>문자</a>' +
      '<a class="e" href="mailto:?subject=' + enc(title) + '&body=' + enc(body) + '" data-sheet-close><i><span class="ms">mail</span></i>이메일</a>' +
      '<button type="button" class="c" data-action="share-copy"><i><span class="ms">content_copy</span></i>주소 복사</button></div>');
    document.querySelector('.sheet').dataset.url = url;
  };
  Actions['share-copy'] = el => { copyText(el.closest('.sheet').dataset.url || location.href); toast('주소를 복사했습니다'); el.closest('.sheet-bg').closeSheet(); };

  /* ---------- 맨 위로 ---------- */
  const top = document.createElement('button'); top.className = 'to-top'; top.setAttribute('aria-label', '맨 위로'); top.setAttribute('data-action', 'to-top');
  top.innerHTML = '<span class="ms">arrow_upward</span>'; document.body.append(top);
  Actions['to-top'] = () => scrollTo({ top: 0, behavior: 'smooth' });
  addEventListener('scroll', () => top.classList.toggle('show', scrollY > 500), { passive: true });

  /* ---------- 사진 크게 보기 (같은 묶음의 사진은 좌우로 넘김) ---------- */
  // 글 본문의 img도 키보드로 열고 닫은 뒤 원래 자리로 돌아갈 수 있게 한다.
  const preparePhotos = root => {
    root.querySelectorAll('[data-view]').forEach(photo => {
      if (!/^(BUTTON|A)$/.test(photo.tagName)) {
        photo.setAttribute('role', 'button'); photo.tabIndex = 0;
        if (!photo.hasAttribute('aria-label')) photo.setAttribute('aria-label', (photo.getAttribute('alt') || '사진') + ' 크게 보기');
      }
    });
  };
  preparePhotos(document);
  if (window.MutationObserver) new MutationObserver(() => preparePhotos(document)).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', e => {
    const photo = e.target.closest('[data-view]');
    if (photo && !/^(BUTTON|A)$/.test(photo.tagName) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); photo.click(); }
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-view]'); if (!t) return;
    e.preventDefault();
    if (document.querySelector('.lightbox')) return;
    const group = t.closest('[data-gallery]'), all = group ? [...group.querySelectorAll('[data-view]')] : [t];
    const srcOf = x => x.dataset.src || x.getAttribute('src');
    let i = Math.max(0, all.indexOf(t));
    const lb = document.createElement('div'); lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
    const draw = () => {
      lb.setAttribute('aria-label', '사진 크게 보기 (' + (i + 1) + '/' + all.length + ')');
      lb.innerHTML = '<button class="lb-x" data-lb="close" aria-label="닫기"><span class="ms">close</span></button>' +
        '<button class="lb-more" data-lb="more" aria-label="사진 메뉴 (저장·공유·신고)" aria-haspopup="menu" aria-expanded="false"><span class="ms">more_horiz</span></button>' +
        (all.length > 1 ? '<button class="lb-nav prev" data-lb="prev" aria-label="이전 사진"><span class="ms">chevron_left</span></button><button class="lb-nav next" data-lb="next" aria-label="다음 사진"><span class="ms">chevron_right</span></button>' : '') +
        '<img src="' + escH(srcOf(all[i])) + '" alt="' + escH(all[i].getAttribute('alt') || '') + '"><div class="lb-bar" aria-live="polite">' + (all.length > 1 ? '<span>' + (i + 1) + ' / ' + all.length + '</span>' : '') + '</div>';
    };
    const busy = () => document.querySelector('.menu-pop,.modal,.sheet-bg');   // 메뉴·확인창이 떠 있으면 사진 창은 가만히
    const key = ev => {
      if (busy()) return;
      if (ev.key === 'Escape') { ev.preventDefault(); close(); return; }
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); go(ev.key === 'ArrowLeft' ? -1 : 1); }
      trapTab(ev, lb);
    };
    const locked = document.body.classList.contains('lock');
    let restoreBackground = () => {};
    const close = () => {
      lb.remove(); document.removeEventListener('keydown', key); restoreBackground(); document.body.classList.toggle('lock', locked);
      if (t.isConnected) { if (!/^(BUTTON|A)$/.test(t.tagName)) t.tabIndex = 0; t.focus({ preventScroll: true }); }
    };
    const go = d => {
      if (all.length > 1) {
        const active = document.activeElement, action = active && active.dataset.lb;
        i = (i + d + all.length) % all.length; draw();
        (lb.querySelector('[data-lb="' + (action || 'close') + '"]') || lb.querySelector('.lb-x')).focus({ preventScroll: true });
      }
    };
    const more = btn => {
      const src = srcOf(all[i]), ctx = document.querySelector('[data-img-ctx]'), cx = ctx ? ctx.dataset.imgCtx : 'page:' + location.pathname.split('/').pop() + location.search;
      UI.menu(btn, [
        { label: '사진 저장', icon: 'download', onClick: () => { const a = document.createElement('a'); a.href = src; a.download = 'photo-' + (i + 1) + '.jpg'; document.body.append(a); a.click(); a.remove(); toast('사진을 저장했습니다'); } },
        { label: '공유하기', icon: 'share', onClick: () => Actions.share({ dataset: { title: document.title } }) },
        { sep: true },
        { label: '신고하기', icon: 'flag', danger: true, onClick: () => UI.report({ kind: 'image', id: cx + '#' + (i + 1), label: (ctx && ctx.dataset.imgLabel || document.title) + ' · 사진 ' + (i + 1) }) }
      ]);
    };
    lb.addEventListener('click', ev => {
      const b = ev.target.closest('[data-lb]');
      if (b) { if (b.dataset.lb === 'close') close(); else if (b.dataset.lb === 'more') more(b); else go(b.dataset.lb === 'next' ? 1 : -1); } else if (ev.target === lb) close();
    });
    document.addEventListener('keydown', key); draw(); document.body.append(lb); document.body.classList.add('lock');
    lb.querySelector('.lb-x').focus({ preventScroll: true }); restoreBackground = hideBackground(lb);
  });
  UI.enforceBan();
  addEventListener('storage', () => UI.enforceBan());
})();
