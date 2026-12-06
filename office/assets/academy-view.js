// Agent Academy page: every agent's training, versions, learnings, my profile and skills, performance.
import { runFor, MODEL_LABEL, EFFORT_LABEL } from '/lib/models.js';

export function installAcademy(h) {
  const { state, $, esc, api, toast, pgHead, agentName, AGENTS, ago, DEPT_BY_ID } = h;
  const isFounder = () => (state.me ? state.me.role === 'founder' || state.me.role === 'ortak' : true);
  const ac = (state.acad = state.acad || { tab: 'ajanlar', list: null, open: null, detail: null, hist: null, tal: null, learn: null, me: null, perf: null, exams: null, teach: null, tags: null, accts: null, mem: null, memq: '', memscope: '', trend: null, growth: null, audit: null, ptab: 'ben', loading: {} });
  const agents = () => AGENTS.filter((a) => !a.human);

  async function load(key, fn) {
    if (ac.loading[key]) return;
    ac.loading[key] = true;
    try { await fn(); } catch (err) { toast(err.message); } finally { ac.loading[key] = false; h.renderView(); }
  }
  const ensure = () => {
    const tab = state.view === 'profile' ? ac.ptab : ac.tab;
    if (!ac.list) load('list', async () => { ac.list = await api('/api/academy?a=list'); });
    if (tab === 'ogrenim' && isFounder() && !ac.learn) load('learn', async () => { ac.learn = (await api('/api/academy?a=learn')).items; });
    if (tab === 'ben' && !ac.me) load('me', async () => { ac.me = await api('/api/academy?a=me'); });
    if (!ac.tags) load('tags', async () => { ac.tags = (await api('/api/academy?a=tags')).tags; });
    if (tab === 'hesap' && !ac.accts) load('accts', async () => { ac.accts = await api('/api/academy?a=accounts'); });
    if (tab === 'sinav' && !ac.exams) load('exams', async () => { ac.exams = (await api('/api/academy?a=exams')).items; });
    if (tab === 'ogrenim' && !ac.teach) load('teach', async () => { ac.teach = (await api('/api/academy?a=teach')).items; });
    if (tab === 'hafiza' && isFounder()) {
      if (!ac.mem) load('mem', async () => { ac.mem = await api('/api/academy?a=mem&q=' + encodeURIComponent(ac.memq) + '&scope=' + encodeURIComponent(ac.memscope)); });
      if (!ac.trend) load('trend', async () => { ac.trend = await api('/api/academy?a=trend'); });
      if (!ac.audit) load('audit', async () => { ac.audit = (await api('/api/academy?a=mem-audit')).items; });
    }
    if (tab === 'perf' && !ac.growth) load('growth', async () => { ac.growth = (await api('/api/academy?a=growth')).cards; });
    if ((tab === 'perf' || ac.open) && !ac.perf) load('perf', async () => { ac.perf = await api('/api/academy?a=perf'); });
    if (tab === 'ajanlar' && !ac.open && isFounder() && !ac.tal) load('tal', async () => { ac.tal = (await api('/api/academy?a=mem&scope=kurum')).items.filter((x) => x.kind === 'talimat' && x.status === 'aktif'); });
    if (ac.open && !ac.detail) load('detail', async () => {
      const t = ac.open;
      const [p, hi] = await Promise.all([t === 'master' ? null : api('/api/academy?a=prompt&agent=' + encodeURIComponent(t)), api('/api/academy?a=history&target=' + encodeURIComponent(t))]);
      ac.detail = p || { agent: 'master' }; ac.hist = hi;
      ac.tal = (await api('/api/academy?a=mem&scope=' + (t === 'master' ? 'kurum' : 'meslek') + (t === 'master' ? '' : '&for=' + encodeURIComponent(t)))).items.filter((x) => x.kind === 'talimat' && x.status === 'aktif');
      if (t === 'master') ac.detail.expert = (await api('/api/academy?a=prompt&agent=' + agents()[0].id)).master_text;
    });
  };

  const tabsAll = [['ajanlar', 'Ajanlar'], ['perf', 'Performans'], ['sinav', 'Sınavlar'], ['ogrenim', 'Öğrenme merkezi'], ['hafiza', 'Hafıza']];
  const tabs = () => tabsAll.filter(([k]) => isFounder() || (k !== 'sinav' && k !== 'ogrenim' && k !== 'hafiza'));
  const ptabs = [['ben', 'Profil ve beceriler'], ['hesap', 'Sosyal hesaplarım'], ['kurulum', 'Kurulum']];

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

  function talHtml(t) {
    const list = ac.tal || [];
    return `<section class="ac-card"><h4 class="ac-h2">${t === 'master' ? 'Tüm ajanlara talimat yaz' : 'Zihne yaz: talimat'}</h4>
      <p class="ac-mute">${t === 'master' ? 'Tüm ajanlara yazılır: 29 ajanın hepsi bunu her işte görür.' : esc(agentName(t)) + ' bunu her işte görür.'} Kayıt hemen geçerli olur, prompt'un en üstüne girer.</p>
      <textarea id="ac-tal" class="ac-ta" rows="3" maxlength="1500" placeholder="Örn: Hep Apple tarzı sade tasarla, neon kullanma."></textarea>
      <button class="mini-btn is-primary" type="button" data-ac-tal-add>Talimatı ekle</button>
      ${list.length ? `<ul class="ac-vers">${list.map((x) => `<li><span>${esc(x.text)}</span><button class="mini-btn" type="button" data-ac-tal-del="${esc(x.id)}">Sil</button></li>`).join('')}</ul>` : '<p class="ac-mute">Henüz talimat yok.</p>'}</section>`;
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
      ${editable ? talHtml(t) : ''}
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
    return `${isFounder() ? talHtml('master') : ''}<button class="ac-row" type="button" data-ac-open="master"><span><b>Ortak master prompt</b><small>Tüm ajanlara eklenir</small></span><em>${ac.list.master.custom ? 'v' + ac.list.master.v : 'yerleşik'}</em></button>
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
    return compareHtml() + `<p class="ac-mute">Kapsam: ${esc(ac.perf.scope)}. Puan yalnızca gerçek değerlendirmeden hesaplanır; 3'ten az puanda "yeterli veri yok" yazar.</p>` +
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

  // Uzmanlık haritası: 12 beceri, seviye kötü=1 … çok iyi=4. Eksen numarası aşağıdaki listeyle eşleşir.
  function mapSvg(skills, lv, mine) {
    const n = skills.length; const R = 96; const C = 130;
    const pt = (i, r) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [C + Math.cos(a) * r, C + Math.sin(a) * r]; };
    const ring = (k) => skills.map((_, i) => pt(i, (R * k) / 4).map((v) => v.toFixed(1)).join(',')).join(' ');
    const val = (sk) => { const i = lv.indexOf((mine || {})[sk]); return i < 0 ? 0 : i + 1; };
    const shape = skills.map((sk, i) => pt(i, (R * val(sk)) / 4).map((v) => v.toFixed(1)).join(',')).join(' ');
    const any = skills.some((sk) => val(sk));
    return `<svg class="ac-map" viewBox="0 0 260 260" role="img" aria-label="Uzmanlık haritası">
      ${[1, 2, 3, 4].map((k) => `<polygon points="${ring(k)}" class="m-ring"/>`).join('')}
      ${skills.map((_, i) => { const [x, y] = pt(i, R); const [lx, ly] = pt(i, R + 16); return `<line x1="${C}" y1="${C}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="m-ax"/><text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" class="m-n" text-anchor="middle" dominant-baseline="middle">${i + 1}</text>`; }).join('')}
      ${any ? `<polygon points="${shape}" class="m-fill"/>` : ''}
    </svg>`;
  }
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
      <p class="ac-mute">Her beceri için kendini seç: kötü, orta, iyi, çok iyi. Harita buna göre çizilir; ajanlar işi buna göre ayarlar.</p>
      ${mapSvg(ac.list.skills, lv, ac.me.skills)}
      <div class="ac-skills">${ac.list.skills.map((s, i) => `<label><span>${i + 1}. ${esc(s)}</span><select data-ac-skill="${esc(s)}"><option value="">Seçilmedi</option>${lv.map((l) => `<option${(ac.me.skills || {})[s] === l ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`).join('')}</div>
      <h4 class="ac-h2">Ajan hafızam</h4>
      ${(ac.me.memory || []).length ? `<ul class="ac-vers">${ac.me.memory.map((m) => `<li><span>[${esc(m.cat)}] ${esc(m.text)}</span><button class="mini-btn" type="button" data-ac-mem-rm="${esc(m.id)}">Sil</button></li>`).join('')}</ul>` : '<p class="ac-mute">Henüz kayıt yok.</p>'}
      <input id="ac-mt" class="ac-in" maxlength="400" placeholder="Ajanların hatırlaması gereken bir tercih">
      <button class="mini-btn" type="button" data-ac-mem-add>Hafızaya ekle</button>`;
  }

  const GLV = { uzman: 'Uzman', ileri: 'İleri', orta: 'Orta', gelisiyor: 'Gelişiyor' };
  const GDIR = { yukseliyor: '↗ yükseliyor', dusuyor: '↘ düşüyor', sabit: '→ sabit' };
  function growthHtml() {
    if (!ac.growth) return '';
    const rows = agents().map((a) => ({ a, g: ac.growth[a.id] })).filter((x) => x.g && x.g.evidence > 0);
    if (!rows.length) return '<p class="ac-mute">Gelişim ölçüsü için henüz yeterli kayıt yok.</p>';
    return `<h4 class="ac-h2">Gelişim (gerçek kayıttan)</h4><ul class="ac-vers">${rows.map(({ a, g }) => `<li><span><b>${esc(agentName(a.id))}</b> · ${g.level ? esc(GLV[g.level]) : '<span class="ac-mute">seviye yok</span>'}${g.avg ? ' · ' + g.avg + '/5' : ''}${g.dir ? ' · ' + GDIR[g.dir] : ''}${g.successRate !== null ? ' · başarı %' + g.successRate : ''}${g.repeated.length ? ' · tekrarlayan hata: ' + g.repeated.map((r) => esc(r.topic) + ' ' + r.n + 'x').join(', ') : ''}${g.collab ? ' · iş birliği ' + g.collab : ''}</span></li>`).join('')}</ul>`;
  }
  function memHtml() {
    if (!ac.mem) return '<p class="ac-mute">Yükleniyor…</p>';
    const sc = ac.mem.scopes;
    const t = ac.trend;
    return `<div class="ac-card"><div><b>Trend Avcısı</b>: ${t && t.last ? 'son tarama ' + esc(ago(t.last.at)) + ' · ' + t.last.items.length + ' madde' : 'henüz tarama yok'}${t && t.due ? ' · <b>sırası geldi</b> (2 günde bir, postacı turunda yapılır)' : ''}</div></div>
      <div class="ac-card"><input id="ac-mq" class="ac-in" maxlength="60" placeholder="Hafızada ara" value="${esc(ac.memq)}">
      <select id="ac-ms" class="ac-in"><option value="">Tüm kategoriler</option>${Object.entries(sc).map(([k, l]) => `<option value="${k}"${ac.memscope === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
      <button class="mini-btn" type="button" data-ac-memq>Ara</button></div>
      ${ac.mem.items.length ? `<ul class="ac-vers">${ac.mem.items.map((m) => `<li><span>[${esc(sc[m.scope] || m.scope)}${m.agent ? ' · ' + esc(agentName(m.agent)) : ''}${m.status !== 'aktif' ? ' · ' + esc(m.status.replace('_', ' ')) : ''}] ${esc(m.text)}${m.history && m.history.length ? ' <em class="ac-mute">(düzeltildi, ' + m.history.length + ' eski sürüm)</em>' : ''}</span><button class="mini-btn" type="button" data-ac-mem-ed="${esc(m.id)}">Düzelt</button><button class="mini-btn" type="button" data-ac-mem-del="${esc(m.id)}">Sil</button></li>`).join('')}</ul>` : '<p class="ac-mute">Kayıt yok.</p>'}
      ${ac.audit && ac.audit.length ? `<h4 class="ac-h2">Son değişiklikler</h4><ul class="ac-vers">${ac.audit.slice(0, 12).map((x) => `<li><span>${esc(x.what)} · ${esc(x.who)} · ${esc(ago(x.at))}</span></li>`).join('')}</ul>` : ''}`;
  }

  function view() {
    ensure();
    const body = ac.tab === 'ajanlar' ? agentsHtml() : ac.tab === 'sinav' ? examHtml() : ac.tab === 'ogrenim' ? learnHtml() : ac.tab === 'hafiza' ? memHtml() : perfHtml() + growthHtml();
    return `${pgHead('Ajanlar', 'Ajan eğitimi, sürümler, öğrenme, performans ve kişisel profilin.')}
      <div class="ac-tabs" role="tablist">${tabs().map(([k, l]) => `<button type="button" role="tab" aria-selected="${ac.tab === k}" data-ac-tab="${k}">${l}</button>`).join('')}</div>
      <div class="ac-body">${body}</div>`;
  }

  const permsCard = '<div class="ac-card"><div><b>İzinler</b>: bildirim, mikrofon, kamera</div><button class="mini-btn" type="button" data-ac-ob="perms">Aç</button></div>';
  function setupHtml() {
    const me = state.me || {};
    const ok = (v) => (v ? '✓ tamam' : 'bekliyor');
    if (me.role === 'founder' || me.role === 'ortak') return '<p class="ac-mute">Kurucu hesabında kurulum gerekmez.</p>' + permsCard;
    if (me.role === 'viewer') return '<p class="ac-mute">Görüntüleyici hesapta iş verilmez, kurulum gerekmez.</p>' + permsCard;
    return `<p class="ac-mute">İş vermek için iki kurulum gerekir. İşler senin Claude hesabından çalışır.</p>
      <div class="ac-card"><div><b>Kullanım</b>: ${me.mode === 'work' ? 'İş vereceğim' : me.mode === 'view' ? 'Sadece görüntülüyorum' : 'seçilmedi'}</div><button class="mini-btn" type="button" data-ac-ob="mode">Değiştir</button></div>
      <div class="ac-card"><div><b>1. Claude hesabı</b>: ${ok(me.onboard && me.onboard.claude)}${me.keyUsed ? ' · bağlantı görüldü' : ''}</div><button class="mini-btn" type="button" data-ac-ob="claude">Aç</button></div>
      <div class="ac-card"><div><b>2. Claude in Chrome</b>: ${ok(me.onboard && me.onboard.chrome)}</div><button class="mini-btn" type="button" data-ac-ob="chrome">Aç</button></div>` + permsCard;
  }

  function pview() {
    ensure();
    const body = ac.ptab === 'hesap' ? acctHtml() : ac.ptab === 'kurulum' ? setupHtml() : meHtml();
    return `${pgHead('Profilim', 'Etiketlerin, sosyal hesapların ve kurulumun. Hepsi yalnızca sana özel.')}
      <div class="ac-tabs" role="tablist">${ptabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${ac.ptab === k}" data-ac-ptab="${k}">${l}</button>`).join('')}</div>
      <div class="ac-body">${body}</div>`;
  }

  const reset = (...keys) => keys.forEach((k) => { ac[k] = null; });
  const val = (id) => ($(id) ? $(id).value : '');

  $('#view').addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t || (state.view !== 'academy' && state.view !== 'profile')) return;
    try {
      if (t.dataset.acPtab) { ac.ptab = t.dataset.acPtab; h.renderView(); return; }
      if (t.dataset.acOb) { h.onboard.open(t.dataset.acOb); return; }
      if (t.dataset.acTab) { ac.tab = t.dataset.acTab; ac.open = null; reset('detail', 'hist', 'tal'); h.renderView(); return; }
      if (t.dataset.acOpen) { ac.open = t.dataset.acOpen; reset('detail', 'hist', 'tal'); h.renderView(); return; }
      if (t.hasAttribute('data-ac-back')) { ac.open = null; reset('detail', 'hist', 'tal'); h.renderView(); return; }
      if (t.hasAttribute('data-ac-tal-add')) {
        const tx = val('#ac-tal').trim();
        if (tx.length < 8) { toast('Talimat çok kısa.'); return; }
        await api('/api/academy?a=mem-add', { method: 'POST', body: { kind: 'talimat', agent: ac.open === 'master' ? undefined : ac.open, text: tx, source: 'kurucu' } });
        toast('Talimat eklendi.'); reset('tal', 'detail', 'hist', 'mem'); h.renderView(); return;
      }
      if (t.dataset.acTalDel) {
        await api('/api/academy?a=mem-remove', { method: 'POST', body: { id: t.dataset.acTalDel } });
        toast('Silindi.'); reset('tal', 'detail', 'hist', 'mem'); h.renderView(); return;
      }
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
      if (t.hasAttribute('data-ac-acct-add')) {
        await api('/api/academy?a=acct-add', { method: 'POST', body: { platform: val('#ac-ap'), handle: val('#ac-ah'), url: val('#ac-au'), perms: [...document.querySelectorAll('input[data-ac-aperm]:checked')].map((x) => x.dataset.acAperm) } });
        toast('Hesap eklendi.'); reset('accts'); h.renderView(); return;
      }
      if (t.dataset.acAcctRm) { await api('/api/academy?a=acct-remove', { method: 'POST', body: { id: t.dataset.acAcctRm } }); reset('accts'); h.renderView(); return; }
      if (t.hasAttribute('data-ac-profile')) {
        await api('/api/academy?a=profile', { method: 'POST', body: { name: val('#ac-pn'), tags: val('#ac-pt'), style: val('#ac-ps'), work: val('#ac-pw'), quality: val('#ac-pq') } });
        toast('Profil kaydedildi.'); reset('me'); h.renderView(); return;
      }
      if (t.hasAttribute('data-ac-memq')) { ac.memq = val('#ac-mq'); ac.memscope = val('#ac-ms'); reset('mem'); h.renderView(); return; }
      if (t.dataset.acMemEd) {
        const old = (ac.mem.items.find((x) => x.id === t.dataset.acMemEd) || {}).text || '';
        const nt = window.prompt('Kaydı düzelt', old);
        if (nt && nt.trim() !== old) { await api('/api/academy?a=mem-update', { method: 'POST', body: { id: t.dataset.acMemEd, text: nt } }); toast('Düzeltildi.'); reset('mem', 'audit'); h.renderView(); }
        return;
      }
      if (t.dataset.acMemDel) {
        if (!window.confirm('Bu hafıza kaydı silinsin mi?')) return;
        await api('/api/academy?a=mem-remove', { method: 'POST', body: { id: t.dataset.acMemDel } }); reset('mem', 'audit'); h.renderView(); return;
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
    if (!s || (state.view !== 'academy' && state.view !== 'profile') || !s.value) return;
    try { await api('/api/academy?a=skill', { method: 'POST', body: { skill: s.dataset.acSkill, level: s.value } }); toast('Kaydedildi.'); reset('me'); } catch (err) { toast(err.message); }
  });

  return { agents: view, profile: pview };
}
