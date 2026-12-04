@extends('layout')
@section('title', 'RoomPulse · Explainable Room Sensing')
@section('content')
<div class="wrap">

<div class="study-banner" id="studyBanner" hidden>
  <div><b id="sbTitle"></b><div style="font-size:12.5px;opacity:.8" id="sbSub"></div></div>
  <div class="controls"><button class="btn" id="sbDone" type="button"></button>
    <button class="btn ghost researcher-exit" id="sbExit" type="button" data-i18n="study.exit"></button></div>
</div>

<header>
  <div class="brand">
    <div class="brand-mark" aria-hidden="true">RP</div>
    <div>
      <h1>RoomPulse</h1>
      <div class="sub" id="sub" data-i18n="loading"></div>
    </div>
  </div>
  <div class="controls">
    <select id="device" aria-label="Room"></select>
    <div class="seg researcher-only expert-only" role="group" aria-label="Time range" id="range">
      <button data-m="15">15m</button><button data-m="60">1h</button><button data-m="360" aria-pressed="true">6h</button>
      <button data-m="1440">24h</button><button data-m="10080">7d</button>
    </div>
    <button class="btn ghost researcher-only" id="modeBtn" type="button" data-i18n="mode.expert"></button>
    <button class="btn ghost" id="privacyBtn" type="button" data-i18n="privacy.detailed"></button>
    <button class="btn ghost" id="helpBtn" type="button" data-i18n="help.btn"></button>
    <button class="btn ghost lang" id="langBtn" type="button" aria-label="Language">বাংলা</button>
    <button class="btn ghost researcher-only" id="refreshBtn" type="button" data-i18n="refresh"></button>
    <form method="post" action="{{ route('logout') }}" style="margin:0" class="researcher-only">@csrf<button class="btn ghost" data-i18n="logout"></button></form>
  </div>
</header>

<nav class="app-nav" role="tablist" aria-label="Sections">
  <a href="#overview" role="tab" data-view="overview" aria-selected="true" data-i18n="nav.overview"></a>
  <a href="#insights" role="tab" data-view="insights" data-i18n="nav.insights"></a>
  <a href="#signals" role="tab" data-view="signals" class="expert-only" data-i18n="nav.signals"></a>
  <a href="#study" role="tab" data-view="study" class="expert-only" data-i18n="nav.study"></a>
  <a href="#data" role="tab" data-view="data" class="expert-only" data-i18n="nav.data"></a>
  <a href="#paper" role="tab" data-view="paper" class="researcher-only expert-only" data-i18n="nav.paper"></a>
</nav>

<div class="page-bar researcher-only" id="pageBar">
  <div class="controls">
    <button type="button" class="btn ghost" id="pageBackBtn" style="padding:5px 11px;font-size:12.5px">← Back</button>
    <span class="sub" id="pageCrumb">Overview</span>
  </div>
  <div class="controls page-jumps" aria-label="Quick page navigation">
    <button type="button" class="btn ghost" data-jump="overview" data-i18n="nav.overview"></button>
    <button type="button" class="btn ghost" data-jump="insights" data-i18n="nav.insights"></button>
    <button type="button" class="btn ghost expert-only" data-jump="signals" data-i18n="nav.signals"></button>
    <button type="button" class="btn ghost expert-only" data-jump="study" data-i18n="nav.study"></button>
    <button type="button" class="btn ghost expert-only" data-jump="data" data-i18n="nav.data"></button>
    <button type="button" class="btn ghost expert-only" data-jump="paper" data-i18n="nav.paper"></button>
  </div>
</div>

{{-- ============ OVERVIEW ============ --}}
<section class="view active" id="view-overview" aria-label="Overview">
  <div class="card onboard-banner" id="onboardBanner" hidden>
    <div><b data-i18n="help.banner_title"></b> <span class="sub" data-i18n="help.banner_sub"></span></div>
    <div class="controls">
      <button class="btn" type="button" id="openGuideBannerBtn" style="padding:5px 11px;font-size:12.5px" data-i18n="help.open"></button>
      <button class="btn ghost" type="button" id="dismissOnboardBtn" style="padding:5px 11px;font-size:12.5px">Dismiss</button>
    </div>
  </div>
  <div class="controls" id="hiddenBar" style="margin-bottom:12px;display:none">
    <span class="sub" id="hiddenCount"></span>
    <button class="btn ghost" id="toggleHiddenBtn" type="button" style="padding:4px 10px;font-size:12px"></button>
  </div>
  <div class="rooms" id="rooms"></div>
</section>

{{-- ============ INSIGHTS (4 interface tiers) ============ --}}
<section class="view" id="view-insights" aria-label="Room insights">
  <div class="tierbar">
    <h2 style="margin:0"><span id="insTitle"></span></h2>
    <div class="controls">
      <div class="seg researcher-only expert-only" role="group" aria-label="Source mode" id="sourceSeg">
        <button data-src="live" aria-pressed="true" data-i18n="src.live"></button>
        <button data-src="scenarios" data-i18n="src.scenarios"></button>
      </div>
      <div class="seg researcher-only expert-only" role="group" aria-label="Interface tier" id="tierSeg">
        <button data-tier="1">1 · <span data-i18n="tier.1"></span></button>
        <button data-tier="2">2 · <span data-i18n="tier.2"></span></button>
        <button data-tier="3">3 · <span data-i18n="tier.3"></span></button>
        <button data-tier="4" aria-pressed="true">4 · <span data-i18n="tier.4"></span></button>
      </div>
    </div>
  </div>
  <div id="scenarioNav" class="card scenario-bar" hidden></div>
  <div id="insBody"></div>
</section>

{{-- ============ SIGNALS (charts, KPIs, logs) ============ --}}
<section class="view" id="view-signals" aria-label="Signals">
  <div id="signalsSummary" style="margin-bottom:12px"></div>
  <div class="kpis" id="kpis" style="margin-top:0"></div>
  <h2><span><span data-i18n="signals.title"></span> <span id="devname" style="text-transform:none;letter-spacing:0"></span></span></h2>
  <div class="charts">
    <div class="card chart"><h3 data-i18n="chart.gas"></h3><div class="desc" data-i18n="chart.gas.d"></div>
      <div class="legend"><span><i style="background:var(--s1)"></i>MQ-2</span><span><i style="background:var(--s2)"></i>MQ-135</span></div>
      <div class="plot" id="c-gas"></div></div>
    <div class="card chart"><h3 data-i18n="chart.sound"></h3><div class="desc" data-i18n="chart.sound.d"></div><div class="plot" id="c-sound"></div></div>
    <div class="card chart"><h3 data-i18n="chart.motion"></h3><div class="desc" data-i18n="chart.motion.d"></div><div class="plot" id="c-motion"></div></div>
    <div class="card chart"><h3 data-i18n="chart.wifi"></h3><div class="desc" data-i18n="chart.wifi.d"></div><div class="plot" id="c-wifi"></div></div>
    <div class="card chart"><h3 data-i18n="chart.vib"></h3><div class="desc" data-i18n="chart.vib.d"></div><div class="plot" id="c-vib"></div></div>
  </div>

  <h2>
    <span data-i18n="logs.title"></span>
    <span class="controls" style="text-transform:none;letter-spacing:0;font-weight:500">
      <span class="seg" role="group" id="logTabs">
        <button data-tab="ingest" aria-pressed="true" data-i18n="logs.ingest"></button>
        <button data-tab="readings" data-i18n="logs.readings"></button>
      </span>
      <select id="logFilter" aria-label="Filter logs" style="padding:5px 9px;font-size:12.5px">
        <option value="all">All statuses</option><option value="ok">200 OK only</option><option value="err">Errors only</option>
      </select>
    </span>
  </h2>
  <div class="card">
    <div class="tablewrap" id="panel-ingest">
      <table id="ingestLogs"><thead><tr><th>Time</th><th>Device ID</th><th>IP</th><th>Status</th><th class="n">Records</th><th>Message</th></tr></thead><tbody></tbody></table>
    </div>
    <div class="tablewrap" id="panel-readings" style="display:none">
      <table id="readingsLogs"><thead><tr><th>Time</th><th>Source</th><th class="n">MQ-2 (avg/max)</th><th class="n">MQ-135 (avg/max)</th><th class="n">Sound (avg/max)</th><th class="n">Motion</th><th class="n">Vib</th><th class="n">WiFi</th><th class="n">RSSI</th></tr></thead><tbody></tbody></table>
    </div>
  </div>
</section>

{{-- ============ STUDY ============ --}}
<section class="view" id="view-study" aria-label="Study">
  <div class="two">
    <div class="card">
      <h3 style="margin-top:0" data-i18n="study.new"></h3>
      <form class="grid" id="newParticipant">
        <label><span data-i18n="study.code"></span><input name="code" placeholder="P01" maxlength="20"></label>
        <label><span data-i18n="study.group"></span><input name="group" placeholder="student / staff"></label>
        <label><span>Age Group</span><select name="age_group"><option value="">—</option><option value="18-24">18–24</option><option value="25-34">25–34</option><option value="35-44">35–44</option><option value="45+">45+</option></select></label>
        <label><span>Tech Experience</span><select name="tech_level"><option value="">—</option><option value="novice">Novice</option><option value="occasional">Occasional</option><option value="expert">Expert</option></select></label>
        <label><span>Living / Space</span><select name="living_context"><option value="">—</option><option value="dorm_shared">Dorm / Shared flat</option><option value="home_family">Family home</option><option value="office_lab">Office / Lab</option><option value="solo">Solo room</option></select></label>
        <label><span data-i18n="study.lang"></span><select name="language"><option value="en">English</option><option value="bn">বাংলা</option></select></label>
        <label style="grid-column:1/-1;flex-direction:row;align-items:center;gap:8px;color:var(--ink)">
          <input type="checkbox" name="consent" value="1" style="width:auto" required> <span data-i18n="study.consent"></span></label>
        <div><button class="btn" data-i18n="study.create"></button></div>
      </form>
      <p class="muted" style="font-size:12.5px;margin-bottom:0" data-i18n="study.how"></p>
    </div>
    <div class="card">
      <h3 style="margin-top:0" data-i18n="study.results"></h3>
      <div class="tablewrap"><table class="results" id="resultsTable"><thead><tr>
        <th data-i18n="study.tier"></th><th>n</th><th data-i18n="study.acc"></th><th>S3 False-Alarm</th><th>S6 Fault</th><th data-i18n="study.lat"></th>
        <th>SUS (M±SD)</th><th data-i18n="study.trust"></th><th data-i18n="study.under"></th><th data-i18n="study.load"></th>
        <th data-i18n="study.priv"></th><th>SEQ</th><th data-i18n="study.time"></th><th data-i18n="study.fb"></th><th data-i18n="study.why"></th>
      </tr></thead><tbody></tbody></table></div>
      <div class="controls" style="margin-top:10px">
        <a class="btn ghost" href="{{ url('data/study/export/study_participants') }}">Participants CSV</a>
        <a class="btn ghost" href="{{ url('data/study/export/study_decisions') }}">Decisions CSV</a>
        <a class="btn ghost" href="{{ url('data/study/export/questionnaire_responses') }}">Questionnaires CSV</a>
        <a class="btn ghost" href="{{ url('data/study/export/insight_feedback') }}">Feedback CSV</a>
        <a class="btn ghost" href="{{ url('data/study/export/ui_events') }}">Interaction log CSV</a>
      </div>
    </div>
  </div>
  <h2 data-i18n="study.participants"></h2>
  <div class="card tablewrap"><table id="participants"><thead><tr>
    <th data-i18n="study.code"></th><th data-i18n="study.group"></th><th>Profile</th><th data-i18n="study.order"></th><th data-i18n="study.progress"></th><th data-i18n="study.lang"></th><th>Interview</th><th></th>
  </tr></thead><tbody></tbody></table></div>
</section>

{{-- ============ DATA & DEVICES ============ --}}
<section class="view" id="view-data" aria-label="Data">
  <h2 style="margin-top:0" data-i18n="note.title"></h2>
  <div class="card">
    <form class="grid" id="note">
      <label><span data-i18n="note.room"></span><input name="room" id="noteRoom" placeholder="Room 1"></label>
      <label><span data-i18n="note.people"></span><input name="people" type="number" min="0" max="1000"></label>
      <label><span data-i18n="note.activity"></span><select name="activity">
        <option value="">—</option><option>Empty</option><option>Working / studying</option><option>Meeting / talking</option>
        <option>Class / lecture</option><option>Eating / cooking</option><option>Sleeping</option><option>Cleaning</option><option>Window opened</option><option>Other</option></select></label>
      <label style="grid-column:span 2"><span data-i18n="note.note"></span><input name="note" placeholder="e.g. window opened, 2 guests arrived"></label>
      <div><button class="btn" type="submit" data-i18n="note.save"></button><span class="ok" id="saved"></span></div>
    </form>
    <div class="sub" style="margin-top:8px" data-i18n="note.help"></div>
  </div>

  <h2 data-i18n="devices.title"></h2>
  <div class="card tablewrap"><table id="devices"><thead><tr>
    <th>Device ID</th><th>Name</th><th>Room</th><th>Status</th><th>Last push</th><th class="n">RSSI</th><th>Firmware</th><th>Logging</th><th></th>
  </tr></thead><tbody></tbody></table>
  <div class="sub" style="margin-top:8px" data-i18n="devices.help"></div></div>

  <h2 data-i18n="export.title"></h2>
  <div class="card">
    <div class="controls">
      <a class="btn ghost" id="exReadings">Readings CSV</a>
      <a class="btn ghost" id="exScans">WiFi scans CSV</a>
      <a class="btn ghost" href="{{ url('data/annotations') }}?format=csv&from=0">Notes CSV</a>
      <a class="btn ghost" href="{{ url('data/devices') }}?format=csv">Devices CSV</a>
      <span class="sub" id="counts"></span>
    </div>
    <div class="sub" style="margin-top:8px">API: <code>{{ url('api/v1/readings') }}?device=…&amp;from=2026-12-01&amp;to=2026-12-08</code>,
      <code>{{ url('api/v1/insights') }}?device=…</code> · header <code>Authorization: Bearer &lt;read token&gt;</code></div>
  </div>
</section>

{{-- ============ PAPER STUDIO (IEEE LaTeX Editor & Live Preview) ============ --}}
<section class="view researcher-only" id="view-paper" aria-label="Paper Studio">
  <div class="card paper-toolbar">
    <div class="controls">
      <strong id="paperCurrentFile">main.tex</strong>
      <span class="sub" id="paperSaveState">Ready</span>
      <span class="pill ok" id="paperCompilerBadge">Checking compiler…</span>
    </div>
    <div class="controls">
      <button class="btn ghost" type="button" id="paperSaveBtn">Save</button>
      <button class="btn" type="button" id="paperCompileBtn" style="background:var(--good)">Recompile</button>
      <div class="seg" role="group" id="paperPreviewMode">
        <button type="button" data-mode="pdf" aria-pressed="true">PDF</button>
        <button type="button" data-mode="draft">IEEE Live Draft</button>
      </div>
      <div class="controls" id="paperZoomCtrl" style="gap:4px">
        <button class="btn ghost" type="button" id="paperZoomOut" style="padding:5px 8px">−</button>
        <span class="sub" id="paperZoomVal" style="min-width:38px;text-align:center">100%</span>
        <button class="btn ghost" type="button" id="paperZoomIn" style="padding:5px 8px">+</button>
      </div>
      <a class="btn ghost" id="paperDownloadPdf" href="{{ url('paper/pdf') }}?download=1" style="display:none">Download PDF</a>
      <a class="btn ghost" href="{{ url('paper/export-zip') }}">Export ZIP</a>
      <button class="btn ghost" type="button" id="paperOverleafBtn" title="Open main.tex directly in Overleaf">Open in Overleaf</button>
      <button class="btn ghost" type="button" id="paperPrintDraft">Print / Save PDF</button>
    </div>
  </div>

  <div class="paper-shell">
    <aside class="card paper-tree">
      <div class="controls" style="justify-content:space-between;margin-bottom:8px">
        <span class="state"><span class="k">File tree</span></span>
        <div class="controls">
          <button class="btn ghost" type="button" id="paperNewFileBtn" style="padding:4px 8px;font-size:12px">+ File</button>
          <label class="btn ghost" style="padding:4px 8px;font-size:12px;cursor:pointer">
            Upload
            <input type="file" id="paperUploadInput" accept=".png,.jpg,.jpeg,.pdf,.svg,.eps,.cls,.sty,.bib,.tex" hidden>
          </label>
        </div>
      </div>
      <div id="paperFileList" class="paper-files"></div>

      <div class="paper-outline-head"><span class="state"><span class="k">File outline</span></span></div>
      <div id="paperOutline" class="paper-outline"></div>

      <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:6px">
        <label class="btn ghost" style="width:100%;justify-content:center;font-size:12px;cursor:pointer">
          Upload main.pdf
          <input type="file" id="paperUploadPdfInput" accept=".pdf" hidden>
        </label>
        <button class="btn ghost" type="button" id="paperResetBtn" style="width:100%;justify-content:center;font-size:12px">Restore Latest Template</button>
      </div>
    </aside>

    <div class="card paper-editor-pane">
      <div class="paper-snippets">
        <button class="btn ghost" type="button" id="paperUndoBtn" title="Undo">↺</button>
        <button class="btn ghost" type="button" id="paperRedoBtn" title="Redo">↻</button>
        <button class="btn ghost" type="button" data-wrap="bold" title="Bold"><b>B</b></button>
        <button class="btn ghost" type="button" data-wrap="italic" title="Italic"><i>I</i></button>
        <button class="btn ghost" type="button" data-wrap="math" title="Math">Σ</button>
        <button class="btn ghost" type="button" data-snip="section">+ Sec</button>
        <button class="btn ghost" type="button" data-snip="figure">+ Fig</button>
        <button class="btn ghost" type="button" data-snip="table">+ Table</button>
        <button class="btn ghost" type="button" data-snip="list">+ List</button>
        <button class="btn ghost" type="button" data-snip="cite">+ Cite</button>
        <button class="btn ghost" type="button" id="paperFindBtn" title="Find text">🔍</button>
        <span class="sub" id="paperCursorInfo" style="margin-left:auto">Ln 1</span>
      </div>
      <div class="paper-code-wrap">
        <pre id="paperLineNums" class="paper-lines" aria-hidden="true">1</pre>
        <textarea id="paperCode" spellcheck="false" aria-label="LaTeX source editor"></textarea>
      </div>
    </div>

    <div class="card paper-preview-pane">
      <div id="paperPdfWrap" class="paper-preview-body">
        <iframe id="paperPdfFrame" title="Compiled IEEE PDF Preview" hidden></iframe>
        <div id="paperPdfEmpty" class="paper-empty"></div>
      </div>
      <div id="paperDraftWrap" class="paper-preview-body" hidden>
        <div class="paper-draft-bg">
          <article id="paperDraftSheet" class="ieee-sheet"></article>
        </div>
      </div>
      <details class="why" id="paperLogBox" style="margin-top:10px">
        <summary>Compiler Log</summary>
        <pre id="paperLogPre" class="paper-log"></pre>
      </details>
    </div>
  </div>
</section>

</div>

{{-- questionnaire modal --}}
<div class="modal" id="qModal" role="dialog" aria-modal="true" aria-labelledby="qTitle">
  <form class="card" id="qForm">
    <h2 id="qTitle" style="margin-top:0;text-transform:none;letter-spacing:0;font-size:18px;color:var(--ink)"></h2>
    <p class="muted" id="qIntro" style="margin-top:0"></p>
    <div id="qItems"></div>
    <div class="controls" style="margin-top:14px;justify-content:flex-end"><span class="err" id="qErr"></span><button type="button" class="btn ghost" id="qCancel">Cancel</button><button class="btn" id="qSubmit"></button></div>
  </form>
</div>

{{-- onboarding 1-min guide modal --}}
<div class="modal" id="guideModal" role="dialog" aria-modal="true" aria-labelledby="guideTitle">
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <h2 id="guideTitle" style="margin:0;text-transform:none;letter-spacing:0;font-size:18px;color:var(--ink)"></h2>
      <button type="button" class="btn ghost" id="guideCloseBtn" style="padding:5px 10px">✕</button>
    </div>
    <div id="guideBody" style="margin-top:12px"></div>
    <div class="controls" style="margin-top:14px;justify-content:flex-end">
      <button type="button" class="btn" id="guideDoneBtn">Got it</button>
    </div>
  </div>
</div>

{{-- participant informed consent modal --}}
<div class="modal" id="consentModal" role="dialog" aria-modal="true" aria-labelledby="consentTitle">
  <div class="card">
    <h2 id="consentTitle" style="margin-top:0;text-transform:none;letter-spacing:0;font-size:18px;color:var(--ink)"></h2>
    <div id="consentBody" style="font-size:13.5px;line-height:1.55"></div>
    <div class="controls" style="margin-top:16px;justify-content:flex-end">
      <button type="button" class="btn ghost" id="consentDeclineBtn">Cancel</button>
      <button type="button" class="btn" id="consentAcceptBtn">I Understand &amp; Agree — Begin</button>
    </div>
  </div>
</div>

{{-- post-study qualitative interview modal --}}
<div class="modal" id="qualModal" role="dialog" aria-modal="true" aria-labelledby="qualTitle">
  <form class="card" id="qualForm">
    <h2 id="qualTitle" style="margin-top:0;text-transform:none;letter-spacing:0;font-size:18px;color:var(--ink)"></h2>
    <p class="muted" id="qualIntro" style="margin-top:0"></p>
    <div id="qualFields" class="stack"></div>
    <div class="controls" style="margin-top:14px;justify-content:flex-end">
      <span class="err" id="qualErr"></span>
      <button type="button" class="btn ghost" id="qualSkipBtn">Skip</button>
      <button type="submit" class="btn" id="qualSubmitBtn">Save &amp; Finish Study</button>
    </div>
  </form>
</div>

<script>
window.RP = {
  base: @json(url('/')),
  csrf: document.querySelector('meta[name=csrf-token]').content,
  user: @json(auth()->user()->only('id', 'name')),
};
</script>
<script src="{{ asset('js/paper-studio.js') }}?v={{ file_exists(public_path('js/paper-studio.js')) ? filemtime(public_path('js/paper-studio.js')) : 1 }}"></script>
<script src="{{ asset('js/roompulse.js') }}?v={{ file_exists(public_path('js/roompulse.js')) ? filemtime(public_path('js/roompulse.js')) : 1 }}"></script>
@endsection
