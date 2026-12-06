// First-time flow for members: choose "only look" or "give jobs"; giving jobs needs two short
// setup screens (connect your own Claude, install Claude in Chrome), each ended by a two-tap confirm.
export const postmanText = (origin, key) => `Her saat başı ofisi kontrol et.
1) GET ${origin}/api/inbox  (başlık: Authorization: Bearer ${key}). "open" 0 ise dur.
2) Her iş için ajan talimatını al: GET ${origin}/api/inbox?training=<ajan>  (aynı başlık).
3) Başlarken POST ${origin}/api/write {"op":"inbox.update","data":{"id":"<iş>","status":"yapiliyor"}}. Bitince status "tamam" + result (en çok 400 karakter) + reply.
4) Yapamazsan blocked yaz. Sayı, hesap, parça uydurma.
5) İşi önce 3-5 satırda eleştir (critique), sonra yap. Dosyayı ${origin}/api/upload ile yükle.`;

export function installOnboard(h) {
  const { state, esc, api, toast, openLayer, closeLayer } = h;
  const role = () => (state.me ? state.me.role : '');
  const applies = () => state.me && (role() === 'member' || role() === 'admin');
  let newKey = null;
  const layerOpen = () => { const l = document.getElementById('layer'); return Boolean(l && !l.hidden); };

  async function reloadMe() {
    const r = await api('/api/auth?a=me');
    if (r && r.user) state.me = r.user;
    return state.me;
  }
  const sheet = (title, body) => openLayer(title, `<div class="ob">${body}</div>`, 'ob-sheet');
  const dots = (n) => `<p class="ob-dots">Adım ${n} / 2</p>`;

  function showMode() {
    sheet('Hoş geldin', `<p class="ob-big">Ofiste ne yapacaksın?</p>
      <button class="ob-btn" type="button" data-ob-mode="view"><b>Sadece görüntüleyeceğim</b><small>Raporları, ekibi ve sohbeti görürüm. İş vermem.</small></button>
      <button class="ob-btn is-primary" type="button" data-ob-mode="work"><b>İş vereceğim</b><small>Ajanlara iş veririm. Önce 2 kısa kurulum var.</small></button>
      <p class="ob-small">Sonra Profilim > Kurulum'dan değiştirebilirsin.</p>`);
  }

  async function showClaude(confirmStep) {
    await reloadMe().catch(() => {});
    const seen = state.me && state.me.keyUsed;
    if (confirmStep) {
      sheet('Emin misin?', `${dots(1)}<p class="ob-big">Claude'u bağladın mı?</p><p class="ob-small">Bağlamadıysan işlerin hiç çalışmaz.</p>
        <button class="ob-btn is-primary" type="button" data-ob-claude-yes><b>Evet, bağladım</b></button>
        <button class="ob-btn" type="button" data-ob-claude-back><b>Hayır, geri dön</b></button>`);
      return;
    }
    sheet('Claude hesabını bağla', `${dots(1)}
      <ol class="ob-ol">
        <li>Aşağıdaki <b>Anahtar oluştur</b> düğmesine bas.</li>
        <li>Çıkan kutudaki yazıyı <b>Kopyala</b>.</li>
        <li><a href="https://claude.ai/code" target="_blank" rel="noopener">claude.ai/code</a> aç. <b>Zamanlanmış görev (rutin)</b> > <b>Yeni</b>.</li>
        <li>Yazıyı oraya <b>yapıştır</b>. Tetikleyici olarak <b>API</b> ekle (yanına <b>Saatlik</b> de ekle). <b>Kaydet</b>.</li>
        <li>Verdiği <b>adresi</b> ve <b>token</b>'ı aşağı yapıştır, <b>Kaydet</b>. Böyle iş verince anında başlar.</li>
        <li>Buraya dön, <b>Yaptım</b> de.</li>
      </ol>
      ${newKey ? `<textarea class="ob-ta" readonly rows="7" aria-label="Kopyalanacak yazı">${esc(postmanText(location.origin, newKey))}</textarea><button class="ob-btn" type="button" data-ob-copy><b>Kopyala</b></button>` : ''}
      <button class="ob-btn${newKey ? '' : ' is-primary'}" type="button" data-ob-key><b>${newKey ? 'Anahtarı yenile' : 'Anahtar oluştur'}</b></button>
      <input class="ob-in" id="ob-wurl" type="url" placeholder="Adres (https://…)" autocomplete="off"><input class="ob-in" id="ob-wtok" type="password" placeholder="Token" autocomplete="off">
      <button class="ob-btn" type="button" data-ob-wake><b>Adres ve token'ı kaydet</b></button>
      <p class="ob-small">Anında başlama: <b>${state.me && state.me.wake ? 'açık ✓' : 'kapalı (iş en geç saat başı alınır)'}</b></p>
      <p class="ob-small">Bağlantı durumu: <b>${seen ? 'Claude\'u gördük ✓' : 'henüz görmedik (görev çalışınca ✓ olur)'}</b></p>
      <button class="ob-btn is-primary" type="button" data-ob-claude-done${state.me && state.me.keyUsed !== undefined ? '' : ''}><b>Yaptım</b></button>`);
  }

  function showChrome(confirmStep) {
    if (confirmStep) {
      sheet('Emin misin?', `${dots(2)}<p class="ob-big">Chrome eklentisini kurdun mu?</p><p class="ob-small">Kurmadıysan Instagram ve TikTok işleri yapılmaz.</p>
        <button class="ob-btn is-primary" type="button" data-ob-chrome-yes><b>Evet, kurdum</b></button>
        <button class="ob-btn" type="button" data-ob-chrome-back><b>Hayır, geri dön</b></button>`);
      return;
    }
    sheet('Claude in Chrome kur', `${dots(2)}
      <ol class="ob-ol">
        <li>Bilgisayarda <b>Chrome</b> aç.</li>
        <li><a href="https://claude.ai/chrome" target="_blank" rel="noopener">claude.ai/chrome</a> adresine git.</li>
        <li><b>Chrome'a ekle</b> düğmesine bas. Sonra <b>Eklenti ekle</b>.</li>
        <li>Eklentiye <b>kendi Claude hesabınla</b> giriş yap.</li>
        <li>Chrome'dan <b>Instagram</b> ve <b>TikTok</b>'a kendi hesabınla giriş yap.</li>
        <li>Buraya dön, <b>Yaptım</b> de.</li>
      </ol>
      <button class="ob-btn is-primary" type="button" data-ob-chrome-done><b>Yaptım</b></button>`);
  }

  let viewSetup = false; let modeShown = false;
  const obKey = () => 'ob3_' + (state.me ? state.me.id : '');
  const firstTime = () => { try { return !localStorage.getItem(obKey()); } catch { return false; } };
  function next() {
    if (!applies()) return;
    // Eski üyeler de ilk kez giriş yapıyormuş gibi baştan başlar: önce mod seçimi.
    if (!modeShown && firstTime()) { modeShown = true; showMode(); return; }
    if (!state.me.mode) { showMode(); return; }
    // "Sadece görüntüle" seçmiş eski üyeler de Claude bağlama ve Chrome kurulumunu görsün.
    if (state.me.mode === 'view' && !(state.me.onboard.claude && state.me.onboard.chrome)) viewSetup = true;
    if (state.me.mode === 'work' || viewSetup) {
      if (!state.me.onboard.claude) { showClaude(false); return; }
      if (!state.me.onboard.chrome) { showChrome(false); return; }
    }
    checkMap();
  }

  // Zihin (uzmanlık) haritası: önceden kayıt olmuş olsa bile hiç doldurmadıysa ilk girişte sorulur.
  let mapAsked = false; let mapTries = 0;
  async function checkMap() {
    if (mapAsked || !applies()) return;
    mapAsked = true;
    try {
      const [me, list] = await Promise.all([api('/api/academy?a=me'), api('/api/academy?a=list')]);
      if (Object.keys(me.skills || {}).length) return;
      if (layerOpen()) { mapAsked = false; if (++mapTries < 8) setTimeout(checkMap, 5000); return; }
      showMap(list.skills, list.levels);
    } catch {}
  }
  function showMap(skills, levels) {
    sheet('Zihin haritan', `<p class="ob-big">Hangi işte ne kadar iyisin?</p>
      <p class="ob-small">Her beceri için seç. Ajanlar işi buna göre ayarlar. Sonra Profilim'den değiştirirsin.</p>
      <div class="ob-skills">${skills.map((s) => `<label><span>${esc(s)}</span><select data-ob-skill="${esc(s)}"><option value="">Seçilmedi</option>${levels.map((l) => `<option>${esc(l)}</option>`).join('')}</select></label>`).join('')}</div>
      <button class="ob-btn is-primary" type="button" data-ob-map-save><b>Kaydet</b></button>
      <button class="ob-btn" type="button" data-ob-map-skip><b>Sonra</b></button>`);
  }

  // Permissions: notifications, microphone, camera. Browsers only ask on a click.
  const permState = () => {
    const n = 'Notification' in window ? Notification.permission : 'yok';
    return { n };
  };
  function showPerms() {
    const { n } = permState();
    const t = (v) => (v === 'granted' ? 'açık ✓' : v === 'denied' ? 'engelli (tarayıcı ayarından aç)' : v === 'yok' ? 'bu cihazda yok' : 'bekliyor');
    sheet('İzinler', `<p class="ob-big">Bildirim, mikrofon, kamera</p>
      <p class="ob-small">Bildirim: <b>${t(n)}</b>. Mikrofon ve kamera sesli/görüntülü arama için. Sadece aramada kullanılır.</p>
      <button class="ob-btn is-primary" type="button" data-ob-perms><b>İzin iste</b></button>
      <button class="ob-btn" type="button" data-ob-perms-skip><b>Sonra</b></button>`);
  }
  async function askPerms() {
    try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch {}
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        s.getTracks().forEach((x) => x.stop());
      }
    } catch { try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((x) => x.stop()); } catch {} }
    try { localStorage.setItem('office.perms', '1'); } catch {}
    showPerms();
  }
  function permsOnce() {
    let seen = false; try { seen = localStorage.getItem('office.perms') === '1'; } catch {}
    if (!seen && !layerOpen()) showPerms();
  }

  // Panel > Profilim > Kurulum can open any step again.
  const open = (what) => { if (what === 'perms') showPerms(); else if (what === 'mode') showMode(); else if (what === 'chrome') showChrome(false); else showClaude(false); };

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t || !layerOpen() || !document.getElementById('layer').contains(t)) return;
    try {
      if (t.dataset.obMode) {
        const r = await api('/api/auth?a=mode-set', { method: 'POST', body: { mode: t.dataset.obMode } });
        state.me.mode = r.mode; try { localStorage.setItem(obKey(), '1'); } catch { /* ignore */ } closeLayer(); h.refreshMe && h.refreshMe();
        next();
        return;
      }
      if (t.hasAttribute('data-ob-key')) { const r = await api('/api/auth?a=key-create', { method: 'POST', body: {} }); newKey = r.token; await showClaude(false); return; }
      if (t.hasAttribute('data-ob-map-skip')) { closeLayer(); return; }
      if (t.hasAttribute('data-ob-map-save')) {
        const sel = [...document.querySelectorAll('select[data-ob-skill]')].filter((x) => x.value);
        if (!sel.length) { toast('En az bir beceri seç.'); return; }
        for (const x of sel) await api('/api/academy?a=skill', { method: 'POST', body: { skill: x.dataset.obSkill, level: x.value } });
        closeLayer(); toast('Zihin haritan kaydedildi.'); if (state.acad) state.acad.me = null; return;
      }
      if (t.hasAttribute('data-ob-perms')) { await askPerms(); return; }
      if (t.hasAttribute('data-ob-perms-skip')) { try { localStorage.setItem('office.perms', '1'); } catch {} closeLayer(); return; }
      if (t.hasAttribute('data-ob-wake')) {
        await api('/api/auth?a=wake-set', { method: 'POST', body: { url: document.getElementById('ob-wurl').value, token: document.getElementById('ob-wtok').value } });
        await showClaude(false); toast('Kaydedildi. İş verince anında başlar.'); return;
      }
      if (t.hasAttribute('data-ob-copy')) { try { await navigator.clipboard.writeText(postmanText(location.origin, newKey)); toast('Kopyalandı.'); } catch { toast('Kopyalanamadı, yazıyı elle seç.'); } return; }
      if (t.hasAttribute('data-ob-claude-done')) {
        if (!newKey && !(state.me.keyUsed)) { toast('Önce anahtar oluştur.'); return; }
        showClaude(true); return;
      }
      if (t.hasAttribute('data-ob-claude-back')) { showClaude(false); return; }
      if (t.hasAttribute('data-ob-claude-yes')) { await api('/api/auth?a=onboard-step', { method: 'POST', body: { step: 'claude' } }); await reloadMe(); newKey = null; showChrome(false); return; }
      if (t.hasAttribute('data-ob-chrome-done')) { showChrome(true); return; }
      if (t.hasAttribute('data-ob-chrome-back')) { showChrome(false); return; }
      if (t.hasAttribute('data-ob-chrome-yes')) { await api('/api/auth?a=onboard-step', { method: 'POST', body: { step: 'chrome' } }); await reloadMe(); closeLayer(); setTimeout(checkMap, 400); toast('Hazırsın. Artık iş verebilirsin.'); h.renderView(); return; }
    } catch (err) { toast(err.message); }
  });

  // Called when someone tries to give a job without being set up: open the right screen.
  function fix() {
    if (!applies()) return;
    if (state.me.mode !== 'work') { showMode(); return; }
    next();
  }
  const ready = () => !applies() || Boolean(state.me.mode === 'work' && state.me.onboard.claude && state.me.onboard.chrome);

  return { next, open, applies, fix, ready, permsOnce, layerOpen };
}
