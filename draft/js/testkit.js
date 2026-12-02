window.SITE_TEST = true;
/* 시험판에서만 싣습니다. head에서는 색을 먼저 적용하고, 본문 끝에서는 도구를 연결합니다.
   실제 배포: 이 파일과 testkit.css (HTML의 두 script/link 참조 포함)를 뺍니다. */
(function () {
  'use strict';
  if (window.Testkit) { window.Testkit.mount(); return; }
  const FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbz8PHvJjg0r6W5FEhe1wbmphjOn0HNPo_kQQIeViMlWMUREH3xTJ5oQXk0YUxNSHPxn/exec'; // 팀장: Google Apps Script 웹앱 /exec 주소
  const KEYS = { palette: 'pdh_testkit_palette', intro: 'pdh_testkit_intro', feedback: 'pdh_testkit_feedback' };
  const TYPES = ['버그 신고', '화면 오류', '기능 제안', '의견'];
  const palettes = [
    ['default', '지금 남색(기본)', '#16284a', '#16284a', '#24396a', '#eef2fa', '#e3e9fa', '#16284a', '22,40,74', '14,27,52', '10,14,24'],
    // HSL의 H·S는 유지, L만 0.0001씩 낮춰 흰색·따뜻한 바탕·navy-50 대비 4.5를 처음 만족한 값.
    // hover는 그 L의 88%. navy-100도 같은 글자 대비를 만족하도록 밝힘. 기본 팔레트는 기존 모습 유지.
    ['sky', '하늘 파랑', '#0099ca', '#0079a0', '#006b8d', '#eff8fc', '#ebf6fa', '#0079a0', '0,121,160', '0,78,107', '0,40,49'],
    ['light', '맑은 파랑', '#1a8fd6', '#1575b0', '#13679b', '#f0f9fd', '#ebf5fa', '#1575b0', '21,117,176', '21,75,104', '15,39,48'],
    ['ocean', '바다 파랑', '#167baf', '#1577a9', '#136995', '#eff6fb', '#eef6fb', '#1577a9', '21,119,169', '11,72,107', '8,37,49'],
    ['blue', '선명한 파랑', '#2666d8', '#2666d8', '#215abe', '#f1f5fd', '#e6eefb', '#2666d8', '38,102,216', '23,64,141', '16,33,65'],
    ['teal', '청록', '#178e88', '#147d78', '#126e6a', '#eff9f7', '#ecf6f4', '#147d78', '20,125,120', '11,74,74', '8,39,34'],
    ['indigo', '보라 남색', '#6055ac', '#6055ac', '#544a98', '#f5f3fc', '#e9e4f7', '#6055ac', '96,85,172', '61,57,121', '44,30,56']
  ].map(p => ({ id: p[0], name: p[1], vars: {
    '--brand': p[2], '--brand-rule': p[0] === 'default' ? 'var(--line)' : p[2], '--navy': p[3], '--navy-2': p[4], '--navy-50': p[5], '--navy-100': p[6], '--navy-ink': p[7],
    '--navy-rgb': p[8], '--navy-overlay-rgb': p[9], '--navy-scrim-rgb': p[10],
    '--navy-border': p[0] === 'default' ? '#cfd5e2' : p[6],
    '--navy-accent': p[0] === 'default' ? '#2d5fb8' : p[3],
    '--navy-on': p[0] === 'default' ? '#d7deeb' : p[5],
    '--navy-on-muted': p[0] === 'default' ? '#9fadc6' : p[5],
    '--navy-on-soft': p[0] === 'default' ? '#e0e6f0' : p[5]
  } }));
  function read(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let selected = palettes.find(p => p.id === read(KEYS.palette, 'default')) || palettes[0];
  function applyPalette(p) {
    Object.keys(p.vars).forEach(k => document.documentElement.style.setProperty(k, p.vars[k]));
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = p.vars['--navy'];
  }
  applyPalette(selected); // body가 만들어지기 전에도 실행합니다.
  document.documentElement.classList.add('site-test');
  function selectPalette(id) {
    const p = palettes.find(item => item.id === id); if (!p) return false;
    selected = p; applyPalette(p);
    const saved = write(KEYS.palette, id);
    updatePalette();
    return saved;
  }
  function state() {
    const s = read(KEYS.feedback, {}) || {};
    return { pending: Array.isArray(s.pending) ? s.pending : [], times: Array.isArray(s.times) ? s.times : [], lastText: typeof s.lastText === 'string' ? s.lastText : '' };
  }
  const pending = () => state().pending;
  let sending = false, retrying = null;
  function normalize(text) { return text.trim().replace(/\s+/g, ' '); }
  async function dispatch(item) {
    // no-cors 응답은 opaque입니다. 본문/HTTP 상태를 읽거나 ok 검사하지 않습니다.
    await fetch(FEEDBACK_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(item) });
    const s = state(); s.pending = s.pending.filter(p => p.id !== item.id);
    return write(KEYS.feedback, s);
  }
  function retryPending() {
    if (!FEEDBACK_URL) return Promise.resolve();
    if (retrying) return retrying;
    if (sending) return Promise.resolve();
    retrying = (async () => {
      // 한 접속에서 최대 세 건씩 순서대로 보냅니다. 실패한 건은 다음 접속까지 보관합니다.
      for (const item of pending().slice(0, 3)) {
        try { if (!await dispatch(item)) break; } catch (e) { break; }
      }
    })().finally(() => { retrying = null; });
    return retrying;
  }
  async function submitFeedback(values) {
    const error = message => ({ ok: false, message });
    if (sending) return error('보내는 중입니다. 잠시 기다려 주세요.');
    const text = String(values.text || '').trim();
    if (!TYPES.includes(values.type)) return error('의견 종류를 골라 주세요.');
    if (text.length < 5) return error('내용을 5자 이상 적어 주세요.');
    if (text.length > 2000) return error('내용은 2000자까지 적을 수 있습니다.');
    sending = true;
    try {
      // 자동 재전송과 수동 전송이 같은 항목을 동시에 보내지 않도록 기다립니다.
      if (retrying) await retrying;
      const s = state(), now = Date.now();
      if (s.lastText === normalize(text)) return error('바로 앞에 보낸 내용과 같습니다. 다른 내용을 적어 주세요.');
      s.times = s.times.filter(t => typeof t === 'number' && t > now - 60000);
      if (s.times.length >= 3) return error('1분에 3번까지 보낼 수 있습니다. 잠시 뒤 다시 보내 주세요.');
      if (s.pending.length >= 30) return error('보관한 의견이 많습니다. 받는 곳이 연결된 뒤 다시 보내 주세요.');
      let me = null; try { me = window.Store && window.Store.me(); } catch (e) {}
      const item = { id: now.toString(36) + '-' + Math.random().toString(36).slice(2, 10), type: values.type, text,
        name: String(values.name || '').trim().slice(0, 40) || '익명', page: location.href,
        screen: window.innerWidth + ' × ' + window.innerHeight, browser: navigator.userAgent,
        version: typeof APP_VERSION === 'undefined' ? '' : APP_VERSION,
        account: me ? String(me.name || '').slice(0, 40) : '', time: new Date(now).toISOString() };
      s.pending.push(item); s.times.push(now); s.lastText = normalize(text);
      if (!write(KEYS.feedback, s)) return error('이 기기에 저장하지 못했습니다. 저장 공간을 확인한 뒤 다시 보내 주세요.');
      if (!FEEDBACK_URL) return { ok: true, status: 'queued', message: '아직 받는 곳이 연결되지 않았습니다. 의견은 이 기기에 보관했어요. 연결되면 다음 접속 때 다시 보냅니다.' };
      try {
        const removed = await dispatch(item);
        return { ok: true, status: 'sent', message: removed ? '보냈습니다. 고맙습니다!' : '보냈지만 보관 기록을 지우지 못했습니다. 다음 접속 때 다시 보내질 수 있어요.' };
      } catch (e) { return { ok: true, status: 'queued', message: '인터넷 연결이 어려워 이 기기에 보관했어요. 다음 접속 때 다시 보냅니다.' }; }
    } finally { sending = false; }
  }

  /* 기존 Modal과 같은 모양. 포커스 가두기·복귀·Escape와 폼 검증을 함께 처리합니다. */
  let currentDialog = null;
  function dialog(title, body, actions) {
    if (currentDialog) return null;
    const prev = document.activeElement, box = document.createElement('div');
    box.className = 'modal tk-modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'tk-dialog-title');
    box.innerHTML = '<div class="modal-box"><h2 id="tk-dialog-title" class="modal-t">' + esc(title) + '</h2>' + body + '<div class="modal-act">' + actions + '</div></div>';
    const wasLocked = document.body.classList.contains('lock');
    function close() {
      if (box.getAttribute('aria-busy') === 'true') return;
      document.removeEventListener('keydown', key, true); box.remove(); currentDialog = null;
      if (!wasLocked) document.body.classList.remove('lock');
      if (prev && prev.isConnected && prev.focus) prev.focus();
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      if (e.key === 'Tab') {
        const nodes = Array.from(box.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]'));
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last && last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { e.preventDefault(); first && first.focus(); }
      }
    }
    box.addEventListener('click', e => { if (e.target.closest('[data-tk-close]')) close(); });
    document.addEventListener('keydown', key, true); document.body.append(box); document.body.classList.add('lock');
    currentDialog = { box, close };
    box.querySelector('button,input,textarea').focus();
    return currentDialog;
  }
  function showIntro() {
    const d = dialog('시험판 안내', '<div class="modal-body"><p>이 홈페이지는 아직 시험판입니다.</p><div class="test-only tk-example"><b>시험 도구 예시</b></div><p>노란 점선 상자는 시험판에서만 쓰는 도구입니다. 실제 홈페이지에서는 나오지 않아요.</p><p>여기서 쓴 글과 가입 정보는 이 기기에만 저장됩니다. <strong>실제 비밀번호를 쓰지 마세요.</strong></p><p>오른쪽 아래 <strong>의견 보내기</strong>로 불편한 점이나 바라는 점을 알려 주세요.</p><p>머리글의 <strong>색</strong>을 누르면 홈페이지 색을 골라 볼 수 있어요.</p></div>', '<button type="button" class="btn" data-tk-confirm>확인했어요</button>');
    if (!d) return;
    d.box.querySelector('[data-tk-confirm]').addEventListener('click', () => { write(KEYS.intro, true); d.close(); });
  }
  function showFeedback() {
    const d = dialog('의견 보내기', '<form id="tk-feedback-form" novalidate><div class="test-only tk-note"><p>연락처는 받지 않아요. 실제 이름·전화번호·비밀번호를 내용에 쓰지 마세요.</p></div><fieldset class="tk-types"><legend>어떤 의견인가요?</legend>' + TYPES.map((t, i) => '<label><input type="radio" name="type" value="' + t + '"' + (i === 0 ? ' checked' : '') + '><span>' + t + '</span></label>').join('') + '</fieldset><label class="tk-field">내용 (5자 이상, 2000자까지)<textarea name="text" rows="5" maxlength="2000" minlength="5" required aria-describedby="tk-count"></textarea></label><p id="tk-count" class="tk-count">0 / 2000자</p><label class="tk-field">이름 (선택 · 비우면 익명)<input name="name" maxlength="40" autocomplete="off" placeholder="예: ○○○"></label><p class="tk-details">함께 보내는 정보: 지금 페이지 주소, 화면 크기, 브라우저, 앱 버전, 로그인한 시험 계정 이름, 시각. 인터넷이 끊기면 이 기기에 보관했다가 다시 보냅니다.</p><button type="button" class="tk-link" data-tk-intro>안내 다시 보기</button><p class="tk-result" role="status" aria-live="polite" tabindex="-1"></p></form>', '<button type="button" class="btn line" data-tk-close>닫기</button><button type="submit" class="btn" form="tk-feedback-form">보내기</button>');
    if (!d) return;
    const form = d.box.querySelector('form'), send = d.box.querySelector('[type="submit"]'), result = d.box.querySelector('.tk-result');
    const text = form.elements.text;
    text.addEventListener('input', () => { d.box.querySelector('#tk-count').textContent = text.value.length + ' / 2000자'; });
    d.box.querySelector('[data-tk-intro]').addEventListener('click', () => {
      const draft = { text: text.value, name: form.elements.name.value, type: form.elements.type.value };
      d.close(); showIntro();
      // 안내 창을 닫은 뒤에도 작성 중인 의견을 되살릴 수 있도록 잠시 기억합니다.
      feedbackDraft = draft;
    });
    if (feedbackDraft) { text.value = feedbackDraft.text; form.elements.name.value = feedbackDraft.name; form.elements.type.value = feedbackDraft.type; d.box.querySelector('#tk-count').textContent = text.value.length + ' / 2000자'; }
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (send.disabled) return;
      send.disabled = true; send.textContent = '보내는 중…'; d.box.setAttribute('aria-busy', 'true');
      const r = await submitFeedback({ type: form.elements.type.value, text: text.value, name: form.elements.name.value });
      d.box.removeAttribute('aria-busy'); result.textContent = r.message;
      send.disabled = false; send.textContent = '보내기';
      if (r.ok) { text.value = ''; feedbackDraft = null; d.box.querySelector('#tk-count').textContent = '0 / 2000자'; }
      result.focus();
    });
  }
  let mounted = false, paletteBox = null, feedbackDraft = null;
  function updatePalette() {
    if (!paletteBox) return;
    paletteBox.querySelector('.tk-selected').textContent = '지금 고른 색: ' + selected.name + ' (' + selected.vars['--brand'].toUpperCase() + ')';
    paletteBox.querySelectorAll('[data-palette]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.palette === selected.id)));
  }
  function mount() {
    if (mounted || !document.body || document.readyState === 'loading') return;
    mounted = true;
    paletteBox = document.createElement('div'); paletteBox.className = 'tk-palette';
    paletteBox.innerHTML = '<button type="button" class="test-only tk-color-toggle" aria-expanded="false" aria-controls="tk-colors"><span aria-hidden="true">◉</span><span class="tk-color-label">색</span></button><section id="tk-colors" class="test-only tk-colors" aria-label="시험판 색 고르기" hidden><p class="tk-selected" aria-live="polite"></p><p class="tk-details">고른 색 이름을 팀장에게 알려 주세요.</p><div class="tk-swatches">' + palettes.map(p => '<button type="button" data-palette="' + p.id + '" aria-pressed="false"><i aria-hidden="true" style="--swatch:' + p.vars['--brand'] + '"></i><span>' + p.name + '<small>' + p.vars['--brand'].toUpperCase() + '</small></span></button>').join('') + '</div><button type="button" class="tk-link" data-tk-reset>기본으로</button><button type="button" class="tk-link" data-tk-palette-close>닫기</button><p class="tk-palette-status" role="status"></p></section>';
    updatePalette();
    const toggle = paletteBox.querySelector('.tk-color-toggle'), colors = paletteBox.querySelector('#tk-colors');
    toggle.setAttribute('aria-label', '시험용 색 고르기');
    const closeColors = () => { colors.hidden = true; toggle.setAttribute('aria-expanded', 'false'); };
    function placePalette() {
      const mobile = window.innerWidth <= 720;
      const host = document.querySelector(mobile ? '.hd-r' : '.hd-top .wrap') || document.body;
      if (paletteBox.parentNode !== host) {
        if (mobile && host !== document.body) host.insertBefore(paletteBox, host.firstChild);
        else host.append(paletteBox);
      }
      closeColors();
    }
    function positionColors() {
      const rect = toggle.getBoundingClientRect(), width = Math.min(340, window.innerWidth - 24);
      const top = Math.min(rect.bottom + 12, window.innerHeight - 12);
      colors.style.left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)) + 'px';
      colors.style.top = top + 'px';
      colors.style.maxHeight = Math.max(0, window.innerHeight - top - 12) + 'px';
    }
    placePalette();
    window.addEventListener('resize', placePalette);
    toggle.addEventListener('click', () => {
      if (colors.hidden) positionColors();
      colors.hidden = !colors.hidden; toggle.setAttribute('aria-expanded', String(!colors.hidden));
    });
    paletteBox.addEventListener('click', e => {
      const b = e.target.closest('[data-palette],[data-tk-reset]');
      if (b) { const saved = selectPalette(b.dataset.palette || 'default'); paletteBox.querySelector('.tk-palette-status').textContent = saved ? '' : '색을 이 기기에 저장하지 못했어요.'; }
      if (e.target.closest('[data-tk-palette-close]')) { closeColors(); toggle.focus(); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !colors.hidden) { e.preventDefault(); e.stopPropagation(); closeColors(); toggle.focus(); }
    });
    document.addEventListener('click', e => { if (!paletteBox.contains(e.target)) closeColors(); });
    const feedback = document.createElement('button'); feedback.type = 'button'; feedback.className = 'test-only tk-feedback';
    feedback.innerHTML = '<span class="ms" aria-hidden="true">chat_bubble</span><span>의견 보내기</span>';
    feedback.addEventListener('click', () => { closeColors(); showFeedback(); }); document.body.append(feedback);
    // 글쓰기 화면은 흐름 안에 두어 등록 버튼을 가리지 않습니다.
    if (/(?:^|\/)write\.html$/.test(location.pathname)) {
      feedback.classList.add('tk-inline-feedback'); (document.querySelector('#content') || document.body).append(feedback);
    }
    function focusChange() {
      const el = document.activeElement;
      const editing = !!(el && (el.matches('input,textarea,select') || el.isContentEditable));
      document.documentElement.classList.toggle('tk-editing', editing);
    }
    document.addEventListener('focusin', focusChange);
    document.addEventListener('focusout', () => setTimeout(focusChange, 0));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) retryPending(); });
    window.addEventListener('online', retryPending);
    retryPending();
    if (!read(KEYS.intro, false) && !document.querySelector('.ban-screen,.modal,dialog[open]')) showIntro();
  }
  window.Testkit = { palettes, selectPalette, submitFeedback, retryPending, pending, showIntro, showFeedback, mount };
  document.addEventListener('DOMContentLoaded', mount, { once: true });
  mount();
})();
