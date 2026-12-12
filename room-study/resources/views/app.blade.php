<!doctype html>
<html lang="en" data-theme="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="theme-color" content="#0b1020">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="RoomPulse">
<title>RoomPulse</title>
<link rel="manifest" href="{{ asset('manifest.json') }}">
<link rel="icon" type="image/svg+xml" href="{{ asset('favicon.svg') }}">
<link rel="icon" type="image/png" sizes="32x32" href="{{ asset('icons/favicon-32.png') }}">
<link rel="apple-touch-icon" href="{{ asset('icons/apple-touch-icon.png') }}">
<link rel="stylesheet" href="{{ asset('css/app.css') }}?v={{ filemtime(public_path('css/app.css')) }}">
<script>
  (function () { var t = localStorage.getItem('rp.theme') || 'auto'; document.documentElement.dataset.theme = t; })();
  window.RP = {
    base: @json(rtrim(url('/'), '/')),
    user: @json(auth()->user()?->name ?? ''),
    csrf: @json(csrf_token()),
  };
</script>
</head>
<body>

<div class="app" id="app">
  <header class="top">
    <div class="brand">
      <img src="{{ asset('icons/logo.svg') }}" alt="" width="36" height="36">
      <div>
        <div class="hello" id="hello">Hello</div>
        <div class="date" id="today"></div>
      </div>
    </div>
    <button class="icon-btn" id="refreshBtn" aria-label="Refresh">
      <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/></svg>
    </button>
  </header>

  <div class="ptr" id="ptr"><span></span></div>
  <div class="offline" id="offline" hidden></div>

  <main id="main">
    <!-- HOME -->
    <section class="tab active" id="tab-home">
      <div class="hero" id="hero"></div>
      <div class="section-title"><span data-t="rooms">Rooms</span><span class="muted" id="roomCount"></span></div>
      <div class="rooms" id="rooms">
        <div class="room skeleton"></div><div class="room skeleton"></div>
      </div>
    </section>

    <!-- INSIGHTS -->
    <section class="tab" id="tab-insights">
      <h1 class="page-title" data-t="insights">Insights</h1>
      <p class="page-sub" data-t="insightsSub">What the sensors suggest right now, and why.</p>
      <div id="insightList"></div>
    </section>

    <!-- TRENDS -->
    <section class="tab" id="tab-trends">
      <h1 class="page-title" data-t="trends">Trends</h1>
      <div class="chips" id="trendRooms"></div>
      <div class="seg" id="trendRange">
        <button data-h="6" aria-pressed="true">6h</button>
        <button data-h="24">24h</button>
        <button data-h="168">7d</button>
      </div>
      <div id="trendCharts"></div>
    </section>

    <!-- SETTINGS -->
    <section class="tab" id="tab-settings">
      <h1 class="page-title" data-t="settings">Settings</h1>
      <div id="settings"></div>
    </section>
  </main>

  <!-- ROOM DETAIL SHEET -->
  <div class="sheet" id="sheet" aria-hidden="true">
    <div class="sheet-head">
      <button class="icon-btn" id="sheetBack" aria-label="Back">
        <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>
      </button>
      <div class="sheet-title"><div id="sheetName"></div><div class="muted small" id="sheetMeta"></div></div>
      <button class="icon-btn" id="sheetEdit" aria-label="Rename room">
        <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg>
      </button>
    </div>
    <div class="sheet-body" id="sheetBody"></div>
  </div>

  <nav class="tabbar" id="tabbar">
    <button data-tab="home" aria-current="page">
      <svg viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg>
      <span data-t="home">Home</span>
    </button>
    <button data-tab="insights">
      <svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg>
      <span data-t="insights">Insights</span><i class="badge-dot" id="insBadge" hidden></i>
    </button>
    <button data-tab="trends">
      <svg viewBox="0 0 24 24"><path d="M3 17l5-5 4 4 8-8M15 8h5v5"/></svg>
      <span data-t="trends">Trends</span>
    </button>
    <button data-tab="settings">
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>
      <span data-t="settings">Settings</span>
    </button>
  </nav>
</div>

<form id="logoutForm" method="post" action="{{ url('logout') }}" hidden>@csrf</form>
<script src="{{ asset('js/app.js') }}?v={{ filemtime(public_path('js/app.js')) }}"></script>
</body>
</html>
