import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';
import { loadProfile } from './test-profile.mjs';

const require = createRequire(import.meta.url);
const { messages, detectLanguage } = require('../locales.js');
const {
  LAW_META,
  isLawReviewDue,
  fmtNzd,
  fmtSignedNzd,
  fmtNzdCents,
  fmtSignedNzdCents,
  fmtPctBps,
  formatCentsForInput,
  parseNzdCentsStrict,
  convertIncomeModeCents,
  convertFeeModeCents,
  normalizeStateRuntime,
  parseScenarioHash,
  parseScenarioHashStatus,
  encodeScenarioHash,
  evaluateRuntimeWithDrafts,
  computeNzFamilyBoost
} = require('../app.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('R219 test scope is versioned, linked and distinguishes draft from verified coverage', t => {
  const plan = loadProfile(process.cwd());
  assert.ok(!plan.reasons.includes('missing'), 'Restore tools/test-profile.json');
  assert.match(read('docs/HANDOFF.md'), /\]\(\.\.\/tools\/test-profile\.json\)/);
  if (plan.status !== 'planned') t.diagnostic('R219 scope pending. Structural verification only. Run test-profile.mjs --require-confirmed before delivery.');
});

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /<html\b[^>]*\blang="en"[^>]*\bdata-region="NZ"/);
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('(A) class NZ-National region UI: single-locale en Beta dictionary, complete labels, safe fallback', () => {
  assert.deepEqual(Object.keys(messages), ['en']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], field);
  }
  assert.equal(detectLanguage(['en-NZ']), 'en');
  assert.equal(detectLanguage(['en-AU']), 'en');
  assert.equal(detectLanguage(['zh-TW']), 'en');
  assert.equal(detectLanguage([], 'mi-NZ'), 'en');
});

test('all 29 independent-hand-calculation Oracles in tools/oracles/index.json match computeNzFamilyBoost exactly', () => {
  const oracleDoc = JSON.parse(read('tools/oracles/index.json'));
  assert.equal(oracleDoc.cases.length, 29);
  for (const c of oracleDoc.cases) {
    assert.equal(c.origin, 'independent-hand-calculation', c.id);
    const res = computeNzFamilyBoost(c.input, { evaluationDate: c.evaluationDate });
    assert.equal(res.ok, true, `${c.id} should evaluate ok`);
    assert.equal(res.ruleSetId, c.ruleVersion, `${c.id}.ruleSetId`);
    for (const [k, exp] of Object.entries(c.expected)) {
      const actual = res[k];
      if (typeof exp === 'boolean') {
        assert.equal(actual, exp, `${c.id}.${k}`);
      } else {
        assert.equal(String(actual), String(exp), `${c.id}.${k}`);
      }
    }
  }
});

test('P1-01 & P2-01 regressions: BigInt unit conversion prevents silent clamp ($4,000/wk ECE + $3,900/wk WINZ -> $520) & NZ$229,143.99/yr keeps NZ$0.05', () => {
  // P1-01: $4,000/wk ECE + $3,900/wk WINZ = $100/wk net -> $1,300/qtr net -> $520.00 rebate
  const wkRes = computeNzFamilyBoost({ feeMode: 'weekly', eceFeesCents: 400000, winzSubsidyCents: 390000 });
  assert.equal(wkRes.ok, true);
  assert.equal(wkRes.quarterlyCreditCents, 52000);
  const convToQtr = convertFeeModeCents(400000, 390000, 'weekly', 'quarterly');
  assert.equal(convToQtr.ok, true);
  assert.equal(convToQtr.eceFeesCents, 5200000);
  assert.equal(convToQtr.winzSubsidyCents, 5070000);
  const qtrRes = computeNzFamilyBoost({ feeMode: 'quarterly', eceFeesCents: convToQtr.eceFeesCents, winzSubsidyCents: convToQtr.winzSubsidyCents });
  assert.equal(qtrRes.ok, true);
  assert.equal(qtrRes.quarterlyCreditCents, 52000);
  const roundTrip = convertFeeModeCents(convToQtr.eceFeesCents, convToQtr.winzSubsidyCents, 'quarterly', 'weekly');
  assert.equal(roundTrip.ok, true);
  assert.equal(roundTrip.eceFeesCents, 400000);
  assert.equal(roundTrip.winzSubsidyCents, 390000);

  // Overflow on basis switch is explicitly blocked (never silently clamped!)
  assert.equal(convertFeeModeCents(6000000, 0, 'weekly', 'quarterly').ok, false);
  assert.equal(convertIncomeModeCents(250000000, 'quarterly', 'annual').ok, false);

  // P2-01: Annual income NZ$229,143.99 / 4 = NZ$57,285.9975 -> 22,285 complete excess dollars -> NZ$0.05
  const annCliff = computeNzFamilyBoost({ incomeMode: 'annual', householdIncomeNzd: '229143.99', eceFeesNzd: '3900.00' });
  assert.equal(annCliff.ok, true);
  assert.equal(annCliff.completeExcessDollars, 22285);
  assert.equal(annCliff.abatementCents, 155995);
  assert.equal(annCliff.quarterlyCreditCents, 5);
  assert.equal(annCliff.atOrAboveUpperCutoff, false);
});

test('strict v1.1.0 API guardrails: *Cents safe-int only, unknown/non-enum/Symbol/undefined/accessor/conflict rejected', () => {
  for (const badVal of ['3000000', '30000.00', ['3000000'], 30000.5, null, true, NaN, -1, 800000001]) {
    const r = computeNzFamilyBoost({ householdIncomeCents: badVal });
    assert.equal(r.ok, false, `should reject householdIncomeCents=${JSON.stringify(badVal)}`);
    assert.equal(r.actionsAllowed, false);
    assert.equal(r.errorField, 'householdIncomeCents');
  }
  for (const badFee of ['260000', '2600.00', 2600.5, null, true, NaN, -1, 65000001]) {
    assert.equal(computeNzFamilyBoost({ eceFeesCents: badFee }).ok, false);
    assert.equal(computeNzFamilyBoost({ winzSubsidyCents: badFee }).ok, false);
  }

  // Conflicting *Nzd + *Cents rejected
  assert.equal(computeNzFamilyBoost({ householdIncomeNzd: '30000.00', householdIncomeCents: 3000000 }).ok, false);
  assert.equal(computeNzFamilyBoost({ eceFeesNzd: '2600.00', eceFeesCents: 260000 }).ok, false);
  assert.equal(computeNzFamilyBoost({ winzSubsidyNzd: '0.00', winzSubsidyCents: 0 }).ok, false);

  // Conflicting input.evaluationDate vs options.evaluationDate rejected via resolveEvaluationDateStrict
  assert.equal(computeNzFamilyBoost({ evaluationDate: '2026-06-01' }, { evaluationDate: '2026-09-01' }).ok, false);
  const sameDate = computeNzFamilyBoost({ evaluationDate: '2026-09-15' }, { evaluationDate: '2026-09-15' });
  assert.equal(sameDate.ok, true);

  // Unknown keys rejected across all paths
  for (const badObj of [{ income: 30000 }, { fee: 2600 }, { foo: 1 }]) {
    assert.equal(computeNzFamilyBoost(badObj).ok, false);
    assert.equal(evaluateRuntimeWithDrafts(badObj, {}).ok, false);
    assert.equal(evaluateRuntimeWithDrafts({}, badObj).ok, false);
    assert.throws(() => normalizeStateRuntime(badObj), TypeError);
    assert.throws(() => encodeScenarioHash(badObj), TypeError);
  }
  assert.equal(computeNzFamilyBoost({}, { bogusOpt: true }).ok, false);
  assert.equal(evaluateRuntimeWithDrafts({}, {}, { bogusOpt: true }).ok, false);

  // Explicit undefined on ANY own key strictly rejected
  assert.equal(computeNzFamilyBoost({ evaluationDate: undefined }).ok, false);
  assert.equal(computeNzFamilyBoost({}, { evaluationDate: undefined }).ok, false);
  assert.equal(evaluateRuntimeWithDrafts({}, {}, { evaluationDate: undefined }).ok, false);
  assert.equal(computeNzFamilyBoost({ householdIncomeNzd: undefined }).ok, false);
  assert.equal(evaluateRuntimeWithDrafts({ householdIncomeCents: undefined }, {}).ok, false);
  assert.equal(evaluateRuntimeWithDrafts({}, { householdIncomeNzd: undefined }).ok, false);
  assert.throws(() => normalizeStateRuntime({ householdIncomeCents: undefined }), TypeError);

  // Malformed evaluationDate rejected
  for (const badDate of [null, '', ' ', ' 2026-09-15', '2026-09-15 ', ['2026-09-15'], '2026-02-30', '2026/09/15', 20260915]) {
    assert.equal(computeNzFamilyBoost({ evaluationDate: badDate }).ok, false);
    assert.equal(computeNzFamilyBoost({}, { evaluationDate: badDate }).ok, false);
    assert.equal(evaluateRuntimeWithDrafts({}, {}, { evaluationDate: badDate }).ok, false);
  }

  // Zero silent clamping on normalizeStateRuntime, encodeScenarioHash, evaluateRuntimeWithDrafts
  assert.throws(() => normalizeStateRuntime({ householdIncomeCents: -1 }), RangeError);
  assert.throws(() => normalizeStateRuntime({ householdIncomeCents: 999999999 }), RangeError);
  assert.throws(() => normalizeStateRuntime({ eceFeesCents: 65000001 }), RangeError);
  assert.throws(() => normalizeStateRuntime({ winzSubsidyCents: -1 }), RangeError);
  assert.throws(() => normalizeStateRuntime({ incomeMode: 'monthly' }), RangeError);
  assert.throws(() => normalizeStateRuntime({ feeMode: 'daily' }), RangeError);
  assert.throws(() => normalizeStateRuntime({ childrenCount: '0' }), RangeError);
  assert.throws(() => normalizeStateRuntime({ claimQuarter: 'q5' }), RangeError);
  assert.throws(() => encodeScenarioHash({ eceFeesCents: 66000000 }), RangeError);
  assert.equal(evaluateRuntimeWithDrafts({ householdIncomeCents: -1 }, {}).ok, false);

  // Strict TypeError/RangeError guards on ALL exported fmt* formatters (via v1.1.0 shared guardrails)
  for (const bad of [null, undefined, '100', {}, [], true]) {
    assert.throws(() => fmtNzd(bad), TypeError);
    assert.throws(() => fmtSignedNzd(bad), TypeError);
    assert.throws(() => fmtNzdCents(bad), TypeError);
    assert.throws(() => fmtSignedNzdCents(bad), TypeError);
    assert.throws(() => fmtPctBps(bad), TypeError);
    assert.throws(() => formatCentsForInput(bad), TypeError);
  }
  for (const badNum of [NaN, Infinity, -Infinity, 1e308, -1e308]) {
    assert.throws(() => fmtNzd(badNum), RangeError);
    assert.throws(() => fmtSignedNzd(badNum), RangeError);
  }
  assert.throws(() => fmtNzdCents(12.5), TypeError);
  assert.throws(() => fmtSignedNzdCents(12.5), TypeError);
  assert.throws(() => fmtPctBps(12.5), TypeError);
  assert.throws(() => formatCentsForInput(12.5), TypeError);
  assert.throws(() => formatCentsForInput(-1), RangeError);

  assert.equal(fmtNzd(-0.004), 'NZ$0.00');
  assert.equal(fmtNzd(-0.5), '−NZ$0.50');
  assert.equal(fmtNzd(10000.005), 'NZ$10,000.01');
  assert.equal(fmtNzd(-10000.005), '−NZ$10,000.01');
  assert.equal(fmtSignedNzd(10000.005), '+NZ$10,000.01');
  assert.equal(fmtSignedNzd(-0.004), 'NZ$0.00');
  assert.equal(fmtNzdCents(156000), 'NZ$1,560.00');
  assert.equal(fmtSignedNzdCents(-156000), '−NZ$1,560.00');
  assert.equal(fmtPctBps(4000), '40.00%');
  assert.equal(formatCentsForInput(3000000), '30000.00');

  // Pure BigInt formatting without Number float precision loss (MAX_SAFE_INTEGER + 2)
  assert.equal(formatCentsForInput(9007199254740993n), '90071992547409.93');
  assert.equal(fmtNzdCents(9007199254740993n), 'NZ$90,071,992,547,409.93');
  assert.equal(fmtSignedNzdCents(-9007199254740993n), '−NZ$90,071,992,547,409.93');

  // parseNzdCentsStrict rejects NaN, non-integer, or inverted bounds
  assert.throws(() => parseNzdCentsStrict('100.00', { minCents: 1000, maxCents: 500 }), RangeError);
  assert.throws(() => parseNzdCentsStrict('100.00', { minCents: NaN, maxCents: 500 }), TypeError);

  // Draft path must reject non-strings
  assert.equal(evaluateRuntimeWithDrafts({}, { householdIncomeCents: 3000000 }).ok, false);
  assert.equal(evaluateRuntimeWithDrafts({}, { householdIncomeNzd: 30000 }).ok, false);
  assert.equal(evaluateRuntimeWithDrafts({}, { eceFeesNzd: 2600 }).ok, false);
  assert.equal(evaluateRuntimeWithDrafts({}, { winzSubsidyNzd: 0 }).ok, false);
  const okDraft = evaluateRuntimeWithDrafts({}, { householdIncomeNzd: '30000.00', eceFeesNzd: '2600.00', winzSubsidyNzd: '0.00' });
  assert.equal(okDraft.ok, true);
  assert.equal(okDraft.quarterlyCreditCents, 104000);

  // Non-enumerable keys, Symbol keys, and non-plain objects rejected
  const nonEnum = {};
  Object.defineProperty(nonEnum, 'householdIncomeCents', { value: 3000000, enumerable: false });
  assert.equal(computeNzFamilyBoost(nonEnum).ok, false);
  assert.equal(evaluateRuntimeWithDrafts(nonEnum, {}).ok, false);
  assert.throws(() => normalizeStateRuntime(nonEnum), TypeError);

  const symObj = { [Symbol('k')]: 1 };
  assert.equal(computeNzFamilyBoost(symObj).ok, false);
  assert.equal(evaluateRuntimeWithDrafts(symObj, {}).ok, false);
  assert.throws(() => normalizeStateRuntime(symObj), TypeError);

  for (const nonPlain of [new Date(), [], new Map(), /re/]) {
    assert.throws(() => computeNzFamilyBoost(nonPlain), TypeError);
    assert.throws(() => computeNzFamilyBoost({}, nonPlain), TypeError);
    assert.throws(() => evaluateRuntimeWithDrafts(nonPlain, {}), TypeError);
    assert.throws(() => evaluateRuntimeWithDrafts({}, nonPlain), TypeError);
    assert.throws(() => evaluateRuntimeWithDrafts({}, {}, nonPlain), TypeError);
    assert.throws(() => normalizeStateRuntime(nonPlain), TypeError);
    assert.throws(() => encodeScenarioHash(nonPlain), TypeError);
  }
});

test('strict v1.1.0 URL hash parser rejects unknown, leading ?, empty segments, bare fragments, duplicates & out-of-range hashes', () => {
  assert.equal(parseScenarioHashStatus('').status, 'none');
  assert.equal(parseScenarioHashStatus('#').status, 'none');
  const h = encodeScenarioHash({
    incomeMode: 'annual',
    householdIncomeCents: 18000000,
    feeMode: 'quarterly',
    eceFeesCents: 390000,
    winzSubsidyCents: 0,
    childrenCount: '2',
    claimQuarter: 'q2_jul_sep'
  });
  const valid = parseScenarioHashStatus(h);
  assert.equal(valid.status, 'valid');
  assert.equal(parseScenarioHash(h)?.householdIncomeCents, 18000000);
  assert.equal(parseScenarioHash(h)?.childrenCount, '2');

  for (const badHash of [
    '#x=1',
    '#section',
    '#?i=3000000',
    '#i=3000000&&',
    '#&i=3000000',
    '#i=3000000&',
    '#i=3000000&&f=260000',
    '#im=quarterly&x=1',
    '#im=quarterly&im=annual',
    '#i=3000000&i=3500000',
    '#im=monthly&i=3000000',
    '#fm=daily&f=260000',
    '#c=0',
    '#q=q9',
    '#i=-100',
    '#f=65000001'
  ]) {
    assert.equal(parseScenarioHashStatus(badHash).status, 'invalid', `should reject hash: ${badHash}`);
    assert.equal(parseScenarioHash(badHash), null, `parseScenarioHash should return null: ${badHash}`);
  }
});

test('LAW_META statutory metadata, 2026 timeline boundaries, and Pacific/Auckland reviewDue', () => {
  assert.equal(LAW_META.region, 'NZ');
  assert.equal(LAW_META.jurisdiction, 'NZ-National');
  assert.equal(LAW_META.taxYear, 2026);
  assert.equal(LAW_META.effectiveFrom, '2026-01-01');
  assert.equal(LAW_META.effectiveTo, '2026-12-31');
  assert.equal(LAW_META.reviewDue, '2027-01-01');
  assert.equal(LAW_META.timeZone, 'Pacific/Auckland');

  assert.equal(computeNzFamilyBoost({ evaluationDate: '2025-12-31' }).status, 'notApplicable');
  assert.equal(computeNzFamilyBoost({ evaluationDate: '2026-01-01' }).ruleSetId, 'nz-familyboost-2026');
  assert.equal(computeNzFamilyBoost({ evaluationDate: '2026-12-31' }).ruleSetId, 'nz-familyboost-2026');
  assert.equal(computeNzFamilyBoost({ evaluationDate: '2027-01-01' }).status, 'notApplicable');

  const dueDayAuckland = new Date('2027-01-01T00:00:00+13:00');
  assert.equal(isLawReviewDue(new Date(+dueDayAuckland - 1)), false);
  assert.equal(isLawReviewDue(dueDayAuckland), true);
});

test('static HTML sync: traceRuleVal has no hardcoded date and default hero matches engine', () => {
  const html = read('index.html');
  assert.match(html, /<code id="traceRuleVal">nz-familyboost-2026<\/code>/);
  const defRes = computeNzFamilyBoost();
  assert.equal(defRes.ok, true);
  assert.ok(html.includes(`<output id="heroPayOut" dir="ltr">${fmtNzdCents(defRes.quarterlyCreditCents)}</output>`));
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  const release = read('version.js').trim().match(/^const RELEASE = '(v(?:\d{3}|[1-9]\d{3,}))';$/)?.[1];
  assert.ok(release, 'Unrecognized version.js');
  assert.ok(html.includes(read('version.js').trim()));
  const homeUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/?$/;
  const feedbackUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?/;
  const staticHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const badRefs = [];
  for (const m of staticHtml.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    for (const am of m[2].matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
      const val = (am[2] ?? am[3] ?? am[4] ?? '').trim();
      if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:')) continue;
      if (tag === 'a' && am[1].toLowerCase() === 'href' && (homeUrlRe.test(val) || feedbackUrlRe.test(val))) continue;
      badRefs.push(`${tag}[${am[1]}=${val}]`);
    }
  }
  assert.deepEqual(badRefs, [], 'Unexpected external/local href or src in offline.html');
  assert.doesNotMatch(staticHtml, /google-site-verification/i);
  assert.doesNotMatch(html, /goatcounter/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=[^"&]+&amp;lang=en"/);
  const indexHtml = read('index.html');
  const fbVerMatch = /https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"'<>]*?(?:\?|&amp;|&)v=(v\d{3,})/.exec(indexHtml);
  if (fbVerMatch) assert.equal(fbVerMatch[1], release, 'feedback ?v= must match version.js (R142)');
  assert.match(indexHtml, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(indexHtml.replace(/<dialog\b[\s\S]*?<\/dialog>/, ''), /id="moreApps"|https:\/\/peterkuo\.github\.io\/webApps\//);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(indexHtml, /href="\.\/offline.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {
    document: {
      addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
      getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
    }
  });
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.equal(messages.en.checkUpdate, 'Check for updates and install');
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
  assert.match(messages.en.fixedVersion, /never updates itself/);
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names (all 18 languages)', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  validateDirectoryNames(names, 'nz-familyboost');
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/nz-familyboost/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location: new URL(url), navigator: { onLine: online }, window: { self, top: frame ? {} : self },
      document, fetch: (u, options) => { hits.push([new URL(u), options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length, 0);
    document.visibilityState = 'visible';
    for (let i = 0; i < 2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=en&room=private#private', 'index.html']) {
    const hits = simulate(entry + suffix);
    assert.equal(hits.length, 1);
    const [[u, options]] = hits;
    assert.equal(u.origin + u.pathname, 'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()], ['p', 't', 'rnd']);
    assert.equal(u.searchParams.get('p'), '/nz-familyboost/');
    assert.equal(u.searchParams.get('t'), 'nz-familyboost');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
  }
  for (const addr of ['file:///nz-familyboost/index.html', 'http://localhost/nz-familyboost/',
    'https://example.org/nz-familyboost/', entry + 'other.html', entry + 'offline.html', entry + 'nested/']) {
    assert.equal(simulate(addr).length, 0);
  }
  assert.equal(simulate(entry, false).length, 0);
  assert.equal(simulate(entry, true, true).length, 0);
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const tag of read('index.html').replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b[^>]*>/gi)) {
    const src = /\ssrc\s*=\s*(?:"([^"]+)"|'([^']*)'|([^\s>]+))/i.exec(tag[0]);
    if (!src) continue;
    const url = src[1] || src[2] || src[3];
    if (/^(?:https?:|data:|\/\/)/i.test(url)) continue;
    const rel = decodeURIComponent(url.split(/[?#]/)[0]).replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel) && existsSync(rel), 'Missing or blocked local script: ' + rel);
  }
  for (const f of files) {
    if (f === './') continue;
    const rel = f.split(/[?#]/)[0].replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>fetch(url)</script></body>'), version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>localStorage.clear()</script></body>'), version, license));
});
