// Incoming calls: poll for a fresh call in my channels and show a full-screen ring (sound + vibration) with Kabul / Reddet.
export function installCalls(h) {
  const { state, api } = h;
  const seen = new Set();
  let box = null; let ctx = null; let beat = null; let timer = null;

  function stopRing() {
    if (beat) { clearInterval(beat); beat = null; }
    try { navigator.vibrate && navigator.vibrate(0); } catch { /* ignore */ }
    if (ctx) { try { ctx.close(); } catch { /* ignore */ } ctx = null; }
    if (box) { box.remove(); box = null; }
  }
  function tone() {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25].forEach((d) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.value = 760; g.gain.value = 0.15; o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.18); });
    } catch { /* sound blocked until a tap */ }
    try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch { /* ignore */ }
  }
  function show(r) {
    stopRing();
    box = document.createElement('div');
    box.className = 'incall';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-label', 'Gelen arama');
    box.innerHTML = `<div class="incall-box"><div class="incall-pulse" aria-hidden="true">${r.mode === 'video' ? '🎥' : '📞'}</div><h3>Socialp Media arıyor</h3><p>${h.esc(r.name)} · ${r.mode === 'video' ? 'görüntülü' : 'sesli'} arama</p><div class="incall-act"><button type="button" class="incall-no">Reddet</button><button type="button" class="incall-yes">Kabul</button></div></div>`;
    document.body.appendChild(box);
    box.querySelector('.incall-no').addEventListener('click', stopRing);
    box.querySelector('.incall-yes').addEventListener('click', () => { stopRing(); if (state.tc && state.tc.join) state.tc.join(r.ch, r.mode).catch(() => {}); });
    tone(); beat = setInterval(tone, 2200);
    setTimeout(() => { if (box && box.dataset.id === r.id) stopRing(); }, 58000);
    box.dataset.id = r.id;
  }
  async function poll() {
    if (document.hidden || !state.me || box) return;
    try {
      const { ring } = await api('/api/team?a=ring');
      if (ring && !seen.has(ring.id)) { seen.add(ring.id); show(ring); }
    } catch { /* offline or signed out */ }
  }
  function start() { if (!timer) { timer = setInterval(poll, 5000); poll(); } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  return { start };
}
