/* HireProof: the checks.
 *
 * Every function here is a lookup or a rule with a public answer.
 * Nothing here asks a model what it thinks.
 *
 * Written as plain functions so tests.html can call them directly.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HP = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- reference data ---------- */

  var CIN_STATES = {
    AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh',
    AS: 'Assam', BR: 'Bihar', CG: 'Chhattisgarh', CH: 'Chandigarh',
    DD: 'Daman and Diu', DL: 'Delhi', DN: 'Dadra and Nagar Haveli', GA: 'Goa',
    GJ: 'Gujarat', HP: 'Himachal Pradesh', HR: 'Haryana', JH: 'Jharkhand',
    JK: 'Jammu and Kashmir', KA: 'Karnataka', KL: 'Kerala', LA: 'Ladakh',
    LD: 'Lakshadweep', MH: 'Maharashtra', ML: 'Meghalaya', MN: 'Manipur',
    MP: 'Madhya Pradesh', MZ: 'Mizoram', NL: 'Nagaland', OD: 'Odisha',
    OR: 'Odisha', PB: 'Punjab', PY: 'Puducherry', RJ: 'Rajasthan', SK: 'Sikkim',
    TN: 'Tamil Nadu', TR: 'Tripura', TS: 'Telangana', UK: 'Uttarakhand',
    UP: 'Uttar Pradesh', UT: 'Uttarakhand', WB: 'West Bengal'
  };

  var GST_STATES = {
    '01': 'JK', '02': 'HP', '03': 'PB', '04': 'CH', '05': 'UK', '06': 'HR',
    '07': 'DL', '08': 'RJ', '09': 'UP', '10': 'BR', '11': 'SK', '12': 'AR',
    '13': 'NL', '14': 'MN', '15': 'MZ', '16': 'TR', '17': 'ML', '18': 'AS',
    '19': 'WB', '20': 'JH', '21': 'OD', '22': 'CG', '23': 'MP', '24': 'GJ',
    '26': 'DD', '27': 'MH', '29': 'KA', '30': 'GA', '31': 'LD', '32': 'KL',
    '33': 'TN', '34': 'PY', '35': 'AN', '36': 'TS', '37': 'AP', '38': 'LA'
  };

  var OWNERSHIP = {
    PLC: { label: 'public limited company', words: ['limited', 'ltd'] },
    PTC: { label: 'private limited company', words: ['private limited', 'pvt ltd', 'pvt. ltd', 'private ltd'] },
    OPC: { label: 'one person company', words: ['opc', 'one person company'] },
    GOI: { label: 'government company', words: ['government', 'govt'] },
    SGC: { label: 'state government company', words: ['government', 'govt'] },
    ULL: { label: 'company with unlimited liability', words: ['unlimited'] },
    NPL: { label: 'not for profit company', words: ['section 8', 'not for profit', 'foundation'] },
    FLC: { label: 'financial lease company', words: ['lease'] }
  };

  /* Large employers whose names are worth impersonating. Used only for the
     lookalike comparison: an exact match is a pass, near matches are flagged. */
  var BRANDS = [
    'infosys', 'tcs', 'wipro', 'hcltech', 'techmahindra', 'cognizant', 'accenture',
    'capgemini', 'deloitte', 'ey', 'kpmg', 'pwc', 'ibm', 'microsoft', 'google',
    'amazon', 'flipkart', 'myntra', 'swiggy', 'zomato', 'paytm', 'phonepe',
    'razorpay', 'cred', 'meesho', 'zoho', 'freshworks', 'dream11', 'ola', 'uber',
    'adobe', 'oracle', 'sap', 'salesforce', 'nvidia', 'qualcomm', 'samsung',
    'reliance', 'tatamotors', 'tatasteel', 'mahindrarise', 'bajajfinserv',
    'hdfcbank', 'icicibank', 'axisbank', 'kotak', 'sbi', 'goldmansachs',
    'jpmorgan', 'morganstanley', 'deutschebank', 'barclays', 'visa', 'mastercard',
    'genpact', 'wns', 'concentrix', 'teleperformance', 'quess', 'teamlease'
  ];

  var FREE_MAIL = ['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.in', 'outlook.com',
    'hotmail.com', 'live.com', 'rediffmail.com', 'protonmail.com', 'proton.me',
    'zohomail.com', 'aol.com', 'mail.com', 'gmx.com', 'icloud.com'];

  var PARKED_MARKERS = /afternic|sedo|dan\.com|hugedomains|domainmarket|sav\.com|bodis|parkingcrew|above\.com/i;
  var RESALE_REGISTRARS = /dropcatch|afternic|hugedomains|sav\.com|namecheap|dan\.com|sedo|domainmarket|tucows.*market/i;
  var SUSPICIOUS_TOKENS = /careers?|jobs?|hiring|recruit|apply|official|verify|onboard|placement|staffing/i;
  var UPI_SUFFIX = /^(okhdfcbank|okicici|oksbi|okaxis|ybl|paytm|upi|apl|axl|ibl|jupiteraxis|yesg|airtel|freecharge|slice|naviaxis|timecosmos|waaxis|waicici|wahdfcbank|wasbi)$/i;

  /* ---------- small helpers ---------- */

  function levenshtein(a, b) {
    a = String(a || ''); b = String(b || '');
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = new Array(b.length + 1);
    var cur = new Array(b.length + 1);
    for (var j = 0; j <= b.length; j++) prev[j] = j;
    for (var i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (var k = 1; k <= b.length; k++) {
        var cost = a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1;
        cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + cost);
      }
      for (var m = 0; m <= b.length; m++) prev[m] = cur[m];
    }
    return prev[b.length];
  }

  function unique(arr) {
    var seen = {}, out = [];
    arr.forEach(function (v) {
      var k = String(v).toLowerCase();
      if (!seen[k]) { seen[k] = 1; out.push(v); }
    });
    return out;
  }

  function registrableLabel(domain) {
    var parts = String(domain || '').toLowerCase().replace(/^www\./, '').split('.');
    if (parts.length <= 2) return parts[0] || '';
    var twoLevel = /^(co|com|net|org|gov|ac|edu|res|firm|gen|ind|nic)\.[a-z]{2}$/;
    if (twoLevel.test(parts.slice(-2).join('.'))) return parts[parts.length - 3] || '';
    return parts[parts.length - 2] || '';
  }

  function rootOfCompany(name) {
    var s = String(name || '').toLowerCase();
    s = s.replace(/[^a-z0-9\s&]/g, ' ');
    s = s.replace(/\b(private|pvt|limited|ltd|llp|inc|incorporated|corporation|corp|company|technologies|technology|tech|solutions|solution|services|service|systems|system|labs|lab|group|india|global|international|consulting|consultancy|ventures|enterprises|and|&|the|of)\b/g, ' ');
    return s.replace(/\s+/g, '');
  }

  function daysBetween(iso, now) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    return Math.floor(((now || new Date()).getTime() - d.getTime()) / 86400000);
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso || '');
    return d.toISOString().slice(0, 10);
  }

  /* ---------- registration numbers ---------- */

  function parseCIN(raw) {
    var s = String(raw || '').toUpperCase().replace(/\s+/g, '');
    var out = { raw: s, valid: false, errors: [] };
    if (!s) { out.errors.push('no CIN found'); return out; }
    if (s.length !== 21) out.errors.push('21 characters expected, ' + s.length + ' found');
    if (!/^[LU]/.test(s)) out.errors.push('first character must be L (listed) or U (unlisted)');
    if (!/^[LU]\d{5}/.test(s)) out.errors.push('characters 2-6 must be the 5-digit industry code');
    var state = s.slice(6, 8);
    out.stateCode = state;
    if (!CIN_STATES[state]) out.errors.push('state code "' + state + '" is not a state or union territory code');
    else out.stateName = CIN_STATES[state];
    var year = s.slice(8, 12);
    out.year = /^\d{4}$/.test(year) ? Number(year) : null;
    if (out.year === null) out.errors.push('characters 9-12 must be the year of incorporation');
    else if (out.year < 1850 || out.year > new Date().getFullYear()) out.errors.push('incorporation year ' + out.year + ' is not a possible year');
    var own = s.slice(12, 15);
    out.ownership = own;
    if (OWNERSHIP[own]) out.ownershipLabel = OWNERSHIP[own].label;
    else out.errors.push('characters 13-15 must be the ownership type (PLC, PTC, OPC, GOI, SGC, ULL, NPL, FLC)');
    if (!/^\d{6}$/.test(s.slice(15, 21))) out.errors.push('last 6 characters must be the registration number');
    out.valid = out.errors.length === 0;
    out.listed = s.charAt(0) === 'L';
    return out;
  }

  function parseLLPIN(raw) {
    var s = String(raw || '').toUpperCase().replace(/\s+/g, '');
    var out = { raw: s, valid: false, errors: [] };
    if (!s) { out.errors.push('no LLPIN found'); return out; }
    if (!/^[A-Z]{3}-\d{4}$/.test(s)) out.errors.push('LLPIN is 3 letters, a hyphen and 4 digits (for example AAB-1234)');
    out.valid = out.errors.length === 0;
    return out;
  }

  var GST_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  function gstinChecksum(first14) {
    var sum = 0;
    for (var i = 0; i < 14; i++) {
      var v = GST_CHARS.indexOf(first14.charAt(i));
      if (v < 0) return null;
      var factor = (i % 2 === 0) ? 1 : 2;
      var p = v * factor;
      sum += Math.floor(p / 36) + (p % 36);
    }
    return GST_CHARS.charAt((36 - (sum % 36)) % 36);
  }

  function parseGSTIN(raw) {
    var s = String(raw || '').toUpperCase().replace(/\s+/g, '');
    var out = { raw: s, valid: false, errors: [] };
    if (!s) { out.errors.push('no GSTIN found'); return out; }
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(s)) {
      out.errors.push('GSTIN is 15 characters: 2-digit state code, 10-character PAN, entity number, Z, check digit');
      return out;
    }
    out.stateCode = s.slice(0, 2);
    out.stateName = CIN_STATES[GST_STATES[out.stateCode]] || null;
    if (!GST_STATES[out.stateCode]) out.errors.push('state code "' + out.stateCode + '" is not a GST state code');
    out.pan = s.slice(2, 12);
    var expect = gstinChecksum(s.slice(0, 14));
    out.checksum = s.charAt(14);
    if (expect && expect !== s.charAt(14)) out.errors.push('check digit does not match the rest of the number (' + expect + ' expected)');
    out.valid = out.errors.length === 0;
    return out;
  }

  var PAN_TYPES = {
    P: 'individual', C: 'company', F: 'firm', H: 'Hindu undivided family',
    A: 'association of persons', T: 'trust', B: 'body of individuals',
    L: 'local authority', J: 'artificial juridical person', G: 'government'
  };

  function parsePAN(raw) {
    var s = String(raw || '').toUpperCase().replace(/\s+/g, '');
    var out = { raw: s, valid: false, errors: [] };
    if (!s) { out.errors.push('no PAN found'); return out; }
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(s)) {
      out.errors.push('PAN is 5 letters, 4 digits and a letter');
      return out;
    }
    out.type = PAN_TYPES[s.charAt(3)] || null;
    if (!out.type) out.errors.push('character 4 must be a holder type (P, C, F, H, A, T, B, L, J, G)');
    out.valid = out.errors.length === 0;
    return out;
  }

  /* ---------- extraction ---------- */

  function extract(text) {
    var src = String(text || '');
    var out = {
      cins: unique((src.match(/\b[LU]\d{5}[A-Z]{2}\d{4}(?:PLC|PTC|OPC|GOI|SGC|ULL|NPL|FLC)\d{6}\b/gi) || []).map(function (s) { return s.toUpperCase(); })),
      llpins: unique((src.match(/\b[A-Z]{3}-\d{4}\b/g) || []).map(function (s) { return s.toUpperCase(); })),
      gstins: unique((src.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]\b/gi) || []).map(function (s) { return s.toUpperCase(); })),
      pans: unique((src.match(/\b[A-Z]{5}\d{4}[A-Z]\b/g) || []).map(function (s) { return s.toUpperCase(); })),
      emails: unique(src.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []),
      urls: unique((src.match(/(?:https?:\/\/|www\.)[^\s<>"')]+/gi) || []).map(function (u) {
        return u.replace(/[.,;:!?]+$/, '');
      })),
      phones: unique(src.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g) || []),
      upiHandles: [],
      feeAsks: [],
      years: []
    };

    /* PAN must not double-count the PAN inside a GSTIN. */
    out.pans = out.pans.filter(function (p) { return !out.gstins.some(function (g) { return g.indexOf(p) === 2; }); });

    /* Domains from emails and URLs. */
    var domains = [];
    out.emails.forEach(function (e) { domains.push(e.split('@').pop().toLowerCase()); });
    out.urls.forEach(function (u) {
      var m = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0].toLowerCase();
      if (m && m.indexOf('.') > 0) domains.push(m);
    });
    out.domains = unique(domains);

    /* UPI handles: name@handle where the handle is a known PSP suffix, not a mail domain. */
    var handles = src.match(/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g) || [];
    out.upiHandles = unique(handles.filter(function (h) {
      var suffix = h.split('@')[1];
      return UPI_SUFFIX.test(suffix) && out.emails.indexOf(h) === -1;
    }));

    /* Fee asks, quoted from the letter rather than paraphrased. */
    var feeRe = /[^\n]{0,110}?\b(registration|training|security|refundable|onboarding|verification|processing|kit|laptop)\s+(fee|fees|deposit|charge|charges|amount)\b[^\n]{0,110}/gi;
    var m;
    function clip(str) {
      var t = String(str).replace(/\s+/g, ' ').trim().replace(/^[^A-Za-z0-9₹]+/, '');
      if (t.length > 170) {
        t = t.slice(0, 170);
        t = t.slice(0, t.lastIndexOf(' ')) + '…';
      }
      return t;
    }
    while ((m = feeRe.exec(src)) !== null) {
      var hit = m[0];
      var key = hit.search(/\b(registration|training|security|refundable|onboarding|verification|processing|kit|laptop)\s+(fee|fees|deposit|charge|charges|amount)\b/i);
      if (key > 45) {
        hit = hit.slice(key - 45);
        hit = hit.slice(hit.indexOf(' ') + 1);
      }
      var sentence = hit.lastIndexOf('. ');
      if (sentence > 0 && sentence < 70) hit = hit.slice(sentence + 2);
      out.feeAsks.push(clip(hit));
      if (out.feeAsks.length >= 4) break;
    }

    /* Years mentioned as "since 2009", "established in 2012", "founded 2015". */
    var sinceRe = /\b(?:since|established(?:\s+in)?|founded(?:\s+in)?|incorporated(?:\s+in)?|operating\s+since)\s*[:\-]?\s*((?:19|20)\d{2})\b/gi;
    while ((m = sinceRe.exec(src)) !== null) out.years.push(Number(m[1]));

    out.letterDate = (function () {
      var MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
      var m1 = src.match(/\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+((?:19|20)\d{2})\b/i);
      var m2 = src.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+((?:19|20)\d{2})\b/i);
      var m3 = src.match(/\b((?:19|20)\d{2})-(\d{2})-(\d{2})\b/);
      var y, mo, day;
      if (m1) { day = +m1[1]; mo = MONTHS.indexOf(m1[2].toLowerCase()); y = +m1[3]; }
      else if (m2) { mo = MONTHS.indexOf(m2[1].toLowerCase()); day = +m2[2]; y = +m2[3]; }
      else if (m3) { y = +m3[1]; mo = +m3[2] - 1; day = +m3[3]; }
      else return null;
      if (mo < 0 || day < 1 || day > 31) return null;
      var d = new Date(Date.UTC(y, mo, day));
      return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
    })();

    /* Company name: the line that ends in a legal form. */
    var nameRe = /([A-Z][A-Za-z0-9&'()\- ]{1,60}?\b(?:Private Limited|Pvt\.? Ltd\.?|Limited|Ltd\.?|LLP|Inc\.?|Corporation))\b/;
    var nm = src.match(nameRe);
    if (nm) {
      var name = nm[1].replace(/\s+/g, ' ').trim();
      /* Drop a greeting or a sentence fragment that ran into the name. */
      name = name.replace(/^(?:dear|hi|hello|to|from|attn|subject)\b[^A-Z]*/i, '').trim();
      name = name.replace(/^(?:candidate|sir|madam|team)\b[,\s]*/i, '').trim();
      out.companyName = name || null;
    } else {
      out.companyName = null;
    }

    /* States named in the text, to compare against the CIN. */
    var stateHits = [];
    Object.keys(CIN_STATES).forEach(function (code) {
      var name = CIN_STATES[code];
      if (name && new RegExp('\\b' + name.replace(/&/g, '(&|and)') + '\\b', 'i').test(src)) stateHits.push(code);
    });
    out.statesNamed = unique(stateHits);

    return out;
  }

  /* ---------- check 2: sender domain ---------- */

  function checkDomain(input) {
    var d = input || {};
    var domain = String(d.domain || '').toLowerCase();
    var label = registrableLabel(domain);
    var root = rootOfCompany(d.companyName);
    var row = {
      id: 'domain',
      title: 'Sender domain',
      status: 'not run',
      headline: '',
      evidence: [],
      cannot: 'that the domain is malicious, or who is behind it',
      reason: ''
    };

    if (!domain) {
      row.reason = 'The letter names no email address or website, so there is no domain to look up.';
      return row;
    }

    var rdap = d.rdap || null;
    if (rdap && rdap.state === 'not-found') {
      row.status = 'flag';
      row.headline = domain + ' is not registered in the registry of record for its ending.';
      row.evidence.push({ k: 'RDAP lookup', v: 'no registration record returned for ' + domain });
      row.evidence.push({ k: 'What that means', v: 'No registry holds this name today, so an address at it cannot belong to a company.' });
      return row;
    }
    if (!rdap || rdap.state === 'error') {
      row.status = 'not run';
      row.reason = 'The registry did not answer for ' + domain + (rdap && rdap.error ? ' (' + rdap.error + ')' : '') + '. Nothing is concluded from a failed lookup.';
      return row;
    }

    var age = rdap.registered ? daysBetween(rdap.registered, d.now) : null;
    var flags = [];
    var cautions = [];

    row.evidence.push({ k: 'Domain', v: domain });
    if (rdap.registered) row.evidence.push({ k: 'Registered', v: fmtDate(rdap.registered) + (age !== null ? ' (' + age + ' days ago)' : '') });
    if (rdap.registrar) row.evidence.push({ k: 'Registrar', v: rdap.registrar });
    if (rdap.status && rdap.status.length) row.evidence.push({ k: 'Registry status', v: rdap.status.join(', ') });

    /* Age. */
    if (age !== null && age < 180) {
      flags.push('registered ' + age + ' days ago');
    } else if (age !== null && age < 365) {
      cautions.push('registered ' + age + ' days ago, under a year');
    }

    /* Lookalike: distance to the company's own name, then to known employers. */
    if (label && root) {
      var dc = levenshtein(label, root);
      row.evidence.push({ k: 'Company name gives', v: root + ' (' + (dc === 0 ? 'matches the domain' : dc + ' edit' + (dc === 1 ? '' : 's') + ' apart') + ')' });
      if (dc === 0) {
        /* exact match: nothing to flag here */
      } else if (root.length >= 4 && label.indexOf(root) === 0) {
        var extra = label.slice(root.length);
        if (SUSPICIOUS_TOKENS.test(extra)) flags.push('carries the company name plus "' + extra + '", which the company does not use');
        else row.evidence.push({ k: 'Domain vs name', v: 'the domain adds "' + extra + '" to the company name' });
      } else if (root.length >= 5 && dc <= 2) {
        flags.push(dc + ' edit' + (dc === 1 ? '' : 's') + ' from the company name');
      }
    }

    if (label) {
      var best = null;
      BRANDS.forEach(function (b) {
        var dist = levenshtein(label, b);
        if (dist <= 2 && (!best || dist < best.dist)) best = { brand: b, dist: dist };
        if (label.indexOf(b) === 0 && label !== b && label.length > b.length) {
          var extra = label.slice(b.length);
          if (SUSPICIOUS_TOKENS.test(extra) && (!best || best.dist > 2)) best = { brand: b, dist: 2, extra: extra };
        }
      });
      if (best) {
        var how = best.extra ? 'the brand plus "' + best.extra + '"' : (best.dist === 0 ? 'exact' : best.dist + ' edit' + (best.dist === 1 ? '' : 's'));
        row.evidence.push({ k: 'Nearest known employer domain', v: best.brand + '.… (' + how + ')' });
        if (best.dist > 0 || best.extra) {
          flags.push('sits next to ' + best.brand + ' without being it');
        }
      }
    }

    /* Parking and resale markers. */
    var parking = [];
    (d.txt || []).forEach(function (t) { if (PARKED_MARKERS.test(t)) parking.push(t); });
    if (parking.length) {
      row.evidence.push({ k: 'DNS TXT', v: parking[0] });
      flags.push('the domain carries a resale or parking marker');
    }
    if (rdap.registrar && RESALE_REGISTRARS.test(rdap.registrar)) {
      flags.push('held by a resale registrar (' + rdap.registrar + ')');
    }

    row.status = flags.length ? 'flag' : 'pass';
    row.flags = flags;
    row.cautions = cautions;
    if (flags.length) row.headline = domain + ': ' + flags.join('; ') + '.';
    else if (cautions.length) row.headline = domain + ': ' + cautions.join('; ') + '.';
    else row.headline = domain + ' was registered ' + (rdap.registered ? fmtDate(rdap.registered) : 'in the registry') + ' and is not a lookalike of the company name.';
    return row;
  }

  /* ---------- check 3: mail authentication ---------- */

  function checkMail(input) {
    var d = input || {};
    var domain = String(d.domain || '').toLowerCase();
    var row = {
      id: 'mail',
      title: 'Mail authentication',
      status: 'not run',
      headline: '',
      evidence: [],
      cannot: 'that a person wrote the message, or that the mail came from this domain',
      reason: ''
    };
    if (!domain) {
      row.reason = 'The letter names no sender domain, so there are no DNS records to read.';
      return row;
    }
    var dns = d.dns;
    if (!dns || dns.state === 'error') {
      row.reason = 'The DNS resolver did not answer for ' + domain + '. Nothing is concluded from a failed lookup.';
      return row;
    }

    var flags = [];
    var cautions = [];
    var txt = dns.txt || [];
    var spf = txt.filter(function (t) { return /^v=spf1\b/i.test(t); })[0] || null;
    var dmarc = (dns.dmarc || []).filter(function (t) { return /^v=DMARC1\b/i.test(t); })[0] || null;
    var mx = dns.mx || [];

    row.evidence.push({ k: 'SPF', v: spf ? spf : 'none' });
    row.evidence.push({ k: 'DMARC', v: dmarc ? dmarc : 'none' });
    row.evidence.push({ k: 'MX', v: mx.length ? mx.slice(0, 3).join(', ') + (mx.length > 3 ? ' +' + (mx.length - 3) : '') : 'none' });

    if (!spf) flags.push('no SPF record, so any server may send as this domain');
    else if (/^v=spf1\s+-all\s*$/i.test(spf)) flags.push('SPF authorises no server at all');

    if (!dmarc) flags.push('no DMARC record, so no policy and no reports');
    else {
      var p = (dmarc.match(/\bp\s*=\s*([a-z]+)/i) || [])[1];
      if (p === 'none') cautions.push('DMARC exists but enforces nothing (p=none)');
    }

    if (!mx.length) flags.push('the domain cannot receive mail, so a reply cannot arrive');

    /* DKIM: the selector lives in the letter, so probe the usual ones and say what was found. */
    var dkim = dns.dkim || {};
    var selectors = Object.keys(dkim);
    var found = selectors.filter(function (s) { return dkim[s] === 'found'; });
    row.evidence.push({
      k: 'DKIM',
      v: found.length
        ? 'key published under ' + found.join(', ')
        : 'no key under ' + selectors.length + ' common selectors (' + selectors.join(', ') + ')'
    });

    /* A company writing from a free mailbox. */
    var freeMail = FREE_MAIL.indexOf(domain) !== -1;
    if (freeMail && d.companyName) {
      flags.push('the letter is from a free mailbox (' + domain + ') while claiming to be ' + d.companyName);
    }

    row.status = flags.length ? 'flag' : 'pass';
    row.flags = flags;
    row.cautions = cautions;
    if (flags.length) row.headline = domain + ': ' + flags.join('; ') + '.';
    else if (cautions.length) row.headline = domain + ' publishes SPF and mail exchangers, but ' + cautions.join('; ') + '.';
    else row.headline = domain + ' publishes SPF, a DMARC policy and mail exchangers, and is not a free mailbox.';
    return row;
  }

  /* ---------- check 4: the letter against itself ---------- */

  function checkLetter(input) {
    var d = input || {};
    var x = d.extract || extract(d.text || '');
    var row = {
      id: 'letter',
      title: 'The letter against itself',
      status: 'not run',
      headline: '',
      evidence: [],
      cannot: 'that the offer exists, or that the company wrote this letter',
      reason: ''
    };
    var flags = [];
    var checked = 0;

    var cin = x.cins.length ? parseCIN(x.cins[0]) : null;
    var llpin = x.llpins.length ? parseLLPIN(x.llpins[0]) : null;
    var gstin = x.gstins.length ? parseGSTIN(x.gstins[0]) : null;
    var pan = !gstin && x.pans.length ? parsePAN(x.pans[0]) : null;

    var saysLLP = /\bLLP\b|limited liability partnership/i.test(d.text || '');
    var saysPrivate = /private\s+limited|pvt\.?\s*ltd/i.test(d.text || '');

    if (cin) {
      checked++;
      row.evidence.push({ k: 'CIN', v: cin.raw });
      if (!cin.valid) {
        flags.push('the CIN is not a valid number: ' + cin.errors.join('; '));
      } else {
        row.evidence.push({ k: 'CIN decodes to', v: cin.stateName + ', incorporated ' + cin.year + ', ' + cin.ownershipLabel + ', ' + (cin.listed ? 'listed' : 'unlisted') });
        var own = OWNERSHIP[cin.ownership];
        if (saysLLP) {
          flags.push('the letter calls the company an LLP, but a CIN belongs to a company; an LLP has an LLPIN');
        } else if (cin.ownership === 'PTC' && !saysPrivate) {
          flags.push('the CIN is a private limited company but the letter writes the name without "Private"');
        } else if (cin.ownership === 'PLC' && saysPrivate) {
          flags.push('the CIN is a public limited company but the letter says private limited');
        }
        if (cin.year && x.years.length && Math.min.apply(null, x.years) < cin.year) {
          flags.push('the letter says the company has traded since ' + Math.min.apply(null, x.years) + ', but the CIN is from ' + cin.year);
        }
        if (cin.stateCode && x.statesNamed.length && x.statesNamed.indexOf(cin.stateCode) === -1) {
          var named = x.statesNamed.map(function (c) { return CIN_STATES[c]; }).join(', ');
          flags.push('the CIN is registered in ' + cin.stateName + ', but the only state in the letter is ' + named);
        }
        if (cin.year && x.letterDate && Number(x.letterDate.slice(0, 4)) < cin.year) {
          flags.push('the letter is dated ' + x.letterDate + ', before the incorporation year in its own CIN');
        }
        if (own && own.words.length && !saysLLP) {
          var wordingMatch = own.words.some(function (w) { return new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(d.text || ''); });
          if (!wordingMatch) flags.push('the CIN says ' + cin.ownershipLabel + ' and the letter never uses that form of the name');
        }
      }
    }

    if (llpin) {
      checked++;
      row.evidence.push({ k: 'LLPIN', v: llpin.raw });
      if (!llpin.valid) flags.push('the LLPIN is not a valid number: ' + llpin.errors.join('; '));
      else if (!saysLLP) flags.push('the letter gives an LLPIN but never calls the company an LLP');
    }

    if (gstin) {
      checked++;
      row.evidence.push({ k: 'GSTIN', v: gstin.raw });
      if (!gstin.valid) flags.push('the GSTIN fails its own check digit or structure: ' + gstin.errors.join('; '));
      else {
        row.evidence.push({ k: 'GSTIN decodes to', v: (gstin.stateName || gstin.stateCode) + ', PAN ' + gstin.pan });
        if (cin && cin.valid && cin.stateCode && GST_STATES[gstin.stateCode] && GST_STATES[gstin.stateCode] !== cin.stateCode) {
          flags.push('the GSTIN is registered in ' + (gstin.stateName || gstin.stateCode) + ' and the CIN in ' + cin.stateName);
        }
        var panType = PAN_TYPES[gstin.pan.charAt(3)];
        if (panType && cin && cin.valid) {
          var wantsCompany = cin.ownership === 'PTC' || cin.ownership === 'PLC';
          if (wantsCompany && panType !== 'company') flags.push('the PAN inside the GSTIN belongs to a ' + panType + ', not a company');
        }
      }
    } else if (pan) {
      checked++;
      row.evidence.push({ k: 'PAN', v: pan.raw + (pan.type ? ' (' + pan.type + ')' : '') });
      if (!pan.valid) flags.push('the PAN is not a valid number: ' + pan.errors.join('; '));
    }

    /* The website in the letter against the domain the mail came from. */
    var letterDomains = (x.domains || []).filter(function (dm) { return FREE_MAIL.indexOf(dm) === -1; });
    if (d.domain && letterDomains.length) {
      var others = letterDomains.filter(function (dm) { return dm !== String(d.domain).toLowerCase() && dm.indexOf(String(d.domain).toLowerCase()) === -1; });
      if (others.length) {
        checked++;
        row.evidence.push({ k: 'Domains in the letter', v: unique(letterDomains).join(', ') });
        row.evidence.push({ k: 'Domain the mail came from', v: d.domain });
        flags.push('the letter points at ' + others[0] + ' and the mail came from ' + d.domain);
      }
    }

    if (!checked) {
      row.reason = 'The letter carries no CIN, LLPIN, GSTIN or PAN, and no second domain to compare. There is nothing here to check against itself.';
      return row;
    }

    row.status = flags.length ? 'flag' : 'pass';
    row.headline = flags.length
      ? flags.join('; ').replace(/^./, function (c) { return c.toUpperCase(); }) + '.'
      : checked + ' internal consistency check' + (checked === 1 ? '' : 's') + ' passed: the numbers in the letter agree with each other.';
    row.flags = flags;
    return row;
  }

  /* ---------- the rows this build does not run ---------- */

  function notRunRows() {
    return [
      {
        id: 'registry',
        title: 'Company and CIN, against the registry',
        status: 'not run',
        headline: 'The MCA company master data was not read.',
        evidence: [],
        cannot: 'that the company exists, that the CIN is its CIN, or that it is still active',
        reason: 'The public MCA search is a captcha-guarded form with no open API, and this build does not scrape it. The CIN was checked for structure and internal consistency instead (row 4), which is not the same thing.'
      },
      {
        id: 'payee',
        title: 'Who receives the fee',
        status: 'not run',
        headline: 'No public record maps a UPI handle or account number to a company.',
        evidence: [],
        cannot: 'that the payee is the fraudster',
        reason: 'There is no public registry of who owns a UPI handle or a bank account. This build shows you the handle it found in the letter and stops there.'
      },
      {
        id: 'history',
        title: 'Seen before',
        status: 'not run',
        headline: 'The history table is empty.',
        evidence: [],
        cannot: 'anything on first sight',
        reason: 'Nothing has been filed in this build yet, so there is nothing to match against. An empty table is not a clean record.'
      }
    ];
  }

  /* ---------- the verdict ---------- */

  function verdict(rows) {
    var flagged = rows.filter(function (r) { return r.status === 'flag'; });
    var passed = rows.filter(function (r) { return r.status === 'pass'; });
    var skipped = rows.filter(function (r) { return r.status === 'not run'; });
    var out = {
      flagged: flagged.length,
      passed: passed.length,
      skipped: skipped.length,
      total: rows.length,
      level: 'unknown',
      title: '',
      body: ''
    };
    if (flagged.length) {
      out.level = 'stop';
      out.title = 'STOP. ' + flagged.length + ' of ' + rows.length + ' checks failed against a record.';
      out.body = flagged.map(function (r) { return r.title; }).join(', ') + '. ' + (skipped.length ? skipped.length + ' checks did not run, so this is not the whole picture either.' : '');
    } else if (passed.length && skipped.length) {
      out.level = 'unproven';
      out.title = 'NOT PROVEN. ' + passed.length + ' of ' + rows.length + ' checks ran and found nothing. ' + skipped.length + ' did not run.';
      out.body = 'The rows that did not run are not passes. This report does not say the offer is safe.';
    } else if (passed.length && !skipped.length) {
      out.level = 'unproven';
      out.title = 'NOT PROVEN. Every check ran and found nothing, which is not the same as safe.';
      out.body = 'A letter can be internally consistent and still be fraudulent.';
    } else {
      out.level = 'unknown';
      out.title = 'NOTHING RAN.';
      out.body = 'No check could reach a record for this letter.';
    }
    return out;
  }

  function run(text, lookups) {
    var l = lookups || {};
    var x = extract(text);
    var domain = l.domain || (x.emails.length ? x.emails[0].split('@').pop().toLowerCase() : (x.domains[0] || ''));
    var rows = [
      notRunRows()[0],
      checkDomain({ domain: domain, companyName: x.companyName, rdap: l.rdap, txt: (l.dns && l.dns.txt) || [], now: l.now }),
      checkMail({ domain: domain, companyName: x.companyName, dns: l.dns }),
      checkLetter({ text: text, extract: x, domain: domain }),
      notRunRows()[1],
      notRunRows()[2]
    ];
    /* Keep the deck's order: registry, domain, mail, letter, payee, history. */
    return { extract: x, domain: domain, rows: rows, verdict: verdict(rows) };
  }

  return {
    CIN_STATES: CIN_STATES, GST_STATES: GST_STATES, BRANDS: BRANDS, FREE_MAIL: FREE_MAIL,
    levenshtein: levenshtein, registrableLabel: registrableLabel, rootOfCompany: rootOfCompany,
    daysBetween: daysBetween, fmtDate: fmtDate,
    parseCIN: parseCIN, parseLLPIN: parseLLPIN, parseGSTIN: parseGSTIN, parsePAN: parsePAN,
    gstinChecksum: gstinChecksum, extract: extract,
    checkDomain: checkDomain, checkMail: checkMail, checkLetter: checkLetter,
    notRunRows: notRunRows, verdict: verdict, run: run
  };
});
