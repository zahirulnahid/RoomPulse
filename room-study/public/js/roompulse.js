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

  const VIEWS = ['overview', 'insights', 'signals', 'study', 'data'];
  const HIDDEN_KEY = 'rp_hidden_devices';
  const loadHidden = () => { try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]')); } catch { return new Set(); } };
  const saveHidden = set => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...set])); } catch {} };

  const I18N = {
    en: {
      loading: 'Loading…', refresh: 'Refresh', logout: 'Log out',
      'nav.overview': 'Overview', 'nav.insights': 'Insights', 'nav.signals': 'Signals & Logs',
      'nav.study': 'HCI Study', 'nav.data': 'Data & Devices',
      'tier.1': 'Raw Data', 'tier.2': 'Summary', 'tier.3': 'Advice', 'tier.4': 'Explainable',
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
      'devices.title': 'Devices', 'devices.help': 'New boards appear automatically after their first push. You can hide test/unused boards from Overview.',
      'export.title': 'Export & API',
    },
    bn: {
      loading: 'লোড হচ্ছে…', refresh: 'রিফ্রেশ', logout: 'লগ আউট',
      'nav.overview': 'সারসংক্ষেপ', 'nav.insights': 'ইনসাইটস', 'nav.signals': 'সিগন্যাল ও লগ',
      'nav.study': 'গবেষণা', 'nav.data': 'ডাটা ও ডিভাইস',
      'tier.1': 'র ডাটা', 'tier.2': 'সারাংশ', 'tier.3': 'পরামর্শ', 'tier.4': 'ব্যাখ্যাসহ',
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

  const REC_COPY = {
    en: {
      check_sensor: ['Check sensor connection', 'Data quality is reduced or the node is offline.'],
      gas_check: ['High gas/smoke spike detected', 'Inspect the room immediately and open windows/doors.'],
      ventilate: ['Ventilate the room', 'Air quality (MQ-135) is elevated compared to this room\'s clean-air baseline.'],
      reduce_noise: ['Elevated noise level', 'Sound peaks are noticeably above the room\'s quiet baseline.'],
      lights_off: ['Room appears empty', 'No recent motion or Wi-Fi activity detected; lights/AC can be turned off.'],
      all_clear: ['Conditions look comfortable', 'Air quality, noise, and activity are within normal range.'],
    },
    bn: {
      check_sensor: ['সেন্সর সংযোগ পরীক্ষা করুন', 'ডাটা কম আসছে অথবা ডিভাইস অফলাইন।'],
      gas_check: ['গ্যাস/ধোঁয়ার মাত্রা বেশি', 'দ্রুত রুম পরীক্ষা করুন এবং জানালা-দরজা খুলুন।'],
      ventilate: ['রুমে বায়ু চলাচল বাড়ান', 'রুমের স্বাভাবিক বেসলাইনের তুলনায় বায়ুর মান কমেছে।'],
      reduce_noise: ['শব্দের মাত্রা বেশি', 'স্বাভাবিক শান্ত অবস্থার তুলনায় শব্দ বেশি।'],
      lights_off: ['রুম খালি মনে হচ্ছে', 'সাম্প্রতিক নড়াচড়া নেই; অপ্রয়োজনীয় লাইট/এসি বন্ধ করা যেতে পারে।'],
      all_clear: ['রুমের পরিবেশ স্বাভাবিক', 'বায়ু, শব্দ ও পরিবেশ আরামদায়ক আছে।'],
    }
  };

  const ISSUE_COPY = {
    en: {
      offline: p => `Device offline (${p.minutes ?? '?'} min since last push)`,
      no_recent_data: () => 'No readings in the last 15 minutes',
      gaps: p => `${p.percent}% missing minutes in the last 15m window`,
      clock_estimated: () => 'Timestamps estimated from uptime (NTP not synced)',
      sensor_fault: p => `${p.sensor} reading pinned at extreme value — check wiring`,
      no_wifi_scan: () => 'No Wi-Fi occupancy scan available yet',
    },
    bn: {
      offline: p => `ডিভাইস অফলাইন (${p.minutes ?? '?'} মিনিট আগে শেষ ডাটা)`,
      no_recent_data: () => 'গত ১৫ মিনিটে কোনো ডাটা নেই',
      gaps: p => `গত ১৫ মিনিটে ${p.percent}% ডাটা অনুপস্থিত`,
      clock_estimated: () => 'সময় আপটাইম থেকে অনুমান করা হয়েছে',
      sensor_fault: p => `${p.sensor} সেন্সরের সংযোগ পরীক্ষা করুন`,
      no_wifi_scan: () => 'ওয়াইফাই স্ক্যান ডাটা এখনো আসেনি',
    }
  };

  let lang = 'en', minutes = 360, device = '', summary = null, lastReadings = [], ingestRows = [],
    logTab = 'ingest', tier = 4, chartSeq = 0, hidden = loadHidden(), showHidden = false,
    activeView = 'overview', studySession = null, tierOpenedAt = Date.now();

  function applyI18n() {
    const dict = I18N[lang] || I18N.en;
    document.body.classList.toggle('bn', lang === 'bn');
    $$('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    $('#langBtn').textContent = lang === 'en' ? 'বাংলা' : 'English';
  }

  async function call(method, path, body) {
    const res = await fetch(base + '/' + path, {
      method, credentials: 'same-origin',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 || res.status === 419) { location.reload(); throw new Error('auth'); }
    return res.json();
  }
  const get = path => call('GET', 'data/' + path);
  const logEvent = (event, extra = {}) => {
    if (!studySession) return;
    call('POST', 'study/events', {
      events: [{ participant_id: studySession.id, tier, device_id: device || null, event, ...extra }],
    }).catch(() => {});
  };

  // ---------- Hash-linked tabs ----------
  function viewFromHash() {
    const h = location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
    return VIEWS.includes(h) ? h : 'overview';
  }

  function setView(v, updateHash = true) {
    if (!VIEWS.includes(v)) v = 'overview';
    activeView = v;
    $$('.app-nav [role=tab]').forEach(x => x.setAttribute('aria-selected', x.dataset.view === v));
    $$('.view').forEach(sec => sec.classList.toggle('active', sec.id === 'view-' + v));
    if (updateHash && location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    if (v === 'signals') loadSeries();
    if (v === 'insights') loadInsights();
    if (v === 'study') loadStudy();
  }

  // ---------- Charts ----------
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
    try { const res = await get('ingest-log?limit=150'); ingestRows = res.rows || []; renderLogs(); } catch {}
  }

  // ---------- Insights (4 HCI Tiers) ----------
  function renderEvidence(ev, base) {
    if (!ev || !ev.length) return '';
    return '<ul>' + ev.map(e => {
      if (e.signal === 'motion') return `<li><b>Motion:</b> ${e.value}/${e.of} min active (${e.votes ? 'occupied' : 'still'})</li>`;
      if (e.signal === 'sound') return `<li><b>Sound:</b> ${e.value} ${e.unit ? e.unit + '/' + e.of : ''}${e.baseline ? ` vs quiet baseline ${e.baseline}` : ''}${e.ratio ? ` (${e.ratio}×)` : ''}</li>`;
      if (e.signal === 'wifi') return `<li><b>Wi-Fi:</b> ${e.value} device(s) (floor ${e.baseline ?? 0})</li>`;
      if (e.signal === 'mq135' || e.signal === 'mq2') {
        const pct = e.baseline ? Math.min(100, Math.round(e.value / Math.max(1, e.baseline * 2) * 100)) : 0;
        const bPct = e.baseline ? 50 : 0;
        return `<li><b>${e.signal.toUpperCase()}:</b> ${e.value}${e.baseline ? ` vs baseline ${e.baseline} (${e.ratio}×)` : ''}${e.trend_per_10min ? `, trend ${e.trend_per_10min > 0 ? '+' : ''}${e.trend_per_10min}/10m` : ''}
          ${e.baseline ? `<div class="cmp"><span class="bar"><i style="width:${pct}%"></i><b style="left:${bPct}%"></b></span><span>baseline</span></div>` : ''}</li>`;
      }
      if (e.signal === 'air' || e.signal === 'noise') return `<li><b>${e.signal}:</b> ${e.level} (penalty −${e.penalty})</li>`;
      if (e.code) return `<li>${esc((ISSUE_COPY[lang]?.[e.code] || ISSUE_COPY.en[e.code] || (() => e.code))(e.params || {}))}</li>`;
      return `<li>${esc(JSON.stringify(e))}</li>`;
    }).join('') + '</ul>';
  }

  async function loadInsights() {
    if (!device) { $('#insBody').innerHTML = '<div class="card muted">Select a device first.</div>'; return; }
    try {
      const res = await get(`insights?device=${encodeURIComponent(device)}`);
      const title = res.room || res.device_id || device;
      $('#insTitle').textContent = `${title} · Tier ${tier} (${I18N[lang]['tier.' + tier] || ''})`;
      const q = res.quality || { score: 0, coverage: 0, issues: [] };
      const issuesHtml = (q.issues || []).map(i => (ISSUE_COPY[lang]?.[i.code] || ISSUE_COPY.en[i.code] || (() => i.code))(i.params || {})).join(' · ');
      let html = `<div class="quality ${q.issues?.length ? '' : 'ok'}">
        <div><b>Data quality: ${Math.round((q.score || 0) * 100)}%</b> (${Math.round((q.coverage || 0) * 100)}% of last ${res.window_min || 15}m)
        ${issuesHtml ? `<div style="margin-top:2px">${esc(issuesHtml)}</div>` : ''}</div></div>`;

      const st = res.states || {}, l = res.latest;
      if (tier === 1) {
        html += l ? `<div class="states">
          <div class="card state"><div class="k">MQ-2 Gas</div><div class="v">${l.mq2_avg}</div><div class="m">max ${l.mq2_max}</div></div>
          <div class="card state"><div class="k">MQ-135 Air</div><div class="v">${l.mq135_avg}</div><div class="m">max ${l.mq135_max}</div></div>
          <div class="card state"><div class="k">Sound Peak</div><div class="v">${l.sound_max}</div><div class="m">avg ${l.sound_avg}</div></div>
          <div class="card state"><div class="k">Motion / Vib</div><div class="v">${l.motion_s}s</div><div class="m">${l.vib_events} vib</div></div>
          <div class="card state"><div class="k">Wi-Fi Devices</div><div class="v">${l.wifi_devices ?? '—'}</div><div class="m">RSSI ${l.rssi ?? '—'} dBm</div></div>
        </div>` : '<div class="card muted">No recent readings in the last 15 minutes.</div>';
      } else {
        if (st.occupancy) {
          html += `<div class="states">
            <div class="card state"><div class="k">Occupancy</div><div class="v lv-${st.occupancy.state}">${esc(st.occupancy.state)}</div><div class="m">~${st.occupancy.people_estimate} people · ${Math.round(st.occupancy.confidence * 100)}% conf</div></div>
            <div class="card state"><div class="k">Air Quality</div><div class="v lv-${st.air.level}">${esc(st.air.level)}</div><div class="m">${st.air.gas_alert ? 'GAS SPIKE!' : Math.round(st.air.confidence * 100) + '% conf'}</div></div>
            <div class="card state"><div class="k">Noise</div><div class="v lv-${st.noise.level}">${esc(st.noise.level)}</div><div class="m">${st.noise.loud_minutes} loud min · ${Math.round(st.noise.confidence * 100)}% conf</div></div>
            <div class="card state"><div class="k">Comfort Index</div><div class="v lv-${st.comfort.level}">${st.comfort.score}/100</div><div class="m">${esc(st.comfort.level)}</div></div>
          </div>`;
        } else {
          html += '<div class="card muted">No recent readings in the last 15 minutes to infer room states.</div>';
        }
      }

      if (tier >= 3) {
        const recs = res.recommendations || [];
        html += '<div class="recs">' + recs.map(r => {
          const [t, b] = (REC_COPY[lang]?.[r.code] || REC_COPY.en[r.code] || [r.code, '']);
          const conf = tier >= 4 && r.confidence != null ? `<span class="conf"><span class="meter"><i style="width:${Math.round(r.confidence * 100)}%"></i></span>${Math.round(r.confidence * 100)}%</span>` : '';
          const why = tier >= 4 && r.evidence?.length ? `<details class="why"><summary>Why?</summary>${renderEvidence(r.evidence, res.baseline)}</details>` : '';
          return `<div class="card rec ${esc(r.severity || 'info')}">
            <div class="rec-title">${esc(t)} ${conf}</div>
            <div class="rec-body">${esc(b)}</div>
            ${why}
            <div class="fb"><span>Was this helpful?</span>
              <button data-v="correct" data-c="${esc(r.code)}">Accurate</button>
              <button data-v="wrong" data-c="${esc(r.code)}">Wrong</button>
              <button data-v="normal" data-c="${esc(r.code)}">Normal here</button>
            </div>
          </div>`;
        }).join('') + '</div>';
      }

      $('#insBody').innerHTML = html;
      $$('#insBody details.why').forEach(d => d.addEventListener('toggle', () => {
        if (d.open) logEvent('explain_open');
      }));
      $$('#insBody .fb button').forEach(btn => btn.onclick = async () => {
        btn.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === btn));
        await call('POST', 'study/feedback', {
          participant_id: studySession?.id || null,
          device_id: device, tier, insight_code: btn.dataset.c, verdict: btn.dataset.v,
        }).catch(() => {});
      });
    } catch {
      $('#insBody').innerHTML = '<div class="card muted">Insights unavailable for this device.</div>';
    }
  }

  // ---------- Overview Room Cards (with Comfort Ring & Hide Support) ----------
  function renderOverview() {
    const s = summary, now = s.server_time;
    const allDevs = s.devices || [];
    const hiddenCount = allDevs.filter(d => hidden.has(d.device_id)).length;
    $('#hiddenBar').style.display = hiddenCount ? 'flex' : 'none';
    $('#hiddenCount').textContent = `${hiddenCount} device(s) hidden`;
    $('#toggleHiddenBtn').textContent = showHidden ? 'Hide hidden devices' : `Show hidden (${hiddenCount})`;

    const visible = allDevs.filter(d => showHidden || !hidden.has(d.device_id));
    $('#rooms').innerHTML = visible.map(d => {
      const l = d.latest, sc = d.scan, isHid = hidden.has(d.device_id);
      const stColor = !d.enabled ? 'var(--annot)' : d.online ? 'var(--good)' : 'var(--crit)';
      const stLabel = !d.enabled ? 'Disabled' : d.online ? 'Online' : 'Offline';
      const airOk = l && d.mq135_base ? Math.max(0, 100 - Math.max(0, Math.round((l.mq135_avg / Math.max(1, d.mq135_base) - 1) * 100))) : (l ? 85 : 0);
      const ringCol = airOk >= 80 ? 'var(--good)' : airOk >= 55 ? 'var(--warn)' : 'var(--crit)';
      return `<div class="card room" data-id="${esc(d.device_id)}" tabindex="0" style="${isHid ? 'opacity:.6' : ''}">
        <div class="room-head">
          <div>
            <div class="room-title">${esc(d.room || d.name || d.device_id)}${isHid ? ' <span class="pill warn">Hidden</span>' : ''}</div>
            <div class="room-sub"><code>${esc(d.device_id)}</code> · <span style="color:${stColor};font-weight:600">${stLabel}</span> · ${d.last_seen_unix ? ago(now - d.last_seen_unix) : 'never'}</div>
          </div>
          <div class="ring" style="--p:${airOk};--ring:${ringCol}"><span>${l ? airOk : '—'}</span></div>
        </div>
        ${l ? `<div class="chips">
          <span class="chip">MQ-2: ${l.mq2_avg}</span>
          <span class="chip">MQ-135: ${l.mq135_avg}</span>
          <span class="chip">Sound: ${l.sound_max}</span>
          <span class="chip">${l.motion_s > 0 ? 'Motion ' + l.motion_s + 's' : 'Still'}</span>
          <span class="chip">Wi-Fi: ${sc ? sc.people_devices : (l.wifi_devices ?? '—')}</span>
        </div>` : '<div class="muted" style="font-size:13px">Waiting for first sensor push…</div>'}
        <div class="room-rec" style="justify-content:space-between;align-items:center">
          <span class="sub">${l ? 'Latest ' + ago(now - l.ts_unix) : 'No data yet'}</span>
          <span class="controls">
            <button class="btn ghost r-sig" type="button" style="padding:4px 9px;font-size:12px">Signals</button>
            <button class="btn ghost r-hide" type="button" style="padding:4px 9px;font-size:12px">${isHid ? 'Unhide' : 'Hide'}</button>
          </span>
        </div>
      </div>`;
    }).join('') || '<div class="card">No visible devices. Click "Show hidden" above or wait for a board to push.</div>';

    $$('#rooms .room').forEach(card => {
      const id = card.dataset.id;
      card.onclick = e => {
        if (e.target.closest('button')) return;
        device = id; renderSummary(); setView('insights');
      };
      card.querySelector('.r-sig').onclick = () => { device = id; renderSummary(); setView('signals'); };
      card.querySelector('.r-hide').onclick = () => {
        hidden.has(id) ? hidden.delete(id) : hidden.add(id);
        saveHidden(hidden);
        if (device === id && hidden.has(id)) device = '';
        renderSummary();
      };
    });
  }

  // ---------- Study ----------
  async function loadStudy() {
    try {
      const s = await get('study');
      $('#participants tbody').innerHTML = (s.participants || []).map(p => `<tr>
        <td><b>${esc(p.code)}</b></td><td>${esc(p.group || '—')}</td><td>${esc((p.tier_order || []).join(' → '))}</td>
        <td>${p.completed_at ? 'Done (4/4)' : (p.current_step ?? 0) + '/4'}</td><td>${esc(p.language)}</td>
        <td>${p.completed_at ? '' : `<button class="btn ghost p-go" data-id="${p.id}" style="padding:4px 10px;font-size:12px">Launch</button>`}</td>
      </tr>`).join('') || '<tr><td colspan="6" class="muted">No participants yet</td></tr>';

      $('#resultsTable tbody').innerHTML = (s.by_tier || []).map(r => `<tr>
        <td>Tier ${r.tier}</td><td>${r.n}</td>
        <td>${r.sus ? r.sus.mean : '—'}</td><td>${r.trust ? r.trust.mean : '—'}</td>
        <td>${r.understanding ? r.understanding.mean : '—'}</td><td>${r.seconds ? r.seconds.mean + 's' : '—'}</td>
        <td>${r.feedback ? r.feedback.correct + '/' + r.feedback.total : '0/0'}</td><td>${r.explain_opens ?? 0}</td>
      </tr>`).join('') || '<tr><td colspan="8" class="muted">No responses yet</td></tr>';

      $$('.p-go').forEach(b => b.onclick = () => {
        const p = s.participants.find(x => String(x.id) === b.dataset.id);
        if (p) startParticipantSession(p);
      });
    } catch {}
  }

  function startParticipantSession(p) {
    studySession = p;
    lang = p.language || 'en';
    applyI18n();
    document.body.classList.add('participant');
    const step = p.current_step || 0;
    tier = (p.tier_order || [1, 2, 3, 4])[step] || 4;
    tierOpenedAt = Date.now();
    $('#studyBanner').hidden = false;
    $('#sbTitle').textContent = `Participant ${p.code} · Step ${step + 1} of 4 (Tier ${tier})`;
    $('#sbSub').textContent = 'Review the room state, then click Complete Step to answer the short questionnaire.';
    $('#sbDone').textContent = 'Complete Step';
    setView('insights', false);
  }

  // ---------- Series & Summary ----------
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
    const visible = s.devices.filter(d => showHidden || !hidden.has(d.device_id));
    if ((!device || (!showHidden && hidden.has(device))) && visible.length) device = visible[0].device_id;
    else if (!device && s.devices.length) device = s.devices[0].device_id;

    sel.innerHTML = visible.map(d => `<option value="${esc(d.device_id)}" ${d.device_id === device ? 'selected' : ''}>${esc(d.name || d.device_id)}${d.room ? ' · ' + esc(d.room) : ''}</option>`).join('');
    const cur = s.devices.find(d => d.device_id === device);
    $('#devname').textContent = cur ? '— ' + (cur.name || cur.device_id) + (cur.room ? ', ' + cur.room : '') : '';
    if (cur && !$('#noteRoom').value) $('#noteRoom').value = cur.room || '';

    renderOverview();
    renderKpis();

    $('#devices tbody').innerHTML = s.devices.map(d => {
      const isHid = hidden.has(d.device_id);
      return `<tr data-id="${esc(d.device_id)}" style="${isHid ? 'opacity:.6' : ''}">
        <td><code>${esc(d.device_id)}</code></td><td><input class="f-name" value="${esc(d.name)}" aria-label="Name"></td>
        <td><input class="f-room" value="${esc(d.room)}" placeholder="e.g. Lab 304" aria-label="Room"></td>
        <td><span class="badge"><span class="dot" style="background:${d.online ? 'var(--good)' : 'var(--crit)'}"></span>${d.online ? 'Online' : 'Offline'}</span></td>
        <td>${d.last_seen_unix ? ago(now - d.last_seen_unix) : '—'}</td><td class="n">${d.last_rssi ?? '–'}</td><td>${esc(d.fw)}</td>
        <td><label><input type="checkbox" class="f-en" ${d.enabled ? 'checked' : ''}> on</label></td>
        <td class="controls"><button class="btn ghost f-save">Save</button><button class="btn ghost f-hide" type="button">${isHid ? 'Unhide' : 'Hide'}</button><span class="ok"></span></td></tr>`;
    }).join('');
    $$('.f-save').forEach(b => b.onclick = async () => {
      const tr = b.closest('tr');
      await call('PATCH', 'devices/' + encodeURIComponent(tr.dataset.id), {
        name: tr.querySelector('.f-name').value, room: tr.querySelector('.f-room').value, enabled: tr.querySelector('.f-en').checked,
      });
      tr.querySelector('.ok').textContent = 'Saved'; loadSummary();
    });
    $$('.f-hide').forEach(b => b.onclick = () => {
      const id = b.closest('tr').dataset.id;
      hidden.has(id) ? hidden.delete(id) : hidden.add(id);
      saveHidden(hidden);
      if (device === id && hidden.has(id)) device = '';
      renderSummary();
    });

    const on = visible.filter(d => d.online).length;
    $('#sub').textContent = `${visible.length} active device(s), ${on} online · auto-refresh every 60s`;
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

  // ---------- Events ----------
  $$('.app-nav [role=tab]').forEach(el => el.onclick = e => {
    e.preventDefault();
    setView(el.dataset.view, true);
  });
  window.addEventListener('hashchange', () => setView(viewFromHash(), false));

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

  $('#toggleHiddenBtn').onclick = () => { showHidden = !showHidden; renderSummary(); };
  $('#langBtn').onclick = () => { lang = lang === 'en' ? 'bn' : 'en'; applyI18n(); loadInsights(); };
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
    const p = await call('POST', 'study/participants', body);
    e.target.reset(); loadStudy();
    if (p && p.id) startParticipantSession(p);
  };
  $('#sbExit').onclick = () => {
    studySession = null;
    document.body.classList.remove('participant');
    $('#studyBanner').hidden = true;
    setView('study');
  };
  $('#sbDone').onclick = async () => {
    if (!studySession) return;
    const secs = Math.round((Date.now() - tierOpenedAt) / 1000);
    const res = await call('POST', `study/participants/${studySession.id}/advance`, { seconds_on_tier: secs }).catch(() => null);
    if (res && !res.completed_at) startParticipantSession(res);
    else { $('#sbExit').click(); }
  };

  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(loadSeries, 200); });

  applyI18n();
  setView(viewFromHash(), false);
  refreshAll();
  setInterval(refreshAll, 60000);
})();
