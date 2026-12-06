import { html, num, todayKey, downloadFile } from '../util.js';
import { db, saveSettings, exportJSON, importJSON, clearAll, loadDemo } from '../store.js';
import { actions, binds, icon, confirmBox, toast, pageHead, field } from '../ui.js';

export const title = 'Ayarlar';

export function render() {
  const counts = [['Ürün', db.products.length], ['Müşteri', db.customers.length], ['Satış', db.sales.length], ['Toptancı', db.suppliers.length], ['Kasa hareketi', db.cash.length]];
  return html`
    ${pageHead('Ayarlar', 'Firma bilgisi, yedekleme ve veri yönetimi')}
    <div class="cols-2 even">
      <form class="panel" data-form="settings" novalidate>
        <div class="panel-head"><h2>Firma</h2></div>
        <div class="form-grid one">
          ${field('Firma adı', html`<input name="company" value="${db.meta.company}" autocomplete="off">`)}
          ${field('Varsayılan kritik stok sınırı', html`<input name="defaultMin" type="number" min="0" step="1" value="${db.meta.defaultMin}" inputmode="numeric">`, { hint: 'Yeni eklenen ürünlerde başlangıç değeri olarak kullanılır.' })}
        </div>
        <div class="panel-foot"><button class="btn primary" type="submit">Kaydet</button></div>
      </form>
      <div class="panel">
        <div class="panel-head"><h2>Veri</h2></div>
        <p class="muted">Veriler şu an <b>bu tarayıcıda</b> saklanır. Başka bir bilgisayar veya telefonda görmek için yedek alıp o cihazda yükleyin. Düzenli yedek almanızı öneririz.</p>
        <ul class="count-list">${counts.map(([l, n]) => html`<li><span>${l}</span><b>${num(n)}</b></li>`)}</ul>
        <div class="btn-row">
          <button class="btn" data-act="set.export">${icon('download')}Yedek indir</button>
          <label class="btn file-btn">${icon('upload')}Yedek yükle<input type="file" accept="application/json,.json" data-bind="set-import" class="sr-only"></label>
        </div>
      </div>
    </div>
    <div class="panel danger-panel">
      <div class="panel-head"><h2>Demo veri ve sıfırlama</h2></div>
      <p class="muted">${db.meta.demo ? 'Şu an örnek (demo) veri görüyorsunuz: ürünler, müşteriler ve satışlar gerçek değildir. Gerçek kayıtlara geçmek için tüm veriyi silin.' : 'Panel gerçek verinizle çalışıyor. İsterseniz örnek veriyi yükleyip paneli deneyebilirsiniz (mevcut veri silinir).'}</p>
      <div class="btn-row">
        <button class="btn danger-o" data-act="set.clear">${icon('trash')}Tüm veriyi sil</button>
        <button class="btn" data-act="set.demo">Demo veriyi yükle</button>
      </div>
    </div>`;
}

document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form="settings"]');
  if (!form) return;
  e.preventDefault();
  const fd = new FormData(form);
  saveSettings({ company: fd.get('company'), defaultMin: fd.get('defaultMin') });
  toast('Ayarlar kaydedildi');
});
actions['set.export'] = () => { downloadFile(`cabaltire-yedek-${todayKey()}.json`, exportJSON(), 'application/json'); toast('Yedek indirildi'); };
binds['set-import'] = async (_, el) => {
  const file = el.files?.[0];
  if (!file) return;
  const ok = await confirmBox({ title: 'Yedeği yükle', message: 'Yedek yüklenirse bu tarayıcıdaki mevcut veri değiştirilir. Devam edilsin mi?', confirm: 'Yedeği yükle', danger: true });
  if (!ok) { el.value = ''; return; }
  try { importJSON(await file.text()); toast('Yedek yüklendi'); } catch (e) { toast(e.message, 'bad'); }
  el.value = '';
};
actions['set.clear'] = async () => {
  const ok = await confirmBox({ title: 'Tüm veriyi sil', message: 'Ürünler, müşteriler, satışlar, toptancılar ve kasa hareketlerinin hepsi silinir. Önce yedek almanızı öneririz. Bu işlem geri alınamaz.', confirm: 'Her şeyi sil', danger: true });
  if (ok) { clearAll(); toast('Tüm veri silindi. Temiz bir panelle başlayabilirsiniz.'); location.hash = '#/'; }
};
actions['set.demo'] = async () => {
  const ok = await confirmBox({ title: 'Demo veriyi yükle', message: 'Mevcut veri silinir ve örnek veri yüklenir. Devam edilsin mi?', confirm: 'Demo yükle', danger: true });
  if (ok) { loadDemo(); toast('Demo veri yüklendi'); location.hash = '#/'; }
};
