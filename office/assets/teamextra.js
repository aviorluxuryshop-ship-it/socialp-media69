// Ekip extras: files/photos/video/voice messages, emoji + reactions, shared whiteboard.
const EMOJI = ['😀','😂','😍','🙏','👍','👏','🔥','🎉','❤️','😎','🤔','😮','😢','😡','💪','✅','❌','⭐','🚀','👀','🙌','😅','🥳','💯'];
const QUICK = ['👍', '❤️', '😂', '🔥', '👏', '🙏'];

export function installTeamExtra(h, tc) {
  const { esc, api, toast, $, ago } = h;

  async function uploadFile(file) {
    if (file.size > 100 * 1024 * 1024) throw new Error('Dosya en fazla 100 MB olabilir.');
    const meta = await api('/api/upload', { method: 'POST', body: { name: file.name || 'dosya', type: file.type || 'application/octet-stream', size: file.size } });
    for (let n = 0; n < meta.parts; n += 1) {
      const res = await fetch(`/api/upload?id=${encodeURIComponent(meta.id)}&part=${n}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file.slice(n * meta.partSize, (n + 1) * meta.partSize), credentials: 'same-origin' });
      if (!res.ok) throw new Error('Dosya yüklenemedi.');
    }
    return { id: meta.id, name: file.name || 'dosya', type: file.type || '', size: file.size };
  }
  async function sendFile(file, kind) {
    toast('Gönderiliyor…');
    const f = await uploadFile(file);
    await api('/api/team?a=send', { method: 'POST', body: { ch: tc.ch, text: '', file: { ...f, kind } } });
  }

  // ---- message body for a file
  function fileHtml(m) {
    const f = m.file;
    if (!f) return '';
    const u = `/api/file?id=${encodeURIComponent(f.id)}`;
    if (/^image\//.test(f.type)) return `<a href="${u}" target="_blank" rel="noopener"><img class="tc-img" src="${u}" alt="${esc(f.name)}" loading="lazy"></a>`;
    if (/^video\//.test(f.type)) return `<video class="tc-vid" src="${u}" controls playsinline preload="metadata"></video>`;
    if (/^audio\//.test(f.type) || f.kind === 'voice') return `<audio class="tc-aud" src="${u}" controls preload="metadata"></audio>`;
    return `<a class="mini-btn" href="${u}&dl=1" target="_blank" rel="noopener">⬇ ${esc(f.name)}</a>`;
  }
  function reactsHtml(m) {
    const r = m.reacts || {};
    const mine = (l) => l.includes(tc.me);
    const chips = Object.entries(r).map(([e, l]) => `<button type="button" class="tc-re${mine(l) ? ' is-on' : ''}" data-tc-react="${esc(m.id)}" data-em="${esc(e)}">${e} ${l.length}</button>`).join('');
    return `<div class="tc-res">${chips}<button type="button" class="tc-re tc-re-add" data-tc-reacts="${esc(m.id)}" aria-label="Tepki ekle">😊</button></div>`;
  }

  // ---- composer
  const composer = () => `<button class="mini-btn tc-ic" type="button" data-tc-emoji aria-label="Emoji" title="Emoji">😊</button><button class="mini-btn tc-ic" type="button" data-tc-at aria-label="Birini etiketle" title="@ etiketle">@</button><button class="mini-btn tc-ic" type="button" data-tc-attach aria-label="Fotoğraf, video veya dosya ekle" title="Fotoğraf / video / dosya">📎</button><button class="mini-btn tc-ic" type="button" data-tc-mic aria-label="Sesli mesaj kaydet" title="Sesli mesaj">🎤</button><input id="tc-file" type="file" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.zip" hidden>`;

  let rec = null;
  async function micToggle(btn) {
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Bu tarayıcı ses kaydını desteklemiyor.'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast('Mikrofon izni verilmedi.'); return; }
    const mr = new MediaRecorder(stream); const chunks = []; const t0 = Date.now();
    rec = mr;
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      stream.getTracks().forEach((x) => x.stop()); rec = null; btn.classList.remove('is-rec'); btn.textContent = '🎤';
      if (Date.now() - t0 < 700) return;
      const type = mr.mimeType || 'audio/webm';
      const ext = /mp4/.test(type) ? 'm4a' : 'webm';
      try { await sendFile(new File(chunks, `ses-${Date.now()}.${ext}`, { type }), 'voice'); await tc.reload(); } catch (e) { toast(e.message); }
    };
    mr.start(); btn.classList.add('is-rec'); btn.textContent = '⏹';
    toast('Kayıt başladı. Bitirmek için tekrar dokun.');
  }
  function emojiPop() {
    const old = $('#tc-emo'); if (old) { old.remove(); return; }
    const d = document.createElement('div'); d.id = 'tc-emo'; d.className = 'tc-emo';
    d.innerHTML = EMOJI.map((e) => `<button type="button" data-emo="${e}">${e}</button>`).join('');
    $('#tc-form').appendChild(d);
  }
  function reactPop(id, anchor) {
    const old = $('#tc-rp'); if (old) old.remove();
    const d = document.createElement('div'); d.id = 'tc-rp'; d.className = 'tc-rp';
    d.innerHTML = QUICK.map((e) => `<button type="button" data-tc-react="${esc(id)}" data-em="${e}">${e}</button>`).join('');
    anchor.parentNode.appendChild(d);
  }

  const mention = (text) => {
    let t = esc(text);
    (tc.members || []).forEach((u) => { const n = esc(u.name); t = t.split('@' + n).join(`<b class="tc-men">@${n}</b>`); });
    return t;
  };
  function atPop() {
    const old = $('#tc-emo'); if (old) old.remove();
    const d = document.createElement('div'); d.id = 'tc-emo'; d.className = 'tc-emo tc-at';
    d.innerHTML = (tc.members || []).filter((u) => u.id !== tc.me).map((u) => `<button type="button" data-at="${esc(u.name)}">@${esc(u.name)}</button>`).join('') || '<small>Kimse yok</small>';
    $('#tc-form').appendChild(d);
  }
  const historyHtml = () => '<section class="tc-hist"><h3 class="tc-sh">Arama geçmişi</h3><ul id="tc-hlist" class="tc-hl"><li class="ac-mute">Yükleniyor…</li></ul></section>';
  async function historyLoad() {
    try {
      const r = await api('/api/team?a=calls');
      const el = $('#tc-hlist'); if (!el) return;
      const chName = (ch) => { if (ch === 'genel') return 'Genel'; const o = ch.split(':').slice(1).find((x) => x !== tc.me); const m = (tc.members || []).find((u) => u.id === o); return m ? m.name : 'Mesaj'; };
      el.innerHTML = r.calls.length ? r.calls.map((c) => `<li><span>${c.mode === 'video' ? '🎥' : '📞'} <b>${esc(c.name)}</b> · ${esc(chName(c.ch))} · ${esc(ago(c.at))}</span><button class="mini-btn" type="button" data-tc-hist="${esc(c.ch)}" data-mode="${c.mode}">Katıl</button></li>`).join('') : '<li class="ac-mute">Henüz arama yok.</li>';
    } catch { /* ignore */ }
  }

  // ---- whiteboard
  const bd = { strokes: [], total: 0, epoch: 0, color: '#111111', w: 3, timer: null, cur: null, queue: [] };
  function boardHtml() {
    const cols = ['#111111', '#e5383b', '#2b9348', '#1d4ed8', '#f59e0b', '#9333ea', '#ffffff'];
    return `<section class="tc-board"><div class="tc-bh"><h3 class="tc-sh">Ortak beyaz tahta</h3><span class="tc-bt">${cols.map((c) => `<button type="button" class="tc-col${c === bd.color ? ' is-on' : ''}" style="background:${c}" data-bd-col="${c}" aria-label="Renk ${c}"></button>`).join('')}<select id="bd-w" aria-label="Kalınlık"><option value="2">İnce</option><option value="4" selected>Orta</option><option value="10">Kalın</option></select><button class="mini-btn" type="button" data-bd-img>Resim ekle</button><button class="mini-btn" type="button" data-bd-save>PNG kaydet</button><input id="bd-file" type="file" accept="image/*" hidden><button class="mini-btn" type="button" data-bd-clear>Temizle</button></span></div><canvas id="bd-cv" class="tc-cv" width="1200" height="640"></canvas><p class="ac-mute">Herkes aynı anda çizer. Beyaz renk silgi gibi çalışır.</p></section>`;
  }
  function drawStroke(ctx, k) {
    const W = ctx.canvas.width; const H = ctx.canvas.height;
    ctx.strokeStyle = k.c; ctx.lineWidth = k.w * (W / 1200); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    k.p.forEach((q, i) => (i ? ctx.lineTo(q[0] * W, q[1] * H) : ctx.moveTo(q[0] * W, q[1] * H)));
    if (k.p.length === 1) ctx.lineTo(k.p[0][0] * W + 0.1, k.p[0][1] * H);
    ctx.stroke();
  }
  const imgs = new Map();
  function getImg(id) {
    let im = imgs.get(id);
    if (!im) { im = new Image(); im.onload = () => redraw(); im.src = `/api/file?id=${encodeURIComponent(id)}`; imgs.set(id, im); }
    return im;
  }
  function drawAny(ctx, k) {
    if (!k.img) { drawStroke(ctx, k); return; }
    const im = getImg(k.img);
    if (im.complete && im.naturalWidth) ctx.drawImage(im, k.x * ctx.canvas.width, k.y * ctx.canvas.height, k.w * ctx.canvas.width, k.h * ctx.canvas.height);
  }
  function redraw() {
    const cv = $('#bd-cv'); if (!cv) return;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    bd.strokes.forEach((k) => drawAny(ctx, k));
  }
  async function boardImage(file) {
    const f = await uploadFile(file);
    const im = new Image();
    await new Promise((ok) => { im.onload = ok; im.onerror = ok; im.src = URL.createObjectURL(file); });
    const cv = $('#bd-cv'); const ar = (im.naturalWidth || 1) / (im.naturalHeight || 1) / (cv.width / cv.height);
    let w = 0.4; let hh = w / ar; if (hh > 0.7) { hh = 0.7; w = hh * ar; }
    await api('/api/team?a=board-add', { method: 'POST', body: { strokes: [{ img: f.id, x: 0.05, y: 0.05, w, h: hh }] } });
    await syncAfterOwn();
  }
  function boardSave() {
    const cv = $('#bd-cv'); if (!cv) return;
    cv.toBlob((b) => { if (!b) { toast('Kaydedilemedi.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `beyaz-tahta-${Date.now()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
  }
  async function boardPull() {
    const cv = $('#bd-cv'); if (!cv) return;
    const r = await api(`/api/team?a=board&from=${bd.strokes.length}`);
    if (r.epoch !== bd.epoch) { bd.epoch = r.epoch; bd.strokes = []; const all = await api('/api/team?a=board&from=0'); bd.strokes = all.strokes; redraw(); return; }
    if (r.strokes.length) { const ctx = cv.getContext('2d'); r.strokes.forEach((k) => { bd.strokes.push(k); drawAny(ctx, k); }); }
  }
  async function boardFlush() {
    if (!bd.queue.length) return;
    const send = bd.queue.splice(0, 20);
    try { await api('/api/team?a=board-add', { method: 'POST', body: { strokes: send } }); if (!bd.cur) await syncAfterOwn(); } catch (e) { toast(e.message); }
  }
  function boardInit() {
    const cv = $('#bd-cv'); if (!cv || cv.dataset.init) return;
    cv.dataset.init = '1';
    cv.style.touchAction = 'none';
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    const pt = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); bd.cur = { c: bd.color, w: Number($('#bd-w').value) || 4, p: [pt(e)] }; drawStroke(ctx, bd.cur); });
    cv.addEventListener('pointermove', (e) => { if (!bd.cur) return; bd.cur.p.push(pt(e)); drawStroke(ctx, { ...bd.cur, p: bd.cur.p.slice(-2) }); });
    const end = () => { if (!bd.cur) return; const k = bd.cur; bd.cur = null; bd.queue.push(k); boardFlush(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    boardPull().catch(() => {});
    if (bd.timer) clearInterval(bd.timer);
    bd.timer = setInterval(() => { if (!$('#bd-cv')) { clearInterval(bd.timer); bd.timer = null; return; } if (!document.hidden && !bd.cur && !bd.queue.length) boardPull().catch(() => {}); }, 3000);
  }
  // own strokes were already pushed locally; pull dedupe: after a flush the server list includes them, so count by server total.
  async function syncAfterOwn() { bd.strokes = []; const all = await api('/api/team?a=board&from=0'); bd.epoch = all.epoch; bd.strokes = all.strokes; redraw(); }

  async function click(t) {
    if (t.hasAttribute('data-tc-at')) { atPop(); return true; }
    if (t.dataset.at) { const i = $('#tc-in'); i.value += '@' + t.dataset.at + ' '; i.focus(); const p = $('#tc-emo'); if (p) p.remove(); return true; }
    if (t.dataset.tcHist) { tc.join(t.dataset.tcHist, t.dataset.mode); return true; }
    if (t.hasAttribute('data-bd-img')) { $('#bd-file').click(); return true; }
    if (t.hasAttribute('data-bd-save')) { boardSave(); return true; }
    if (t.hasAttribute('data-tc-emoji')) { emojiPop(); return true; }
    if (t.dataset.emo) { const i = $('#tc-in'); i.value += t.dataset.emo; i.focus(); return true; }
    if (t.hasAttribute('data-tc-attach')) { $('#tc-file').click(); return true; }
    if (t.hasAttribute('data-tc-mic')) { await micToggle(t); return true; }
    if (t.dataset.tcReacts) { reactPop(t.dataset.tcReacts, t); return true; }
    if (t.dataset.tcReact) { await api('/api/team?a=react', { method: 'POST', body: { id: t.dataset.tcReact, emoji: t.dataset.em } }); await tc.reload(); return true; }
    if (t.dataset.bdCol) { bd.color = t.dataset.bdCol; document.querySelectorAll('.tc-col').forEach((b) => b.classList.toggle('is-on', b === t)); return true; }
    if (t.hasAttribute('data-bd-clear')) { if (confirm('Beyaz tahta herkes için silinsin mi?')) { await api('/api/team?a=board-clear', { method: 'POST', body: {} }); await syncAfterOwn(); } return true; }
    return false;
  }
  function onChange(e) {
    if (e.target.id === 'bd-file') { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) boardImage(f).catch((er) => toast(er.message)); return; }
    if (e.target.id !== 'tc-file') return;
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (f) sendFile(f, '').then(() => tc.reload()).catch((er) => toast(er.message));
  }
  return { mention, historyHtml, historyLoad, fileHtml, reactsHtml, composer, boardHtml, boardInit, click, onChange, syncAfterOwn };
}
