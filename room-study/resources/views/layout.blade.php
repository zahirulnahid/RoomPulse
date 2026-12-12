<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>@yield('title', 'RoomPulse')</title>
<link rel="manifest" href="{{ asset('manifest.json') }}">
<meta name="theme-color" content="#0b1020">
<link rel="icon" type="image/svg+xml" href="{{ asset('favicon.svg') }}">
<link rel="apple-touch-icon" href="{{ asset('icons/apple-touch-icon.png') }}">
<link rel="stylesheet" href="{{ asset('css/roompulse.css') }}?v={{ filemtime(public_path('css/roompulse.css')) }}">
<style>
:root{
  --page:#f4f6f9;--surface:#ffffff;--surface2:#f8fafc;--ink:#0f172a;--ink2:#64748b;--line:#e2e8f0;--grid:#f1f5f9;
  --s1:#2563eb;--s2:#f97316;--s3:#8b5cf6;--good:#10b981;--warn:#f59e0b;--crit:#ef4444;--annot:#94a3b8;
}
@media (prefers-color-scheme:dark){:root{
  --page:#090d16;--surface:#111827;--surface2:#1e293b;--ink:#f1f5f9;--ink2:#94a3b8;--line:#1f2937;--grid:#1e293b;
  --s1:#3b82f6;--s2:#fb923c;--s3:#a78bfa;--good:#10b981;--warn:#f59e0b;--crit:#ef4444;--annot:#64748b;
}}
*{box-sizing:border-box}
body{margin:0;font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--page);color:var(--ink);-webkit-font-smoothing:antialiased}
.wrap{max-width:1260px;margin:0 auto;padding:24px 20px 56px}
header{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px}
.brand-mark{width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,var(--s1),var(--s3));display:grid;place-items:center;color:#fff;font-weight:800;font-size:15px;box-shadow:0 4px 12px rgba(37,99,235,.25)}
h1{font-size:20px;font-weight:700;letter-spacing:-.02em;margin:0}.sub{color:var(--ink2);font-size:13px}
h2{font-size:12px;font-weight:700;color:var(--ink2);text-transform:uppercase;letter-spacing:.06em;margin:28px 0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px}
a{color:var(--s1)}
code{font-size:12px;background:var(--grid);padding:2px 6px;border-radius:5px;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
.card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px 18px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.tile{cursor:pointer;transition:border-color .15s,transform .15s,box-shadow .15s}
.tile:hover{border-color:var(--s1);transform:translateY(-1px);box-shadow:0 6px 18px rgba(15,23,42,.06)}
.tile[aria-current=true]{border-color:var(--s1);box-shadow:0 0 0 2px rgba(37,99,235,.18)}
.tile .k{color:var(--ink2);font-size:12px;font-weight:500}.tile .v{font-size:16px;font-weight:700;margin-top:6px}
.tile .m{color:var(--ink2);font-size:12px;margin-top:4px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:14px}
.kpi{padding:14px 16px}.kpi .k{font-size:11.5px;color:var(--ink2);font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.kpi .v{font-size:24px;font-weight:750;margin-top:4px;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.kpi .m{font-size:12px;color:var(--ink2);margin-top:2px}
.badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--surface2);border:1px solid var(--line)}
.pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums}
.pill.ok{background:rgba(16,185,129,.14);color:var(--good)}
.pill.warn{background:rgba(245,158,11,.15);color:var(--warn)}
.pill.err{background:rgba(239,68,68,.14);color:var(--crit)}
.dot{width:8px;height:8px;border-radius:50%;display:inline-block}
.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden;background:var(--surface)}
.seg button{border:0;background:none;color:var(--ink2);padding:7px 12px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;transition:background .15s}
.seg button:hover{color:var(--ink)}
.seg button[aria-pressed=true]{background:var(--s1);color:#fff;font-weight:600}
select,input{font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:9px;padding:7px 11px}
.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:14px}
.chart h3{margin:0;font-size:14.5px;font-weight:700}.chart .desc{color:var(--ink2);font-size:12px;margin-bottom:8px}
.legend{display:flex;gap:14px;font-size:12px;color:var(--ink2);margin-bottom:6px}
.legend i{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:5px}
.plot{position:relative;min-height:180px}svg{display:block;width:100%;overflow:visible}
svg text{fill:var(--ink2);font-size:11px}
.tip{position:absolute;pointer-events:none;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:8px 11px;font-size:12px;
  box-shadow:0 8px 24px rgba(15,23,42,.14);white-space:nowrap;display:none;z-index:2;font-variant-numeric:tabular-nums}
.tip b{font-weight:700}.empty{color:var(--ink2);font-size:13px;padding:56px 0;text-align:center}
form.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end}
form.grid label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink2)}
.btn{background:var(--s1);color:#fff;border:0;border-radius:9px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer;transition:opacity .15s}
.btn:hover{opacity:.92}
.btn.ghost{background:var(--surface);color:var(--ink);border:1px solid var(--line);text-decoration:none;display:inline-flex;align-items:center;gap:6px;font-weight:500}
table{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}
th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
td.n,th.n{text-align:right}th{color:var(--ink2);font-weight:650;font-size:11.5px;text-transform:uppercase;letter-spacing:.03em;background:var(--surface2)}
td input{width:130px;padding:5px 8px}
.tablewrap{overflow-x:auto;max-height:380px;overflow-y:auto}
.ok{color:var(--good);font-size:12px;margin-left:8px}
.login{max-width:360px;margin:12vh auto}.login input{width:100%;margin:6px 0}
.login label{font-size:12px;color:var(--ink2);display:block;margin-top:8px}
.err{color:var(--crit);font-size:13px;margin:6px 0}
</style>
</head>
<body>
@yield('content')
</body>
</html>
