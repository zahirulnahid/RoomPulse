(() => {
  const { base, csrf } = window.RP || { base: '', csrf: '' };
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtT = (t, long) => new Date(t * 1000).toLocaleString([], long
    ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
  const fmtFull = t => new Date(t * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const ago = s => s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago';

  const I18N = {
    en: {
      loading: 'Loading…', refresh: 'Refresh', logout: 'Log out',
      'nav.overview': 'Overview', 'nav.insights': 'Insights', 'nav.signals': 'Signals & Logs',
      'nav.study': 'HCI Study', 'nav.data': 'Data & Devices',
      'tier.1': 'Status', 'tier.2': 'Summary', 'tier.3': 'Explain', 'tier.4': 'Full',
      'signals.title': 'Signals', 'chart.gas': 'Gas & air quality',
      'chart.gas.d': 'Average raw value per minute (0–1023), higher = more gas/pollution',
      'chart.sound': 'Sound level', 'chart.sound.d': 'Loudest moment in each minute',
      'chart.motion': 'Motion', 'chart.motion.d': 'Seconds of PIR motion per minute',
      'chart.wifi': 'WiFi devices', 'chart.wifi.d': 'Phones/laptops on the room\'s WiFi (occupancy proxy)',
      'chart.vib': 'Vibration', 'chart.vib.d': 'SW-420 events per minute',
      'logs.title': 'Live Logs', 'logs.ingest': 'Server Ingest & Config Logs', 'logs.readings': 'Readings Log',
      'study.new': 'New Participant', 'study.code': 'Code', 'study.group': 'Group', 'study.lang': 'Language',
      'study.consent': 'Participant gave informed consent', 'study.create': 'Start Session',
      'study.how': 'Participants evaluate the 4 interface tiers in counterbalanced order.',
      'study.results': 'Study Results', 'study.tier': 'Tier', 'study.trust': 'Trust', 'study.under': 'Clarity',
      'study.time': 'Time', 'study.fb': 'Feedback', 'study.why': 'Why?', 'study.participants': 'Participants',
      'study.order': 'Order', 'study.progress': 'Progress', 'study.exit': 'Exit Study Mode',
      'note.title': 'Ground-truth note', 'note.room': 'Room', 'note.people': 'People in room',
      'note.activity': 'Activity', 'note.note': 'Note', 'note.save': 'Save note',
      'note.help': 'Notes are timestamped now and appear as dashed markers on the charts.',
      'devices.title': 'Devices', 'devices.help': 'New boards appear automatically after their first push.',
      'export.title': 'Export & API',
    },
    bn: {
      loading: 'লোড হচ্ছে…', refresh: 'রিফ্রেশ', logout: 'লগ আউট',
      'nav.overview': 'সারসংক্ষেপ', 'nav.insights': 'ইনসাইটস', 'nav.signals': 'সিগন্যাল ও লগ',
      'nav.study': 'গবেষণা', 'nav.data': 'ডাটা ও ডিভাইস',
      'tier.1': 'স্ট্যাটাস', 'tier.2': 'সারাংশ', 'tier.3': 'ব্যাখ্যা', 'tier.4': 'সম্পূর্ণ',
      'signals.title': 'সিগন্যাল', 'chart.gas': 'গ্যাস ও বায়ুর মান',
      'chart.gas.d': 'প্রতি মিনিটের গড় মান (০–১০২৩)',
      'chart.sound': 'শব্দের মাত্রা', 'chart.sound.d': 'প্রতি মিনিটের সর্বোচ্চ শব্দ',
      'chart.motion': 'নড়াচড়া (Motion)', 'chart.motion.d': 'প্রতি মিনিটে PIR মোশন (সেকেন্ড)',
      'chart.wifi': 'ওয়াইফাই ডিভাইস', 'chart.wifi.d': 'রুমে সংযুক্ত ফোন/ল্যাপটপের সংখ্যা',
      'chart.vib': 'কম্পন (Vibration)', 'chart.vib.d': 'প্রতি মিনিটে SW-420 ইভেন্ট',
      'logs.title': 'লাইভ লগ', 'logs.ingest': 'সার্ভার ইনজেস্ট লগ', 'logs.readings': 'রিডিংস লগ',
      'study.new': 'নতুন অংশগ্রহণকারী', 'study.code': 'কোড', 'study.group': 'গ্রুপ', 'study.lang': 'ভাষা',
      'study.consent': 'অংশগ্রহণকারী সম্মতি দিয়েছেন', 'study.create': 'শুরু করুন',
      'study.how': '৪টি ইন্টারফেস স্তর ক্রমানুসারে মূল্যায়ন করা হবে।',
      'study.results': 'ফলাফল', 'study.tier': 'স্তর', 'study.trust': 'আস্থা', 'study.under': 'বোধ্যতা',
      'study.time': 'সময়', 'study.fb': 'মতামত', 'study.why': 'কেন?', 'study.participants': 'অংশগ্রহণকারী',
      'study.order': 'ক্রম', 'study.progress': 'অগ্রগতি', 'study.exit': 'স্টাডি মোড বন্ধ',
      'note.title': 'নোট যোগ করুন', 'note.room': 'রুম', 'note.people': 'মানুষের সংখ্যা',
      'note.activity': 'কার্যক্রম', 'note.note': 'নোট', 'note.save': 'সংরক্ষণ',
      'note.help': 'নোটগুলো চার্টে ড্যাশ চিহ্ন হিসেবে দেখা যাবে।',
      'devices.title': 'ডিভাইসসমূহ', 'devices.help': 'প্রথম পুশের পর নতুন বোর্ড স্বয়ংক্রিয়ভাবে এখানে যুক্ত হবে।',
      'export.title': 'এক্সপোর্ট ও এপিআই',
    }
  };

  let lang = 'en', minutes = 360, device = '', summary = null, lastReadings = [], ingestRows = [], logTab = 'ingest', tier = 4, chartSeq = 0;

  function applyI18n() {
    const dict = I18N[lang] || I18N.en;
    $$('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    $('#langBtn').textContent = lang === 'en' ? 'বাংলা' : 'English';
  }

  async function call(method, path, body) {
    const res = await fetch(base + '/' + path, {
      method,
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 || res.status === 419) { location.reload(); throw new Error('auth'); }
    return res.json();
  }
  const get = path => call('GET', 'data/' + path);

  function niceMax(v, min) {
    v = Math.max(v, min);
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    return Math.ceil(v / p) * p;
  }

  function drawChart(el, opt) {
    if (!el) return;
    const W = el.clientWidth || 340, H = 185, L = 38, R = 14, T = 12, B = 24, long = opt.t1 - opt.t0 > 86400;
    const x = t => L + (t - opt.t0) / (opt.t1 - opt.t0) * (W - L - R);
    const y = v => H - B - v / opt.yMax * (H - T - B);
    if (!opt.series.some(s => s.pts.length)) { el.innerHTML = '<div class="empty">No data in this time range</div>'; return; }

    const uid = ++chartSeq;
    let defs = '<defs>';
    opt.series.forEach((s, i) => {
      defs += `<linearGradient id="g${uid}_${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${s.color}" stop-opacity="0.24"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0.01"/></linearGradient>`;
    });
    defs += '</defs>';

    let g = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(opt.label)}">${defs}`;
    for (let i = 0; i <= 3; i++) {
      const v = opt.yMax * i / 3, yy = y(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${css('--grid')}" stroke-dasharray="${i ? '3 3' : ''}"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${opt.fmt(v)}</text>`;
    }
    for (let i = 0; i <= 3; i++) {
      const t = opt.t0 + (opt.t1 - opt.t0) * i / 3;
      g += `<text x="${x(t)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${fmtT(t, long)}</text>`;
    }
    (opt.annotations || []).forEach(a => {
      const xx = x(a.ts_unix);
      if (xx >= L && xx <= W - R) g += `<line x1="${xx}" x2="${xx}" y1="${T}" y2="${H - B}" stroke="${css('--annot')}" stroke-dasharray="3 3"/>`;
    });

    const slot = (W - L - R) / ((opt.t1 - opt.t0) / 60);
    opt.series.forEach((s, si) => {
      if (opt.kind === 'bar' && slot >= 2) {
        const bw = Math.max(2, slot - (slot > 4 ? 2 : 0));
        s.pts.forEach(([t, v]) => {
          if (v <= 0) {
            g += `<circle cx="${x(t)}" cy="${H - B}" r="1.8" fill="${css('--annot')}" opacity="0.55"/>`;
            return;
          }
          const x0 = x(t) - bw / 2, y0 = y(v), r = Math.min(4, bw / 2, H - B - y0);
          g += `<path d="M${x0},${H - B}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${H - B}Z" fill="${s.color}"/>`;
        });
      } else {
        const segs = [];
        let cur = [];
        s.pts.forEach(([t, v]) => {
          if (cur.length && t - cur[cur.length - 1][0] > opt.gap) { segs.push(cur); cur = []; }
          cur.push([t, v]);
        });
        if (cur.length) segs.push(cur);

        segs.forEach(seg => {
          if (seg.length >= 2) {
            let d = '', area = '';
            seg.forEach(([t, v], idx) => {
              const px = x(t), py = y(v);
              if (opt.kind === 'step' && idx > 0) { d += `H${px}`; area += `H${px}`; }
              d += `${idx === 0 ? 'M' : 'L'}${px},${py}`;
              area += `${idx === 0 ? `M${px},${H - B}L` : 'L'}${px},${py}`;
            });
            area += `L${x(seg[seg.length - 1][0])},${H - B}Z`;
            g += `<path d="${area}" fill="url(#g${uid}_${si})"/>`;
            g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
          }
          if (seg.length === 1 || s.pts.length <= 45) {
            seg.forEach(([t, v]) => {
              g += `<circle cx="${x(t)}" cy="${y(v)}" r="${seg.length === 1 ? 4.5 : 2.8}" fill="${s.color}" stroke="${css('--surface')}" stroke-width="1.5"/>`;
            });
          }
        });
      }
    });

    g += `<g class="hover" style="display:none"><line class="hx" y1="${T}" y2="${H - B}" stroke="${css('--ink2')}" stroke-dasharray="2 2"/>`;
    opt.series.forEach((s, i) => g += `<circle class="hd${i}" r="4.5" fill="${s.color}" stroke="${css('--surface')}" stroke-width="2"/>`);
    g += `</g><rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" class="hit"/></svg><div class="tip"></div>`;
    el.innerHTML = g;

    const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), hov = el.querySelector('.hover');
    const allT = [...new Set(opt.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
    const maps = opt.series.map(s => new Map(s.pts));
    el.querySelector('.hit').addEventListener('mousemove', e => {
      if (!allT.length) return;
      const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width;
      const tt = opt.t0 + (mx - L) / (W - L - R) * (opt.t1 - opt.t0);
      let lo = 0, hi = allT.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; allT[m] < tt ? lo = m : hi = m; }
      const best = Math.abs(allT[lo] - tt) < Math.abs(allT[hi] - tt) ? allT[lo] : allT[hi];
      hov.style.display = ''; hov.querySelector('.hx').setAttribute('x1', x(best)); hov.querySelector('.hx').setAttribute('x2', x(best));
      let html = `<div style="color:${css('--ink2')};margin-bottom:3px">${fmtT(best, true)}</div>`;
      opt.series.forEach((s, i) => {
        const v = maps[i].get(best), c = hov.querySelector('.hd' + i);
        if (v !== undefined) {
          c.style.display = ''; c.setAttribute('cx', x(best)); c.setAttribute('cy', y(v));
          html += `<div><span class="dot" style="background:${s.color}"></span> ${s.name} <b>${opt.fmt(v, true)}</b></div>`;
        } else c.style.display = 'none';
      });
      tip.innerHTML = html; tip.style.display = 'block';
      tip.style.left = Math.max(0, Math.min(x(best) * r.width / W + 12, r.width - tip.offsetWidth)) + 'px'; tip.style.top = '4px';
    });
    el.querySelector('.hit').addEventListener('mouseleave', () => { hov.style.display = 'none'; tip.style.display = 'none'; });
  }

  function renderKpis() {
    const cur = summary?.devices?.find(d => d.device_id === device);
    const l = cur?.latest, sc = cur?.scan;
    if (!cur || !l) { $('#kpis').innerHTML = ''; return; }
    $('#kpis').innerHTML = `
      <div class="card kpi"><div class="k">MQ-2 Gas</div><div class="v">${l.mq2_avg}</div><div class="m">Peak ${l.mq2_max ?? '—'} · Base ${cur.mq2_base ?? '—'}</div></div>
      <div class="card kpi"><div class="k">MQ-135 Air</div><div class="v">${l.mq135_avg}</div><div class="m">Peak ${l.mq135_max ?? '—'} · Base ${cur.mq135_base ?? '—'}</div></div>
      <div class="card kpi"><div class="k">Sound Peak</div><div class="v">${l.sound_max ?? '—'}</div><div class="m">Avg ${l.sound_avg ?? '—'}</div></div>
      <div class="card kpi"><div class="k">Motion / Vib</div><div class="v">${l.motion_s ?? 0}s</div><div class="m">${l.motion_events ?? 0} motion · ${l.vib_events ?? 0} vib</div></div>
      <div class="card kpi"><div class="k">WiFi Occupancy</div><div class="v">${sc ? sc.people_devices : (l.wifi_devices ?? '—')}</div><div class="m">RSSI ${cur.last_rssi ?? '—'} dBm</div></div>`;
  }

  function renderLogs() {
    const f = $('#logFilter')?.value || 'all';
    const filtered = ingestRows.filter(r => f === 'all' ? true : f === 'ok' ? r.status >= 200 && r.status < 300 : r.status >= 400);
    $('#ingestLogs tbody').innerHTML = filtered.map(r => {
      const cls = r.status >= 200 && r.status < 300 ? 'ok' : r.status >= 500 ? 'err' : 'warn';
      const ts = r.created_at ? new Date(r.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
      return `<tr><td>${esc(ts)}</td><td><code>${esc(r.device_id || '—')}</code></td><td>${esc(r.ip || '—')}</td><td><span class="pill ${cls}">${r.status}</span></td><td class="n">${r.records ?? 0}</td><td>${esc(r.message || 'OK')}</td></tr>`;
    }).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--ink2);padding:20px">No ingest logs yet</td></tr>';

    $('#readingsLogs tbody').innerHTML = [...lastReadings].reverse().slice(0, 100).map(r => `<tr>
      <td>${fmtFull(r.ts_unix)}</td><td>${esc(r.time_source || '—')}</td>
      <td class="n">${r.mq2_avg ?? '—'} / ${r.mq2_max ?? '—'}</td><td class="n">${r.mq135_avg ?? '—'} / ${r.mq135_max ?? '—'}</td>
      <td class="n">${r.sound_avg ?? '—'} / ${r.sound_max ?? '—'}</td><td class="n">${r.motion_events ?? 0} (${r.motion_s ?? 0}s)</td>
      <td class="n">${r.vib_events ?? 0}</td><td class="n">${r.wifi_devices ?? '—'}</td><td class="n">${r.rssi ?? '—'}</td>
    </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:var(--ink2);padding:20px">No readings in this time range</td></tr>';
  }

  async function loadLogs() {
    try { const res = await get('ingest-log?limit=150'); ingestRows = res.rows || []; renderLogs(); } catch (e) {}
  }

  async function loadInsights() {
    if (!device) return;
    try {
      const res = await get(`insights?device=${encodeURIComponent(device)}`);
      $('#insTitle').textContent = (res.room || res.device_id || device) + ` · Tier ${tier}`;
      const cards = (res.insights || []).map(it => {
        const badge = it.level ? `<span class="pill ${it.level === 'good' ? 'ok' : it.level === 'warn' ? 'warn' : 'err'}">${esc(it.level)}</span>` : '';
        const why = tier >= 3 && it.explanation ? `<p class="muted" style="margin:6px 0 0">${esc(it.explanation)}</p>` : '';
        const action = tier >= 4 && it.action ? `<p style="margin:6px 0 0;font-weight:600">${esc(it.action)}</p>` : '';
        return `<div class="card" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;align-items:center"><b>${esc(it.title || it.key || 'Insight')}</b>${badge}</div>${tier >= 2 && it.summary ? `<p style="margin:6px 0 0">${esc(it.summary)}</p>` : ''}${why}${action}</div>`;
      }).join('');
      $('#insBody').innerHTML = cards || `<div class="card muted">${esc(res.message || 'Insights will appear once readings arrive.')}</div>`;
    } catch (e) { $('#insBody').innerHTML = '<div class="card muted">Insights unavailable</div>'; }
  }

  async function loadStudy() {
    try {
      const s = await get('study');
      $('#participants tbody').innerHTML = (s.participants || []).map(p => `<tr>
        <td><b>${esc(p.code)}</b></td><td>${esc(p.group || '—')}</td><td>${esc((p.tier_order || []).join(' → '))}</td>
        <td>${p.step ?? 0}/4</td><td>${esc(p.language)}</td><td></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No participants yet</td></tr>';
      $('#resultsTable tbody').innerHTML = (s.summary || []).map(r => `<tr>
        <td>Tier ${r.tier}</td><td>${r.n}</td><td>${r.sus ?? '—'}</td><td>${r.trust ?? '—'}</td><td>${r.understand ?? '—'}</td><td>${r.time_s ?? '—'}s</td><td>${r.helpful ?? '—'}</td><td></td></tr>`).join('') || '<tr><td colspan="8" class="muted">No responses yet</td></tr>';
    } catch (e) {}
  }

  async function loadSeries() {
    if (!device) return;
    const t1 = Math.floor(Date.now() / 1000), t0 = t1 - minutes * 60;
    const q = `device=${encodeURIComponent(device)}&from=${t0}&to=${t1}`;
    const [d, a] = await Promise.all([get(`readings?${q}&limit=100000`), get(`annotations?from=${t0}&to=${t1}`)]);
    const rows = d.rows || [], an = a.rows || [], gap = 900, n = v => Math.round(v);
    lastReadings = rows;
    const pts = (k, min = -Infinity) => rows.filter(r => r[k] !== null && Number(r[k]) >= min).map(r => [Number(r.ts_unix), Number(r[k])]);
    drawChart($('#c-gas'), { label: 'Gas', t0, t1, kind: 'line', gap, annotations: an, yMax: 1023, fmt: n, series: [
      { name: 'MQ-2', color: css('--s1'), pts: pts('mq2_avg') }, { name: 'MQ-135', color: css('--s2'), pts: pts('mq135_avg') }] });
    const snd = pts('sound_max', 0);
    drawChart($('#c-sound'), { label: 'Sound', t0, t1, kind: 'line', gap, annotations: an, fmt: n,
      yMax: niceMax(Math.max(0, ...snd.map(p => p[1])), 50), series: [{ name: 'Peak', color: css('--s1'), pts: snd }] });
    drawChart($('#c-motion'), { label: 'Motion', t0, t1, kind: 'bar', gap, annotations: an, yMax: 60,
      fmt: (v, tip) => tip ? n(v) + ' s' : n(v), series: [{ name: 'Motion', color: css('--s1'), pts: pts('motion_s', 0) }] });
    const wifi = pts('wifi_devices', 0);
    drawChart($('#c-wifi'), { label: 'WiFi devices', t0, t1, kind: 'step', gap: 900, annotations: an, fmt: n,
      yMax: niceMax(Math.max(0, ...wifi.map(p => p[1])) + 1, 3), series: [{ name: 'Devices', color: css('--s3'), pts: wifi }] });
    const vib = pts('vib_events', 0);
    drawChart($('#c-vib'), { label: 'Vibration', t0, t1, kind: 'bar', gap, annotations: an, fmt: n,
      yMax: niceMax(Math.max(0, ...vib.map(p => p[1])), 3), series: [{ name: 'Events', color: css('--s2'), pts: vib }] });
    $('#exReadings').href = `${base}/data/readings?format=csv&${q}`;
    $('#exScans').href = `${base}/data/wifi-scans?format=csv&${q}`;
    renderLogs();
  }

  function renderSummary() {
    const s = summary, now = s.server_time, sel = $('#device');
    if (!device && s.devices.length) device = s.devices[0].device_id;
    sel.innerHTML = s.devices.map(d => `<option value="${esc(d.device_id)}" ${d.device_id === device ? 'selected' : ''}>${esc(d.name || d.device_id)}${d.room ? ' · ' + esc(d.room) : ''}</option>`).join('');
    const cur = s.devices.find(d => d.device_id === device);
    $('#devname').textContent = cur ? '— ' + (cur.name || cur.device_id) + (cur.room ? ', ' + cur.room : '') : '';
    if (cur && !$('#noteRoom').value) $('#noteRoom').value = cur.room || '';

    $('#rooms').innerHTML = s.devices.map(d => {
      const l = d.latest, sc = d.scan;
      const status = !d.enabled ? ['var(--annot)', 'Disabled'] : d.online ? ['var(--good)', 'Online'] : ['var(--crit)', 'Offline'];
      return `<div class="card tile" data-id="${esc(d.device_id)}" aria-current="${d.device_id === device}" tabindex="0">
        <div class="k">${esc(d.room || 'No room set')} · ${esc(d.name || d.device_id)}</div>
        <div class="badge" style="margin-top:6px"><span class="dot" style="background:${status[0]}"></span>${status[1]}</div>
        ${l ? `<div class="v">${l.motion_s > 0 ? 'Motion' : 'Still'} · ${sc ? sc.people_devices + ' WiFi device' + (sc.people_devices === 1 ? '' : 's') : 'no WiFi scan'}</div>
               <div class="m">MQ-2 ${l.mq2_avg} · MQ-135 ${l.mq135_avg} · sound ${l.sound_max}</div>
               <div class="m">Latest data ${ago(now - l.ts_unix)} · pushed ${d.last_seen_unix ? ago(now - d.last_seen_unix) : '—'}</div>`
            : '<div class="m">No readings yet</div>'}</div>`;
    }).join('') || '<div class="card">No devices yet. Boards register themselves on their first push.</div>';
    $$('#rooms .tile').forEach(t => t.onclick = () => { device = t.dataset.id; renderSummary(); loadSeries(); loadInsights(); });

    renderKpis();

    $('#devices tbody').innerHTML = s.devices.map(d => `<tr data-id="${esc(d.device_id)}">
      <td><code>${esc(d.device_id)}</code></td><td><input class="f-name" value="${esc(d.name)}" aria-label="Name"></td>
      <td><input class="f-room" value="${esc(d.room)}" placeholder="e.g. Lab 304" aria-label="Room"></td>
      <td><span class="badge"><span class="dot" style="background:${d.online ? 'var(--good)' : 'var(--crit)'}"></span>${d.online ? 'Online' : 'Offline'}</span></td>
      <td>${d.last_seen_unix ? ago(now - d.last_seen_unix) : '—'}</td><td class="n">${d.last_rssi ?? '–'}</td><td>${esc(d.fw)}</td>
      <td><label><input type="checkbox" class="f-en" ${d.enabled ? 'checked' : ''}> on</label></td>
      <td><button class="btn ghost f-save">Save</button><span class="ok"></span></td></tr>`).join('');
    $$('.f-save').forEach(b => b.onclick = async () => {
      const tr = b.closest('tr');
      await call('PATCH', 'devices/' + encodeURIComponent(tr.dataset.id), {
        name: tr.querySelector('.f-name').value, room: tr.querySelector('.f-room').value, enabled: tr.querySelector('.f-en').checked,
      });
      tr.querySelector('.ok').textContent = 'Saved'; loadSummary();
    });

    const on = s.devices.filter(d => d.online).length;
    $('#sub').textContent = `${s.devices.length} device(s), ${on} online · auto-refresh every 60s`;
    $('#counts').textContent = `${s.counts.readings.toLocaleString()} readings · ${s.counts.wifi_scans.toLocaleString()} WiFi scans · ${s.counts.annotations} notes`;
  }

  async function loadSummary() {
    const editing = document.activeElement && document.activeElement.closest('#devices');
    summary = await get('summary');
    if (!editing) renderSummary();
  }

  async function refreshAll() {
    await Promise.all([loadSummary(), loadLogs()]);
    await Promise.all([loadSeries(), loadInsights()]);
  }

  $$('.app-nav button').forEach(b => b.onclick = () => {
    $$('.app-nav button').forEach(x => x.setAttribute('aria-selected', x === b));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + b.dataset.view));
    if (b.dataset.view === 'signals') loadSeries();
    if (b.dataset.view === 'insights') loadInsights();
    if (b.dataset.view === 'study') loadStudy();
  });
  $$('#tierSeg button').forEach(b => b.onclick = () => {
    $$('#tierSeg button').forEach(x => x.setAttribute('aria-pressed', x === b));
    tier = +b.dataset.tier; loadInsights();
  });
  $$('#range button').forEach(b => b.onclick = () => {
    $$('#range button').forEach(x => x.setAttribute('aria-pressed', x === b));
    minutes = +b.dataset.m; loadSeries();
  });
  $$('#logTabs button').forEach(b => b.onclick = () => {
    $$('#logTabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
    logTab = b.dataset.tab;
    $('#panel-ingest').style.display = logTab === 'ingest' ? '' : 'none';
    $('#panel-readings').style.display = logTab === 'readings' ? '' : 'none';
    $('#logFilter').style.display = logTab === 'ingest' ? '' : 'none';
  });

  $('#langBtn').onclick = () => { lang = lang === 'en' ? 'bn' : 'en'; applyI18n(); };
  $('#logFilter').onchange = renderLogs;
  $('#refreshBtn').onclick = refreshAll;
  $('#device').onchange = e => { device = e.target.value; renderSummary(); loadSeries(); loadInsights(); };
  $('#note').onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    if (body.people === '') delete body.people;
    await call('POST', 'annotations', body);
    e.target.note.value = ''; $('#saved').textContent = 'Saved ' + new Date().toLocaleTimeString();
    loadSeries(); loadSummary();
  };
  $('#newParticipant').onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    body.consent = true;
    await call('POST', 'study/participants', body);
    e.target.reset(); loadStudy();
  };
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(loadSeries, 200); });

  applyI18n();
  refreshAll();
  setInterval(refreshAll, 60000);
})();
