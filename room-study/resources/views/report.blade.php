<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RoomPulse Report · {{ $device?->room ?: ($device?->device_id ?? 'All Devices') }}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:28px;font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a;background:#fff}
  .wrap{max-width:960px;margin:0 auto}
  .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:18px}
  h1{margin:0;font-size:20px}
  .meta{color:#475569;font-size:12px;margin-top:4px}
  .actions{display:flex;gap:8px}
  .btn{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
  .btn.ghost{background:#f1f5f9;color:#0f172a}
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:20px}
  .stat{border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px}
  .stat .k{font-size:11px;text-transform:uppercase;color:#64748b;font-weight:600}
  .stat .v{font-size:18px;font-weight:700;margin-top:3px}
  h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#475569;margin:20px 0 8px}
  table{width:100%;border-collapse:collapse;font-size:11.5px;font-variant-numeric:tabular-nums}
  th,td{padding:5px 7px;border-bottom:1px solid #e2e8f0;text-align:left}
  th{background:#f8fafc;color:#475569;font-weight:600}
  td.n,th.n{text-align:right}
  @media print{
    body{padding:0}
    .actions{display:none}
  }
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div>
      <h1>RoomPulse · Sensor Report</h1>
      <div class="meta">
        Device: <strong>{{ $device?->name ?: ($device?->device_id ?? 'All') }}</strong>
        @if($device?->room) · Room: <strong>{{ $device->room }}</strong>@endif
        · Range: {{ date('Y-m-d H:i', $from) }} to {{ date('Y-m-d H:i', $to) }}
        · Generated: {{ date('Y-m-d H:i:s') }}
      </div>
    </div>
    <div class="actions">
      <button class="btn" onclick="window.print()">Save as PDF / Print</button>
      <a class="btn ghost" href="{{ url('/') }}">Back to Dashboard</a>
    </div>
  </div>

  <div class="stats">
    <div class="stat"><div class="k">Readings</div><div class="v">{{ $readings->count() }}</div></div>
    <div class="stat"><div class="k">MQ-2 Avg / Max</div><div class="v">{{ $readings->count() ? round($readings->avg('mq2_avg')) : '—' }} / {{ $readings->max('mq2_max') ?? '—' }}</div></div>
    <div class="stat"><div class="k">MQ-135 Avg / Max</div><div class="v">{{ $readings->count() ? round($readings->avg('mq135_avg')) : '—' }} / {{ $readings->max('mq135_max') ?? '—' }}</div></div>
    <div class="stat"><div class="k">Sound Peak</div><div class="v">{{ $readings->max('sound_max') ?? '—' }}</div></div>
    <div class="stat"><div class="k">Total Motion</div><div class="v">{{ $readings->sum('motion_s') }}s</div></div>
    <div class="stat"><div class="k">Vibration Events</div><div class="v">{{ $readings->sum('vib_events') }}</div></div>
  </div>

  @if($annotations->isNotEmpty())
  <h2>Ground-truth Notes ({{ $annotations->count() }})</h2>
  <table>
    <thead><tr><th>Time</th><th>Room</th><th class="n">People</th><th>Activity</th><th>Note</th></tr></thead>
    <tbody>
      @foreach($annotations as $a)
      <tr><td>{{ $a->ts }}</td><td>{{ $a->room ?: '—' }}</td><td class="n">{{ $a->people ?? '—' }}</td><td>{{ $a->activity ?: '—' }}</td><td>{{ $a->note ?: '—' }}</td></tr>
      @endforeach
    </tbody>
  </table>
  @endif

  <h2>Minute-by-Minute Readings ({{ $readings->count() }})</h2>
  <table>
    <thead><tr><th>Time</th><th class="n">MQ-2</th><th class="n">MQ-135</th><th class="n">Sound</th><th class="n">Motion</th><th class="n">Vib</th><th class="n">WiFi</th><th class="n">RSSI</th></tr></thead>
    <tbody>
      @forelse($readings as $r)
      <tr>
        <td>{{ $r->ts }}</td>
        <td class="n">{{ $r->mq2_avg }} / {{ $r->mq2_max }}</td>
        <td class="n">{{ $r->mq135_avg }} / {{ $r->mq135_max }}</td>
        <td class="n">{{ $r->sound_avg }} / {{ $r->sound_max }}</td>
        <td class="n">{{ $r->motion_events }} ({{ $r->motion_s }}s)</td>
        <td class="n">{{ $r->vib_events }}</td>
        <td class="n">{{ $r->wifi_devices ?? '—' }}</td>
        <td class="n">{{ $r->rssi ?? '—' }}</td>
      </tr>
      @empty
      <tr><td colspan="8" style="text-align:center;color:#64748b;padding:18px">No readings in this range</td></tr>
      @endforelse
    </tbody>
  </table>
</div>
<script>window.addEventListener('load', () => setTimeout(() => window.print(), 250));</script>
</body>
</html>
