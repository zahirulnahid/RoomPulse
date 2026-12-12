/* RoomPulse mobile app (PWA). Uses the dashboard's session-authenticated /data/* endpoints. */
(() => {
  'use strict';
  const RP = window.RP || { base: '' };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ------------------------------------------------------------------ i18n
  const L = {
    en: {
      home: 'Home', insights: 'Insights', trends: 'Trends', settings: 'Settings', rooms: 'Rooms',
      insightsSub: 'What the sensors suggest right now, and why.',
      morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Good night',
      homeStatus: 'Home status', allGood: 'Everything looks good', allGoodDesc: 'Air is fresh and rooms are calm.', offlineN: n => n === 1 ? '1 board offline' : `${n} boards offline`, rename: 'Rename room', renamePrompt: 'Room name (e.g. Bedroom, Lab 304)', saved: 'Saved',
      alertsN: n => n === 1 ? '1 thing needs attention' : `${n} things need attention`,
      online: 'Online', occupied: 'Occupied', comfort: 'Comfort', offline: 'Offline', noRooms: 'No sensor boards yet. Power one on and it appears here.',
      empty: 'Empty', busy: 'Busy', occupiedS: 'Occupied', people: n => `~${n} ${n === 1 ? 'person' : 'people'}`,
      good: 'Good', moderate: 'Moderate', poor: 'Poor', danger: 'Gas!', unknown: '—', quiet: 'Quiet', loud: 'Loud', fair: 'Fair',
      air: 'Air quality', gas: 'Gas (MQ-2)', noise: 'Noise', occupancy: 'Occupancy', motion: 'Motion', wifi: 'WiFi devices', signal: 'Signal',
      vsNormal: r => `${r}× this room's normal`, safe: 'Safe', alert: 'Alert', peak: 'peak', last15: 'last 15 min',
      minOf: (v, of) => `${v} of ${of} min`, devicesNear: 'phones & laptops nearby',
      lastHours: 'Last 6 hours', suggestions: 'Suggestions', dataQuality: 'Data quality', updated: 'Updated',
      ago: s => s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`,
      confidence: 'confidence', noInsights: 'No suggestions right now', noInsightsDesc: 'All rooms are within their normal range.',
      noData: 'No data in this period', account: 'Account', appearance: 'Appearance', theme: 'Theme', auto: 'Auto', light: 'Light', dark: 'Dark',
      language: 'Language', devices: 'Sensor boards', data: 'Data', downloadAll: 'Download all data', downloadAllSub: 'ZIP · every device · all time',
      fullDash: 'Full dashboard', fullDashSub: 'Charts, study tools and exports', install: 'Install app', installSub: 'Add RoomPulse to your home screen',
      iosInstall: 'In Safari tap Share, then "Add to Home Screen".', installed: 'Installed', logout: 'Sign out', offlineMsg: 'Offline — showing the last saved data.',
      refreshed: 'Updated', fw: 'Firmware',
      rec: {
        gas_check: 'Gas detected — check the room now', check_sensor: 'A sensor needs checking', aerosol_spike: 'Short air spike (spray or cooking?)',
        ventilate: 'Open a window — the air is getting stale', reduce_noise: 'It is getting loud', unexpected_activity: 'Unexpected activity',
        energy_save: 'Room is empty — switch off lights and fan', crowded: 'The room is crowded', focus_mode: 'Good conditions to focus',
        routine_change: 'Unusual for this time of day', all_good: 'All good',
      },
      issue: {
        offline: p => `Board offline for ${p.minutes} min`, no_recent_data: 'No recent data', gaps: p => `${p.percent}% of minutes missing`,
        clock_estimated: 'Clock estimated (no internet time)', sensor_fault: p => `${p.sensor} may be faulty`, no_wifi_scan: 'No WiFi scan yet',
        sensor_warmup: 'Gas sensors warming up',
      },
    },
    bn: {
      home: 'হোম', insights: 'পরামর্শ', trends: 'প্রবণতা', settings: 'সেটিংস', rooms: 'রুম',
      insightsSub: 'সেন্সর এখন কী বলছে, এবং কেন।',
      morning: 'শুভ সকাল', afternoon: 'শুভ অপরাহ্ন', evening: 'শুভ সন্ধ্যা', night: 'শুভ রাত্রি',
      homeStatus: 'বাসার অবস্থা', allGood: 'সব ঠিক আছে', allGoodDesc: 'বাতাস পরিষ্কার, রুমগুলো শান্ত।', offlineN: n => `${n}টি বোর্ড অফলাইন`, rename: 'রুমের নাম বদলান', renamePrompt: 'রুমের নাম (যেমন: শোবার ঘর)', saved: 'সংরক্ষিত',
      alertsN: n => `${n}টি বিষয়ে মনোযোগ দরকার`,
      online: 'অনলাইন', occupied: 'মানুষ আছে', comfort: 'স্বস্তি', offline: 'অফলাইন', noRooms: 'এখনো কোনো সেন্সর বোর্ড নেই।',
      empty: 'খালি', busy: 'ব্যস্ত', occupiedS: 'মানুষ আছে', people: n => `~${n} জন`,
      good: 'ভালো', moderate: 'মাঝারি', poor: 'খারাপ', danger: 'গ্যাস!', unknown: '—', quiet: 'শান্ত', loud: 'উচ্চ', fair: 'মোটামুটি',
      air: 'বাতাসের মান', gas: 'গ্যাস (MQ-2)', noise: 'শব্দ', occupancy: 'উপস্থিতি', motion: 'নড়াচড়া', wifi: 'ওয়াইফাই ডিভাইস', signal: 'সিগন্যাল',
      vsNormal: r => `স্বাভাবিকের ${r} গুণ`, safe: 'নিরাপদ', alert: 'সতর্কতা', peak: 'সর্বোচ্চ', last15: 'গত ১৫ মিনিট',
      minOf: (v, of) => `${of} মিনিটে ${v} মিনিট`, devicesNear: 'আশেপাশে ফোন ও ল্যাপটপ',
      lastHours: 'গত ৬ ঘণ্টা', suggestions: 'পরামর্শ', dataQuality: 'ডেটার মান', updated: 'আপডেট',
      ago: s => s < 60 ? 'এইমাত্র' : s < 3600 ? `${Math.round(s / 60)} মিনিট আগে` : s < 86400 ? `${Math.round(s / 3600)} ঘণ্টা আগে` : `${Math.round(s / 86400)} দিন আগে`,
      confidence: 'নিশ্চয়তা', noInsights: 'এখন কোনো পরামর্শ নেই', noInsightsDesc: 'সব রুম স্বাভাবিক অবস্থায় আছে।',
      noData: 'এই সময়ে কোনো ডেটা নেই', account: 'অ্যাকাউন্ট', appearance: 'চেহারা', theme: 'থিম', auto: 'অটো', light: 'লাইট', dark: 'ডার্ক',
      language: 'ভাষা', devices: 'সেন্সর বোর্ড', data: 'ডেটা', downloadAll: 'সব ডেটা ডাউনলোড', downloadAllSub: 'ZIP · সব ডিভাইস · সব সময়',
      fullDash: 'পূর্ণ ড্যাশবোর্ড', fullDashSub: 'চার্ট, স্টাডি টুল ও এক্সপোর্ট', install: 'অ্যাপ ইনস্টল', installSub: 'হোম স্ক্রিনে RoomPulse যোগ করুন',
      iosInstall: 'Safari-তে Share চাপুন, তারপর "Add to Home Screen"।', installed: 'ইনস্টল করা আছে', logout: 'সাইন আউট', offlineMsg: 'অফলাইন — শেষ সংরক্ষিত ডেটা দেখানো হচ্ছে।',
      refreshed: 'আপডেট হয়েছে', fw: 'ফার্মওয়্যার',
      rec: {
        gas_check: 'গ্যাস শনাক্ত — এখনই রুম পরীক্ষা করুন', check_sensor: 'একটি সেন্সর পরীক্ষা করা দরকার', aerosol_spike: 'সাময়িক বাতাস স্পাইক (স্প্রে বা রান্না?)',
        ventilate: 'জানালা খুলুন — বাতাস ভারী হচ্ছে', reduce_noise: 'শব্দ বেড়ে যাচ্ছে', unexpected_activity: 'অপ্রত্যাশিত নড়াচড়া',
        energy_save: 'রুম খালি — লাইট ও ফ্যান বন্ধ করুন', crowded: 'রুমে ভিড়', focus_mode: 'মনোযোগের জন্য ভালো পরিবেশ',
        routine_change: 'এই সময়ের জন্য অস্বাভাবিক', all_good: 'সব ঠিক আছে',
      },
      issue: {
        offline: p => `বোর্ড ${p.minutes} মিনিট অফলাইন`, no_recent_data: 'সাম্প্রতিক ডেটা নেই', gaps: p => `${p.percent}% মিনিট অনুপস্থিত`,
        clock_estimated: 'সময় আনুমানিক', sensor_fault: p => `${p.sensor} ত্রুটিপূর্ণ হতে পারে`, no_wifi_scan: 'এখনো ওয়াইফাই স্ক্যান নেই',
        sensor_warmup: 'গ্যাস সেন্সর গরম হচ্ছে',
      },
    },
  };
  let lang = localStorage.getItem('rp.lang') || 'en';
  const t = (k, ...a) => { const v = L[lang][k] ?? L.en[k] ?? k; return typeof v === 'function' ? v(...a) : v; };
  const word = w => t(w) || w;

  // ------------------------------------------------------------------ icons
  const IC = {
    room: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9 20v-5h6v5"/>',
    air: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8"/>',
    gas: '<path d="M12 3s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3 1-6 1-8.5z"/>',
    noise: '<path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5.5 5.8"/>',
    motion: '<circle cx="13" cy="4.5" r="2"/><path d="m8 21 3-6 3 3v3M7 12l3-4 4 1 2 3h3M11 8l-1 7"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
    signal: '<path d="M4 20v-3M9 20v-7M14 20v-11M19 20V4"/>',
    warn: '<path d="M12 3 2 20h20zM12 10v4M12 17.5v.5"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    window: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 3v18M4 12h16"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
    out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  };
  const svg = (name, extra = '') => `<svg viewBox="0 0 24 24" ${extra}>${IC[name] || ''}</svg>`;
  const REC_ICON = { gas_check: 'gas', check_sensor: 'chip', aerosol_spike: 'air', ventilate: 'window', reduce_noise: 'noise',
    unexpected_activity: 'motion', energy_save: 'bulb', crowded: 'people', focus_mode: 'check', routine_change: 'warn', all_good: 'check' };
  const SEV_RANK = { critical: 0, warning: 1, info: 2, ok: 3 };

  // ------------------------------------------------------------------ state
  const S = { summary: null, insights: {}, rooms: [], openRoom: null, trendRoom: null, trendHours: 6, detailMetric: 'mq135_avg', lastOk: 0 };

  async function api(path) {
    const res = await fetch(`${RP.base}/data/${path}`, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    if (res.status === 401 || res.status === 419 || res.redirected) { location.href = `${RP.base}/login`; throw new Error('auth'); }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function load(manual = false) {
    const btn = $('#refreshBtn');
    btn.classList.add('spin');
    try {
      const [summary, ins] = await Promise.all([api('summary'), api('insights')]);
      S.summary = summary;
      S.insights = Object.fromEntries((ins.rooms || []).map(r => [r.device_id, r]));
      S.rooms = (summary.devices || []).filter(d => d.enabled !== false && d.enabled !== 0).map(d => ({ ...d, ins: S.insights[d.device_id] || null }));
      S.lastOk = Date.now();
      $('#offline').hidden = true;
      render();
      if (manual) toast(t('refreshed'));
    } catch (e) {
      if (e.message !== 'auth') { $('#offline').hidden = false; $('#offline').textContent = t('offlineMsg'); }
    } finally {
      btn.classList.remove('spin');
      $('#ptr').classList.remove('on'); $('#ptr').style.height = '0';
    }
  }

  // ------------------------------------------------------------------ helpers
  const roomName = r => r.name || r.room || r.device_id;
  const nowSec = () => Math.floor(Date.now() / 1000);
  const ageOf = r => r.last_seen_unix ? nowSec() - r.last_seen_unix : null;
  const recsOf = r => (r.ins?.recommendations || []).slice().sort((a, b) => (SEV_RANK[a.severity] ?? 9) - (SEV_RANK[b.severity] ?? 9));
  const worstSev = r => { const x = recsOf(r).find(x => x.code !== 'all_good'); return x ? x.severity : 'ok'; };
  const comfortColor = s => s >= 80 ? 'var(--good)' : s >= 55 ? 'var(--fair)' : 'var(--crit)';
  const fmtTime = ts => new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const fmtDay = ts => new Date(ts * 1000).toLocaleDateString([], { weekday: 'short', day: 'numeric' });

  function ring(score, size = 54, stroke = 6, big = false, label = '') {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = score == null ? 0 : Math.max(0, Math.min(100, score));
    const col = score == null ? 'var(--ink3)' : comfortColor(v);
    return `<div class="ring${big ? ' big' : ''}" style="width:${size}px;height:${size}px">
      <svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--card-hi)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v / 100)}" style="transition:stroke-dashoffset .8s"/></svg>
      <div class="val"><b>${score == null ? '–' : Math.round(score)}</b>${label ? `<span>${esc(label)}</span>` : ''}</div></div>`;
  }

  function occText(st) {
    if (!st?.occupancy) return t('unknown');
    const o = st.occupancy;
    if (o.state === 'empty') return t('empty');
    return `${o.state === 'busy' ? t('busy') : t('occupiedS')} · ${t('people', o.people_estimate || 1)}`;
  }

  // ------------------------------------------------------------------ render: home
  function render() {
    const h = new Date().getHours();
    $('#hello').textContent = h < 5 ? t('night') : h < 12 ? t('morning') : h < 17 ? t('afternoon') : h < 21 ? t('evening') : t('night');
    $('#today').textContent = new Date().toLocaleDateString(lang === 'bn' ? 'bn-BD' : [], { weekday: 'long', day: 'numeric', month: 'long' });
    $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    renderHero(); renderRooms(); renderInsights(); renderTrendRooms(); renderSettings();
    if (S.openRoom) renderSheet();
  }

  function renderHero() {
    const rooms = S.rooms;
    const offlineRooms = rooms.filter(r => !r.online);
    const alerts = rooms.filter(r => r.online).flatMap(r => recsOf(r).filter(x => x.severity === 'critical' || x.severity === 'warning').map(x => ({ ...x, room: roomName(r) })));
    const online = rooms.filter(r => r.online).length;
    const occ = rooms.filter(r => r.ins?.states?.occupancy && r.ins.states.occupancy.state !== 'empty').length;
    const scores = rooms.map(r => r.ins?.states?.comfort?.score).filter(v => v != null);
    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    const crit = alerts.some(a => a.severity === 'critical');
    const hero = $('#hero');
    hero.className = 'hero' + (crit ? ' alert' : alerts.length ? ' warn' : '');
    const headline = alerts.length ? t('alertsN', alerts.length) : online ? t('allGood') : t('offlineN', offlineRooms.length);
    const desc = alerts.length ? alerts.slice(0, 2).map(a => `${a.room}: ${L[lang].rec[a.code] || a.code}`).join(' · ') : (offlineRooms.length ? `${t('offlineN', offlineRooms.length)}: ${offlineRooms.map(roomName).join(', ')}` : t('allGoodDesc'));
    hero.innerHTML = `<div class="label">${esc(t('homeStatus'))}</div><div class="headline">${esc(headline)}</div><div class="desc">${esc(desc)}</div>
      <div class="stats"><div class="stat"><b>${online}/${rooms.length}</b><span>${esc(t('online'))}</span></div>
      <div class="stat"><b>${occ}</b><span>${esc(t('occupied'))}</span></div>
      <div class="stat"><b>${avg ?? '–'}</b><span>${esc(t('comfort'))}</span></div></div>`;
    $('#insBadge').hidden = !alerts.length;
  }

  function renderRooms() {
    const el = $('#rooms');
    $('#roomCount').textContent = S.rooms.length ? String(S.rooms.length) : '';
    if (!S.rooms.length) { el.innerHTML = `<div class="card muted" style="grid-column:1/-1">${esc(t('noRooms'))}</div>`; return; }
    el.innerHTML = S.rooms.map(r => {
      const st = r.ins?.states || {};
      const sev = worstSev(r);
      const chips = [];
      if (st.air) chips.push(`<span class="chip"><i style="background:${st.air.level === 'good' ? 'var(--good)' : st.air.level === 'moderate' ? 'var(--fair)' : 'var(--crit)'}"></i>${esc(word(st.air.level))}</span>`);
      if (st.noise) chips.push(`<span class="chip"><i style="background:var(--noise)"></i>${esc(word(st.noise.level))}</span>`);
      return `<div class="room sev-${r.online ? sev : 'ok'}${r.online ? '' : ' off'}" data-room="${esc(r.device_id)}" role="button" tabindex="0">
        <div class="row"><div class="ico">${svg(r.online ? 'room' : 'room')}</div>${ring(st.comfort?.score ?? null, 46, 5)}</div>
        <div><div class="name">${esc(roomName(r))}</div>
        <div class="occ"><span class="livedot${r.online ? '' : ' off'}" style="display:inline-block;margin-right:6px;width:7px;height:7px"></span>${esc(r.online ? occText(st) : t('offline'))}</div></div>
        <div class="chips">${chips.join('')}</div></div>`;
    }).join('');
    $$('.room[data-room]', el).forEach(c => c.addEventListener('click', () => openRoom(c.dataset.room)));
  }

  // ------------------------------------------------------------------ evidence text
  function evidenceLines(ev = []) {
    return ev.map(e => {
      if (e.code && L.en.issue[e.code]) { const f = L[lang].issue[e.code] || L.en.issue[e.code]; return typeof f === 'function' ? f(e.params || {}) : f; }
      switch (e.signal) {
        case 'mq135': return e.ratio ? `${t('air')}: ${t('vsNormal', e.ratio)}` : null;
        case 'mq2': return `${t('gas')}: ${e.value}${e.baseline ? ` (${t('vsNormal', e.ratio)})` : ''}`;
        case 'sound': return e.ratio ? `${t('noise')}: ${t('vsNormal', e.ratio)}` : null;
        case 'motion': return `${t('motion')}: ${t('minOf', e.value, e.of)}`;
        case 'wifi': return `${t('wifi')}: ${e.value}${e.new_devices ? ` (+${e.new_devices})` : ''}`;
        case 'vibration': return `${t('motion')} (vib): ${e.value}`;
        default: return null;
      }
    }).filter(Boolean);
  }

  function insightCard(rec, r, showRoom) {
    const lines = evidenceLines(rec.evidence).slice(0, 3);
    const conf = Math.round((rec.confidence ?? 0) * 100);
    return `<div class="card ins sev-${rec.severity}"><div class="ins-ico">${svg(REC_ICON[rec.code] || 'bulb')}</div><div class="ins-body">
      ${showRoom ? `<div class="ins-room">${esc(roomName(r))}</div>` : ''}
      <div class="ins-title">${esc(L[lang].rec[rec.code] || L.en.rec[rec.code] || rec.code)}</div>
      ${lines.length ? `<ul class="ins-why">${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      ${rec.confidence != null ? `<div class="conf"><span class="meter"><i style="width:${conf}%"></i></span>${conf}% ${esc(t('confidence'))}</div>` : ''}
    </div></div>`;
  }

  function renderInsights() {
    const all = S.rooms.flatMap(r => recsOf(r).filter(x => x.code !== 'all_good').map(rec => ({ rec, r })))
      .sort((a, b) => (SEV_RANK[a.rec.severity] ?? 9) - (SEV_RANK[b.rec.severity] ?? 9));
    $('#insightList').innerHTML = all.length
      ? all.map(({ rec, r }) => insightCard(rec, r, true)).join('')
      : `<div class="empty-state">${svg('check')}<b>${esc(t('noInsights'))}</b><div>${esc(t('noInsightsDesc'))}</div></div>`;
  }

  // ------------------------------------------------------------------ room detail
  function openRoom(id) {
    S.openRoom = id; S.detailMetric = 'mq135_avg';
    renderSheet();
    $('#sheet').classList.add('open'); $('#sheet').setAttribute('aria-hidden', 'false');
    history.pushState({ room: id }, '', `#room=${encodeURIComponent(id)}`);
    loadDetailChart();
  }
  function closeRoom(fromPop = false) {
    S.openRoom = null;
    $('#sheet').classList.remove('open'); $('#sheet').setAttribute('aria-hidden', 'true');
    if (!fromPop && location.hash.startsWith('#room=')) history.back();
  }

  function tile(icon, color, label, value, unit, sub, barPct, barColor) {
    return `<div class="tile"><div class="t-head"><span class="t-ico" style="background:${color}">${svg(icon)}</span>${esc(label)}</div>
      <div class="t-val">${value}${unit ? `<small>${esc(unit)}</small>` : ''}</div><div class="t-sub">${sub}</div>
      ${barPct != null ? `<div class="bar"><i style="width:${Math.max(3, Math.min(100, barPct))}%;background:${barColor || color}"></i></div>` : ''}</div>`;
  }

  function renderSheet() {
    const r = S.rooms.find(x => x.device_id === S.openRoom);
    if (!r) return;
    const st = r.ins?.states || {}, lt = r.latest || {}, age = ageOf(r);
    $('#sheetName').textContent = roomName(r);
    $('#sheetMeta').textContent = `${r.online ? t('online') : t('offline')}${age != null ? ' · ' + t('ago', age) : ''}`;

    const airEv = (st.air?.evidence || []).find(e => e.signal === 'mq135');
    const gasEv = (st.air?.evidence || []).find(e => e.signal === 'mq2');
    const sndEv = (st.noise?.evidence || [])[0];
    const motEv = (st.occupancy?.evidence || []).find(e => e.signal === 'motion');
    const air = st.air?.level || 'unknown', noise = st.noise?.level || 'unknown';

    const tiles = [
      tile('air', 'var(--air)', t('air'), `<span class="lv-${air}">${esc(word(air))}</span>`, '',
        esc(airEv?.ratio ? t('vsNormal', airEv.ratio) : `MQ-135 ${lt.mq135_avg ?? '–'}`), airEv?.ratio ? (airEv.ratio - 0.5) * 66 : null,
        air === 'good' ? 'var(--good)' : air === 'moderate' ? 'var(--fair)' : 'var(--crit)'),
      tile('gas', 'var(--gas)', t('gas'), st.air?.gas_alert ? `<span class="lv-danger">${esc(t('alert'))}</span>` : `<span class="lv-good">${esc(t('safe'))}</span>`, '',
        esc(`${lt.mq2_avg ?? '–'} · ${t('peak')} ${lt.mq2_max ?? '–'}`), gasEv?.ratio ? (gasEv.ratio - 0.5) * 50 : null),
      tile('noise', 'var(--noise)', t('noise'), `<span class="lv-${noise}">${esc(word(noise))}</span>`, '',
        esc(sndEv?.ratio ? t('vsNormal', sndEv.ratio) : `${t('peak')} ${lt.sound_max ?? '–'}`), sndEv?.ratio ? sndEv.ratio * 25 : null),
      tile('people', 'var(--people)', t('occupancy'), `<span class="lv-${st.occupancy?.state || 'unknown'}">${esc(st.occupancy ? word(st.occupancy.state === 'occupied' ? 'occupiedS' : st.occupancy.state) : '–')}</span>`, '',
        esc(st.occupancy && st.occupancy.state !== 'empty' ? t('people', st.occupancy.people_estimate || 1) : t('last15')), st.occupancy ? st.occupancy.confidence * 100 : null),
      tile('motion', 'var(--motion)', t('motion'), motEv ? motEv.value : (lt.motion_s != null ? Math.round(lt.motion_s / 60) : '–'), 'min',
        esc(motEv ? t('minOf', motEv.value, motEv.of) : t('last15')), motEv ? motEv.value / Math.max(1, motEv.of) * 100 : null),
      tile('wifi', 'var(--brand)', t('wifi'), r.scan?.people_devices ?? lt.wifi_devices ?? '–', '', esc(t('devicesNear')), null),
    ];

    const recs = recsOf(r);
    const issues = r.ins?.quality?.issues || [];
    const score = st.comfort?.score ?? null;
    const metrics = [['mq135_avg', t('air'), 'var(--air)'], ['mq2_avg', t('gas'), 'var(--gas)'], ['sound_max', t('noise'), 'var(--noise)'],
      ['motion_s', t('motion'), 'var(--motion)'], ['wifi_devices', t('wifi'), 'var(--people)']];

    $('#sheetBody').innerHTML = `
      <div class="card d-hero">${ring(score, 112, 10, true, t('comfort'))}
        <div class="summary"><div class="st">${esc(r.online ? occText(st) : t('offline'))}</div>
        <p>${esc(t('air'))}: <b class="lv-${air}">${esc(word(air))}</b> · ${esc(t('noise'))}: <b class="lv-${noise}">${esc(word(noise))}</b></p>
        <p class="small">${esc(r.device_id)}${r.fw ? ' · fw ' + esc(r.fw) : ''}${r.last_rssi ? ` · ${r.last_rssi} dBm` : ''}</p></div></div>
      <div class="tiles">${tiles.join('')}</div>
      <div class="card"><div class="chart-head"><h3>${esc(t('lastHours'))}</h3><div class="now" id="dNow"></div></div>
        <div class="seg metric-seg" id="dMetric">${metrics.map(([k, l]) => `<button data-k="${k}" aria-pressed="${k === S.detailMetric}">${esc(l)}</button>`).join('')}</div>
        <div class="chart" id="dChart"><div class="empty-state small" style="padding:30px">…</div></div></div>
      ${recs.length ? `<div class="section-title">${esc(t('suggestions'))}</div>${recs.map(x => insightCard(x, r, false)).join('')}` : ''}
      ${issues.length ? `<div class="section-title">${esc(t('dataQuality'))}</div><div class="card"><ul class="ins-why" style="margin:0;padding-left:18px">${evidenceLines(issues).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}`;

    $$('#dMetric button').forEach(b => b.addEventListener('click', () => {
      S.detailMetric = b.dataset.k;
      $$('#dMetric button').forEach(x => x.setAttribute('aria-pressed', x === b));
      drawDetailChart();
    }));
    S._metrics = Object.fromEntries(metrics.map(([k, l, c]) => [k, { label: l, color: c }]));
    if (S._detailRows) drawDetailChart();
  }

  async function loadDetailChart() {
    const id = S.openRoom; S._detailRows = null;
    try {
      const d = await api(`readings?device=${encodeURIComponent(id)}&from=${nowSec() - 6 * 3600}&limit=2000`);
      if (S.openRoom !== id) return;
      S._detailRows = d.rows || [];
      drawDetailChart();
    } catch (e) { /* offline: keep placeholder */ }
  }

  function drawDetailChart() {
    const el = $('#dChart'); if (!el || !S._detailRows) return;
    const k = S.detailMetric, m = S._metrics[k];
    const pts = S._detailRows.filter(r => r[k] != null).map(r => [r.ts_unix, k === 'motion_s' ? +r[k] : +r[k]]);
    const last = pts.length ? pts[pts.length - 1][1] : null;
    $('#dNow').innerHTML = last == null ? '' : `${Math.round(last)}${k === 'motion_s' ? '<small> s/min</small>' : ''}`;
    chart(el, pts, { color: m.color, t0: nowSec() - 6 * 3600, t1: nowSec(), unit: k === 'motion_s' ? ' s' : '' });
  }

  // ------------------------------------------------------------------ chart
  function chart(el, pts, o) {
    if (!pts.length) { el.innerHTML = `<div class="empty-state small" style="padding:34px">${esc(t('noData'))}</div>`; return; }
    const W = Math.max(280, el.clientWidth || 320), H = 150, pl = 30, pr = 6, pt = 10, pb = 20;
    const t0 = o.t0 ?? pts[0][0], t1 = o.t1 ?? pts[pts.length - 1][0];
    let max = Math.max(...pts.map(p => p[1])), min = Math.min(0, ...pts.map(p => p[1]));
    max = niceMax(max <= min ? min + 1 : max);
    const x = ts => pl + (ts - t0) / Math.max(1, t1 - t0) * (W - pl - pr);
    const y = v => pt + (1 - (v - min) / (max - min)) * (H - pt - pb);
    const step = medianStep(pts);
    let line = '', area = '', seg = [];
    const flush = () => {
      if (!seg.length) return;
      line += 'M' + seg.map(p => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('L');
      area += `M${x(seg[0][0]).toFixed(1)},${y(min)}L` + seg.map(p => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('L') + `L${x(seg[seg.length - 1][0]).toFixed(1)},${y(min)}Z`;
      seg = [];
    };
    pts.forEach((p, i) => { if (i && p[0] - pts[i - 1][0] > step * 4) flush(); seg.push(p); });
    flush();
    const gid = 'g' + Math.random().toString(36).slice(2, 8);
    const grid = [0, .5, 1].map(f => { const v = min + (max - min) * f; return `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${pl - 6}" y="${y(v) + 3.5}" text-anchor="end">${fmtNum(v)}</text>`; }).join('');
    const span = t1 - t0, fmt = span > 2 * 86400 ? fmtDay : fmtTime;
    const xl = [0, .5, 1].map((f, i) => `<text class="ax" x="${x(t0 + span * f)}" y="${H - 4}" text-anchor="${['start', 'middle', 'end'][i]}">${fmt(t0 + span * f)}</text>`).join('');
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${H}px">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color}" stop-opacity=".38"/><stop offset="1" stop-color="${o.color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}${xl}<path d="${area}" fill="url(#${gid})"/><path d="${line}" fill="none" stroke="${o.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      <g class="hover" style="display:none"><line class="cursor" y1="${pt}" y2="${H - pb}" x1="0" x2="0"/><circle r="4.5" fill="${o.color}" stroke="var(--bg)" stroke-width="2" cx="0" cy="0"/></g></svg>
      <div class="tipbox"></div>`;
    const s = $('svg', el), hov = $('.hover', el), cur = $('.cursor', el), dot = $('.hover circle', el), tip = $('.tipbox', el);
    const move = ev => {
      const rect = s.getBoundingClientRect();
      const px = (ev.clientX - rect.left) / rect.width * W;
      const ts = t0 + (px - pl) / (W - pl - pr) * (t1 - t0);
      let best = pts[0];
      for (const p of pts) if (Math.abs(p[0] - ts) < Math.abs(best[0] - ts)) best = p;
      const bx = x(best[0]), by = y(best[1]);
      cur.setAttribute('x1', bx); cur.setAttribute('x2', bx); dot.setAttribute('cx', bx); dot.setAttribute('cy', by);
      hov.style.display = ''; tip.style.display = 'block'; tip.style.left = `${bx / W * 100}%`;
      tip.textContent = `${fmtNum(best[1])}${o.unit || ''} · ${fmt === fmtDay ? fmtDay(best[0]) + ' ' : ''}${fmtTime(best[0])}`;
    };
    s.addEventListener('pointermove', move); s.addEventListener('pointerdown', move);
    s.addEventListener('pointerleave', () => { tip.style.display = 'none'; hov.style.display = 'none'; });
  }
  const niceMax = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
  const fmtNum = v => Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.abs(v) < 10 && v % 1 ? v.toFixed(1) : String(Math.round(v));
  const medianStep = pts => { if (pts.length < 3) return 60; const d = []; for (let i = 1; i < pts.length; i++) d.push(pts[i][0] - pts[i - 1][0]); d.sort((a, b) => a - b); return Math.max(30, d[d.length >> 1]); };
  function bucket(rows, key, n) {
    const pts = rows.filter(r => r[key] != null).map(r => [r.ts_unix, +r[key]]);
    if (pts.length <= n) return pts;
    const size = Math.ceil(pts.length / n), out = [];
    for (let i = 0; i < pts.length; i += size) { const s = pts.slice(i, i + size); out.push([s[s.length >> 1][0], s.reduce((a, p) => a + p[1], 0) / s.length]); }
    return out;
  }

  // ------------------------------------------------------------------ trends
  function renderTrendRooms() {
    if (!S.trendRoom && S.rooms.length) {
      S.trendRoom = S.rooms[0].device_id;
      if ($('#tab-trends').classList.contains('active')) setTimeout(loadTrends);   // opened straight on Trends
    }
    $('#trendRooms').innerHTML = S.rooms.map(r => `<button class="chip" data-id="${esc(r.device_id)}" aria-pressed="${r.device_id === S.trendRoom}">${esc(roomName(r))}</button>`).join('');
    $$('#trendRooms .chip').forEach(b => b.addEventListener('click', () => { S.trendRoom = b.dataset.id; renderTrendRooms(); loadTrends(); }));
  }
  async function loadTrends() {
    const id = S.trendRoom, el = $('#trendCharts'); if (!id) return;
    const h = S.trendHours, from = nowSec() - h * 3600;
    el.innerHTML = '<div class="card skeleton" style="height:190px"></div><div class="card skeleton" style="height:190px"></div>';
    try {
      const d = await api(`readings?device=${encodeURIComponent(id)}&from=${from}&limit=20000`);
      if (S.trendRoom !== id || S.trendHours !== h) return;
      const rows = d.rows || [];
      const defs = [['mq135_avg', t('air'), 'var(--air)', 'MQ-135'], ['mq2_avg', t('gas'), 'var(--gas)', 'MQ-2'], ['sound_max', t('noise'), 'var(--noise)', ''],
        ['motion_s', t('motion'), 'var(--motion)', 's/min'], ['wifi_devices', t('wifi'), 'var(--people)', '']];
      el.innerHTML = defs.map(([k, l, c, u]) => {
        const last = rows.length ? rows[rows.length - 1][k] : null;
        return `<div class="card"><div class="chart-head"><h3>${esc(l)}</h3><div class="now">${last ?? '–'}<small> ${esc(u)}</small></div></div><div class="chart" data-k="${k}" data-c="${c}"></div></div>`;
      }).join('');
      $$('.chart[data-k]', el).forEach(c => chart(c, bucket(rows, c.dataset.k, 220), { color: c.dataset.c, t0: from, t1: nowSec() }));
    } catch (e) { el.innerHTML = `<div class="empty-state">${esc(t('offlineMsg'))}</div>`; }
  }

  // ------------------------------------------------------------------ settings
  let deferredInstall = null;
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  function renderSettings() {
    const theme = localStorage.getItem('rp.theme') || 'auto';
    const li = (icon, color, title, sub, end = '', attrs = '', tag = 'div') =>
      `<${tag} class="li" ${attrs}><span class="li-ico" style="background:${color}">${svg(icon)}</span><span class="li-main"><div>${title}</div>${sub ? `<div class="small">${sub}</div>` : ''}</span><span class="li-end">${end}</span></${tag}>`;
    const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
    const devs = S.rooms.map(r => li('chip', r.online ? 'var(--good)' : 'var(--ink3)', esc(roomName(r)),
      esc(`${r.device_id}${r.fw ? ' · fw ' + r.fw : ''}${r.last_seen_unix ? ' · ' + t('ago', ageOf(r)) : ''}`), esc(r.online ? t('online') : t('offline')))).join('');
    const installEnd = isStandalone() ? esc(t('installed')) : '›';

    $('#settings').innerHTML = `
      <div class="list-h">${esc(t('account'))}</div>
      <div class="list">${li('user', 'var(--brand)', esc(RP.user || '—'), 'RoomPulse')}</div>
      <div class="list-h">${esc(t('appearance'))}</div>
      <div class="list">
        ${li('moon', '#475569', esc(t('theme')), '', seg('themeSeg', [['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]], theme))}
        ${li('globe', '#0ea5e9', esc(t('language')), '', seg('langSeg', [['en', 'EN'], ['bn', 'বাং']], lang))}
      </div>
      <div class="list-h">${esc(t('devices'))}</div>
      <div class="list">${devs || `<div class="li muted">${esc(t('noRooms'))}</div>`}</div>
      <div class="list-h">${esc(t('data'))}</div>
      <div class="list">
        ${li('download', '#10b981', esc(t('downloadAll')), esc(t('downloadAllSub')), '›', `href="${RP.base}/data/export-all"`, 'a')}
        ${li('grid', '#8b5cf6', esc(t('fullDash')), esc(t('fullDashSub')), '›', `href="${RP.base}/"`, 'a')}
        ${li('phone', '#f59e0b', esc(t('install')), esc(t('installSub')), installEnd, 'id="installBtn" type="button"', 'button')}
      </div>
      <div class="list">${li('out', 'var(--crit)', `<span style="color:var(--crit)">${esc(t('logout'))}</span>`, '', '', 'id="logoutBtn" type="button"', 'button')}</div>
      <p class="muted small" style="text-align:center;margin-top:18px">RoomPulse · ${new Date(S.lastOk || Date.now()).toLocaleTimeString()}</p>`;

    $$('#themeSeg button').forEach(b => b.addEventListener('click', () => {
      localStorage.setItem('rp.theme', b.dataset.v); document.documentElement.dataset.theme = b.dataset.v; setThemeColor(); renderSettings();
    }));
    $$('#langSeg button').forEach(b => b.addEventListener('click', () => {
      lang = b.dataset.v; localStorage.setItem('rp.lang', lang); document.documentElement.lang = lang; render(); if (S.trendRoom) loadTrends();
    }));
    $('#logoutBtn').addEventListener('click', () => $('#logoutForm').submit());
    $('#installBtn').addEventListener('click', async () => {
      if (isStandalone()) return;
      if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; renderSettings(); }
      else toast(t('iosInstall'), 5000);
    });
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

  function setThemeColor() {
    const light = getComputedStyle(document.documentElement).colorScheme === 'light';
    document.querySelector('meta[name=theme-color]').content = light ? '#eef2f9' : '#0b1020';
  }

  // ------------------------------------------------------------------ toast
  let toastTimer;
  function toast(msg, ms = 1800) {
    let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  // ------------------------------------------------------------------ navigation
  function showTab(name, push = true) {
    $$('.tab').forEach(s => s.classList.toggle('active', s.id === `tab-${name}`));
    $$('#tabbar button').forEach(b => { if (b.dataset.tab === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (name === 'trends') loadTrends();
    if (push) history.replaceState(null, '', `#${name}`);
    window.scrollTo({ top: 0 });
  }
  $$('#tabbar button').forEach(b => b.addEventListener('click', () => { if (S.openRoom) closeRoom(); showTab(b.dataset.tab); }));
  $$('#trendRange button').forEach(b => b.addEventListener('click', () => {
    S.trendHours = +b.dataset.h; $$('#trendRange button').forEach(x => x.setAttribute('aria-pressed', x === b)); loadTrends();
  }));
  $('#sheetBack').addEventListener('click', () => closeRoom());
  $('#sheetEdit').addEventListener('click', async () => {
    const r = S.rooms.find(x => x.device_id === S.openRoom); if (!r) return;
    const name = prompt(t('renamePrompt'), r.room || '');
    if (name == null || name.trim() === (r.room || '')) return;
    const res = await fetch(`${RP.base}/devices/${encodeURIComponent(r.device_id)}`, { method: 'PATCH', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': RP.csrf }, body: JSON.stringify({ room: name.trim() || null }) });
    if (res.ok) { toast(t('saved')); await load(); } else toast(`HTTP ${res.status}`);
  });
  window.addEventListener('popstate', () => { if (S.openRoom && !location.hash.startsWith('#room=')) closeRoom(true); });
  $('#refreshBtn').addEventListener('click', () => { load(true); if (S.openRoom) loadDetailChart(); });

  // pull to refresh
  let startY = null;
  window.addEventListener('touchstart', e => { startY = window.scrollY <= 0 && !S.openRoom ? e.touches[0].clientY : null; }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (startY == null) return;
    const d = e.touches[0].clientY - startY;
    if (d > 0) $('#ptr').style.height = Math.min(56, d / 2.2) + 'px';
  }, { passive: true });
  window.addEventListener('touchend', () => {
    if (startY == null) return;
    const h = parseFloat($('#ptr').style.height) || 0; startY = null;
    if (h >= 44) { $('#ptr').classList.add('on'); load(true); } else $('#ptr').style.height = '0';
  });

  // ------------------------------------------------------------------ boot
  document.documentElement.lang = lang;
  setThemeColor();
  matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', setThemeColor);
  const initial = (location.hash || '#home').slice(1);
  showTab(['home', 'insights', 'trends', 'settings'].includes(initial) ? initial : 'home', false);
  load().then(() => {
    const m = location.hash.match(/^#room=(.+)$/);
    if (m && S.rooms.some(r => r.device_id === decodeURIComponent(m[1]))) openRoom(decodeURIComponent(m[1]));
  });
  setInterval(() => { if (document.visibilityState === 'visible') { load(); if (S.openRoom) loadDetailChart(); } }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - S.lastOk > 30000) load(); });
  window.addEventListener('online', () => load());
  window.addEventListener('offline', () => { $('#offline').hidden = false; $('#offline').textContent = t('offlineMsg'); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register(`${RP.base}/sw.js`, { scope: `${RP.base}/` }).catch(() => {}));
  }
})();
