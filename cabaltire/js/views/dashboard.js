import { html, money, num, fmtDate, fmtTime, dayKey, todayKey, monthKey, round2 } from '../util.js';
import { db, activeSales, activeProducts, stockState, cashTotals, totalReceivable, totalPayable, customerById } from '../store.js';
import { icon, pageHead, sizeTag, treadBar, badge, empty } from '../ui.js';
import { barChart } from '../charts.js';

export const title = 'Genel bakış';

export function render() {
  const sales = activeSales();
  const today = todayKey();
  const month = monthKey(new Date());
  const todaySales = sales.filter((s) => dayKey(s.date) === today);
  const monthSales = sales.filter((s) => monthKey(s.date) === month);
  const sum = (a, f) => round2(a.reduce((x, s) => x + f(s), 0));
  const monthRev = sum(monthSales, (s) => s.total);
  const monthProfit = sum(monthSales, (s) => s.items.reduce((a, i) => a + (i.price - i.cost) * i.qty, 0));
  const monthTires = monthSales.reduce((a, s) => a + s.items.reduce((b, i) => b + i.qty, 0), 0);
  const cash = cashTotals();
  const todayIn = sum(db.cash.filter((e) => dayKey(e.date) === today && e.type === 'in'), (e) => e.amount);
  const todayOut = sum(db.cash.filter((e) => dayKey(e.date) === today && e.type === 'out'), (e) => e.amount);

  const series = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = dayKey(d);
    series.push({ date: d, value: sum(sales.filter((s) => dayKey(s.date) === k), (s) => s.total) });
  }
  const total30 = round2(series.reduce((a, p) => a + p.value, 0));

  const critical = activeProducts().filter((p) => stockState(p) !== 'ok').sort((a, b) => a.qty - b.qty || a.min - b.min);
  const since = new Date(); since.setDate(since.getDate() - 30);
  const bySize = {};
  for (const s of sales) if (new Date(s.date) >= since) for (const i of s.items) bySize[i.size] = (bySize[i.size] || 0) + i.qty;
  const topSizes = Object.entries(bySize).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxSize = topSizes[0]?.[1] || 1;
  const recent = [...sales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  const stockQty = activeProducts().reduce((a, p) => a + p.qty, 0);
  const stockValue = round2(activeProducts().reduce((a, p) => a + p.qty * p.cost, 0));

  return html`
    ${pageHead('Genel bakış', new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      html`<button class="btn primary" data-act="sale.new">${icon('plus')}Yeni satış</button>`)}

    <section class="hero">
      <div class="cash-panel">
        <p class="eyebrow-l">Kasa toplamı</p>
        <p class="cash-big">${money(cash.toplam)}</p>
        <dl class="cash-split">
          <div><dt>Nakit kasa</dt><dd>${money(cash.nakit)}</dd></div>
          <div><dt>Banka ve POS</dt><dd>${money(cash.banka)}</dd></div>
        </dl>
        <p class="cash-today"><span>${icon('arrowIn')}Bugün giren <b>${money(todayIn)}</b></span><span>${icon('arrowOut')}Bugün çıkan <b>${money(todayOut)}</b></span></p>
        <a class="cash-link" href="#/kasa">Kasa hareketleri ${icon('chevron')}</a>
      </div>
      <dl class="ledger">
        <div><dt>Bugünkü satış</dt><dd>${money(sum(todaySales, (s) => s.total))}</dd><small>${num(todaySales.length)} satış fişi</small></div>
        <div><dt>Bu ay ciro</dt><dd>${money(monthRev)}</dd><small>${num(monthTires)} lastik · brüt kâr ${money(monthProfit)}</small></div>
        <div><dt>Müşteri alacağı</dt><dd>${money(totalReceivable())}</dd><small><a href="#/musteriler">Veresiyeler</a></small></div>
        <div><dt>Toptancı borcu</dt><dd>${money(totalPayable())}</dd><small><a href="#/toptancilar">Cari hesaplar</a></small></div>
      </dl>
    </section>

    <section class="cols-2">
      <div class="panel">
        <div class="panel-head"><h2>Son 30 gün satış</h2><span class="muted">Toplam ${money(total30)}</span></div>
        ${barChart(series, { todayIndex: 29, label: `Son 30 günde günlük satış tutarları, toplam ${money(total30)}` })}
        <p class="chart-note"><span class="key"></span>Bugün</p>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>Kritik stok</h2>${critical.length ? badge('warn', `${critical.length} ürün`) : ''}</div>
        ${critical.length
          ? html`<ul class="crit-list">${critical.slice(0, 7).map((p) => html`
              <li><div class="crit-main">${sizeTag(p.size)}<span class="crit-name">${p.brand} ${p.model}</span></div>${treadBar(p)}</li>`)}</ul>
              ${critical.length > 7 ? html`<a class="more-link" href="#/urunler?kritik=1">Tüm kritik ürünler (${critical.length}) ${icon('chevron')}</a>` : html`<a class="more-link" href="#/urunler?kritik=1">Stok listesine git ${icon('chevron')}</a>`}`
          : empty('Stok durumu iyi', 'Hiçbir ürün kritik seviyede değil.')}
      </div>
    </section>

    <section class="cols-2 wide-left">
      <div class="panel">
        <div class="panel-head"><h2>Son satışlar</h2><a class="more-link inline" href="#/satislar">Tümü ${icon('chevron')}</a></div>
        ${recent.length ? html`<div class="table-wrap"><table class="tbl compact">
          <thead><tr><th scope="col">Fiş</th><th scope="col">Müşteri / plaka</th><th scope="col">Lastik</th><th scope="col" class="r">Tutar</th></tr></thead>
          <tbody>${recent.map((s) => html`<tr>
            <td><a href="#/satislar?no=${s.no}" class="mono-link">#${s.no}</a><div class="cell-sub">${fmtDate(s.date)} ${fmtTime(s.date)}</div></td>
            <td>${s.customerId ? customerById(s.customerId)?.name : 'Peşin müşteri'}${s.plate ? html`<div class="cell-sub plate-sm">${s.plate}</div>` : ''}</td>
            <td>${s.items.map((i) => html`<div class="line-item">${i.qty} × ${sizeTag(i.size)} <span class="cell-sub">${i.brand}</span></div>`)}</td>
            <td class="r num">${money(s.total)}${s.total - s.paid > 0 ? html`<div class="cell-sub warn-t">Kalan ${money(s.total - s.paid)}</div>` : ''}</td>
          </tr>`)}</tbody></table></div>` : empty('Henüz satış yok', 'İlk satışı kaydettiğinizde burada görünür.', html`<button class="btn primary" data-act="sale.new">${icon('plus')}Yeni satış</button>`)}
      </div>
      <div class="panel">
        <div class="panel-head"><h2>En çok satan ebatlar</h2><span class="muted">30 gün</span></div>
        ${topSizes.length ? html`<ol class="hbars">${topSizes.map(([sz, q]) => html`<li><span class="hb-l">${sizeTag(sz)}</span><span class="hb-track"><span class="hb-fill" style="width:${Math.max(4, (q / maxSize) * 100)}%"></span></span><b class="hb-n">${q}</b></li>`)}</ol>` : empty('Veri yok', 'Satış yapıldıkça ebat sıralaması oluşur.')}
        <dl class="mini-stats"><div><dt>Depodaki lastik</dt><dd>${num(stockQty)} adet</dd></div><div><dt>Stok maliyeti</dt><dd>${money(stockValue)}</dd></div></dl>
      </div>
    </section>`;
}
