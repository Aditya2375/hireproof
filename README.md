# HireProof

A job or internship offer arrives as three things that look official: a letter with a company name and a registration number, a recruiter with an email address, and a payment ask. HireProof checks those claims against records that exist outside the letter, shows the value each check returned, and says which checks it could not run.

It never says an offer is safe.

Built for **OpenVerse '26, Round 3** (team Do You Care). Round 2 set out six checks; this is the working slice of three, plus three named as not run.

## What runs

| Check | Reads | Answer comes from |
| --- | --- | --- |
| Sender domain | the email address or site in the letter | RDAP registration data, plus an edit-distance comparison against the company's own name and against 60 large employers |
| Mail authentication | the sender's domain | SPF, DMARC, MX and DKIM records over DNS |
| The letter against itself | CIN, LLPIN, GSTIN and PAN | the structure of each number, its own check digit, and the letter's own wording |

## What does not run, and why

- **Company and CIN against the registry.** The public MCA company master data search is a captcha-guarded form with no open API. This build does not scrape it, so it cannot confirm that a CIN belongs to the company that wrote the letter. The CIN is checked for structure and internal consistency instead.
- **Who receives the fee.** No public record maps a UPI handle or a bank account to a company. The handle is shown to the reader and nothing more is claimed about it.
- **Seen before.** The history table is empty in this build, so there is nothing to match against.

A row that did not run is shown as not run. It is never filled in with a guess.

## How a verdict is decided

- **Fail** means a record contradicts the letter: an unregistered domain, a domain registered days ago, a domain whose SPF authorises no server or whose MX is missing, a CIN whose state code does not exist or whose incorporation year precedes the letter, a GSTIN whose check digit does not add up.
- **Pass** means the records this row reads agree with the letter. It never means the offer is real.
- **Not run** means the row could not reach a record.

Any fail produces STOP. No fail with any row not run produces NOT PROVEN. The words "safe" and "verified" do not appear in a verdict.

## Known false alarms

These are treated as bugs, not accepted noise:

- An LLP has an LLPIN, not a CIN. When a letter names an LLP, the letter row reads the LLPIN and does not demand a CIN.
- A new domain can belong to a real new company, so a domain under a year old is a caution, not a fail.
- A company can sit behind a registrar's privacy service. The registrar name is shown, not judged.
- A DMARC policy of `p=none` is a caution: it exists, it enforces nothing.

## Files

```
index.html            the page
assets/checks.js      extraction and the three checks: pure functions, no network
assets/net.js         RDAP and DNS over HTTPS, with timeouts and a per-domain cache
assets/app.js         the page: tabs, PDF reading, the report, copy and print
assets/samples.js     three letters to try
assets/site.css       the design
tests.html            every rule against a case that should trip it
```

## Running it

Static files, no build step, no dependencies installed:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/` for the checker and `http://localhost:8000/tests.html` for the tests. Any static host works; the live copy runs on GitHub Pages.

## Privacy and security

- The letter is never uploaded or stored. It stays in the page. Only the sender's domain and the DNS names built from it leave the browser, to `rdap.org` and to Cloudflare's DNS over HTTPS endpoint.
- No account, no cookies, no analytics, no local storage.
- Every value on screen is written into the DOM as text, never as markup, because every value comes from a document someone else wrote. That closes the obvious injection path.
- A Content Security Policy limits scripts to this origin and the PDF reader's CDN, blocks framing, and blocks form submission.
- PDF reading is local, with `isEvalSupported` off. Scanned pages carry no text layer and are refused rather than guessed at.
- Lookups time out after nine seconds and report "not run" instead of a false result.

## Limits

- No OCR: scanned offers cannot be read.
- No company registry access, so ownership of a CIN is unverified.
- No history table, so a repeat letter is not recognised.
- The DKIM check probes eight common selectors. A letter that names its selector is not something this build parses, so a missing DKIM result means "no key under the selectors tried", not "no DKIM".

## Sources

- Registration data: [rdap.org](https://rdap.org), which bootstraps to the registry for the domain's ending.
- DNS: Cloudflare [DNS over HTTPS](https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/) JSON endpoint.
- CIN, LLPIN, GSTIN and PAN formats: Ministry of Corporate Affairs company master data conventions and the GST Network's GSTIN specification, including the check-digit algorithm.
- The fraud pattern and the advice quoted on the page: I4C advisory TAU/ADV/004, 8 April 2025, and [cybercrime.gov.in](https://cybercrime.gov.in).

## Licence

MIT. See [LICENSE](LICENSE).
