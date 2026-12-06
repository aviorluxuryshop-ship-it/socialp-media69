import { html, raw, money, fmtDate, fmtTime, dayKey, todayKey, round2, includesTr, dateInputToISO, toCSV, downloadFile } from '../util.js';
import { db, cashTotals, addCashEntry, removeCashEntry, METHODS, EXPENSE_CATS } from '../store.js';
import { actions, binds, icon, modal, confirmBox, toast, pageHead, field, badge, empty } from '../ui.js';

export const title = 'Kasa';
const f = { range: '7', method: '', type: '', q: '' };

const inRange = (e) => {
  if (f.range === 'all') return true;
  if (f.range === '0') return dayKey(e.date) === todayKey();
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - Number(f.range) + 1);
  return new Date(e.date) >= since;
};
const visible = () =>
  db.cash.filter(inRange).filter((e) => !f.method || e.method === f.method).filter((e) => !f.type || e.type === f.type)
    .filter((e) => !f.q || includesTr(`${e.category} ${e.note}`, f.q)).sort((a, b) => b.date.localeCompare(a.date));

export function render() {
  const t = cashTotals();
  const opt = (arr, val) => arr.map(([v, l]) => html`<option value="${v}" ${val === v ? raw('selected') : ''}>${l}</option>`);
  return html`
    ${pageHead('Kasa', 'Nakit, kart ve havale hareketleri', html`<button class="btn" data-act="cash.csv">${icon('download')}Dışa aktar</button>
      <button class="btn" data-act="cash.out">${icon('arrowOut')}Gider / çıkış</button><button class="btn primary" data-act="cash.in">${icon('arrowIn')}Para girişi</button>`)}
    <dl class="ledger four">
      <div class="lead-cell"><dt>Toplam kasa</dt><dd>${money(t.toplam)}</dd><small>Nakit + banka</small></div>
      <div><dt>Nakit kasa</dt><dd>${money(t.nakit)}</dd><small>Dükkanda bulunan</small></div>
      <div><dt>Kart / POS</dt><dd>${money(t.kart)}</dd><small>Bankaya yatan</small></div>
      <div><dt>Havale / EFT</dt><dd>${money(t.havale)}</dd><small>Banka hesabı</small></div>
    </dl>
    <div class="toolbar">
      <div class="search-in">${icon('search')}<label class="sr-only" for="cash-q">Ara</label><input id="cash-q" type="search" class="ctl" placeholder="Açıklama veya kategori ara" value="${f.q}" data-bind="cash-q" autocomplete="off"></div>
      <label class="sr-only" for="cash-range">Tarih aralığı</label><select id="cash-range" class="ctl" data-bind="cash-range">${opt([['0', 'Bugün'], ['7', 'Son 7 gün'], ['30', 'Son 30 gün'], ['90', 'Son 90 gün'], ['all', 'Tümü']], f.range)}</select>
      <label class="sr-only" for="cash-method">Yöntem</label><select id="cash-method" class="ctl" data-bind="cash-method"><option value="">Tüm yöntemler</option>${opt(Object.entries(METHODS), f.method)}</select>
      <label class="sr-only" for="cash-type">Tür</label><select id="cash-type" class="ctl" data-bind="cash-type">${opt([['', 'Giriş ve çıkış'], ['in', 'Sadece giriş'], ['out', 'Sadece çıkış']], f.type)}</select>
    </div>
    <div id="results" class="panel flush">${results()}</div>`;
}

function results() {
  const list = visible();
  if (!list.length) return empty('Bu aralıkta hareket yok', 'Satış, tahsilat ve ödemeler otomatik buraya yazılır. Elle de giriş veya gider ekleyebilirsiniz.');
  const inn = round2(list.filter((e) => e.type === 'in').reduce((a, e) => a + e.amount, 0));
  const out = round2(list.filter((e) => e.type === 'out').reduce((a, e) => a + e.amount, 0));
  return html`<div class="summary-strip"><span>Giriş <b class="pos">${money(inn)}</b></span><span>Çıkış <b class="neg">${money(out)}</b></span><span>Net <b>${money(round2(inn - out))}</b></span><span class="muted">${list.length} hareket</span></div>
    <div class="table-wrap"><table class="tbl compact">
    <thead><tr><th scope="col">Tarih</th><th scope="col">Açıklama</th><th scope="col">Yöntem</th><th scope="col" class="r">Giriş</th><th scope="col" class="r">Çıkış</th><th scope="col"><span class="sr-only">İşlem</span></th></tr></thead>
    <tbody>${list.slice(0, 300).map((e) => html`<tr>
      <td>${fmtDate(e.date)}<div class="cell-sub">${fmtTime(e.date)}</div></td>
      <td>${e.category ? badge(e.type === 'in' ? 'ok' : 'neutral', e.category) : ''} <span>${e.note}</span></td>
      <td>${METHODS[e.method]}</td>
      <td class="r num pos">${e.type === 'in' ? `+${money(e.amount)}` : ''}</td>
      <td class="r num neg">${e.type === 'out' ? `−${money(e.amount)}` : ''}</td>
      <td class="r actions">${e.ref ? '' : html`<button class="icon-btn" data-act="cash.del" data-id="${e.id}" aria-label="Hareketi sil" title="Sil">${icon('trash')}</button>`}</td></tr>`)}</tbody></table></div>
    ${list.length > 300 ? html`<p class="foot-note">İlk 300 hareket gösteriliyor. Tamamı için dışa aktarın.</p>` : ''}`;
}
const refresh = () => { const el = document.getElementById('results'); if (el) el.innerHTML = results().s; };
binds['cash-q'] = (v) => { f.q = v; refresh(); };
binds['cash-range'] = (v) => { f.range = v; refresh(); };
binds['cash-method'] = (v) => { f.method = v; refresh(); };
binds['cash-type'] = (v) => { f.type = v; refresh(); };
actions['cash.csv'] = () => {
  const rows = [['Tarih', 'Tür', 'Kategori', 'Açıklama', 'Yöntem', 'Tutar']];
  visible().forEach((e) => rows.push([`${fmtDate(e.date)} ${fmtTime(e.date)}`, e.type === 'in' ? 'Giriş' : 'Çıkış', e.category, e.note, METHODS[e.method], e.type === 'in' ? e.amount : -e.amount]));
  downloadFile(`cabaltire-kasa-${todayKey()}.csv`, toCSV(rows), 'text/csv');
};
actions['cash.del'] = async (el) => {
  if (!(await confirmBox({ title: 'Hareketi sil', message: 'Bu kasa hareketi silinsin mi? Bakiye buna göre değişir.', confirm: 'Sil', danger: true }))) return;
  try { removeCashEntry(el.dataset.id); toast('Hareket silindi'); } catch (e) { toast(e.message, 'bad'); }
};
const entry = (type) => modal({
  title: type === 'in' ? 'Para girişi' : 'Gider / çıkış',
  body: html`<div class="form-grid">
    ${field('Tutar (₺)', html`<input name="amount" type="number" min="0.01" step="any" required inputmode="decimal" autofocus>`)}
    ${field('Yöntem', html`<select name="method">${Object.entries(METHODS).map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select>`)}
    ${field('Kategori', html`<select name="category">${(type === 'in' ? ['Diğer gelir', 'Ortak / sermaye girişi'] : EXPENSE_CATS).map((c) => html`<option>${c}</option>`)}</select>`)}
    ${field('Tarih', html`<input type="date" name="date" value="${todayKey()}" max="${todayKey()}">`)}
  </div>${field('Açıklama', html`<input name="note" placeholder="ör. Aralık dükkan kirası">`)}`,
  submit: 'Kaydet',
  onSubmit: (fd) => { addCashEntry({ type, amount: fd.get('amount'), method: fd.get('method'), category: fd.get('category'), note: fd.get('note'), date: dateInputToISO(fd.get('date')) }); toast(type === 'in' ? 'Para girişi kaydedildi' : 'Gider kaydedildi'); },
});
actions['cash.in'] = () => entry('in');
actions['cash.out'] = () => entry('out');
