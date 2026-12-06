// Panel shell: sign-in, invite, profile menu, user management, notifications, search, web push.
import { installViews } from '/assets/office-views.js';
import { installAcademy } from '/assets/academy-view.js';
import { installTeamChat } from '/assets/teamchat-view.js';
import { installCalls } from '/assets/calls.js';
import { installOnboard } from '/assets/onboard.js';

const SEC_LABEL = { brief: 'Genel Bakış', team: 'Ekip', inbox: 'İşler', reports: 'Raporlar', projects: 'Projeler', calendar: 'Takvim', give: 'İş Ver' };
const ROLE_LABEL = { founder: 'Kurucu', ortak: 'Ortak (kurucuyla eşit)', admin: 'Yönetici', member: 'Ekip üyesi', viewer: 'Görüntüleyici' };
const ROLE_HELP = { ortak: 'Kurucuyla eşit, yalnızca üye ekleyip çıkaramaz', viewer: 'Yalnızca görür', member: 'İş verir, düzenleme ister', admin: 'Her bölüm, hatalar, kalite' };
const DEFAULT_SECS = {
  viewer: ['brief', 'team', 'reports', 'projects', 'calendar'],
  member: ['brief', 'team', 'inbox', 'reports', 'projects', 'calendar', 'give'],
  admin: Object.keys(SEC_LABEL),
  ortak: Object.keys(SEC_LABEL),
};
const plain = (t) => String(t || '').replace(/[*_`#>]+/g, '').replace(/\s+/g, ' ').trim();
const NOTIF_ICON = { gorev: 'Görev', onay: 'Onay', hata: 'Hata', kalite: 'Kalite', ai: 'AI', proje: 'Proje', gecikme: 'Gecikme', bilgi: 'Bilgi' };

const PHONE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

export function installUi(h) {
  const { state, $, esc, api, toast, ago } = h;
  const views = installViews({ ...h, get attach() { return h.attach; }, attachChips: h.attachChips, userAv: (u) => userAv(u) });
  Object.assign(h.views, views);
  delete h.views.can; delete h.views.isFounder; delete h.views.isAdmin; delete h.views.waiting; delete h.views.openErrors;
  delete h.views.chat; delete h.views.activity;
  h.onboard = installOnboard({ ...h, openLayer: (...a) => openLayer(...a), closeLayer: () => closeLayer() });
  const acad = installAcademy(h);
  h.views.academy = acad.agents;
  h.views.profile = acad.profile;
  h.views.team = installTeamChat(h);
  const calls = installCalls(h);
  h.ensurePush = async () => { try { if (pushState.supported && !pushState.on) await pushToggle(); } catch { /* ignore */ } };

  state.me = null;
  let authInfo = null;
  let legacy = false;

  const W = async (op, data) => {
    const res = await api('/api/write', { method: 'POST', body: { op, data } });
    return res.results[0];
  };
  const role = () => (state.me ? state.me.role : 'viewer');
  const isFounder = () => role() === 'founder' || role() === 'ortak'; // ortak = kurucuyla eşit
  const isRealFounder = () => role() === 'founder'; // yalnızca üye ekleme/çıkarma
  const can = (s) => (state.me ? (state.me.sections || []).includes(s) : true);
  const initials = (n) => String(n || '?').trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase() || '?';
  const photoUrl = (id) => (id && /^file_[a-z0-9]+$/.test(id) ? `/api/file?id=${id}` : '');
  const userAv = (u, cls = '') => (u && photoUrl(u.photo)
    ? `<span class="uav ${cls}"><img src="${esc(photoUrl(u.photo))}" alt=""></span>`
    : `<span class="uav ${cls}" aria-hidden="true">${esc(initials(u && u.name))}</span>`);

  // ------------------------------------------------------------------ auth gate
  const form = () => $('#auth-form');
  const field = (id, label, type, extra = '') => `<label class="af"><span>${label}</span><input id="${id}" name="${id}" type="${type}" ${extra}></label>`;

  function showGo(on) {
    $('#gate-go').hidden = !on;
    form().hidden = on;
  }

  function showForm(kind, extra = {}) {
    const f = form();
    f.dataset.kind = kind;
    f.hidden = false;
    $('#gate-go').hidden = true;
    const err = '<p class="af-err" id="af-err" role="alert"></p>';
    const known = (() => { try { return extra.other ? null : JSON.parse(h.store.get('office.who') || 'null'); } catch { return null; } })();
    if (kind === 'login' && known && known.email) {
      f.innerHTML = `<p class="af-note">Merhaba <b>${esc(known.name || '')}</b>. Şifreni yaz.</p><input id="af-email" type="hidden" value="${esc(known.email)}" autocomplete="username">${field('af-pass', 'Şifre', 'password', 'autocomplete="current-password" required autofocus')}${err}<button class="btn btn-primary btn-go" type="submit">Giriş yap</button><button class="link-btn" type="button" data-af-other>Başka hesap</button>`;
    } else if (kind === 'login') {
      f.innerHTML = `${field('af-email', 'E-posta', 'email', 'autocomplete="username" required')}${field('af-pass', 'Şifre', 'password', 'autocomplete="current-password" required')}${err}<button class="btn btn-primary btn-go" type="submit">Giriş yap</button>`;
    } else if (kind === 'setup') {
      f.innerHTML = `<p class="af-note">İlk kurulum: kurucu e-postanla hesabını oluştur.</p>${field('af-name', 'Adın', 'text', 'autocomplete="name"')}${field('af-email', 'E-posta', 'email', 'autocomplete="username" required')}${field('af-pass', 'Şifre (en az 8 karakter)', 'password', 'autocomplete="new-password" minlength="8" required')}${field('af-pass2', 'Şifreyi tekrar yaz', 'password', 'autocomplete="new-password" minlength="8" required')}${err}<button class="btn btn-primary btn-go" type="submit">Hesabı oluştur</button>`;
    } else if (kind === 'invite') {
      f.innerHTML = `<p class="af-note">Davet edildin${extra.role ? `: <b>${esc(ROLE_LABEL[extra.role] || '')}</b>` : ''}. Kendi hesabını oluştur.</p>${field('af-name', 'Adın', 'text', 'autocomplete="name" required')}${field('af-email', 'E-posta', 'email', `autocomplete="username" required value="${esc(extra.email || '')}"${extra.email ? ' readonly' : ''}`)}${field('af-pass', 'Şifre (en az 8 karakter)', 'password', 'autocomplete="new-password" minlength="8" required')}${field('af-pass2', 'Şifreyi tekrar yaz', 'password', 'autocomplete="new-password" minlength="8" required')}${err}<button class="btn btn-primary btn-go" type="submit">Hesabı oluştur</button>`;
    }
  }

  async function submitAuth(e) {
    e.preventDefault();
    const f = form();
    const kind = f.dataset.kind;
    const v = (id) => ($(`#${id}`, f) ? $(`#${id}`, f).value.trim() : '');
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    $('#af-err').textContent = '';
    const p2 = $('#af-pass2', f);
    if (p2 && p2.value !== $('#af-pass').value) { $('#af-err').textContent = 'İki şifre aynı değil.'; btn.disabled = false; return; }
    try {
      let out;
      if (kind === 'login') out = await api('/api/auth?a=login', { method: 'POST', body: { email: v('af-email'), password: $('#af-pass').value } });
      else if (kind === 'setup') out = await api('/api/auth?a=setup', { method: 'POST', body: { name: v('af-name'), email: v('af-email'), password: $('#af-pass').value } });
      else out = await api('/api/auth?a=accept', { method: 'POST', body: { token: state.inviteToken, name: v('af-name'), email: v('af-email'), password: $('#af-pass').value } });
      if (state.inviteToken) { history.replaceState(null, '', '/'); state.inviteToken = null; }
      state.me = out.user;
      if (kind === 'login' || kind === 'invite') h.store.set('office.who', JSON.stringify({ email: out.user.email, name: out.user.name }));
      greetGate();
      showGo(true);
      $('#go-btn').focus();
    } catch (err) {
      $('#af-err').textContent = err.message;
      btn.disabled = false;
    }
  }

  function greetGate() {
    const lede = $('#gate-lede');
    lede.textContent = state.me ? `Hoş geldin, ${state.me.name}.` : 'Ajanların seni bekliyor.';
  }

  async function init() {
    form().addEventListener('submit', submitAuth);
    form().addEventListener('click', (e) => { if (e.target.closest('[data-af-other]')) showForm('login', { other: true }); });
    const token = new URLSearchParams(location.search).get('invite');
    try { authInfo = await api('/api/auth?a=me'); } catch { authInfo = { signedIn: false, founderExists: true }; }
    if (token) {
      state.inviteToken = token;
      try {
        const inv = await api(`/api/auth?a=invite&token=${encodeURIComponent(token)}`);
        showForm('invite', inv);
        return;
      } catch (err) {
        $('#gate-lede').textContent = err.message;
        if (!authInfo.signedIn) { showForm('login'); return; }
      }
    }
    if (authInfo.signedIn && authInfo.user) { state.me = authInfo.user; greetGate(); showGo(true); return; }
    if (!authInfo.founderExists && authInfo.setupReady) { showForm('setup'); return; }
    if (!authInfo.founderExists) {
      legacy = true; // no founder account and no setup possible: the old open entry still works
      showGo(true);
      return;
    }
    showForm('login');
  }

  async function beforeEnter() {
    if (legacy) { try { await api('/api/login', { method: 'POST', body: {} }); } catch { /* ignore */ } }
  }

  // ------------------------------------------------------------------ shell (called when data is in)
  function applyRole() {
    const me = state.me;
    const nm = me ? me.name : 'Kurucu';
    $('#me-name').textContent = nm;
    $('#me-role').textContent = me ? me.roleLabel || ROLE_LABEL[me.role] : 'Kurucu';
    const av = userAv(me || { name: nm });
    $('#me-av').innerHTML = av;
    $('#me-btn-m').innerHTML = `${av}<svg class="chev-d" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>`;
    document.querySelectorAll('.tab[data-view]').forEach((t) => {
      const v = t.dataset.view;
      const ok = v === 'ai' ? isFounder() || !me : v === 'academy' || v === 'team' || v === 'profile' ? true : can(v) || !me;
      t.hidden = !ok;
    });
    $('#ai-card').hidden = !(isFounder() || !me);
    if (!state.view || !visibleView(state.view)) state.view = 'brief';
  }
  const visibleView = (v) => { const t = document.querySelector(`.tab[data-view="${v}"]`); return !t || !t.hidden; };

  // ------------------------------------------------------------------ notifications
  const myId = () => (state.me ? state.me.id : 'founder');
  function notifList() {
    const db = state.db;
    return (db.notifications || []).slice(0, 60);
  }
  function isRead(n) {
    const r = (state.db.reads || {})[myId()] || {};
    if (r.allAt && new Date(n.at) <= new Date(r.allAt)) return true;
    return (r.ids || []).includes(n.id);
  }
  function unreadCount() { return notifList().filter((n) => !isRead(n)).length; }

  function drawBell() {
    const n = unreadCount();
    const b = $('#bell-badge');
    b.hidden = !n;
    b.textContent = n > 9 ? '9+' : String(n);
    $('#bell-btn').setAttribute('aria-label', n ? `Bildirimler, ${n} okunmamış` : 'Bildirimler');
    const aiPending = isFounder() && (state.db.ai || []).some((c) => c.from === 'kurucu' && !c.answered);
    $('#ai-dot').hidden = !aiPending;
    $('#ai-card-sub').textContent = aiPending ? 'Düşünüyor…' : 'Ofisinle konuş, fikirlerini paylaş.';
    if (!$('#notif-pop').hidden) drawNotif();
  }

  function drawNotif() {
    const list = notifList();
    const n = list.filter((x) => !isRead(x)).length;
    $('#notif-pop').innerHTML = `<header class="pop-h"><b>Bildirimler</b>${n ? '<button class="mini-btn" type="button" data-notif-all>Hepsini okundu yap</button>' : ''}</header>
      ${list.length ? `<ul class="nl">${list.map((x) => `<li><button class="ni${isRead(x) ? '' : ' is-new'}" type="button" data-notif="${esc(x.id)}"><i class="ni-dot"></i><span class="ni-k">${esc(NOTIF_ICON[x.type] || 'Bilgi')}</span><b>${esc(x.title)}</b>${x.text ? `<span class="ni-t">${esc(plain(x.text))}</span>` : ''}<span class="ni-time">${esc(ago(x.at))}</span></button></li>`).join('')}</ul>` : '<p class="muted pad">Bildirim yok. Önemli bir şey olunca burada görünür.</p>'}
      <footer class="pop-f"><button class="mini-btn" type="button" data-push-toggle>${pushState.on ? 'Anlık bildirim açık' : 'Anlık bildirimi aç'}</button></footer>`;
  }

  function setPop(which) {
    const menu = $('#me-menu');
    const notif = $('#notif-pop');
    const want = which === 'menu' ? menu : which === 'notif' ? notif : null;
    for (const p of [menu, notif]) if (p !== want) { p.hidden = true; }
    $('#bell-btn').setAttribute('aria-expanded', String(want === notif));
    $('#me-btn').setAttribute('aria-expanded', String(want === menu));
    if (want) { want.hidden = false; want.classList.remove('is-in'); void want.offsetWidth; want.classList.add('is-in'); }
    $('#more-scrim').hidden = !want;
    document.body.dataset.pop = want ? '1' : '';
  }
  const popOpen = () => !$('#me-menu').hidden || !$('#notif-pop').hidden;

  function drawMenu() {
    const me = state.me;
    $('#me-menu').innerHTML = `<div class="pm-head">${userAv(me || { name: 'Kurucu' }, 'uav-lg')}<span><b>${esc(me ? me.name : 'Kurucu')}</b><small>${esc(me ? me.email : '')}</small></span></div>
      <button role="menuitem" type="button" data-menu="profile">Profilim</button>
      ${isRealFounder() ? '<button role="menuitem" type="button" data-menu="invite">Kişi Ekle</button><button role="menuitem" type="button" data-menu="users">Kullanıcılar ve erişim</button>' : ''}
      <button role="menuitem" type="button" data-menu="push">${pushState.on ? 'Anlık bildirimi kapat' : 'Anlık bildirimi aç'}</button>
      <button role="menuitem" type="button" data-menu="office">Ofise dön</button>
      <button role="menuitem" type="button" class="is-out" data-menu="logout">Çıkış yap</button>`;
  }

  // Open the page a notice points to: approvals open the Onay tab, tasks open the task.
  function navTo(view, ref) {
    if (document.body.dataset.page !== 'panel') h.setPage(true);
    setPop(null);
    state.view = can(view) || view === 'ai' || view === 'academy' || view === 'team' || view === 'profile' ? view : 'brief';
    state.openTask = null;
    state.openReport = null;
    if (state.view === 'inbox' && ref) {
      if (/^apr_/.test(ref)) state.itab = 'onay';
      else if (/^msg_/.test(ref)) state.openTask = ref;
    }
    h.renderView();
    const v = $('#view');
    if (v) v.scrollTop = 0;
  }

  async function openNotif(id) {
    const n = notifList().find((x) => x.id === id);
    if (!n) return;
    if (!isRead(n)) { try { await W('notif.read', { id }); await h.refresh({ quiet: true }); } catch { /* ignore */ } }
    navTo(n.view, n.ref);
  }

  // A web push click opens /?view=..&ref=..&n=..; an open window gets the same by message.
  function applyLink(url) {
    try {
      const q = new URL(url, location.origin).searchParams;
      if (q.get('n')) W('notif.read', { id: q.get('n') }).then(() => h.refresh({ quiet: true })).catch(() => {});
      if (q.get('view')) navTo(q.get('view'), q.get('ref'));
    } catch { /* ignore */ }
  }
  let pendingLink = new URLSearchParams(location.search).get('view') ? location.href : null;
  function afterEnter() { calls.start(); setTimeout(() => { h.onboard.next(); if (!h.onboard.layerOpen()) h.onboard.permsOnce(); }, 600); if (pendingLink) { const u = pendingLink; pendingLink = null; history.replaceState(null, '', '/'); applyLink(u); } }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'nav' && document.body.dataset.stage === 'office') applyLink(e.data.url); });

  // New notices that arrive while the panel is open: one toast each, never twice.
  const toasted = new Set();
  function onData(prev) {
    if (!state.me && authInfo && authInfo.user) state.me = authInfo.user;
    applyRole();
    drawBell();
    const fresh = notifList().filter((n) => !isRead(n) && !toasted.has(n.id));
    if (prev) fresh.slice(0, 2).forEach((n) => toast(`${n.title}${n.text ? `: ${plain(n.text).slice(0, 80)}` : ''}`));
    fresh.forEach((n) => toasted.add(n.id));
  }

  // ------------------------------------------------------------------ modal layer
  function openLayer(title, html, cls = '') {
    const l = $('#layer');
    l.innerHTML = `<div class="layer-scrim" data-layer-close></div><section class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="sheet-h"><h3>${esc(title)}</h3><button class="pg-icon" type="button" data-layer-close aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><div class="sheet-b" id="sheet-b">${html}</div></section>`;
    l.hidden = false;
    document.body.dataset.layer = '1';
    const first = l.querySelector('input, button.mini-btn');
    if (first) first.focus({ preventScroll: true });
  }
  function closeLayer() {
    const l = $('#layer');
    l.hidden = true;
    l.innerHTML = '';
    delete document.body.dataset.layer;
  }

  // Profile: name, photo, password.
  function openProfile() {
    const me = state.me || { name: 'Kurucu' };
    openLayer('Profilim', `<form class="sf" data-profile-form>
      <div class="pf-photo">${userAv(me, 'uav-xl')}<label class="mini-btn"><input type="file" accept="image/*" id="pf-photo" class="sr-only">Fotoğraf seç</label></div>
      <label class="af"><span>Adın</span><input id="pf-name" maxlength="40" value="${esc(me.name)}"></label>
      <label class="af"><span>E-posta</span><input value="${esc(me.email || '')}" readonly></label>
      <details class="pf-pass"><summary>Şifreyi değiştir</summary>
        <label class="af"><span>Mevcut şifre</span><input id="pf-cur" type="password" autocomplete="current-password"></label>
        <label class="af"><span>Yeni şifre (en az 8)</span><input id="pf-new" type="password" autocomplete="new-password" minlength="8"></label>
      </details>
      <p class="af-err" id="pf-err" role="alert"></p>
      <button class="pg-btn pg-btn-primary" type="submit">Kaydet</button></form>`);
  }

  async function uploadPhoto(file) {
    if (file.size > 4 * 1024 * 1024) throw new Error('Fotoğraf en fazla 4 MB olabilir.');
    const meta = await api('/api/upload', { method: 'POST', body: { name: file.name, type: file.type, size: file.size } });
    for (let n = 0; n < meta.parts; n += 1) {
      const res = await fetch(`/api/upload?id=${encodeURIComponent(meta.id)}&part=${n}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file.slice(n * meta.partSize, (n + 1) * meta.partSize), credentials: 'same-origin' });
      if (!res.ok) throw new Error('Fotoğraf yüklenemedi.');
    }
    return meta.id;
  }

  async function saveProfile(f) {
    const err = $('#pf-err', f);
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    err.textContent = '';
    try {
      const body = { name: $('#pf-name', f).value };
      const file = $('#pf-photo', f).files[0];
      if (file) body.photo = await uploadPhoto(file);
      if ($('#pf-new', f).value) { body.password = $('#pf-cur', f).value; body.newPassword = $('#pf-new', f).value; }
      const out = await api('/api/auth?a=profile', { method: 'POST', body });
      state.me = out.user;
      applyRole();
      closeLayer();
      toast('Profilin güncellendi.');
    } catch (e) { err.textContent = e.message; btn.disabled = false; }
  }

  // User management (founder only).
  let inviteRole = 'member';
  const secBoxes = (role, picked) => Object.entries(SEC_LABEL).map(([k, l]) => `<label class="ck"><input type="checkbox" data-sec="${k}"${(picked || DEFAULT_SECS[role]).includes(k) ? ' checked' : ''}><span>${l}</span></label>`).join('');

  async function openUsers(focusInvite = false) {
    openLayer(focusInvite ? 'Kişi Ekle' : 'Kullanıcılar ve erişim', '<p class="muted pad">Yükleniyor…</p>', 'sheet-wide');
    await drawUsers();
    if (focusInvite) { const i = $('#inv-email'); if (i) i.focus(); }
  }

  async function drawUsers() {
    const body = $('#sheet-b');
    if (!body) return;
    let data;
    try { data = await api('/api/auth?a=users'); } catch (e) { body.innerHTML = `<p class="af-err">${esc(e.message)}</p>`; return; }
    const others = data.users.filter((u) => u.role !== 'founder');
    body.innerHTML = `<form class="sf inv" data-inv-form>
        <h4>Yeni kişi davet et</h4>
        <label class="af"><span>E-posta (isteğe bağlı: davet o adrese bağlanır)</span><input id="inv-email" type="email" autocomplete="off" placeholder="ornek@mail.com"></label>
        <div class="roles" role="radiogroup" aria-label="Rol">${['viewer', 'member', 'admin', 'ortak'].map((r) => `<button type="button" class="role-b" role="radio" aria-checked="${r === inviteRole}" data-inv-role="${r}"><b>${ROLE_LABEL[r]}</b><small>${ROLE_HELP[r]}</small></button>`).join('')}</div>
        <fieldset class="secs"><legend>Görebileceği bölümler</legend><div id="inv-secs">${secBoxes(inviteRole)}</div></fieldset>
        <button class="pg-btn pg-btn-primary" type="submit">Davet linki oluştur</button>
        <div id="inv-out"></div>
        <p class="muted small">E-posta gönderilmez. Linki sen iletirsin; kişi kendi adı, fotoğrafı ve şifresiyle hesabını açar. Link 7 gün geçerli, bir kez kullanılır.</p>
      </form>
      ${data.invites.length ? `<h4 class="sh">Bekleyen davetler</h4><ul class="ul">${data.invites.map((i) => `<li><span class="u-t"><b>${esc(i.email || 'E-postasız davet')}</b><small>${esc(ROLE_LABEL[i.role])} · ${esc(ago(i.createdAt))} · ${new Date(i.expiresAt).toLocaleDateString('tr-TR')} tarihine kadar</small></span><button class="mini-btn" type="button" data-inv-revoke="${esc(i.id)}">İptal</button></li>`).join('')}</ul>` : ''}
      <h4 class="sh">Hesaplar</h4>
      <ul class="ul">
        <li><span class="u-av">${userAv(data.users.find((u) => u.role === 'founder'))}</span><span class="u-t"><b>${esc((data.users.find((u) => u.role === 'founder') || {}).name || 'Kurucu')}</b><small>Kurucu · değiştirilemez</small></span></li>
        ${others.map((u) => `<li class="u-row" data-user="${esc(u.id)}"><span class="u-av">${userAv(u)}</span><span class="u-t"><b>${esc(u.name)}${u.disabled ? ' · kapalı' : ''}</b><small>${esc(u.email)} · son giriş ${u.lastLoginAt ? esc(ago(u.lastLoginAt)) : 'yok'}</small></span>
          <select data-u-role="${esc(u.id)}" aria-label="Rol">${['viewer', 'member', 'admin', 'ortak'].map((r) => `<option value="${r}"${u.role === r ? ' selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select>
          <details class="u-more"><summary>Erişim</summary><div class="secs" data-u-secs="${esc(u.id)}">${Object.entries(SEC_LABEL).map(([k, l]) => `<label class="ck"><input type="checkbox" data-u-sec="${k}"${(u.sections || []).includes(k) ? ' checked' : ''}><span>${l}</span></label>`).join('')}<button class="mini-btn is-primary" type="button" data-u-save="${esc(u.id)}">Erişimi kaydet</button></div></details>
          <button class="mini-btn" type="button" data-u-toggle="${esc(u.id)}" data-off="${u.disabled ? 0 : 1}">${u.disabled ? 'Aç' : 'Erişimi kapat'}</button>
          <button class="mini-btn is-danger" type="button" data-u-remove="${esc(u.id)}">Kaldır</button></li>`).join('') || '<li class="muted pad">Henüz başka hesap yok.</li>'}
      </ul>`;
  }

  async function usersClick(t) {
    if (t.dataset.invRole) {
      inviteRole = t.dataset.invRole;
      document.querySelectorAll('[data-inv-role]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.invRole === inviteRole)));
      $('#inv-secs').innerHTML = secBoxes(inviteRole);
      return true;
    }
    if (t.dataset.invRevoke) { await api('/api/auth?a=invite-revoke', { method: 'POST', body: { id: t.dataset.invRevoke } }); toast('Davet iptal edildi.'); await drawUsers(); return true; }
    if (t.dataset.uSave) {
      const box = t.closest('[data-u-secs]');
      const secs = [...box.querySelectorAll('[data-u-sec]:checked')].map((x) => x.dataset.uSec);
      if (!secs.length) { toast('En az bir bölüm seç.'); return true; }
      await api('/api/auth?a=user-update', { method: 'POST', body: { id: t.dataset.uSave, sections: secs } });
      toast('Erişim kaydedildi.');
      return true;
    }
    if (t.dataset.uToggle) { await api('/api/auth?a=user-update', { method: 'POST', body: { id: t.dataset.uToggle, disabled: t.dataset.off === '1' } }); toast(t.dataset.off === '1' ? 'Erişim kapatıldı.' : 'Erişim açıldı.'); await drawUsers(); return true; }
    if (t.dataset.uRemove) {
      if (!confirm('Bu hesap silinsin mi? Giriş yapamaz, erişimi biter.')) return true;
      await api('/api/auth?a=user-remove', { method: 'POST', body: { id: t.dataset.uRemove } });
      toast('Hesap kaldırıldı.');
      await drawUsers();
      return true;
    }
    if (t.dataset.copy) { try { await navigator.clipboard.writeText(t.dataset.copy); toast('Link kopyalandı.'); } catch { toast('Linki elle kopyala.'); } return true; }
    return false;
  }

  // ------------------------------------------------------------------ search
  const fold = (x) => h.foldTr(x);
  function openSearch() {
    openLayer('Ara', `<div class="sq"><label class="search">${h.I.search}<span class="sr-only">Ara</span><input id="gq" type="search" autocomplete="off" placeholder="Ajan, proje, iş, rapor"></label></div><div id="gres" class="gres"></div>`, 'sheet-search');
    drawSearch('');
  }
  function drawSearch(q) {
    const db = state.db;
    const k = fold(q).trim();
    const hit = (s) => !k || fold(s).includes(k);
    const groups = [];
    const ag = h.AGENTS.filter((a) => !a.human && hit(`${a.name} ${a.role || ''} ${a.title || ''}`)).slice(0, 6);
    if (ag.length) groups.push(['Ajanlar', ag.map((a) => `<button type="button" class="gr" data-g-agent="${esc(a.id)}">${h.avatar(a.id)}<span><b>${esc(a.name)}</b><small>${esc((h.DEPT_BY_ID[a.dept] || {}).name || '')}</small></span></button>`)]);
    if (can('projects')) {
      const pj = (db.projects || []).filter((p) => hit(`${p.name} ${p.url || ''} ${p.status || ''}`)).slice(0, 5);
      if (pj.length) groups.push(['Projeler', pj.map((p) => `<button type="button" class="gr" data-g-go="projects"><span><b>${esc(p.name)}</b><small>${esc(p.status || '')}</small></span></button>`)]);
    }
    if (can('inbox')) {
      const ts = db.inbox.filter((m) => m.status !== 'arsiv' && hit(`${m.text} ${m.result || ''} ${m.agent} ${(m.replies || []).map((r) => r.text).join(' ')}`)).slice(0, 6);
      if (ts.length) groups.push(['İşler', ts.map((m) => `<button type="button" class="gr" data-g-task="${esc(m.id)}"><span><b>${esc(String(m.text).slice(0, 90))}</b><small>${esc(h.agentName(m.agent))} · ${esc(ago(m.at))}</small></span></button>`)]);
    }
    if (can('reports')) {
      const rp = (db.reports || []).filter((r) => hit(`${r.title} ${r.summary || ''}`)).slice(0, 5);
      if (rp.length) groups.push(['Raporlar', rp.map((r) => `<button type="button" class="gr" data-g-report="${esc(r.id)}"><span><b>${esc(r.title)}</b><small>${esc(ago(r.at))}</small></span></button>`)]);
    }
    $('#gres').innerHTML = groups.length ? groups.map(([t, items]) => `<h5>${t}</h5>${items.join('')}`).join('') : `<p class="muted pad">“${esc(q)}” için sonuç yok.</p>`;
  }

  // ------------------------------------------------------------------ web push
  const pushState = { on: false, supported: 'serviceWorker' in navigator && 'PushManager' in window };
  async function pushCheck() {
    if (!pushState.supported) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      pushState.on = Boolean(reg && (await reg.pushManager.getSubscription()));
    } catch { /* ignore */ }
  }
  const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
  async function pushToggle() {
    if (!pushState.supported) { toast('Bu tarayıcı anlık bildirimi desteklemiyor. iPhone’da önce uygulamayı Ana Ekrana ekle.', 6000); return; }
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const cur = await reg.pushManager.getSubscription();
      if (cur) {
        await W('push.unsubscribe', { endpoint: cur.endpoint });
        await cur.unsubscribe();
        pushState.on = false;
        toast('Anlık bildirim kapatıldı.');
      } else {
        const { key } = await api('/api/auth?a=push-key');
        if (!key) { toast('Anlık bildirim bu sunucuda henüz kurulu değil (VAPID anahtarı yok).', 6000); return; }
        if ((await Notification.requestPermission()) !== 'granted') { toast('Bildirim izni verilmedi.'); return; }
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
        await W('push.subscribe', { subscription: sub.toJSON() });
        pushState.on = true;
        toast('Anlık bildirim açıldı.');
      }
    } catch (e) { toast(`Anlık bildirim açılamadı: ${e.message}`, 6000); }
    drawMenu();
    if (!$('#notif-pop').hidden) drawNotif();
  }

  // ------------------------------------------------------------------ events
  function leavePage() { h.setPage(false); h.setPanel(false); const b = $('#panel-btn'); if (b) b.focus(); }
  const go = (v) => { state.view = v; state.openTask = null; state.openReport = null; setPop(null); h.renderView(); const el = $('#view'); if (el) el.scrollTop = 0; };

  async function logout() {
    try { await api('/api/auth?a=logout', { method: 'POST', body: {} }); await api('/api/login', { method: 'DELETE' }); } catch { /* cookie may be gone */ }
    location.reload();
  }

  function bindShell() {
    $('#bell-btn').addEventListener('click', (e) => { e.stopPropagation(); if (!$('#notif-pop').hidden) { setPop(null); return; } drawNotif(); setPop('notif'); });
    const openMenu = (top) => (e) => { e.stopPropagation(); if (!$('#me-menu').hidden) { setPop(null); return; } drawMenu(); $('#me-menu').dataset.from = top ? 'top' : 'side'; setPop('menu'); };
    $('#me-btn').addEventListener('click', openMenu(false));
    $('#me-btn-m').addEventListener('click', openMenu(true));
    $('#foot-settings').addEventListener('click', openProfile);
    $('#foot-out').addEventListener('click', logout);
    $('#ai-card').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go('ai'); } });
    $('#search-btn').addEventListener('click', openSearch);
    $('#ai-card').addEventListener('click', () => go('ai'));
    $('#more-scrim').addEventListener('click', () => setPop(null));
    document.addEventListener('keydown', (e) => {
      if (document.body.dataset.page !== 'panel') return;
      if (e.key === 'Escape') { if (!$('#layer').hidden) closeLayer(); else if (popOpen()) setPop(null); return; }
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && $('#layer').hidden) { e.preventDefault(); openSearch(); }
    });
    document.addEventListener('click', (e) => { if (popOpen() && !e.target.closest('.pop, #bell-btn, #me-btn, #me-btn-m')) setPop(null); });

    $('#me-menu').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-menu]');
      if (!b) return;
      setPop(null);
      const a = b.dataset.menu;
      if (a === 'profile') openProfile();
      else if (a === 'invite') await openUsers(true);
      else if (a === 'users') await openUsers(false);
      else if (a === 'push') await pushToggle();
      else if (a === 'office') leavePage();
      else if (a === 'logout') logout();
    });
    $('#notif-pop').addEventListener('click', async (e) => {
      const n = e.target.closest('[data-notif]');
      if (n) { openNotif(n.dataset.notif); return; }
      if (e.target.closest('[data-notif-all]')) { await W('notif.read', { all: true }); await h.refresh({ quiet: true }); drawNotif(); return; }
      if (e.target.closest('[data-push-toggle]')) pushToggle();
    });

    // modal layer
    $('#layer').addEventListener('click', async (e) => {
      if (e.target.closest('[data-layer-close]')) { closeLayer(); return; }
      const t = e.target.closest('button, [data-g-agent]');
      if (!t) return;
      try { if (await usersClick(t)) return; } catch (err) { toast(err.message); return; }
      if (t.dataset.gAgent) { closeLayer(); h.setPage(false); h.setPanel(false); h.openAgentCard(t.dataset.gAgent); return; }
      if (t.dataset.gGo) { closeLayer(); go(t.dataset.gGo); return; }
      if (t.dataset.gTask) { closeLayer(); state.view = 'inbox'; state.openTask = t.dataset.gTask; h.renderView(); return; }
      if (t.dataset.gReport) { closeLayer(); state.view = 'reports'; state.openReport = t.dataset.gReport; h.renderView(); }
    });
    $('#layer').addEventListener('input', (e) => { if (e.target.id === 'gq') drawSearch(e.target.value); });
    $('#layer').addEventListener('change', (e) => {
      if (e.target.dataset && e.target.dataset.uRole) {
        api('/api/auth?a=user-update', { method: 'POST', body: { id: e.target.dataset.uRole, role: e.target.value } })
          .then((out) => { toast('Rol güncellendi. Erişim varsayılana döndü, gerekirse düzenle.'); return drawUsers(); }).catch((err) => toast(err.message));
      }
      if (e.target.id === 'pf-photo' && e.target.files[0]) {
        const av = $('.pf-photo .uav'); if (av) av.outerHTML = `<span class="uav uav-xl"><img src="${URL.createObjectURL(e.target.files[0])}" alt=""></span>`;
      }
    });
    $('#layer').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (e.target.matches('[data-profile-form]')) { saveProfile(e.target); return; }
      if (e.target.matches('[data-inv-form]')) {
        const secs = [...document.querySelectorAll('#inv-secs [data-sec]:checked')].map((x) => x.dataset.sec);
        if (!secs.length) { toast('En az bir bölüm seç.'); return; }
        const btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          const out = await api('/api/auth?a=invite-create', { method: 'POST', body: { email: $('#inv-email').value, role: inviteRole, sections: secs } });
          $('#inv-out').innerHTML = `<div class="inv-link"><input readonly value="${esc(out.link)}" aria-label="Davet linki" onfocus="this.select()"><button class="mini-btn is-primary" type="button" data-copy="${esc(out.link)}">Kopyala</button></div>`;
          await drawUsersKeepOut(out.link);
        } catch (err) { toast(err.message); } finally { btn.disabled = false; }
      }
    });

    // in-page actions
    const view = $('#view');
    view.addEventListener('click', async (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      try {
        if (t.dataset.viewGo) { go(t.dataset.viewGo); return; }
        if (t.hasAttribute('data-open-menu')) { e.stopPropagation(); drawMenu(); $('#me-menu').dataset.from = 'top'; setPop('menu'); return; }
        if (t.dataset.rate) {
          const n = Number(t.dataset.rate);
          await api('/api/academy?a=rate', { method: 'POST', body: { agent: t.dataset.agent, job: t.dataset.job, score: n } });
          let map = {}; try { map = JSON.parse(h.store.get('office.rated') || '{}'); } catch { /* none */ }
          map[t.dataset.job] = n; h.store.set('office.rated', JSON.stringify(map));
          toast('Değerlendirme kaydedildi. Ajan tarzını bundan öğrenir.'); h.renderView(); return;
        }
        if (t.hasAttribute('data-give-setup')) { h.onboard.fix(); return; }
        if (t.dataset.jobShare) { await W('inbox.share', { id: t.dataset.jobShare, vis: t.dataset.vis }); toast(t.dataset.vis === 'ekip' ? 'Ekiple paylaşıldı. Üyeler görür ve düzenleme ister.' : 'İş özel yapıldı.'); await h.refresh({ quiet: true }); return; }
        if (t.dataset.itab) { state.itab = t.dataset.itab; state.openTask = null; h.renderView(); return; }
        if (t.dataset.apprDo) {
          t.disabled = true;
          await W('approval.decide', { id: t.dataset.id, decision: t.dataset.apprDo });
          toast(t.dataset.apprDo === 'onaylandi' ? 'Onaylandı. Ajan devam eder.' : 'Reddedildi.');
          await h.refresh({ quiet: true });
          return;
        }
        if (t.dataset.calNav) { const [y, m] = (state.calMonth || new Date().toISOString().slice(0, 7)).split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + Number(t.dataset.calNav), 1)); state.calMonth = d.toISOString().slice(0, 7); state.calDay = null; h.renderView(); return; }
        if (t.dataset.calDay) { state.calDay = t.dataset.calDay; h.renderView(); return; }
        if (t.dataset.evDone) { const ev = (state.db.events || []).find((x) => x.id === t.dataset.evDone); await W('event.update', { id: t.dataset.evDone, done: !(ev && ev.done) }); await h.refresh({ quiet: true }); return; }
        if (t.dataset.evDel) { await W('event.delete', { id: t.dataset.evDel }); await h.refresh({ quiet: true }); return; }
        if (t.dataset.aiChip) { await sendAi(t.dataset.aiChip); return; }
        if (t.hasAttribute('data-ai-mem')) {
          const mem = (state.db.decisions || []).slice(0, 12);
          openLayer('Socialp AI hatırlıyor', `<ul class="ul">${mem.map((d) => `<li><span class="u-t"><b>${esc(d.text)}</b><small>${esc(ago(d.at))}</small></span></li>`).join('')}</ul>`);
          return;
        }
        if (t.dataset.giveText) { const i = $('#give-input'); i.value = t.dataset.giveText; i.focus(); }
      } catch (err) { toast(err.message); if (t) t.disabled = false; }
    });
    view.addEventListener('change', (e) => { if (e.target.id === 'perf-range') { state.perfWeeks = Number(e.target.value); h.renderView(); } });
    view.addEventListener('submit', async (e) => {
      if (e.target.matches('[data-ai-form]')) {
        e.preventDefault();
        const i = $('#chat-input');
        const text = i.value;
        if (!text.trim()) return;
        i.value = '';
        await sendAi(text, i);
      } else if (e.target.matches('[data-ev-form]')) {
        e.preventDefault();
        const f = e.target;
        try {
          await W('event.add', { title: f.title.value, date: f.dataset.date, time: f.time.value || undefined, kind: f.kind.value });
          toast('Plan eklendi.');
          await h.refresh({ quiet: true });
        } catch (err) { toast(err.message); }
      } else if (e.target.matches('[data-give-form]')) {
        e.preventDefault();
        const i = $('#give-input');
        const text = i.value;
        if (!h.onboard.ready()) { const er = document.getElementById('give-setup'); if (er) er.hidden = false; return; }
        if (!text.trim() && !h.attach.cmd.length) { i.focus(); return; }
        const btn = e.target.querySelector('button[type="submit"]');
        btn.disabled = true;
        const files = await h.takeAttach('cmd');
        const msg = await h.sendNote(text, { agent: $('#give-agent').value || undefined, attachments: files, vis: $('#give-share') && $('#give-share').checked ? 'ekip' : 'ozel' });
        btn.disabled = false;
        if (msg) { state.view = msg.chat ? 'ai' : 'inbox'; state.itab = 'aktif'; state.openTask = null; h.store.set('office.inboxSeen', String(Date.now())); h.renderView(); } else i.focus();
      }
    });
  }

  async function drawUsersKeepOut(link) {
    await drawUsers();
    const out = $('#inv-out');
    if (out) out.innerHTML = `<div class="inv-link"><input readonly value="${esc(link)}" aria-label="Davet linki" onfocus="this.select()"><button class="mini-btn is-primary" type="button" data-copy="${esc(link)}">Kopyala</button></div>`;
  }

  async function sendAi(text, input) {
    try {
      await W('ai.add', { text });
      await h.refresh({ quiet: true });
      const cs = $('#chat-scroll');
      if (cs) cs.scrollTop = cs.scrollHeight;
    } catch (err) { toast(err.message); if (input) input.value = text; }
  }

  bindShell();
  pushCheck();

  const syncNav = () => { const c = $('#ai-card'); if (c) c.classList.toggle('is-on', state.view === 'ai'); };
  return { init, onData, syncNav, afterEnter, beforeEnter, get legacy() { return legacy; }, go, setPop, closeLayer };
}
