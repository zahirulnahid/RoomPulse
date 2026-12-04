(() => {
  const { base, csrf } = window.RP || { base: '', csrf: '' };
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let currentFile = 'main.tex';
  let files = [];
  let dirty = false;
  let loaded = false;
  let previewMode = 'pdf';
  let bibKeys = [];
  let compilerKind = 'none';

  async function req(method, path, body, isMultipart = false) {
    const headers = { 'Accept': 'application/json', 'X-CSRF-TOKEN': csrf };
    if (!isMultipart && body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${base}/paper/${path}`, {
      method,
      credentials: 'same-origin',
      headers,
      body: isMultipart ? body : (body !== undefined ? JSON.stringify(body) : undefined),
    });
    if (res.status === 401 || res.status === 419) { location.reload(); throw new Error('auth'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
    return data;
  }

  function setStatus(txt, isDirty = false) {
    dirty = isDirty;
    const el = $('#paperSaveState');
    if (el) el.textContent = txt;
  }

  function parseBibKeys(bibText) {
    const keys = [];
    const re = /@\w+\s*\{\s*([^,\s]+)\s*,/g;
    let m;
    while ((m = re.exec(bibText || '')) !== null) keys.push(m[1]);
    return keys;
  }

  function renderFileTree() {
    const box = $('#paperFileList');
    if (!box) return;
    box.innerHTML = files.map(f => {
      const icon = f.image ? '🖼' : f.ext === 'bib' ? '📚' : '📄';
      const active = f.path === currentFile ? 'active' : '';
      const del = f.path === 'main.tex' ? '' : `<button type="button" class="p-del" data-del="${esc(f.path)}" title="Delete">✕</button>`;
      return `<div class="paper-file ${active}" data-path="${esc(f.path)}" data-edit="${f.editable ? '1' : '0'}" data-img="${f.image ? '1' : '0'}">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${icon} ${esc(f.path)}</span>${del}
      </div>`;
    }).join('');

    box.querySelectorAll('.paper-file').forEach(row => {
      row.onclick = async e => {
        if (e.target.closest('.p-del')) return;
        const path = row.dataset.path;
        if (row.dataset.edit === '1') {
          await openFile(path);
        } else if (row.dataset.img === '1') {
          insertSnippet(`\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=\\linewidth]{${path}}\n  \\caption{Describe ${path}.}\n  \\label{fig:${path.replace(/[^a-z0-9]/gi, '_')}}\n\\end{figure}\n`);
        }
      };
    });

    box.querySelectorAll('.p-del').forEach(btn => {
      btn.onclick = async e => {
        e.stopPropagation();
        const path = btn.dataset.del;
        if (!confirm(`Delete ${path}?`)) return;
        await req('DELETE', 'file', { path });
        if (currentFile === path) currentFile = 'main.tex';
        await refreshIndex();
      };
    });
  }

  async function openFile(path) {
    if (dirty && currentFile !== path) await saveCurrentFile();
    const res = await req('GET', `file?path=${encodeURIComponent(path)}`);
    currentFile = res.path;
    $('#paperCurrentFile').textContent = currentFile;
    $('#paperCode').value = res.content;
    setStatus('Saved', false);
    if (currentFile.endsWith('.bib')) bibKeys = parseBibKeys(res.content);
    renderFileTree();
    if (previewMode === 'draft' && currentFile.endsWith('.tex')) renderLiveDraft();
  }

  async function saveCurrentFile() {
    if (!currentFile) return;
    setStatus('Saving…', true);
    const content = $('#paperCode').value;
    await req('PUT', 'file', { path: currentFile, content });
    if (currentFile.endsWith('.bib')) bibKeys = parseBibKeys(content);
    setStatus('Saved', false);
  }

  function insertSnippet(text) {
    const ta = $('#paperCode');
    if (!ta) return;
    const s = ta.selectionStart || 0, e = ta.selectionEnd || 0;
    ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
    ta.selectionStart = ta.selectionEnd = s + text.length;
    ta.focus();
    setStatus('Unsaved changes', true);
    if (previewMode === 'draft') renderLiveDraft();
  }

  function updatePreview(hasPdf, compiler, logText = '') {
    compilerKind = compiler;
    const badge = $('#paperCompilerBadge');
    if (badge) {
      badge.textContent = compiler === 'local' ? 'pdflatex ready' : compiler === 'remote' ? 'remote compiler' : 'Draft / Upload PDF mode';
      badge.className = 'pill ' + (compiler === 'none' ? 'warn' : 'ok');
    }
    if (logText) $('#paperLogPre').textContent = logText;
    const dl = $('#paperDownloadPdf');
    if (dl) dl.style.display = hasPdf ? 'inline-flex' : 'none';

    const frame = $('#paperPdfFrame');
    const empty = $('#paperPdfEmpty');
    if (hasPdf) {
      frame.hidden = false;
      empty.hidden = true;
      frame.src = `${base}/paper/pdf?v=${Date.now()}`;
    } else {
      frame.hidden = true;
      empty.hidden = false;
      empty.innerHTML = compiler === 'none'
        ? `<b>No server-side <code>pdflatex</code> detected (normal on cPanel shared hosting).</b><br><br>
           You have three seamless options:<br>
           1. Click <b>IEEE Live Draft</b> above to preview your two-column IEEE layout instantly and print/save as PDF.<br>
           2. Click <b>Export ZIP</b> to download the entire project (with images &amp; <code>references.bib</code>) for Overleaf or local BasicTeX.<br>
           3. Upload a locally compiled <code>main.pdf</code> on the left sidebar to host and preview the official PDF right here.`
        : `Click <b>Recompile</b> to generate the IEEE two-column PDF preview.`;
    }
  }

  function renderLiveDraft() {
    const tex = currentFile.endsWith('.tex') ? $('#paperCode').value : '';
    const sheet = $('#paperDraftSheet');
    if (!sheet) return;
    if (!tex) {
      sheet.innerHTML = '<div class="muted">Select a .tex file (e.g., main.tex) to preview the IEEE two-column layout.</div>';
      return;
    }

    const grab = (re, fb = '') => { const m = tex.match(re); return m ? m[1].trim() : fb; };
    const cleanTex = s => esc(s)
      .replace(/\\textbf\{([^}]*)\}/g, '<b>$1</b>')
      .replace(/\\textit\{([^}]*)\}/g, '<i>$1</i>')
      .replace(/\\emph\{([^}]*)\}/g, '<em>$1</em>')
      .replace(/\\textless\s*/g, '&lt;')
      .replace(/\\textgreater\s*/g, '&gt;')
      .replace(/\\cite\{([^}]*)\}/g, (_, keys) => '[' + keys.split(',').map(k => {
        const idx = bibKeys.indexOf(k.trim());
        return idx >= 0 ? idx + 1 : k.trim();
      }).join(', ') + ']')
      .replace(/---/g, '—').replace(/--/g, '–').replace(/\\\$/g, '$').replace(/\\&amp;/g, '&amp;');

    const title = cleanTex(grab(/\\title\{([\s\S]*?)\}\s*\n/));
    const abs = cleanTex(grab(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/));
    const kw = cleanTex(grab(/\\begin\{IEEEkeywords\}([\s\S]*?)\\end\{IEEEkeywords\}/));

    const bodyRaw = grab(/\\maketitle([\s\S]*?)\\bibliographystyle/, grab(/\\begin\{document\}([\s\S]*?)\\end\{document\}/));
    let body = bodyRaw
      .replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, '')
      .replace(/\\begin\{IEEEkeywords\}[\s\S]*?\\end\{IEEEkeywords\}/g, '')
      .replace(/%.*$/gm, '');

    body = body
      .replace(/\\section\{([^}]*)\}/g, (_, t) => `<h3>${cleanTex(t)}</h3>`)
      .replace(/\\subsection\{([^}]*)\}/g, (_, t) => `<h4>${cleanTex(t)}</h4>`)
      .replace(/\\begin\{figure\}[\s\S]*?\\includegraphics(?:\[[^\]]*\])?\{([^}]*)\}[\s\S]*?\\caption\{([^}]*)\}[\s\S]*?\\end\{figure\}/g,
        (_, path, cap) => `<div class="ieee-fig"><img src="${base}/paper/asset?path=${encodeURIComponent(path.trim())}" alt="${esc(cap)}"><div class="ieee-cap">Fig. ${cleanTex(cap)}</div></div>`)
      .replace(/\\begin\{table\}[\s\S]*?\\caption\{([^}]*)\}[\s\S]*?\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}[\s\S]*?\\end\{table\}/g,
        (_, cap, rows) => {
          const lines = rows.replace(/\\toprule|\\midrule|\\bottomrule/g, '').split('\\\\').map(r => r.trim()).filter(Boolean);
          const trs = lines.map((line, i) => `<tr>${line.split('&').map(c => `<${i === 0 ? 'th' : 'td'}>${cleanTex(c.trim())}</${i === 0 ? 'th' : 'td'}>`).join('')}</tr>`).join('');
          return `<div class="ieee-cap" style="text-align:center;font-weight:700;margin-top:6px">TABLE: ${cleanTex(cap)}</div><table class="ieee-tbl">${trs}</table>`;
        })
      .replace(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g, (_, inner) => `<ul>${inner.replace(/\\item\s*/g, '<li>')}</ul>`)
      .replace(/\\begin\{enumerate\}([\s\S]*?)\\end\{enumerate\}/g, (_, inner) => `<ol>${inner.replace(/\\item\s*/g, '<li>')}</ol>`);

    body = body.split(/\n{2,}/).map(p => {
      const tr = p.trim();
      if (!tr || tr.startsWith('<h') || tr.startsWith('<ul') || tr.startsWith('<ol') || tr.startsWith('<div') || tr.startsWith('<table')) return tr;
      return `<p>${cleanTex(tr)}</p>`;
    }).join('\n');

    sheet.innerHTML = `
      <div class="ieee-head">
        <div class="ieee-title">${title || 'IEEE Conference Paper Draft'}</div>
        <div class="ieee-authors">RoomPulse Authoring Preview · ${esc(currentFile)}</div>
      </div>
      <div class="ieee-cols">
        ${abs ? `<div class="ieee-abs">Abstract—<span style="font-weight:400">${abs}</span></div>` : ''}
        ${kw ? `<div class="ieee-abs">Index Terms—<span style="font-weight:400;font-style:italic">${kw}</span></div>` : ''}
        ${body}
      </div>`;
  }

  function setPreviewMode(mode) {
    previewMode = mode;
    $$('#paperPreviewMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    $('#paperPdfWrap').hidden = mode !== 'pdf';
    $('#paperDraftWrap').hidden = mode !== 'draft';
    if (mode === 'draft') renderLiveDraft();
  }
  const $$ = s => [...document.querySelectorAll(s)];

  async function refreshIndex() {
    const res = await req('GET', 'files');
    files = res.files || [];
    const bibFile = files.find(f => f.path === 'references.bib');
    if (bibFile) {
      const bibRes = await req('GET', 'file?path=references.bib').catch(() => null);
      if (bibRes) bibKeys = parseBibKeys(bibRes.content);
    }
    renderFileTree();
    updatePreview(res.has_pdf, res.compiler, res.log || '');
  }

  function bindEvents() {
    $('#paperSaveBtn')?.addEventListener('click', saveCurrentFile);
    $('#paperCompileBtn')?.addEventListener('click', async () => {
      try {
        await saveCurrentFile();
        setStatus('Compiling…', false);
        const res = await req('POST', 'compile', { entry: currentFile.endsWith('.tex') ? currentFile : 'main.tex' });
        updatePreview(res.has_pdf, res.mode === 'no_compiler' ? 'none' : compilerKind, res.log || res.message);
        setStatus(res.ok ? 'Compiled' : res.message, false);
        if (!res.ok) $('#paperLogBox').open = true;
      } catch (err) {
        setStatus(err.message, false);
      }
    });

    $$('#paperPreviewMode button').forEach(b => b.addEventListener('click', () => setPreviewMode(b.dataset.mode)));
    $('#paperPrintDraft')?.addEventListener('click', () => { setPreviewMode('draft'); setTimeout(() => window.print(), 100); });

    $('#paperNewFileBtn')?.addEventListener('click', async () => {
      const name = prompt('New file path (e.g., sections/eval.tex or extra.bib):');
      if (!name) return;
      try {
        const res = await req('POST', 'create', { path: name.trim() });
        await refreshIndex();
        await openFile(res.path);
      } catch (err) { alert(err.message); }
    });

    $('#paperUploadInput')?.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      const ext = file.name.split('.').pop().toLowerCase();
      fd.append('dir', ['cls', 'sty', 'bib', 'tex'].includes(ext) ? '' : 'figures');
      try {
        await req('POST', 'upload', fd, true);
        await refreshIndex();
        setStatus(`Uploaded ${file.name}`, false);
      } catch (err) { alert(err.message); }
      e.target.value = '';
    });

    $('#paperUploadPdfInput')?.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('file', file);
      try {
        await req('POST', 'upload-pdf', fd, true);
        setPreviewMode('pdf');
        updatePreview(true, compilerKind, 'Uploaded compiled PDF');
        setStatus('PDF uploaded', false);
      } catch (err) { alert(err.message); }
      e.target.value = '';
    });

    const ta = $('#paperCode');
    ta?.addEventListener('input', () => {
      setStatus('Unsaved changes', true);
      if (previewMode === 'draft') renderLiveDraft();
    });
    ta?.addEventListener('keyup', () => {
      const ln = ta.value.slice(0, ta.selectionStart).split('\n').length;
      $('#paperCursorInfo').textContent = `Ln ${ln}`;
    });
    ta?.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrentFile();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        insertSnippet('  ');
      }
    });

    document.querySelectorAll('.paper-snippets button[data-snip]').forEach(b => b.addEventListener('click', () => {
      const s = b.dataset.snip;
      if (s === 'section') insertSnippet('\n\\section{New Section}\nText here.\n');
      else if (s === 'figure') insertSnippet('\n\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=\\linewidth]{figures/image.png}\n  \\caption{Caption text.}\n  \\label{fig:sample}\n\\end{figure}\n');
      else if (s === 'table') insertSnippet('\n\\begin{table}[htbp]\n\\caption{Comparison Summary}\n\\centering\n\\begin{tabular}{@{}lcc@{}}\n\\toprule\n\\textbf{Condition} & \\textbf{Accuracy} & \\textbf{SUS} \\\\\n\\midrule\nTier 1 (Raw) & -- & -- \\\\\nTier 4 (Explainable) & -- & -- \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n');
      else if (s === 'cite') insertSnippet(`\\cite{${bibKeys[0] || 'cook2013casas'}}`);
    }));
  }

  window.PaperStudio = {
    async load() {
      if (!loaded) {
        loaded = true;
        bindEvents();
      }
      await refreshIndex();
      if (!dirty) await openFile(currentFile);
    },
  };
})();
