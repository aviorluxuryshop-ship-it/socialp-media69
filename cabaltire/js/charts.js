// Bağımsız SVG grafikleri (kütüphane yok). Renk tek başına anlam taşımaz: bugün ayrıca etiketlenir.
import { raw, esc, money, compactMoney, fmtDay } from './util.js';

export function barChart(points, { height = 220, width = 760, todayIndex = -1, label = '' } = {}) {
  const padL = 44, padR = 8, padT = 12, padB = 26;
  const iw = width - padL - padR, ih = height - padT - padB;
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = niceStep(max / 3);
  const top = Math.ceil(max / step) * step;
  const bw = iw / points.length;
  const grid = [];
  for (let v = 0; v <= top + 0.1; v += step) {
    const y = padT + ih - (v / top) * ih;
    grid.push(`<line x1="${padL}" x2="${width - padR}" y1="${y}" y2="${y}" class="g${v === 0 ? ' base' : ''}"/><text x="${padL - 8}" y="${y + 4}" text-anchor="end" class="ax">${compactMoney(v)}</text>`);
  }
  const bars = points.map((p, i) => {
    const h = (p.value / top) * ih;
    const x = padL + i * bw + bw * 0.16;
    const y = padT + ih - h;
    const isToday = i === todayIndex;
    return `<g class="bar${isToday ? ' today' : ''}" tabindex="-1"><rect x="${x}" y="${p.value ? y : padT + ih - 1}" width="${bw * 0.68}" height="${p.value ? Math.max(h, 1.5) : 1}" rx="2"/><title>${esc(fmtDay(p.date))}: ${esc(money(p.value))}</title></g>`;
  }).join('');
  const xl = points.map((p, i) => (i % 5 === 0 || i === points.length - 1 ? `<text x="${padL + i * bw + bw / 2}" y="${height - 7}" text-anchor="middle" class="ax">${esc(fmtDay(p.date))}</text>` : '')).join('');
  return raw(`<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">${grid.join('')}${bars}${xl}</svg>`);
}
function niceStep(raw0) {
  const pow = 10 ** Math.floor(Math.log10(raw0 || 1));
  const n = raw0 / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
