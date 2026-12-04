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

  function parseBibEntries(bibText) {
    const out = [];
    const re = /@\w+\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\n\}/g;
    let m;
    while ((m = re.exec(bibText || '')) !== null) {
      const key = m[1].trim();
      const body = m[2];
      const field = k => {
        const fm = body.match(new RegExp(k + '\\s*=\\s*\\{([\\s\\S]*?)\\}(?:,|\\s*$)', 'i'));
        return fm ? fm[1].replace(/[{}]/g, '').replace(/\s+/g, ' ').trim() : '';
      };
      out.push({
        key,
        author: field('author'),
        title: field('title'),
        venue: field('journal') || field('booktitle') || field('howpublished') || field('school'),
        year: field('year'),
        doi: field('doi'),
      });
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

  async function openFile(path) {
    clearTimeout(autoSaveTimer);
    if (dirty && currentFile !== path) await saveCurrentFile();
    const res = await req('GET', `file?path=${encodeURIComponent(path)}`);
    currentFile = res.path;
    $('#paperCurrentFile').textContent = currentFile;
    $('#paperCode').value = res.content;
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
    const s = ta.selectionStart || 0, e = ta.selectionEnd || 0;
    ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
    ta.selectionStart = ta.selectionEnd = s + text.length;
    ta.focus();
    scheduleAutoSave();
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
           Your edits are auto-saved on the server. You have three options:<br>
           1. Click <b>IEEE Live Draft</b> above to preview your two-column IEEE layout and print/save as PDF.<br>
           2. Click <b>Export ZIP</b> to download the full project (with images &amp; <code>references.bib</code>) for Overleaf or local BasicTeX.<br>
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

    const keys = bibEntries.map(b => b.key);
    const citedOrder = [];
    const citeNum = k => {
      let idx = citedOrder.indexOf(k);
      if (idx === -1 && keys.includes(k)) { citedOrder.push(k); idx = citedOrder.length - 1; }
      return idx >= 0 ? String(idx + 1) : k;
    };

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
      .replace(/\\ref\{([^}]*)\}/g, '1')
      .replace(/\\times/g, '×').replace(/\\ge/g, '≥').replace(/\\le/g, '≤')
      .replace(/\\to|\\rightarrow/g, '→').replace(/\\approx/g, '≈').replace(/\\pm/g, '±')
      .replace(/\\,/g, ' ').replace(/\\ /g, ' ').replace(/~/g, ' ')
      .replace(/---/g, '—').replace(/--/g, '–')
      .replace(/\\&amp;/g, '&amp;').replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/\\\$/g, '$')
      .replace(/\$([^$]+)\$/g, '<i>$1</i>');

    const title = cleanTex(grab(/\\title\{([\s\S]*?)\}\s*\n/));
    const abs = cleanTex(grab(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/));
    const kw = cleanTex(grab(/\\begin\{IEEEkeywords\}([\s\S]*?)\\end\{IEEEkeywords\}/));

    const bodyRaw = grab(/\\maketitle([\s\S]*?)\\bibliographystyle/, grab(/\\begin\{document\}([\s\S]*?)\\end\{document\}/));
    let body = bodyRaw
      .replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, '')
      .replace(/\\begin\{IEEEkeywords\}[\s\S]*?\\end\{IEEEkeywords\}/g, '')
      .replace(/%.*$/gm, '');

    body = body
      .replace(/\\section\{([^}]*)\}/g, (_, t) => `\n\n<h3>${cleanTex(t)}</h3>\n\n`)
      .replace(/\\subsection\{([^}]*)\}/g, (_, t) => `\n\n<h4>${cleanTex(t)}</h4>\n\n`)
      .replace(/\\subsubsection\{([^}]*)\}/g, (_, t) => `\n\n<p><i><b>${cleanTex(t)}:</b></i></p>\n\n`)
      .replace(/\\begin\{equation\}([\s\S]*?)\\end\{equation\}/g, (_, eq) => `\n\n<div style="text-align:center;font-style:italic;margin:6px 0">${cleanTex(eq.trim())}</div>\n\n`)
      .replace(/\\begin\{figure\*?\}[\s\S]*?\\includegraphics(?:\[[^\]]*\])?\{([^}]*)\}[\s\S]*?\\caption\{([^}]*)\}[\s\S]*?\\end\{figure\*?\}/g,
        (_, path, cap) => `\n\n<div class="ieee-fig"><img src="${base}/paper/asset?path=${encodeURIComponent(path.trim())}" alt="${esc(cap)}"><div class="ieee-cap">Fig. ${cleanTex(cap)}</div></div>\n\n`)
      .replace(/\\begin\{table\*?\}[\s\S]*?\\caption\{([^}]*)\}[\s\S]*?\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}[\s\S]*?\\end\{table\*?\}/g,
        (_, cap, rows) => {
          const lines = rows.replace(/\\toprule|\\midrule|\\bottomrule/g, '').split('\\\\').map(r => r.trim()).filter(Boolean);
          const trs = lines.map((line, i) => `<tr>${line.split('&').map(c => `<${i === 0 ? 'th' : 'td'}>${cleanTex(c.trim())}</${i === 0 ? 'th' : 'td'}>`).join('')}</tr>`).join('');
          return `\n\n<div class="ieee-cap" style="text-align:center;font-weight:700;margin-top:6px">TABLE: ${cleanTex(cap)}</div><table class="ieee-tbl">${trs}</table>\n\n`;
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
      return `<p>${cleanTex(tr)}</p>`;
    }).join('\n');

    const refsHtml = citedOrder.length
      ? `<h3>References</h3><ol style="padding-left:16px;font-size:9.5px">` + citedOrder.map(k => {
        const b = bibEntries.find(x => x.key === k);
        if (!b) return `<li>[${esc(k)}]</li>`;
        return `<li>${esc(b.author)}, "${esc(b.title)}," <i>${esc(b.venue)}</i>${b.year ? ', ' + esc(b.year) : ''}.</li>`;
      }).join('') + '</ol>'
      : '';

    sheet.innerHTML = `
      <div class="ieee-head">
        <div class="ieee-title">${title || 'IEEE Conference Paper Draft'}</div>
        <div class="ieee-authors">RoomPulse Authoring Preview · ${esc(currentFile)}</div>
      </div>
      <div class="ieee-cols">
        ${abs ? `<div class="ieee-abs">Abstract—<span style="font-weight:400">${abs}</span></div>` : ''}
        ${kw ? `<div class="ieee-abs">Index Terms—<span style="font-weight:400;font-style:italic">${kw}</span></div>` : ''}
        ${body}
        ${refsHtml}
      </div>`;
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
      scheduleAutoSave();
      if (previewMode === 'draft') renderLiveDraft();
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

    document.querySelectorAll('.paper-snippets button[data-snip]').forEach(b => b.addEventListener('click', () => {
      const s = b.dataset.snip;
      if (s === 'section') insertSnippet('\n\\section{New Section}\nText here.\n');
      else if (s === 'figure') insertSnippet('\n\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=\\linewidth]{figures/image.png}\n  \\caption{Caption text.}\n  \\label{fig:sample}\n\\end{figure}\n');
      else if (s === 'table') insertSnippet('\n\\begin{table}[htbp]\n\\caption{Comparison Summary}\n\\centering\n\\begin{tabular}{@{}lcc@{}}\n\\toprule\n\\textbf{Condition} & \\textbf{Accuracy} & \\textbf{SUS} \\\\\n\\midrule\nTier 1 (Raw) & -- & -- \\\\\nTier 4 (Explainable) & -- & -- \\\\\n\\bottomrule\n\\end{tabular}\n\\end{table}\n');
      else if (s === 'cite') insertSnippet(`\\cite{${bibEntries[0]?.key || 'cook2013casas'}}`);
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
            $('#paperCode').value = res.main_content;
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
