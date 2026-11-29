<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>@yield('title', 'Room Study')</title>
<style>
:root{
  --page:#f9f9f9;--surface:#ffffff;--ink:#191919;--ink2:#666666;--line:#e6e6e6;--grid:#efefef;
  --s1:#257de0;--s2:#f47230;--good:#0aac23;--crit:#dc3c3d;--annot:#8a8a8a;
}
@media (prefers-color-scheme:dark){:root{
  --page:#0b0b0b;--surface:#191919;--ink:#efefef;--ink2:#9c9c9c;--line:#2c2c2c;--grid:#262626;
  --s1:#338ced;--s2:#e76624;--good:#0aac23;--crit:#dc3c3d;--annot:#7a7a7a;
}}
*{box-sizing:border-box}
body{margin:0;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--page);color:var(--ink)}
.wrap{max-width:1180px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:16px}
h1{font-size:20px;margin:0}.sub{color:var(--ink2);font-size:13px}
h2{font-size:13px;font-weight:600;color:var(--ink2);text-transform:uppercase;letter-spacing:.04em;margin:26px 0 10px}
a{color:var(--s1)}
code{font-size:12px;background:var(--grid);padding:1px 5px;border-radius:4px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.tile{cursor:pointer}.tile[aria-current=true]{outline:2px solid var(--s1);outline-offset:-1px}
.tile .k{color:var(--ink2);font-size:12px}.tile .v{font-size:17px;font-weight:650;margin-top:4px}
.tile .m{color:var(--ink2);font-size:12px;margin-top:4px}
.badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600}
.dot{width:8px;height:8px;border-radius:50%;display:inline-block}
.controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--surface)}
.seg button{border:0;background:none;color:var(--ink2);padding:7px 12px;font:inherit;cursor:pointer}
.seg button[aria-pressed=true]{background:var(--ink);color:var(--surface)}
select,input{font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:7px 10px}
.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:12px}
.chart h3{margin:0;font-size:14px}.chart .desc{color:var(--ink2);font-size:12px;margin-bottom:6px}
.legend{display:flex;gap:14px;font-size:12px;color:var(--ink2);margin-bottom:4px}
.legend i{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:5px}
.plot{position:relative}svg{display:block;width:100%;overflow:visible}
svg text{fill:var(--ink2);font-size:11px}
.tip{position:absolute;pointer-events:none;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:6px 9px;font-size:12px;
  box-shadow:0 4px 14px rgba(0,0,0,.12);white-space:nowrap;display:none;z-index:2;font-variant-numeric:tabular-nums}
.tip b{font-weight:600}.empty{color:var(--ink2);font-size:13px;padding:40px 0;text-align:center}
form.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end}
form.grid label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink2)}
.btn{background:var(--s1);color:#fff;border:0;border-radius:8px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer}
.btn.ghost{background:none;color:var(--ink);border:1px solid var(--line);text-decoration:none;display:inline-block;font-weight:500}
table{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}
th,td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
td.n,th.n{text-align:right}th{color:var(--ink2);font-weight:600}
td input{width:130px;padding:5px 8px}
.tablewrap{overflow-x:auto}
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
