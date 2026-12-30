/* HireProof : the page.
 *
 * Three jobs: take a letter, ask the two public sources for what the letter
 * claims, and draw the report. All text goes into the DOM as text nodes, never
 * as markup, because every value on screen comes from a document someone else
 * wrote.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var state = { busy: false, result: null, text: '' };

  /* ---------- tiny DOM helpers ---------- */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /* ---------- tabs ---------- */

  var tabs = [
    { tab: $('tab-paste'), panel: $('panel-paste') },
    { tab: $('tab-pdf'), panel: $('panel-pdf') }
  ];

  function selectTab(index) {
    tabs.forEach(function (t, i) {
      var on = i === index;
      t.tab.classList.toggle('is-active', on);
      t.tab.setAttribute('aria-selected', on ? 'true' : 'false');
      t.panel.hidden = !on;
    });
  }

  tabs.forEach(function (t, i) {
    t.tab.addEventListener('click', function () { selectTab(i); });
    t.tab.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var next = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
        selectTab(next);
        tabs[next].tab.focus();
      }
    });
  });

  /* ---------- the letter box ---------- */

  var letter = $('letter');
  var counter = $('counter');

  function updateCount() {
    var n = letter.value.length;
    counter.textContent = n.toLocaleString('en-IN') + ' character' + (n === 1 ? '' : 's');
  }
  letter.addEventListener('input', updateCount);
  updateCount();

  $('clear').addEventListener('click', function () {
    letter.value = '';
    updateCount();
    letter.focus();
  });

  /* ---------- samples ---------- */

  var chips = $('chips');
  (window.HPSAMPLES || []).forEach(function (s) {
    var b = el('button', 'chip', s.label);
    b.type = 'button';
    b.title = s.note;
    b.addEventListener('click', function () {
      selectTab(0);
      letter.value = s.text;
      updateCount();
      setPdfStatus('');
      run();
    });
    chips.appendChild(b);
  });

  /* ---------- PDF reading ---------- */

  var pdfStatus = $('pdf-status');
  function setPdfStatus(msg, isError) {
    pdfStatus.textContent = msg || '';
    pdfStatus.classList.toggle('is-error', !!isError);
  }

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.integrity = 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e';
      s.crossOrigin = 'anonymous';
      s.onload = function () {
        if (!window.pdfjsLib) { reject(new Error('pdf.js did not load')); return; }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve(window.pdfjsLib);
      };
      s.onerror = function () { reject(new Error('pdf.js did not load')); };
      document.head.appendChild(s);
    });
  }

  function readPdf(file) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setPdfStatus('That is not a PDF. Paste the text instead.', true);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setPdfStatus('That file is over 8 MB. Paste the text instead.', true);
      return;
    }
    setPdfStatus('Reading ' + file.name + '…');
    loadPdfJs().then(function (lib) {
      return file.arrayBuffer().then(function (buf) {
        return lib.getDocument({ data: buf, isEvalSupported: false, disableAutoFetch: true }).promise;
      }).then(function (doc) {
        var pages = [];
        var chain = Promise.resolve();
        for (var p = 1; p <= doc.numPages; p++) {
          (function (pageNo) {
            chain = chain.then(function () {
              return doc.getPage(pageNo).then(function (page) {
                return page.getTextContent().then(function (tc) {
                  pages.push(tc.items.map(function (i) { return i.str; }).join(' '));
                });
              });
            });
          })(p);
        }
        return chain.then(function () { return pages; });
      });
    }).then(function (pages) {
      var text = pages.join('\n\n').replace(/[ \t]+/g, ' ').trim();
      if (text.length < 40) {
        setPdfStatus('This PDF has no text layer. It looks scanned, and this build does not read scans. Paste the text instead.', true);
        return;
      }
      selectTab(0);
      letter.value = text;
      updateCount();
      setPdfStatus('Read ' + pages.length + ' page' + (pages.length === 1 ? '' : 's') + ' from ' + file.name + '.');
      run();
    }).catch(function (err) {
      setPdfStatus('Could not read that PDF (' + (err && err.message ? err.message : 'unknown error') + '). Paste the text instead.', true);
    });
  }

  $('pick').addEventListener('click', function () { $('file').click(); });
  $('file').addEventListener('change', function (e) { readPdf(e.target.files && e.target.files[0]); });

  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); });
  });
  drop.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    readPdf(f);
  });

  /* ---------- which domain to look up ---------- */

  function pickDomain(x) {
    var free = (window.HP && window.HP.FREE_MAIL) || [];
    if (x.emails.length) return x.emails[0].split('@').pop().toLowerCase();
    var nonFree = x.domains.filter(function (d) { return free.indexOf(d) === -1; });
    return nonFree[0] || x.domains[0] || '';
  }

  /* ---------- drawing ---------- */

  var STATUS_LABEL = { flag: 'Fail', pass: 'Pass', 'not run': 'Not run' };

  function statusClass(s) {
    return s === 'flag' ? 'is-fail' : (s === 'pass' ? 'is-pass' : 'is-skip');
  }

  function drawRow(row, index) {
    var li = el('li', 'row ' + statusClass(row.status));

    var head = el('div', 'row-head');
    head.appendChild(el('span', 'row-num', String(index + 1).padStart(2, '0')));

    var main = el('div', 'row-main');
    var titleLine = el('div', 'row-title-line');
    titleLine.appendChild(el('h3', 'row-title', row.title));
    titleLine.appendChild(el('span', 'pill ' + statusClass(row.status), STATUS_LABEL[row.status] || row.status));
    main.appendChild(titleLine);
    main.appendChild(el('p', 'row-headline', row.headline || row.reason || ''));
    head.appendChild(main);
    li.appendChild(head);

    if ((row.evidence && row.evidence.length) || (row.flags && row.flags.length) || (row.cautions && row.cautions.length) || row.cannot || row.reason) {
      var details = document.createElement('details');
      details.className = 'row-more';
      var summary = document.createElement('summary');
      summary.textContent = row.status === 'not run' ? 'Why it did not run' : 'What it read, and what it cannot prove';
      details.appendChild(summary);

      var body = el('div', 'row-body');

      if (row.flags && row.flags.length) {
        var fl = el('ul', 'findings');
        row.flags.forEach(function (f) { fl.appendChild(el('li', null, f)); });
        body.appendChild(el('p', 'label', 'Against the letter'));
        body.appendChild(fl);
      }
      if (row.cautions && row.cautions.length) {
        var cl = el('ul', 'cautions');
        row.cautions.forEach(function (c) { cl.appendChild(el('li', null, c)); });
        body.appendChild(el('p', 'label', 'Worth knowing'));
        body.appendChild(cl);
      }
      if (row.evidence && row.evidence.length) {
        var dl = el('dl', 'evidence');
        row.evidence.forEach(function (e) {
          dl.appendChild(el('dt', null, e.k));
          dl.appendChild(el('dd', null, e.v));
        });
        body.appendChild(el('p', 'label', 'Values returned'));
        body.appendChild(dl);
      }
      if (row.reason) body.appendChild(el('p', 'reason', row.reason));
      if (row.cannot) body.appendChild(el('p', 'cannot', 'Cannot prove: ' + row.cannot + '.'));
      details.appendChild(body);
      li.appendChild(details);
    }
    return li;
  }

  function drawClaims(x) {
    var box = $('claims');
    var list = $('claims-list');
    clear(list);
    var items = [];
    if (x.companyName) items.push(['Company named', x.companyName]);
    if (x.cins.length) items.push(['CIN', x.cins.join(', ')]);
    if (x.llpins.length) items.push(['LLPIN', x.llpins.join(', ')]);
    if (x.gstins.length) items.push(['GSTIN', x.gstins.join(', ')]);
    if (x.pans.length) items.push(['PAN', x.pans.join(', ')]);
    if (x.emails.length) items.push(['Addresses', x.emails.join(', ')]);
    if (x.upiHandles.length) items.push(['UPI handles', x.upiHandles.join(', ')]);
    if (x.phones.length) items.push(['Phone numbers', x.phones.join(', ')]);
    if (x.letterDate) items.push(['Letter dated', x.letterDate]);
    if (x.feeAsks.length) items.push(['Payment asked for', x.feeAsks.join(' / ')]);
    if (!items.length) { box.hidden = true; return; }
    items.forEach(function (pair) {
      list.appendChild(el('dt', null, pair[0]));
      list.appendChild(el('dd', null, pair[1]));
    });
    box.hidden = false;
  }

  function draw(result) {
    var v = result.verdict;
    var verdict = $('verdict');
    verdict.className = 'verdict level-' + v.level;
    $('verdict-kicker').textContent = result.domain ? 'Sender domain: ' + result.domain : 'No sender domain in the letter';
    $('verdict-title').textContent = v.title;
    $('verdict-body').textContent = v.body;

    var counts = $('verdict-counts');
    clear(counts);
    [['failed', v.flagged], ['passed', v.passed], ['did not run', v.skipped]].forEach(function (p) {
      var li = el('li');
      li.appendChild(el('span', 'count', String(p[1])));
      li.appendChild(el('span', 'count-label', p[0]));
      counts.appendChild(li);
    });

    var ledger = $('ledger');
    clear(ledger);
    result.rows.forEach(function (row, i) { ledger.appendChild(drawRow(row, i)); });

    drawClaims(result.extract);

    $('results').hidden = false;
    $('verdict-title').setAttribute('tabindex', '-1');
    $('verdict-title').focus({ preventScroll: true });
    $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- running ---------- */

  function setBusy(on, note) {
    state.busy = on;
    var b = $('run');
    b.disabled = on;
    b.textContent = on ? (note || 'Reading the records…') : 'Run the checks';
  }

  function run() {
    if (state.busy) return;
    var text = letter.value.trim();
    if (text.length < 40) {
      setPdfStatus('');
      letter.focus();
      letter.classList.add('is-shaking');
      setTimeout(function () { letter.classList.remove('is-shaking'); }, 600);
      counter.textContent = 'Paste a little more of the letter first';
      return;
    }
    state.text = text;
    setBusy(true, 'Reading the registry…');

    var x = window.HP.extract(text);
    var domain = pickDomain(x);
    var net = window.HPnet;

    if (!domain) {
      var result = window.HP.run(text, {});
      state.result = result;
      draw(result);
      setBusy(false);
      return;
    }

    net.lookup(domain).then(function (found) {
      var result = window.HP.run(text, { domain: domain, rdap: found.rdap, dns: found.dns });
      state.result = result;
      draw(result);
      setBusy(false);
    }).catch(function () {
      var result = window.HP.run(text, { domain: domain });
      state.result = result;
      draw(result);
      setBusy(false);
    });
  }

  $('run').addEventListener('click', run);
  letter.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') run();
  });

  /* ---------- the report as text ---------- */

  function reportText(result) {
    var lines = [];
    var now = new Date();
    lines.push('HIREPROOF REPORT');
    lines.push('Generated ' + now.toISOString().replace('T', ' ').slice(0, 16) + ' UTC');
    lines.push('');
    lines.push(result.verdict.title);
    if (result.verdict.body) lines.push(result.verdict.body);
    lines.push('');
    result.rows.forEach(function (row, i) {
      lines.push((i + 1) + '. ' + row.title + ' : ' + (STATUS_LABEL[row.status] || row.status).toUpperCase());
      if (row.headline) lines.push('   ' + row.headline);
      (row.flags || []).forEach(function (f) { lines.push('   fail: ' + f); });
      (row.cautions || []).forEach(function (c) { lines.push('   note: ' + c); });
      (row.evidence || []).forEach(function (e) { lines.push('   ' + e.k + ': ' + e.v); });
      if (row.reason) lines.push('   reason: ' + row.reason);
      if (row.cannot) lines.push('   cannot prove: ' + row.cannot);
      lines.push('');
    });
    lines.push('Report a fraud: cybercrime.gov.in or 1930.');
    lines.push('HireProof never says an offer is safe. Checks that did not run are not passes.');
    return lines.join('\n');
  }

  $('copy').addEventListener('click', function () {
    if (!state.result) return;
    var text = reportText(state.result);
    var done = function (ok) {
      $('copy-status').textContent = ok ? 'Report copied.' : 'Copy failed. Select the report and copy it by hand.';
      setTimeout(function () { $('copy-status').textContent = ''; }, 4000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { done(document.execCommand('copy')); } catch (e) { done(false); }
      document.body.removeChild(ta);
    }
  });

  $('print').addEventListener('click', function () { window.print(); });
})();
