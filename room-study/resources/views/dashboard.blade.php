@extends('layout')
@section('title', 'Room Study · Sensor Data')
@section('content')
<div class="wrap">

<header>
  <div><h1>Room Study · Sensor Data</h1><div class="sub" id="sub">Loading…</div></div>
  <div class="controls">
    <select id="device" aria-label="Device"></select>
    <div class="seg" role="group" aria-label="Time range" id="range">
      <button data-m="60">1h</button><button data-m="360" aria-pressed="true">6h</button>
      <button data-m="1440">24h</button><button data-m="10080">7d</button>
    </div>
    <form method="post" action="{{ route('logout') }}" style="margin:0">@csrf<button class="btn ghost">Log out</button></form>
  </div>
</header>

<div class="tiles" id="tiles"></div>

<h2>Signals <span id="devname" style="text-transform:none;letter-spacing:0"></span></h2>
<div class="charts">
  <div class="card chart"><h3>Gas &amp; air quality</h3><div class="desc">Average raw value per minute (0–1023), higher = more gas/pollution</div>
    <div class="legend"><span><i style="background:var(--s1)"></i>MQ-2</span><span><i style="background:var(--s2)"></i>MQ-135</span></div>
    <div class="plot" id="c-gas"></div></div>
  <div class="card chart"><h3>Sound level</h3><div class="desc">Loudest moment in each minute</div><div class="plot" id="c-sound"></div></div>
  <div class="card chart"><h3>Motion</h3><div class="desc">Seconds of PIR motion per minute</div><div class="plot" id="c-motion"></div></div>
  <div class="card chart"><h3>WiFi devices</h3><div class="desc">Phones/laptops on the room's WiFi (occupancy proxy)</div><div class="plot" id="c-wifi"></div></div>
  <div class="card chart"><h3>Vibration</h3><div class="desc">SW-420 events per minute</div><div class="plot" id="c-vib"></div></div>
</div>

<h2>Ground-truth note</h2>
<div class="card">
  <form class="grid" id="note">
    <label>Room<input name="room" id="noteRoom" placeholder="Room 1"></label>
    <label>People in room<input name="people" type="number" min="0" max="1000"></label>
    <label>Activity<select name="activity">
      <option value="">—</option><option>Empty</option><option>Working / studying</option><option>Meeting / talking</option>
      <option>Class / lecture</option><option>Eating / cooking</option><option>Sleeping</option><option>Cleaning</option><option>Other</option></select></label>
    <label style="grid-column:span 2">Note<input name="note" placeholder="e.g. window opened, 2 guests arrived"></label>
    <div><button class="btn" type="submit">Save note</button><span class="ok" id="saved"></span></div>
  </form>
  <div class="sub" style="margin-top:8px">Notes are timestamped now and appear as dashed markers on the charts, so you can label what really happened.</div>
</div>

<h2>Devices</h2>
<div class="card tablewrap"><table id="devices"><thead><tr>
  <th>Device ID</th><th>Name</th><th>Room</th><th>Status</th><th>Last push</th><th class="n">RSSI</th><th>Firmware</th><th>Logging</th><th></th>
</tr></thead><tbody></tbody></table>
<div class="sub" style="margin-top:8px">New boards appear here automatically after their first push. Set the room before the study starts; readings are tagged with the room at the time they arrive.</div></div>

<h2>Export &amp; API</h2>
<div class="card">
  <div class="controls">
    <a class="btn ghost" id="exReadings">Readings CSV</a>
    <a class="btn ghost" id="exScans">WiFi scans CSV</a>
    <a class="btn ghost" href="{{ url('data/annotations') }}?format=csv&from=0">Notes CSV</a>
    <a class="btn ghost" href="{{ url('data/devices') }}?format=csv">Devices CSV</a>
    <span class="sub" id="counts"></span>
  </div>
  <div class="sub" style="margin-top:8px">CSV exports cover the selected device and time range. For scripts, call
    <code>{{ url('api/v1/readings') }}?device=…&amp;from=2026-11-29&amp;to=2026-11-30</code>
    with header <code>Authorization: Bearer &lt;read token&gt;</code>.</div>
</div>

</div>
<script>
const BASE = @json(url('/'));
const CSRF = document.querySelector('meta[name=csrf-token]').content;
</script>
@verbatim
<script>
const $ = s => document.querySelector(s);
let minutes = 360, device = '', summary = null;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const fmtT = (t, long) => new Date(t * 1000).toLocaleString([], long
  ? {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'} : {hour: '2-digit', minute: '2-digit'});
const ago = s => s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

async function call(method, path, body) {
  const res = await fetch(BASE + '/' + path, {
    method, credentials: 'same-origin',
    headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 419) { location.reload(); throw new Error('auth'); }
  return res.json();
}
const get = path => call('GET', 'data/' + path);

// ---------- chart ----------
function niceMax(v, min) { v = Math.max(v, min); const p = Math.pow(10, Math.floor(Math.log10(v))); return Math.ceil(v / p) * p; }

function drawChart(el, opt) {
  const W = el.clientWidth || 340, H = 170, L = 36, R = 14, T = 10, B = 22, long = opt.t1 - opt.t0 > 86400;
  const x = t => L + (t - opt.t0) / (opt.t1 - opt.t0) * (W - L - R);
  const y = v => H - B - v / opt.yMax * (H - T - B);
  if (!opt.series.some(s => s.pts.length)) { el.innerHTML = '<div class="empty">No data in this time range</div>'; return; }

  let g = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(opt.label)}">`;
  for (let i = 0; i <= 3; i++) {
    const v = opt.yMax * i / 3, yy = y(v);
    g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${css('--grid')}"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${opt.fmt(v)}</text>`;
  }
  for (let i = 0; i <= 3; i++) {
    const t = opt.t0 + (opt.t1 - opt.t0) * i / 3;
    g += `<text x="${x(t)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${fmtT(t, long)}</text>`;
  }
  (opt.annotations || []).forEach(a => {
    const xx = x(a.ts_unix);
    if (xx >= L && xx <= W - R) g += `<line x1="${xx}" x2="${xx}" y1="${T}" y2="${H - B}" stroke="${css('--annot')}" stroke-dasharray="3 3"/>`;
  });
  const slot = (W - L - R) / ((opt.t1 - opt.t0) / 60);
  opt.series.forEach(s => {
    if (opt.kind === 'bar' && slot >= 2) {
      const bw = Math.max(1, slot - (slot > 4 ? 2 : 0));
      s.pts.forEach(([t, v]) => {
        if (v <= 0) return;
        const x0 = x(t) - bw / 2, y0 = y(v), r = Math.min(4, bw / 2, H - B - y0);
        g += `<path d="M${x0},${H - B}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${H - B}Z" fill="${s.color}"/>`;
      });
    } else {
      let d = '', prev = null;
      s.pts.forEach(([t, v]) => {
        const brk = prev === null || t - prev > opt.gap;
        if (opt.kind === 'step' && !brk) d += `H${x(t)}`;
        d += `${brk ? 'M' : 'L'}${x(t)},${y(v)}`; prev = t;
      });
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
  });
  g += `<g class="hover" style="display:none"><line class="hx" y1="${T}" y2="${H - B}" stroke="${css('--ink2')}"/>`;
  opt.series.forEach((s, i) => g += `<circle class="hd${i}" r="4.5" fill="${s.color}" stroke="${css('--surface')}" stroke-width="2"/>`);
  g += `</g><rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" class="hit"/></svg><div class="tip"></div>`;
  el.innerHTML = g;

  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), hov = el.querySelector('.hover');
  const allT = [...new Set(opt.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
  const maps = opt.series.map(s => new Map(s.pts));
  el.querySelector('.hit').addEventListener('mousemove', e => {
    const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width;
    const tt = opt.t0 + (mx - L) / (W - L - R) * (opt.t1 - opt.t0);
    let lo = 0, hi = allT.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; allT[m] < tt ? lo = m : hi = m; }
    const best = Math.abs(allT[lo] - tt) < Math.abs(allT[hi] - tt) ? allT[lo] : allT[hi];
    hov.style.display = ''; hov.querySelector('.hx').setAttribute('x1', x(best)); hov.querySelector('.hx').setAttribute('x2', x(best));
    let html = `<div style="color:${css('--ink2')}">${fmtT(best, true)}</div>`;
    opt.series.forEach((s, i) => {
      const v = maps[i].get(best), c = hov.querySelector('.hd' + i);
      if (v !== undefined) { c.style.display = ''; c.setAttribute('cx', x(best)); c.setAttribute('cy', y(v));
        html += `<div><span class="dot" style="background:${s.color}"></span> ${s.name} <b>${opt.fmt(v, true)}</b></div>`; }
      else c.style.display = 'none';
    });
    (opt.annotations || []).filter(a => Math.abs(a.ts_unix - best) < Math.max(90, (opt.t1 - opt.t0) / 80))
      .forEach(a => html += `<div style="color:${css('--ink2')};margin-top:3px">Note: ${esc([a.people !== null ? a.people + ' people' : '', a.activity, a.note].filter(Boolean).join(' · '))}</div>`);
    tip.innerHTML = html; tip.style.display = 'block';
    tip.style.left = Math.max(0, Math.min(x(best) * r.width / W + 12, r.width - tip.offsetWidth)) + 'px'; tip.style.top = '4px';
  });
  el.querySelector('.hit').addEventListener('mouseleave', () => { hov.style.display = 'none'; tip.style.display = 'none'; });
}

async function loadSeries() {
  if (!device) return;
  const t1 = Math.floor(Date.now() / 1000), t0 = t1 - minutes * 60;
  const q = `device=${encodeURIComponent(device)}&from=${t0}&to=${t1}`;
  const [d, a] = await Promise.all([get(`readings?${q}&limit=100000`), get(`annotations?from=${t0}&to=${t1}`)]);
  const rows = d.rows, an = a.rows, gap = 180, n = v => Math.round(v);
  const pts = k => rows.filter(r => r[k] !== null).map(r => [r.ts_unix, r[k]]);
  drawChart($('#c-gas'), {label: 'Gas', t0, t1, kind: 'line', gap, annotations: an, yMax: 1023, fmt: n, series: [
    {name: 'MQ-2', color: css('--s1'), pts: pts('mq2_avg')}, {name: 'MQ-135', color: css('--s2'), pts: pts('mq135_avg')}]});
  const snd = pts('sound_max');
  drawChart($('#c-sound'), {label: 'Sound', t0, t1, kind: 'line', gap, annotations: an, fmt: n,
    yMax: niceMax(Math.max(0, ...snd.map(p => p[1])), 50), series: [{name: 'Peak', color: css('--s1'), pts: snd}]});
  drawChart($('#c-motion'), {label: 'Motion', t0, t1, kind: 'bar', gap, annotations: an, yMax: 60,
    fmt: (v, tip) => tip ? n(v) + ' s' : n(v), series: [{name: 'Motion', color: css('--s1'), pts: pts('motion_s')}]});
  const wifi = pts('wifi_devices');
  drawChart($('#c-wifi'), {label: 'WiFi devices', t0, t1, kind: 'step', gap: 900, annotations: an, fmt: n,
    yMax: niceMax(Math.max(0, ...wifi.map(p => p[1])) + 1, 3), series: [{name: 'Devices', color: css('--s1'), pts: wifi}]});
  const vib = pts('vib_events');
  drawChart($('#c-vib'), {label: 'Vibration', t0, t1, kind: 'bar', gap, annotations: an, fmt: n,
    yMax: niceMax(Math.max(0, ...vib.map(p => p[1])), 3), series: [{name: 'Events', color: css('--s1'), pts: vib}]});
  $('#exReadings').href = `${BASE}/data/readings?format=csv&${q}`;
  $('#exScans').href = `${BASE}/data/wifi-scans?format=csv&${q}`;
}

function renderSummary() {
  const s = summary, now = s.server_time, sel = $('#device');
  if (!device && s.devices.length) device = s.devices[0].device_id;
  sel.innerHTML = s.devices.map(d => `<option value="${esc(d.device_id)}" ${d.device_id === device ? 'selected' : ''}>${esc(d.name || d.device_id)}${d.room ? ' · ' + esc(d.room) : ''}</option>`).join('');
  const cur = s.devices.find(d => d.device_id === device);
  $('#devname').textContent = cur ? '— ' + (cur.name || cur.device_id) + (cur.room ? ', ' + cur.room : '') : '';
  if (cur && !$('#noteRoom').value) $('#noteRoom').value = cur.room || '';

  $('#tiles').innerHTML = s.devices.map(d => {
    const l = d.latest, sc = d.scan;
    const status = !d.enabled ? ['var(--annot)', 'Disabled'] : d.online ? ['var(--good)', 'Online'] : ['var(--crit)', 'Offline'];
    return `<div class="card tile" data-id="${esc(d.device_id)}" aria-current="${d.device_id === device}" tabindex="0">
      <div class="k">${esc(d.room || 'No room set')} · ${esc(d.name || d.device_id)}</div>
      <div class="badge" style="margin-top:6px"><span class="dot" style="background:${status[0]}"></span>${status[1]}</div>
      ${l ? `<div class="v">${l.motion_s > 0 ? 'Motion' : 'Still'} · ${sc ? sc.people_devices + ' WiFi device' + (sc.people_devices === 1 ? '' : 's') : 'no WiFi scan'}</div>
             <div class="m">MQ-2 ${l.mq2_avg} · MQ-135 ${l.mq135_avg} · sound ${l.sound_max}</div>
             <div class="m">Latest data ${ago(now - l.ts_unix)} · pushed ${d.last_seen_unix ? ago(now - d.last_seen_unix) : '—'}</div>`
          : '<div class="m">No readings yet</div>'}</div>`;
  }).join('') || '<div class="card">No devices yet. Boards register themselves on their first push (about 10 minutes after power-on).</div>';
  document.querySelectorAll('.tile').forEach(t => t.onclick = () => { device = t.dataset.id; renderSummary(); loadSeries(); });

  $('#devices tbody').innerHTML = s.devices.map(d => `<tr data-id="${esc(d.device_id)}">
    <td>${esc(d.device_id)}</td><td><input class="f-name" value="${esc(d.name)}" aria-label="Name"></td>
    <td><input class="f-room" value="${esc(d.room)}" placeholder="e.g. Lab 304" aria-label="Room"></td>
    <td><span class="badge"><span class="dot" style="background:${d.online ? 'var(--good)' : 'var(--crit)'}"></span>${d.online ? 'Online' : 'Offline'}</span></td>
    <td>${d.last_seen_unix ? ago(now - d.last_seen_unix) : '—'}</td><td class="n">${d.last_rssi ?? '–'}</td><td>${esc(d.fw)}</td>
    <td><label><input type="checkbox" class="f-en" ${d.enabled ? 'checked' : ''}> on</label></td>
    <td><button class="btn ghost f-save">Save</button><span class="ok"></span></td></tr>`).join('');
  document.querySelectorAll('.f-save').forEach(b => b.onclick = async () => {
    const tr = b.closest('tr');
    await call('PATCH', 'devices/' + encodeURIComponent(tr.dataset.id), {name: tr.querySelector('.f-name').value,
      room: tr.querySelector('.f-room').value, enabled: tr.querySelector('.f-en').checked});
    tr.querySelector('.ok').textContent = 'Saved'; loadSummary();
  });

  const on = s.devices.filter(d => d.online).length;
  $('#sub').textContent = `${s.devices.length} device(s), ${on} online · boards push every 10 min, so the newest data can be up to 10 min old`;
  $('#counts').textContent = `${s.counts.readings.toLocaleString()} readings · ${s.counts.wifi_scans.toLocaleString()} WiFi scans · ${s.counts.annotations} notes`;
}

async function loadSummary() {
  const editing = document.activeElement && document.activeElement.closest('#devices');
  summary = await get('summary');
  if (!editing) renderSummary();
}

document.querySelectorAll('#range button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#range button').forEach(x => x.setAttribute('aria-pressed', x === b));
  minutes = +b.dataset.m; loadSeries();
});
$('#device').onchange = e => { device = e.target.value; renderSummary(); loadSeries(); };
$('#note').onsubmit = async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  if (body.people === '') delete body.people;
  await call('POST', 'annotations', body);
  e.target.note.value = ''; $('#saved').textContent = 'Saved ' + new Date().toLocaleTimeString();
  loadSeries(); loadSummary();
};
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(loadSeries, 200); });

(async () => { await loadSummary(); loadSeries(); })();
setInterval(async () => { await loadSummary(); loadSeries(); }, 60000);
</script>
@endverbatim
@endsection
