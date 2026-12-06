import { html, raw, esc, money, num, fmtDate, fmtTime, fmtDT, dayKey, todayKey, includesTr, fmtPlate, normPlate, round2, sizeSort, dateInputToISO, toCSV, downloadFile } from '../util.js';
import { db, activeProducts, productById, customerById, saleById, addSale, cancelSale, METHODS } from '../store.js';
import { actions, binds, icon, modal, confirmBox, toast, pageHead, field, sizeTag, badge, empty } from '../ui.js';

export const title = 'Satışlar';
const f = { q: '', range: '30', status: 'aktif' };

const inRange = (s) => {
  if (f.range === 'all') return true;
  if (f.range === '0') return dayKey(s.date) === todayKey();
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - Number(f.range) + 1);
  return new Date(s.date) >= since;
};
const custName = (s) => (s.customerId ? customerById(s.customerId)?.name || 'Silinmiş müşteri' : 'Peşin müşteri');
const visible = () =>
  db.sales
    .filter(inRange)
    .filter((s) => (f.status === 'aktif' ? s.status !== 'iptal' : f.status === 'iptal' ? s.status === 'iptal' : true))
    .filter((s) => !f.q || includesTr(`${custName(s)} ${s.plate} ${fmtPlate(s.plate)} ${s.vehicle} #${s.no} ${s.items.map((i) => `${i.brand} ${i.model} ${i.size}`).join(' ')}`, f.q))
    .sort((a, b) => b.date.localeCompare(a.date));

export function render({ query }) {
  if (query.no) f.q = `#${query.no}`;
  return html`
    ${pageHead('Satışlar', 'Satış fişleri, plaka ve ödeme durumu', html`<button class="btn" data-act="sale.csv">${icon('download')}Dışa aktar</button><button class="btn primary" data-act="sale.new">${icon('plus')}Yeni satış</button>`)}
    <div class="toolbar">
      <div class="search-in">${icon('search')}<label class="sr-only" for="sale-q">Satış ara</label><input id="sale-q" type="search" class="ctl" placeholder="Müşteri, plaka, marka veya fiş no" value="${f.q}" data-bind="sale-q" autocomplete="off"></div>
      <label class="sr-only" for="sale-range">Tarih aralığı</label>
      <select id="sale-range" class="ctl" data-bind="sale-range">${[['0', 'Bugün'], ['7', 'Son 7 gün'], ['30', 'Son 30 gün'], ['90', 'Son 90 gün'], ['all', 'Tümü']].map(([v, l]) => html`<option value="${v}" ${f.range === v ? raw('selected') : ''}>${l}</option>`)}</select>
      <label class="sr-only" for="sale-status">Durum</label>
      <select id="sale-status" class="ctl" data-bind="sale-status">${[['aktif', 'Geçerli satışlar'], ['iptal', 'İptaller'], ['hepsi', 'Hepsi']].map(([v, l]) => html`<option value="${v}" ${f.status === v ? raw('selected') : ''}>${l}</option>`)}</select>
    </div>
    <div id="results" class="panel flush">${results()}</div>`;
}

function results() {
  const list = visible();
  if (!list.length) return empty('Satış bulunamadı', 'Filtreleri değiştirin veya yeni satış ekleyin.', html`<button class="btn primary" data-act="sale.new">${icon('plus')}Yeni satış</button>`);
  const total = round2(list.filter((s) => s.status !== 'iptal').reduce((a, s) => a + s.total, 0));
  const tires = list.filter((s) => s.status !== 'iptal').reduce((a, s) => a + s.items.reduce((b, i) => b + i.qty, 0), 0);
  return html`<div class="summary-strip"><span><b>${num(list.length)}</b> fiş</span><span><b>${num(tires)}</b> lastik</span><span>Toplam <b>${money(total)}</b></span></div>
    <div class="table-wrap"><table class="tbl">
    <thead><tr><th scope="col">Fiş</th><th scope="col">Müşteri</th><th scope="col">Plaka / araç</th><th scope="col">Lastikler</th><th scope="col" class="r">Tutar</th><th scope="col">Ödeme</th><th scope="col"><span class="sr-only">İşlem</span></th></tr></thead>
    <tbody>${list.map((s) => {
      const rest = round2(s.total - s.paid);
      return html`<tr class="${s.status === 'iptal' ? 'is-void' : ''}">
        <td><b class="mono">#${s.no}</b><div class="cell-sub">${fmtDate(s.date)} ${fmtTime(s.date)}</div></td>
        <td>${s.customerId ? html`<a href="#/musteriler/${s.customerId}">${custName(s)}</a>` : html`<span class="muted">${custName(s)}</span>`}</td>
        <td>${s.plate ? html`<span class="plate">${fmtPlate(s.plate)}</span>` : html`<span class="muted">—</span>`}${s.vehicle ? html`<div class="cell-sub">${s.vehicle}</div>` : ''}</td>
        <td>${s.items.map((i) => html`<div class="line-item">${i.qty} × ${sizeTag(i.size)} <span class="cell-sub">${i.brand} ${i.model}</span></div>`)}</td>
        <td class="r num"><b>${money(s.total)}</b></td>
        <td>${s.status === 'iptal' ? badge('bad', 'İptal') : rest > 0 ? html`${badge('warn', `Kalan ${money(rest)}`)}<div class="cell-sub">${s.paid > 0 ? `${money(s.paid)} · ${METHODS[s.method]}` : 'Veresiye'}</div>` : html`${badge('ok', 'Ödendi')}<div class="cell-sub">${METHODS[s.method]}</div>`}</td>
        <td class="r actions"><button class="icon-btn" data-act="sale.view" data-id="${s.id}" aria-label="Fiş ${s.no} detay" title="Detay">${icon('chevron')}</button></td></tr>`;
    })}</tbody></table></div>`;
}
const refresh = () => { const el = document.getElementById('results'); if (el) el.innerHTML = results().s; };
binds['sale-q'] = (v) => { f.q = v; refresh(); };
binds['sale-range'] = (v) => { f.range = v; refresh(); };
binds['sale-status'] = (v) => { f.status = v; refresh(); };
actions['sale.csv'] = () => {
  const rows = [['Fiş', 'Tarih', 'Müşteri', 'Plaka', 'Araç', 'Lastikler', 'Tutar', 'Ödenen', 'Yöntem', 'Durum']];
  visible().forEach((s) => rows.push([s.no, fmtDT(s.date), custName(s), fmtPlate(s.plate), s.vehicle, s.items.map((i) => `${i.qty}x ${i.brand} ${i.model} ${i.size}`).join(' | '), s.total, s.paid, METHODS[s.method], s.status]));
  downloadFile(`cabaltire-satislar-${todayKey()}.csv`, toCSV(rows), 'text/csv');
};

actions['sale.view'] = (el) => {
  const s = saleById(el.dataset.id);
  const c = s.customerId ? customerById(s.customerId) : null;
  modal({
    title: `Satış fişi #${s.no}`, wide: true, submit: 'Satışı iptal et', cancel: 'Kapat', danger: true,
    body: html`
      <dl class="kv"><div><dt>Tarih</dt><dd>${fmtDT(s.date)}</dd></div><div><dt>Müşteri</dt><dd>${c ? html`<a href="#/musteriler/${c.id}" data-close-modal>${c.name}</a>` : 'Peşin müşteri'}</dd></div>
        <div><dt>Plaka</dt><dd>${s.plate ? html`<span class="plate">${fmtPlate(s.plate)}</span>` : '—'}</dd></div><div><dt>Araç</dt><dd>${s.vehicle || '—'}</dd></div></dl>
      <div class="table-wrap"><table class="tbl compact"><thead><tr><th scope="col">Lastik</th><th scope="col">Ebat</th><th scope="col" class="r">Adet</th><th scope="col" class="r">Birim</th><th scope="col" class="r">Tutar</th></tr></thead>
      <tbody>${s.items.map((i) => html`<tr><td>${i.brand} ${i.model}<div class="cell-sub">${i.season}</div></td><td>${sizeTag(i.size)}</td><td class="r num">${i.qty}</td><td class="r num">${money(i.price)}</td><td class="r num">${money(i.qty * i.price)}</td></tr>`)}</tbody></table></div>
      <dl class="totals"><div><dt>Toplam</dt><dd>${money(s.total)}</dd></div><div><dt>Alınan (${METHODS[s.method]})</dt><dd>${money(s.paid)}</dd></div><div class="strong"><dt>Kalan (veresiye)</dt><dd>${money(s.total - s.paid)}</dd></div></dl>
      ${s.note ? html`<p class="muted">Not: ${s.note}</p>` : ''}
      ${s.status === 'iptal' ? html`<p class="notice bad">Bu satış iptal edildi${s.cancelNote ? `: ${s.cancelNote}` : ''}. Stok geri eklendi.</p>` : html`<div class="form-grid">${field('İptal nedeni (iptal ederseniz)', html`<input name="reason" placeholder="ör. müşteri vazgeçti">`)}</div>`}`,
    onSubmit: s.status === 'iptal' ? null : async (fd) => {
      const ok = await confirmBox({ title: 'Satışı iptal et', message: `#${s.no} nolu satış iptal edilsin mi? Lastikler stoğa geri eklenir${s.paid > 0 ? ' ve alınan ödeme kasadan düşülür' : ''}.`, confirm: 'İptal et', danger: true });
      if (!ok) return false;
      cancelSale(s.id, fd.get('reason'));
      toast(`Satış #${s.no} iptal edildi`);
    },
    onOpen: (dlg) => dlg.querySelectorAll('[data-close-modal]').forEach((a) => a.addEventListener('click', () => dlg.close())),
  });
};

/* ───────── Yeni satış ───────── */
actions['sale.new'] = (_, __, preset = {}) => {
  const products = activeProducts().filter((p) => p.qty > 0).sort((a, b) => sizeSort(a.size, b.size) || a.brand.localeCompare(b.brand, 'tr'));
  if (!products.length) { toast('Satış için stokta ürün yok. Önce ürün ekleyin veya toptancıdan alım girin.', 'bad'); return; }
  const bySize = {};
  products.forEach((p) => (bySize[p.size] ||= []).push(p));
  const options = (selId = '') => `<option value="">Ürün seçin</option>${Object.entries(bySize).map(([sz, ps]) => `<optgroup label="${esc(sz)}">${ps.map((p) => `<option value="${p.id}" ${p.id === selId ? 'selected' : ''}>${esc(p.brand)} ${esc(p.model)} · ${esc(p.season)} · stok ${p.qty}</option>`).join('')}</optgroup>`).join('')}`;
  const customers = [...db.customers].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const m = modal({
    title: 'Yeni satış', wide: true, submit: 'Satışı kaydet',
    body: html`
      <div class="form-grid">
        ${field('Müşteri', html`<select name="customerId" id="s-cust"><option value="">Peşin müşteri (kayıtsız)</option><option value="__new">+ Yeni müşteri ekle</option>${customers.map((c) => html`<option value="${c.id}" ${preset.customerId === c.id ? raw('selected') : ''}>${c.name}</option>`)}</select>`)}
        ${field('Tarih', html`<input type="date" name="date" value="${todayKey()}" max="${todayKey()}">`)}
      </div>
      <div class="form-grid" id="s-new" hidden>
        ${field('Yeni müşteri adı', html`<input name="newName" autocomplete="off">`)}
        ${field('Telefon', html`<input name="newPhone" type="tel" inputmode="tel" autocomplete="off">`)}
      </div>
      <div class="form-grid">
        ${field('Plaka', html`<input name="plate" id="s-plate" list="s-plates" class="plate-in" placeholder="34 ABC 123" autocomplete="off" maxlength="12"><datalist id="s-plates"></datalist>`, { hint: 'Hangi araca hangi lastiğin takıldığı plakaya göre izlenir.' })}
        ${field('Araç (marka / model)', html`<input name="vehicle" id="s-veh" placeholder="ör. Renault Clio" autocomplete="off">`)}
      </div>
      <div class="lines" id="s-lines">
        <div class="lines-head"><span>Lastik</span><span>Adet</span><span>Birim fiyat</span><span class="r">Tutar</span><span></span></div>
      </div>
      <button type="button" class="btn sm" id="s-add">${icon('plus')}Kalem ekle</button>
      <fieldset class="pay-fs"><legend>Ödeme</legend>
        <div class="pay-row">
          <div class="chips" role="radiogroup" aria-label="Ödeme yöntemi">${Object.entries(METHODS).map(([k, l], i) => html`<label class="chip"><input type="radio" name="method" value="${k}" ${i === 0 ? raw('checked') : ''}><span>${l}</span></label>`)}</div>
          ${field('Alınan tutar (₺)', html`<input name="paid" id="s-paid" type="number" min="0" step="any" value="0" inputmode="decimal">`)}
          <div class="pay-quick"><button type="button" class="btn sm" id="s-full">Tamamı</button><button type="button" class="btn sm" id="s-credit">Veresiye</button></div>
        </div>
      </fieldset>
      <dl class="totals" aria-live="polite"><div><dt>Toplam</dt><dd id="t-total">₺0</dd></div><div><dt>Alınan</dt><dd id="t-paid">₺0</dd></div><div class="strong"><dt>Kalan (veresiye)</dt><dd id="t-rest">₺0</dd></div></dl>
      ${field('Not', html`<input name="note" placeholder="İsteğe bağlı">`)}`,
    onSubmit: (fd, form) => {
      const rows = [...form.querySelectorAll('.line')].map((r) => ({ productId: r.querySelector('.l-prod').value, qty: r.querySelector('.l-qty').value, price: r.querySelector('.l-price').value }));
      const cid = fd.get('customerId');
      const sale = addSale({
        customerId: cid && cid !== '__new' ? cid : null,
        newCustomer: cid === '__new' ? { name: fd.get('newName'), phone: fd.get('newPhone') } : null,
        plate: fd.get('plate'), vehicle: fd.get('vehicle'), items: rows, paid: fd.get('paid'), method: fd.get('method'), note: fd.get('note'), date: dateInputToISO(fd.get('date')),
      });
      toast(`Satış #${sale.no} kaydedildi · ${money(sale.total)}`);
    },
    onOpen: (dlg, form) => {
      const linesEl = dlg.querySelector('#s-lines');
      const paid = dlg.querySelector('#s-paid');
      let paidTouched = false;
      const total = () => [...linesEl.querySelectorAll('.line')].reduce((a, r) => a + (Number(r.querySelector('.l-qty').value) || 0) * (Number(r.querySelector('.l-price').value) || 0), 0);
      const recalc = () => {
        linesEl.querySelectorAll('.line').forEach((r) => { r.querySelector('.l-sum').textContent = money((Number(r.querySelector('.l-qty').value) || 0) * (Number(r.querySelector('.l-price').value) || 0)); });
        const t = round2(total());
        if (!paidTouched) paid.value = t || 0;
        const pd = Math.min(t, Number(paid.value) || 0);
        dlg.querySelector('#t-total').textContent = money(t);
        dlg.querySelector('#t-paid').textContent = money(pd);
        dlg.querySelector('#t-rest').textContent = money(round2(t - pd));
      };
      const addLine = () => {
        const row = document.createElement('div');
        row.className = 'line';
        row.innerHTML = `<select class="l-prod" aria-label="Lastik">${options()}</select>
          <input class="l-qty" type="number" min="1" step="1" value="4" inputmode="numeric" aria-label="Adet" placeholder="Adet">
          <input class="l-price" type="number" min="0" step="any" inputmode="decimal" aria-label="Birim fiyat" placeholder="Birim fiyat">
          <output class="l-sum r">₺0</output>
          <button type="button" class="icon-btn" aria-label="Kalemi sil">${icon('x').s}</button><small class="l-hint"></small>`;
        linesEl.append(row);
        const sel = row.querySelector('.l-prod'), qty = row.querySelector('.l-qty'), price = row.querySelector('.l-price'), hint = row.querySelector('.l-hint');
        const checkStock = () => {
          const p = productById(sel.value);
          hint.textContent = p ? `Stokta ${p.qty} adet · alış ${money(p.cost)}${Number(price.value) < p.cost ? ' · dikkat: alış fiyatının altında' : ''}` : '';
          hint.classList.toggle('warn-t', !!p && (Number(qty.value) > p.qty || Number(price.value) < p.cost));
          if (p && Number(qty.value) > p.qty) hint.textContent = `Stokta yalnızca ${p.qty} adet var`;
        };
        sel.addEventListener('change', () => { const p = productById(sel.value); if (p) { price.value = p.price; if (Number(qty.value) > p.qty) qty.value = p.qty; } checkStock(); recalc(); });
        [qty, price].forEach((i) => i.addEventListener('input', () => { checkStock(); recalc(); }));
        row.querySelector('button').addEventListener('click', () => { if (linesEl.querySelectorAll('.line').length > 1) { row.remove(); recalc(); } });
        return row;
      };
      addLine();
      dlg.querySelector('#s-add').addEventListener('click', () => addLine().querySelector('select').focus());
      paid.addEventListener('input', () => { paidTouched = true; recalc(); });
      dlg.querySelector('#s-full').addEventListener('click', () => { paidTouched = false; recalc(); });
      dlg.querySelector('#s-credit').addEventListener('click', () => { paidTouched = true; paid.value = 0; recalc(); });
      recalc();

      const cust = dlg.querySelector('#s-cust');
      const plateIn = dlg.querySelector('#s-plate'), vehIn = dlg.querySelector('#s-veh');
      const plates = dlg.querySelector('#s-plates');
      const onCust = () => {
        dlg.querySelector('#s-new').hidden = cust.value !== '__new';
        const c = customerById(cust.value);
        plates.innerHTML = (c?.vehicles || []).map((v) => `<option value="${esc(v.plate)}">${esc(v.desc)}</option>`).join('');
        if (c?.vehicles.length === 1 && !plateIn.value) { plateIn.value = c.vehicles[0].plate; vehIn.value = c.vehicles[0].desc; }
      };
      cust.addEventListener('change', onCust);
      plateIn.addEventListener('input', () => {
        const c = customerById(cust.value);
        const v = c?.vehicles.find((x) => x.plate === normPlate(plateIn.value));
        if (v) vehIn.value = v.desc;
      });
      plateIn.addEventListener('blur', () => { plateIn.value = fmtPlate(plateIn.value); });
      onCust();
    },
  });
  return m;
};
