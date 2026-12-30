'use strict';

// Single-source-of-truth adapter delegating all New Zealand 2026 IRD FamilyBoost
// (Income Tax Act 2007 Subpart MH — Sections MH 1–MH 6, as amended by Income Tax
// (FamilyBoost) Amendment Act 2025, 2025 No 50, effective 1 July 2025: 40% rebate,
// NZ$1,560/quarter per-household cap, NZ$35,000/quarter threshold, 7c per complete
// dollar abatement, NZ$57,286/quarter statutory phase-out) exact NZD-cent BigInt
// calculations to calculator-kit v1.1.0 + descriptor.
const NzFamilyBoostCalc = (() => {
const isNodeCjs = typeof module !== 'undefined' && typeof require === 'function';
const CK = isNodeCjs
  ? require('./calc-kit.js')
  : (typeof CalculatorKit !== 'undefined' ? CalculatorKit : null);
const DESCRIPTOR = isNodeCjs
  ? require('./calc-descriptor.js')
  : (typeof CalculatorDescriptor !== 'undefined' ? CalculatorDescriptor : null);

if (!CK || !DESCRIPTOR) {
  throw new Error('CalculatorKit runtime and CalculatorDescriptor must be loaded before calc.js');
}

const kitEngine = CK.createCalculatorEngine(DESCRIPTOR);
const NZ_2026 = DESCRIPTOR.params.nz2026;

const LAW_META = Object.freeze({
  region: 'NZ',
  jurisdiction: DESCRIPTOR.LAW_META.jurisdiction,
  taxYear: Number(DESCRIPTOR.LAW_META.taxYear),
  effectiveFrom: DESCRIPTOR.LAW_META.effectiveFrom,
  effectiveTo: DESCRIPTOR.LAW_META.effectiveTo,
  reviewDue: DESCRIPTOR.LAW_META.reviewDue,
  timeZone: DESCRIPTOR.LAW_META.timeZone,
  authority: DESCRIPTOR.LAW_META.authority,
  officialUrl: DESCRIPTOR.LAW_META.officialUrl
});

function isLawReviewDue(now = new Date()) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('isLawReviewDue requires a valid Date');
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-NZ', {
      timeZone: LAW_META.timeZone || 'Pacific/Auckland',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(now).map(p => [p.type, p.value])
  );
  const localDay = Number(`${parts.year}${parts.month}${parts.day}`);
  return localDay >= Number(LAW_META.reviewDue.replaceAll('-', ''));
}

const MAX_QUARTER_CREDIT_CENTS = Number(NZ_2026.maxQuarterCreditCents); // 156000 (NZ$1,560.00)
const MAX_ELIGIBLE_FEE_REF_CENTS = Number(NZ_2026.maxEligibleFeeRefCents); // 390000 (NZ$3,900.00)
const ABATEMENT_THRESHOLD_CENTS = Number(NZ_2026.abatementThresholdCents); // 3500000 (NZ$35,000.00)
const UPPER_CUTOFF_CENTS = Number(NZ_2026.upperCutoffCents); // 5728600 (NZ$57,286.00)
const MAX_INCOME_INPUT_CENTS = Number(NZ_2026.maxIncomeInputCents); // 800000000 (NZ$8,000,000.00)
const MAX_FEE_INPUT_CENTS = Number(NZ_2026.maxFeeInputCents); // 65000000 (NZ$650,000.00)

const VALID_INCOME_MODES = Object.freeze(['quarterly', 'annual']);
const VALID_FEE_MODES = Object.freeze(['quarterly', 'weekly']);
const VALID_CHILDREN_COUNTS = Object.freeze(['1', '2', '3plus']);
const VALID_CLAIM_QUARTERS = Object.freeze(['q1_apr_jun', 'q2_jul_sep', 'q3_oct_dec', 'q4_jan_mar']);

const DEFAULT_EVALUATION_DATE = '2026-09-15';

const RUNTIME_STATE_ALLOWED_KEYS = Object.freeze([
  'incomeMode',
  'householdIncomeCents',
  'feeMode',
  'eceFeesCents',
  'winzSubsidyCents',
  'childrenCount',
  'claimQuarter'
]);
const RUNTIME_STATE_KEY_SET = new Set(RUNTIME_STATE_ALLOWED_KEYS);

const RUNTIME_DRAFT_ALLOWED_KEYS = Object.freeze([
  'householdIncomeNzd',
  'eceFeesNzd',
  'winzSubsidyNzd'
]);
const RUNTIME_DRAFT_KEY_SET = new Set(RUNTIME_DRAFT_ALLOWED_KEYS);

const COMPUTE_INPUT_ALLOWED_KEYS = Object.freeze([
  'incomeMode',
  'householdIncomeNzd',
  'householdIncomeCents',
  'feeMode',
  'eceFeesNzd',
  'eceFeesCents',
  'winzSubsidyNzd',
  'winzSubsidyCents',
  'childrenCount',
  'claimQuarter',
  'evaluationDate'
]);
const COMPUTE_INPUT_KEY_SET = new Set(COMPUTE_INPUT_ALLOWED_KEYS);

const OPTIONS_ALLOWED_KEYS = Object.freeze([
  'evaluationDate',
  'now'
]);
const OPTIONS_KEY_SET = new Set(OPTIONS_ALLOWED_KEYS);

const DEFAULT_STATE = Object.freeze({
  incomeMode: 'quarterly',
  householdIncomeCents: 3000000,
  feeMode: 'quarterly',
  eceFeesCents: 260000,
  winzSubsidyCents: 0,
  childrenCount: '1',
  claimQuarter: 'q3_oct_dec'
});

const SCENARIO_PRESETS = Object.freeze({
  full40pct30k: DEFAULT_STATE,
  maxCapTwoKids: Object.freeze({
    incomeMode: 'quarterly',
    householdIncomeCents: 3500000,
    feeMode: 'quarterly',
    eceFeesCents: 455000,
    winzSubsidyCents: 0,
    childrenCount: '2',
    claimQuarter: 'q3_oct_dec'
  }),
  abated180kAnnual: Object.freeze({
    incomeMode: 'annual',
    householdIncomeCents: 18000000,
    feeMode: 'quarterly',
    eceFeesCents: 390000,
    winzSubsidyCents: 0,
    childrenCount: '1',
    claimQuarter: 'q3_oct_dec'
  }),
  cliff57285: Object.freeze({
    incomeMode: 'quarterly',
    householdIncomeCents: 5728500,
    feeMode: 'quarterly',
    eceFeesCents: 390000,
    winzSubsidyCents: 0,
    childrenCount: '2',
    claimQuarter: 'q3_oct_dec'
  })
});

// Shared v1.1.0 BigInt currency & percentage formatters (zero float drift)
function fmtNzd(n) {
  const minor = CK.roundMajorNumberToMinorBigInt(n, 2, 'HALF_UP');
  return CK.formatMinorCurrencyBigInt(minor, {
    digits: 2, decimal: '.', group: ',', symbol: 'NZ$', symbolPosition: 'prefix', space: '', signed: false
  });
}

function fmtSignedNzd(n) {
  const minor = CK.roundMajorNumberToMinorBigInt(n, 2, 'HALF_UP');
  return CK.formatMinorCurrencyBigInt(minor, {
    digits: 2, decimal: '.', group: ',', symbol: 'NZ$', symbolPosition: 'prefix', space: '', signed: true
  });
}

function fmtNzdCents(cents) {
  if (typeof cents !== 'bigint' && (typeof cents !== 'number' || !Number.isSafeInteger(cents))) {
    throw new TypeError('fmtNzdCents requires a safe integer or BigInt');
  }
  return CK.formatMinorCurrencyBigInt(cents, {
    digits: 2, decimal: '.', group: ',', symbol: 'NZ$', symbolPosition: 'prefix', space: '', signed: false
  });
}

function fmtSignedNzdCents(cents) {
  if (typeof cents !== 'bigint' && (typeof cents !== 'number' || !Number.isSafeInteger(cents))) {
    throw new TypeError('fmtSignedNzdCents requires a safe integer or BigInt');
  }
  return CK.formatMinorCurrencyBigInt(cents, {
    digits: 2, decimal: '.', group: ',', symbol: 'NZ$', symbolPosition: 'prefix', space: '', signed: true
  });
}

function fmtPctBps(bps) {
  if (typeof bps !== 'bigint' && (typeof bps !== 'number' || !Number.isSafeInteger(bps))) {
    throw new TypeError('fmtPctBps requires a safe integer or BigInt');
  }
  return CK.formatMinorCurrencyBigInt(bps, {
    digits: 2, decimal: '.', group: '', symbol: '%', symbolPosition: 'suffix', space: '', signed: false
  });
}

function formatCentsForInput(cents) {
  let c;
  if (typeof cents === 'bigint') c = cents;
  else if (typeof cents === 'number' && Number.isSafeInteger(cents)) c = BigInt(cents);
  else throw new TypeError('formatCentsForInput requires a safe integer or BigInt');
  if (c < 0n) throw new RangeError('formatCentsForInput requires a non-negative integer');
  return CK.formatMinorCurrencyBigInt(c, {
    digits: 2, decimal: '.', group: '', symbol: '', signed: false
  });
}

function assertValidIntBounds(min, max, name) {
  if (typeof min !== 'number' || !Number.isSafeInteger(min)) {
    throw new TypeError(`${name}: min must be a safe integer`);
  }
  if (typeof max !== 'number' || !Number.isSafeInteger(max)) {
    throw new TypeError(`${name}: max must be a safe integer`);
  }
  if (min > max) {
    throw new RangeError(`${name}: min (${min}) must be <= max (${max})`);
  }
}

function parseNzdCentsStrict(raw, { minCents = 0, maxCents = MAX_INCOME_INPUT_CENTS } = {}) {
  assertValidIntBounds(minCents, maxCents, 'parseNzdCentsStrict');
  if (typeof raw !== 'string') {
    return { ok: false, status: 'invalid', reason: 'not-string', value: null };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, status: 'missing', reason: 'empty', value: null };
  }
  if (trimmed.includes(',')) {
    return { ok: false, status: 'invalid', reason: 'comma-not-allowed', value: null };
  }
  const parsed = CK.parseStrictInputNumber(trimmed, {
    digits: 2,
    decimal: '.',
    allowGrouping: false,
    allowSpaceGrouping: false,
    signed: false,
    min: BigInt(minCents),
    max: BigInt(maxCents)
  });
  if (parsed.status !== 'ok') {
    return { ok: false, status: parsed.status, reason: parsed.reason || parsed.status, value: null };
  }
  return {
    ok: true,
    status: 'ok',
    reason: null,
    value: CK.toSafeIntegerOrThrow(parsed.value)
  };
}

function normalizeStateRuntime(raw) {
  CK.assertPlainObjectKeys(raw, RUNTIME_STATE_KEY_SET, {
    allowUndefinedValues: false,
    rejectAccessors: true,
    label: 'state'
  });

  const incomeMode = Object.hasOwn(raw, 'incomeMode') ? raw.incomeMode : DEFAULT_STATE.incomeMode;
  if (typeof incomeMode !== 'string' || !VALID_INCOME_MODES.includes(incomeMode)) {
    throw new RangeError('normalizeStateRuntime: invalid incomeMode');
  }

  const householdIncomeCents = Object.hasOwn(raw, 'householdIncomeCents')
    ? raw.householdIncomeCents
    : DEFAULT_STATE.householdIncomeCents;
  if (typeof householdIncomeCents !== 'number' || !Number.isSafeInteger(householdIncomeCents)) {
    throw new TypeError('normalizeStateRuntime: householdIncomeCents must be a safe integer');
  }
  if (householdIncomeCents < 0 || householdIncomeCents > MAX_INCOME_INPUT_CENTS) {
    throw new RangeError('normalizeStateRuntime: householdIncomeCents out of range');
  }

  const feeMode = Object.hasOwn(raw, 'feeMode') ? raw.feeMode : DEFAULT_STATE.feeMode;
  if (typeof feeMode !== 'string' || !VALID_FEE_MODES.includes(feeMode)) {
    throw new RangeError('normalizeStateRuntime: invalid feeMode');
  }

  const eceFeesCents = Object.hasOwn(raw, 'eceFeesCents')
    ? raw.eceFeesCents
    : DEFAULT_STATE.eceFeesCents;
  if (typeof eceFeesCents !== 'number' || !Number.isSafeInteger(eceFeesCents)) {
    throw new TypeError('normalizeStateRuntime: eceFeesCents must be a safe integer');
  }
  if (eceFeesCents < 0 || eceFeesCents > MAX_FEE_INPUT_CENTS) {
    throw new RangeError('normalizeStateRuntime: eceFeesCents out of range');
  }

  const winzSubsidyCents = Object.hasOwn(raw, 'winzSubsidyCents')
    ? raw.winzSubsidyCents
    : DEFAULT_STATE.winzSubsidyCents;
  if (typeof winzSubsidyCents !== 'number' || !Number.isSafeInteger(winzSubsidyCents)) {
    throw new TypeError('normalizeStateRuntime: winzSubsidyCents must be a safe integer');
  }
  if (winzSubsidyCents < 0 || winzSubsidyCents > MAX_FEE_INPUT_CENTS) {
    throw new RangeError('normalizeStateRuntime: winzSubsidyCents out of range');
  }

  const childrenCount = Object.hasOwn(raw, 'childrenCount') ? raw.childrenCount : DEFAULT_STATE.childrenCount;
  if (typeof childrenCount !== 'string' || !VALID_CHILDREN_COUNTS.includes(childrenCount)) {
    throw new RangeError('normalizeStateRuntime: invalid childrenCount');
  }

  const claimQuarter = Object.hasOwn(raw, 'claimQuarter') ? raw.claimQuarter : DEFAULT_STATE.claimQuarter;
  if (typeof claimQuarter !== 'string' || !VALID_CLAIM_QUARTERS.includes(claimQuarter)) {
    throw new RangeError('normalizeStateRuntime: invalid claimQuarter');
  }

  return {
    incomeMode,
    householdIncomeCents,
    feeMode,
    eceFeesCents,
    winzSubsidyCents,
    childrenCount,
    claimQuarter
  };
}

function encodeScenarioHash(cleanState) {
  const s = normalizeStateRuntime(cleanState);
  const p = new URLSearchParams({
    im: s.incomeMode,
    i: String(s.householdIncomeCents),
    fm: s.feeMode,
    f: String(s.eceFeesCents),
    w: String(s.winzSubsidyCents),
    c: s.childrenCount,
    q: s.claimQuarter
  });
  return '#' + p.toString();
}

const SCENARIO_HASH_KEYS = Object.freeze(['im', 'i', 'fm', 'f', 'w', 'c', 'q']);
const SCENARIO_HASH_KEY_SET = new Set(SCENARIO_HASH_KEYS);

function parseScenarioHashStatus(hashStr) {
  if (typeof hashStr !== 'string') {
    return { status: 'invalid', state: null, reason: 'not-string' };
  }
  const parsed = CK.parseStrictScenarioHash(hashStr.trim(), SCENARIO_HASH_KEY_SET);
  if (parsed.status === 'empty') {
    return { status: 'none', state: null, reason: null };
  }
  if (parsed.status !== 'valid') {
    return { status: 'invalid', state: null, reason: parsed.reason };
  }

  const p = parsed.params;
  if (Object.hasOwn(p, 'im') && !VALID_INCOME_MODES.includes(p.im)) {
    return { status: 'invalid', state: null, reason: 'invalid-hash-income-mode' };
  }
  if (Object.hasOwn(p, 'fm') && !VALID_FEE_MODES.includes(p.fm)) {
    return { status: 'invalid', state: null, reason: 'invalid-hash-fee-mode' };
  }
  if (Object.hasOwn(p, 'c') && !VALID_CHILDREN_COUNTS.includes(p.c)) {
    return { status: 'invalid', state: null, reason: 'invalid-hash-children' };
  }
  if (Object.hasOwn(p, 'q') && !VALID_CLAIM_QUARTERS.includes(p.q)) {
    return { status: 'invalid', state: null, reason: 'invalid-hash-quarter' };
  }

  const parseBoundedIntParam = (key, min, max, fallback) => {
    if (!Object.hasOwn(p, key)) return { ok: true, value: fallback };
    const v = p[key];
    if (typeof v !== 'string' || !/^\d+$/.test(v)) return { ok: false, value: null };
    const n = Number(v);
    if (!Number.isSafeInteger(n) || n < min || n > max) return { ok: false, value: null };
    return { ok: true, value: n };
  };

  const iRes = parseBoundedIntParam('i', 0, MAX_INCOME_INPUT_CENTS, DEFAULT_STATE.householdIncomeCents);
  const fRes = parseBoundedIntParam('f', 0, MAX_FEE_INPUT_CENTS, DEFAULT_STATE.eceFeesCents);
  const wRes = parseBoundedIntParam('w', 0, MAX_FEE_INPUT_CENTS, DEFAULT_STATE.winzSubsidyCents);
  if (!iRes.ok || !fRes.ok || !wRes.ok) {
    return { status: 'invalid', state: null, reason: 'invalid-hash-numeric' };
  }

  return {
    status: 'valid',
    state: {
      incomeMode: Object.hasOwn(p, 'im') ? p.im : DEFAULT_STATE.incomeMode,
      householdIncomeCents: iRes.value,
      feeMode: Object.hasOwn(p, 'fm') ? p.fm : DEFAULT_STATE.feeMode,
      eceFeesCents: fRes.value,
      winzSubsidyCents: wRes.value,
      childrenCount: Object.hasOwn(p, 'c') ? p.c : DEFAULT_STATE.childrenCount,
      claimQuarter: Object.hasOwn(p, 'q') ? p.q : DEFAULT_STATE.claimQuarter
    },
    reason: null
  };
}

function parseScenarioHash(hashStr) {
  const res = parseScenarioHashStatus(hashStr);
  return res.status === 'valid' ? res.state : null;
}

function projectSnapshotToResult(cleanState, snapshot, dateCtx) {
  const out = snapshot.outputs;
  const intOut = k => CK.toSafeIntegerOrThrow(out[k]);
  return {
    ok: true,
    status: 'ok',
    actionsAllowed: true,
    state: cleanState,
    snapshot,
    dateCtx,
    ruleSetId: snapshot.ruleSetId,
    evaluationDate: snapshot.evaluationDate,
    incomeMode: cleanState.incomeMode,
    householdIncomeCents: cleanState.householdIncomeCents,
    feeMode: cleanState.feeMode,
    eceFeesCents: cleanState.eceFeesCents,
    winzSubsidyCents: cleanState.winzSubsidyCents,
    childrenCount: cleanState.childrenCount,
    claimQuarter: cleanState.claimQuarter,
    quarterlyIncomeCents: intOut('quarterlyIncomeCents'),
    annualIncomeEstCents: intOut('annualIncomeEstCents'),
    quarterlyGrossFeeCents: intOut('quarterlyGrossFeeCents'),
    quarterlyWinzCents: intOut('quarterlyWinzCents'),
    netEligibleFeeCents: intOut('netEligibleFeeCents'),
    unabatedFeeCreditCents: intOut('unabatedFeeCreditCents'),
    completeExcessDollars: intOut('completeExcessDollars'),
    abatementCents: intOut('abatementCents'),
    incomeAbatedCapCents: intOut('incomeAbatedCapCents'),
    quarterlyCreditCents: intOut('quarterlyCreditCents'),
    weeklyCreditEquivCents: intOut('weeklyCreditEquivCents'),
    annualCreditEstCents: intOut('annualCreditEstCents'),
    netOutOfPocketQuarterCents: intOut('netOutOfPocketQuarterCents'),
    netOutOfPocketWeekCents: intOut('netOutOfPocketWeekCents'),
    annualNetOutOfPocketCents: intOut('annualNetOutOfPocketCents'),
    effectiveRebateBps: intOut('effectiveRebateBps'),
    atOrAboveUpperCutoff: Boolean(out.atOrAboveUpperCutoff),
    inAbatementZone: Boolean(out.inAbatementZone),
    capIsBinding: Boolean(out.capIsBinding),
    feeExceeds3900Cap: Boolean(out.feeExceeds3900Cap),
    childrenCountNum: intOut('childrenCountNum'),
    claimQuarterNum: intOut('claimQuarterNum')
  };
}

function makeFailure({ status = 'invalid', errorField = null, errorDomId = null, errorKind = 'generic', reason = null, state = null }) {
  return {
    ok: false,
    status,
    actionsAllowed: false,
    errorField,
    errorDomId,
    errorKind,
    reason,
    state,
    snapshot: null
  };
}

function evaluateViaDescriptor(cleanState, evaluationDate) {
  const rawInput = {
    incomeMode: cleanState.incomeMode,
    householdIncomeNzd: formatCentsForInput(cleanState.householdIncomeCents),
    feeMode: cleanState.feeMode,
    eceFeesNzd: formatCentsForInput(cleanState.eceFeesCents),
    winzSubsidyNzd: formatCentsForInput(cleanState.winzSubsidyCents),
    childrenCount: cleanState.childrenCount,
    claimQuarter: cleanState.claimQuarter
  };
  const evalRes = kitEngine.evaluate(rawInput, { evaluationDate });
  if (!evalRes.actionsAllowed) {
    const domMap = {
      householdIncomeNzd: 'incomeInput',
      eceFeesNzd: 'feesInput',
      winzSubsidyNzd: 'winzInput'
    };
    const kindMap = {
      householdIncomeNzd: 'income',
      eceFeesNzd: 'fees',
      winzSubsidyNzd: 'winz'
    };
    return makeFailure({
      status: evalRes.status || 'invalid',
      errorField: evalRes.errorField || null,
      errorDomId: domMap[evalRes.errorField] || null,
      errorKind: kindMap[evalRes.errorField] || 'generic',
      reason: evalRes.reason || evalRes.status,
      state: cleanState
    });
  }
  return projectSnapshotToResult(cleanState, evalRes.snapshot, {
    evaluationDate,
    ruleSetId: evalRes.snapshot.ruleSetId
  });
}

function checkPlainObjectSafe(obj, allowedSet, label) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new TypeError(`${label} must be a plain object`);
  }
  const proto = Object.getPrototypeOf(obj);
  if (proto !== Object.prototype && proto !== null) {
    throw new TypeError(`${label} must be a plain object`);
  }
  try {
    CK.assertPlainObjectKeys(obj, allowedSet, {
      allowUndefinedValues: false,
      rejectAccessors: true,
      label
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

function evaluateRuntimeWithDrafts(state = {}, drafts = {}, options = {}) {
  const sCheck = checkPlainObjectSafe(state, RUNTIME_STATE_KEY_SET, 'state');
  if (!sCheck.ok) return makeFailure({ errorField: 'state', reason: sCheck.reason });
  const dCheck = checkPlainObjectSafe(drafts, RUNTIME_DRAFT_KEY_SET, 'drafts');
  if (!dCheck.ok) return makeFailure({ errorField: 'drafts', reason: dCheck.reason });
  const oCheck = checkPlainObjectSafe(options, OPTIONS_KEY_SET, 'options');
  if (!oCheck.ok) return makeFailure({ errorField: 'options', reason: oCheck.reason });

  let baseState;
  try {
    baseState = normalizeStateRuntime(state);
  } catch (err) {
    return makeFailure({ status: 'invalid', errorField: 'state', reason: err.message });
  }

  let evalDate = DEFAULT_EVALUATION_DATE;
  if (Object.hasOwn(options, 'evaluationDate')) {
    if (typeof options.evaluationDate !== 'string' || options.evaluationDate !== options.evaluationDate.trim()) {
      return makeFailure({ errorField: 'evaluationDate', reason: 'invalid-evaluation-date', state: baseState });
    }
    const dRes = CK.resolveEvaluationDateStrict(undefined, options.evaluationDate, DEFAULT_EVALUATION_DATE);
    if (!dRes.ok) {
      return makeFailure({ errorField: 'evaluationDate', reason: dRes.reason, state: baseState });
    }
    evalDate = dRes.date;
  }

  const nextState = { ...baseState };

  if (Object.hasOwn(drafts, 'householdIncomeNzd')) {
    if (typeof drafts.householdIncomeNzd !== 'string') {
      return makeFailure({
        errorField: 'householdIncomeNzd', errorDomId: 'incomeInput', errorKind: 'income',
        reason: 'draft-must-be-string', state: baseState
      });
    }
    const p = parseNzdCentsStrict(drafts.householdIncomeNzd, { minCents: 0, maxCents: MAX_INCOME_INPUT_CENTS });
    if (!p.ok) {
      return makeFailure({
        status: p.status, errorField: 'householdIncomeNzd', errorDomId: 'incomeInput', errorKind: 'income',
        reason: p.reason, state: baseState
      });
    }
    nextState.householdIncomeCents = p.value;
  }

  if (Object.hasOwn(drafts, 'eceFeesNzd')) {
    if (typeof drafts.eceFeesNzd !== 'string') {
      return makeFailure({
        errorField: 'eceFeesNzd', errorDomId: 'feesInput', errorKind: 'fees',
        reason: 'draft-must-be-string', state: baseState
      });
    }
    const p = parseNzdCentsStrict(drafts.eceFeesNzd, { minCents: 0, maxCents: MAX_FEE_INPUT_CENTS });
    if (!p.ok) {
      return makeFailure({
        status: p.status, errorField: 'eceFeesNzd', errorDomId: 'feesInput', errorKind: 'fees',
        reason: p.reason, state: baseState
      });
    }
    nextState.eceFeesCents = p.value;
  }

  if (Object.hasOwn(drafts, 'winzSubsidyNzd')) {
    if (typeof drafts.winzSubsidyNzd !== 'string') {
      return makeFailure({
        errorField: 'winzSubsidyNzd', errorDomId: 'winzInput', errorKind: 'winz',
        reason: 'draft-must-be-string', state: baseState
      });
    }
    const p = parseNzdCentsStrict(drafts.winzSubsidyNzd, { minCents: 0, maxCents: MAX_FEE_INPUT_CENTS });
    if (!p.ok) {
      return makeFailure({
        status: p.status, errorField: 'winzSubsidyNzd', errorDomId: 'winzInput', errorKind: 'winz',
        reason: p.reason, state: baseState
      });
    }
    nextState.winzSubsidyCents = p.value;
  }

  return evaluateViaDescriptor(nextState, evalDate);
}

function computeNzFamilyBoost(input = {}, options = {}) {
  const iCheck = checkPlainObjectSafe(input, COMPUTE_INPUT_KEY_SET, 'input');
  if (!iCheck.ok) return makeFailure({ errorField: 'input', reason: iCheck.reason });
  const oCheck = checkPlainObjectSafe(options, OPTIONS_KEY_SET, 'options');
  if (!oCheck.ok) return makeFailure({ errorField: 'options', reason: oCheck.reason });

  // Reject conflicting *Nzd and *Cents pairs
  if (Object.hasOwn(input, 'householdIncomeNzd') && Object.hasOwn(input, 'householdIncomeCents')) {
    return makeFailure({ errorField: 'householdIncomeCents', reason: 'conflicting-income-fields' });
  }
  if (Object.hasOwn(input, 'eceFeesNzd') && Object.hasOwn(input, 'eceFeesCents')) {
    return makeFailure({ errorField: 'eceFeesCents', reason: 'conflicting-fees-fields' });
  }
  if (Object.hasOwn(input, 'winzSubsidyNzd') && Object.hasOwn(input, 'winzSubsidyCents')) {
    return makeFailure({ errorField: 'winzSubsidyCents', reason: 'conflicting-winz-fields' });
  }

  // Strict evaluationDate check (rejects untrimmed strings and input vs options conflict)
  if (Object.hasOwn(input, 'evaluationDate') && (typeof input.evaluationDate !== 'string' || input.evaluationDate !== input.evaluationDate.trim())) {
    return makeFailure({ errorField: 'evaluationDate', reason: 'invalid-evaluation-date' });
  }
  if (Object.hasOwn(options, 'evaluationDate') && (typeof options.evaluationDate !== 'string' || options.evaluationDate !== options.evaluationDate.trim())) {
    return makeFailure({ errorField: 'evaluationDate', reason: 'invalid-evaluation-date' });
  }
  const dRes = CK.resolveEvaluationDateStrict(
    Object.hasOwn(input, 'evaluationDate') ? input.evaluationDate : undefined,
    Object.hasOwn(options, 'evaluationDate') ? options.evaluationDate : undefined,
    DEFAULT_EVALUATION_DATE
  );
  if (!dRes.ok) {
    return makeFailure({ errorField: 'evaluationDate', reason: dRes.reason });
  }

  const nextState = { ...DEFAULT_STATE };

  if (Object.hasOwn(input, 'incomeMode')) {
    if (typeof input.incomeMode !== 'string' || !VALID_INCOME_MODES.includes(input.incomeMode)) {
      return makeFailure({ errorField: 'incomeMode', reason: 'invalid-income-mode' });
    }
    nextState.incomeMode = input.incomeMode;
  }

  if (Object.hasOwn(input, 'householdIncomeCents')) {
    const v = input.householdIncomeCents;
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0 || v > MAX_INCOME_INPUT_CENTS) {
      return makeFailure({ errorField: 'householdIncomeCents', reason: 'invalid-income-cents' });
    }
    nextState.householdIncomeCents = v;
  } else if (Object.hasOwn(input, 'householdIncomeNzd')) {
    const p = parseNzdCentsStrict(input.householdIncomeNzd, { minCents: 0, maxCents: MAX_INCOME_INPUT_CENTS });
    if (!p.ok) {
      return makeFailure({
        status: p.status, errorField: 'householdIncomeNzd', errorDomId: 'incomeInput', errorKind: 'income', reason: p.reason
      });
    }
    nextState.householdIncomeCents = p.value;
  }

  if (Object.hasOwn(input, 'feeMode')) {
    if (typeof input.feeMode !== 'string' || !VALID_FEE_MODES.includes(input.feeMode)) {
      return makeFailure({ errorField: 'feeMode', reason: 'invalid-fee-mode' });
    }
    nextState.feeMode = input.feeMode;
  }

  if (Object.hasOwn(input, 'eceFeesCents')) {
    const v = input.eceFeesCents;
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0 || v > MAX_FEE_INPUT_CENTS) {
      return makeFailure({ errorField: 'eceFeesCents', reason: 'invalid-fees-cents' });
    }
    nextState.eceFeesCents = v;
  } else if (Object.hasOwn(input, 'eceFeesNzd')) {
    const p = parseNzdCentsStrict(input.eceFeesNzd, { minCents: 0, maxCents: MAX_FEE_INPUT_CENTS });
    if (!p.ok) {
      return makeFailure({
        status: p.status, errorField: 'eceFeesNzd', errorDomId: 'feesInput', errorKind: 'fees', reason: p.reason
      });
    }
    nextState.eceFeesCents = p.value;
  }

  if (Object.hasOwn(input, 'winzSubsidyCents')) {
    const v = input.winzSubsidyCents;
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0 || v > MAX_FEE_INPUT_CENTS) {
      return makeFailure({ errorField: 'winzSubsidyCents', reason: 'invalid-winz-cents' });
    }
    nextState.winzSubsidyCents = v;
  } else if (Object.hasOwn(input, 'winzSubsidyNzd')) {
    const p = parseNzdCentsStrict(input.winzSubsidyNzd, { minCents: 0, maxCents: MAX_FEE_INPUT_CENTS });
    if (!p.ok) {
      return makeFailure({
        status: p.status, errorField: 'winzSubsidyNzd', errorDomId: 'winzInput', errorKind: 'winz', reason: p.reason
      });
    }
    nextState.winzSubsidyCents = p.value;
  }

  if (Object.hasOwn(input, 'childrenCount')) {
    if (typeof input.childrenCount !== 'string' || !VALID_CHILDREN_COUNTS.includes(input.childrenCount)) {
      return makeFailure({ errorField: 'childrenCount', reason: 'invalid-children-count' });
    }
    nextState.childrenCount = input.childrenCount;
  }

  if (Object.hasOwn(input, 'claimQuarter')) {
    if (typeof input.claimQuarter !== 'string' || !VALID_CLAIM_QUARTERS.includes(input.claimQuarter)) {
      return makeFailure({ errorField: 'claimQuarter', reason: 'invalid-claim-quarter' });
    }
    nextState.claimQuarter = input.claimQuarter;
  }

  return evaluateViaDescriptor(nextState, dRes.date);
}

// Pure BigInt unit-conversion helpers for basis toggles (zero float, zero silent clamping)
function convertIncomeModeCents(cents, fromMode, toMode) {
  if (typeof cents !== 'number' || !Number.isSafeInteger(cents) || cents < 0 || cents > MAX_INCOME_INPUT_CENTS) {
    throw new RangeError('convertIncomeModeCents: invalid cents');
  }
  if (!VALID_INCOME_MODES.includes(fromMode) || !VALID_INCOME_MODES.includes(toMode)) {
    throw new RangeError('convertIncomeModeCents: invalid incomeMode');
  }
  if (fromMode === toMode) return { ok: true, cents };
  const big = BigInt(cents);
  const converted = toMode === 'annual' ? big * 4n : (big + 2n) / 4n;
  if (converted > BigInt(MAX_INCOME_INPUT_CENTS)) {
    return { ok: false, cents: null, reason: 'income-unit-switch-overflow' };
  }
  return { ok: true, cents: CK.toSafeIntegerOrThrow(converted) };
}

function convertFeeModeCents(eceFeesCents, winzSubsidyCents, fromMode, toMode) {
  if (typeof eceFeesCents !== 'number' || !Number.isSafeInteger(eceFeesCents) || eceFeesCents < 0 || eceFeesCents > MAX_FEE_INPUT_CENTS) {
    throw new RangeError('convertFeeModeCents: invalid eceFeesCents');
  }
  if (typeof winzSubsidyCents !== 'number' || !Number.isSafeInteger(winzSubsidyCents) || winzSubsidyCents < 0 || winzSubsidyCents > MAX_FEE_INPUT_CENTS) {
    throw new RangeError('convertFeeModeCents: invalid winzSubsidyCents');
  }
  if (!VALID_FEE_MODES.includes(fromMode) || !VALID_FEE_MODES.includes(toMode)) {
    throw new RangeError('convertFeeModeCents: invalid feeMode');
  }
  if (fromMode === toMode) return { ok: true, eceFeesCents, winzSubsidyCents };
  const feeBig = BigInt(eceFeesCents);
  const winzBig = BigInt(winzSubsidyCents);
  const nextFee = toMode === 'quarterly' ? feeBig * 13n : (feeBig + 6n) / 13n;
  const nextWinz = toMode === 'quarterly' ? winzBig * 13n : (winzBig + 6n) / 13n;
  if (nextFee > BigInt(MAX_FEE_INPUT_CENTS) || nextWinz > BigInt(MAX_FEE_INPUT_CENTS)) {
    return { ok: false, eceFeesCents: null, winzSubsidyCents: null, reason: 'fee-unit-switch-overflow' };
  }
  return {
    ok: true,
    eceFeesCents: CK.toSafeIntegerOrThrow(nextFee),
    winzSubsidyCents: CK.toSafeIntegerOrThrow(nextWinz)
  };
}

const api = {
  LAW_META,
  isLawReviewDue,
  MAX_QUARTER_CREDIT_CENTS,
  MAX_ELIGIBLE_FEE_REF_CENTS,
  ABATEMENT_THRESHOLD_CENTS,
  UPPER_CUTOFF_CENTS,
  MAX_INCOME_INPUT_CENTS,
  MAX_FEE_INPUT_CENTS,
  VALID_INCOME_MODES,
  VALID_FEE_MODES,
  VALID_CHILDREN_COUNTS,
  VALID_CLAIM_QUARTERS,
  DEFAULT_STATE,
  SCENARIO_PRESETS,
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
  encodeScenarioHash,
  parseScenarioHash,
  parseScenarioHashStatus,
  evaluateRuntimeWithDrafts,
  computeNzFamilyBoost
};

if (isNodeCjs) {
  module.exports = api;
}
return api;
})();
