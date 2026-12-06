import { html, raw, money, num, fmtDT, sizeSort, includesTr, buildSize, parseSize, toCSV, downloadFile, todayKey } from '../util.js';
import { db, activeProducts, productById, saveProduct, adjustStock, removeProduct, restoreProduct, stockState, SEASONS } from '../store.js';
import { actions, binds, icon, modal, confirmBox, toast, pageHead, field, sizeTag, seasonBadge, treadBar, empty, sortableTh, sortBy, badge } from '../ui.js';

export const title = 'Ürünler';
const f = { q: '', brand: '', size: '', season: '', crit: false, archived: false, mode: 'list', sort: { key: 'size', dir: 1 } };

const getters = {
  name: (p) => `${p.brand} ${p.model}`,
  size: (p) => p.size.replace(/\D+/g, ' ').trim().split(' ').reverse().map((x) => x.padStart(3, '0')).join(''),
  season: (p) => p.season,
  qty: (p) => p.qty,
  min: (p) => p.min,
  cost: (p) => p.cost,
  price: (p) => p.price,
};

const visible = () =>
  db.products
    .filter((p) => (f.archived ? p.archived : !p.archived))
    .filter((p) => !f.brand || p.brand === f.brand)
    .filter((p) => !f.size || p.size === f.size)
    .filter((p) => !f.season || p.season === f.season)
    .filter((p) => !f.crit || stockState(p) !== 'ok')
    .filter((p) => !f.q || includesTr(`${p.brand} ${p.model} ${p.size} ${p.season} ${p.shelf}`, f.q) || includesTr(p.size.replace(/[^\d]/g, ''), f.q.replace(/[^\d]/g, '') || '§'));

export function render({ query }) {
  if (query.kritik) { f.crit = true; f.archived = false; }
  if (query.q !== undefined) { Object.assign(f, { q: query.q, brand: '', size: '', season: '', crit: false, mode: 'list', archived: false }); }
  const live = activeProducts();
  const brands = [...new Set(db.products.map((p) => p.brand))].sort((a, b) => a.localeCompare(b, 'tr'));
  const sizes = [...new Set(db.products.map((p) => p.size))].sort(sizeSort);
  const qty = live.reduce((a, p) => a + p.qty, 0);
  const crit = live.filter((p) => stockState(p) !== 'ok').length;
  const sel = (id, label, opts, val) => html`<label class="sr-only" for="${id}">${label}</label>
    <select id="${id}" class="ctl" data-bind="${id}"><option value="">${label}</option>${opts.map((o) => html`<option value="${o}" ${o === val ? raw('selected') : ''}>${o}</option>`)}</select>`;
  return html`
    ${pageHead('Ürünler', `${num(live.length)} çeşit · ${num(qty)} adet lastik${crit ? ` · ${crit} kritik` : ''}`,
      html`<button class="btn" data-act="prod.csv">${icon('download')}Dışa aktar</button><button class="btn primary" data-act="prod.new">${icon('plus')}Ürün ekle</button>`)}
    <div class="toolbar">
      <div class="search-in">${icon('search')}<label class="sr-only" for="prod-q">Ürün ara</label><input id="prod-q" type="search" class="ctl" placeholder="Marka, model, ebat veya raf ara" value="${f.q}" data-bind="prod-q" autocomplete="off"></div>
      ${sel('prod-brand', 'Tüm markalar', brands, f.brand)}
      ${sel('prod-size', 'Tüm ebatlar', sizes, f.size)}
      ${sel('prod-season', 'Tüm mevsimler', SEASONS, f.season)}
      <label class="check"><input type="checkbox" data-bind="prod-crit" ${f.crit ? raw('checked') : ''}><span>Sadece kritik</span></label>
      <div class="seg" role="group" aria-label="Görünüm">
        <button type="button" class="${f.mode === 'list' ? 'on' : ''}" data-act="prod.mode" data-mode="list" aria-pressed="${f.mode === 'list'}">${icon('list')}Liste</button>
        <button type="button" class="${f.mode === 'matrix' ? 'on' : ''}" data-act="prod.mode" data-mode="matrix" aria-pressed="${f.mode === 'matrix'}">${icon('grid')}Ebat matrisi</button>
      </div>
    </div>
    <div id="results" class="panel flush">${results()}</div>
    ${db.products.some((p) => p.archived) ? html`<p class="foot-note"><button class="link-btn" data-act="prod.archived">${f.archived ? 'Aktif ürünlere dön' : 'Arşivlenmiş ürünleri göster'}</button></p>` : ''}`;
}

function results() {
  const list = visible();
  if (!list.length) {
    return empty(db.products.length ? 'Eşleşen ürün yok' : 'Henüz ürün yok', db.products.length ? 'Filtreleri değiştirin ya da aramayı temizleyin.' : 'Marka, ebat ve adet girerek ilk ürününüzü ekleyin.',
      html`<button class="btn primary" data-act="prod.new">${icon('plus')}Ürün ekle</button>`);
  }
  return f.mode === 'matrix' ? matrix(list) : table(list);
}

function table(list) {
  const rows = sortBy(list, f.sort, getters);
  const th = (l, k, r) => sortableTh(l, k, f.sort, { right: r, act: 'prod.sort' });
  return html`<div class="table-wrap"><table class="tbl">
    <thead><tr>${th('Ürün', 'name')}${th('Ebat', 'size')}${th('Mevsim', 'season')}${th('Stok', 'qty')}${th('Kritik sınır', 'min', true)}${th('Alış', 'cost', true)}${th('Satış', 'price', true)}<th scope="col"><span class="sr-only">İşlemler</span></th></tr></thead>
    <tbody>${rows.map((p) => html`<tr>
      <td><b class="p-name">${p.brand}</b><div class="cell-sub">${p.model}${p.shelf ? html` · Raf ${p.shelf}` : ''}</div></td>
      <td>${sizeTag(p.size)}</td>
      <td>${seasonBadge(p.season)}</td>
      <td>${treadBar(p)}</td>
      <td class="r num">${p.min}</td>
      <td class="r num">${money(p.cost)}</td>
      <td class="r num"><b>${money(p.price)}</b></td>
      <td class="r actions">
        ${p.archived ? html`<button class="btn sm" data-act="prod.restore" data-id="${p.id}">Geri al</button>` : html`
        <button class="btn sm" data-act="prod.count" data-id="${p.id}">Stok sayımı</button>
        <button class="icon-btn" data-act="prod.moves" data-id="${p.id}" aria-label="${p.brand} ${p.model} stok hareketleri" title="Stok hareketleri">${icon('history')}</button>
        <button class="icon-btn" data-act="prod.edit" data-id="${p.id}" aria-label="${p.brand} ${p.model} düzenle" title="Düzenle">${icon('edit')}</button>`}
      </td></tr>`)}</tbody></table></div>`;
}

function matrix(list) {
  const brands = [...new Set(list.map((p) => p.brand))].sort((a, b) => a.localeCompare(b, 'tr'));
  const sizes = [...new Set(list.map((p) => p.size))].sort(sizeSort);
  const cell = {};
  for (const p of list) { const k = `${p.size}|${p.brand}`; (cell[k] ||= []).push(p); }
  return html`<p class="matrix-note">Her kutu, ebat ve markanın toplam stok adedidir. Kutuya tıklayınca listede o ürünler açılır.</p>
    <div class="table-wrap"><table class="tbl matrix">
    <thead><tr><th scope="col">Ebat</th>${brands.map((b) => html`<th scope="col" class="c">${b}</th>`)}<th scope="col" class="c">Toplam</th></tr></thead>
    <tbody>${sizes.map((sz) => {
      const row = brands.map((b) => cell[`${sz}|${b}`] || []);
      const tot = row.flat().reduce((a, p) => a + p.qty, 0);
      return html`<tr><th scope="row">${sizeTag(sz)}</th>${row.map((ps, i) => {
        if (!ps.length) return html`<td class="c m-none" aria-label="Yok">·</td>`;
        const q = ps.reduce((a, p) => a + p.qty, 0);
        const st = ps.some((p) => stockState(p) === 'out') ? 'out' : ps.some((p) => stockState(p) === 'low') ? 'low' : 'ok';
        return html`<td class="c"><button class="m-cell m-${st}" data-act="prod.cell" data-size="${sz}" data-brand="${brands[i]}" aria-label="${brands[i]} ${sz}: ${q} adet">${q}</button></td>`;
      })}<td class="c num"><b>${tot}</b></td></tr>`;
    })}</tbody></table></div>
    <p class="matrix-key"><span class="m-cell m-ok">12</span> yeterli <span class="m-cell m-low">3</span> kritik <span class="m-cell m-out">0</span> tükendi</p>`;
}

const refresh = () => { const el = document.getElementById('results'); if (el) el.innerHTML = results().s; };
binds['prod-q'] = (v) => { f.q = v; refresh(); };
binds['prod-brand'] = (v) => { f.brand = v; refresh(); };
binds['prod-size'] = (v) => { f.size = v; refresh(); };
binds['prod-season'] = (v) => { f.season = v; refresh(); };
binds['prod-crit'] = (v, el) => { f.crit = el.checked; refresh(); };
actions['prod.sort'] = (el) => {
  f.sort = f.sort.key === el.dataset.key ? { key: f.sort.key, dir: -f.sort.dir } : { key: el.dataset.key, dir: 1 };
  refresh();
};
actions['prod.mode'] = (el) => { f.mode = el.dataset.mode; window.dispatchEvent(new Event('app:rerender')); };
actions['prod.archived'] = () => { f.archived = !f.archived; window.dispatchEvent(new Event('app:rerender')); };
actions['prod.cell'] = (el) => { f.size = el.dataset.size; f.brand = el.dataset.brand; f.mode = 'list'; window.dispatchEvent(new Event('app:rerender')); };
actions['prod.new'] = () => productModal();
actions['prod.edit'] = (el) => productModal(productById(el.dataset.id));
actions['prod.restore'] = (el) => { restoreProduct(el.dataset.id); toast('Ürün geri alındı'); };
actions['prod.csv'] = () => {
  const rows = [['Marka', 'Model', 'Ebat', 'Mevsim', 'Stok', 'Kritik sınır', 'Alış', 'Satış', 'Raf']];
  visible().forEach((p) => rows.push([p.brand, p.model, p.size, p.season, p.qty, p.min, p.cost, p.price, p.shelf]));
  downloadFile(`cabaltire-stok-${todayKey()}.csv`, toCSV(rows), 'text/csv');
};

actions['prod.count'] = (el) => {
  const p = productById(el.dataset.id);
  modal({
    title: 'Stok sayımı',
    body: html`<p class="lead">${p.brand} ${p.model} ${sizeTag(p.size)}</p>
      <p class="muted">Sistemdeki adet: <b>${p.qty}</b>. Rafta saydığınız adedi yazın; fark stok hareketi olarak kaydedilir.</p>
      <div class="form-grid">
        ${field('Sayılan adet', html`<input name="qty" type="number" min="0" step="1" required value="${p.qty}" inputmode="numeric" autofocus>`)}
        ${field('Neden', html`<select name="reason"><option>Sayım farkı</option><option>Hasar / fire</option><option>Müşteri iadesi</option><option>Diğer</option></select>`)}
      </div>`,
    submit: 'Stoğu güncelle',
    onSubmit: (fd) => { adjustStock(p.id, fd.get('qty'), fd.get('reason')); toast('Stok güncellendi'); },
  });
};

actions['prod.moves'] = (el) => {
  const p = productById(el.dataset.id);
  const mv = db.moves.filter((m) => m.productId === p.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  modal({
    title: 'Stok hareketleri', wide: true, noFooter: true,
    body: html`<p class="lead">${p.brand} ${p.model} ${sizeTag(p.size)} · Şu an <b>${p.qty}</b> adet</p>
      ${mv.length ? html`<div class="table-wrap"><table class="tbl compact"><thead><tr><th scope="col">Tarih</th><th scope="col">Açıklama</th><th scope="col" class="r">Değişim</th><th scope="col" class="r">Kalan</th></tr></thead>
      <tbody>${mv.map((m) => html`<tr><td>${fmtDT(m.date)}</td><td>${m.reason}</td><td class="r num ${m.delta > 0 ? 'pos' : 'neg'}">${m.delta > 0 ? '+' : ''}${m.delta}</td><td class="r num">${m.after}</td></tr>`)}</tbody></table></div>` : html`<p class="muted">Henüz hareket yok.</p>`}`,
  });
};

function productModal(p = null) {
  const sz = p ? parseSize(p.size) : { w: '', r: '', rim: '' };
  const brands = [...new Set(db.products.map((x) => x.brand))].sort((a, b) => a.localeCompare(b, 'tr'));
  const m = modal({
    title: p ? 'Ürünü düzenle' : 'Ürün ekle', wide: true,
    body: html`
      <div class="form-grid">
        ${field('Marka', html`<input name="brand" list="brand-list" required value="${p?.brand || ''}" autocomplete="off" autofocus><datalist id="brand-list">${brands.map((b) => html`<option value="${b}"></option>`)}</datalist>`)}
        ${field('Model', html`<input name="model" required value="${p?.model || ''}" placeholder="ör. Primacy 4" autocomplete="off">`)}
      </div>
      <fieldset class="size-fs"><legend>Ebat</legend>
        <div class="size-row">
          ${field('Genişlik', html`<input name="w" type="number" min="125" max="355" step="10" required value="${sz.w}" placeholder="205" inputmode="numeric">`)}
          <span class="size-sep" aria-hidden="true">/</span>
          ${field('Yanak oranı', html`<input name="r" type="number" min="25" max="85" step="5" required value="${sz.r}" placeholder="55" inputmode="numeric">`)}
          <span class="size-sep" aria-hidden="true">R</span>
          ${field('Jant (inç)', html`<input name="rim" type="number" min="12" max="24" step="1" required value="${sz.rim}" placeholder="16" inputmode="numeric">`)}
          <div class="size-preview" aria-live="polite"><span class="muted">Önizleme</span><b id="size-prev"></b></div>
        </div>
      </fieldset>
      <div class="form-grid g3">
        ${field('Mevsim', html`<select name="season">${SEASONS.map((s) => html`<option ${p?.season === s ? raw('selected') : ''}>${s}</option>`)}</select>`)}
        ${p ? '' : field('Başlangıç adedi', html`<input name="qty" type="number" min="0" step="1" value="0" inputmode="numeric">`)}
        ${field('Kritik stok sınırı', html`<input name="min" type="number" min="0" step="1" value="${p ? p.min : db.meta.defaultMin}" inputmode="numeric">`, { hint: 'Stok bu sayıya inince uyarılır.' })}
        ${field('Alış fiyatı (₺)', html`<input name="cost" type="number" min="0" step="any" required value="${p?.cost ?? ''}" inputmode="decimal">`)}
        ${field('Satış fiyatı (₺)', html`<input name="price" type="number" min="0" step="any" required value="${p?.price ?? ''}" inputmode="decimal">`)}
        ${field('Raf / konum', html`<input name="shelf" value="${p?.shelf || ''}" placeholder="ör. A-4">`)}
      </div>
      ${field('Not', html`<input name="note" value="${p?.note || ''}" placeholder="İsteğe bağlı">`)}
      ${p ? html`<div class="danger-zone"><span>Ürünü listeden kaldır</span><button type="button" class="btn sm danger-o" data-del>${icon('trash')}${p.qty > 0 ? 'Kaldır' : 'Kaldır / arşivle'}</button></div>` : ''}`,
    submit: p ? 'Değişiklikleri kaydet' : 'Ürünü ekle',
    onSubmit: (fd) => {
      const size = buildSize(fd.get('w'), fd.get('r'), fd.get('rim'));
      if (!parseSize(size)) throw new Error('Ebat geçersiz. Genişlik 3 haneli, yanak oranı ve jant 2 haneli olmalı.');
      saveProduct({ brand: fd.get('brand'), model: fd.get('model'), size, season: fd.get('season'), qty: fd.get('qty'), min: fd.get('min'), cost: fd.get('cost'), price: fd.get('price'), shelf: fd.get('shelf'), note: fd.get('note') }, p?.id);
      toast(p ? 'Ürün güncellendi' : 'Ürün eklendi');
    },
    onOpen: (dlg, form, showErr) => {
      const prev = dlg.querySelector('#size-prev');
      const upd = () => { const [w, r, rim] = ['w', 'r', 'rim'].map((n) => form.elements[n].value); prev.textContent = w && r && rim ? buildSize(w, r, rim) : '— / — R—'; };
      form.addEventListener('input', upd); upd();
      dlg.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (p.qty > 0 && db.sales.some((s) => s.items.some((i) => i.productId === p.id))) { showErr('Stokta ürün var. Önce "Stok sayımı" ile adedi 0 yapın, sonra arşivleyin.'); return; }
        const ok = await confirmBox({ title: 'Ürünü kaldır', message: `${p.brand} ${p.model} ${p.size} kaldırılsın mı? Satış veya alım geçmişi varsa silinmez, arşive alınır.`, confirm: 'Kaldır', danger: true });
        if (!ok) return;
        try { const r = removeProduct(p.id); toast(r === 'archived' ? 'Ürün arşive alındı' : 'Ürün silindi'); m.close(); } catch (e) { showErr(e.message); }
      });
    },
  });
}
