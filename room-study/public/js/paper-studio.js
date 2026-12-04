(() => {
  const { base, csrf } = window.RP || { base: '', csrf: '' };
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let currentFile = 'main.tex';
  let files = [];
  let dirty = false;
  let loaded = false;
  let previewMode = 'pdf';
  let bibEntries = [];
  let compilerKind = 'none';
  let autoSaveTimer = null;
  let savingPromise = null;
  let zoomPct = 100;
  let undoStack = [];
  let redoStack = [];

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

  function syncLineNumbers() {
    const ta = $('#paperCode'), ln = $('#paperLineNums');
    if (!ta || !ln) return;
    const count = ta.value.split('\n').length;
    let out = '';
    for (let i = 1; i <= count; i++) out += i + (i < count ? '\n' : '');
    ln.textContent = out;
    ln.scrollTop = ta.scrollTop;
  }

  function renderOutline() {
    const box = $('#paperOutline'), ta = $('#paperCode');
    if (!box || !ta) return;
    if (!currentFile.endsWith('.tex')) {
      box.innerHTML = '<div class="muted" style="font-size:11.5px;padding:4px 6px">Outline available for .tex files</div>';
      return;
    }
    const lines = ta.value.split('\n');
    const items = [];
    lines.forEach((line, idx) => {
      const sm = line.match(/\\section\*?\{([^}]*)\}/);
      if (sm) items.push({ sub: false, title: sm[1].trim(), line: idx + 1 });
      const ssm = line.match(/\\subsection\*?\{([^}]*)\}/);
      if (ssm) items.push({ sub: true, title: ssm[1].trim(), line: idx + 1 });
    });
    box.innerHTML = items.map(it => `<button type="button" class="${it.sub ? 'sub' : ''}" data-ln="${it.line}" title="${esc(it.title)}">${esc(it.title)}</button>`).join('')
      || '<div class="muted" style="font-size:11.5px;padding:4px 6px">No sections yet</div>';

    box.querySelectorAll('button[data-ln]').forEach(btn => btn.onclick = () => {
      const targetLn = Number(btn.dataset.ln);
      const all = ta.value.split('\n');
      let pos = 0;
      for (let i = 0; i < targetLn - 1 && i < all.length; i++) pos += all[i].length + 1;
      ta.focus();
      ta.setSelectionRange(pos, pos + (all[targetLn - 1]?.length || 0));
      const lineH = 19.375;
      ta.scrollTop = Math.max(0, (targetLn - 3) * lineH);
      syncLineNumbers();
      $('#paperCursorInfo').textContent = `Ln ${targetLn}`;
    });
  }

  function parseBibEntries(bibText) {
    const out = [];
    const re = /@\w+\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\n\}/g;
    let m;
    while ((m = re.exec(bibText || '')) !== null) {
      const key = m[1].trim(), body = m[2];
      const field = k => {
        const fm = body.match(new RegExp(k + '\\s*=\\s*\\{([\\s\\S]*?)\\}(?:,|\\s*$)', 'i'));
        return fm ? fm[1].replace(/[{}]/g, '').replace(/\s+/g, ' ').trim() : '';
      };
      out.push({ key, author: field('author'), title: field('title'), venue: field('journal') || field('booktitle') || field('howpublished') || field('school'), year: field('year') });
    }
    return out;
  }

  function parseEmbeddedBib(tex) {
    const out = [];
    const block = tex.match(/\\begin\{thebibliography\}[\s\S]*?([\s\S]*?)\\end\{thebibliography\}/);
    if (!block) return out;
    const re = /\\bibitem\{([^}]+)\}\s*([\s\S]*?)(?=\\bibitem\{|$)/g;
    let m;
    while ((m = re.exec(block[1])) !== null) {
      out.push({ key: m[1].trim(), raw: m[2].trim() });
    }
    return out;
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
        await openFile(currentFile);
      };
    });
  }

  function setCodeValue(txt, pushHistory = false) {
    const ta = $('#paperCode');
    if (!ta) return;
    if (pushHistory) {
      undoStack.push(ta.value);
      if (undoStack.length > 60) undoStack.shift();
      redoStack = [];
    }
    ta.value = txt;
    syncLineNumbers();
    renderOutline();
  }

  async function openFile(path) {
    clearTimeout(autoSaveTimer);
    if (dirty && currentFile !== path) await saveCurrentFile();
    const res = await req('GET', `file?path=${encodeURIComponent(path)}`);
    currentFile = res.path;
    $('#paperCurrentFile').textContent = currentFile;
    undoStack = [];
    redoStack = [];
    setCodeValue(res.content, false);
    setStatus('Saved', false);
    if (currentFile.endsWith('.bib')) bibEntries = parseBibEntries(res.content);
    renderFileTree();
    if (previewMode === 'draft' && currentFile.endsWith('.tex')) renderLiveDraft();
  }

  async function saveCurrentFile(isAuto = false) {
    if (!currentFile) return;
    clearTimeout(autoSaveTimer);
    if (savingPromise) await savingPromise;
    const pathToSave = currentFile;
    const content = $('#paperCode').value;
    setStatus(isAuto ? 'Auto-saving…' : 'Saving…', true);
    savingPromise = req('PUT', 'file', { path: pathToSave, content }).then(() => {
      if (pathToSave.endsWith('.bib')) bibEntries = parseBibEntries(content);
      const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setStatus((isAuto ? 'Auto-saved ' : 'Saved ') + t, false);
    }).catch(err => {
      setStatus('Save failed: ' + err.message, true);
    }).finally(() => {
      savingPromise = null;
    });
    return savingPromise;
  }

  function scheduleAutoSave() {
    clearTimeout(autoSaveTimer);
    setStatus('Unsaved changes…', true);
    autoSaveTimer = setTimeout(() => saveCurrentFile(true), 1200);
  }

  function insertSnippet(text) {
    const ta = $('#paperCode');
    if (!ta) return;
    undoStack.push(ta.value);
    redoStack = [];
    const s = ta.selectionStart || 0, e = ta.selectionEnd || 0;
    ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
    ta.selectionStart = ta.selectionEnd = s + text.length;
    ta.focus();
    syncLineNumbers();
    renderOutline();
    scheduleAutoSave();
    if (previewMode === 'draft') renderLiveDraft();
  }

  function wrapSelection(before, after, placeholder) {
    const ta = $('#paperCode');
    if (!ta) return;
    undoStack.push(ta.value);
    redoStack = [];
    const s = ta.selectionStart || 0, e = ta.selectionEnd || 0;
    const sel = ta.value.slice(s, e) || placeholder;
    ta.value = ta.value.slice(0, s) + before + sel + after + ta.value.slice(e);
    ta.selectionStart = s + before.length;
    ta.selectionEnd = s + before.length + sel.length;
    ta.focus();
    syncLineNumbers();
    scheduleAutoSave();
    if (previewMode === 'draft') renderLiveDraft();
  }

  function updatePreview(hasPdf, compiler, logText = '') {
    compilerKind = compiler;
    const badge = $('#paperCompilerBadge');
    if (badge) {
      badge.textContent = compiler === 'local' ? 'pdflatex ready' : compiler === 'remote' ? 'remote compiler' : 'IEEE Live Draft active';
      badge.className = 'pill ' + (compiler === 'none' ? 'ok' : 'ok');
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
        ? `<b>Shared hosting uses <i>IEEE Live Draft</i> preview (no server-side <code>pdflatex</code>).</b><br><br>
           Your edits auto-save automatically. To get an official compiled PDF:<br>
           1. Click <b>IEEE Live Draft</b> &amp; <b>Print / Save PDF</b> right now.<br>
           2. Or click <b>Open in Overleaf</b> / <b>Export ZIP</b> to compile in Overleaf.<br>
           3. Upload your compiled <code>main.pdf</code> in the left sidebar to view &amp; host it here.`
        : `Click <b>Recompile</b> to generate the IEEE two-column PDF preview.`;
    }
  }

  function renderAuthors(tex) {
    const m = tex.match(/\\author\{([\s\S]*?)\n\}/);
    if (!m) return '<div class="ieee-authors">RoomPulse Authors</div>';
    const blocks = m[1].split(/\\and/).map(blk => {
      const name = (blk.match(/\\IEEEauthorblockN\{([^}]*)\}/)?.[1] || '').trim();
      const affRaw = (blk.match(/\\IEEEauthorblockA\{([\s\S]*?)\}\s*(?:$|\\)/)?.[1] || blk.replace(/\\IEEEauthorblockN\{[^}]*\}/, '').replace(/^[\s\S]*?\\IEEEauthorblockA\{/, '').replace(/\}\s*$/, '')).trim();
      const aff = esc(affRaw)
        .replace(/\\textit\{([^}]*)\}/g, '<i>$1</i>')
        .replace(/\\\\/g, '<br>');
      return `<div class="ieee-author-blk"><b>${esc(name)}</b><br>${aff}</div>`;
    });
    return `<div class="ieee-authors">${blocks.join('')}</div>`;
  }

  function renderLiveDraft() {
    const tex = currentFile.endsWith('.tex') ? $('#paperCode').value : '';
    const sheet = $('#paperDraftSheet');
    if (!sheet) return;
    if (!tex) {
      sheet.innerHTML = '<div class="muted">Select a .tex file (e.g., main.tex) to preview the IEEE two-column layout.</div>';
      return;
    }

    const embeddedBib = parseEmbeddedBib(tex);
    const allRefs = embeddedBib.length ? embeddedBib : bibEntries;
    const keys = allRefs.map(b => b.key);
    const citedOrder = [];
    const citeNum = k => {
      let idx = citedOrder.indexOf(k);
      if (idx === -1 && keys.includes(k)) { citedOrder.push(k); idx = citedOrder.length - 1; }
      return idx >= 0 ? String(idx + 1) : k;
    };

    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let secN = 0, subN = 0, tblN = 0, figN = 0;

    const grab = (re, fb = '') => { const m = tex.match(re); return m ? m[1].trim() : fb; };
    const cleanTex = s => esc(s)
      .replace(/\\textbf\{([^}]*)\}/g, '<b>$1</b>')
      .replace(/\\textit\{([^}]*)\}/g, '<i>$1</i>')
      .replace(/\\emph\{([^}]*)\}/g, '<em>$1</em>')
      .replace(/\\texttt\{([^}]*)\}/g, '<code>$1</code>')
      .replace(/\\textless\s*/g, '&lt;')
      .replace(/\\textgreater\s*/g, '&gt;')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\cite\{([^}]*)\}/g, (_, ks) => '[' + ks.split(',').map(k => citeNum(k.trim())).join(', ') + ']')
      .replace(/\\ref\{([^}]*)\}/g, (_, lbl) => lbl.includes('tab') ? 'I' : '1')
      .replace(/\\times/g, '×').replace(/\\ge/g, '≥').replace(/\\le/g, '≤')
      .replace(/\\to|\\rightarrow/g, '→').replace(/\\approx/g, '≈').replace(/\\pm/g, '±')
      .replace(/\\,/g, ' ').replace(/\\ /g, ' ').replace(/~/g, ' ')
      .replace(/``/g, '“').replace(/''/g, '”')
      .replace(/---/g, '—').replace(/--/g, '–')
      .replace(/\\&amp;/g, '&amp;').replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/\\\$/g, '$')
      .replace(/\$([^$]+)\$/g, '<i>$1</i>');

    const title = cleanTex(grab(/\\title\{([\s\S]*?)\}\s*\n/));
    const abs = cleanTex(grab(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/));
    const kw = cleanTex(grab(/\\begin\{IEEEkeywords\}([\s\S]*?)\\end\{IEEEkeywords\}/));

    const bodyRaw = grab(/\\maketitle([\s\S]*?)(?:\\begin\{thebibliography\}|\\bibliographystyle)/, grab(/\\begin\{document\}([\s\S]*?)\\end\{document\}/));
    let body = bodyRaw
      .replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, '')
      .replace(/\\begin\{IEEEkeywords\}[\s\S]*?\\end\{IEEEkeywords\}/g, '')
      .replace(/%.*$/gm, '');

    body = body
      .replace(/\\section\*\{([^}]*)\}/g, (_, t) => `\n\n<h3>${cleanTex(t)}</h3>\n\n`)
      .replace(/\\section\{([^}]*)\}/g, (_, t) => { subN = 0; const r = ROMAN[secN++] || secN; return `\n\n<h3>${r}. ${cleanTex(t)}</h3>\n\n`; })
      .replace(/\\subsection\*?\{([^}]*)\}/g, (_, t) => { const l = LETTERS[subN++] || subN; return `\n\n<h4>${l}. ${cleanTex(t)}</h4>\n\n`; })
      .replace(/\\begin\{equation\}([\s\S]*?)\\end\{equation\}/g, (_, eq) => `\n\n<div style="text-align:center;font-style:italic;margin:6px 0">${cleanTex(eq.trim())}</div>\n\n`)
      .replace(/\\begin\{figure\*?\}[\s\S]*?\\includegraphics(?:\[[^\]]*\])?\{([^}]*)\}[\s\S]*?\\caption\{([^}]*)\}[\s\S]*?\\end\{figure\*?\}/g,
        (_, path, cap) => `\n\n<div class="ieee-fig"><img src="${base}/paper/asset?path=${encodeURIComponent(path.trim())}" alt="${esc(cap)}"><div class="ieee-cap">Fig. ${++figN}. ${cleanTex(cap)}</div></div>\n\n`)
      .replace(/\\begin\{table\*?\}[\s\S]*?\\caption\{([^}]*)\}[\s\S]*?\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}[\s\S]*?\\end\{table\*?\}/g,
        (_, cap, rows) => {
          const lines = rows.replace(/\\toprule|\\midrule|\\bottomrule/g, '').split('\\\\').map(r => r.trim()).filter(Boolean);
          const trs = lines.map((line, i) => `<tr>${line.split(/(?<!\\)&/).map(c => `<${i === 0 ? 'th' : 'td'}>${cleanTex(c.trim())}</${i === 0 ? 'th' : 'td'}>`).join('')}</tr>`).join('');
          return `\n\n<div class="ieee-cap" style="text-align:center;font-weight:700;margin-top:6px">TABLE ${ROMAN[tblN++] || tblN}<br>${cleanTex(cap)}</div><table class="ieee-tbl">${trs}</table>\n\n`;
        })
      .replace(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g, (_, inner) => `\n\n<ul>${inner.replace(/\\item\s*/g, '<li>')}</ul>\n\n`)
      .replace(/\\begin\{enumerate\}([\s\S]*?)\\end\{enumerate\}/g, (_, inner) => `\n\n<ol>${inner.replace(/\\item\s*/g, '<li>')}</ol>\n\n`);

    body = body.split(/\n{2,}/).map(p => {
      const tr = p.trim();
      if (!tr) return '';
      if (tr.startsWith('<h') || tr.startsWith('<div') || tr.startsWith('<table')) return tr;
      if (tr.startsWith('<ul>') || tr.startsWith('<ol>')) {
        return tr.replace(/<li>([\s\S]*?)(?=<li>|<\/ul>|<\/ol>)/g, (_, li) => `<li>${cleanTex(li)}</li>`);
      }
      const noInd = tr.startsWith('\\noindent');
      const cleaned = cleanTex(tr.replace(/^\\noindent\s*/, ''));
      return `<p${noInd ? ' class="noindent"' : ''}>${cleaned}</p>`;
    }).join('\n');

    const refKeys = citedOrder.length ? citedOrder : keys;
    const refsHtml = refKeys.length
      ? `<h3>References</h3><ol style="padding-left:16px;font-size:9px;text-align:left">` + refKeys.map(k => {
        const eb = embeddedBib.find(x => x.key === k);
        if (eb) return `<li>${cleanTex(eb.raw)}</li>`;
        const b = bibEntries.find(x => x.key === k);
        if (!b) return `<li>[${esc(k)}]</li>`;
        return `<li>${esc(b.author)}, "${esc(b.title)}," <i>${esc(b.venue)}</i>${b.year ? ', ' + esc(b.year) : ''}.</li>`;
      }).join('') + '</ol>'
      : '';

    sheet.innerHTML = `
      <div class="ieee-head">
        <div class="ieee-title">${title || 'IEEE Conference Paper Draft'}</div>
        ${renderAuthors(tex)}
      </div>
      <div class="ieee-cols">
        ${abs ? `<div class="ieee-abs"><i><b>Abstract</b></i><b>—</b>${abs}</div>` : ''}
        ${kw ? `<div class="ieee-abs"><i><b>Index Terms</b></i><b>—</b>${kw}</div>` : ''}
        ${body}
        ${refsHtml}
      </div>`;
    sheet.style.transform = zoomPct === 100 ? '' : `scale(${zoomPct / 100})`;
  }

  function setPreviewMode(mode) {
    previewMode = mode;
    $$('#paperPreviewMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    $('#paperPdfWrap').hidden = mode !== 'pdf';
    $('#paperDraftWrap').hidden = mode !== 'draft';
    if (mode === 'draft') renderLiveDraft();
  }

  async function refreshIndex() {
    const res = await req('GET', 'files');
    files = res.files || [];
    if (res.bib_content) {
      bibEntries = parseBibEntries(res.bib_content);
    } else if (files.some(f => f.path === 'references.bib')) {
      const bibRes = await req('GET', 'file?path=references.bib').catch(() => null);
      if (bibRes) bibEntries = parseBibEntries(bibRes.content);
    }
    renderFileTree();
    updatePreview(res.has_pdf, res.compiler, res.log || '');
    return res;
  }

  function bindEvents() {
    $('#paperSaveBtn')?.addEventListener('click', () => saveCurrentFile(false));
    $('#paperCompileBtn')?.addEventListener('click', async () => {
      try {
        await saveCurrentFile(false);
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
    $('#paperZoomOut')?.addEventListener('click', () => { zoomPct = Math.max(70, zoomPct - 10); $('#paperZoomVal').textContent = zoomPct + '%'; if (previewMode === 'draft') renderLiveDraft(); });
    $('#paperZoomIn')?.addEventListener('click', () => { zoomPct = Math.min(140, zoomPct + 10); $('#paperZoomVal').textContent = zoomPct + '%'; if (previewMode === 'draft') renderLiveDraft(); });

    $('#paperOverleafBtn')?.addEventListener('click', () => {
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = 'https://www.overleaf.com/docs';
      form.target = '_blank';
      const inp = document.createElement('input');
      inp.type = 'hidden';
      inp.name = 'encoded_snip';
      inp.value = encodeURIComponent($('#paperCode')?.value || '');
      const nameInp = document.createElement('input');
      nameInp.type = 'hidden';
      nameInp.name = 'snip_name';
      nameInp.value = currentFile || 'main.tex';
      form.appendChild(inp);
      form.appendChild(nameInp);
      document.body.appendChild(form);
      form.submit();
      form.remove();
    });

    $('#paperResetBtn')?.addEventListener('click', async () => {
      if (!confirm('Replace main.tex with the latest RoomPulse IEEE template?')) return;
      try {
        const res = await req('POST', 'reset', {});
        currentFile = 'main.tex';
        $('#paperCurrentFile').textContent = 'main.tex';
        setCodeValue(res.content, true);
        setStatus('Template restored', false);
        if (previewMode === 'draft') renderLiveDraft();
      } catch (err) { alert(err.message); }
    });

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

    $('#paperUndoBtn')?.addEventListener('click', () => {
      if (!undoStack.length) return;
      const ta = $('#paperCode');
      redoStack.push(ta.value);
      setCodeValue(undoStack.pop(), false);
      scheduleAutoSave();
      if (previewMode === 'draft') renderLiveDraft();
    });
    $('#paperRedoBtn')?.addEventListener('click', () => {
      if (!redoStack.length) return;
      const ta = $('#paperCode');
      undoStack.push(ta.value);
      setCodeValue(redoStack.pop(), false);
      scheduleAutoSave();
      if (previewMode === 'draft') renderLiveDraft();
    });
    $('#paperFindBtn')?.addEventListener('click', () => {
      const q = prompt('Find in current file:');
      if (!q) return;
      const ta = $('#paperCode');
      const idx = ta.value.toLowerCase().indexOf(q.toLowerCase(), (ta.selectionEnd || 0));
      const pos = idx >= 0 ? idx : ta.value.toLowerCase().indexOf(q.toLowerCase());
      if (pos < 0) { alert('Not found'); return; }
      ta.focus();
      ta.setSelectionRange(pos, pos + q.length);
      const ln = ta.value.slice(0, pos).split('\n').length;
      ta.scrollTop = Math.max(0, (ln - 3) * 19.375);
      syncLineNumbers();
      $('#paperCursorInfo').textContent = `Ln ${ln}`;
    });

    const ta = $('#paperCode');
    ta?.addEventListener('input', () => {
      syncLineNumbers();
      renderOutline();
      scheduleAutoSave();
      if (previewMode === 'draft') renderLiveDraft();
    });
    ta?.addEventListener('scroll', () => {
      const ln = $('#paperLineNums');
      if (ln) ln.scrollTop = ta.scrollTop;
    });
    ta?.addEventListener('blur', () => {
      if (dirty) saveCurrentFile(true);
    });
    ta?.addEventListener('keyup', () => {
      const ln = ta.value.slice(0, ta.selectionStart).split('\n').length;
      $('#paperCursorInfo').textContent = `Ln ${ln}`;
    });
    ta?.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrentFile(false);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        insertSnippet('  ');
      }
    });

    window.addEventListener('beforeunload', e => {
      if (dirty) { e.preventDefault(); e.returnValue = ''; }
    });

    document.querySelectorAll('.paper-snippets button[data-wrap]').forEach(b => b.addEventListener('click', () => {
      const w = b.dataset.wrap;
      if (w === 'bold') wrapSelection('\\textbf{', '}', 'bold text');
      else if (w === 'italic') wrapSelection('\\textit{', '}', 'italic text');
      else if (w === 'math') wrapSelection('$', '$', 'x');
    }));

    document.querySelectorAll('.paper-snippets button[data-snip]').forEach(b => b.addEventListener('click', () => {
      const s = b.dataset.snip;
      if (s === 'section') insertSnippet('\n\\section{New Section}\nText here.\n');
      else if (s === 'figure') insertSnippet('\n\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=\\linewidth]{figures/image.png}\n  \\caption{Caption text.}\n  \\label{fig:sample}\n\\end{figure}\n');
      else if (s === 'table') insertSnippet('\n\\begin{table}[htbp]\n\\caption{Comparison Summary}\n\\centering\n\\begin{tabular}{@{}lcc@{}}\n\\toprule\n\\textbf{Condition} & \\textbf{Accuracy} & \\textbf{SUS} \\\\\n\\midrule\nTier 1 (Raw) & -- & -- \\\\\nTier 4 (Explainable) & -- & -- \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n');
      else if (s === 'list') insertSnippet('\n\\begin{itemize}\n  \\item First point.\n  \\item Second point.\n\\end{itemize}\n');
      else if (s === 'cite') {
        const refKey = parseEmbeddedBib($('#paperCode')?.value || '')[0]?.key || bibEntries[0]?.key || 'cook2013casas';
        insertSnippet(`\\cite{${refKey}}`);
      }
    }));
  }

  window.PaperStudio = {
    async load() {
      if (!loaded) {
        loaded = true;
        bindEvents();
      }
      try {
        const res = await refreshIndex();
        if (!dirty) {
          if (currentFile === 'main.tex' && typeof res?.main_content === 'string') {
            $('#paperCurrentFile').textContent = 'main.tex';
            setCodeValue(res.main_content, false);
            setStatus('Saved', false);
            renderFileTree();
            if (!res.has_pdf && res.compiler === 'none') setPreviewMode('draft');
            else if (previewMode === 'draft') renderLiveDraft();
          } else {
            await openFile(currentFile);
          }
        }
      } catch (err) {
        const badge = $('#paperCompilerBadge');
        if (badge) { badge.textContent = 'Load failed'; badge.className = 'pill err'; }
        setStatus(err.message || 'Load failed', false);
        const empty = $('#paperPdfEmpty');
        if (empty) {
          empty.hidden = false;
          empty.innerHTML = `<b>Could not load Paper Studio workspace (${esc(err.message)}).</b><br><br>
            If you just deployed, run <code>/api/deploy?token=YOUR_DEPLOY_TOKEN</code> to refresh Laravel routes/caches, or check server logs.`;
        }
        $('#paperLogPre').textContent = err.message || 'Unknown error';
        $('#paperLogBox').open = true;
      }
    },
  };
})();
