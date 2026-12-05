window.SITE_TEST = true;
/* 시험판에서만 싣습니다. head에서는 옛 설정을 지우고, 본문 끝에서는 도구를 연결합니다.
   실제 배포: 이 파일과 testkit.css (HTML의 두 script/link 참조 포함)를 뺍니다. */
(function () {
  'use strict';
  if (window.Testkit) { window.Testkit.mount(); return; }
  const FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbz8PHvJjg0r6W5FEhe1wbmphjOn0HNPo_kQQIeViMlWMUREH3xTJ5oQXk0YUxNSHPxn/exec'; // 팀장: Google Apps Script 웹앱 /exec 주소
  const KEYS = { intro: 'pdh_testkit_intro', feedback: 'pdh_testkit_feedback' };
  const TYPES = ['문제 신고', '의견 보내기', '기타'];
  const TYPE_HELP = {
    '문제 신고': { icon: 'report', description: '화면이 이상하거나 기능이 안 될 때', placeholder: '어느 화면에서 무엇을 눌렀더니 어떻게 됐는지 적어 주세요' },
    '의견 보내기': { icon: 'lightbulb', description: '이렇게 바뀌면 좋겠어요', placeholder: '어떻게 바뀌면 좋을지 적어 주세요' },
    '기타': { icon: 'more_horiz', description: '그 밖에 하고 싶은 말', placeholder: '하고 싶은 말을 편하게 적어 주세요' }
  };
  try { localStorage.removeItem('pdh_testkit_palette'); } catch (e) {}
  // 이전 시험 도구가 문서에 남긴 덮어쓰기만 지웁니다. 색은 home.css에서 정합니다.
  ['--brand', '--brand-rule', '--navy', '--navy-2', '--navy-50', '--navy-100', '--navy-ink',
    '--navy-rgb', '--navy-overlay-rgb', '--navy-scrim-rgb', '--navy-border', '--navy-accent',
    '--navy-on', '--navy-on-muted', '--navy-on-soft'].forEach(key => document.documentElement.style.removeProperty(key));
  function read(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } }
  // 예전 횟수 기록만 지우고 재전송할 의견과 중복 방지 정보는 남깁니다.
  const savedFeedback = read(KEYS.feedback, null);
  if (savedFeedback && Object.prototype.hasOwnProperty.call(savedFeedback, 'times')) {
    delete savedFeedback.times;
    write(KEYS.feedback, savedFeedback);
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  document.documentElement.classList.add('site-test');
  function state() {
    const s = read(KEYS.feedback, {}) || {};
    return { pending: Array.isArray(s.pending) ? s.pending : [], lastText: typeof s.lastText === 'string' ? s.lastText : '' };
  }
  const pending = () => state().pending;
  let sending = false, retrying = null;
  function normalize(text) { return text.trim().replace(/\s+/g, ' '); }
  function markDelivery(item, delivery) {
    const s = state(), saved = s.pending.find(p => p.id === item.id);
    if (saved) saved.delivery = delivery;
    write(KEYS.feedback, s);
  }
  async function dispatch(item) {
    // 오래된 대기열에서도 이름을 보내지 않고 같은 자료 형식을 사용합니다.
    const payload = {};
    ['id', 'type', 'text', 'email', 'page', 'screen', 'browser', 'version', 'account', 'time'].forEach(key => { payload[key] = item[key] || ''; });
    const oldTypes = { '버그 신고': '문제 신고', '화면 오류': '문제 신고', '기능 제안': '의견 보내기', '의견': '의견 보내기' };
    payload.type = oldTypes[payload.type] || payload.type;
    // Apps Script 웹앱은 text/plain POST 에 CORS 응답을 주므로 응답 JSON(ok:true)으로 접수를 확인합니다.
    const response = await fetch(FEEDBACK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
    if (response.type === 'opaque' || response.type === 'opaqueredirect') {
      markDelivery(item, 'unconfirmed');
      return { ok: false, status: 'unconfirmed', message: '보냈지만 접수 여부를 확인하지 못했습니다. 쓴 내용은 이 기기에 보관했어요. 다시 보내면 중복 접수될 수 있습니다.' };
    }
    if (!response.ok) {
      markDelivery(item, 'failed');
      return { ok: false, status: 'failed', message: '의견을 보내지 못했습니다. 쓴 내용은 그대로 두었어요. 다시 보내기를 눌러 주세요.' };
    }
    let reply;
    try { reply = await response.json(); } catch (e) {
      markDelivery(item, 'unconfirmed');
      return { ok: false, status: 'unconfirmed', message: '보냈지만 접수 여부를 확인하지 못했습니다. 쓴 내용은 이 기기에 보관했어요.' };
    }
    if (!reply || reply.ok !== true) {
      markDelivery(item, 'failed');
      return { ok: false, status: 'failed', message: '의견이 저장되지 않았습니다. 쓴 내용은 그대로 두었어요. 다시 보내기를 눌러 주세요.' };
    }
    const s = state(); s.pending = s.pending.filter(p => p.id !== item.id);
    const removed = write(KEYS.feedback, s);
    return { ok: true, status: 'sent', message: removed ? '보냈습니다. 고맙습니다!' : '접수되었습니다. 이 기기의 보관 기록은 지우지 못했습니다.' };
  }
  function retryPending() {
    if (!FEEDBACK_URL) return Promise.resolve();
    if (retrying) return retrying;
    if (sending) return Promise.resolve();
    retrying = (async () => {
      // 한 접속에서 최대 세 건씩 순서대로 보냅니다. 실패한 건은 다음 접속까지 보관합니다.
      for (const item of pending().filter(p => p.delivery !== 'unconfirmed').slice(0, 3)) {
        try { if (!(await dispatch(item)).ok) break; } catch (e) { markDelivery(item, 'failed'); break; }
      }
    })().finally(() => { retrying = null; });
    return retrying;
  }
  async function submitFeedback(values) {
    const error = (message, field) => ({ ok: false, message, field });
    if (sending) return error('보내는 중입니다. 잠시 기다려 주세요.');
    const text = String(values.text || '').trim();
    const email = String(values.email || '');
    if (!TYPES.includes(values.type)) return error('의견 종류를 골라 주세요.');
    if (text.length < 5) return error('내용을 5자 이상 적어 주세요.');
    if (text.length > 2000) return error('내용은 2000자까지 적을 수 있습니다.');
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))) return error('이메일 주소를 다시 확인해 주세요. @와 그 뒤의 점까지 적어 주세요.', 'email');
    sending = true;
    try {
      // 자동 재전송과 수동 전송이 같은 항목을 동시에 보내지 않도록 기다립니다.
      if (retrying) await retrying;
      const s = state(), now = Date.now();
      const retry = s.pending.find(p => p.delivery && p.type === values.type && normalize(p.text) === normalize(text) && (p.email || '') === email);
      if (!retry && s.lastText === normalize(text)) return error('바로 앞에 보낸 내용과 같습니다. 다른 내용을 적어 주세요.');
      if (!retry && s.pending.length >= 30) return error('보관한 의견이 많습니다. 받는 곳이 연결된 뒤 다시 보내 주세요.');
      let me = null; try { me = window.Store && window.Store.me(); } catch (e) {}
      const item = retry || { id: now.toString(36) + '-' + Math.random().toString(36).slice(2, 10), type: values.type, text,
        email, page: location.href,
        screen: window.innerWidth + ' × ' + window.innerHeight, browser: navigator.userAgent,
        version: typeof APP_VERSION === 'undefined' ? '' : APP_VERSION,
        account: me ? String(me.name || '').slice(0, 40) : '', time: new Date(now).toISOString() };
      if (!retry) s.pending.push(item);
      s.lastText = normalize(text);
      if (!write(KEYS.feedback, s)) return error('이 기기에 저장하지 못했습니다. 저장 공간을 확인한 뒤 다시 보내 주세요.');
      if (!FEEDBACK_URL) return { ok: true, status: 'queued', message: '아직 받는 곳이 연결되지 않았습니다. 의견은 이 기기에 보관했어요. 연결되면 다음 접속 때 다시 보냅니다.' };
      try {
        return await dispatch(item);
      } catch (e) { markDelivery(item, 'failed'); return { ok: false, status: 'queued', message: '인터넷 연결이 어려워 이 기기에 보관했어요. 다음 접속 때 다시 보냅니다. 지금 다시 보내기를 눌러도 됩니다.' }; }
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
      // 입력 중 숨긴 단추도 Escape로 창을 닫은 즉시 다시 포커스할 수 있게 합니다.
      document.documentElement.classList.remove('tk-editing');
      if (prev && prev.isConnected && prev.focus) prev.focus();
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      if (e.key === 'Tab') {
        const nodes = Array.from(box.querySelectorAll('button:not(:disabled),input:not(:disabled):not([tabindex="-1"]),textarea:not(:disabled),a[href]'));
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
    const d = dialog('시험판 안내', '<div class="modal-body"><p>이 홈페이지는 아직 시험판입니다.</p><div class="test-only tk-example"><b>시험 도구 예시</b></div><p>노란 점선 상자는 시험판에서만 쓰는 도구입니다. 실제 홈페이지에서는 나오지 않아요.</p><p>여기서 쓴 글과 가입 정보는 이 기기에만 저장됩니다. <strong>실제 비밀번호를 쓰지 마세요.</strong></p><p>오른쪽 아래 <strong>편지 모양 단추</strong>를 눌러 불편한 점이나 바라는 점을 알려 주세요.</p></div>', '<button type="button" class="btn" data-tk-confirm>확인했어요</button>');
    if (!d) return;
    d.box.querySelector('[data-tk-confirm]').addEventListener('click', () => { write(KEYS.intro, true); d.close(); });
  }
  function showFeedback(draft) {
    draft = draft || feedbackDraft || {};
    const d = dialog('무엇을 보내실까요?', '<div class="tk-types">' + TYPES.map(type => '<button type="button" class="tk-type-choice" data-tk-type="' + type + '"><span class="ms" aria-hidden="true">' + TYPE_HELP[type].icon + '</span><span><b>' + type + '</b><small>' + TYPE_HELP[type].description + '</small></span></button>').join('') + '</div>', '<button type="button" class="btn line" data-tk-close>닫기</button>');
    if (!d) return;
    d.box.querySelectorAll('[data-tk-type]').forEach(button => button.addEventListener('click', () => {
      d.close(); showWriting(button.dataset.tkType, draft);
    }));
  }
  function showWriting(type, draft) {
    const help = TYPE_HELP[type];
    const d = dialog('의견 쓰기', '<form id="tk-feedback-form" novalidate><div class="tk-chosen"><b><span class="ms" aria-hidden="true">' + help.icon + '</span>' + type + '</b><button type="button" class="tk-link" data-tk-change-type>종류 바꾸기</button></div><div class="test-only tk-note"><p>실제 이름·전화번호·비밀번호를 내용에 쓰지 마세요.</p></div><label class="tk-field">내용 (5자 이상, 2000자까지)<textarea name="text" rows="5" maxlength="2000" minlength="5" required aria-describedby="tk-text-help tk-count"></textarea></label><p id="tk-text-help" class="tk-help">' + help.placeholder + '</p><p id="tk-count" class="tk-count">0 / 2000자</p><label class="tk-field">답변 받을 이메일 (선택)<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="254" aria-describedby="tk-email-help tk-email-error"></label><p id="tk-email-help" class="tk-help">답변이 필요할 때만 적어 주세요. 답변 드릴 때만 쓰고 사이트에 보이지 않아요.</p><p id="tk-email-error" class="tk-error" aria-live="polite"></p><p class="tk-details">함께 보내는 정보: 지금 페이지 주소, 화면 크기, 브라우저, 앱 버전, 로그인한 시험 계정 이름, 시각. 인터넷이 끊기면 이 기기에 보관했다가 다시 보냅니다.</p><button type="button" class="tk-link" data-tk-intro>안내 다시 보기</button><p class="tk-result" role="status" aria-live="polite" tabindex="-1"></p></form>', '<button type="button" class="btn line" data-tk-close>닫기</button><button type="submit" class="btn" form="tk-feedback-form">보내기</button>');
    if (!d) return;
    const form = d.box.querySelector('form'), send = d.box.querySelector('[type="submit"]'), result = d.box.querySelector('.tk-result');
    const text = form.elements.text, email = form.elements.email, emailError = d.box.querySelector('#tk-email-error');
    const count = () => { d.box.querySelector('#tk-count').textContent = text.value.length + ' / 2000자'; };
    text.value = draft.text || ''; email.value = draft.email || ''; count();
    text.addEventListener('input', count);
    email.addEventListener('input', () => { emailError.textContent = ''; email.removeAttribute('aria-invalid'); });
    d.box.querySelector('[data-tk-change-type]').addEventListener('click', () => {
      if (send.disabled) return;
      const nextDraft = { text: text.value, email: email.value };
      d.close(); showFeedback(nextDraft);
    });
    d.box.querySelector('[data-tk-intro]').addEventListener('click', () => {
      if (send.disabled) return;
      // 안내를 볼 때는 내용만 기억하고 이메일은 남기지 않습니다.
      feedbackDraft = { text: text.value };
      d.close(); showIntro();
    });
    feedbackDraft = null;
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (send.disabled) return;
      send.disabled = true; send.textContent = '보내는 중…'; d.box.setAttribute('aria-busy', 'true');
      const r = await submitFeedback({ type, text: text.value, email: email.value });
      d.box.removeAttribute('aria-busy'); result.textContent = r.field === 'email' ? '' : r.message;
      send.disabled = false; send.textContent = !r.ok && r.status ? '다시 보내기' : '보내기';
      if (r.field === 'email') { emailError.textContent = r.message; email.setAttribute('aria-invalid', 'true'); email.focus(); return; }
      if (r.ok) { text.value = ''; email.value = ''; emailError.textContent = ''; email.removeAttribute('aria-invalid'); feedbackDraft = null; count(); }
      result.focus();
    });
  }
  let mounted = false, feedbackDraft = null;
  function mount() {
    if (mounted || !document.body || document.readyState === 'loading') return;
    mounted = true;
    const feedback = document.createElement('button'); feedback.type = 'button'; feedback.className = 'test-only tk-feedback';
    feedback.innerHTML = '<span class="ms" aria-hidden="true">mail</span>';
    feedback.setAttribute('aria-label', '의견 보내기 (시험판 전용)'); feedback.title = '의견 보내기 (시험판 전용)';
    feedback.addEventListener('click', () => showFeedback()); document.body.append(feedback);
    // 글쓰기 화면은 흐름 안에 두어 등록 버튼을 가리지 않습니다.
    if (/(?:^|\/)write\.html$/.test(location.pathname)) {
      feedback.innerHTML += '<span>의견 보내기</span>';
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
  window.Testkit = { submitFeedback, retryPending, pending, showIntro, showFeedback, mount };
  document.addEventListener('DOMContentLoaded', mount, { once: true });
  mount();
})();
