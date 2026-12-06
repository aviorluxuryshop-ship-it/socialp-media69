// Ekip: people (founder + members), chat, voice/video calls and shared jobs. General channel + direct messages, voice and video calls (Jitsi in an iframe).
export function installTeamChat(h) {
  const { state, $, esc, api, toast, pgHead, ago } = h;
  const tc = (state.tc = state.tc || { ch: 'genel', msgs: [], members: [], me: null, timer: null, call: null, loaded: false });
  const chName = () => {
    if (tc.ch === 'genel') return 'Genel';
    const other = tc.ch.split(':').slice(1).find((x) => x !== tc.me);
    const m = tc.members.find((u) => u.id === other);
    return m ? m.name : 'Mesaj';
  };
  const ROLE = { founder: 'Kurucu', admin: 'Yönetici', member: 'Ekip üyesi', viewer: 'Görüntüleyici' };
  const dmId = (a, b) => `dm:${[a, b].sort().join(':')}`;

  async function loadMembers() {
    const r = await api('/api/team?a=members');
    tc.me = r.me; tc.members = r.members; tc.loaded = true;
  }
  async function loadMsgs(reset) {
    const ch = tc.ch;
    const last = !reset && tc.msgs.length ? tc.msgs[tc.msgs.length - 1].id : '';
    const r = await api(`/api/team?a=messages&ch=${encodeURIComponent(ch)}${last ? '&after=' + last : ''}`);
    if (ch !== tc.ch) return;
    if (reset) tc.msgs = r.messages; else if (r.messages.length) tc.msgs = tc.msgs.concat(r.messages);
    else return;
    drawMsgs();
  }

  function drawChannels() {
    const el = $('#tc-chs');
    if (!el) return;
    const order = { founder: 0, admin: 1, member: 2, viewer: 3 };
    const others = tc.members.filter((u) => u.id !== tc.me).sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
    el.innerHTML = `<button type="button" class="tc-ch${tc.ch === 'genel' ? ' is-on' : ''}" data-tc-ch="genel"># Genel<small>Herkes</small></button>` +
      others.map((u) => { const id = dmId(tc.me, u.id); const sub = [ROLE[u.role] || '', ...(u.tags || [])].filter(Boolean).join(' · '); return `<button type="button" class="tc-ch${tc.ch === id ? ' is-on' : ''}" data-tc-ch="${esc(id)}">${esc(u.name)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`; }).join('');
    const t = $('#tc-title'); if (t) t.textContent = chName();
    drawPerm();
  }
  function drawPerm() {
    const b = $('#tc-perm');
    if (b) b.textContent = tc.callsOn === false ? 'Aramalara izin: Kapalı' : 'Aramalara izin: Açık';
    const rm = $('#tc-rm');
    if (rm) {
      const other = tc.ch.startsWith('dm:') ? tc.ch.split(':').slice(1).find((x) => x !== tc.me) : '';
      const m = tc.members.find((u) => u.id === other);
      const canRm = state.me && (state.me.role === 'founder' || state.me.role === 'admin') && m && m.role !== 'founder' && !(state.me.role === 'admin' && m.role === 'admin');
      rm.innerHTML = canRm ? `<button class="mini-btn is-danger" type="button" data-tc-remove="${esc(m.id)}">Ekipten çıkar</button>` : '';
    }
  }
  function drawMsgs() {
    const el = $('#tc-list');
    if (!el) return;
    const stick = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    el.innerHTML = tc.msgs.length ? tc.msgs.map((m) => `<div class="tc-m${m.userId === tc.me ? ' is-me' : ''}${m.call ? ' is-call' : ''}"><small>${esc(m.name)} · ${esc(ago(m.at))}</small><p>${esc(m.text)}</p>${m.call ? `<button class="mini-btn is-primary" type="button" data-tc-join="${m.call}">Katıl</button>` : ''}</div>`).join('') : '<p class="ac-mute">Henüz mesaj yok.</p>';
    if (stick) el.scrollTop = el.scrollHeight;
  }
  let jitsi = null;
  const CAN_SHARE = Boolean(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  function loadJitsi() {
    if (window.JitsiMeetExternalAPI) return Promise.resolve(true);
    return new Promise((ok) => { const sc = document.createElement('script'); sc.src = 'https://meet.jit.si/external_api.js'; sc.onload = () => ok(true); sc.onerror = () => ok(false); document.head.appendChild(sc); });
  }
  function drawCall() {
    const el = $('#tc-call');
    if (!el) return;
    if (jitsi) { try { jitsi.dispose(); } catch { /* gone */ } jitsi = null; }
    if (!tc.call) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    const c = tc.call;
    el.innerHTML = `<div class="tc-callbar"><b>${c.mode === 'video' ? 'Görüntülü' : 'Sesli'} arama · ${esc(chName())}</b><span>${CAN_SHARE ? '<button class="mini-btn" type="button" data-tc-share>Ekran paylaş</button> ' : ''}<button class="mini-btn" type="button" data-tc-end>Aramayı bitir</button></span></div><div id="tc-jitsi" class="tc-jitsi"></div>`;
    loadJitsi().then((okApi) => {
      const host = $('#tc-jitsi');
      if (!host || tc.call !== c) return;
      if (okApi) {
        const room = c.url.split('/').pop();
        jitsi = new window.JitsiMeetExternalAPI('meet.jit.si', { roomName: room, parentNode: host, width: '100%', height: '100%', configOverwrite: { prejoinPageEnabled: false, startWithVideoMuted: c.mode === 'audio', disableDeepLinking: true }, interfaceConfigOverwrite: { MOBILE_APP_PROMO: false } });
      } else {
        host.innerHTML = `<iframe title="Arama" allow="camera; microphone; display-capture; autoplay; fullscreen" src="${esc(c.url + '#config.prejoinPageEnabled=false&config.startWithVideoMuted=' + (c.mode === 'audio'))}"></iframe>`;
      }
    });
  }
  async function startCall(mode, announce, ch) {
    if (ch) tc.ch = ch;
    const r = await api('/api/team?a=call&ch=' + encodeURIComponent(tc.ch));
    tc.call = { mode, url: r.url, ch: tc.ch };
    drawCall();
    if (announce) await api('/api/team?a=call-start', { method: 'POST', body: { ch: tc.ch, mode } });
    loadMsgs(false).catch(() => {});
  }

  tc.join = (ch, mode) => { state.view = 'team'; h.renderView(); return startCall(mode, false, ch); };
  function stop() { if (tc.timer) { clearInterval(tc.timer); tc.timer = null; } }
  function start() {
    stop();
    tc.timer = setInterval(() => {
      if (state.view !== 'team') { stop(); return; }
      if (document.hidden) return;
      loadMsgs(false).catch(() => {});
    }, 4000);
  }
  async function hydrate() {
    const root = $('#tc-root');
    if (!root || root.dataset.init) return;
    root.dataset.init = '1';
    try {
      if (!tc.loaded) await loadMembers();
      try { tc.callsOn = (await api('/api/team?a=prefs')).calls; } catch { tc.callsOn = true; }
      drawChannels(); drawCall();
      await loadMsgs(true);
      start();
    } catch (err) { toast(err.message); }
  }

  const ST = { yeni: 'Yeni', yapiliyor: 'Yapılıyor', tamam: 'Yapıldı', takildi: 'Takıldı' };
  function shared() {
    const list = ((state.db && state.db.inbox) || []).filter((m) => m.vis === 'ekip' && m.status !== 'arsiv').slice(0, 12);
    if (!list.length) return '<p class="ac-mute">Henüz ortak iş yok. Bir işi açıp "Ekiple paylaş" de, burada görünür.</p>';
    return `<ul class="tc-jobs">${list.map((m) => `<li><button type="button" class="tc-job" data-goto-task="${esc(m.id)}"><b>${esc(String(m.text || '').slice(0, 90))}</b><small>${esc(m.by || 'Ekip')} · ${esc(ST[m.status] || m.status)} · ${esc(ago(m.at))}</small></button></li>`).join('')}</ul>`;
  }
  function view() {
    queueMicrotask(hydrate);
    return `${pgHead('Ekip', 'Kurucu ve üyeler: sohbet, sesli ve görüntülü arama, ortak işler.')}
      <div id="tc-root" class="tc">
        <aside id="tc-chs" class="tc-chs"></aside>
        <section class="tc-main">
          <header class="tc-head"><b id="tc-title">Genel</b><span><button class="mini-btn" type="button" data-tc-perm id="tc-perm">Aramalara izin: …</button> <span id="tc-rm"></span> <button class="mini-btn" type="button" data-tc-call="audio">Sesli ara</button> <button class="mini-btn is-primary" type="button" data-tc-call="video">Görüntülü ara</button></span></header>
          <div id="tc-call" class="tc-call" hidden></div>
          <div id="tc-list" class="tc-list" aria-live="polite"></div>
          <form id="tc-form" class="tc-form" autocomplete="off"><input id="tc-in" class="ac-in" maxlength="2000" placeholder="Mesaj yaz" aria-label="Mesaj"><button class="mini-btn is-primary" type="submit">Gönder</button></form>
        </section>
      </div>
      <section class="tc-shared"><h3 class="tc-sh">Ortak işler</h3>${shared()}</section>`;
  }

  const v = $('#view');
  v.addEventListener('click', async (e) => {
    if (state.view !== 'team') return;
    const t = e.target.closest('button');
    if (!t) return;
    try {
      if (t.dataset.tcCh) { tc.ch = t.dataset.tcCh; tc.msgs = []; drawChannels(); drawMsgs(); await loadMsgs(true); return; }
      if (t.dataset.tcCall) { await startCall(t.dataset.tcCall, true); return; }
      if (t.dataset.tcJoin) { await startCall(t.dataset.tcJoin, false); return; }
      if (t.hasAttribute('data-tc-end')) { tc.call = null; drawCall(); return; }
      if (t.hasAttribute('data-tc-share')) { if (jitsi) jitsi.executeCommand('toggleShareScreen'); else toast('Ekran paylaşımı için arama penceresindeki paylaş düğmesini kullan.'); return; }
      if (t.hasAttribute('data-tc-perm')) {
        const on = !tc.callsOn;
        if (on && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch { /* ignore */ } }
        await api('/api/team?a=prefs', { method: 'POST', body: { calls: on } });
        tc.callsOn = on; drawPerm();
        toast(on ? 'Aramalara izin verildi. Biri arayınca telefonun çalar.' : 'Aramalar kapatıldı.');
        if (on && h.ensurePush) h.ensurePush();
        return;
      }
      if (t.dataset.tcRemove) {
        if (!confirm('Bu üye ekipten çıkarılsın mı? Hesabı silinir, giriş yapamaz.')) return;
        await api('/api/auth?a=user-remove', { method: 'POST', body: { id: t.dataset.tcRemove } });
        tc.members = tc.members.filter((u) => u.id !== t.dataset.tcRemove);
        tc.ch = 'genel'; tc.msgs = []; drawChannels(); drawMsgs(); await loadMsgs(true);
        toast('Üye ekipten çıkarıldı.');
      }
    } catch (err) { toast(err.message); }
  });
  v.addEventListener('submit', async (e) => {
    if (!e.target.matches('#tc-form')) return;
    e.preventDefault();
    const i = $('#tc-in');
    const text = i.value.trim();
    if (!text) return;
    i.value = '';
    try { await api('/api/team?a=send', { method: 'POST', body: { ch: tc.ch, text } }); await loadMsgs(false); } catch (err) { toast(err.message); i.value = text; }
  });
  return view;
}
