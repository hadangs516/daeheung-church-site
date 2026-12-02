/* ============================================================
   시험용 저장소 (이 브라우저의 localStorage에만 저장)
   - 정식판에서는 이 파일의 함수들을 서버(Cloudflare) API 호출로 바꾸면 됩니다.
   - 화면 코드(site.js, member.js)는 Store.* 만 부릅니다.
   - 비밀번호는 평문으로 저장하지 않고 SHA-256 + salt 해시로 저장합니다.
   ============================================================ */
(function () {
  const K = { users: 'pdh_users', session: 'pdh_session', posts: 'pdh_posts', comments: 'pdh_comments', admin: 'pdh_admin', guest: 'pdh_guest', leaders: 'pdh_leaders', prefs: 'pdh_prefs' };
  Object.assign(K, { notifs: 'pdh_notifs', nprefs: 'pdh_notif_prefs', reports: 'pdh_reports', appeals: 'pdh_appeals' });
  Object.assign(K, { adminlog: 'pdh_adminlog', pins: 'pdh_pins', lastvisit: 'pdh_lastvisit', events: 'pdh_events' });
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); };

  // 관리 행위가 저장된 뒤에만 기록한다. 원본은 시간순, 화면은 최신순.
  function logAdmin(type, target, detail) {
    if (!isAdmin()) return;
    const m = me(), list = read(K.adminlog, []);
    list.push({ at: Date.now(), by: m.id, byName: m.name, type, target: String(target || ''), detail: String(detail || '') });
    write(K.adminlog, list.slice(-500));
  }
  const adminLogs = () => isAdmin() ? read(K.adminlog, []).slice().reverse() : [];

  /* ---------- 해시 ---------- */
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function hashPw(pw, salt) {
    if (!(window.crypto && crypto.subtle)) throw new Error('이 주소에서는 비밀번호 보호 기능을 쓸 수 없습니다. localhost 또는 https 주소로 열어 주세요.');
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pw)));
  }
  const makeSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));

  /* ---------- 회원 ---------- */
  // 예전 데이터의 문자열 교구·상태 없는 교구도 신청으로 복원한다.
  // 이전에는 상태가 없으면 승인 큐에서 빠지고, 화면에서는 승인된 것처럼 보였다.
  const users = () => read(K.users, []).map(u => {
    if (typeof u.parish === 'string') u.parish = { id: u.parish };
    if (u.parish && !['pending', 'approved', 'rejected'].includes(u.parish.status)) u.parish.status = 'pending';
    return u;
  });
  const saveUsers = u => write(K.users, u);
  const me = () => { const s = read(K.session, null); return s ? (users().find(u => u.id === s.id) || null) : null; };
  const SENS = ['name', 'rank', 'birth', 'phone'];   // 바꾸면 교회 승인이 필요한 신상 항목
  const SENS_LABEL = { name: '이름', rank: '직분', birth: '생년월일', phone: '연락처' };

  const requiredConsents = ['age', 'terms', 'privacy', 'sensitive'];
  const consentVersions = { terms: '[시행일]', privacy: '[시행일]' };
  const hasRequiredConsents = choices => requiredConsents.every(key => choices?.[key] === true);
  function signupBirthError(birth) {
    const now = new Date(), [y, m, d] = String(birth).split('-').map(Number);
    const date = new Date(y, m - 1, d);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || y < 1850 || date.getFullYear() !== y ||
        date.getMonth() !== m - 1 || date.getDate() !== d || date > now)
      return '생년월일을 숫자로 입력해 주세요. (예: 1951년 4월 1일)';
    if (new Date(y + 14, m - 1, d) > now)
      return `이 홈페이지는 만 14세 미만의 가입을 받지 않습니다. 어린이·청소년부 소식은 담당 선생님이나 관리자가 올립니다. 궁금한 점은 교회(${CHURCH.phone})로 문의해 주세요.`;
    return '';
  }

  async function signup(f) {
    const birthError = signupBirthError(f.birth);
    if (birthError) return { ok: false, field: 'birth', error: birthError };
    if (!hasRequiredConsents(f.consent)) return { ok: false, field: 'consent', error: '필수 항목에 모두 동의해 주세요.' };
    const consent = { age: true, terms: true, privacy: true, sensitive: true, phone: f.consent.phone === true,
      at: new Date().toISOString(), versions: { ...consentVersions } };
    const salt = makeSalt(), hash = await hashPw(f.password, salt);
    const list = users();
    if (list.some(u => u.username.toLowerCase() === f.username.toLowerCase())) return { ok: false, field: 'username', error: '이미 사용 중인 아이디입니다.' };
    const u = { id: 'm' + uid(), username: f.username, salt, hash, consent,
      name: f.name, rank: f.rank, birth: f.birth, phone: consent.phone ? f.phone || '' : '', bio: (f.bio || '').trim().slice(0, 200), photo: '', pending: null, createdAt: Date.now(),
      status: 'pending', groups: [], parish: null, privacy: Object.assign({}, PRIV_DEFAULT) };   // status: 홈페이지 가입 승인(관리자)
    const news = applyAffil(u, f.groups || [], f.parish || '');
    list.push(u);
    if (!saveUsers(list)) return { ok: false, error: '저장 공간이 가득 찼습니다.' };
    write(K.session, { id: u.id });
    sendNotif({ to: 'admin', type: 'signup', text: '새 가입 신청이 있어요: ' + u.name + '님', link: 'mypage.html#admin/signup' });
    notifyAffil(u, news);
    return { ok: true, user: u };
  }
  async function login(username, pw) {
    const u = users().find(x => x.username.toLowerCase() === username.toLowerCase());
    if (!u || (await hashPw(pw, u.salt)) !== u.hash) return { ok: false, error: '아이디 또는 비밀번호가 맞지 않습니다.' };
    write(K.session, { id: u.id });
    return { ok: true, user: u };
  }
  const usernameTaken = n => users().some(u => u.username.toLowerCase() === String(n).toLowerCase());
  const logout = () => { try { localStorage.removeItem(K.session); } catch (e) {} };

  /* 프로필 저장: 사진·자기소개는 바로 반영, 신상 항목은 승인 대기(pending)로 */
  function updateProfile(patch) {
    const list = users(), u = list.find(x => x.id === (me() || {}).id); if (!u) return { ok: false, error: '로그인이 필요합니다.' };
    if ('bio' in patch) u.bio = patch.bio;
    if ('photo' in patch) u.photo = patch.photo;
    const news = ('groups' in patch || 'parish' in patch) ? applyAffil(u, 'groups' in patch ? patch.groups : u.groups, 'parish' in patch ? patch.parish : (u.parish && u.parish.id) || '') : [];
    const pend = Object.assign({}, u.pending || {}), oldAt = pend.at, oldWarned = pend.warned; delete pend.at; delete pend.warned;
    const before = JSON.stringify(pend);
    SENS.forEach(k => { if (k in patch) { if (patch[k] !== u[k]) pend[k] = patch[k]; else delete pend[k]; } });
    const keys = Object.keys(pend), diff = JSON.stringify(pend) !== before ? keys : [];
    // 신청 시각: 신청 내용이 바뀐 때만 새로 센다(자기소개만 고쳐도 7일 시계가 다시 시작되지 않게). warned = 7일 문의 알림을 이미 보냄
    u.pending = keys.length ? Object.assign(pend, diff.length || !oldAt ? { at: Date.now() } : oldWarned ? { at: oldAt, warned: true } : { at: oldAt }) : null;
    if (!saveUsers(list)) return { ok: false, error: '저장 공간이 가득 찼습니다. 사진을 줄이거나 예전 글을 지워 주세요.' };
    if (diff.length) sendNotif({ to: 'admin', type: 'signup', text: u.name + '님이 정보 변경을 요청했어요', link: 'mypage.html#admin/profile' });
    notifyAffil(u, news);
    return { ok: true, pending: !!u.pending, changed: diff };
  }
  const cancelPending = () => { const list = users(), u = list.find(x => x.id === (me() || {}).id); if (u) { u.pending = null; saveUsers(list); } };
  async function changePassword(cur, next) {
    const list = users(), u = list.find(x => x.id === (me() || {}).id); if (!u) return { ok: false, error: '로그인이 필요합니다.' };
    if ((await hashPw(cur, u.salt)) !== u.hash) return { ok: false, field: 'cur', error: '현재 비밀번호가 맞지 않습니다.' };
    u.salt = makeSalt(); u.hash = await hashPw(next, u.salt);
    if (!saveUsers(list)) return { ok: false, error: '비밀번호를 저장하지 못했습니다.' };
    logout(); return { ok: true };
  }
  async function verifyPassword(password) {
    const m = me();
    return !!m && typeof password === 'string' && (await hashPw(password, m.salt)) === m.hash;
  }
  async function withdraw(opt = {}) {          // 비밀번호를 다시 확인한 뒤 탈퇴
    const m = me(); if (!m) return { ok: false, error: '로그인이 필요합니다.' };
    if (!(await verifyPassword(opt.password))) return { ok: false, field: 'password', error: '비밀번호가 맞지 않습니다' };
    if (!saveUsers(users().filter(u => u.id !== m.id))) return { ok: false, error: '탈퇴 정보를 저장하지 못했습니다.' };
    if (opt && opt.deleteContent) {
      write(K.posts, read(K.posts, []).filter(p => p.owner !== m.id));
      write(K.comments, read(K.comments, []).filter(c => c.owner !== m.id));
    }
    write(K.notifs, read(K.notifs, []).filter(n => n.to !== m.id));
    const L = leaders(); ['groups', 'parishes'].forEach(k => Object.keys(L[k]).forEach(i => { L[k][i] = L[k][i].filter(x => x !== m.id); })); write(K.leaders, L);
    logout(); return { ok: true };
  }
  function resetAll() { Object.values(K).forEach(k => { try { localStorage.removeItem(k); } catch (e) {} }); }

  /* ---------- 시험용 관리자 모드 ---------- */
  const isAdmin = () => !!me() && !activeBan() && read(K.admin, '0') === '1';
  const setAdmin = on => { try { localStorage.setItem(K.admin, on ? '"1"' : '"0"'); } catch (e) {} };
  const pendingList = () => users().filter(u => u.pending).map(u => ({ id: u.id, name: u.name, username: u.username, pending: u.pending, before: u }));
  function resolvePending(id, ok) {
    if (!isAdmin()) return false;
    const list = users(), u = list.find(x => x.id === id); if (!u || !u.pending) return;
    if (ok) SENS.forEach(k => { if (k in u.pending && k !== 'at') u[k] = u.pending[k]; });
    const fields = SENS.filter(k => k in u.pending).map(k => SENS_LABEL[k]).join('·');
    u.pending = null; if (!saveUsers(list)) return false;
    logAdmin('approval', u.name, '정보 변경 ' + (ok ? '승인' : '반려') + ': ' + fields);
    sendNotif({ to: u.id, type: 'approval', text: ok ? '정보 변경이 승인되었어요' : '정보 변경 요청이 반영되지 않았어요. 교회에 문의해 주세요', link: 'mypage.html' });
  }

  /* ---------- v3-A 회원 확장: 직분·소속·교구·공개 범위·가입 승인·부서 대표 ---------- */
  const sendNotif = o => { try { if (window.Store && window.Store.notify) window.Store.notify(o); } catch (e) {} };   // B가 만드는 알림. 없으면 건너뜀
  const EDU = ['infant', 'kinder', 'elem1', 'elem2', 'youth'];
  const GROUP_NAMES = { infant: '유아부', kinder: '유치부', elem1: '초등1부', elem2: '초등2부', youth: '중고등부', young1: '청년1부', young2: '청년2부', young3: '청년3부',
    choir1: '시온찬양대', choir2: '호산나찬양대', praise: '찬양팀', newcomer: '새가족부', media: '방송부' };
  for (let i = 1; i <= 5; i++) { GROUP_NAMES['men' + i] = '제' + i + '남전도회'; GROUP_NAMES['women' + i] = '제' + i + '여전도회'; }
  const PARISHES = Array.from({ length: 8 }, (_, i) => ({ id: 'p' + (i + 1), name: (i + 1) + '교구' }));
  const parishName = id => { const p = PARISHES.find(x => x.id === id); return p ? p.name : ''; };
  const groupName = id => GROUP_NAMES[id] || id;
  const groupText = g => groupName(g.id) + (g.role === 'teacher' ? ' 교사' : '');   // 학생은 부서 이름만
  const PRIV_FIELDS = [['position', '직분'], ['groups', '소속'], ['parish', '교구'], ['birth', '생년월일'], ['phone', '연락처'], ['bio', '자기소개'], ['posts', '내가 쓴 글']];
  const PRIV_DEFAULT = { position: 'all', groups: 'all', parish: 'members', birth: 'none', phone: 'none', bio: 'all', posts: 'all' };
  const PRIV_LABEL = { all: '전체 공개', members: '로그인 회원만', none: '비공개' };
  const leaders = () => { const L = read(K.leaders, null) || {}; return { groups: L.groups || {}, parishes: L.parishes || {} }; };
  const leaderIds = (kind, id) => (leaders()[kind === 'group' ? 'groups' : 'parishes'][id] || []);
  function setLeader(kind, id, uidv, on) {
    if (!isAdmin()) return false;
    const L = leaders(), k = kind === 'group' ? 'groups' : 'parishes', s = new Set(L[k][id] || []);
    if (s.has(uidv) === !!on) return true;
    on ? s.add(uidv) : s.delete(uidv); L[k][id] = [...s];
    if (!write(K.leaders, L)) return false;
    logAdmin('other', userCard(uidv)?.name || uidv, (kind === 'group' ? groupName(id) : parishName(id)) + ' 대표 ' + (on ? '지정' : '해제'));
    return true;
  }
  const leaderOf = uidv => { const L = leaders(), pick = o => Object.keys(o).filter(i => o[i].includes(uidv)); return { groups: pick(L.groups), parishes: pick(L.parishes) }; };
  const isLeader = () => { const m = me(); if (!m) return false; const l = leaderOf(m.id); return !!(l.groups.length || l.parishes.length); };

  /* 선택한 소속·교구를 회원에게 반영. 이미 승인된 것은 그대로, 새로 고른 것은 '대기'. 새로 대기가 된 항목 목록을 돌려줌 */
  function applyAffil(u, groups, parishId) {
    parishId = typeof parishId === 'object' ? (parishId && parishId.id) || '' : String(parishId || '');
    const old = u.groups || [], news = [];
    u.groups = (groups || []).map(g => {
      const had = old.find(o => o.id === g.id && o.role === g.role);
      if (had) return had;
      const auto = leaderIds('group', g.id).includes(u.id);       // 본인이 그 부서 대표면 바로 승인
      const n = { id: g.id, role: g.role || 'member', status: auto ? 'approved' : 'pending' }; if (!auto) { n.at = Date.now(); news.push({ kind: 'group', id: g.id }); } return n;
    });
    if (parishId) {
      if (!(u.parish && u.parish.id === parishId)) {
        const auto = leaderIds('parish', parishId).includes(u.id);
        u.parish = { id: parishId, status: auto ? 'approved' : 'pending' }; if (!auto) { u.parish.at = Date.now(); news.push({ kind: 'parish', id: parishId }); }
      }
    } else u.parish = null;
    return news;
  }
  /* 새 소속·교구 신청 → 그 부서 대표(없으면 관리자)에게 알림 */
  function notifyAffil(u, news) {
    (news || []).forEach(n => {
      const ids = leaderIds(n.kind, n.id), name = n.kind === 'group' ? groupName(n.id) : parishName(n.id);
      const text = u.name + '님이 ' + (n.kind === 'group' ? name + ' 소속을' : name + '를') + ' 신청했어요. 확인해 주세요';
      if (ids.length) ids.forEach(t => sendNotif({ to: t, type: 'group', text, link: 'mypage.html#admin/affil' })); else sendNotif({ to: 'admin', type: 'group', text, link: 'mypage.html#admin/affil' });
    });
  }
  /* 내가 승인할 수 있는 소속·교구 신청 (대표는 자기 부서, 관리자 모드는 전부) */
  function affilQueue() {
    const m = me(); if (!m) return [];
    const mine = leaderOf(m.id), all = isAdmin(), out = [];
    users().forEach(u => {
      (u.groups || []).forEach(g => { if (g.status === 'pending' && (all || mine.groups.includes(g.id))) out.push({ uid: u.id, name: u.name, kind: 'group', id: g.id, role: g.role, label: groupText(g) }); });
      if (u.parish && u.parish.status === 'pending' && (all || mine.parishes.includes(u.parish.id))) out.push({ uid: u.id, name: u.name, kind: 'parish', id: u.parish.id, label: parishName(u.parish.id) });
    });
    return out;
  }
  function resolveAffil(uidv, kind, id, role, ok) {
    const m = me(); if (!m) return false;
    const mine = leaderOf(m.id); if (!(isAdmin() || mine[kind === 'group' ? 'groups' : 'parishes'].includes(id))) return false;
    const list = users(), u = list.find(x => x.id === uidv); if (!u) return false;
    const st = ok ? 'approved' : 'rejected';
    if (kind === 'group') { const g = (u.groups || []).find(x => x.id === id && x.role === role); if (!g) return false; g.status = st; }
    else { if (!u.parish || u.parish.id !== id) return false; u.parish.status = st; }
    if (!saveUsers(list)) return false;
    const name = kind === 'group' ? groupName(id) : parishName(id);
    logAdmin('approval', u.name, name + ' ' + (ok ? '승인' : '반려'));
    sendNotif({ to: u.id, type: 'group', text: (kind === 'group' ? name + ' 소속' : name) + (ok ? '이 승인되었어요' : ' 신청이 반영되지 않았어요. 담당자에게 문의해 주세요'), link: 'mypage.html' });
    return true;
  }
  /* 홈페이지 가입 승인(전체 관리자) */
  const signupList = () => users().filter(u => u.status === 'pending').map(u => ({ id: u.id, name: u.name, username: u.username, rank: u.rank, createdAt: u.createdAt }));
  function resolveSignup(id, ok) {
    if (!isAdmin()) return false;
    const list = users(), u = list.find(x => x.id === id); if (!u || u.status !== 'pending') return;
    u.status = ok ? 'approved' : 'rejected'; if (!saveUsers(list)) return false;
    logAdmin('approval', u.name, '가입 ' + (ok ? '승인' : '반려'));
    sendNotif({ to: u.id, type: 'approval', text: ok ? '가입이 승인되었어요. 환영합니다!' : '가입 승인이 아직 되지 않았어요. 교회에 문의해 주세요', link: 'mypage.html' });
  }
  const statusOf = u => (u && u.status) || 'approved';        // 예전 회원(필드 없음)은 승인됨으로 본다
  const privOf = u => Object.assign({}, PRIV_DEFAULT, (u && u.privacy) || {});
  function setPrivacy(key, level) {
    const list = users(), u = list.find(x => x.id === (me() || {}).id); if (!u || !PRIV_LABEL[level] || !PRIV_FIELDS.some(f => f[0] === key)) return false;
    u.privacy = Object.assign(privOf(u), { [key]: level }); return saveUsers(list);
  }
  /* 글·댓글 곁에 붙는 작은 카드. 없는 회원은 null. 시험 글 작성자는 id 를 'demo:이름' 으로 쓴다 */
  function userCard(id) {
    if (!id) return null; const s = String(id);
    if (s.indexOf('demo:') === 0) return { id: s, name: s.slice(5), avatar: null };
    const u = users().find(x => x.id === s); return u ? { id: u.id, name: u.name, avatar: u.photo || null } : null;
  }
  /* 공개 프로필: 보는 사람(본인 / 로그인 회원 / 비로그인)에 맞게 공개 범위를 적용해서 돌려줌 */
  function profileOf(id) {
    const c = userCard(id); if (!c) return null;
    const viewer = me(), self = !!viewer && viewer.id === c.id, lvl = self ? 'self' : viewer ? 'members' : 'all';
    const can = k => self || (lvl === 'members' ? ['all', 'members'] : ['all']).includes(privOf(users().find(x => x.id === c.id) || {})[k]);
    const out = { id: c.id, name: c.name, avatar: c.avatar, self, demo: String(id).indexOf('demo:') === 0, fields: {}, hidden: [] };
    let u = users().find(x => x.id === c.id);
    if (!u) {                                                      // 가짜(시험) 작성자 — 이름으로 정해진 가짜 정보
      const h = [...c.name].reduce((a, ch) => a + ch.charCodeAt(0), 0);
      u = { rank: RANKS[h % RANKS.length], bio: '함께 예배드리는 교우입니다. 잘 부탁드립니다.', groups: [{ id: ['youth', 'men1', 'women2', 'choir1', 'young1'][h % 5], role: 'member', status: 'approved' }], parish: { id: 'p' + (h % 8 + 1), status: 'approved' }, birth: '', phone: '' };
      out.fields = { position: u.rank, groups: u.groups.map(groupText), parish: parishName(u.parish.id), bio: u.bio }; return out;
    }
    const vis = g => self || g.status === 'approved';
    const affilSuffix = g => g.status === 'rejected' ? ' (승인 안 됨)' : g.status !== 'approved' ? ' (승인 대기)' : '';
    const val = { position: u.rank || '', groups: (u.groups || []).filter(vis).map(g => groupText(g) + affilSuffix(g)), parish: u.parish && vis(u.parish) ? parishName(u.parish.id) + affilSuffix(u.parish) : '', birth: u.birth || '', phone: u.phone || '', bio: u.bio || '' };
    PRIV_FIELDS.forEach(([k]) => { if (k === 'posts') return; if (can(k)) { if (val[k] && val[k].length !== 0) out.fields[k] = val[k]; } else out.hidden.push(k); });
    out.posts = { level: privOf(u).posts, visible: canSeeUserPosts(c.id) };            // 프로필의 '쓴 글' 목록 공개 여부
    if (!self && isAdmin()) { const b = activeBan(u); out.sanction = { banned: !!b, text: b ? writeError(u) : '' }; }   // 관리자에게만: 이용 제재 버튼용
    if (self) out.privacy = privOf(u);
    out.needLogin = !viewer && PRIV_FIELDS.some(([k]) => privOf(u)[k] === 'members' && val[k] && val[k].length !== 0);   // 로그인하면 더 볼 수 있는 항목이 있는지
    return out;
  }
  /* 내가 쓴 글 공개 범위(설정 > 공개 범위 > 내가 쓴 글): 본인과 관리자는 항상, 나머지는 all=누구나 / members=로그인 회원 / none=아무도 */
  function canSeeUserPosts(id) {
    const m = me(); if (m && m.id === id) return true;
    if (isAdmin()) return true;
    const u = users().find(x => x.id === id); if (!u) return false;
    const lv = privOf(u).posts;
    return lv === 'all' || (lv === 'members' && !!m);
  }
  /* 프로필 '쓴 글' 목록: 최근 글부터. 익명·숨긴 글·내가 볼 권한 없는 글은 뺀다. limit 이 있으면 그 개수까지 */
  const postsOfUser = (id, limit) => {
    if (!canSeeUserPosts(id)) return [];
    const list = rawPosts().filter(p => p.owner === id && !p.anon && !p.hidden && canSeePost(p)).sort((a, b) => b.at - a.at);
    return limit > 0 ? list.slice(0, limit) : list;
  };
  const prefs = () => Object.assign({ bigText: false }, read(K.prefs, {}));
  const setPref = (k, v) => { const p = prefs(); p[k] = v; write(K.prefs, p); };
  const allMembers = () => isAdmin() ? users().map(u => ({ id: u.id, name: u.name, username: u.username, rank: u.rank, status: statusOf(u), ban: u.ban || null })) : [];
  const activeBan = (u = me()) => u && u.ban && (u.ban.until === null || u.ban.until > Date.now()) ? u.ban : null;
  function writeError(u = me()) {
    const b = activeBan(u); if (!b) return '';
    const d = b.until === null ? '영구' : (() => { const t = new Date(b.until); return t.getFullYear() + '.' + pad(t.getMonth() + 1) + '.' + pad(t.getDate()) + '까지'; })();
    return '이용이 제한된 계정입니다 (사유: ' + b.reason + ' · ' + d + ')';
  }
  function sanctionUser(id, days, reason) {
    if (!isAdmin()) return { ok: false, error: '관리자만 제재할 수 있습니다.' };
    if (id === me().id) return { ok: false, error: '자기 자신은 제재할 수 없습니다.' };
    reason = String(reason || '').trim();
    if (!reason || reason.length > 500) return { ok: false, error: '제재 사유를 1~500자로 입력해 주세요.' };
    if (days !== null && (!Number.isInteger(days) || days < 1 || days > 3650)) return { ok: false, error: '기간은 1~3650일로 입력해 주세요.' };
    const list = users(), u = list.find(x => x.id === id); if (!u) return { ok: false, error: '회원을 찾을 수 없습니다.' };
    u.ban = { until: days === null ? null : Date.now() + days * 86400000, reason, at: Date.now(), by: me().id };
    if (!saveUsers(list)) return { ok: false, error: '제재를 저장하지 못했습니다.' };
    logAdmin('sanction', u.name, '이용 제재 (' + (days === null ? '영구' : days + '일') + '): ' + reason);
    notify({ to: u.id, type: 'sanction', text: writeError(u), link: 'mypage.html#info' });
    return { ok: true };
  }
  function liftSanction(id) {
    if (!isAdmin()) return { ok: false, error: '관리자만 해제할 수 있습니다.' };
    const list = users(), u = list.find(x => x.id === id); if (!u) return { ok: false, error: '회원을 찾을 수 없습니다.' };
    delete u.ban;
    if (!saveUsers(list)) return { ok: false, error: '해제 정보를 저장하지 못했습니다.' };
    logAdmin('sanction', u.name, '이용 제재 해제');
    notify({ to: u.id, type: 'sanction', text: '이용 제재가 해제되었습니다. 다시 글과 댓글을 쓸 수 있습니다.', link: 'mypage.html#info' });
    return { ok: true };
  }
  /* 제재 대상 찾기 — 관리자만(아니면 null). 신고·글·댓글 곁의 '이용 제재' 버튼이 누구를 제재할지 알려 준다.
     kind: 'member'(제재 가능, id·name·banned) / 'self'(관리자 본인) / 'guest'(게스트 글) / 'gone'(탈퇴한 회원) / 'demo'(시안 샘플 글) / 'none' */
  function ownerTarget(owner) {
    if (!owner) return { kind: 'none' };
    const s = String(owner);
    if (s.indexOf('demo:') === 0) return { kind: 'demo', name: s.slice(5) };
    const u = users().find(x => x.id === s), m = me();
    if (u) return m && u.id === m.id ? { kind: 'self', id: u.id, name: u.name } : { kind: 'member', id: u.id, name: u.name, banned: !!activeBan(u) };
    return { kind: s.charAt(0) === 'g' ? 'guest' : 'gone' };
  }
  function sanctionTarget(kind, board, postId, commentId) {
    if (!isAdmin()) return null;
    if (kind === 'post') { const p = rawPosts().find(x => x.board === board && x.id === String(postId)); return p ? ownerTarget(p.owner) : { kind: 'demo' }; }
    if (kind === 'comment') { const c = rawComments().find(x => x.id === String(commentId)); return c ? ownerTarget(c.owner) : { kind: 'demo' }; }
    return { kind: 'none' };
  }
  /* 신고 r 의 글·댓글·사진 작성자. 신고 id 모양: post '게시판:글id' / comment '게시판:글id:댓글id' / image 'post:게시판:글id#번호' */
  function reportTarget(r) {
    if (!isAdmin() || !r) return null;
    const id = String(r.targetId || '');
    if (r.kind === 'post') { const i = id.indexOf(':'); return i < 0 ? { kind: 'none' } : sanctionTarget('post', id.slice(0, i), id.slice(i + 1)); }
    if (r.kind === 'comment') { const i = id.lastIndexOf(':'); return i < 0 ? { kind: 'none' } : sanctionTarget('comment', '', '', id.slice(i + 1)); }
    if (r.kind === 'image') { const mm = /^post:([^:]+):([^#]+)#/.exec(id); return mm ? sanctionTarget('post', mm[1], mm[2]) : { kind: 'none' }; }
    return { kind: 'none' };
  }

  /* 승인 신청 후 7일이 지나도 대기 중이면 그 회원 알림함에 문의 안내를 한 번 보낸다.
     신청 시각: 가입=createdAt, 정보 변경=pending.at, 소속=groups[].at, 교구=parish.at (없던 옛 데이터는 처음 볼 때 now 로 채움).
     보냈다는 표시(signupWarned / warned)는 그 신청 안에 저장 → 다시 신청하면 새 신청이라 새로 센다. now 는 시험용 인자. 보낸 알림 수를 돌려줌 */
  const STALE_MS = 7 * 86400000;
  function checkStale(now) {
    now = typeof now === 'number' ? now : Date.now();
    const m = me(); if (!m) return 0;
    const list = users(), u = list.find(x => x.id === m.id); if (!u) return 0;
    const due = []; let dirty = false;
    const track = (obj, atKey, warnKey, type, text) => {
      if (!obj[atKey]) { obj[atKey] = now; dirty = true; return; }
      if (obj[warnKey] || now - obj[atKey] < STALE_MS) return;
      obj[warnKey] = true; dirty = true; due.push({ type, text });
    };
    const late = '신청하신 지 7일이 지났는데 아직 승인되지 않았습니다. ';
    if (statusOf(u) === 'pending') track(u, 'createdAt', 'signupWarned', 'approval', '홈페이지 가입을 ' + late + '교회 사무실에 문의해 주세요.');
    if (u.pending) track(u.pending, 'at', 'warned', 'approval', '정보 변경(' + SENS.filter(k => k in u.pending).map(k => SENS_LABEL[k]).join('·') + ')을 ' + late + '교회 사무실에 문의해 주세요.');
    (u.groups || []).forEach(g => { if (g.status === 'pending') track(g, 'at', 'warned', 'group', groupText(g) + ' 소속을 ' + late + groupName(g.id) + ' 대표(또는 부서 사무)에게 문의해 주세요.'); });
    if (u.parish && u.parish.status === 'pending') track(u.parish, 'at', 'warned', 'group', parishName(u.parish.id) + ' 신청을 ' + late + parishName(u.parish.id) + ' 대표(교구장)에게 문의해 주세요.');
    if (!dirty || !saveUsers(list)) return 0;
    due.forEach(d => notify({ to: u.id, type: d.type, text: d.text, link: 'mypage.html' }));
    return due.length;
  }

  /* ---------- 글 ---------- */
  function guestKey() { let g = read(K.guest, null); if (!g) { g = 'g' + uid(); write(K.guest, g); } return g; }
  const ownerKey = () => { const m = me(); return m ? m.id : guestKey(); };
  const isMine = owner => { const m = me(); return !!owner && (owner === (m && m.id) || owner === read(K.guest, null)); };
  const userName = o => { const u = users().find(x => x.id === o.owner); return u ? u.name : (o.name || '게스트'); };
  const displayAuthor = o => o.anon ? (isAdmin() ? '익명(' + userName(o) + ')' : '익명') : userName(o);

  const canReadPost = p => {
    if (!p || activeBan()) return false;
    if (p.board !== 'prayer' || !p.audience || p.audience === 'all') return true;
    if (isMine(p.owner) || isAdmin()) return true;
    const m = me();
    return !!m && (p.audience === 'approved' ? statusOf(m) === 'approved' : p.audience === 'staff' && ['목사', '전도사'].includes(m.rank));
  };
  const canSeePost = p => !!p && canReadPost(p) && (!p.hidden || isMine(p.owner) || isAdmin());
  const prayerMessage = p => p.audience === 'staff' ? '교역자에게만 공개된 기도 제목입니다' : '승인된 회원에게만 공개된 기도 제목입니다';
  const rawPosts = () => read(K.posts, []);
  const rawComments = () => read(K.comments, []);
  const CMT_POOL = ['은혜 받았습니다. 감사합니다.', '함께 기도하겠습니다.', '좋은 소식 감사합니다.', '아멘! 기대됩니다.', '수고 많으셨습니다. 늘 감사드려요.', '다음 모임에도 참여하겠습니다.'];
  const fakeCount = (b, id) => /^\d+$/.test(String(id)) ? (+id * 7 + b.length) % 6 : 0;
  const dateAt = (s, h) => { const m = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], h || 12, 0).getTime() : 0; };
  function fakeComments(b, id) {
    const anon = !!(BOARDS[b] && BOARDS[b].anon);
    return Array.from({ length: fakeCount(b, id) }, (_, i) => { const date = BOARD_DATES[(id + i) % BOARD_DATES.length];
      return { id: 'f' + b + id + '-' + i, fake: true, name: anon ? '익명' : '○○○', authorId: anon ? null : 'demo:○○○', text: CMT_POOL[(id + i) % CMT_POOL.length], date, at: dateAt(date, 9 + i) }; });
  }
  const postFor = (b, id) => rawPosts().find(p => p.board === b && p.id === String(id)) || boardPosts(b).find(p => String(p.id) === String(id));
  const canReadThread = (b, id) => b === 'album' ? !activeBan() : canSeePost(postFor(b, id));
  const commentCount = (b, id) => canReadThread(b, id) ? fakeCount(b, id) + rawComments().filter(c => c.board === b && c.postId === String(id)).length : 0;

  /* 한 게시판의 전체 글(고정 글 → 내가 쓴 글 → 기존 글) */
  function allPosts(b) {
    const fake = boardPosts(b).map(p => Object.assign(p, { id: String(p.id), comments: commentCount(b, p.id) }));
    fake.forEach(p => { p.authorId = BOARDS[b].anon ? null : 'demo:' + p.author; });
    const mine = rawPosts().filter(p => p.board === b && (!p.hidden || isMine(p.owner) || isAdmin())).sort((x, y) => y.at - x.at).map(p => ({
      id: p.id, board: b, audience: p.audience || 'all', title: p.title, date: p.date, author: displayAuthor(p), authorId: p.anon || !users().some(u => u.id === p.owner) ? null : p.owner, at: p.at, views: p.views || 0, pinned: false, user: true, owner: p.owner, hidden: !!p.hidden, hiddenBy: p.hiddenBy,
      hasPhoto: /<img/.test(p.html), hasFile: false, comments: commentCount(b, p.id) }));
    const pins = read(K.pins, {});
    const all = mine.concat(fake).map(p => {
      const key = b + ':' + p.id;
      if (key in pins) p.pinned = !!pins[key];
      if (!canReadPost(p)) Object.assign(p, { locked: true, title: '', author: '비공개', authorId: null, comments: 0, hasPhoto: false, hasFile: false });
      return p;
    });
    return all.filter(p => p.pinned).concat(all.filter(p => !p.pinned));
  }
  function setPostPinned(b, id, on) {
    if (!isAdmin()) return { ok: false, error: '관리자만 고정할 수 있습니다.' };
    const posts = allPosts(b), p = posts.find(x => x.id === String(id));
    if (!p) return { ok: false, error: '글을 찾을 수 없습니다.' };
    if (on && !p.pinned && posts.filter(x => x.pinned).length >= 5) return { ok: false, error: '게시판당 최대 5개까지 고정할 수 있습니다.' };
    const pins = read(K.pins, {}); pins[b + ':' + id] = !!on;
    if (!write(K.pins, pins)) return { ok: false, error: '고정 상태를 저장하지 못했습니다.' };
    if (p.pinned !== !!on) logAdmin('post', p.title, BOARDS[b].title + ' · ' + (on ? '상단 고정' : '고정 해제'));
    return { ok: true };
  }
  function visitBoard(b, now = Date.now()) {
    const visits = read(K.lastvisit, {}), before = visits[b] ?? null;
    visits[b] = now; write(K.lastvisit, visits); return before;
  }
  function isNewPost(p, before, now = Date.now()) {
    const day = new Date(now); day.setHours(0, 0, 0, 0);
    const since = new Date(day); since.setDate(since.getDate() - 3);
    if (p.user) return p.at <= now && p.at > (before ?? since.getTime());
    const at = dateAt(p.date);
    return at >= since.getTime() && at < day.getTime() + 86400000;
  }
  // 날짜 검색은 표시 형식과 무관하게 월/일/연월을 인식한다.
  function matchesSearch(date, text, query) {
    const q = String(query || '').trim().toLowerCase(); if (!q) return true;
    if (String(text || '').toLowerCase().includes(q)) return true;
    const parts = String(date || '').match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (!parts) return false;
    let m = /^(\d{1,2})월$/.exec(q);
    if (m) return +m[1] === +parts[2];
    m = /^(\d{4})[.\-/](\d{1,2})$/.exec(q);
    if (m) return +m[1] === +parts[1] && +m[2] === +parts[2];
    m = /^(\d{1,2})[.\-/](\d{1,2})$/.exec(q);
    if (m) return +m[1] === +parts[2] && +m[2] === +parts[3];
    return String(date).includes(q);
  }
  const getPost = id => rawPosts().find(p => p.id === id) || null;
  function setPostHidden(id, hidden) {
    const list = rawPosts(), p = list.find(x => x.id === id);
    if (!p || !(isMine(p.owner) || isAdmin())) return false;
    if (!isAdmin() && p.hidden && p.hiddenBy === 'admin') return false;
    if (hidden) { p.hidden = true; p.hiddenBy = isAdmin() ? 'admin' : 'author'; p.hiddenAt = Date.now(); }
    else { delete p.hidden; delete p.hiddenBy; delete p.hiddenAt; }
    if (!write(K.posts, list)) return false;
    logAdmin('post', p.title, hidden ? '관리자 숨김' : '숨김 해제');
    return true;
  }
  const hiddenPosts = () => isAdmin() ? rawPosts().filter(p => p.hidden).sort((a, b) => (b.hiddenAt || b.at) - (a.hiddenAt || a.at)) : [];
  const appeals = () => read(K.appeals, []).filter(a => isAdmin() || a.by === me()?.id).sort((a, b) => b.at - a.at);
  const pendingAppeal = postId => appeals().find(a => a.postId === postId && a.status === 'pending') || null;
  function submitAppeal(postId, text) {
    const m = me(), p = getPost(postId); text = String(text || '').trim();
    if (!m || !p || p.owner !== m.id || !p.hidden || p.hiddenBy !== 'admin') return { ok: false, error: '이의신청할 수 있는 글이 아닙니다.' };
    if (!text || text.length > 500) return { ok: false, error: '신청 사유를 1~500자로 입력해 주세요.' };
    if (pendingAppeal(postId)) return { ok: false, error: '이미 이의신청 검토 중입니다.' };
    const list = read(K.appeals, []), a = { id: 'a' + uid(), board: p.board, postId, title: p.title, by: m.id, byName: m.name, text, at: Date.now(), status: 'pending', reply: '' };
    list.push(a);
    if (!write(K.appeals, list)) return { ok: false, error: '이의신청을 저장하지 못했습니다.' };
    notifyAdmins('appeal', '새 이의신청: ' + p.title, 'mypage.html#admin/appeals');
    return { ok: true, appeal: a };
  }
  function resolveAppeal(id, accepted, reply) {
    if (!isAdmin()) return { ok: false, error: '관리자만 처리할 수 있습니다.' };
    const list = read(K.appeals, []), a = list.find(x => x.id === id);
    if (!a || a.status !== 'pending') return { ok: false, error: '이미 처리되었거나 없는 신청입니다.' };
    if (accepted && getPost(a.postId) && !setPostHidden(a.postId, false)) return { ok: false, error: '숨김을 해제하지 못했습니다.' };
    a.status = accepted ? 'accepted' : 'rejected'; a.reply = String(reply || '').trim().slice(0, 500);
    if (!write(K.appeals, list)) return { ok: false, error: '처리 결과를 저장하지 못했습니다.' };
    logAdmin('report', a.title, '이의신청 ' + (accepted ? '수락' : '거절') + (a.reply ? ': ' + a.reply : ''));
    notify({ to: a.by, type: 'appeal', text: '“' + a.title + '” 이의신청이 ' + (accepted ? '수락' : '거절') + '되었습니다.' + (a.reply ? ' 답변: ' + a.reply : ''), link: commentHref(a.board, a.postId) });
    return { ok: true };
  }
  function savePost(f) {
    if (writeError()) return null;
    const rule = WRITE_RULE[f.board];
    if (!rule || rule === 'none' || (rule === 'admin' && !isAdmin())) return null;
    const audience = f.board === 'prayer' ? f.audience || 'all' : 'all';
    if (!['all', 'approved', 'staff'].includes(audience) || (!me() && audience !== 'all')) return null;
    const list = rawPosts(), html = sanitize(f.html);
    let p = f.id && list.find(x => x.id === f.id);
    if (f.id && (!p || p.board !== f.board || !isMine(p.owner))) return null;
    if (p) { p.title = f.title; p.html = html; p.anon = !!f.anon; p.edited = Date.now(); }
    else { const m = me(); p = { id: 'u' + uid(), board: f.board, title: f.title, html, anon: !!f.anon, owner: ownerKey(), name: m ? m.name : '게스트', date: today(), at: Date.now(), views: 0 }; list.push(p); p._new = true; }
    const isNew = p._new; delete p._new;
    const oldAudience = p.audience; p.audience = audience;
    if (!write(K.posts, list)) return null;
    if (p.board === 'prayer' && audience === 'staff' && (isNew || oldAudience !== 'staff')) notifyAdmins('prayer', '교역자 공개 기도 제목이 등록되었습니다', commentHref(p.board, p.id));
    if (isNew && (f.board === 'notice' || f.board === 'bulletin')) notifyAll(f.board === 'notice' ? 'notice' : 'bulletin', (f.board === 'notice' ? '새 공지사항: ' : '새 주보: ') + p.title, 'board-view.html?b=' + f.board + '&id=' + p.id);
    return p;
  }
  function deletePost(id) {
    const p = getPost(id); if (!p || writeError() || !(isMine(p.owner) || isAdmin())) return false;
    if (!write(K.posts, rawPosts().filter(p => p.id !== id))) return false;
    write(K.comments, rawComments().filter(c => c.postId !== id));
    logAdmin('post', p.title, '관리자 글 삭제');
    return true;
  }
  function addView(id) { const list = rawPosts(), p = list.find(x => x.id === id); if (p) { p.views = (p.views || 0) + 1; write(K.posts, list); } }
  const myPosts = () => rawPosts().filter(p => isMine(p.owner)).sort((a, b) => b.at - a.at);

  /* ---------- 댓글 ---------- */
  function commentsOf(b, id) {
    if (!canReadThread(b, id)) return [];
    const mine = rawComments().filter(c => c.board === b && c.postId === String(id)).sort((x, y) => x.at - y.at)
      .map(c => ({ id: c.id, text: c.text, date: c.date, at: c.at, parent: c.parent || null, name: displayAuthor(c), authorId: c.anon || !users().some(u => u.id === c.owner) ? null : c.owner, mine: isMine(c.owner) }));
    return (/^\d+$/.test(String(id)) ? fakeComments(b, +id) : []).concat(mine);
  }
  function commentHref(board, postId, commentId) {
    const id = encodeURIComponent(postId);
    const page = board === 'album' ? 'album-view.html?a=' + id : 'board-view.html?b=' + encodeURIComponent(board) + '&id=' + id;
    return commentId ? page + '#c-' + encodeURIComponent(commentId) : page;
  }
  function addComment(f) {
    if (writeError() || !canReadThread(f.board, f.postId)) return false;
    const list = rawComments(), m = me();
    let parent = f.parent ? String(f.parent) : null;                        // 답글은 1단계만: 답글에 단 답글은 원래 댓글 아래로
    const pc = parent && list.find(c => c.id === parent); if (pc && pc.parent) parent = pc.parent;
    const c = { id: 'c' + uid(), board: f.board, postId: String(f.postId), text: f.text, anon: !!f.anon, owner: ownerKey(), name: m ? m.name : '게스트', date: today(), at: Date.now() };
    if (parent) c.parent = parent;
    list.push(c);
    if (!write(K.comments, list)) return false;
    /* 알림: 내 글에 댓글 → 글쓴이 / 내 댓글에 답글 → 댓글 쓴이 */
    try {
      const who = c.anon ? '익명' : c.name, post = getPost(c.postId), link = commentHref(c.board, c.postId, c.id);
      const title = post ? post.title : ((BOARDS[c.board] && BOARDS[c.board].titles[+c.postId - 1]) || '글');
      const replyTo = (pc || {}).owner;
      if (parent && replyTo && replyTo !== c.owner) notify({ to: replyTo, type: 'reply', text: who + '님이 내 댓글에 답글을 남겼습니다: ' + c.text.slice(0, 40), link });
      if (post && post.owner !== c.owner && post.owner !== replyTo) notify({ to: post.owner, type: 'comment', text: who + '님이 “' + title.slice(0, 30) + '” 글에 댓글을 남겼습니다', link });
    } catch (e) {}
    return true;
  }
  function deleteComment(id) {
    const c = rawComments().find(x => x.id === id);
    if (!c || writeError() || !(isMine(c.owner) || isAdmin()) || !canReadThread(c.board, c.postId)) return false;
    if (!write(K.comments, rawComments().filter(x => x.id !== id && x.parent !== id))) return false;
    logAdmin('post', c.text.slice(0, 80), '관리자 댓글 삭제 · ' + (BOARDS[c.board]?.title || '앨범'));
    return true;
  }   // 답글도 함께
  function myComments() {
    const posts = new Map(rawPosts().map(p => [p.id, p]));
    return rawComments().filter(c => isMine(c.owner) && canReadThread(c.board, c.postId))
      .sort((a, b) => b.at - a.at).map(c => {
        const p = posts.get(c.postId);
        const target = c.board === 'album' ? ALBUMS.find(a => a.id === +c.postId)?.title : BOARDS[c.board]?.titles[+c.postId - 1];
        return { id: c.id, board: c.board, postId: c.postId, postTitle: p?.title || target || '(삭제된 글)', hidden: !!p?.hidden, text: c.text, at: c.at, isReply: !!c.parent };
      });
  }

  /* ---------- 글 HTML 정리 (허용한 태그만 남김) ---------- */
  const ALLOW = new Set(['P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'IMG']);
  const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'SVG', 'MATH', 'FORM', 'INPUT', 'TEXTAREA', 'BUTTON', 'VIDEO', 'AUDIO']);
  const CLS = /^(fs-(s|n|l|xl)|fc-(ink|red|blue|green|orange|gray))$/;
  const IMG_OK = /^(data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+|img\/[\w./-]+)$/;
  function sanitize(html) {
    const tpl = document.createElement('template'); tpl.innerHTML = String(html || '');
    const out = document.createElement('div');
    (function walk(src, dst) {
      src.childNodes.forEach(n => {
        if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        const t = n.tagName;
        if (DROP.has(t)) return;
        if (!ALLOW.has(t)) { walk(n, dst); return; }
        const e = document.createElement(t.toLowerCase());
        if (t === 'IMG') { const s = n.getAttribute('src') || ''; if (!IMG_OK.test(s)) return; e.setAttribute('src', s); e.setAttribute('alt', ''); dst.appendChild(e); return; }
        if (t === 'SPAN') { const c = (n.getAttribute('class') || '').split(/\s+/).filter(x => CLS.test(x)); if (!c.length) { walk(n, dst); return; } e.className = c.join(' '); }
        walk(n, e); dst.appendChild(e);
      });
    })(tpl.content, out);
    return out.innerHTML;
  }

  /* ---------- 사진 줄이기 (캔버스) ---------- */
  function resizeImage(file, maxSide, opt) {
    opt = opt || {};
    return new Promise((res, rej) => {
      if (!/^image\//.test(file.type)) return rej(new Error('사진 파일만 올릴 수 있습니다.'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        let w = img.naturalWidth, h = img.naturalHeight, sx = 0, sy = 0, sw = w, sh = h;
        if (opt.square) { const s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; w = h = s; }
        const k = Math.min(1, maxSide / Math.max(w, h)), cw = Math.round(w * k), ch = Math.round(h * k);
        const c = document.createElement('canvas'); c.width = cw; c.height = ch;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', opt.quality || 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('사진을 읽을 수 없습니다.')); };
      img.src = url;
    });
  }
  /* 저장 공간 사용량(대략, KB) — 한도는 브라우저마다 약 5MB */
  function usageKB() { let n = 0; try { Object.values(K).forEach(k => { n += (localStorage.getItem(k) || '').length * 2; }); } catch (e) {} return Math.round(n / 1024); }

  /* 기본 일정은 같은 id의 저장된 수정본/숨김으로 덮어쓴다. */
  const baseEvents = () => EVENTS.map((e, i) => ({ ...e, id: 'base-event-' + i }));
  /* 일정 구분(dept): '' = 교회 전체, 그 밖에는 DEPTS 의 id. 예전에 저장된 일정에는 dept 가 없으니 '' 로 본다.
     DEPTS 는 부서 페이지 구역(A)이 data.js 에 넣는다. 아직 없으면 빈 목록. */
  const deptList = () => (typeof DEPTS !== 'undefined' && Array.isArray(DEPTS)) ? DEPTS : [];
  const eventDeptIds = () => deptList().map(d => d.id);
  const eventDeptName = id => { if (!id) return '교회 전체'; const d = deptList().find(x => x.id === id); return d ? d.name : (GROUP_NAMES[id] || id); };
  function events(opt) {
    const saved = read(K.events, []), ids = new Set(saved.map(e => e.id));
    let list = baseEvents().filter(e => !ids.has(e.id)).concat(saved).filter(e => !e.hidden).map(e => (typeof e.dept === 'string' ? e : { ...e, dept: '' }));
    if (opt && typeof opt.dept === 'string') list = list.filter(e => e.dept === opt.dept);
    if (opt && Array.isArray(opt.depts)) list = list.filter(e => opt.depts.includes(e.dept));
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }
  /* 일정 권한: 관리자는 전부, 부서 대표는 자기 부서 일정만. 교회 전체 일정은 관리자만. */
  function canEditEventDept(dept) {
    if (isAdmin()) return true;
    if (!dept || !me() || activeBan()) return false;
    const s = window.Store;
    return !!(s && typeof s.canManageDept === 'function' ? s.canManageDept(dept) : false);
  }
  /* 내가 일정을 올릴 수 있는 구분 목록 [{id,name}] (관리자는 '교회 전체' 포함) */
  function eventDeptChoices() {
    const out = isAdmin() ? [{ id: '', name: '교회 전체' }] : [];
    deptList().forEach(d => { if (canEditEventDept(d.id)) out.push({ id: d.id, name: d.name }); });
    return out;
  }
  const canAddEvent = () => eventDeptChoices().length > 0;
  /* ---- 보기 선택: 달력에 보일 구분 ('' = 교회 전체). 저장 키 pdh_schedview = { <회원id|'guest'>: [...] } ---- */
  K.schedview = 'pdh_schedview';
  const eventViewOptions = () => [''].concat(eventDeptIds());
  function eventViewDefault() {
    const all = eventViewOptions(), m = me();
    if (!m) return all;
    const mine = (m.groups || []).filter(g => g && g.status === 'approved').map(g => g.id)
      .concat(((window.Store && window.Store.leaderOf) ? window.Store.leaderOf(m.id).groups : []));
    const picks = eventDeptIds().filter(id => mine.includes(id));
    return picks.length ? [''].concat(picks) : all;
  }
  function eventView() {
    const m = me(), key = m ? m.id : 'guest', saved = read(K.schedview, {});
    if (saved && Array.isArray(saved[key])) { const ok = eventViewOptions(); return saved[key].filter(id => ok.includes(id)); }
    return eventViewDefault();
  }
  function setEventView(list) {
    const m = me(), key = m ? m.id : 'guest', ok = eventViewOptions();
    const saved = read(K.schedview, {}) || {};
    saved[key] = (Array.isArray(list) ? list : []).filter((id, i, a) => ok.includes(id) && a.indexOf(id) === i);
    return write(K.schedview, saved);
  }
  const visibleEvents = () => events({ depts: eventView() });
  function eventError(f) {
    const valid = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && Number.isFinite(new Date(s + 'T00:00:00').getTime()) &&
      (() => { const d = new Date(s + 'T00:00:00'); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) === s; })();
    if (!String(f.title || '').trim() || String(f.title).trim().length > 100) return '제목을 1~100자로 입력해 주세요.';
    if (!valid(f.date) || (f.end && !valid(f.end))) return '올바른 날짜를 입력해 주세요.';
    if (f.end && f.end < f.date) return '종료일은 시작일 이후여야 합니다.';
    if (String(f.place || '').length > 100) return '장소는 100자 이내로 입력해 주세요.';
    if (f.dept && !eventDeptIds().includes(f.dept)) return '구분을 다시 선택해 주세요.';
    return '';
  }
  function saveEvent(f) {
    if (!canAddEvent()) return { ok: false, error: '관리자 또는 부서 대표만 일정을 변경할 수 있습니다.' };
    const error = eventError(f); if (error) return { ok: false, error };
    const old = f.id ? events().find(e => e.id === f.id) : null;
    if (f.id && !old) return { ok: false, error: '일정을 찾을 수 없습니다.' };
    const dept = typeof f.dept === 'string' ? f.dept : (old ? old.dept : '');
    if (old && !canEditEventDept(old.dept)) return { ok: false, error: old.dept ? '이 부서 일정은 해당 부서 대표나 관리자만 바꿀 수 있습니다.' : '교회 전체 일정은 관리자만 바꿀 수 있습니다.' };
    if (!canEditEventDept(dept)) return { ok: false, error: dept ? '이 부서의 일정은 해당 부서 대표나 관리자만 올릴 수 있습니다.' : '교회 전체 일정은 관리자만 올릴 수 있습니다.' };
    const event = { id: f.id || 'event-' + uid(), title: String(f.title).trim(), date: f.date, end: f.end || '', place: String(f.place || '').trim(), dept };
    const list = read(K.events, []).filter(e => e.id !== event.id); list.push(event);
    if (!write(K.events, list)) return { ok: false, error: '일정을 저장하지 못했습니다.' };
    logAdmin('other', event.title, '일정 ' + (f.id ? '수정' : '추가') + ' · ' + eventDeptName(dept) + ' · ' + event.date + (event.end ? ' ~ ' + event.end : '') + ' · ' + event.place);
    return { ok: true, event };
  }
  function deleteEvent(id) {
    const event = events().find(e => e.id === id); if (!event) return { ok: false, error: '일정을 찾을 수 없습니다.' };
    if (!canEditEventDept(event.dept)) return { ok: false, error: event.dept ? '이 부서 일정은 해당 부서 대표나 관리자만 삭제할 수 있습니다.' : '교회 전체 일정은 관리자만 삭제할 수 있습니다.' };
    const list = read(K.events, []).filter(e => e.id !== id);
    if (baseEvents().some(e => e.id === id)) list.push({ id, hidden: true });
    if (!write(K.events, list)) return { ok: false, error: '일정을 삭제하지 못했습니다.' };
    logAdmin('other', event.title, '일정 삭제 · ' + eventDeptName(event.dept) + ' · ' + event.date);
    return { ok: true };
  }

  window.Store = { me, usernameTaken, signup, hasRequiredConsents, signupBirthError, login, logout, updateProfile, cancelPending, changePassword, withdraw, resetAll, isAdmin, setAdmin, pendingList, resolvePending,
    SENS, SENS_LABEL, allPosts, getPost, canSeePost, setPostHidden, hiddenPosts, appeals, pendingAppeal, submitAppeal, resolveAppeal, activeBan, writeError, sanctionUser, liftSanction, verifyPassword, commentHref, savePost, deletePost, addView, myPosts, isMine, commentsOf, commentCount, addComment, deleteComment, sanitize, resizeImage, usageKB, today };
  Object.assign(window.Store, { adminLogs, canReadPost, prayerMessage, setPostPinned, visitBoard, isNewPost, matchesSearch, events, eventError, saveEvent, deleteEvent,
    canEditEventDept, eventDeptChoices, canAddEvent, eventDeptName, eventView, eventViewDefault, setEventView, visibleEvents });
  /* v3-A 회원 확장 내보내기 (A 채팅 구역) */
  Object.assign(window.Store, { userCard, profileOf, postsOfUser, statusOf, privOf, setPrivacy, PRIV_FIELDS, PRIV_LABEL, PRIV_DEFAULT, GROUP_NAMES, EDU, PARISHES, parishName, groupName, groupText,
    leaderIds, setLeader, leaderOf, isLeader, affilQueue, resolveAffil, signupList, resolveSignup, prefs, setPref, allMembers });
  /* v9-A: 7일 미승인 알림 · 곳곳의 이용 제재 버튼 · 내가 쓴 글 공개 범위 */
  Object.assign(window.Store, { checkStale, sanctionTarget, reportTarget, canSeeUserPosts });

  /* ===== v3-B: 알림 · 신고 · 내 댓글 (B 채팅 구역) =====
     - 알림 {id,to,type,text,link,at,read}: to = 회원 id 또는 'admin'(관리자 모드에서 보임)
     - 받는 사람이 그 종류를 꺼 두었으면 만들지 않는다. */
  const NOTIF_TYPES = [
    { id: 'prayer', label: '기도 제목(교역자 공개)', desc: '교역자 공개 기도 제목이 올라오면 알려 드려요 (관리자)', adminOnly: true },
    { id: 'report', label: '신고 접수', desc: '새 신고가 접수되면 알려 드려요 (관리자)' },
    { id: 'appeal', label: '이의신청', desc: '이의신청 접수와 처리 결과를 알려 드려요' },
    { id: 'sanction', label: '이용 제재', desc: '이용 제재와 해제를 알려 드려요' },
    { id: 'signup',   label: '새 가입 신청',      desc: '새 회원이 가입을 신청하면 알려 드려요 (관리자)' },
    { id: 'approval', label: '가입·정보 변경 승인', desc: '내 가입이나 정보 변경이 승인되면 알려 드려요' },
    { id: 'group',    label: '소속·교구 승인',     desc: '소속·교구 신청과 그 결과를 알려 드려요' },
    { id: 'comment',  label: '내 글에 댓글',      desc: '내 글에 댓글이 달리면 알려 드려요' },
    { id: 'reply',    label: '내 댓글에 답글',     desc: '내 댓글에 답글이 달리면 알려 드려요' },
    { id: 'bulletin', label: '주보',            desc: '새 주보가 올라오면 알려 드려요' },
    { id: 'notice',   label: '공지사항',         desc: '새 공지사항이 올라오면 알려 드려요' }
  ];
  const TYPE_IDS = NOTIF_TYPES.map(t => t.id);
  const allPrefs = () => read(K.nprefs, {});
  const prefsOf = uidv => { const o = allPrefs()[uidv] || {}, r = {}; TYPE_IDS.forEach(t => { r[t] = o[t] !== false; }); return r; };
  const notifPrefs = () => { const m = me(); return prefsOf(m ? m.id : '_'); };
  function setNotifPref(type, on) {
    const m = me(); if (!m || TYPE_IDS.indexOf(type) < 0) return false;
    if (NOTIF_TYPES.find(t => t.id === type)?.adminOnly && !isAdmin()) return false;
    const all = allPrefs(); all[m.id] = Object.assign({}, all[m.id], { [type]: !!on }); return write(K.nprefs, all);
  }
  function notify(f) {
    if (!f || !f.to || TYPE_IDS.indexOf(f.type) < 0) return null;
    if (f.to !== 'admin' && !prefsOf(f.to)[f.type]) return null;
    const list = read(K.notifs, []), n = { id: 'n' + uid(), to: f.to, type: f.type, text: String(f.text || ''), link: f.link || '', at: Date.now(), read: false };
    list.push(n); if (list.length > 300) list.splice(0, list.length - 300);
    write(K.notifs, list);
    if (window.dispatchEvent) window.dispatchEvent(new Event('pdh-notifs'));
    return n;
  }
  // 관리자는 회원 속성이 아니라 이 기기의 모드 토글이다. 공용 관리자 수신함은 모든 관리자 모드 회원에게 보인다.
  function notifyAdmins(type, text, link) { return notify({ to: 'admin', type, text, link }); }
  function notifyAll(type, text, link) { const m = me(); users().forEach(u => { if (!m || u.id !== m.id) notify({ to: u.id, type, text, link }); }); }
  function myNotifs(o) {
    const m = me(); if (!m) return [];
    const p = prefsOf(m.id), adm = isAdmin();
    let l = read(K.notifs, []).filter(n => n.to === m.id || (n.to === 'admin' && adm && p[n.type])).sort((a, b) => b.at - a.at);
    const hidden = new Set(rawPosts().concat(boardPosts('prayer')).filter(post => !canSeePost(post)).map(post => commentHref(post.board, post.id)));
    if (hidden.size) l = l.filter(n => !hidden.has((n.link || '').split('#')[0]));
    if (o && o.unreadOnly) l = l.filter(n => !n.read);
    return l;
  }
  const unreadCount = () => myNotifs({ unreadOnly: true }).length;
  function markNotifs(pred) { const ids = new Set(myNotifs().filter(pred).map(n => n.id)), l = read(K.notifs, []); l.forEach(n => { if (ids.has(n.id)) n.read = true; }); write(K.notifs, l); }
  const readNotif = id => markNotifs(n => n.id === id);
  const readAllNotifs = () => markNotifs(() => true);

  /* 신고: {kind:'post'|'comment'|'image', id, reason, text, link?, label?} */
  function report(f) {
    if (writeError()) return null;
    if (!f || !f.kind || !f.id) return null;
    const m = me(), list = read(K.reports, []);
    const r = { id: 'r' + uid(), kind: f.kind, targetId: String(f.id), reason: f.reason || '', text: f.text || '', link: f.link || '', label: f.label || '', by: m ? m.id : 'guest', byName: m ? m.name : '게스트', at: Date.now(), done: false };
    list.push(r); if (!write(K.reports, list)) return null;
    notifyAdmins('report', '새 신고가 접수되었습니다: ' + (r.label || r.reason || '신고 내용 확인'), 'mypage.html#admin/reports');
    return r;
  }
  const reports = () => isAdmin() ? read(K.reports, []).sort((a, b) => b.at - a.at) : [];
  function resolveReport(id) {
    if (!isAdmin()) return false;
    const list = read(K.reports, []), r = list.find(x => x.id === id); if (!r || r.done) return false;
    r.done = true; if (!write(K.reports, list)) return false;
    logAdmin('report', r.label || r.targetId, '신고 처리 완료'); return true;
  }
  function deleteReport(id) {
    if (!isAdmin()) return false;
    const list = read(K.reports, []), r = list.find(x => x.id === id); if (!r) return false;
    if (!write(K.reports, list.filter(x => x.id !== id))) return false;
    logAdmin('report', r.label || r.targetId, '신고 지우기'); return true;
  }

  /* 작성자 카드: A의 Store.userCard가 있으면 그것을 쓰고, 없을 때만 이 임시 버전을 쓴다 */
  function cardFallback(id) {
    if (!id) return null; id = String(id);
    if (id.indexOf('demo:') === 0) return { id, name: id.slice(5), avatar: null };
    const u = users().find(x => x.id === id); return u ? { id, name: u.name, avatar: u.photo || u.avatar || null } : null;
  }
  const api = { NOTIF_TYPES, notify, myNotifs, unreadCount, readNotif, readAllNotifs, notifPrefs, setNotifPref, myComments, report, reports, resolveReport, deleteReport };
  if (!window.Store.userCard) api.userCard = cardFallback;
  Object.assign(window.Store, api);

  /* ---------- v8 부서 ---------- (A 담당) */
  /* v9 다단계 권한: 관리자 → 부서 대표(leaders) → 대표·공동 관리자가 주는 담당자(manager·writer·photo).
     저장 pdh_deptroles = { <부서id>: { <회원id>: 'manager'|'writer'|'photo' } } (대표는 기존 pdh_leaders).
     deptRole(d, uid?) → 'admin'|'leader'|'manager'|'writer'|'photo'|null (uid 생략 = 나). 제재 중이면 null.
     관리자는 이 기기의 모드 토글이라 '나'일 때만 'admin'이 된다. */
  K.deptroles = 'pdh_deptroles';
  const DEPT_GRANT = ['manager', 'writer', 'photo'];       // 줄 수 있는 담당자 역할 (센 것 → 약한 것)
  const DEPT_ROLE_LABEL = { admin: '관리자', leader: '부서 대표', manager: '공동 관리', writer: '글·사진 담당', photo: '사진 담당' };
  const DEPT_ROLE_DESC = { manager: '배너·소개·일정·글·사진을 대표와 같이 관리하고, 글·사진 담당을 정할 수 있습니다.', writer: '글과 사진을 올립니다.', photo: '사진이 든 글만 올립니다.' };
  const deptRolesAll = () => { const o = read(K.deptroles, null); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
  const deptRoleRaw = (d, id) => { const r = (deptRolesAll()[d] || {})[id]; return DEPT_GRANT.indexOf(r) >= 0 ? r : null; };
  function deptRole(d, uidv) {
    const m = me(), id = uidv == null ? (m && m.id) : uidv;
    if (!d || !id) return null;
    const self = !!m && id === m.id, u = self ? m : users().find(x => x.id === id);
    if (!u || activeBan(u)) return null;
    if (self && isAdmin()) return 'admin';
    if (leaderIds('group', d).includes(id)) return 'leader';
    return deptRoleRaw(d, id);
  }
  // 부서 관리(배너·소개·일정·담당자): 관리자·그 부서 대표·공동 관리자. 글 쓰기: + 글·사진 담당. 사진 올리기: + 사진 담당.
  const canManageDept = d => ['admin', 'leader', 'manager'].indexOf(deptRole(d)) >= 0;
  const canWriteDept = d => canManageDept(d) || deptRole(d) === 'writer';
  const canPhotoDept = d => canWriteDept(d) || deptRole(d) === 'photo';
  /* 내가 이 부서에서 줄 수 있는 역할: 관리자·대표는 셋 다, 공동 관리자는 글·사진 담당까지 */
  const grantableRoles = d => { const r = deptRole(d); return r === 'admin' || r === 'leader' ? DEPT_GRANT.slice() : r === 'manager' ? ['writer', 'photo'] : []; };
  K.depts = 'pdh_depts';                                   // { <id>: { banner, avatar, intro } } — resetAll·usageKB에도 포함
  const DEPT_LIST = () => (typeof DEPTS !== 'undefined' && Array.isArray(DEPTS)) ? DEPTS : [];
  const deptInfo = id => DEPT_LIST().find(d => d.id === id) || null;
  /* 부서 정보 = 기본값(DEPTS) + 관리자가 바꾼 값 */
  function dept(id) {
    const base = deptInfo(id); if (!base) return null;
    const c = read(K.depts, {})[id] || {};
    return Object.assign({}, base, { banner: c.banner || base.banner || 'img/hero-interior.jpg', avatar: c.avatar || '', intro: c.intro || base.intro || '', board: 'dept-' + id,
      custom: { banner: !!c.banner, avatar: !!c.avatar, intro: !!c.intro } });
  }
  // 부서 대표도 부서 관리를 하므로, 관리자 모드가 아니어도 관리 기록에 남긴다.
  function logDept(target, detail, d) {   // d = 부서 id (있으면 '부서 대표'·'공동 관리' 같은 내 역할을 이름 옆에 적는다)
    const m = me(); if (!m) return;
    const list = read(K.adminlog, []), r = d ? deptRole(d) : 'leader';
    list.push({ at: Date.now(), by: m.id, byName: m.name + (isAdmin() ? '' : ' (' + (DEPT_ROLE_LABEL[r] || DEPT_ROLE_LABEL.leader) + ')'), type: 'other', target: String(target || ''), detail: String(detail || '') });
    write(K.adminlog, list.slice(-500));
  }
  const DEPT_FIELD = { banner: '배너 사진', avatar: '대표 이미지', intro: '소개 글' };
  /* patch: { banner?, avatar?, intro? } — 빈 문자열이면 기본값으로 되돌림 */
  function saveDept(id, patch) {
    const base = deptInfo(id); if (!base) return { ok: false, error: '없는 부서입니다.' };
    if (!canManageDept(id)) return { ok: false, error: '이 부서의 관리자만 바꿀 수 있습니다.' };
    const all = read(K.depts, {}), c = Object.assign({}, all[id]), changed = [];
    for (const k of Object.keys(DEPT_FIELD)) {
      if (!patch || !(k in patch)) continue;
      const v = String(patch[k] || '').trim();
      if (k === 'intro' && v.length > 1000) return { ok: false, error: '소개 글은 1000자 이내로 써 주세요.' };
      if (k !== 'intro' && v && !IMG_OK.test(v)) return { ok: false, error: '사진 파일만 올릴 수 있습니다.' };
      if ((c[k] || '') === v) continue;
      if (v) c[k] = v; else delete c[k];
      changed.push(DEPT_FIELD[k] + (v ? ' 변경' : ' 기본으로'));
    }
    if (!changed.length) return { ok: true, changed };
    if (Object.keys(c).length) all[id] = c; else delete all[id];
    if (!write(K.depts, all)) return { ok: false, error: '저장 공간이 부족해 저장하지 못했습니다. 더 작은 사진을 고르거나, 예전 글의 사진을 지운 뒤 다시 해 주세요.' };
    logDept(base.name, '부서 페이지 · ' + changed.join(', '), id);
    return { ok: true, changed };
  }
  const resetDept = id => saveDept(id, { banner: '', avatar: '', intro: '' });

  /* ---- v9 담당자: 주기 · 빼기 · 목록 · 찾기 ---- */
  const staffMeta = u => ({ id: u.id, name: u.name, rank: u.rank || '' });   // 이름·직분만 (생년월일·연락처 등은 내보내지 않는다)
  /* 대표·관리자는 manager·writer·photo를, 공동 관리자는 writer·photo만 주고 뺀다. role이 비면 뺀다 → { ok, changed } | { ok:false, error } */
  function setDeptRole(d, uidv, role) {
    const info = deptInfo(d); if (!info) return { ok: false, error: '없는 부서입니다.' };
    role = role || null;
    if (role && DEPT_GRANT.indexOf(role) < 0) return { ok: false, error: '알 수 없는 역할입니다.' };
    const may = grantableRoles(d); if (!may.length) return { ok: false, error: '담당자는 이 부서의 대표나 공동 관리자가 정할 수 있습니다.' };
    const m = me(), u = users().find(x => x.id === uidv); if (!u) return { ok: false, error: '회원을 찾을 수 없습니다.' };
    if (u.id === m.id) return { ok: false, error: '내 권한은 내가 바꿀 수 없습니다.' };
    if (leaderIds('group', d).includes(u.id)) return { ok: false, error: u.name + '님은 이 부서의 대표입니다. 대표에게는 따로 권한을 줄 필요가 없습니다.' };
    if (role && statusOf(u) !== 'approved') return { ok: false, error: '가입 승인이 끝난 회원에게만 줄 수 있습니다.' };
    const cur = deptRoleRaw(d, u.id);
    if (cur === role) return { ok: true, changed: false };
    if (role && may.indexOf(role) < 0) return { ok: false, error: '공동 관리 역할은 부서 대표나 관리자만 줄 수 있습니다.' };
    if (cur && may.indexOf(cur) < 0) return { ok: false, error: '공동 관리자의 권한은 부서 대표나 관리자만 바꿀 수 있습니다.' };
    const all = deptRolesAll(), row = Object.assign({}, all[d]);
    if (role) row[u.id] = role; else delete row[u.id];
    if (Object.keys(row).length) all[d] = row; else delete all[d];
    if (!write(K.deptroles, all)) return { ok: false, error: '저장 공간이 부족해 저장하지 못했습니다.' };
    logDept(info.name, '담당자 ' + u.name + ': ' + (cur ? DEPT_ROLE_LABEL[cur] : '없음') + ' → ' + (role ? DEPT_ROLE_LABEL[role] : '권한 뺌'), d);
    notify({ to: u.id, type: 'group', link: 'dept.html?d=' + d,
      text: '“' + info.name + '” ' + (!role ? '담당자 권한이 해제되었습니다.' : cur ? '담당 역할이 바뀌었습니다: ' + DEPT_ROLE_LABEL[role] : '담당자로 정해졌습니다: ' + DEPT_ROLE_LABEL[role]) });
    return { ok: true, changed: true, role };
  }
  /* 부서 관리 창의 담당자 목록: 대표 → 공동 관리 → 글·사진 → 사진. editable = 내가 역할을 바꾸거나 뺄 수 있는 줄 */
  function deptStaff(d) {
    if (!canManageDept(d)) return [];
    const us = users(), may = grantableRoles(d), m = me(), order = { leader: 0, manager: 1, writer: 2, photo: 3 }, out = [];
    leaderIds('group', d).forEach(id => { const u = us.find(x => x.id === id); if (u) out.push(Object.assign(staffMeta(u), { role: 'leader', editable: false })); });
    Object.keys(deptRolesAll()[d] || {}).forEach(id => {
      const u = us.find(x => x.id === id), r = deptRoleRaw(d, id);
      if (u && r) out.push(Object.assign(staffMeta(u), { role: r, editable: may.indexOf(r) >= 0 && u.id !== m.id }));
    });
    return out.sort((a, b) => order[a.role] - order[b.role] || String(a.name).localeCompare(String(b.name), 'ko'));
  }
  /* 담당자로 세울 회원 찾기: 이름 일부로. 승인된 회원만, 이미 담당자·대표인 사람과 나는 뺀다. 이 부서 소속(mine)이 먼저 */
  function deptCandidates(d, q) {
    q = String(q || '').trim(); if (!q || !grantableRoles(d).length) return [];
    const m = me(), skip = Object.keys(deptRolesAll()[d] || {}).concat(leaderIds('group', d), [m.id]);
    return users().filter(u => skip.indexOf(u.id) < 0 && statusOf(u) === 'approved' && !activeBan(u) && String(u.name || '').indexOf(q) >= 0)
      .map(u => Object.assign(staffMeta(u), { mine: (u.groups || []).some(g => g && g.id === d && g.status === 'approved') }))
      .sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || String(a.name).localeCompare(String(b.name), 'ko')).slice(0, 8);
  }
  /* 사진 담당(photo)은 사진이 든 글만 올릴 수 있다. 문제가 있으면 안내 문장, 없으면 ''. */
  function postError(f) {
    const b = f && BOARDS[f.board], d = b && b.dept;
    if (d && deptRole(d) === 'photo' && !imgSrcs(f.html).length) return '사진 담당은 사진이 들어간 글만 올릴 수 있습니다. 위쪽 “사진” 버튼으로 사진을 한 장 이상 넣어 주세요.';
    return '';
  }
  /* savePost는 실패하면 null만 돌려준다(글쓰기 화면은 그다음 Store.writeError()를 읽어 보여 준다).
     그래서 사진 담당 규칙 위반은 막은 뒤 3초 동안 writeError()가 그 안내를 한 번 돌려주게 한다. */
  let postErr = '', postErrAt = 0;
  const savePostBase = window.Store.savePost, writeErrorBase = window.Store.writeError;
  window.Store.savePost = f => { postErr = postError(f); postErrAt = Date.now(); return postErr ? null : savePostBase(f); };
  window.Store.writeError = u => {
    const e = writeErrorBase(u); if (e || u !== undefined || !postErr) return e;
    const x = Date.now() - postErrAt < 3000 ? postErr : ''; postErr = ''; return x;
  };

  /* 포토앨범 자동 등록: 부서 게시판 글에 사진이 1장 이상 있으면 그 글이 곧 앨범.
     글을 지우거나 숨기면 빠지고, 글 속 사진이 바뀌면 같이 바뀐다(따로 저장하지 않고 매번 글에서 만든다). */
  const imgSrcs = html => { const out = [], re = /<img\b[^>]*?\ssrc="([^"]+)"/gi; let m; while ((m = re.exec(String(html || '')))) out.push(m[1].replace(/&amp;/g, '&')); return out; };
  function deptAlbums(d) {
    const list = [];
    DEPT_LIST().forEach((dp, di) => {
      if (d && dp.id !== d) return;
      const b = 'dept-' + dp.id;
      rawPosts().filter(p => p.board === b && !p.hidden && canReadPost(p)).forEach(p => {
        const photos = imgSrcs(p.html); if (!photos.length) return;
        list.push({ key: 'p:' + b + ':' + p.id, dept: dp.id, deptName: dp.name, board: b, postId: p.id, title: p.title, date: p.date, at: p.at || 0, photos, cover: photos[0] });
      });
      if (activeBan()) return;
      boardPosts(b).forEach(p => {                       // 시안 샘플 글: 글 보기 화면과 같은 사진 3장
        if (!p.hasPhoto) return;
        const photos = PHOTOS.slice(1, 4);
        list.push({ key: 'p:' + b + ':' + p.id, dept: dp.id, deptName: dp.name, board: b, postId: String(p.id), title: p.title, date: p.date, at: dateAt(p.date), photos, cover: photos[(p.id + di) % photos.length], sample: true });
      });
    });
    return list.sort((x, y) => y.date.localeCompare(x.date) || y.at - x.at);
  }
  /* 교회 포토앨범: 교회 앨범(ALBUMS) + 모든 부서 앨범. f = 'all' | 'church' | 부서 id */
  function allAlbums(f) {
    const church = ALBUMS.map(a => ({ key: String(a.id), id: a.id, dept: '', deptName: '', title: a.title, date: a.date, at: dateAt(a.date), photos: a.photos, cover: a.photos[0] }));
    const list = !f || f === 'all' ? church.concat(deptAlbums()) : f === 'church' ? church : deptInfo(f) ? deptAlbums(f) : [];
    return list.sort((x, y) => y.date.localeCompare(x.date) || y.at - x.at);
  }
  const deptAlbum = key => deptAlbums().find(a => a.key === key) || null;
  Object.assign(window.Store, { canManageDept, dept, saveDept, resetDept, deptAlbums, deptAlbum, allAlbums,
    deptRole, canWriteDept, canPhotoDept, grantableRoles, setDeptRole, deptStaff, deptCandidates, postError, DEPT_GRANT, DEPT_ROLE_LABEL, DEPT_ROLE_DESC });

  /* ---------- v9 사이트 편집 ---------- (B 담당)
     메뉴·페이지·기본 정보를 html 이 아니라 데이터로 저장한다(지금은 localStorage, 나중엔 서버 D1).
     pdh_site = { menu?: [{id,label,items:[{id,label,href,hidden?}]}]   (없으면 data.js 의 기본 MENU)
                  menuHist?: [이전 메뉴…최근 10개]
                  pages?: { <slug>: { title?, body?, custom?, deleted?, at, byName, hist?: [이전 내용…최근 3개] } }
                  managers?: { <slug>: [회원 id…] }      (페이지 담당자: 그 페이지 본문만 고칠 수 있음)
                  info?: { name, address, phone, fax, worship } }   (기본값과 다른 것만)
     pdh_site_prev = 불러오기·처음 상태로 되돌리기 바로 전의 pdh_site (한 번 되돌릴 수 있게)
     기본 페이지는 page.html?s=<slug>, 새로 만든 페이지는 page.html?p=<slug>. 둘 다 slug 하나로 찾는다. */
  K.site = 'pdh_site'; K.sitePrev = 'pdh_site_prev';
  NOTIF_TYPES.push({ id: 'site', label: '페이지 담당', desc: '내가 맡은 페이지가 정해지거나 바뀌면 알려 드려요' }); TYPE_IDS.push('site');
  const CHURCH_DEFAULT = Object.assign({}, CHURCH);
  const SITE_MAX_GROUPS = 7, SITE_MAX_ITEMS = 20, SITE_MAX_BODY = 2500000;
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const siteRaw = () => { const s = read(K.site, null); return isObj(s) ? s : {}; };
  const saveSiteRaw = s => write(K.site, s);
  const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const builtinPage = slug => typeof PAGES !== 'undefined' && Object.prototype.hasOwnProperty.call(PAGES, slug);
  const pageInfo = slug => (typeof PAGE_INFO !== 'undefined' && PAGE_INFO[slug]) || [];
  const defaultTitle = slug => pageInfo(slug)[0] || slug;
  const pageRec = (slug, s) => { const P = (s || siteRaw()).pages; return isObj(P) && isObj(P[slug]) ? P[slug] : null; };
  const pageHref = (slug, rec) => (builtinPage(slug) || !(rec && rec.custom) ? 'page.html?s=' : 'page.html?p=') + slug;
  function pageExists(slug, s) {
    if (!slug || !SLUG.test(slug)) return false;
    const r = pageRec(slug, s);
    if (r && r.deleted) return false;
    return builtinPage(slug) || !!(r && r.custom);
  }
  function logSite(target, detail) {
    if (isAdmin()) return logAdmin('other', '사이트 편집 · ' + target, detail);
    const m = me(); if (!m) return;                                  // 페이지 담당자도 기록에 남긴다
    const list = read(K.adminlog, []);
    list.push({ at: Date.now(), by: m.id, byName: m.name + ' (페이지 담당)', type: 'other', target: '사이트 편집 · ' + target, detail: String(detail || '') });
    write(K.adminlog, list.slice(-500));
  }

  /* --- 메뉴 --- */
  const defaultMenu = () => MENU.map((g, gi) => ({ id: 'g' + gi, label: g.label, items: g.items.map((it, ii) => ({ id: 'g' + gi + 'i' + ii, label: it[0], href: it[1] })) }));
  const HREF_IN = /^[a-z0-9-]+\.html(?:\?[a-z]=[A-Za-z0-9_-]{1,40})?(?:#[A-Za-z0-9_-]{1,40})?$/;   // 이 홈페이지 안의 주소
  const HREF_OUT = /^https:\/\/[^\s"'<>\\]{3,500}$/;                                               // 바깥 주소는 https 만
  const menuHrefError = h => HREF_IN.test(h) || HREF_OUT.test(h) ? '' : '링크 주소가 올바르지 않습니다. 바깥 주소는 https:// 로 시작해야 합니다.';
  const oneLine = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  /* 받은 메뉴를 검사해서 저장 형식으로 바꾼다. 하위 항목은 {label, href, hidden?} 또는 [label, href] 둘 다 받는다 */
  function normalizeMenu(input) {
    if (!Array.isArray(input) || !input.length) return { error: '대메뉴가 하나 이상 있어야 합니다.' };
    if (input.length > SITE_MAX_GROUPS) return { error: '대메뉴는 ' + SITE_MAX_GROUPS + '개까지 둘 수 있습니다. 더 많으면 컴퓨터 화면 맨 위 메뉴 줄이 넘칩니다.' };
    const ids = new Set();
    const takeId = (v, p) => { v = String(v || ''); if (!/^[A-Za-z0-9_-]{1,40}$/.test(v) || ids.has(v)) { do { v = p + uid(); } while (ids.has(v)); } ids.add(v); return v; };
    const out = [];
    for (const g of input) {
      if (!isObj(g)) return { error: '메뉴 형식이 올바르지 않습니다.' };
      const label = oneLine(g.label);
      if (!label || label.length > 20 || /[<>]/.test(label)) return { error: '대메뉴 이름은 1~20자로 써 주세요. (< > 기호는 쓸 수 없습니다)' };
      const items = Array.isArray(g.items) ? g.items : [];
      if (items.length > SITE_MAX_ITEMS) return { error: '“' + label + '” 아래 항목은 ' + SITE_MAX_ITEMS + '개까지 둘 수 있습니다.' };
      const group = { id: takeId(g.id, 'g'), label, items: [] };
      for (const it of items) {
        const o = Array.isArray(it) ? { label: it[0], href: it[1] } : isObj(it) ? it : null;
        if (!o) return { error: '메뉴 형식이 올바르지 않습니다.' };
        const il = oneLine(o.label), href = String(o.href || '').trim();
        if (!il || il.length > 30 || /[<>]/.test(il)) return { error: '하위 항목 이름은 1~30자로 써 주세요. (< > 기호는 쓸 수 없습니다)' };
        const he = menuHrefError(href); if (he) return { error: '“' + il + '”: ' + he };
        const x = { id: takeId(o.id, 'i'), label: il, href }; if (o.hidden) x.hidden = true;
        group.items.push(x);
      }
      out.push(group);
    }
    return { menu: out };
  }
  /* 편집용 전체 메뉴(숨긴 항목 포함, id 포함) */
  function editMenu(s) {
    const m = (s || siteRaw()).menu;
    if (Array.isArray(m)) { const r = normalizeMenu(m); if (r.menu) return r.menu; }
    return defaultMenu();
  }
  const linkSlug = h => { const m = /^page\.html\?[sp]=([A-Za-z0-9_-]+)$/.exec(h || ''); return m ? m[1] : ''; };
  /* 화면용 메뉴: 기존 MENU 와 같은 형식 [{label, items:[[label, href]]}]. 숨긴 항목·지운 페이지·빈 대메뉴는 뺀다 */
  function menu() {
    const s = siteRaw();
    const out = editMenu(s).map(g => ({ label: g.label, items: g.items.filter(it => !it.hidden && !(linkSlug(it.href) && !pageExists(linkSlug(it.href), s))).map(it => [it.label, it.href]) })).filter(g => g.items.length);
    return out.length ? out : MENU.map(g => ({ label: g.label, items: g.items.slice() }));   // 전부 비면 사이트가 깨지지 않게 기본 메뉴
  }
  function saveMenu(m, note) {
    if (!isAdmin()) return { ok: false, error: '관리자만 메뉴를 바꿀 수 있습니다.' };
    const r = normalizeMenu(m); if (r.error) return { ok: false, error: r.error };
    const s = siteRaw(), before = editMenu(s);
    if (JSON.stringify(before) === JSON.stringify(r.menu)) return { ok: true, menu: r.menu, same: true };
    s.menuHist = (Array.isArray(s.menuHist) ? s.menuHist : []).concat([before]).slice(-10);
    s.menu = r.menu;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장 공간이 부족해 메뉴를 저장하지 못했습니다.' };
    logSite('메뉴', note || '메뉴 변경');
    return { ok: true, menu: r.menu };
  }
  function undoMenu() {
    if (!isAdmin()) return { ok: false, error: '관리자만 메뉴를 바꿀 수 있습니다.' };
    const s = siteRaw(), h = Array.isArray(s.menuHist) ? s.menuHist.slice() : [];
    if (!h.length) return { ok: false, error: '되돌릴 메뉴 변경이 없습니다.' };
    const r = normalizeMenu(h.pop());
    s.menuHist = h; if (r.menu) s.menu = r.menu; else delete s.menu;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('메뉴', '바로 전 메뉴로 되돌리기');
    return { ok: true };
  }
  function resetMenu() {
    if (!isAdmin()) return { ok: false, error: '관리자만 메뉴를 바꿀 수 있습니다.' };
    const s = siteRaw(); if (!Array.isArray(s.menu)) return { ok: true, same: true };
    s.menuHist = (Array.isArray(s.menuHist) ? s.menuHist : []).concat([editMenu(s)]).slice(-10);
    delete s.menu;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('메뉴', '처음 메뉴로 되돌리기');
    return { ok: true };
  }

  /* --- 페이지 본문 정리: 허용한 태그·속성만 남긴다 (스크립트·이벤트 속성·javascript: 주소 금지).
     DOM 없이 문자열로 처리한다 → 테스트와 나중의 서버(Workers)에서도 같은 코드를 쓸 수 있다 --- */
  const PAGE_ALLOW = new Set('p div br hr b strong i em u s small span h3 h4 ul ol li dl dt dd table thead tbody tr th td figure figcaption img a blockquote'.split(' '));
  const PAGE_VOID = new Set(['br', 'hr', 'img']);
  const PAGE_KILL = /<(script|style|iframe|frame|frameset|object|embed|applet|svg|math|template|noscript|noembed|textarea|xmp|title|select|button|video|audio|canvas|form|plaintext)\b[\s\S]*?(?:<\/\1\s*>|$)/gi;
  const PAGE_TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;
  const PAGE_ATTR = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const BODY_HREF = /^(?:https:\/\/[^\s"'<>\\]{3,500}|mailto:[^\s"'<>\\:]{3,200}|tel:[0-9+-]{3,20}|[a-z0-9-]+\.html(?:\?[A-Za-z0-9_=&%.-]{0,200})?(?:#[A-Za-z0-9_-]{0,40})?|#[A-Za-z0-9_-]{1,40})$/;
  const escText = t => t.replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#[0-9]{1,7}|#x[0-9a-fA-F]{1,6});)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escAttr = t => escText(t).replace(/"/g, '&quot;');
  function pageAttrs(tag, src) {
    const a = {}; let m; PAGE_ATTR.lastIndex = 0;
    while ((m = PAGE_ATTR.exec(src))) { const k = m[1].toLowerCase(); if (!(k in a)) a[k] = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : ''; }
    let out = '';
    if (tag === 'img') { const s = String(a.src || '').trim(); if (!IMG_OK.test(s)) return null; out += ' src="' + escAttr(s) + '" alt="' + escAttr(String(a.alt || '').slice(0, 200)) + '"'; }
    if (tag === 'a') { const h = String(a.href || '').trim().replace(/&amp;/g, '&'); if (BODY_HREF.test(h)) out += ' href="' + escAttr(h) + '"' + (/^https:/.test(h) ? ' target="_blank" rel="noopener"' : ''); }
    if (tag === 'td' || tag === 'th') ['colspan', 'rowspan'].forEach(k => { if (/^[1-9][0-9]?$/.test(a[k] || '')) out += ' ' + k + '="' + a[k] + '"'; });
    if (tag === 'ol' && /^[0-9]{1,3}$/.test(a.start || '')) out += ' start="' + a.start + '"';
    const cls = String(a['class'] || '').split(/\s+/).filter(c => /^[A-Za-z][\w-]{0,40}$/.test(c)).slice(0, 8);
    return (cls.length ? ' class="' + cls.join(' ') + '"' : '') + out;
  }
  function sanitizePage(html) {
    const s = String(html || '').replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/<![^>]*>|<\?[^>]*>/g, '').replace(PAGE_KILL, '');
    const out = [], stack = []; let last = 0, m;
    PAGE_TAG.lastIndex = 0;
    while ((m = PAGE_TAG.exec(s))) {
      out.push(escText(s.slice(last, m.index))); last = PAGE_TAG.lastIndex;
      const name = m[2].toLowerCase(); if (!PAGE_ALLOW.has(name)) continue;    // 모르는 태그는 빼고 안의 글자만 남긴다
      if (m[1]) { const at = stack.lastIndexOf(name); if (at >= 0) while (stack.length > at) out.push('</' + stack.pop() + '>'); continue; }
      const attrs = pageAttrs(name, m[3] || ''); if (attrs === null) continue;
      out.push('<' + name + attrs + '>'); if (!PAGE_VOID.has(name)) stack.push(name);
    }
    out.push(escText(s.slice(last)));
    while (stack.length) out.push('</' + stack.pop() + '>');          // 닫히지 않은 태그는 닫아서 페이지 틀이 깨지지 않게
    return out.join('');
  }

  /* --- 페이지 --- */
  const managerIds = (slug, s) => { const M = (s || siteRaw()).managers; return isObj(M) && Array.isArray(M[slug]) ? M[slug].filter(x => typeof x === 'string') : []; };
  const pageTitleError = t => !t || t.length > 40 || /[<>]/.test(t) ? '페이지 제목은 1~40자로 써 주세요. (< > 기호는 쓸 수 없습니다)' : '';
  /* 보여 줄 페이지. 없거나 지운 페이지면 null */
  function pageOf(slug) {
    slug = String(slug || ''); const s = siteRaw();
    if (!pageExists(slug, s)) return null;
    const r = pageRec(slug, s), built = builtinPage(slug), edited = !!(r && typeof r.body === 'string');
    return { slug, title: (r && r.title) || defaultTitle(slug), body: edited ? sanitizePage(r.body) : built ? PAGES[slug].body : '',
      custom: !built, edited: edited || !!(built && r && r.title), href: pageHref(slug, r), group: pageInfo(slug)[1] || '',
      managers: managerIds(slug, s), hist: r && Array.isArray(r.hist) ? r.hist.length : 0, at: (r && r.at) || 0, byName: (r && r.byName) || '' };
  }
  function canEditPage(slug) {
    const m = me(); if (!m || activeBan()) return false;
    if (isAdmin()) return true;
    return pageExists(slug) && managerIds(slug).includes(m.id);
  }
  /* 새 페이지 주소: 영문·숫자·하이픈. 한글 제목이면 page, page-2, page-3 … */
  function makeSlug(text) {
    const s = siteRaw(), used = x => builtinPage(x) || !!pageRec(x, s);
    const base = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '') || 'page';
    if (!used(base)) return base;
    for (let i = 2; ; i++) if (!used(base + '-' + i)) return base + '-' + i;
  }
  /* 페이지 저장. 없는 slug(또는 빈 값)면 새 페이지(관리자만). 담당자는 본문만 바뀐다(제목은 그대로) */
  function savePage(slug, f) {
    f = f || {}; const m = me();
    if (!m || activeBan()) return { ok: false, error: '로그인이 필요합니다.' };
    const admin = isAdmin(), s = siteRaw(); s.pages = isObj(s.pages) ? s.pages : {};
    slug = String(slug || '').trim();
    const creating = !slug || !(builtinPage(slug) || (pageRec(slug, s) && pageRec(slug, s).custom));
    if (creating) {
      if (!admin) return { ok: false, error: '관리자만 새 페이지를 만들 수 있습니다.' };
      if (!slug) slug = makeSlug(f.title);
      if (!SLUG.test(slug) || slug.length > 40) return { ok: false, error: '페이지 주소는 영문 소문자·숫자·하이픈(-)으로 40자까지 쓸 수 있습니다.' };
      if (pageRec(slug, s)) return { ok: false, error: '이미 쓰고 있는 주소입니다. 다른 주소를 써 주세요.' };
    } else if (!canEditPage(slug)) {
      return { ok: false, error: pageRec(slug, s) && pageRec(slug, s).deleted ? '지운 페이지입니다. 사이트 편집 > 페이지에서 먼저 되살려 주세요.' : '이 페이지를 고칠 권한이 없습니다. 관리자나 이 페이지 담당자만 고칠 수 있습니다.' };
    }
    const old = s.pages[slug] || null, cur = creating ? null : pageOf(slug);
    if (old && old.deleted) return { ok: false, error: '지운 페이지입니다. 사이트 편집 > 페이지에서 먼저 되살려 주세요.' };
    const title = admin && 'title' in f ? oneLine(f.title) : cur ? cur.title : '';
    const te = pageTitleError(title); if (te) return { ok: false, error: te };
    const body = 'body' in f ? sanitizePage(f.body) : null;
    if (body !== null && body.length > SITE_MAX_BODY) return { ok: false, error: '본문이 너무 깁니다. 사진 수를 줄여 주세요.' };
    if (cur && cur.title === title && (body === null || cur.body === body)) return { ok: true, slug, href: cur.href, same: true };
    const rec = Object.assign({}, old || {});
    if (old && (typeof old.title === 'string' || typeof old.body === 'string'))   // 바로 전 내용을 3개까지 보관 → "이전 내용으로 되돌리기"
      rec.hist = (Array.isArray(old.hist) ? old.hist : []).concat([{ title: old.title, body: old.body, at: old.at || 0, byName: old.byName || '' }]).slice(-3);
    if (body !== null) rec.body = body;
    if (creating) { rec.custom = true; rec.title = title; if (body === null) rec.body = ''; }
    else if (admin && 'title' in f) { if (builtinPage(slug) && title === defaultTitle(slug)) delete rec.title; else rec.title = title; }
    rec.at = Date.now(); rec.byName = m.name;
    s.pages[slug] = rec;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장 공간이 부족해 저장하지 못했습니다. 사진을 줄이거나, 지운 페이지를 완전히 지운 뒤 다시 해 주세요.' };
    logSite('페이지 ' + title, creating ? '새 페이지 만들기 (' + pageHref(slug, rec) + ')' : '페이지 내용 수정');
    return { ok: true, slug, href: pageHref(slug, rec) };
  }
  function deletePage(slug) {
    if (!isAdmin()) return { ok: false, error: '관리자만 페이지를 지울 수 있습니다.' };
    const p = pageOf(slug); if (!p) return { ok: false, error: '없는 페이지입니다.' };
    const s = siteRaw(); s.pages = isObj(s.pages) ? s.pages : {};
    s.pages[slug] = Object.assign({}, s.pages[slug], { deleted: Date.now() });
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('페이지 ' + p.title, '페이지 지우기 (메뉴에서도 빠짐 · 사이트 편집 > 페이지에서 되살릴 수 있음)');
    return { ok: true };
  }
  function restorePage(slug) {
    if (!isAdmin()) return { ok: false, error: '관리자만 페이지를 되살릴 수 있습니다.' };
    const s = siteRaw(), r = pageRec(slug, s); if (!r || !r.deleted) return { ok: false, error: '지운 페이지가 아닙니다.' };
    delete r.deleted; if (!Object.keys(r).length) delete s.pages[slug];
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('페이지 ' + (r.title || defaultTitle(slug)), '지운 페이지 되살리기');
    return { ok: true };
  }
  /* 지운 '새 페이지'를 완전히 없앤다(되돌릴 수 없음). 기본 페이지는 되살리기만 된다 */
  function purgePage(slug) {
    if (!isAdmin()) return { ok: false, error: '관리자만 지울 수 있습니다.' };
    const s = siteRaw(), r = pageRec(slug, s);
    if (!r || !r.deleted || builtinPage(slug)) return { ok: false, error: '지운 새 페이지만 완전히 지울 수 있습니다.' };
    delete s.pages[slug]; if (isObj(s.managers)) delete s.managers[slug];
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('페이지 ' + (r.title || slug), '완전히 지우기');
    return { ok: true };
  }
  /* 기본 페이지를 처음 내용으로. keep 이면 지금 내용을 '이전 내용'에 남겨서 다시 되돌릴 수 있게 한다 */
  function resetPageCore(slug, keep) {
    const p = pageOf(slug); if (!p) return { ok: false, error: '없는 페이지입니다.' };
    if (!canEditPage(slug)) return { ok: false, error: '이 페이지를 고칠 권한이 없습니다.' };
    if (p.custom) return { ok: false, error: '새로 만든 페이지에는 기본 내용이 없습니다.' };
    const s = siteRaw(), r = pageRec(slug, s), admin = isAdmin();
    if (!r || (typeof r.body !== 'string' && !(admin && typeof r.title === 'string'))) return { ok: true, same: true };
    if (keep) r.hist = (Array.isArray(r.hist) ? r.hist : []).concat([{ title: r.title, body: r.body, at: r.at || 0, byName: r.byName || '' }]).slice(-3);
    delete r.body; if (admin) delete r.title;
    r.at = Date.now(); r.byName = me().name;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('페이지 ' + p.title, '기본 내용으로 되돌리기');
    return { ok: true };
  }
  const resetPage = slug => resetPageCore(slug, true);
  /* 바로 전 내용으로 (최근 3번까지). 보관한 것이 없고 기본 페이지를 고친 상태면 기본 내용으로 */
  function undoPage(slug) {
    const p = pageOf(slug); if (!p) return { ok: false, error: '없는 페이지입니다.' };
    if (!canEditPage(slug)) return { ok: false, error: '이 페이지를 고칠 권한이 없습니다.' };
    const s = siteRaw(), r = pageRec(slug, s), h = r && Array.isArray(r.hist) ? r.hist : [];
    if (!h.length) return !p.custom && p.edited ? resetPageCore(slug, false) : { ok: false, error: '되돌릴 이전 내용이 없습니다.' };
    const prev = h.pop(); r.hist = h;
    if (typeof prev.body === 'string') r.body = prev.body; else delete r.body;
    if (isAdmin() || p.custom) { if (typeof prev.title === 'string') r.title = prev.title; else if (!p.custom) delete r.title; }
    r.at = Date.now(); r.byName = me().name;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('페이지 ' + p.title, '이전 내용으로 되돌리기');
    return { ok: true };
  }
  /* 사이트 편집용 페이지 목록 (기본 페이지 + 새 페이지, 지운 것 포함) */
  function pageList() {
    const s = siteRaw(), P = isObj(s.pages) ? s.pages : {}, inMenu = new Set();
    editMenu(s).forEach(g => g.items.forEach(it => { const k = linkSlug(it.href); if (k) inMenu.add(k); }));
    const slugs = Object.keys(typeof PAGES !== 'undefined' ? PAGES : {}).concat(Object.keys(P).filter(k => !builtinPage(k) && isObj(P[k]) && P[k].custom && SLUG.test(k)));
    return slugs.map(slug => {
      const r = isObj(P[slug]) ? P[slug] : null, built = builtinPage(slug);
      return { slug, title: (r && r.title) || defaultTitle(slug), custom: !built, edited: built && !!r && (typeof r.body === 'string' || typeof r.title === 'string'),
        deleted: !!(r && r.deleted), href: pageHref(slug, r), inMenu: inMenu.has(slug), hist: r && Array.isArray(r.hist) ? r.hist.length : 0,
        managers: managerIds(slug, s).map(id => ({ id, name: (userCard(id) || {}).name || '(탈퇴한 회원)' })), at: (r && r.at) || 0, byName: (r && r.byName) || '' };
    });
  }
  /* 페이지 담당자 지정(관리자). 새로 맡은 사람·빠진 사람에게 알림 */
  function setPageManagers(slug, uids) {
    if (!isAdmin()) return { ok: false, error: '관리자만 페이지 담당자를 정할 수 있습니다.' };
    const p = pageOf(slug); if (!p) return { ok: false, error: '없는 페이지입니다.' };
    const all = users(), known = new Set(all.map(u => u.id)), next = [];
    (Array.isArray(uids) ? uids : []).forEach(id => { id = String(id); if (known.has(id) && next.indexOf(id) < 0) next.push(id); });
    if (next.length > 10) return { ok: false, error: '한 페이지의 담당자는 10명까지 정할 수 있습니다.' };
    const s = siteRaw(), before = managerIds(slug, s);
    s.managers = isObj(s.managers) ? s.managers : {};
    if (next.length) s.managers[slug] = next; else delete s.managers[slug];
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    const added = next.filter(x => before.indexOf(x) < 0), removed = before.filter(x => next.indexOf(x) < 0);
    const nm = id => (all.find(u => u.id === id) || {}).name || id;
    added.forEach(id => notify({ to: id, type: 'site', text: '‘' + p.title + '’ 페이지 담당자가 되었습니다. 이제 이 페이지의 내용을 고칠 수 있습니다.', link: p.href }));
    removed.forEach(id => notify({ to: id, type: 'site', text: '‘' + p.title + '’ 페이지 담당에서 빠졌습니다.', link: p.href }));
    if (added.length || removed.length) logSite('페이지 ' + p.title, '담당자 ' + [added.length ? '지정: ' + added.map(nm).join(', ') : '', removed.length ? '해제: ' + removed.map(nm).join(', ') : ''].filter(Boolean).join(' / '));
    return { ok: true, added, removed };
  }
  /* 내가 맡은 페이지 [{slug,title,href}] */
  function myPages() {
    const m = me(); if (!m) return [];
    const s = siteRaw(), M = isObj(s.managers) ? s.managers : {};
    return Object.keys(M).filter(k => Array.isArray(M[k]) && M[k].includes(m.id) && pageExists(k, s)).map(k => { const p = pageOf(k); return { slug: k, title: p.title, href: p.href }; });
  }
  /* 메뉴에 걸 수 있는 이 홈페이지 안의 곳들 [{kind,label,href}] */
  function siteLinks() {
    const out = pageList().filter(p => !p.deleted).map(p => ({ kind: '페이지', label: p.title, href: p.href }));
    [['교회 일정', 'schedule.html'], ['설교', 'sermons.html'], ['포토앨범', 'album.html'], ['사이트맵', 'sitemap.html'], ['홈', 'home.html']].forEach(x => out.push({ kind: '기능', label: x[0], href: x[1] }));
    deptList().forEach(d => out.push({ kind: '부서', label: d.name, href: 'dept.html?d=' + d.id }));
    Object.keys(BOARDS).filter(b => !BOARDS[b].dept).forEach(b => out.push({ kind: '게시판', label: BOARDS[b].title, href: 'board.html?b=' + b }));
    return out;
  }

  /* --- 사이트 기본 정보 (푸터·머리글의 교회 이름 등) --- */
  const INFO_KEYS = ['name', 'address', 'phone', 'fax', 'worship'];
  const INFO_LABEL = { name: '교회 이름', address: '주소', phone: '전화', fax: '팩스', worship: '예배 시간 요약' };
  const infoDefault = () => ({ name: CHURCH_DEFAULT.name, address: CHURCH_DEFAULT.address, phone: CHURCH_DEFAULT.phone, fax: CHURCH_DEFAULT.fax,
    worship: (typeof SITE_INFO_DEFAULT !== 'undefined' && SITE_INFO_DEFAULT.worship) || '' });
  function siteInfoOf(s) { const d = infoDefault(), i = isObj(s.info) ? s.info : {}; INFO_KEYS.forEach(k => { if (typeof i[k] === 'string') d[k] = i[k]; }); return d; }
  const normInfo = (patch, base) => { const o = Object.assign({}, base); INFO_KEYS.forEach(k => { if (patch && k in patch) o[k] = oneLine(patch[k]); }); return o; };
  function infoError(i) {
    if (!i.name || i.name.length > 30) return '교회 이름은 1~30자로 써 주세요.';
    if (i.address.length > 100) return '주소는 100자까지 쓸 수 있습니다.';
    if (!/^[0-9()\s~-]{0,20}$/.test(i.phone) || !/^[0-9()\s~-]{0,20}$/.test(i.fax)) return '전화·팩스는 숫자와 - 로 써 주세요. (예: 054-000-0000)';
    if (i.worship.length > 300) return '예배 시간 요약은 300자까지 쓸 수 있습니다.';
    if (INFO_KEYS.some(k => /[<>]/.test(i[k]))) return '< > 기호는 쓸 수 없습니다.';
    return '';
  }
  const applyInfo = i => { ['name', 'address', 'phone', 'fax'].forEach(k => { CHURCH[k] = i[k]; }); };   // 머리글·푸터·제목이 모두 CHURCH 를 읽는다
  function saveSiteInfo(patch) {
    if (!isAdmin()) return { ok: false, error: '관리자만 기본 정보를 바꿀 수 있습니다.' };
    const s = siteRaw(), cur = siteInfoOf(s), next = normInfo(patch, cur), err = infoError(next);
    if (err) return { ok: false, error: err };
    const d = infoDefault(), keep = {}; INFO_KEYS.forEach(k => { if (next[k] !== d[k]) keep[k] = next[k]; });
    if (Object.keys(keep).length) s.info = keep; else delete s.info;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    applyInfo(next);
    const changed = INFO_KEYS.filter(k => next[k] !== cur[k]);
    if (changed.length) logSite('기본 정보', changed.map(k => INFO_LABEL[k]).join('·') + ' 변경');
    return { ok: true, info: next };
  }
  applyInfo(siteInfoOf(siteRaw()));

  /* --- v11 부서별 위원 명단 (pdh_site.committees, 기본값은 data.js COMMITTEES) ---
     고칠 수 있는 사람 = 관리자 + 'committee' 페이지 담당자. 사이트 설정 내려받기·불러오기에 함께 들어간다. */
  const CM_MAX_DEPTS = 30, CM_MAX_MEMBERS = 60;
  const cmDefault = () => (typeof COMMITTEES !== 'undefined' ? COMMITTEES : []).map(d => ({ id: d.id, name: d.name, desc: d.desc || '', members: d.members.map(x => ({ role: x.role, name: x.name, title: x.title || '' })) }));
  /* 받은 명단을 검사해서 저장 형식으로 바꾼다. 빈 줄(이름·맡은 일 모두 빈 것)은 버린다 */
  function normalizeCommittees(input) {
    if (!Array.isArray(input)) return { error: '위원 명단 형식이 올바르지 않습니다.' };
    if (input.length > CM_MAX_DEPTS) return { error: '부서는 ' + CM_MAX_DEPTS + '개까지 둘 수 있습니다.' };
    const ids = new Set(), out = [], bad = v => /[<>]/.test(v);
    for (const d of input) {
      if (!isObj(d)) return { error: '위원 명단 형식이 올바르지 않습니다.' };
      const name = oneLine(d.name), desc = oneLine(d.desc);
      if (!name || name.length > 20 || bad(name)) return { error: '부서 이름은 1~20자로 써 주세요. (< > 기호는 쓸 수 없습니다)' };
      if (desc.length > 100 || bad(desc)) return { error: '“' + name + '” 소개는 100자까지 쓸 수 있습니다. (< > 기호는 쓸 수 없습니다)' };
      let id = String(d.id || ''); if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || ids.has(id)) { do { id = 'c' + uid(); } while (ids.has(id)); } ids.add(id);
      const members = [];
      for (const x of Array.isArray(d.members) ? d.members : []) {
        if (!isObj(x)) return { error: '위원 명단 형식이 올바르지 않습니다.' };
        const role = oneLine(x.role), nm = oneLine(x.name), title = oneLine(x.title);
        if (!role && !nm && !title) continue;
        if (!nm || nm.length > 20 || bad(nm)) return { error: '“' + name + '”: 위원 이름은 1~20자로 써 주세요.' };
        if (role.length > 12 || title.length > 12 || bad(role) || bad(title)) return { error: '“' + name + '”: 맡은 일과 직분은 12자까지 쓸 수 있습니다.' };
        members.push({ role, name: nm, title });
      }
      if (members.length > CM_MAX_MEMBERS) return { error: '“' + name + '” 위원은 ' + CM_MAX_MEMBERS + '명까지 둘 수 있습니다.' };
      out.push({ id, name, desc, members });
    }
    return { list: out };
  }
  function committees() { const s = siteRaw(); return Array.isArray(s.committees) ? (normalizeCommittees(s.committees).list || cmDefault()) : cmDefault(); }
  const canEditCommittees = () => canEditPage('committee');
  function saveCommittees(list) {
    if (!canEditCommittees()) return { ok: false, error: '위원 명단을 고칠 권한이 없습니다. 관리자나 이 페이지 담당자만 고칠 수 있습니다.' };
    const r = normalizeCommittees(list); if (r.error) return { ok: false, error: r.error };
    const s = siteRaw(); s.committees = r.list;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다. 저장 공간을 확인해 주세요.' };
    logSite('부서별 위원', '부서 ' + r.list.length + '개 · 위원 ' + r.list.reduce((n, d) => n + d.members.length, 0) + '명으로 저장');
    return { ok: true, list: r.list };
  }
  function resetCommittees() {
    if (!isAdmin()) return { ok: false, error: '관리자만 처음 명단으로 되돌릴 수 있습니다.' };
    const s = siteRaw(); delete s.committees;
    if (!saveSiteRaw(s)) return { ok: false, error: '저장하지 못했습니다.' };
    logSite('부서별 위원', '처음 명단으로 되돌리기');
    return { ok: true };
  }

  /* --- 백업·되돌리기 --- */
  function exportSite() {
    if (!isAdmin()) return '';
    return JSON.stringify({ kind: 'pdh-site', version: 1, app: APP_VERSION, at: new Date().toISOString(), data: siteRaw() });
  }
  function normalizeSite(d) {
    if (!isObj(d)) return { error: '파일 내용이 올바르지 않습니다.' };
    const out = {};
    if (d.menu != null) { const r = normalizeMenu(d.menu); if (r.error) return { error: '메뉴 — ' + r.error }; out.menu = r.menu; }
    if (Array.isArray(d.menuHist)) out.menuHist = d.menuHist.map(x => normalizeMenu(x).menu).filter(Boolean).slice(-10);
    if (isObj(d.pages)) {
      out.pages = {};
      Object.keys(d.pages).forEach(k => {
        const r = d.pages[k]; if (!SLUG.test(k) || k.length > 40 || !isObj(r)) return;
        const o = { at: +r.at || 0, byName: oneLine(r.byName).slice(0, 40) };
        if (typeof r.title === 'string' && !pageTitleError(oneLine(r.title))) o.title = oneLine(r.title);
        if (typeof r.body === 'string') o.body = sanitizePage(r.body);
        if (!builtinPage(k)) { if (!r.custom || !o.title) return; o.custom = true; if (o.body == null) o.body = ''; }
        if (r.deleted) o.deleted = +r.deleted || Date.now();
        if (Array.isArray(r.hist)) o.hist = r.hist.filter(isObj).slice(-3).map(h => ({ title: typeof h.title === 'string' ? oneLine(h.title).slice(0, 40) : undefined, body: typeof h.body === 'string' ? sanitizePage(h.body) : undefined, at: +h.at || 0, byName: oneLine(h.byName).slice(0, 40) }));
        out.pages[k] = o;
      });
    }
    if (isObj(d.managers)) {
      out.managers = {};
      Object.keys(d.managers).forEach(k => { const L = Array.isArray(d.managers[k]) ? d.managers[k].filter(x => typeof x === 'string' && /^[\w:-]{1,60}$/.test(x)).slice(0, 10) : []; if (SLUG.test(k) && L.length) out.managers[k] = L; });
    }
    if (isObj(d.info)) {
      const n = normInfo(d.info, infoDefault()), e = infoError(n); if (e) return { error: '기본 정보 — ' + e };
      const keep = {}, def = infoDefault(); INFO_KEYS.forEach(k => { if (n[k] !== def[k]) keep[k] = n[k]; }); if (Object.keys(keep).length) out.info = keep;
    }
    if (Array.isArray(d.committees)) { const r = normalizeCommittees(d.committees); if (r.error) return { error: '부서별 위원 — ' + r.error }; out.committees = r.list; }
    return { site: out };
  }
  /* json: exportSite() 로 받은 글자(또는 그 객체). 불러오기 전 상태는 pdh_site_prev 에 남겨 undoSite() 로 되돌린다 */
  function importSite(json) {
    if (!isAdmin()) return { ok: false, error: '관리자만 사이트 설정을 불러올 수 있습니다.' };
    let o = json;
    if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { return { ok: false, error: '파일을 읽을 수 없습니다. 이 홈페이지에서 내려받은 사이트 설정 파일(.json)인지 확인해 주세요.' }; } }
    if (!isObj(o) || o.kind !== 'pdh-site' || !isObj(o.data)) return { ok: false, error: '사이트 설정 파일이 아닙니다. ‘사이트 설정 내려받기’로 받은 파일을 골라 주세요.' };
    const r = normalizeSite(o.data); if (r.error) return { ok: false, error: r.error };
    const kept = write(K.sitePrev, siteRaw());
    if (!saveSiteRaw(r.site)) return { ok: false, error: '저장 공간이 부족해 불러오지 못했습니다.' };
    applyInfo(siteInfoOf(r.site));
    logSite('전체', '사이트 설정 불러오기' + (o.at ? ' (' + String(o.at).slice(0, 10) + ' 파일)' : ''));
    return { ok: true, undo: kept };
  }
  function resetSite() {
    if (!isAdmin()) return { ok: false, error: '관리자만 처음 상태로 되돌릴 수 있습니다.' };
    const kept = write(K.sitePrev, siteRaw());
    if (!saveSiteRaw({})) return { ok: false, error: '저장하지 못했습니다.' };
    applyInfo(siteInfoOf({}));
    logSite('전체', '처음 상태로 되돌리기 (메뉴·페이지·기본 정보·담당자·부서별 위원)');
    return { ok: true, undo: kept };
  }
  const hasSiteUndo = () => isObj(read(K.sitePrev, null));
  function undoSite() {
    if (!isAdmin()) return { ok: false, error: '관리자만 되돌릴 수 있습니다.' };
    const prev = read(K.sitePrev, null); if (!isObj(prev)) return { ok: false, error: '되돌릴 내용이 없습니다.' };
    if (!saveSiteRaw(prev)) return { ok: false, error: '저장하지 못했습니다.' };
    write(K.sitePrev, null); applyInfo(siteInfoOf(prev));
    logSite('전체', '불러오기·처음 상태로 되돌리기 전으로 돌아가기');
    return { ok: true };
  }
  /* 사이트 편집 화면이 한 번에 읽는 값 */
  function siteData() {
    const s = siteRaw();
    return { menu: editMenu(s), customMenu: Array.isArray(s.menu), menuUndo: Array.isArray(s.menuHist) ? s.menuHist.length : 0, info: siteInfoOf(s), pages: pageList(), siteUndo: hasSiteUndo(), maxGroups: SITE_MAX_GROUPS, maxItems: SITE_MAX_ITEMS };
  }
  Object.assign(window.Store, { menu, siteData, saveMenu, undoMenu, resetMenu, menuHrefError, savePage, deletePage, restorePage, purgePage, resetPage, undoPage, pageOf, pageList, makeSlug,
    setPageManagers, canEditPage, myPages, siteLinks, sanitizePage, siteInfo: () => siteInfoOf(siteRaw()), siteInfoDefault: infoDefault, saveSiteInfo, resetSiteInfo: () => saveSiteInfo(infoDefault()),
    exportSite, importSite, resetSite, undoSite, hasSiteUndo, committees, saveCommittees, resetCommittees, canEditCommittees });
})();
