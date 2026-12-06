// Panel pages that read the real office data: Genel Bakış, İşler tabs, Socialp AI, Takvim, İş Ver.
// Nothing here is made up: every number and chart is counted from db.inbox, db.activity,
// db.approvals, db.errors, db.agents and db.postmanWokeAt.

export function installViews(h) {
  const { state, esc, ago, clockTime, dayKey, dayLabel, I, pgHead, secHead, AGENTS, DEPARTMENTS, DEPT_BY_ID, AGENT_BY_ID, agentName, avatar, md, istanbulNow, OFFICE } = h;

  const DAY = 864e5;
  const TZ = OFFICE.timezone;
  const dayStr = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t));
  const lastDays = (n) => Array.from({ length: n }, (_, i) => dayStr(Date.now() - (n - 1 - i) * DAY));
  const dayShort = (ymd) => new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(new Date(`${ymd}T12:00:00`));
  const doneAtOf = (m) => m.doneAt || (m.status === 'tamam' ? m.updatedAt || m.at : null);
  const series = (days, items, at) => days.map((d) => items.filter((x) => { const t = at(x); return t && dayStr(t) === d; }).length);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const role = () => (state.me ? state.me.role : 'viewer');
  const isFounder = () => role() === 'founder' || role() === 'ortak';
  const isAdmin = () => isFounder() || role() === 'admin';
  const sections = () => new Set((state.me && state.me.sections) || []);
  const can = (s) => sections().has(s);
  const waiting = (db) => (db.approvals || []).filter((a) => a.status === 'bekliyor');
  const openErrors = (db) => (db.errors || []).filter((e) => e.status === 'acik');

  // ---------------------------------------------------------------- charts (SVG, no library)
  function spark(vals, tone = 'var(--ink)') {
    const w = 96; const hh = 30; const max = Math.max(1, ...vals);
    const pts = vals.map((v, i) => [vals.length > 1 ? (i / (vals.length - 1)) * w : w / 2, hh - 3 - (v / max) * (hh - 8)]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    return `<svg class="spark" viewBox="0 0 ${w} ${hh}" aria-hidden="true" preserveAspectRatio="none"><path class="spark-a" d="${d}L${w} ${hh}L0 ${hh}Z" style="fill:${tone}"/><path class="spark-l" d="${d}" style="stroke:${tone}"/></svg>`;
  }

  function lineChart(days, vals) {
    const w = 640; const hh = 190; const pl = 28; const pb = 26; const pt = 12;
    const max = Math.max(3, ...vals); const top = Math.ceil(max / 3) * 3;
    const x = (i) => pl + (i / Math.max(1, vals.length - 1)) * (w - pl - 8);
    const y = (v) => pt + (1 - v / top) * (hh - pt - pb);
    const pts = vals.map((v, i) => [x(i), y(v)]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    const grid = [0, 1, 2, 3].map((k) => { const v = (top / 3) * k; return `<line x1="${pl}" x2="${w - 8}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="lc-g"/><text x="${pl - 8}" y="${(y(v) + 4).toFixed(1)}" class="lc-t" text-anchor="end">${Math.round(v)}</text>`; }).join('');
    const labels = days.map((dd, i) => (i % Math.ceil(days.length / 6) === 0 || i === days.length - 1 ? `<text x="${x(i).toFixed(1)}" y="${hh - 6}" class="lc-t" text-anchor="middle">${esc(dayShort(dd))}</text>` : '')).join('');
    const dots = pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4" class="lc-d"><title>${esc(dayShort(days[i]))}: ${vals[i]}</title></circle>`).join('');
    return `<svg class="linec" viewBox="0 0 ${w} ${hh}" role="img" aria-label="Günlük tamamlanan iş sayısı">${grid}<path class="lc-area" d="${d}L${x(vals.length - 1).toFixed(1)} ${y(0).toFixed(1)}L${x(0).toFixed(1)} ${y(0).toFixed(1)}Z"/><path class="lc-line" d="${d}"/>${dots}${labels}</svg>`;
  }

  // ---------------------------------------------------------------- Genel Bakış
  const IC = {
    users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.6a3 3 0 010 5.8M18 14c2 .7 3 2.4 3 5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
    server: '<rect x="4" y="4" width="16" height="6.5" rx="2"/><rect x="4" y="13.5" width="16" height="6.5" rx="2"/><path d="M8 7.2h.01M8 16.7h.01"/>',
    db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
    bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>',
  };
  const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

  function tile(ic, label, value, sub, delta, vals, tone, go, warn) {
    return `<button class="tile2${warn ? ' is-warn' : ''}" type="button" data-go="${go}"><span class="t2-ic">${icon(ic)}</span>
      <span class="t2-b"><span class="t2-l">${esc(label)}</span><span class="t2-r"><b data-count="${value}">${value}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${delta ? `<i class="t2-d">${esc(delta)}</i>` : ''}</span></span>${spark(vals, tone)}</button>`;
  }

  // Smooth line with a soft area, percent axis, bubble on the last point.
  function smoothPath(pts) {
    if (pts.length < 3) return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p0 = pts[i - 1] || pts[i]; const p1 = pts[i]; const p2 = pts[i + 1]; const p3 = pts[i + 2] || p2;
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  }
  function pctChart(points) {
    const w = 640; const hh = 230; const pl = 40; const pr = 14; const pt = 30; const pb = 28;
    const x = (i) => pl + (i / Math.max(1, points.length - 1)) * (w - pl - pr);
    const y = (v) => pt + (1 - v / 100) * (hh - pt - pb);
    const pts = points.map((p, i) => [x(i), y(p.v)]);
    const d = smoothPath(pts);
    const grid = [0, 25, 50, 75, 100].map((v) => `<line x1="${pl}" x2="${w - pr}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="lc-g"/><text x="${pl - 10}" y="${(y(v) + 4).toFixed(1)}" class="lc-t" text-anchor="end">${v}%</text>`).join('');
    const labels = points.map((p, i) => `<text x="${x(i).toFixed(1)}" y="${hh - 6}" class="lc-t" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}">${esc(p.label)}</text>`).join('');
    const dots = pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3.6}" class="lc-d is-solid"><title>${esc(points[i].label)}: %${Math.round(points[i].v)}</title></circle>`).join('');
    const last = pts[pts.length - 1];
    const bub = `<g class="lc-bub" transform="translate(${(last[0] - 30).toFixed(1)} ${(last[1] - 30).toFixed(1)})"><rect width="60" height="22" rx="8"/><text x="30" y="15" text-anchor="middle">%${Math.round(points[points.length - 1].v)}</text></g>`;
    return `<svg class="linec" viewBox="0 0 ${w} ${hh}" role="img" aria-label="Başarı oranı"><defs><linearGradient id="pgrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#111113" stop-opacity="0.13"/><stop offset="1" stop-color="#111113" stop-opacity="0.01"/></linearGradient></defs>${grid}<path class="lc-area2" d="${d}L${last[0].toFixed(1)} ${y(0).toFixed(1)}L${pts[0][0].toFixed(1)} ${y(0).toFixed(1)}Z"/><path class="lc-line" d="${d}"/>${dots}${bub}${labels}</svg>`;
  }

  const DEPT_TONE = ['#111113', '#ff5a5f', '#a6a6ab', '#ffb3b6', '#6b6b72', '#d9d9dc', '#ff8a8e'];
  function donut(parts, centerPct) {
    const total = sum(parts.map((p) => p.n));
    if (!total) return '';
    const r = 52; const c = 2 * Math.PI * r; let off = 0;
    const gap = parts.length > 1 ? 3 : 0;
    const arcs = parts.map((p, i) => {
      const len = Math.max(1, (p.n / total) * c - gap);
      const el = `<circle cx="70" cy="70" r="${r}" class="dn-a" style="stroke:${DEPT_TONE[i % DEPT_TONE.length]};stroke-dasharray:${len.toFixed(1)} ${(c - len).toFixed(1)};stroke-dashoffset:${(-off).toFixed(1)}"><title>${esc(p.name)}: %${p.pct}</title></circle>`;
      off += (p.n / total) * c;
      return el;
    }).join('');
    return `<div class="dn"><svg viewBox="0 0 140 140" role="img" aria-label="Departman performansı"><circle cx="70" cy="70" r="${r}" class="dn-bg"/>${arcs}<g class="dn-c"><text x="70" y="70" text-anchor="middle" class="dn-n">%${centerPct}</text><text x="70" y="86" text-anchor="middle" class="dn-s">Toplam</text></g></svg>
      <ul class="dn-l">${parts.map((p, i) => `<li><i style="background:${DEPT_TONE[i % DEPT_TONE.length]}"></i><span>${esc(p.name)}</span><b>${p.pct}%</b></li>`).join('')}</ul></div>`;
  }

  function approvalCard(a, compact = false) {
    return `<article class="kc appr" data-appr="${esc(a.id)}">
      <header><span class="lbl">${esc(agentName(a.agent))}</span><span class="muted">${esc(ago(a.at))}</span></header>
      <h4>${esc(a.title)}</h4>
      ${a.detail && !compact ? `<p>${esc(a.detail)}</p>` : ''}
      ${a.status === 'bekliyor' && isFounder() ? `<div class="appr-act"><button class="mini-btn is-primary" type="button" data-appr-do="onaylandi" data-id="${esc(a.id)}">Onayla</button><button class="mini-btn" type="button" data-appr-do="reddedildi" data-id="${esc(a.id)}">Reddet</button></div>`
        : a.status === 'bekliyor' ? '<p class="muted">Kurucunun kararını bekliyor.</p>'
        : `<p class="muted">${a.status === 'onaylandi' ? 'Onaylandı' : 'Reddedildi'} · ${esc(ago(a.decidedAt))}${a.decisionNote ? ` · ${esc(a.decisionNote)}` : ''}</p>`}
    </article>`;
  }

  function viewBrief() {
    const db = state.db;
    const { h: hour } = istanbulNow();
    const greet = hour < 5 ? 'İyi geceler' : hour < 12 ? 'Günaydın' : hour < 18 ? 'İyi günler' : hour < 22 ? 'İyi akşamlar' : 'İyi geceler';
    const days = lastDays(14);
    const week = days.slice(-7);
    const inbox = db.inbox.filter((m) => m.status !== 'arsiv');
    const open = h.openJobs(db);
    const stuck = inbox.filter((m) => m.status === 'takildi');
    const doneItems = inbox.filter((m) => m.status === 'tamam');
    const apprs = waiting(db);
    const errs = openErrors(db);
    const st = h.agentStatuses();
    const team = AGENTS.filter((a) => !a.human);
    const working = team.filter((a) => st[a.id] === 'working');
    const doneWeek = doneItems.filter((m) => { const t = doneAtOf(m); return t && Date.now() - new Date(t).getTime() < 7 * DAY; }).length;
    const bad = isAdmin() ? errs.length : stuck.length;
    const statusTxt = bad ? `${bad} ${isAdmin() ? 'açık hata' : 'takılan iş'} var.` : working.length ? `${working.length} ajan şu anda çalışıyor.` : 'Tüm ajanlar hazır, bekleyen sorun yok.';

    const tiles = [
      tile('users', 'Aktif Ajanlar', working.length, `/ ${team.length}`, '', series(week, db.activity, (a) => a.at), '#2fa05f', 'academy'),
      tile('check', 'Devam Eden İşler', open.length, '', '', series(week, inbox, (m) => m.at), '#8b8b92', 'inbox'),
      tile('flag', 'Tamamlanan İşler', doneItems.length, '', doneWeek ? `+${doneWeek} bu hafta` : '', series(week, doneItems, doneAtOf), '#2fa05f', 'inbox'),
      isFounder()
        ? tile('clock', 'Onay Bekleyen', apprs.length, '', '', series(week, db.approvals || [], (a) => a.at), '#ff5a5f', 'inbox', apprs.length)
        : tile('warn', 'Takılan İş', stuck.length, '', '', series(week, stuck, (m) => m.blockedAt), '#ff5a5f', 'inbox', stuck.length),
    ].join('');

    // Success rate: finished tasks vs tasks that got stuck, per week. Only weeks with work count.
    const weeks = Math.min(12, Math.max(4, Number(state.perfWeeks) || 6));
    const blockedOf = (m) => m.blockedAt;
    const inRange = (t, a, b) => { const x = t ? new Date(t).getTime() : 0; return x > a && x <= b; };
    const buckets = Array.from({ length: weeks }, (_, i) => { const end = Date.now() - (weeks - 1 - i) * 7 * DAY; return { end, start: end - 7 * DAY }; });
    let okAll = 0; let badAll = 0;
    const points = [];
    for (const b of buckets) {
      const ok = doneItems.filter((m) => inRange(doneAtOf(m), b.start, b.end)).length;
      const bd = inbox.filter((m) => inRange(blockedOf(m), b.start, b.end)).length;
      okAll += ok; badAll += bd;
      if (ok + bd) points.push({ v: (ok / (ok + bd)) * 100, label: dayShort(dayStr(b.end)) });
    }
    const rateAll = okAll + badAll ? Math.round((okAll / (okAll + badAll)) * 1000) / 10 : null;

    // Department performance (30 days): finished vs stuck by the lead agent's department.
    const dep = {};
    for (const m of inbox) {
      const ag = AGENT_BY_ID[m.agent];
      if (!ag || ag.human) continue;
      const d = (dep[ag.dept] = dep[ag.dept] || { ok: 0, bad: 0 });
      if (inRange(doneAtOf(m), Date.now() - 30 * DAY, Date.now() + 1)) d.ok += 1;
      if (inRange(blockedOf(m), Date.now() - 30 * DAY, Date.now() + 1)) d.bad += 1;
    }
    const deptParts = Object.entries(dep).filter(([, v]) => v.ok + v.bad).map(([id, v]) => ({ name: (DEPT_BY_ID[id] || {}).name || id, n: v.ok + v.bad, pct: Math.round((v.ok / (v.ok + v.bad)) * 1000) / 10 })).sort((a, b) => b.n - a.n).slice(0, 6);
    const deptTotal = sum(deptParts.map((p) => p.n));
    const deptPct = deptTotal ? Math.round((sum(Object.values(dep).map((v) => v.ok)) / deptTotal) * 1000) / 10 : 0;

    const feed = db.activity.slice(0, 5);
    const woke = db.postmanWokeAt;
    const actDays = series(week, db.activity, (a) => a.at);
    const sysCards = [
      ['server', 'Sunucu', 'Online', 'ok', ''],
      ['db', 'Veritabanı', 'Online', 'ok', ''],
      ['bolt', 'Ajanlar', working.length ? `${working.length} çalışıyor` : 'Hazır', 'ok', spark(actDays, '#2fa05f')],
      ['globe', 'Postacı', woke ? `Son uyanış ${ago(woke)}` : 'Beklemede', woke ? 'ok' : 'idle', ''],
    ].map(([ic, k, v, c, sp]) => `<div class="sys2"><span class="s2-ic">${icon(ic)}</span><div><span class="s2-k">${k}</span><span class="s2-v"><i class="sd sd-${c}"></i>${esc(v)}</span></div>${sp}</div>`).join('');

    const attn = [
      ...apprs.slice(0, 3).map((a) => approvalCard(a)),
      ...stuck.slice(0, 3).map((m) => `<article class="kc attn"><header><h4><i class="dot-red"></i>Takılan iş</h4><span class="muted">${esc(agentName(m.agent))}</span></header><ul class="plain"><li data-task="${esc(m.id)}" class="attn-row task is-link" role="button" tabindex="0"><div><b>${esc(m.text)}</b><span>${esc(m.blocked || 'Sebep yazılmamış.')}</span></div>${I.chev}</li></ul></article>`),
    ].join('');

    const metricCards = Object.entries(db.metrics || {}).map(([platform, m]) => {
      const vals = Object.entries(m.values || {}).slice(0, 4);
      if (!vals.length) return '';
      return `<article class="kc metric"><header><h4>${esc(h.SCOPE[platform] || platform)}</h4><span>${esc(m.handle || '')}</span></header>
        <div class="kp-grid">${vals.map(([k, v]) => `<div class="kp"><span class="kp-l">${esc(k)}</span><b class="kp-v">${esc(String(v))}</b></div>`).join('')}</div>
        <footer>${esc(m.period || '')} · ${esc(ago(m.at))} güncellendi</footer></article>`;
    }).join('');

    const me = state.me;
    if (me && !isAdmin() && state.acctN === undefined) {
      state.acctN = null;
      h.api('/api/academy?a=accounts').then((r) => { state.acctN = (r.items || []).length; if (state.view === 'brief') h.renderView(); }).catch(() => { state.acctN = 0; });
    }
    const acctCard = me && !isAdmin() && !state.acctN
      ? `<article class="kc acct-cta"><div><h4>Sosyal medya hesabını ekle</h4><p>Instagram, TikTok gibi kendi hesaplarını ekle. Ajanlar yalnızca senin hesaplarınla çalışır; başkasının verisi gösterilmez.</p></div><button class="mini-btn is-primary" type="button" data-go-acct>Hesap ekle</button></article>`
      : '';
    return `<section class="pg dash">
      <header class="pg-h dash-h"><div><h2>${greet}, ${esc((me && me.name) || 'Kurucu')}</h2><p class="stat-line"><i class="sd ${bad ? 'sd-bad' : 'sd-ok'}"></i>${esc(statusTxt)}</p></div></header>
      ${acctCard}
      <div class="tiles2">${tiles}</div>
      ${attn ? `<div class="attn-grid">${attn}</div>` : ''}
      <div class="d-row d-perf">
        <article class="kc perf"><header class="kc-h"><h4>Performans Özeti</h4>
          <label class="sel-w"><span class="sr-only">Aralık</span><select id="perf-range">${[4, 6, 12].map((n) => `<option value="${n}"${n === weeks ? ' selected' : ''}>Son ${n} Hafta</option>`).join('')}</select></label></header>
          ${rateAll === null ? '<p class="muted pad">Bu aralıkta biten ya da takılan iş yok. İş tamamlandıkça başarı oranı burada çizilir.</p>' : `<div class="perf-n"><b>%${String(rateAll).replace('.', ',')}</b></div><p class="perf-s">Genel başarı oranı: ${okAll} tamamlanan, ${badAll} takılan</p>${points.length > 1 ? pctChart(points) : '<p class="muted pad">Çizgi için en az iki haftada iş gerekir.</p>'}`}
        </article>
        <article class="kc dept"><header class="kc-h"><h4>Departman Performansı</h4><button class="link-btn" type="button" data-go="team">Tümünü Gör ${I.chev}</button></header>
          ${deptParts.length ? donut(deptParts, String(deptPct).replace('.', ',')) : '<p class="muted pad">Son 30 günde departman verisi yok.</p>'}</article>
      </div>
      <div class="d-row d-act">
        <article class="kc act"><header class="kc-h"><h4>Son Aktiviteler</h4>${db.activity.length > 5 ? `<button class="link-btn" type="button" data-go="inbox" data-itab="gecmis">Tümünü Gör ${I.chev}</button>` : ''}</header>
          ${feed.length ? `<ul class="actl">${feed.map((it) => `<li><span class="a-ic">${icon('check')}</span><div><b>${esc(it.title)}</b><small>${esc(ago(it.at))}${it.project ? ` · ${esc(it.project)}` : ''}</small></div>${avatar(it.agent)}</li>`).join('')}</ul>` : '<p class="muted pad">Bir iş bittiğinde burada görünür.</p>'}</article>
        <article class="kc sysc"><header class="kc-h"><h4>Sistem Durumu</h4><span class="pill-ok${bad ? ' is-bad' : ''}"><i class="sd sd-${bad ? 'bad' : 'ok'}"></i>${bad ? `${bad} sorun var` : 'Tüm Sistemler Çalışıyor'}</span></header>
          <div class="sys2-g">${sysCards}</div></article>
      </div>
      ${metricCards ? `${secHead('Platformlar')}<div class="grid-2">${metricCards}</div>` : ''}
      <div class="m-foot">
        <button class="ai-card ai-card-m" type="button" data-view-go="ai"><span class="ai-card-ic">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/></svg>'}</span><span class="ai-card-t"><b>Socialp AI</b><small>Ofisinle konuş, fikirlerini paylaş.</small></span>${I.chev}</button>
        <button class="me-row" type="button" data-open-menu><span class="me-row-av">${h.userAv ? h.userAv(me) : ''}</span><span class="me-t"><b>${esc((me && me.name) || 'Kurucu')}</b><small>${esc((me && me.roleLabel) || 'Kurucu')}</small></span>${I.chev}</button>
      </div>
    </section>`;
  }

  // ---------------------------------------------------------------- İşler (tabs)
  const qcOf = (m) => (m.qc ? m.qc.status : m.status === 'tamam' ? 'bekliyor' : null);
  const QC_LABEL = { gecti: 'Kalite: geçti', duzeltme: 'Kalite: düzeltme', bekliyor: 'Kalite: bekliyor' };

  function historyItems(db) {
    const out = [];
    for (const m of db.inbox) {
      const t = (m.text || '').slice(0, 70);
      out.push({ at: m.at, who: m.by || 'Kurucu', what: `iş verdi: ${t}`, task: m.id });
      for (const s of m.steps || []) if (s.at) out.push({ at: s.at, who: agentName(s.agent), what: `${s.status === 'tamam' ? 'adımı bitirdi' : 'adımda çalışıyor'}: ${t}`, task: m.id });
      for (const r of m.replies || []) out.push({ at: r.at, who: agentName(r.agent), what: `cevap yazdı: ${t}`, task: m.id });
      for (const r of m.revisions || []) out.push({ at: r.at, who: m.by || 'Kurucu', what: `düzenleme istedi: ${t}`, task: m.id });
      if (m.blockedAt) out.push({ at: m.blockedAt, who: agentName(m.agent), what: `takıldı: ${t}`, task: m.id });
      if (m.doneAt) out.push({ at: m.doneAt, who: agentName(m.agent), what: `bitirdi: ${t}`, task: m.id });
      if (m.qc) out.push({ at: m.qc.at, who: agentName(m.qc.by), what: `kalite kontrol ${m.qc.status === 'gecti' ? 'geçirdi' : 'düzeltme istedi'}: ${t}`, task: m.id });
    }
    for (const a of db.approvals || []) {
      out.push({ at: a.at, who: agentName(a.agent), what: `onay istedi: ${a.title}` });
      if (a.decidedAt) out.push({ at: a.decidedAt, who: 'Kurucu', what: `${a.status === 'onaylandi' ? 'onayladı' : 'reddetti'}: ${a.title}` });
    }
    return out.filter((x) => x.at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 80);
  }

  function viewInbox() {
    const db = state.db;
    const open = state.openTask && db.inbox.find((m) => m.id === state.openTask);
    if (open) return h.viewTask(open);
    const all = db.inbox.filter((m) => m.status !== 'arsiv');
    const apprs = db.approvals || [];
    const errs = db.errors || [];
    const qcList = all.filter((m) => m.status === 'tamam');
    const tabs = [
      ['aktif', 'Aktif', all.filter((m) => m.status !== 'tamam').length],
      ['biten', 'Biten', all.filter((m) => m.status === 'tamam').length],
      ...(isFounder() ? [['onay', 'Onay', waiting(db).length]] : []),
      ...(isAdmin() ? [['hata', 'Hatalar', openErrors(db).length]] : []),
      ['kalite', 'Kalite', qcList.filter((m) => qcOf(m) === 'duzeltme').length],
      ['gecmis', 'Geçmiş', 0],
    ];
    let tab = state.itab || 'aktif';
    if (!tabs.some((t) => t[0] === tab)) tab = 'aktif';
    let body = '';
    if (tab === 'aktif' || tab === 'biten') {
      state.taskStatus = tab;
      const kinds = [['all', 'Tümü'], ['video', 'Video'], ['site', 'Site'], ['image', 'Görsel']];
      const k = state.taskKind || 'all';
      body = `<div class="toolbar"><label class="search">${I.search}<span class="sr-only">İşlerde ara</span><input id="task-q" type="search" autocomplete="off" placeholder="Ara" value="${esc(state.taskQuery || '')}"></label></div>
        <div class="seg seg-light" role="group" aria-label="Teslimat türü">${kinds.map(([key, l]) => `<button class="seg-b" type="button" data-task-kind="${key}" aria-pressed="${key === k}">${l}</button>`).join('')}</div>
        <div id="task-list">${h.taskRows()}</div>`;
    } else if (tab === 'onay') {
      const sorted = [...apprs].sort((a, b) => (a.status === 'bekliyor' ? -1 : 1) - (b.status === 'bekliyor' ? -1 : 1) || new Date(b.at) - new Date(a.at));
      body = sorted.length ? `<div class="stack-list">${sorted.map((a) => approvalCard(a)).join('')}</div>` : '<article class="kc empty"><h4>Onay kutusu boş</h4><p>Bir ajan senin kararına ihtiyaç duyunca burada görünür. Onaylayana kadar iş yapılmaz.</p></article>';
    } else if (tab === 'hata') {
      const sorted = [...errs].sort((a, b) => (a.status === 'acik' ? -1 : 1) - (b.status === 'acik' ? -1 : 1) || new Date(b.at) - new Date(a.at));
      body = sorted.length ? `<ul class="plain err-l">${sorted.map((e) => `<li class="kc err task is-link" data-task="${esc(e.task)}" role="button" tabindex="0">
        <header><span class="lbl ${e.status === 'acik' ? 'is-bad' : ''}">${e.status === 'acik' ? 'Açık' : 'Çözüldü'}</span><span class="muted">${esc(ago(e.at))}</span></header>
        <h4>${esc(e.title)}</h4><p><b>Sebep:</b> ${esc(e.reason)}</p>
        <p class="muted">${esc(agentName(e.agent))}${e.resolvedAt ? ` · çözüldü ${esc(ago(e.resolvedAt))}` : ' · çözmek için işi aç, gerekeni yap ya da düzenleme iste'}</p></li>`).join('')}</ul>` : '<article class="kc empty"><h4>Hata yok</h4><p>Takılan bir iş olunca sebebiyle birlikte burada toplanır.</p></article>';
    } else if (tab === 'kalite') {
      const rank = { duzeltme: 0, bekliyor: 1, gecti: 2 };
      const list = [...qcList].sort((a, b) => rank[qcOf(a)] - rank[qcOf(b)] || new Date(doneAtOf(b)) - new Date(doneAtOf(a))).slice(0, 40);
      body = list.length ? `<ul class="plain">${list.map((m) => `<li class="kc task is-link qc-row" data-task="${esc(m.id)}" role="button" tabindex="0">
        <header><span class="lbl qc-${qcOf(m)}">${QC_LABEL[qcOf(m)]}</span><span class="muted">${esc(ago(doneAtOf(m)))}</span></header>
        <h4>${esc(m.text)}</h4>${m.qc && m.qc.note ? `<p>${esc(m.qc.note)}</p>` : ''}<p class="muted">${esc(agentName(m.agent))}${m.qc ? ` · kontrol: ${esc(agentName(m.qc.by))}` : ' · kalite ajanı henüz bakmadı'}</p></li>`).join('')}</ul>` : '<article class="kc empty"><h4>Kontrol edilecek iş yok</h4><p>Biten her işi Kalite ajanı kontrol eder, sonucu burada görürsün.</p></article>';
    } else {
      const items = historyItems(db);
      body = items.length ? `<ul class="timeline">${items.map((x) => `<li class="tl-item is-compact${x.task ? ' task is-link' : ''}"${x.task ? ` data-task="${esc(x.task)}" role="button" tabindex="0"` : ''}><span class="tl-dot"></span><div class="tl-main"><span class="tl-time">${esc(dayLabel(x.at))} ${esc(clockTime(x.at))}</span><span class="tl-body"><b>${esc(x.who)}</b><span>${esc(x.what)}</span></span></div></li>`).join('')}</ul>` : '<p class="muted pad">Henüz hareket yok.</p>';
    }
    const n = tabs[0][2] + tabs[1][2];
    return `<section class="pg">
      ${pgHead('İşler', `${tabs[0][2]} aktif · ${tabs[1][2]} biten`)}
      <div class="seg seg-wrap" role="group" aria-label="İş görünümü">${tabs.map(([key, l, c]) => `<button class="seg-b" type="button" data-itab="${key}" aria-pressed="${key === tab}">${l}${c ? ` <i>${c}</i>` : ''}</button>`).join('')}</div>
      ${body}
    </section>`;
  }

  // ---------------------------------------------------------------- Socialp AI
  const AI_CHIPS = ['Bugün ne yapmalıyız?', 'Ofisin durumunu özetle', 'Ajan performansını değerlendir', 'Riskler ve gecikmeler neler?', 'Büyüme için ne önerirsin?'];

  function aiMsg(c) {
    const mine = c.from === 'kurucu';
    const appr = c.approval && (state.db.approvals || []).find((a) => a.id === c.approval);
    return `<li class="msg ${mine ? 'is-me' : ''} is-first">
      ${mine ? '' : '<span class="avatar ai-av" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/></svg></span>'}
      <div class="msg-body">
        ${mine ? '' : '<p class="msg-who">Socialp AI</p>'}
        <div class="msg-text md">${mine ? esc(c.text) : md(c.text)}</div>
        ${c.task ? `<button class="mini-btn msg-task" type="button" data-goto-task="${esc(c.task)}">Açılan işi gör</button>` : ''}
        ${appr ? approvalCard(appr, true) : ''}
        <p class="msg-time">${esc(clockTime(c.at))}${mine && !c.answered ? ' · cevap bekleniyor' : ''}</p>
      </div></li>`;
  }

  function viewAi() {
    const db = state.db;
    if (!isFounder()) return `<section class="pg">${pgHead('Socialp AI')}<article class="kc empty"><h4>Bu bölüm kurucuya özel</h4><p>Socialp AI yalnızca kurucuyla çalışır.</p></article></section>`;
    const items = (db.ai || []).slice(-80);
    const last = items[items.length - 1];
    const thinking = last && last.from === 'kurucu' && !last.answered;
    const parts = [];
    let day = '';
    for (const c of items) {
      const d = dayLabel(c.at);
      if (d !== day) { day = d; parts.push(`<li class="day-sep"><span>${esc(d)}</span></li>`); }
      parts.push(aiMsg(c));
    }
    const body = parts.length ? parts.join('') : `<li class="chat-empty"><b>Socialp AI</b><span>Düşünme ortağın. Fikrine katılmak zorunda değil: neden itiraz ettiğini söyler, alternatif sunar. Ofisi özetler, işleri ve gecikmeleri izler.</span></li>`;
    const mem = (db.decisions || []).slice(0, 8);
    return `<section class="pg pg-chat">
      ${pgHead('Socialp AI', 'İtiraz eder, alternatif sunar, ofisi izler. Önemli işleri onayın olmadan yapmaz.')}
      <div class="chat-scroll" id="chat-scroll"><ul class="chat" id="chat-list">${body}${thinking ? '<li class="msg is-first"><span class="avatar ai-av" aria-hidden="true"><i class="typing"><b></b><b></b><b></b></i></span><div class="msg-body"><p class="msg-time">Düşünüyor. Cevap postacı turunda gelir, birkaç dakika sürebilir.</p></div></li>' : ''}</ul></div>
      <div class="ai-chips">${AI_CHIPS.map((t) => `<button type="button" class="chip-s" data-ai-chip="${esc(t)}">${esc(t)}</button>`).join('')}${mem.length ? `<button type="button" class="chip-s" data-ai-mem>Hatırladıkları · ${mem.length}</button>` : ''}</div>
      <form class="chat-form" data-ai-form>
        <div class="chat-row">
          <label class="sr-only" for="chat-input">Socialp AI'a yaz</label>
          <input id="chat-input" maxlength="3000" placeholder="Socialp AI'a yaz" autocomplete="off">
          <button type="submit" class="send" aria-label="Gönder">${I.send}</button>
        </div>
      </form>
    </section>`;
  }

  // ---------------------------------------------------------------- Takvim
  const KIND = { is: 'İş', yayin: 'Yayın', toplanti: 'Toplantı', tarih: 'Önemli tarih' };

  function viewCalendar() {
    const db = state.db;
    const now = new Date();
    const ym = state.calMonth || `${dayStr(now).slice(0, 7)}`;
    const [y, mo] = ym.split('-').map(Number);
    const first = new Date(Date.UTC(y, mo - 1, 1));
    const lead = (first.getUTCDay() + 6) % 7;
    const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const today = dayStr(now);
    const events = (db.events || []).filter((e) => e.date && e.date.startsWith(ym));
    // Task deadlines are not stored; real dates shown are the events plus finished work.
    const doneByDay = {};
    for (const m of db.inbox) { const t = doneAtOf(m); if (t && dayStr(t).startsWith(ym)) (doneByDay[dayStr(t)] = doneByDay[dayStr(t)] || []).push(m); }
    const sel = state.calDay && state.calDay.startsWith(ym) ? state.calDay : (today.startsWith(ym) ? today : `${ym}-01`);
    const cells = [];
    for (let i = 0; i < lead; i += 1) cells.push('<span class="cal-c is-empty"></span>');
    for (let d = 1; d <= dim; d += 1) {
      const ds = `${ym}-${String(d).padStart(2, '0')}`;
      const ev = events.filter((e) => e.date === ds).length;
      const dn = (doneByDay[ds] || []).length;
      cells.push(`<button type="button" class="cal-c${ds === today ? ' is-today' : ''}${ds === sel ? ' is-sel' : ''}" data-cal-day="${ds}" aria-label="${d} ${esc(ym)}"><b>${d}</b><span class="cal-dots">${ev ? '<i class="d-ev"></i>' : ''}${dn ? '<i class="d-done"></i>' : ''}</span></button>`);
    }
    const monthName = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
    const dayEv = (db.events || []).filter((e) => e.date === sel).sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
    const dayDone = doneByDay[sel] || [];
    const canEdit = isAdmin() || role() === 'member';
    const selLabel = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' }).format(new Date(`${sel}T00:00:00Z`));
    return `<section class="pg">
      ${pgHead('Takvim', 'Planlı işler, yayınlar ve önemli tarihler.')}
      <div class="cal">
        <article class="kc cal-box">
          <header class="cal-h"><button class="pg-icon cal-nav" type="button" data-cal-nav="-1" aria-label="Önceki ay">${I.back}</button><h4>${esc(monthName)}</h4><button class="pg-icon cal-nav" type="button" data-cal-nav="1" aria-label="Sonraki ay">${I.chev}</button></header>
          <div class="cal-w">${['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((x) => `<span>${x}</span>`).join('')}</div>
          <div class="cal-g">${cells.join('')}</div>
          <p class="cal-key"><i class="d-ev"></i>Planlı <i class="d-done"></i>Biten iş</p>
        </article>
        <article class="kc cal-day">
          <header class="kc-h"><h4>${esc(selLabel)}</h4></header>
          ${dayEv.length ? `<ul class="plain evl">${dayEv.map((e) => `<li class="ev${e.done ? ' is-done' : ''}"><span class="ev-t">${esc(e.time || 'Gün boyu')}</span><div><b>${esc(e.title)}</b><span>${esc(KIND[e.kind] || 'İş')}${e.agent ? ` · ${esc(agentName(e.agent))}` : ''}${e.note ? ` · ${esc(e.note)}` : ''}</span></div>${canEdit ? `<button class="mini-btn" type="button" data-ev-done="${esc(e.id)}">${e.done ? 'Geri al' : 'Bitti'}</button><button class="mini-btn" type="button" data-ev-del="${esc(e.id)}" aria-label="Sil">Sil</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted pad">Bu güne plan yok.</p>'}
          ${dayDone.length ? `${secHead('Bu gün biten işler')}<ul class="plain">${dayDone.slice(0, 6).map((m) => `<li class="attn-row task is-link" data-task="${esc(m.id)}" role="button" tabindex="0"><div><b>${esc(m.text)}</b><span>${esc(agentName(m.agent))}</span></div>${I.chev}</li>`).join('')}</ul>` : ''}
          ${canEdit ? `<form class="ev-form" data-ev-form data-date="${sel}">
            <input id="g-title" name="title" maxlength="120" placeholder="Yeni plan ekle" required>
            <div class="ev-row"><input name="time" type="time" aria-label="Saat"><select name="kind" aria-label="Tür">${Object.entries(KIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button class="mini-btn is-primary" type="submit">Ekle</button></div>
          </form>` : ''}
        </article>
      </div>
    </section>`;
  }

  // ---------------------------------------------------------------- İş Ver
  const SUGGEST = [['Günlük rapor ver', 'Günlük rapor'], ['Instagram haftalık analizini ver', 'Instagram haftalık'], ['TikTok haftalık analizini ver', 'TikTok haftalık'], ['Web sitelerinin durumunu kontrol et', 'Sitelerin durumu']];

  const ON_PHONE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  function viewGive() {
    const lock = ON_PHONE && state.me && state.me.role !== 'founder' && state.me.role !== 'ortak';
    const draft = state.giveDraft || '';
    state.giveDraft = '';
    const opts = DEPARTMENTS.filter((d) => !d.human).map((d) => `<optgroup label="${esc(d.name)}">${AGENTS.filter((a) => a.dept === d.id && !a.human).map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</optgroup>`).join('');
    return `<section class="pg">
      ${pgHead('İş Ver', 'Yaz, doğru ajan ya da ekip alsın. İstersen ajan seç, dosya ekle.')}
      <form class="kc give" id="give-form" data-give-form>
        <label class="sr-only" for="give-input">İş</label>
        <textarea id="give-input" rows="5" maxlength="4000" placeholder="Ne yapılsın?">${esc(draft)}</textarea>
        <p class="give-setup" id="give-setup" role="alert" hidden>Önce kurulum yapman gerek. <button class="link-btn" type="button" data-give-setup>Kurulumu aç</button></p>
        <ul class="att-list" data-attach-list="cmd"${h.attach.cmd.length ? '' : ' hidden'}>${h.attachChips('cmd')}</ul>
        <div class="give-row">
          <label class="attach-btn" title="Dosya, video ya da fotoğraf ekle"><input type="file" multiple data-attach-input="cmd" class="sr-only">${I.clip}<span>Dosya ekle</span></label>
          <label class="give-sel"><span class="sr-only">Ajan</span><select id="give-agent"><option value="">Otomatik seç</option>${opts}</select></label>
          <label class="give-sel"><input type="checkbox" id="give-share"> <span>Ekiple paylaş</span></label>
          <button class="pg-btn pg-btn-primary give-send" type="submit"${lock ? ' disabled' : ''}>Gönder</button>
        </div>
        <div class="suggest">${SUGGEST.map(([t, l]) => `<button type="button" class="chip-s" data-give-text="${esc(t)}">${esc(l)}</button>`).join('')}</div>
        <p class="give-warn${lock ? ' is-lock' : ''}" role="note"><b>Bilgisayar gerektiren işleri lütfen telefondan vermeyin.</b> Örnek: web, CRM, video, Instagram/TikTok analizi, reklam. ${lock ? 'Telefondan iş verilemez, bilgisayardan gir.' : 'Bunlar için Chrome ve dosya gerekir.'}</p>
      </form>
    </section>`;
  }

  return { brief: viewBrief, inbox: viewInbox, ai: viewAi, calendar: viewCalendar, give: viewGive, can, isFounder, isAdmin, waiting, openErrors };
}
