// Floating call window (WhatsApp style): drag anywhere, resize (corner, or small/large/full), minimise to a small bubble, tap the bubble to bring it back.
// It lives on <body>, so the call keeps going when the person changes pages.
export function installCallWin(h) {
  const { esc } = h;
  const CAN_SHARE = Boolean(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  const phone = () => innerWidth < 700;
  let root = null; let jitsi = null; let cur = null;
  const geo = { w: 0, h: 0, x: 0, y: 0 };
  let mode = 'small'; let bub = { x: 0, y: 0 };

  const loadApi = () => (window.JitsiMeetExternalAPI ? Promise.resolve(true) : new Promise((ok) => { const s = document.createElement('script'); s.src = 'https://meet.jit.si/external_api.js'; s.onload = () => ok(true); s.onerror = () => ok(false); document.head.appendChild(s); }));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function fit() {
    const W = innerWidth; const H = innerHeight;
    if (mode === 'full') { Object.assign(geo, { x: 0, y: 0, w: W, h: H }); }
    else {
      if (mode === 'large') { geo.w = Math.min(W - 16, 900); geo.h = Math.min(H - 16, 640); }
      else if (!geo.w || mode === 'small') { geo.w = phone() ? Math.min(W - 24, 260) : 340; geo.h = phone() ? 360 : 460; }
      geo.w = clamp(geo.w, 220, W); geo.h = clamp(geo.h, 200, H);
      geo.x = clamp(geo.x, 0, W - geo.w); geo.y = clamp(geo.y, 0, H - geo.h);
    }
    const win = root.querySelector('.cw-win');
    win.style.cssText = `left:${geo.x}px;top:${geo.y}px;width:${geo.w}px;height:${geo.h}px`;
    const b = root.querySelector('.cw-bub');
    b.style.left = clamp(bub.x, 0, W - 64) + 'px'; b.style.top = clamp(bub.y, 0, H - 64) + 'px';
    root.dataset.mode = mode;
  }
  function drag(el, onMove, onEnd, any) {
    el.addEventListener('pointerdown', (e) => {
      if (!any && e.target.closest('button')) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      root.classList.add('is-drag');
      const sx = e.clientX; const sy = e.clientY; let moved = false;
      const mv = (ev) => { const dx = ev.clientX - sx; const dy = ev.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 5) moved = true; onMove(dx, dy); };
      const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); root.classList.remove('is-drag'); onEnd && onEnd(moved); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }
  function build() {
    root = document.createElement('div');
    root.id = 'callwin';
    root.className = 'cw';
    root.innerHTML = `<div class="cw-win" role="dialog" aria-label="Arama"><div class="cw-bar"><b class="cw-t"></b><span>${CAN_SHARE ? '<button type="button" data-cw="share" title="Ekran paylaş" aria-label="Ekran paylaş">🖥</button>' : ''}<button type="button" data-cw="ppl" title="Katılımcılar" aria-label="Katılımcılar">👥 <i class="cw-n">1</i></button><button type="button" data-cw="min" title="Arka plana al" aria-label="Arka plana al">–</button><button type="button" data-cw="size" title="Büyüt / küçült" aria-label="Büyüt veya küçült">⛶</button><button type="button" data-cw="end" class="cw-end" title="Aramayı bitir" aria-label="Aramayı bitir">✕</button></span></div><div class="cw-host"></div><i class="cw-rs" aria-hidden="true"></i></div><button type="button" class="cw-bub" aria-label="Aramaya dön"></button>`;
    document.body.appendChild(root);
    const win = root.querySelector('.cw-win');
    let o;
    drag(root.querySelector('.cw-bar'), (dx, dy) => { if (mode === 'full') return; geo.x = o.x + dx; geo.y = o.y + dy; fit(); }, () => {});
    root.querySelector('.cw-bar').addEventListener('pointerdown', () => { o = { x: geo.x, y: geo.y }; }, true);
    const rs = root.querySelector('.cw-rs');
    drag(rs, (dx, dy) => { mode = 'free'; geo.w = o.w + dx; geo.h = o.h + dy; fit(); });
    rs.addEventListener('pointerdown', () => { o = { w: geo.w, h: geo.h }; }, true);
    const bb = root.querySelector('.cw-bub');
    let ob;
    bb.addEventListener('pointerdown', () => { ob = { x: bub.x, y: bub.y }; }, true);
    drag(bb, (dx, dy) => { bub.x = ob.x + dx; bub.y = ob.y + dy; fit(); }, (moved) => { if (!moved) restore(); else snap(); }, true);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cw]');
      if (!b) return;
      const k = b.dataset.cw;
      if (k === 'end') close();
      else if (k === 'min') minimise();
      else if (k === 'size') { mode = mode === 'small' ? 'large' : mode === 'large' ? 'full' : 'small'; if (mode === 'small') geo.w = 0; fit(); }
      else if (k === 'ppl') people();
      else if (k === 'share') { if (jitsi) jitsi.executeCommand('toggleShareScreen'); }
    });
    addEventListener('resize', () => root && fit());
  }
  function people() {
    const old = root.querySelector('.cw-ppl'); if (old) { old.remove(); return; }
    const list = jitsi ? jitsi.getParticipantsInfo() : [];
    const d = document.createElement('div'); d.className = 'cw-ppl';
    d.innerHTML = `<b>Aramada (${list.length + 1})</b><ul><li>Sen</li>${list.map((p) => `<li>${esc(p.displayName || 'Katılımcı')}</li>`).join('')}</ul>`;
    root.querySelector('.cw-win').appendChild(d);
  }
  function count() { const n = root && root.querySelector('.cw-n'); if (n && jitsi) n.textContent = String(jitsi.getParticipantsInfo().length + 1); }
  let prev = 'small';
  function minimise() { prev = mode === 'min' ? prev : mode; mode = 'min'; fit(); }
  function restore() { mode = prev === 'min' ? 'small' : prev; fit(); }
  function snap() { bub.x = bub.x + 32 < innerWidth / 2 ? 8 : innerWidth - 72; fit(); }

  function open(c) {
    if (!root) { build(); bub = { x: innerWidth - 76, y: Math.round(innerHeight * 0.35) }; geo.x = innerWidth - (phone() ? 280 : 360); geo.y = 70; }
    if (jitsi) { try { jitsi.dispose(); } catch { /* gone */ } jitsi = null; }
    cur = c; mode = 'small'; geo.w = 0; geo.h = 0;
    root.hidden = false;
    root.querySelector('.cw-t').textContent = `${c.mode === 'video' ? 'Görüntülü' : 'Sesli'} · ${c.title || 'Arama'}`;
    root.querySelector('.cw-bub').textContent = c.mode === 'video' ? '🎥' : '📞';
    const host = root.querySelector('.cw-host');
    host.innerHTML = '<p class="cw-load">Bağlanıyor…</p>';
    fit();
    loadApi().then((ok) => {
      if (cur !== c) return;
      host.innerHTML = '';
      if (ok) {
        jitsi = new window.JitsiMeetExternalAPI('meet.jit.si', { roomName: c.url.split('/').pop(), parentNode: host, width: '100%', height: '100%', configOverwrite: { prejoinPageEnabled: false, startWithVideoMuted: c.mode === 'audio', disableDeepLinking: true }, interfaceConfigOverwrite: { MOBILE_APP_PROMO: false } });
        ['participantJoined', 'participantLeft'].forEach((ev) => jitsi.addEventListener(ev, () => setTimeout(count, 300)));
      } else {
        host.innerHTML = `<iframe title="Arama" allow="camera; microphone; display-capture; autoplay; fullscreen" src="${esc(c.url + '#config.prejoinPageEnabled=false&config.startWithVideoMuted=' + (c.mode === 'audio'))}"></iframe>`;
      }
    });
  }
  function close() {
    cur = null;
    if (jitsi) { try { jitsi.dispose(); } catch { /* gone */ } jitsi = null; }
    if (root) { root.remove(); root = null; }
  }
  return { open, close, active: () => Boolean(cur) };
}
