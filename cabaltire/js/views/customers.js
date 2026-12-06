import { html, raw, money, num, fmtDate, fmtTime, fmtDT, fmtPlate, includesTr, round2, sizeSort, todayKey, dateInputToISO } from '../util.js';
import { db, customerById, customerBalance, plateIndex, activeSales, saveCustomer, removeCustomer, addVehicle, collectPayment, METHODS } from '../store.js';
import { actions, binds, icon, modal, confirmBox, toast, pageHead, field, sizeTag, badge, balanceChip, empty, sortableTh, sortBy } from '../ui.js';

export const title = 'Müşteriler';
const f = { q: '', tab: 'musteri', sort: { key: 'name', dir: 1 }, psort: { key: 'qty', dir: -1 } };

function stats(c) {
  const sales = activeSales().filter((s) => s.customerId === c.id);
  const tires = sales.reduce((a, s) => a + s.items.reduce((b, i) => b + i.qty, 0), 0);
  const last = sales.map((s) => s.date).sort().pop() || '';
  const spent = round2(sales.reduce((a, s) => a + s.total, 0));
  return { sales, tires, last, spent, balance: customerBalance(c.id) };
}

export function render({ segments, query }) {
  if (segments[1]) return detail(segments[1]);
  if (query.tab === 'plakalar') f.tab = 'plaka';
  return html`
    ${pageHead('Müşteriler', 'Müşteri, araç ve plaka bazında satılan lastikler',
      html`<button class="btn primary" data-act="cust.new">${icon('plus')}Müşteri ekle</button>`)}
    <div class="toolbar">
      <div class="seg" role="group" aria-label="Görünüm">
        <button type="button" class="${f.tab === 'musteri' ? 'on' : ''}" data-act="cust.tab" data-tab="musteri" aria-pressed="${f.tab === 'musteri'}">${icon('users')}Müşteriler</button>
        <button type="button" class="${f.tab === 'plaka' ? 'on' : ''}" data-act="cust.tab" data-tab="plaka" aria-pressed="${f.tab === 'plaka'}">${icon('car')}Plakalar</button>
      </div>
      <div class="search-in">${icon('search')}<label class="sr-only" for="cust-q">Ara</label><input id="cust-q" type="search" class="ctl" placeholder="İsim, telefon veya plaka ara" value="${f.q}" data-bind="cust-q" autocomplete="off"></div>
    </div>
    <div id="results" class="panel flush">${results()}</div>`;
}

function results() {
  return f.tab === 'plaka' ? plateTable() : custTable();
}

function custTable() {
  let list = db.customers.map((c) => ({ c, ...stats(c) }));
  if (f.q) list = list.filter(({ c }) => includesTr(`${c.name} ${c.phone} ${c.vehicles.map((v) => `${v.plate} ${fmtPlate(v.plate)} ${v.desc}`).join(' ')}`, f.q));
  if (!db.customers.length) return empty('Henüz müşteri yok', 'Satış yaparken müşteri ekleyebilir ya da buradan kayıt açabilirsiniz.', html`<button class="btn primary" data-act="cust.new">${icon('plus')}Müşteri ekle</button>`);
  if (!list.length) return empty('Eşleşen müşteri yok', 'Aramayı değiştirin.');
  list = sortBy(list, f.sort, { name: (x) => x.c.name, tires: (x) => x.tires, last: (x) => x.last, balance: (x) => x.balance, spent: (x) => x.spent });
  const th = (l, k, r) => sortableTh(l, k, f.sort, { right: r, act: 'cust.sort' });
  return html`<div class="table-wrap"><table class="tbl">
    <thead><tr>${th('Müşteri', 'name')}<th scope="col">Araçlar</th>${th('Aldığı lastik', 'tires', true)}${th('Toplam alışveriş', 'spent', true)}${th('Son satış', 'last')}${th('Cari bakiye', 'balance', true)}</tr></thead>
    <tbody>${list.map(({ c, tires, last, spent, balance }) => html`<tr class="row-link" data-href="#/musteriler/${c.id}">
      <td><a href="#/musteriler/${c.id}" class="strong-link">${c.name}</a><div class="cell-sub">${c.phone || 'Telefon yok'}</div></td>
      <td>${c.vehicles.length ? c.vehicles.map((v) => html`<span class="plate">${fmtPlate(v.plate)}</span> `) : html`<span class="muted">—</span>`}</td>
      <td class="r num">${num(tires)} adet</td>
      <td class="r num">${money(spent)}</td>
      <td>${last ? fmtDate(last) : html`<span class="muted">—</span>`}</td>
      <td class="r">${balanceChip(balance)}</td></tr>`)}</tbody></table></div>`;
}

function plateTable() {
  let list = plateIndex().map((e) => ({ ...e, custName: e.customerId ? customerById(e.customerId)?.name || '' : 'Peşin müşteri', last: e.rows[0]?.date || '' }));
  if (f.q) list = list.filter((e) => includesTr(`${e.plate} ${fmtPlate(e.plate)} ${e.vehicle} ${e.custName}`, f.q));
  if (!list.length) return empty('Plaka kaydı yok', 'Satışta plaka girildiğinde, araç bazlı lastik geçmişi burada listelenir.');
  list = sortBy(list, f.psort, { plate: (e) => e.plate, cust: (e) => e.custName, qty: (e) => e.qty, last: (e) => e.last });
  const th = (l, k, r) => sortableTh(l, k, f.psort, { right: r, act: 'plate.sort' });
  return html`<div class="table-wrap"><table class="tbl">
    <thead><tr>${th('Plaka', 'plate')}<th scope="col">Araç</th>${th('Müşteri', 'cust')}${th('Satılan lastik', 'qty', true)}<th scope="col">Ebatlar</th>${th('Son satış', 'last')}</tr></thead>
    <tbody>${list.map((e) => html`<tr class="row-link" data-act="plate.view" data-plate="${e.plate}" tabindex="0">
      <td><span class="plate">${fmtPlate(e.plate)}</span></td><td>${e.vehicle || html`<span class="muted">—</span>`}</td>
      <td>${e.customerId ? html`<a href="#/musteriler/${e.customerId}">${e.custName}</a>` : html`<span class="muted">${e.custName}</span>`}</td>
      <td class="r num"><b>${e.qty}</b> adet</td>
      <td>${Object.entries(e.sizes).sort((a, b) => sizeSort(a[0], b[0])).map(([sz, q]) => html`<span class="size-qty">${sizeTag(sz)}<b>× ${q}</b></span>`)}${!e.qty ? html`<span class="muted">Satış yok</span>` : ''}</td>
      <td>${e.last ? fmtDate(e.last) : html`<span class="muted">—</span>`}</td></tr>`)}</tbody></table></div>`;
}

const refresh = () => { const el = document.getElementById('results'); if (el) el.innerHTML = results().s; };
binds['cust-q'] = (v) => { f.q = v; refresh(); };
actions['cust.tab'] = (el) => { f.tab = el.dataset.tab; window.dispatchEvent(new Event('app:rerender')); };
actions['cust.sort'] = (el) => { f.sort = f.sort.key === el.dataset.key ? { key: f.sort.key, dir: -f.sort.dir } : { key: el.dataset.key, dir: 1 }; refresh(); };
actions['plate.sort'] = (el) => { f.psort = f.psort.key === el.dataset.key ? { key: f.psort.key, dir: -f.psort.dir } : { key: el.dataset.key, dir: 1 }; refresh(); };

actions['plate.view'] = (el, ev) => {
  if (ev?.target.closest('a')) return;
  const e = plateIndex().find((x) => x.plate === el.dataset.plate);
  if (!e) return;
  const c = e.customerId ? customerById(e.customerId) : null;
  modal({
    title: `${fmtPlate(e.plate)} · lastik geçmişi`, wide: true, noFooter: true,
    body: html`<p class="lead">${e.vehicle || 'Araç bilgisi yok'} · ${c ? html`<a href="#/musteriler/${c.id}" data-close-modal>${c.name}</a>` : 'Peşin müşteri'} · toplam <b>${e.qty}</b> adet</p>${vehicleRows(e.rows)}`,
    onOpen: (dlg) => dlg.querySelectorAll('[data-close-modal]').forEach((a) => a.addEventListener('click', () => dlg.close())),
  });
};

function vehicleRows(rows) {
  if (!rows.length) return html`<p class="muted">Bu araca henüz satış yapılmadı.</p>`;
  return html`<div class="table-wrap"><table class="tbl compact"><thead><tr><th scope="col">Tarih</th><th scope="col">Ebat</th><th scope="col">Lastik</th><th scope="col" class="r">Adet</th><th scope="col" class="r">Fiş</th></tr></thead>
    <tbody>${rows.map((r) => html`<tr><td>${fmtDate(r.date)}</td><td>${sizeTag(r.size)}</td><td>${r.brand} <span class="cell-sub">${r.model}</span></td><td class="r num"><b>${r.qty}</b></td><td class="r"><a class="mono-link" href="#/satislar?no=${r.no}" data-close-modal>#${r.no}</a></td></tr>`)}</tbody></table></div>`;
}

/* ───────── Müşteri detayı ───────── */
function detail(id) {
  const c = customerById(id);
  if (!c) return html`<a class="back-link" href="#/musteriler">${icon('back')}Müşteriler</a>${empty('Müşteri bulunamadı', 'Silinmiş olabilir.')}`;
  const s = stats(c);
  const idx = plateIndex().filter((e) => e.customerId === c.id);
  const sizeTotals = {};
  idx.forEach((e) => Object.entries(e.sizes).forEach(([sz, q]) => (sizeTotals[sz] = (sizeTotals[sz] || 0) + q)));
  // Ekstre: satışlar borç, ödemeler/tahsilatlar alacak
  const ledger = [
    ...s.sales.map((x) => ({ date: x.date, text: `Satış #${x.no}${x.plate ? ` · ${fmtPlate(x.plate)}` : ''}`, debit: x.total, credit: x.paid, sub: x.paid > 0 ? `Peşinat: ${METHODS[x.method]}` : 'Veresiye' })),
    ...db.collections.filter((t) => t.customerId === c.id).map((t) => ({ date: t.date, text: 'Tahsilat', debit: 0, credit: t.amount, sub: `${METHODS[t.method]}${t.note ? ` · ${t.note}` : ''}` })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  let run = 0;
  ledger.forEach((l) => { run = round2(run + l.debit - l.credit); l.run = run; });

  return html`
    <a class="back-link" href="#/musteriler">${icon('back')}Müşteriler</a>
    ${pageHead(c.name, html`${c.phone ? html`<span class="inline-ic">${icon('phone')}${c.phone}</span>` : 'Telefon kayıtlı değil'}${c.note ? html` · ${c.note}` : ''}`,
      html`<button class="btn" data-act="cust.edit" data-id="${c.id}">${icon('edit')}Düzenle</button>
        <button class="btn" data-act="cust.veh" data-id="${c.id}">${icon('car')}Araç ekle</button>
        <button class="btn" data-act="cust.collect" data-id="${c.id}">${icon('arrowIn')}Tahsilat al</button>
        <button class="btn primary" data-act="cust.sell" data-id="${c.id}">${icon('plus')}Satış yap</button>`)}
    <dl class="ledger four">
      <div><dt>Cari bakiye</dt><dd>${money(Math.abs(s.balance))}</dd><small>${s.balance > 0 ? 'Müşteri bize borçlu' : s.balance < 0 ? 'Müşteride avans var' : 'Borç yok'}</small></div>
      <div><dt>Aldığı lastik</dt><dd>${num(s.tires)} adet</dd><small>${num(s.sales.length)} satış fişi</small></div>
      <div><dt>Toplam alışveriş</dt><dd>${money(s.spent)}</dd><small>Son: ${s.last ? fmtDate(s.last) : '—'}</small></div>
      <div><dt>Araç sayısı</dt><dd>${c.vehicles.length}</dd><small>${Object.entries(sizeTotals).sort((a, b) => sizeSort(a[0], b[0])).map(([sz, q]) => `${sz} × ${q}`).join(' · ') || 'Henüz lastik alınmadı'}</small></div>
    </dl>

    <section class="stack">
      <h2 class="sec-h">Araçlar ve takılan lastikler</h2>
      ${c.vehicles.length || idx.length ? html`${idx.filter((e) => e.rows.length || c.vehicles.find((v) => v.plate === e.plate)).map((e) => html`
        <div class="panel veh">
          <div class="panel-head"><div class="veh-id"><span class="plate big">${fmtPlate(e.plate)}</span><span>${e.vehicle || 'Araç bilgisi yok'}</span></div>
            <div class="veh-sum">${e.qty ? Object.entries(e.sizes).sort((a, b) => sizeSort(a[0], b[0])).map(([sz, q]) => html`<span class="size-qty">${sizeTag(sz)}<b>× ${q}</b></span>`) : ''}<span class="muted">Toplam <b>${e.qty}</b> adet</span></div></div>
          ${vehicleRows(e.rows)}
        </div>`)}` : empty('Araç kaydı yok', 'Plakalı bir satış yapınca araç otomatik eklenir; isterseniz elle de ekleyebilirsiniz.', html`<button class="btn" data-act="cust.veh" data-id="${c.id}">${icon('car')}Araç ekle</button>`)}
    </section>

    <section class="stack">
      <h2 class="sec-h">Cari ekstre</h2>
      <div class="panel flush">${ledger.length ? html`<div class="table-wrap"><table class="tbl compact"><thead><tr><th scope="col">Tarih</th><th scope="col">İşlem</th><th scope="col" class="r">Tutar</th><th scope="col" class="r">Ödenen</th><th scope="col" class="r">Bakiye</th></tr></thead>
        <tbody>${[...ledger].reverse().map((l) => html`<tr><td>${fmtDT(l.date)}</td><td>${l.text}<div class="cell-sub">${l.sub}</div></td><td class="r num">${l.debit ? money(l.debit) : '—'}</td><td class="r num">${money(l.credit)}</td><td class="r num"><b>${money(l.run)}</b></td></tr>`)}</tbody></table></div>` : empty('Hareket yok', 'Bu müşteriye henüz satış yapılmadı.')}</div>
    </section>`;
}

actions['cust.sell'] = (el) => actions['sale.new'](null, null, { customerId: el.dataset.id });

actions['cust.new'] = () => custModal();
actions['cust.edit'] = (el) => custModal(customerById(el.dataset.id));
function custModal(c = null) {
  const m = modal({
    title: c ? 'Müşteriyi düzenle' : 'Müşteri ekle',
    body: html`<div class="form-grid">${field('Ad soyad / firma', html`<input name="name" required value="${c?.name || ''}" autocomplete="off" autofocus>`)}${field('Telefon', html`<input name="phone" type="tel" inputmode="tel" value="${c?.phone || ''}" autocomplete="off">`)}</div>
      ${field('Not', html`<input name="note" value="${c?.note || ''}" placeholder="İsteğe bağlı">`)}
      ${c ? html`<div class="danger-zone"><span>Müşteriyi sil (geçmişi yoksa)</span><button type="button" class="btn sm danger-o" data-del>${icon('trash')}Sil</button></div>` : ''}`,
    submit: c ? 'Kaydet' : 'Müşteriyi ekle',
    onSubmit: (fd) => { const r = saveCustomer({ name: fd.get('name'), phone: fd.get('phone'), note: fd.get('note') }, c?.id); toast(c ? 'Müşteri güncellendi' : 'Müşteri eklendi'); if (!c) location.hash = `#/musteriler/${r.id}`; },
    onOpen: (dlg, form, showErr) => dlg.querySelector('[data-del]')?.addEventListener('click', async () => {
      const ok = await confirmBox({ title: 'Müşteriyi sil', message: `${c.name} silinsin mi?`, confirm: 'Sil', danger: true });
      if (!ok) return;
      try { removeCustomer(c.id); toast('Müşteri silindi'); m.close(); location.hash = '#/musteriler'; } catch (e) { showErr(e.message); }
    }),
  });
}
actions['cust.veh'] = (el) => {
  const c = customerById(el.dataset.id);
  modal({
    title: `${c.name} · araç ekle`,
    body: html`<div class="form-grid">${field('Plaka', html`<input name="plate" class="plate-in" required placeholder="34 ABC 123" autocomplete="off" maxlength="12" autofocus>`)}${field('Araç (marka / model)', html`<input name="desc" placeholder="ör. Fiat Egea" autocomplete="off">`)}</div>`,
    submit: 'Aracı ekle',
    onSubmit: (fd) => { addVehicle(c.id, fd.get('plate'), fd.get('desc')); toast('Araç eklendi'); },
  });
};
actions['cust.collect'] = (el) => {
  const c = customerById(el.dataset.id);
  const bal = customerBalance(c.id);
  modal({
    title: `${c.name} · tahsilat`,
    body: html`<p class="muted">Güncel bakiye: <b>${money(bal)}</b>${bal > 0 ? ' (müşteri borçlu)' : ''}</p>
      <div class="form-grid">${field('Tutar (₺)', html`<input name="amount" type="number" min="0.01" step="any" required value="${bal > 0 ? bal : ''}" inputmode="decimal" autofocus>`)}
      ${field('Yöntem', html`<select name="method">${Object.entries(METHODS).map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select>`)}
      ${field('Tarih', html`<input type="date" name="date" value="${todayKey()}" max="${todayKey()}">`)}
      ${field('Not', html`<input name="note" placeholder="İsteğe bağlı">`)}</div>`,
    submit: 'Tahsilatı kaydet',
    onSubmit: (fd) => { collectPayment({ customerId: c.id, amount: fd.get('amount'), method: fd.get('method'), date: dateInputToISO(fd.get('date')), note: fd.get('note') }); toast('Tahsilat kasaya işlendi'); },
  });
};
