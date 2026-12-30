/* HireProof: the lookups.
 *
 * Two public sources, both keyless:
 *   RDAP  (registration data, bootstrapped by rdap.org)
 *   DNS over HTTPS (Cloudflare's JSON endpoint) for TXT, MX and DMARC.
 *
 * Nothing here sends the letter anywhere. Only the sender's domain and the
 * DNS names derived from it leave the browser.
 */
(function (root) {
  'use strict';

  var DOH = 'https://cloudflare-dns.com/dns-query';
  var RDAP = 'https://rdap.org/domain/';
  var TIMEOUT = 10000;
  var RETRIES = 1;
  var DKIM_SELECTORS = ['default', 'google', 'selector1', 'selector2', 'k1', 's1', 'mail', 'dkim'];
  var cache = {};

  function timed(url, opts) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT);
    var o = opts || {};
    if (ctrl) o.signal = ctrl.signal;
    return fetch(url, o).then(function (r) {
      clearTimeout(timer);
      return r;
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function txt(url) {
    return timed(url).then(function (r) { return r.text(); });
  }

  /* One DNS question, answered as the raw JSON object. */
  function query(name, type) {
    var url = DOH + '?name=' + encodeURIComponent(name) + '&type=' + type + '&ct=application/dns-json';
    return timed(url, { headers: { accept: 'application/dns-json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('resolver answered ' + r.status);
        return r.json();
      })
      .then(function (j) {
        var answers = (j.Answer || []).filter(function (a) { return a.type === type; });
        return { status: j.Status, answers: answers };
      });
  }

  function unquote(v) {
    var out = String(v || '');
    out = out.replace(/"\s+"/g, '');
    out = out.replace(/^"|"$/g, '');
    return out.trim();
  }

  function records(name, type) {
    return query(name, type).then(function (res) {
      return res.answers.map(function (a) { return type === 16 ? unquote(a.data) : String(a.data).trim(); });
    }, function () { return []; });
  }

  function rdapOnce(domain) {
    return timed(RDAP + encodeURIComponent(domain), { headers: { accept: 'application/rdap+json' } })
      .then(function (r) {
        if (r.status === 404) return { state: 'not-found' };
        if (!r.ok) throw new Error('registry answered ' + r.status);
        return r.json().then(function (j) {
          var reg = (j.events || []).filter(function (e) { return e.eventAction === 'registration'; })[0];
          var registrar = null;
          var entities = j.entities || [];
          for (var i = 0; i < entities.length; i++) {
            var e = entities[i];
            var roles = e.roles || [];
            if (roles.indexOf('registrar') !== -1) {
              var v = (e.vcardArray && e.vcardArray[1]) || [];
              for (var k = 0; k < v.length; k++) {
                if (v[k][0] === 'fn' && v[k][3]) { registrar = String(v[k][3]).trim(); break; }
              }
              break;
            }
          }
          if (!registrar) {
            /* Some registries only name the registrar in a remark or in entities[0]. */
            for (var m = 0; m < entities.length; m++) {
              var vv = (entities[m].vcardArray && entities[m].vcardArray[1]) || [];
              for (var n = 0; n < vv.length; n++) {
                if (vv[n][0] === 'fn' && vv[n][3]) { registrar = String(vv[n][3]).trim(); break; }
              }
              if (registrar) break;
            }
          }
          return {
            state: 'ok',
            registered: reg ? reg.eventDate : null,
            registrar: registrar,
            status: (j.status || []).map(function (s) { return String(s).replace(/-/g, ' '); })
          };
        });
      })
      .catch(function (err) {
        return { state: 'error', error: err && err.name === 'AbortError' ? 'the registry did not answer in time' : String(err.message || err) };
      });
  }

  /* One retry: a registry that times out once usually answers on the second try,
     and a false "did not run" is worse than a second request. */
  function rdap(domain) {
    var key = 'rdap:' + domain;
    if (cache[key]) return cache[key];
    var p = rdapOnce(domain).then(function (first) {
      if (first.state !== 'error') return first;
      return new Promise(function (r) { setTimeout(r, 500); }).then(function () {
        return rdapOnce(domain);
      }).then(function (second) {
        return second.state === 'error' ? second : second;
      });
    });
    cache[key] = p;
    return p;
  }

  function dns(domain) {
    var key = 'dns:' + domain;
    if (cache[key]) return cache[key];
    var base = [
      records(domain, 16),
      records('_dmarc.' + domain, 16),
      records(domain, 15)
    ];
    var p = Promise.all(base).then(function (res) {
      var dkimJobs = DKIM_SELECTORS.map(function (sel) {
        return records(sel + '._domainkey.' + domain, 16).then(function (recs) {
          var has = recs.some(function (r) { return /v=DKIM1/i.test(r) || /\bp=/.test(r); });
          return { sel: sel, has: has };
        });
      });
      return Promise.all(dkimJobs).then(function (dk) {
        var dkim = {};
        dk.forEach(function (d) { dkim[d.sel] = d.has ? 'found' : 'none'; });
        return { state: 'ok', txt: res[0], dmarc: res[1], mx: res[2], dkim: dkim };
      });
    }).catch(function (err) {
      return { state: 'error', error: String(err.message || err) };
    });
    cache[key] = p;
    return p;
  }

  /* Look up everything one letter needs, in parallel, and report what failed. */
  function lookup(domain) {
    if (!domain) return Promise.resolve({ domain: '', rdap: null, dns: null });
    return Promise.all([rdap(domain), dns(domain)]).then(function (r) {
      return { domain: domain, rdap: r[0], dns: r[1] };
    });
  }

  root.HPnet = { rdap: rdap, dns: dns, lookup: lookup, DOH: DOH, RDAP: RDAP };
})(typeof self !== 'undefined' ? self : this);
