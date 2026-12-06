import { html, raw, esc, money, num, fmtDate, fmtDT, round2, sizeSort, todayKey, dateInputToISO, includesTr } from '../util.js';
import { db, supplierById, supplierBalance, activeProducts, productById, saveSupplier, addPurchase, paySupplier, METHODS } from '../store.js';
import { actions, binds, icon, modal, toast, pageHead, field, sizeTag, balanceChip, empty } from '../ui.js';

export const title = 'Toptancılar';
let q = '';

const stats = (s) => {
  const pur = db.purchases.filter((p) => p.supplierId === s.id);
  const bought = round2(pur.reduce((a, p) => a + p.total, 0));
  const paid = round2(pur.reduce((a, p) => a + p.paid, 0) + db.supplierPayments.filter((p) => p.supplierId === s.id).reduce((a, p) => a + p.amount, 0));
  const last = pur.map((p) => p.date).sort().pop() || '';
  return { pur, bought, paid, last, balance: supplierBalance(s.id) };
};

export function render({ segments }) {
  if (segments[1]) return detail(segments[1]);
  const debt = round2(db.suppliers.reduce((a, s) => a + Math.max(0, supplierBalance(s.id)), 0));
  return html`
    ${pageHead('Toptancılar', `Cari hesaplar · toplam borç ${money(debt)}`,
      html`<button class="btn" data-act="sup.new">${icon('plus')}Toptancı ekle</button><button class="btn primary" data-act="pur.new">${icon('truck')}Alım gir (stok girişi)</button>`)}
    <div class="toolbar"><div class="search-in">${icon('search')}<label class="sr-only" for="sup-q">Toptancı ara</label><input id="sup-q" type="search" class="ctl" placeholder="Toptancı ara" value="${q}" data-bind="sup-q" autocomplete="off"></div></div>
    <div id="results" class="panel flush">${results()}</div>`;
}
function results() {
  if (!db.suppliers.length) return empty('Henüz toptancı yok', 'Lastik aldığınız firmaları ekleyin; alım ve ödemeler cari hesapta izlenir.', html`<button class="btn primary" data-act="sup.new">${icon('plus')}Toptancı ekle</button>`);
  const list = db.suppliers.filter((s) => !q || includesTr(`${s.name} ${s.contact} ${s.phone}`, q)).map((s) => ({ s, ...stats(s) })).sort((a, b) => b.balance - a.balance);
  if (!list.length) return empty('Eşleşen toptancı yok', 'Aramayı değiştirin.');
  return html`<div class="table-wrap"><table class="tbl"><thead><tr><th scope="col">Toptancı</th><th scope="col">İlgili kişi</th><th scope="col" class="r">Toplam alım</th><th scope="col" class="r">Ödenen</th><th scope="col">Son alım</th><th scope="col" class="r">Borcumuz</th></tr></thead>
    <tbody>${list.map(({ s, bought, paid, last, balance }) => html`<tr class="row-link" data-href="#/toptancilar/${s.id}">
      <td><a class="strong-link" href="#/toptancilar/${s.id}">${s.name}</a><div class="cell-sub">${s.phone || 'Telefon yok'}</div></td><td>${s.contact || html`<span class="muted">—</span>`}</td>
      <td class="r num">${money(bought)}</td><td class="r num">${money(paid)}</td><td>${last ? fmtDate(last) : html`<span class="muted">—</span>`}</td><td class="r">${balanceChip(balance, 'supplier')}</td></tr>`)}</tbody></table></div>`;
}
binds['sup-q'] = (v) => { q = v; const el = document.getElementById('results'); if (el) el.innerHTML = results().s; };

function detail(id) {
  const s = supplierById(id);
  if (!s) return html`<a class="back-link" href="#/toptancilar">${icon('back')}Toptancılar</a>${empty('Toptancı bulunamadı', 'Silinmiş olabilir.')}`;
  const st = stats(s);
  const ledger = [
    ...st.pur.map((p) => ({ date: p.date, text: `Alım #${p.no}${p.invoice ? ` · Fatura ${p.invoice}` : ''}`, debit: p.total, credit: p.paid, items: p.items, sub: p.paid > 0 ? `Peşin: ${METHODS[p.method]}` : 'Vadeli' })),
    ...db.supplierPayments.filter((p) => p.supplierId === s.id).map((p) => ({ date: p.date, text: 'Ödeme', debit: 0, credit: p.amount, items: [], sub: `${METHODS[p.method]}${p.note ? ` · ${p.note}` : ''}` })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  let run = 0;
  ledger.forEach((l) => { run = round2(run + l.debit - l.credit); l.run = run; });
  return html`
    <a class="back-link" href="#/toptancilar">${icon('back')}Toptancılar</a>
    ${pageHead(s.name, html`${s.contact || 'İlgili kişi yok'}${s.phone ? html` · <span class="inline-ic">${icon('phone')}${s.phone}</span>` : ''}${s.note ? html` · ${s.note}` : ''}`,
      html`<button class="btn" data-act="sup.edit" data-id="${s.id}">${icon('edit')}Düzenle</button><button class="btn" data-act="sup.pay" data-id="${s.id}">${icon('arrowOut')}Ödeme yap</button><button class="btn primary" data-act="pur.new" data-id="${s.id}">${icon('truck')}Alım gir</button>`)}
    <dl class="ledger four">
      <div><dt>Borcumuz</dt><dd>${money(Math.max(0, st.balance))}</dd><small>${st.balance < 0 ? `Toptancıda ${money(-st.balance)} alacağımız var` : 'Güncel bakiye'}</small></div>
      <div><dt>Toplam alım</dt><dd>${money(st.bought)}</dd><small>${st.pur.length} alım</small></div>
      <div><dt>Toplam ödenen</dt><dd>${money(st.paid)}</dd><small>Peşin + ayrı ödemeler</small></div>
      <div><dt>Son alım</dt><dd>${st.last ? fmtDate(st.last) : '—'}</dd><small>${st.last ? '' : 'Henüz alım yok'}</small></div>
    </dl>
    <section class="stack"><h2 class="sec-h">Cari ekstre</h2>
      <div class="panel flush">${ledger.length ? html`<div class="table-wrap"><table class="tbl compact"><thead><tr><th scope="col">Tarih</th><th scope="col">İşlem</th><th scope="col" class="r">Borç</th><th scope="col" class="r">Ödenen</th><th scope="col" class="r">Bakiye</th></tr></thead>
      <tbody>${[...ledger].reverse().map((l) => html`<tr><td>${fmtDT(l.date)}</td>
        <td>${l.text}<div class="cell-sub">${l.sub}</div>${l.items.map((i) => html`<div class="line-item">${i.qty} × ${sizeTag(i.size)} <span class="cell-sub">${i.brand} ${i.model} · ${money(i.cost)}</span></div>`)}</td>
        <td class="r num">${l.debit ? money(l.debit) : '—'}</td><td class="r num">${l.credit ? money(l.credit) : '—'}</td><td class="r num"><b>${money(l.run)}</b></td></tr>`)}</tbody></table></div>` : empty('Hareket yok', 'Bu toptancıdan henüz alım girilmedi.')}</div>
    </section>`;
}

actions['sup.new'] = () => supModal();
actions['sup.edit'] = (el) => supModal(supplierById(el.dataset.id));
function supModal(s = null) {
  modal({
    title: s ? 'Toptancıyı düzenle' : 'Toptancı ekle',
    body: html`<div class="form-grid">${field('Firma adı', html`<input name="name" required value="${s?.name || ''}" autofocus autocomplete="off">`)}${field('İlgili kişi', html`<input name="contact" value="${s?.contact || ''}" autocomplete="off">`)}${field('Telefon', html`<input name="phone" type="tel" value="${s?.phone || ''}" autocomplete="off">`)}${field('Not', html`<input name="note" value="${s?.note || ''}">`)}</div>`,
    submit: s ? 'Kaydet' : 'Toptancıyı ekle',
    onSubmit: (fd) => { const r = saveSupplier({ name: fd.get('name'), contact: fd.get('contact'), phone: fd.get('phone'), note: fd.get('note') }, s?.id); toast(s ? 'Toptancı güncellendi' : 'Toptancı eklendi'); if (!s) location.hash = `#/toptancilar/${r.id}`; },
  });
}
actions['sup.pay'] = (el) => {
  const s = supplierById(el.dataset.id);
  const bal = supplierBalance(s.id);
  modal({
    title: `${s.name} · ödeme`,
    body: html`<p class="muted">Güncel borç: <b>${money(Math.max(0, bal))}</b></p><div class="form-grid">
      ${field('Tutar (₺)', html`<input name="amount" type="number" min="0.01" step="any" required value="${bal > 0 ? bal : ''}" inputmode="decimal" autofocus>`)}
      ${field('Yöntem', html`<select name="method">${Object.entries(METHODS).map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select>`)}
      ${field('Tarih', html`<input type="date" name="date" value="${todayKey()}" max="${todayKey()}">`)}${field('Not', html`<input name="note" placeholder="ör. çek no, dekont">`)}</div>`,
    submit: 'Ödemeyi kaydet',
    onSubmit: (fd) => { paySupplier({ supplierId: s.id, amount: fd.get('amount'), method: fd.get('method'), date: dateInputToISO(fd.get('date')), note: fd.get('note') }); toast('Ödeme kasadan düşüldü'); },
  });
};

actions['pur.new'] = (el) => {
  if (!db.suppliers.length) { toast('Önce bir toptancı ekleyin.', 'bad'); return; }
  const products = activeProducts().sort((a, b) => sizeSort(a.size, b.size) || a.brand.localeCompare(b.brand, 'tr'));
  if (!products.length) { toast('Önce Ürünler sayfasından ürün tanımlayın.', 'bad'); return; }
  const bySize = {};
  products.forEach((p) => (bySize[p.size] ||= []).push(p));
  const options = `<option value="">Ürün seçin</option>${Object.entries(bySize).map(([sz, ps]) => `<optgroup label="${esc(sz)}">${ps.map((p) => `<option value="${p.id}">${esc(p.brand)} ${esc(p.model)} · ${esc(p.season)} · stok ${p.qty}</option>`).join('')}</optgroup>`).join('')}`;
  const preset = el?.dataset?.id;
  modal({
    title: 'Toptancıdan alım (stok girişi)', wide: true, submit: 'Alımı kaydet',
    body: html`
      <div class="form-grid g3">
        ${field('Toptancı', html`<select name="supplierId" required><option value="">Seçin</option>${db.suppliers.map((s) => html`<option value="${s.id}" ${s.id === preset ? raw('selected') : ''}>${s.name}</option>`)}</select>`)}
        ${field('Fatura / irsaliye no', html`<input name="invoice" autocomplete="off">`)}
        ${field('Tarih', html`<input type="date" name="date" value="${todayKey()}" max="${todayKey()}">`)}
      </div>
      <div class="lines" id="p-lines"><div class="lines-head"><span>Lastik</span><span>Adet</span><span>Birim alış</span><span class="r">Tutar</span><span></span></div></div>
      <button type="button" class="btn sm" id="p-add">${icon('plus')}Kalem ekle</button>
      <p class="muted small">Listede olmayan bir ebat/marka için önce Ürünler sayfasından ürünü tanımlayın.</p>
      <fieldset class="pay-fs"><legend>Ödeme</legend><div class="pay-row">
        <div class="chips" role="radiogroup" aria-label="Ödeme yöntemi">${Object.entries(METHODS).map(([k, l], i) => html`<label class="chip"><input type="radio" name="method" value="${k}" ${i === 1 ? raw('checked') : ''}><span>${l}</span></label>`)}</div>
        ${field('Şimdi ödenen (₺)', html`<input name="paid" id="p-paid" type="number" min="0" step="any" value="0" inputmode="decimal">`, { hint: 'Kalan tutar toptancıya borç yazılır.' })}
        <div class="pay-quick"><button type="button" class="btn sm" id="p-full">Tamamı</button><button type="button" class="btn sm" id="p-credit">Vadeli</button></div>
      </div></fieldset>
      <dl class="totals" aria-live="polite"><div><dt>Toplam</dt><dd id="t-total">₺0</dd></div><div><dt>Ödenen</dt><dd id="t-paid">₺0</dd></div><div class="strong"><dt>Borca yazılan</dt><dd id="t-rest">₺0</dd></div></dl>`,
    onSubmit: (fd, form) => {
      const rows = [...form.querySelectorAll('.line')].map((r) => ({ productId: r.querySelector('.l-prod').value, qty: r.querySelector('.l-qty').value, cost: r.querySelector('.l-price').value }));
      const pu = addPurchase({ supplierId: fd.get('supplierId'), invoice: fd.get('invoice'), date: dateInputToISO(fd.get('date')), items: rows, paid: fd.get('paid'), method: fd.get('method') });
      toast(`Alım #${pu.no} kaydedildi · stok güncellendi`);
    },
    onOpen: (dlg) => {
      const linesEl = dlg.querySelector('#p-lines');
      const paid = dlg.querySelector('#p-paid');
      const total = () => [...linesEl.querySelectorAll('.line')].reduce((a, r) => a + (Number(r.querySelector('.l-qty').value) || 0) * (Number(r.querySelector('.l-price').value) || 0), 0);
      const recalc = () => {
        linesEl.querySelectorAll('.line').forEach((r) => { r.querySelector('.l-sum').textContent = money((Number(r.querySelector('.l-qty').value) || 0) * (Number(r.querySelector('.l-price').value) || 0)); });
        const t = round2(total()); const pd = Math.min(t, Number(paid.value) || 0);
        dlg.querySelector('#t-total').textContent = money(t); dlg.querySelector('#t-paid').textContent = money(pd); dlg.querySelector('#t-rest').textContent = money(round2(t - pd));
      };
      const addLine = () => {
        const row = document.createElement('div');
        row.className = 'line';
        row.innerHTML = `<select class="l-prod" aria-label="Lastik">${options}</select><input class="l-qty" type="number" min="1" step="1" value="8" inputmode="numeric" aria-label="Adet" placeholder="Adet"><input class="l-price" type="number" min="0" step="any" inputmode="decimal" aria-label="Birim alış fiyatı" placeholder="Birim alış"><output class="l-sum r">₺0</output><button type="button" class="icon-btn" aria-label="Kalemi sil">${icon('x').s}</button><small class="l-hint"></small>`;
        linesEl.append(row);
        const sel = row.querySelector('.l-prod');
        sel.addEventListener('change', () => { const p = productById(sel.value); if (p) { row.querySelector('.l-price').value = p.cost; row.querySelector('.l-hint').textContent = `Şu an stokta ${p.qty} adet · son alış ${money(p.cost)}`; } recalc(); });
        row.querySelectorAll('input').forEach((i) => i.addEventListener('input', recalc));
        row.querySelector('button').addEventListener('click', () => { if (linesEl.querySelectorAll('.line').length > 1) { row.remove(); recalc(); } });
        return row;
      };
      addLine();
      dlg.querySelector('#p-add').addEventListener('click', () => addLine().querySelector('select').focus());
      paid.addEventListener('input', recalc);
      dlg.querySelector('#p-full').addEventListener('click', () => { paid.value = round2(total()); recalc(); });
      dlg.querySelector('#p-credit').addEventListener('click', () => { paid.value = 0; recalc(); });
    },
  });
};
