// Agent Academy page: every agent's training, versions, learnings, my profile and skills, performance.
import { runFor, MODEL_LABEL, EFFORT_LABEL } from '/lib/models.js';

export function installAcademy(h) {
  const { state, $, esc, api, toast, pgHead, agentName, AGENTS, ago, DEPT_BY_ID } = h;
  const isFounder = () => (state.me ? state.me.role === 'founder' : true);
  const ac = (state.acad = state.acad || { tab: 'ajanlar', list: null, open: null, detail: null, hist: null, learn: null, me: null, perf: null, exams: null, teach: null, tags: null, accts: null, key: null, newKey: null, loading: {} });
  const agents = () => AGENTS.filter((a) => !a.human);

  async function load(key, fn) {
    if (ac.loading[key]) return;
    ac.loading[key] = true;
    try { await fn(); } catch (err) { toast(err.message); } finally { ac.loading[key] = false; h.renderView(); }
  }
  const ensure = () => {
    if (!ac.list) load('list', async () => { ac.list = await api('/api/academy?a=list'); });
    if (ac.tab === 'ogrenim' && isFounder() && !ac.learn) load('learn', async () => { ac.learn = (await api('/api/academy?a=learn')).items; });
    if (ac.tab === 'ben' && !ac.me) load('me', async () => { ac.me = await api('/api/academy?a=me'); });
    if (!ac.tags) load('tags', async () => { ac.tags = (await api('/api/academy?a=tags')).tags; });
    if (ac.tab === 'ben' && !ac.key) load('key', async () => { ac.key = await api('/api/auth?a=key-status'); });
    if (ac.tab === 'hesap' && !ac.accts) load('accts', async () => { ac.accts = await api('/api/academy?a=accounts'); });
    if (ac.tab === 'sinav' && !ac.exams) load('exams', async () => { ac.exams = (await api('/api/academy?a=exams')).items; });
    if (ac.tab === 'ogrenim' && !ac.teach) load('teach', async () => { ac.teach = (await api('/api/academy?a=teach')).items; });
    if ((ac.tab === 'perf' || ac.tab === 'kars' || ac.open) && !ac.perf) load('perf', async () => { ac.perf = await api('/api/academy?a=perf'); });
    if (ac.open && !ac.detail) load('detail', async () => {
      const t = ac.open;
      const [p, hi] = await Promise.all([t === 'master' ? null : api('/api/academy?a=prompt&agent=' + encodeURIComponent(t)), api('/api/academy?a=history&target=' + encodeURIComponent(t))]);
      ac.detail = p || { agent: 'master' }; ac.hist = hi;
      if (t === 'master') ac.detail.expert = (await api('/api/academy?a=prompt&agent=' + agents()[0].id)).master_text;
    });
  };

  const tabs = [['ajanlar', 'Ajanlar'], ['kars', 'Karşılaştırma'], ['sinav', 'Sınavlar'], ['ogrenim', 'Öğrenme merkezi'], ['perf', 'Performans'], ['hesap', 'Hesaplarım'], ['ben', 'Profilim']];

  const spark = (arr) => (arr && arr.length ? `<span class="ac-spark" aria-label="Son puanlar">${arr.map((n) => `<i style="height:${n * 4}px"></i>`).join('')}</span>` : '');
  function profileHtml(id) {
    const a = AGENTS.find((x) => x.id === id) || {};
    const r = runFor(id);
    const c = ac.perf && ac.perf.cards[id];
    const tags = (ac.tags && ac.tags[id]) || [];
    return `<div class="ac-card"><div><b>${esc(a.name || id)}</b> · ${esc((DEPT_BY_ID[a.dept] || {}).name || '')}</div><p>${esc(a.brief || a.role || '')}</p>
      <p><small>Model: ${esc(MODEL_LABEL[r.model] || r.model)} · Çaba: ${esc(EFFORT_LABEL[r.effort] || r.effort)}</small></p>
      ${tags.length ? `<div class="ac-tags">${tags.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
      ${c ? `<p><small>${c.avg !== null ? `Puan ${c.avg}/5 (${c.ratings})` : 'Puan: yeterli veri yok'} · ${c.jobs} iş, ${c.done} tamam${c.exam ? ` · son sınav ${c.exam.score}/100` : ' · sınav yok'}${c.usage ? ` · ${c.usage.tokens} token${c.usage.costUsd ? ', $' + c.usage.costUsd : ''}` : ''}</small> ${spark(c.trend)}</p>` : ''}</div>`;
  }

  function detailHtml() {
    const t = ac.open;
    const name = t === 'master' ? 'Ortak prompt (tüm ajanlar)' : agentName(t);
    if (!ac.detail || !ac.hist) return `<p class="ac-mute">Yükleniyor…</p>`;
    const d = ac.detail;
    const hist = ac.hist;
    const editable = isFounder();
    const text = t === 'master' ? d.expert : d.expert;
    const versions = [{ v: 0, label: 'Yerleşik metin', active: hist.current === 0 }, ...hist.versions.slice().reverse().map((x) => ({ v: x.v, label: `Sürüm ${x.v} · ${ago(x.at)}${x.note ? ' · ' + x.note : ''}`, active: x.active }))];
    return `<div class="ac-detail">
      <button class="link-btn" type="button" data-ac-back>← Tüm ajanlar</button>
      <h3 class="ac-h">${esc(name)}</h3>
      ${t !== 'master' ? profileHtml(t) : ''}
      ${t !== 'master' ? `<details class="ac-final"><summary>Ajanın kullandığı gerçek nihai talimat (ortak + uzmanlık + eğitim + onaylı öğrenme)</summary><pre class="ac-pre">${esc(d.prompt || '')}</pre></details>` : ''}
      ${editable ? `<label class="ac-l" for="ac-text">${t === 'master' ? 'Ortak prompt' : 'Uzmanlık promptu'}</label>
        <textarea id="ac-text" class="ac-ta" rows="14" maxlength="20000">${esc(text || '')}</textarea>
        <input id="ac-note" class="ac-in" maxlength="200" placeholder="Değişiklik notu (isteğe bağlı)">
        <button class="mini-btn is-primary" type="button" data-ac-save>Yeni sürüm olarak kaydet</button>`
      : `<pre class="ac-pre">${esc(text || '')}</pre>`}
      <h4 class="ac-h2">Sürüm geçmişi</h4>
      <ul class="ac-vers">${versions.map((v) => `<li class="${v.active ? 'is-on' : ''}"><span>${esc(v.label)}${v.active ? ' · <b>kullanımda</b>' : ''}</span>${editable && !v.active ? `<button class="mini-btn" type="button" data-ac-roll="${v.v}">Buna dön</button>` : ''}</li>`).join('')}</ul>
    </div>`;
  }

  function agentsHtml() {
    if (!ac.list) return '<p class="ac-mute">Yükleniyor…</p>';
    if (ac.open) return detailHtml();
    const byId = Object.fromEntries(ac.list.agents.map((a) => [a.id, a]));
    return `<button class="ac-row" type="button" data-ac-open="master"><span><b>Ortak master prompt</b><small>Tüm ajanlara eklenir</small></span><em>${ac.list.master.custom ? 'v' + ac.list.master.v : 'yerleşik'}</em></button>
      ${agents().map((a) => { const c = byId[a.id] || {}; return `<button class="ac-row" type="button" data-ac-open="${esc(a.id)}"><span><b>${esc(a.name)}</b><small>${esc(a.role)}</small></span><em>${c.custom ? 'v' + c.v : 'yerleşik'}</em></button>`; }).join('')}`;
  }

  function learnHtml() {
    if (!isFounder()) return '<p class="ac-mute">Öğrenme önerilerini yalnızca kurucu onaylar.</p>';
    if (!ac.learn || !ac.teach) return '<p class="ac-mute">Yükleniyor…</p>';
    const teach = `<h4 class="ac-h2">Ajanlar arası eğitim kayıtları</h4>` + (ac.teach.length ? ac.teach.map((t) => `<div class="ac-card"><div><b>${esc(agentName(t.from))}</b> → <b>${esc(agentName(t.to))}</b> · ${esc(t.topic || '')} · <small>${esc(ago(t.at))}</small></div><p>${esc(t.text)}</p></div>`).join('') : '<p class="ac-mute">Henüz kayıt yok. Bir ajan başka bir ajana uzmanlık aktarınca burada görünür.</p>');
    if (!ac.learn.length) return teach +  '<p class="ac-mute">Henüz öğrenme önerisi yok. Ajanlar gerçek bir işten ders çıkarınca burada onayını bekler. Onaylanmayan bilgi talimata girmez.</p>';
    return ac.learn.map((l) => `<div class="ac-card"><div><b>${esc(agentName(l.agent))}</b> · ${esc(l.category)} · <small>${esc(ago(l.at))}</small></div><p>${esc(l.text)}</p>
      ${l.status === 'onay_bekliyor' ? `<button class="mini-btn is-primary" type="button" data-ac-ln="${esc(l.id)}" data-ok="1">Onayla</button> <button class="mini-btn" type="button" data-ac-ln="${esc(l.id)}" data-ok="0">Reddet</button>` : `<small>${l.status === 'onaylandi' ? 'Onaylandı, talimata eklendi' : 'Reddedildi'}</small>`}</div>`).join('') + teach;
  }

  function compareHtml() {
    if (!ac.perf) return '<p class="ac-mute">Yükleniyor…</p>';
    const rows = agents().map((a) => ({ a, c: ac.perf.cards[a.id] || {}, r: runFor(a.id) }));
    rows.sort((x, y) => (y.c.avg || 0) - (x.c.avg || 0));
    return `<p class="ac-mute">Veri olmayan ajanda "–" yazar. Puan ve oran uydurulmaz.</p><div class="ac-tbl"><table><thead><tr><th>Ajan</th><th>Model</th><th>Puan</th><th>İş</th><th>Tamam %</th><th>Kalite geçiş %</th><th>Sınav</th></tr></thead><tbody>${rows.map(({ a, c, r }) => `<tr><td>${esc(a.name)}</td><td>${esc(MODEL_LABEL[r.model] || r.model)} / ${esc(EFFORT_LABEL[r.effort] || r.effort)}</td><td>${c.avg !== null && c.avg !== undefined ? c.avg : '–'}</td><td>${c.jobs ?? '–'}</td><td>${c.doneRate ?? '–'}</td><td>${c.qcPassRate ?? '–'}</td><td>${c.exam ? c.exam.score : '–'}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function examHtml() {
    if (!ac.exams) return '<p class="ac-mute">Yükleniyor…</p>';
    const ST = { bekliyor: 'Ajan cevaplıyor', degerlendirme: 'Kalite ajanı değerlendiriyor', tamam: 'Tamamlandı', iptal: 'İptal' };
    return `<p class="ac-mute">Uygulamalı sınav, ajana gerçek bir görev verir. Ajanı postacı yaptırır, kalite ajanı puanlar. Puan 0-100.</p>
      ${isFounder() ? `<select id="ac-xa" class="ac-in">${agents().map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select><button class="mini-btn is-primary" type="button" data-ac-exam>Sınav aç</button>` : ''}
      ${ac.exams.length ? ac.exams.map((e) => `<div class="ac-card"><div><b>${esc(agentName(e.agent))}</b> · ${esc(ST[e.status] || e.status)}${e.score !== undefined ? ` · <b>${e.score}/100</b>` : ''} · <small>${esc(ago(e.at))}</small></div><p>${esc(e.task)}</p>${e.notes ? `<p><small>Değerlendirme: ${esc(e.notes)}</small></p>` : ''}</div>`).join('') : '<p class="ac-mute">Henüz sınav yok.</p>'}`;
  }

  function perfHtml() {
    if (!ac.perf) return '<p class="ac-mute">Yükleniyor…</p>';
    const rows = agents().map((a) => ({ a, c: ac.perf.cards[a.id] })).filter((x) => x.c);
    return `<p class="ac-mute">Kapsam: ${esc(ac.perf.scope)}. Puan yalnızca gerçek değerlendirmeden hesaplanır; 3'ten az puanda "yeterli veri yok" yazar.</p>` +
      rows.map(({ a, c }) => `<div class="ac-row ac-static"><span><b>${esc(a.name)}</b><small>${c.jobs} iş · ${c.done} tamam${c.doneRate !== null ? ` (%${c.doneRate})` : ''}${c.qcPassRate !== null ? ` · kalite geçiş %${c.qcPassRate}` : ''}</small></span><em>${c.avg !== null ? c.avg + ' / 5 (' + c.ratings + ')' : 'yeterli veri yok'} ${spark(c.trend)}</em></div>${c.avg !== null ? `<div class="ac-tags">${Object.entries(c.cats || {}).filter(([, v]) => v !== null).map(([k, v]) => `<span>${esc(k)} ${v}</span>`).join('')}</div>` : ''}`).join('');
  }

  function acctHtml() {
    if (!ac.accts) return '<p class="ac-mute">Yükleniyor…</p>';
    const PL = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', x: 'X', linkedin: 'LinkedIn', diger: 'Diğer' };
    const PM = { paylasim: 'Paylaşım', dm: 'DM cevap', yorum: 'Yorum cevap', reklam: 'Reklam', trend: 'Trend araştırma', rakip: 'Rakip analizi', fikir: 'İçerik fikri' };
    return `<p class="ac-mute">Eklediğin hesaplar yalnızca sana görünür. Başka üye ve kurucu göremez. Şifre isteme ve saklama yok: giriş gereken işi ajan senin bilgisayarındaki Chrome oturumundan yapar, paylaşım, DM, yorum ve reklam öncesi senden onay ister.</p>
      ${ac.accts.items.length ? ac.accts.items.map((x) => `<div class="ac-card"><div><b>${esc(PL[x.platform] || x.platform)}</b> · ${esc(x.handle)}</div><div class="ac-tags">${(x.perms || []).map((p) => `<span>${esc(PM[p] || p)}</span>`).join('') || '<span>yalnızca analiz</span>'}</div><button class="mini-btn" type="button" data-ac-acct-rm="${esc(x.id)}">Sil</button></div>`).join('') : '<p class="ac-mute">Henüz hesap yok.</p>'}
      <h4 class="ac-h2">Hesap ekle</h4>
      <select id="ac-ap" class="ac-in">${ac.accts.platforms.map((p) => `<option value="${esc(p)}">${esc(PL[p] || p)}</option>`).join('')}</select>
      <input id="ac-ah" class="ac-in" maxlength="60" placeholder="Kullanıcı adı (@olmadan da olur)">
      <input id="ac-au" class="ac-in" maxlength="200" placeholder="Profil linki (isteğe bağlı)">
      <div class="ac-skills">${ac.accts.perms.map((p) => `<label><span>${esc(PM[p] || p)}</span><input type="checkbox" data-ac-aperm="${esc(p)}"></label>`).join('')}</div>
      <button class="mini-btn is-primary" type="button" data-ac-acct-add>Hesabı ekle</button>`;
  }

  const postmanText = (key) => `Her saat başı ofisi kontrol et. Bu kuralları izle:
1) GET ${location.origin}/api/inbox  (başlık: Authorization: Bearer ${key}). open 0 ise hemen dur.
2) Her iş için alt ajanın talimatını al: GET ${location.origin}/api/inbox?training=<ajan>  (aynı başlık).
3) Başlarken POST ${location.origin}/api/write {"op":"inbox.update","data":{"id":"<iş>","status":"yapiliyor"}}; bitince status tamam + result (en çok 400 karakter) + reply.
4) Yapamadığın işte blocked yaz (BİLGİSAYAR: ile başlarsa Chrome gerekir). Sayı, hesap, parça uydurma.
5) Önce işi 3-5 satırda eleştir (critique), sonra yap, teslim edilen dosyayı ${location.origin}/api/upload ile yükle.`;

  function meHtml() {
    if (!ac.me || !ac.list) return '<p class="ac-mute">Yükleniyor…</p>';
    const p = ac.me.profile || {};
    const lv = ac.list.levels;
    return `<p class="ac-mute">Bu bilgiler yalnızca sana aittir. Ajanlar seninle çalışırken kullanır, başkası göremez.</p>
      <h4 class="ac-h2">Çalışma profilim</h4>
      <input id="ac-pn" class="ac-in" maxlength="40" placeholder="Adın" value="${esc(p.name || '')}">
      <input id="ac-pt" class="ac-in" maxlength="200" placeholder="Etiketlerin, virgülle (web uzmanı, prompt uzmanı…)" value="${esc((p.tags || []).join(', '))}">
      <input id="ac-ps" class="ac-in" maxlength="300" placeholder="İletişim tarzın (kısa, net, detaylı, samimi…)" value="${esc(p.style || '')}">
      <input id="ac-pw" class="ac-in" maxlength="300" placeholder="Çalışma tercihin (önce plan, hızlı taslak…)" value="${esc(p.work || '')}">
      <input id="ac-pq" class="ac-in" maxlength="300" placeholder="Kalite beklentin (premium, sade, cesur…)" value="${esc(p.quality || '')}">
      <button class="mini-btn is-primary" type="button" data-ac-profile>Profili kaydet</button>
      <h4 class="ac-h2">Uzmanlık haritam</h4>
      <div class="ac-skills">${ac.list.skills.map((s) => `<label><span>${esc(s)}</span><select data-ac-skill="${esc(s)}"><option value="">Seçilmedi</option>${lv.map((l) => `<option${(ac.me.skills || {})[s] === l ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`).join('')}</div>
      <h4 class="ac-h2">Bir işi puanla</h4>
      <select id="ac-ra" class="ac-in">${agents().map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select>
      <select id="ac-rs" class="ac-in"><option value="5">5 · çok iyi</option><option value="4">4 · iyi</option><option value="3">3 · idare eder</option><option value="2">2 · zayıf</option><option value="1">1 · kötü</option></select>
      <input id="ac-rn" class="ac-in" maxlength="300" placeholder="Neden? (ajan bundan senin tarzını öğrenir)">
      <details class="ac-final"><summary>Kategori puanları (isteğe bağlı)</summary><div class="ac-skills">${(ac.list.ratingCats || []).map((k) => `<label><span>${esc(k)}</span><select data-ac-rc="${esc(k)}"><option value="">–</option>${[5, 4, 3, 2, 1].map((n) => `<option>${n}</option>`).join('')}</select></label>`).join('')}</div></details>
      <button class="mini-btn is-primary" type="button" data-ac-rate>Puanı kaydet</button>
      <h4 class="ac-h2">Kendi Claude hesabımla çalıştır</h4>
      <p class="ac-mute">İşlerin kurucunun limitinden değil, kendi Claude hesabından çalışır. Anahtar yalnızca senin işlerini okur ve günceller. Anahtarı bir kez gösteririz, kimseyle paylaşma.</p>
      ${ac.newKey ? `<input class="ac-in" readonly value="${esc(ac.newKey)}" onfocus="this.select()" aria-label="Postacı anahtarı"><p class="ac-mute">Kendi Claude hesabında saatlik zamanlanmış görev aç ve şu talimatı ver:</p><pre class="ac-pre">${esc(postmanText(ac.newKey))}</pre>` : ''}
      <button class="mini-btn is-primary" type="button" data-ac-key-new>${ac.key && ac.key.has ? 'Anahtarı yenile' : 'Anahtar oluştur'}</button>${ac.key && ac.key.has ? ' <button class="mini-btn" type="button" data-ac-key-rm>Anahtarı sil</button>' : ''}
      <h4 class="ac-h2">Ajan hafızam</h4>
      ${(ac.me.memory || []).length ? `<ul class="ac-vers">${ac.me.memory.map((m) => `<li><span>[${esc(m.cat)}] ${esc(m.text)}</span><button class="mini-btn" type="button" data-ac-mem-rm="${esc(m.id)}">Sil</button></li>`).join('')}</ul>` : '<p class="ac-mute">Henüz kayıt yok.</p>'}
      <input id="ac-mt" class="ac-in" maxlength="400" placeholder="Ajanların hatırlaması gereken bir tercih">
      <button class="mini-btn" type="button" data-ac-mem-add>Hafızaya ekle</button>`;
  }

  function view() {
    ensure();
    const body = ac.tab === 'ajanlar' ? agentsHtml() : ac.tab === 'kars' ? compareHtml() : ac.tab === 'sinav' ? examHtml() : ac.tab === 'ogrenim' ? learnHtml() : ac.tab === 'perf' ? perfHtml() : ac.tab === 'hesap' ? acctHtml() : meHtml();
    return `${pgHead('Ajanlar', 'Ajan eğitimi, sürümler, öğrenme, performans ve kişisel profilin.')}
      <div class="ac-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${ac.tab === k}" data-ac-tab="${k}">${l}</button>`).join('')}</div>
      <div class="ac-body">${body}</div>`;
  }

  const reset = (...keys) => keys.forEach((k) => { ac[k] = null; });
  const val = (id) => ($(id) ? $(id).value : '');

  $('#view').addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t || state.view !== 'academy') return;
    try {
      if (t.dataset.acTab) { ac.tab = t.dataset.acTab; ac.open = null; reset('detail', 'hist'); h.renderView(); return; }
      if (t.dataset.acOpen) { ac.open = t.dataset.acOpen; reset('detail', 'hist'); h.renderView(); return; }
      if (t.hasAttribute('data-ac-back')) { ac.open = null; reset('detail', 'hist'); h.renderView(); return; }
      if (t.hasAttribute('data-ac-save')) {
        t.disabled = true;
        const out = await api('/api/academy?a=save', { method: 'POST', body: { target: ac.open, text: val('#ac-text'), note: val('#ac-note') } });
        toast(`Sürüm ${out.version} kaydedildi.`); reset('detail', 'hist', 'list'); h.renderView(); return;
      }
      if (t.dataset.acRoll !== undefined) {
        await api('/api/academy?a=rollback', { method: 'POST', body: { target: ac.open, v: Number(t.dataset.acRoll) } });
        toast('Önceki sürüme dönüldü.'); reset('detail', 'hist', 'list'); h.renderView(); return;
      }
      if (t.dataset.acLn) {
        await api('/api/academy?a=learn-decide', { method: 'POST', body: { id: t.dataset.acLn, ok: t.dataset.ok === '1' } });
        reset('learn'); h.renderView(); return;
      }
      if (t.hasAttribute('data-ac-exam')) {
        await api('/api/academy?a=exam-create', { method: 'POST', body: { agent: val('#ac-xa') } });
        toast('Sınav açıldı. Postacı ajana verecek.'); reset('exams'); h.renderView(); return;
      }
      if (t.hasAttribute('data-ac-key-new')) {
        if (ac.key && ac.key.has && !confirm('Eski anahtar çalışmaz olacak. Yenilensin mi?')) return;
        const r = await api('/api/auth?a=key-create', { method: 'POST', body: {} });
        ac.newKey = r.token; reset('key'); h.renderView(); return;
      }
      if (t.hasAttribute('data-ac-key-rm')) { await api('/api/auth?a=key-revoke', { method: 'POST', body: {} }); ac.newKey = null; reset('key'); h.renderView(); return; }
      if (t.hasAttribute('data-ac-acct-add')) {
        await api('/api/academy?a=acct-add', { method: 'POST', body: { platform: val('#ac-ap'), handle: val('#ac-ah'), url: val('#ac-au'), perms: [...document.querySelectorAll('input[data-ac-aperm]:checked')].map((x) => x.dataset.acAperm) } });
        toast('Hesap eklendi.'); reset('accts'); h.renderView(); return;
      }
      if (t.dataset.acAcctRm) { await api('/api/academy?a=acct-remove', { method: 'POST', body: { id: t.dataset.acAcctRm } }); reset('accts'); h.renderView(); return; }
      if (t.hasAttribute('data-ac-profile')) {
        await api('/api/academy?a=profile', { method: 'POST', body: { name: val('#ac-pn'), tags: val('#ac-pt'), style: val('#ac-ps'), work: val('#ac-pw'), quality: val('#ac-pq') } });
        toast('Profil kaydedildi.'); reset('me'); h.renderView(); return;
      }
      if (t.hasAttribute('data-ac-rate')) {
        await api('/api/academy?a=rate', { method: 'POST', body: { agent: val('#ac-ra'), score: Number(val('#ac-rs')), note: val('#ac-rn'), cats: Object.fromEntries([...document.querySelectorAll('select[data-ac-rc]')].filter((x) => x.value).map((x) => [x.dataset.acRc, Number(x.value)])) } });
        toast('Puan kaydedildi. Ajan bundan öğrenir.'); reset('me', 'perf'); h.renderView(); return;
      }
      if (t.hasAttribute('data-ac-mem-add')) {
        await api('/api/academy?a=memory-add', { method: 'POST', body: { text: val('#ac-mt') } });
        reset('me'); h.renderView(); return;
      }
      if (t.dataset.acMemRm) {
        await api('/api/academy?a=memory-remove', { method: 'POST', body: { id: t.dataset.acMemRm } });
        reset('me'); h.renderView(); return;
      }
    } catch (err) { toast(err.message); t.disabled = false; }
  });
  $('#view').addEventListener('change', async (e) => {
    const s = e.target.closest('select[data-ac-skill]');
    if (!s || state.view !== 'academy' || !s.value) return;
    try { await api('/api/academy?a=skill', { method: 'POST', body: { skill: s.dataset.acSkill, level: s.value } }); toast('Kaydedildi.'); reset('me'); } catch (err) { toast(err.message); }
  });

  return view;
}
