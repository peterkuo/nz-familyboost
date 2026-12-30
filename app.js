'use strict';

(() => {
const isNodeCjs = typeof module !== 'undefined' && typeof require === 'function';
const fbCalcMod = isNodeCjs
  ? require('./calc.js')
  : (typeof NzFamilyBoostCalc !== 'undefined' ? NzFamilyBoostCalc : null);

if (!fbCalcMod) {
  throw new Error('NzFamilyBoostCalc (calc.js) must be loaded before app.js');
}

const {
  isLawReviewDue,
  MAX_INCOME_INPUT_CENTS,
  MAX_FEE_INPUT_CENTS,
  VALID_INCOME_MODES,
  VALID_FEE_MODES,
  VALID_CHILDREN_COUNTS,
  VALID_CLAIM_QUARTERS,
  DEFAULT_STATE,
  SCENARIO_PRESETS,
  fmtNzdCents,
  fmtPctBps,
  formatCentsForInput,
  parseNzdCentsStrict,
  convertIncomeModeCents,
  convertFeeModeCents,
  encodeScenarioHash,
  parseScenarioHashStatus,
  evaluateRuntimeWithDrafts
} = fbCalcMod;

const QUARTER_INFO = Object.freeze({
  q1_apr_jun: { label: 'Apr–Jun', claimOpen: '1 Jul' },
  q2_jul_sep: { label: 'Jul–Sep', claimOpen: '1 Oct' },
  q3_oct_dec: { label: 'Oct–Dec', claimOpen: '1 Jan' },
  q4_jan_mar: { label: 'Jan–Mar', claimOpen: '1 Apr' }
});

const CHILDREN_LABELS = Object.freeze({
  '1': '1 child ≤5',
  '2': '2 children ≤5 (per-household cap)',
  '3plus': '3+ children ≤5 (per-household cap)'
});

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);

  // R266 guardrail: complete list of EVERY derived output node (including dynamic labels & traceRuleVal)
  // that MUST retract to '—' whenever any draft or scenario hash is invalid.
  const DERIVED_OUTPUT_IDS = Object.freeze([
    'heroLabelOut',
    'heroPayOut', 'heroSubOut',
    'barFeeVal', 'barCreditVal', 'barOopVal',
    'capOut', 'capSub',
    'abateOut', 'abateSub',
    'weeklyOut', 'weeklySub',
    'annualOut', 'annualSub',
    'traceRuleVal'
  ]);

  function safeStorageNormalize(raw) {
    const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const clampInt = (v, min, max, fb) =>
      typeof v === 'number' && Number.isSafeInteger(v) ? Math.min(max, Math.max(min, v)) : fb;
    return {
      incomeMode: VALID_INCOME_MODES.includes(obj.incomeMode) ? obj.incomeMode : DEFAULT_STATE.incomeMode,
      householdIncomeCents: clampInt(obj.householdIncomeCents, 0, MAX_INCOME_INPUT_CENTS, DEFAULT_STATE.householdIncomeCents),
      feeMode: VALID_FEE_MODES.includes(obj.feeMode) ? obj.feeMode : DEFAULT_STATE.feeMode,
      eceFeesCents: clampInt(obj.eceFeesCents, 0, MAX_FEE_INPUT_CENTS, DEFAULT_STATE.eceFeesCents),
      winzSubsidyCents: clampInt(obj.winzSubsidyCents, 0, MAX_FEE_INPUT_CENTS, DEFAULT_STATE.winzSubsidyCents),
      childrenCount: VALID_CHILDREN_COUNTS.includes(obj.childrenCount) ? obj.childrenCount : DEFAULT_STATE.childrenCount,
      claimQuarter: VALID_CLAIM_QUARTERS.includes(obj.claimQuarter) ? obj.claimQuarter : DEFAULT_STATE.claimQuarter
    };
  }

  function preserveUiState(s) {
    return s;
  }

  const stateSchema = CalculatorKit.createStrictStateSchema({
    incomeMode: { type: 'enum', values: ['quarterly', 'annual'], default: DEFAULT_STATE.incomeMode },
    householdIncomeCents: { type: 'int', min: 0, max: MAX_INCOME_INPUT_CENTS, default: DEFAULT_STATE.householdIncomeCents, v2String: true },
    feeMode: { type: 'enum', values: ['quarterly', 'weekly'], default: DEFAULT_STATE.feeMode },
    eceFeesCents: { type: 'int', min: 0, max: MAX_FEE_INPUT_CENTS, default: DEFAULT_STATE.eceFeesCents, v2String: true },
    winzSubsidyCents: { type: 'int', min: 0, max: MAX_FEE_INPUT_CENTS, default: DEFAULT_STATE.winzSubsidyCents, v2String: true },
    childrenCount: { type: 'enum', values: ['1', '2', '3plus'], default: DEFAULT_STATE.childrenCount },
    claimQuarter: { type: 'enum', values: ['q1_apr_jun', 'q2_jul_sep', 'q3_oct_dec', 'q4_jan_mar'], default: DEFAULT_STATE.claimQuarter }
  }, {
    normalizeState: safeStorageNormalize
  });

  const PRESET_BTN_MAP = [
    ['full40pct30k', 'presetFull40Btn'],
    ['maxCapTwoKids', 'presetMaxCapBtn'],
    ['abated180kAnnual', 'presetAbatedBtn'],
    ['cliff57285', 'presetCliffBtn']
  ];

  function statesMatch(a, b) {
    return a.incomeMode === b.incomeMode &&
      a.householdIncomeCents === b.householdIncomeCents &&
      a.feeMode === b.feeMode &&
      a.eceFeesCents === b.eceFeesCents &&
      a.winzSubsidyCents === b.winzSubsidyCents &&
      a.childrenCount === b.childrenCount &&
      a.claimQuarter === b.claimQuarter;
  }

  let activeHashError = null;
  const initHashStatus = parseScenarioHashStatus(location.hash);
  if (initHashStatus.status === 'invalid') {
    activeHashError = initHashStatus.reason || 'invalid-hash';
  }

  function clearHashErrorOnUserAction() {
    if (activeHashError) {
      activeHashError = null;
      try {
        if (typeof history !== 'undefined' && typeof history.replaceState === 'function' && location.hash) {
          history.replaceState(null, '', location.pathname + location.search);
        }
      } catch { /* ignore restricted history contexts */ }
    }
  }

  const workbench = CalculatorKit.mountCalculatorWorkbench({
    appId: 'nz-familyboost',
    release: typeof RELEASE === 'string' ? RELEASE : '',
    messages,
    matchLanguage,
    detectLanguage,
    stateSchema,
    normalizeState: preserveUiState,
    parseHashState: () => {
      const h = parseScenarioHashStatus(location.hash);
      return h.status === 'valid' ? h.state : null;
    },
    isLawReviewDue,
    inputs: [
      {
        id: 'incomeInput',
        field: 'householdIncomeCents',
        parse: raw => {
          clearHashErrorOnUserAction();
          return parseNzdCentsStrict(raw, { minCents: 0, maxCents: MAX_INCOME_INPUT_CENTS });
        },
        formatDisplay: val => formatCentsForInput(val),
        formatFocus: val => formatCentsForInput(val),
        stepDownId: 'incomeDown',
        stepUpId: 'incomeUp',
        stepDelta: 100000,
        stepMin: 0,
        stepMax: MAX_INCOME_INPUT_CENTS
      },
      {
        id: 'feesInput',
        field: 'eceFeesCents',
        parse: raw => {
          clearHashErrorOnUserAction();
          return parseNzdCentsStrict(raw, { minCents: 0, maxCents: MAX_FEE_INPUT_CENTS });
        },
        formatDisplay: val => formatCentsForInput(val),
        formatFocus: val => formatCentsForInput(val),
        stepDownId: 'feesDown',
        stepUpId: 'feesUp',
        stepDelta: 10000,
        stepMin: 0,
        stepMax: MAX_FEE_INPUT_CENTS
      },
      {
        id: 'winzInput',
        field: 'winzSubsidyCents',
        parse: raw => {
          clearHashErrorOnUserAction();
          return parseNzdCentsStrict(raw, { minCents: 0, maxCents: MAX_FEE_INPUT_CENTS });
        },
        formatDisplay: val => formatCentsForInput(val),
        formatFocus: val => formatCentsForInput(val),
        stepDownId: 'winzDown',
        stepUpId: 'winzUp',
        stepDelta: 5000,
        stepMin: 0,
        stepMax: MAX_FEE_INPUT_CENTS
      }
    ],
    renderView({ state, drafts, hasDraftError, t }) {
      const draftKeys = Object.keys(drafts);

      for (const [val, id] of [['quarterly', 'incomeModeQtrBtn'], ['annual', 'incomeModeAnnBtn']]) {
        const b = el(id);
        if (b) b.setAttribute('aria-pressed', String(!activeHashError && state.incomeMode === val));
      }
      for (const [val, id] of [['quarterly', 'feeModeQtrBtn'], ['weekly', 'feeModeWkBtn']]) {
        const b = el(id);
        if (b) b.setAttribute('aria-pressed', String(!activeHashError && state.feeMode === val));
      }
      for (const [val, id] of [['1', 'child1Btn'], ['2', 'child2Btn'], ['3plus', 'child3Btn']]) {
        const b = el(id);
        if (b) b.setAttribute('aria-pressed', String(!activeHashError && state.childrenCount === val));
      }
      for (const [val, id] of [
        ['q1_apr_jun', 'q1Btn'],
        ['q2_jul_sep', 'q2Btn'],
        ['q3_oct_dec', 'q3Btn'],
        ['q4_jan_mar', 'q4Btn']
      ]) {
        const b = el(id);
        if (b) b.setAttribute('aria-pressed', String(!activeHashError && state.claimQuarter === val));
      }

      // Dynamic labels for quarterly vs annual income and quarterly vs weekly fees
      const isAnn = state.incomeMode === 'annual';
      const isWk = state.feeMode === 'weekly';
      el('incomeLabel').textContent = isAnn ? t.incomeLabelAnn : t.incomeLabelQtr;
      el('feesLabel').textContent = isWk ? t.feesLabelWk : t.feesLabelQtr;
      el('winzLabel').textContent = isWk ? t.winzLabelWk : t.winzLabelQtr;

      const setThresholdBtn = el('setThresholdBtn');
      if (setThresholdBtn) {
        const target = isAnn ? 14000000 : 3500000;
        setThresholdBtn.textContent = isAnn ? t.set140kBtn : t.set35kBtn;
        const hasUnrelatedDraft = draftKeys.some(k => k !== 'householdIncomeCents');
        setThresholdBtn.disabled = hasUnrelatedDraft || (!activeHashError && !Object.hasOwn(drafts, 'householdIncomeCents') && state.householdIncomeCents === target);
      }

      const setFeeRefBtn = el('setFeeRefBtn');
      if (setFeeRefBtn) {
        const target = isWk ? 30000 : 390000;
        setFeeRefBtn.textContent = isWk ? t.set300Btn : t.set3900Btn;
        const hasUnrelatedDraft = draftKeys.some(k => k !== 'eceFeesCents');
        setFeeRefBtn.disabled = hasUnrelatedDraft || (!activeHashError && !Object.hasOwn(drafts, 'eceFeesCents') && state.eceFeesCents === target);
      }

      for (const [presetKey, btnId] of PRESET_BTN_MAP) {
        const btn = el(btnId);
        if (btn) {
          const active = !activeHashError && draftKeys.length === 0 && statesMatch(state, SCENARIO_PRESETS[presetKey]);
          btn.setAttribute('aria-pressed', String(active));
        }
      }

      const previousInvalid = document.querySelector('input[aria-invalid]');
      if (previousInvalid) {
        previousInvalid.removeAttribute('aria-invalid');
        previousInvalid.removeAttribute('aria-describedby');
      }
      const existingErr = el('fieldError');

      const pill = el('statusPill');
      const banner = el('insightBanner');
      const heroOut = el('heroPayOut');
      const barFeeFill = el('barFeeFill');
      const barCreditFill = el('barCreditFill');
      const barOopFill = el('barOopFill');
      const barCreditVal = el('barCreditVal');
      const barOopVal = el('barOopVal');
      const capOut = el('capOut');
      const weeklyOut = el('weeklyOut');

      const retractAll = (errMsg, badInput = null) => {
        if (badInput) {
          const errorNode = existingErr || document.createElement('small');
          errorNode.id = 'fieldError';
          errorNode.className = 'field-error';
          errorNode.setAttribute('role', 'alert');
          errorNode.textContent = errMsg;
          badInput.closest('.field').append(errorNode);
          badInput.setAttribute('aria-invalid', 'true');
          badInput.setAttribute('aria-describedby', errorNode.id);
        } else if (existingErr) {
          existingErr.remove();
        }

        heroOut.classList.remove('muted-hero');
        barCreditFill.classList.remove('is-winner', 'is-warn');
        barOopFill.classList.remove('is-winner', 'is-warn');
        barCreditVal.classList.remove('accent-text');
        barOopVal.classList.remove('negative-text');
        capOut.classList.remove('accent-text');
        weeklyOut.classList.remove('accent-text');

        for (const id of DERIVED_OUTPUT_IDS) {
          const node = el(id);
          if (node) node.textContent = '—';
        }
        barFeeFill.style.width = '0%';
        barCreditFill.style.width = '0%';
        barOopFill.style.width = '0%';
        pill.dataset.status = 'warn';
        pill.textContent = t.statusPaused;
        banner.dataset.tone = 'warn';
        banner.textContent = errMsg;
        return { actionsAllowed: false, snapshot: null };
      };

      if (activeHashError) {
        return retractAll(t.invalidHashHint, null);
      }

      const evalDrafts = {};
      for (const [k, v] of Object.entries(drafts)) {
        if (k === 'householdIncomeCents') evalDrafts.householdIncomeNzd = String(v);
        else if (k === 'eceFeesCents') evalDrafts.eceFeesNzd = String(v);
        else if (k === 'winzSubsidyCents') evalDrafts.winzSubsidyNzd = String(v);
      }
      const res = evaluateRuntimeWithDrafts(state, evalDrafts);

      if (!res.ok || (hasDraftError && draftKeys.length > 0)) {
        const badInput = res.errorDomId ? el(res.errorDomId) : null;
        const minAttr = badInput?.dataset.min || 'NZ$0.00';
        const maxAttr = badInput?.dataset.max || 'NZ$2000000.00';
        let errMsg = t.invalidIncomeFmt.replaceAll('{min}', minAttr).replaceAll('{max}', maxAttr);
        if (res.status === 'notApplicable') {
          errMsg = t.dateNotApplicableHint;
        } else if (res.errorKind === 'fees') {
          errMsg = t.invalidFeesFmt.replaceAll('{min}', minAttr).replaceAll('{max}', maxAttr);
        } else if (res.errorKind === 'winz') {
          errMsg = t.invalidWinzFmt.replaceAll('{min}', minAttr).replaceAll('{max}', maxAttr);
        }
        return retractAll(errMsg, badInput);
      }

      if (existingErr) existingErr.remove();

      const traceNode = el('traceRuleVal');
      if (traceNode && res.snapshot) {
        traceNode.textContent = `${res.snapshot.ruleSetId} · ${res.snapshot.evaluationDate}`;
      }

      const qInfo = QUARTER_INFO[res.claimQuarter] || QUARTER_INFO.q3_oct_dec;
      const creditStr = fmtNzdCents(res.quarterlyCreditCents);
      const weeklyStr = fmtNzdCents(res.weeklyCreditEquivCents);
      const yrCreditStr = fmtNzdCents(res.annualCreditEstCents);
      const netFeeStr = fmtNzdCents(res.netEligibleFeeCents);
      const oopQtrStr = fmtNzdCents(res.netOutOfPocketQuarterCents);
      const oopWkStr = fmtNzdCents(res.netOutOfPocketWeekCents);
      const yrOopStr = fmtNzdCents(res.annualNetOutOfPocketCents);
      const capStr = fmtNzdCents(res.incomeAbatedCapCents);
      const abateStr = fmtNzdCents(res.abatementCents);
      const feeCreditStr = fmtNzdCents(res.unabatedFeeCreditCents);
      const qIncStr = fmtNzdCents(res.quarterlyIncomeCents);
      const aIncStr = fmtNzdCents(res.annualIncomeEstCents);
      const effPctStr = fmtPctBps(res.effectiveRebateBps);
      const excessStr = res.completeExcessDollars.toLocaleString('en-NZ');

      el('heroLabelOut').textContent = t.heroLabelQuarter;
      heroOut.textContent = creditStr;
      heroOut.classList.toggle('muted-hero', res.quarterlyCreditCents === 0);

      if (res.atOrAboveUpperCutoff) {
        pill.dataset.status = 'warn';
        pill.textContent = t.statusCutoffZero;
      } else if (res.netEligibleFeeCents === 0) {
        pill.dataset.status = 'warn';
        pill.textContent = t.statusZeroFee;
      } else if (res.inAbatementZone) {
        pill.dataset.status = 'warn';
        pill.textContent = t.statusAbated;
      } else if (res.capIsBinding) {
        pill.dataset.status = 'ok';
        pill.textContent = t.statusCapped;
      } else {
        pill.dataset.status = 'ok';
        pill.textContent = t.statusFull40;
      }

      el('heroSubOut').textContent = t.heroSubFmt
        .replaceAll('{weekly}', weeklyStr)
        .replaceAll('{oopQtr}', oopQtrStr)
        .replaceAll('{oopWk}', oopWkStr)
        .replaceAll('{effPct}', effPctStr)
        .replaceAll('{claimOpen}', qInfo.claimOpen);

      const maxBar = Math.max(res.netEligibleFeeCents, 100);
      const calcWidth = v => (v > 0 ? Math.min(100, Math.max(4, (v / maxBar) * 100)) : 0);
      barFeeFill.style.width = `${calcWidth(res.netEligibleFeeCents).toFixed(1)}%`;
      barCreditFill.style.width = `${calcWidth(res.quarterlyCreditCents).toFixed(1)}%`;
      barOopFill.style.width = `${calcWidth(res.netOutOfPocketQuarterCents).toFixed(1)}%`;

      barCreditFill.classList.toggle('is-winner', res.quarterlyCreditCents > 0);
      barCreditVal.classList.toggle('accent-text', res.quarterlyCreditCents > 0);
      barOopFill.classList.toggle('is-warn', res.atOrAboveUpperCutoff && res.netEligibleFeeCents > 0);
      barOopVal.classList.toggle('negative-text', res.atOrAboveUpperCutoff && res.netEligibleFeeCents > 0);

      el('barFeeVal').textContent = netFeeStr;
      barCreditVal.textContent = creditStr;
      barOopVal.textContent = oopQtrStr;

      capOut.classList.toggle('accent-text', res.incomeAbatedCapCents > 0);
      capOut.textContent = capStr;
      el('capSub').textContent = t.kpiCapSubFmt
        .replaceAll('{qInc}', qIncStr)
        .replaceAll('{aInc}', aIncStr);

      el('abateOut').textContent = abateStr;
      if (res.atOrAboveUpperCutoff) {
        el('abateSub').textContent = t.kpiAbateSubMaxFmt;
      } else if (res.abatementCents > 0) {
        el('abateSub').textContent = t.kpiAbateSubActiveFmt
          .replaceAll('{excess}', excessStr)
          .replaceAll('{abate}', abateStr);
      } else if (res.inAbatementZone) {
        el('abateSub').textContent = t.kpiAbateSubZeroExcess;
      } else {
        el('abateSub').textContent = t.kpiAbateSubNone;
      }

      weeklyOut.classList.toggle('accent-text', res.weeklyCreditEquivCents > 0);
      weeklyOut.textContent = `${weeklyStr}/wk`;
      el('weeklySub').textContent = t.kpiWeeklySubFmt
        .replaceAll('{wkCredit}', weeklyStr)
        .replaceAll('{oopWk}', oopWkStr);

      el('annualOut').textContent = yrCreditStr;
      el('annualSub').textContent = t.kpiAnnualSubFmt
        .replaceAll('{yrCredit}', yrCreditStr)
        .replaceAll('{yrOop}', yrOopStr);

      if (res.netEligibleFeeCents === 0) {
        banner.dataset.tone = 'warn';
        banner.textContent = t.insightZeroFee;
      } else if (res.atOrAboveUpperCutoff) {
        banner.dataset.tone = 'warn';
        banner.textContent = t.insightCutoffFmt.replaceAll('{qInc}', qIncStr);
      } else if (res.inAbatementZone && res.capIsBinding) {
        banner.dataset.tone = 'info';
        banner.textContent = t.insightAbatedCapFmt
          .replaceAll('{abate}', abateStr)
          .replaceAll('{excess}', excessStr)
          .replaceAll('{cap}', capStr)
          .replaceAll('{feeCredit}', feeCreditStr)
          .replaceAll('{claimOpen}', qInfo.claimOpen);
      } else if (res.inAbatementZone) {
        banner.dataset.tone = 'info';
        banner.textContent = t.insightAbatedFeeFmt
          .replaceAll('{cap}', capStr)
          .replaceAll('{abate}', abateStr)
          .replaceAll('{feeCredit}', feeCreditStr)
          .replaceAll('{claimOpen}', qInfo.claimOpen);
      } else if (res.capIsBinding) {
        banner.dataset.tone = 'info';
        banner.textContent = t.insightCappedMultiFmt
          .replaceAll('{netFee}', netFeeStr)
          .replaceAll('{effPct}', effPctStr);
      } else {
        banner.dataset.tone = 'ok';
        banner.textContent = t.insightFullOkFmt
          .replaceAll('{credit}', creditStr)
          .replaceAll('{weekly}', weeklyStr)
          .replaceAll('{oopQtr}', oopQtrStr)
          .replaceAll('{claimOpen}', qInfo.claimOpen);
      }

      return res;
    },
    buildSharePayload({ evalResult: res, state, t, includePrivateScenario, isShareAction }) {
      const isHttp = typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
      const baseUrl = isHttp ? location.origin + location.pathname : '';

      if (isShareAction && !includePrivateScenario) {
        const pubText = t.sharePublicText;
        const copyText = baseUrl ? `${pubText}\n${baseUrl}` : pubText;
        return {
          title: document.title,
          text: pubText,
          url: baseUrl,
          copyText,
          copiedMessage: t.shareCopied
        };
      }

      const qInfo = QUARTER_INFO[res.claimQuarter] || QUARTER_INFO.q3_oct_dec;
      const summary = t.summaryTemplate
        .replaceAll('{quarter}', qInfo.label)
        .replaceAll('{claimOpen}', qInfo.claimOpen)
        .replaceAll('{qInc}', fmtNzdCents(res.quarterlyIncomeCents))
        .replaceAll('{aInc}', fmtNzdCents(res.annualIncomeEstCents))
        .replaceAll('{netFee}', fmtNzdCents(res.netEligibleFeeCents))
        .replaceAll('{children}', CHILDREN_LABELS[res.childrenCount] || res.childrenCount)
        .replaceAll('{feeCredit}', fmtNzdCents(res.unabatedFeeCreditCents))
        .replaceAll('{abate}', fmtNzdCents(res.abatementCents))
        .replaceAll('{cap}', fmtNzdCents(res.incomeAbatedCapCents))
        .replaceAll('{credit}', fmtNzdCents(res.quarterlyCreditCents))
        .replaceAll('{weekly}', fmtNzdCents(res.weeklyCreditEquivCents))
        .replaceAll('{yrCredit}', fmtNzdCents(res.annualCreditEstCents))
        .replaceAll('{oopQtr}', fmtNzdCents(res.netOutOfPocketQuarterCents))
        .replaceAll('{oopWk}', fmtNzdCents(res.netOutOfPocketWeekCents))
        .replaceAll('{yrOop}', fmtNzdCents(res.annualNetOutOfPocketCents));

      const shareUrl = isHttp && includePrivateScenario ? baseUrl + encodeScenarioHash(state) : '';
      const bodyWithDisclaimer = `${summary}\n${t.disclaimerShort}`;
      const copyText = shareUrl ? `${bodyWithDisclaimer}\n${shareUrl}` : bodyWithDisclaimer;

      return {
        title: document.title,
        text: bodyWithDisclaimer,
        url: shareUrl,
        copyText,
        copiedMessage: shareUrl ? t.copiedSuccess : t.copied
      };
    },
    buildCsvRows({ evalResult: res, t }) {
      return [
        [{ kind: 'text', value: t.csvColItem }, { kind: 'text', value: t.csvColValue }, { kind: 'text', value: t.csvColUnit }],
        [{ kind: 'text', value: 'Active Rule Set' }, { kind: 'text', value: res.ruleSetId }, { kind: 'text', value: 'code' }],
        [{ kind: 'text', value: 'Evaluation Date' }, { kind: 'text', value: res.evaluationDate }, { kind: 'text', value: 'ISO-8601' }],
        [{ kind: 'text', value: 'Quarterly Household Income' }, { kind: 'validated-number', minor: BigInt(res.quarterlyIncomeCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Annualised Household Income' }, { kind: 'validated-number', minor: BigInt(res.annualIncomeEstCents), digits: 2 }, { kind: 'text', value: 'NZD/yr' }],
        [{ kind: 'text', value: 'Quarterly Gross Licensed ECE Fees' }, { kind: 'validated-number', minor: BigInt(res.quarterlyGrossFeeCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Quarterly WINZ / Deductions' }, { kind: 'validated-number', minor: BigInt(res.quarterlyWinzCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Net Eligible Out-of-Pocket ECE Fees' }, { kind: 'validated-number', minor: BigInt(res.netEligibleFeeCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Unabated 40% Fee Credit' }, { kind: 'validated-number', minor: BigInt(res.unabatedFeeCreditCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Complete Excess Dollars Over NZ$35,000' }, { kind: 'validated-number', minor: BigInt(res.completeExcessDollars), digits: 0 }, { kind: 'text', value: 'NZD' }],
        [{ kind: 'text', value: 'Quarterly Abatement (s MH 5)' }, { kind: 'validated-number', minor: BigInt(res.abatementCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Income-Abated Maximum Cap' }, { kind: 'validated-number', minor: BigInt(res.incomeAbatedCapCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Quarterly FamilyBoost Tax Credit' }, { kind: 'validated-number', minor: BigInt(res.quarterlyCreditCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Equivalent Weekly Rebate (13 wks)' }, { kind: 'validated-number', minor: BigInt(res.weeklyCreditEquivCents), digits: 2 }, { kind: 'text', value: 'NZD/wk' }],
        [{ kind: 'text', value: 'Annualised FamilyBoost Estimate (4 qtrs)' }, { kind: 'validated-number', minor: BigInt(res.annualCreditEstCents), digits: 2 }, { kind: 'text', value: 'NZD/yr' }],
        [{ kind: 'text', value: 'Net Out-of-Pocket ECE Cost (Quarter)' }, { kind: 'validated-number', minor: BigInt(res.netOutOfPocketQuarterCents), digits: 2 }, { kind: 'text', value: 'NZD/qtr' }],
        [{ kind: 'text', value: 'Net Out-of-Pocket ECE Cost (Annualised)' }, { kind: 'validated-number', minor: BigInt(res.annualNetOutOfPocketCents), digits: 2 }, { kind: 'text', value: 'NZD/yr' }]
      ];
    }
  });

  window.addEventListener('hashchange', () => {
    const h = parseScenarioHashStatus(location.hash);
    if (h.status === 'invalid') {
      activeHashError = h.reason || 'invalid-hash';
      workbench.render();
    } else if (activeHashError) {
      activeHashError = null;
      workbench.render();
    }
  });

  const resetBtn = el('resetBtn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      clearHashErrorOnUserAction();
    }, true);
  }
  for (const stepId of ['incomeDown', 'incomeUp', 'feesDown', 'feesUp', 'winzDown', 'winzUp']) {
    const sBtn = el(stepId);
    if (sBtn) sBtn.addEventListener('click', clearHashErrorOnUserAction, true);
  }

  for (const [val, id] of [['quarterly', 'incomeModeQtrBtn'], ['annual', 'incomeModeAnnBtn']]) {
    const btn = el(id);
    if (!btn) continue;
    btn.onclick = () => {
      clearHashErrorOnUserAction();
      const cur = workbench.getState();
      if (cur.incomeMode === val) return;
      const conv = convertIncomeModeCents(cur.householdIncomeCents, cur.incomeMode, val);
      if (!conv.ok) {
        const banner = el('insightBanner');
        if (banner) {
          banner.dataset.tone = 'warn';
          banner.textContent = messages.en.unitSwitchOverflowHint;
        }
        return;
      }
      workbench.applyMutation({
        patch: { incomeMode: val, householdIncomeCents: conv.cents },
        clearFieldDrafts: ['householdIncomeCents'],
        mergeKey: 'income-mode-switch'
      });
    };
  }

  for (const [val, id] of [['quarterly', 'feeModeQtrBtn'], ['weekly', 'feeModeWkBtn']]) {
    const btn = el(id);
    if (!btn) continue;
    btn.onclick = () => {
      clearHashErrorOnUserAction();
      const cur = workbench.getState();
      if (cur.feeMode === val) return;
      const conv = convertFeeModeCents(cur.eceFeesCents, cur.winzSubsidyCents, cur.feeMode, val);
      if (!conv.ok) {
        const banner = el('insightBanner');
        if (banner) {
          banner.dataset.tone = 'warn';
          banner.textContent = messages.en.unitSwitchOverflowHint;
        }
        return;
      }
      workbench.applyMutation({
        patch: { feeMode: val, eceFeesCents: conv.eceFeesCents, winzSubsidyCents: conv.winzSubsidyCents },
        clearFieldDrafts: ['eceFeesCents', 'winzSubsidyCents'],
        mergeKey: 'fee-mode-switch'
      });
    };
  }

  for (const [val, id] of [['1', 'child1Btn'], ['2', 'child2Btn'], ['3plus', 'child3Btn']]) {
    const btn = el(id);
    if (!btn) continue;
    btn.onclick = () => {
      clearHashErrorOnUserAction();
      workbench.applyMutation({ patch: { childrenCount: val }, mergeKey: 'children-switch' });
    };
  }

  for (const [val, id] of [
    ['q1_apr_jun', 'q1Btn'],
    ['q2_jul_sep', 'q2Btn'],
    ['q3_oct_dec', 'q3Btn'],
    ['q4_jan_mar', 'q4Btn']
  ]) {
    const btn = el(id);
    if (!btn) continue;
    btn.onclick = () => {
      clearHashErrorOnUserAction();
      workbench.applyMutation({ patch: { claimQuarter: val }, mergeKey: 'quarter-switch' });
    };
  }

  for (const [presetKey, btnId] of PRESET_BTN_MAP) {
    const btn = el(btnId);
    if (!btn) continue;
    btn.onclick = () => {
      clearHashErrorOnUserAction();
      workbench.applyExternalState(SCENARIO_PRESETS[presetKey], {
        persist: true,
        pushToHistory: true,
        historyLabel: `preset-${presetKey}`
      });
    };
  }

  const setThresholdBtn = el('setThresholdBtn');
  if (setThresholdBtn) {
    setThresholdBtn.onclick = () => {
      if (setThresholdBtn.disabled) return;
      clearHashErrorOnUserAction();
      const drafts = workbench.getDrafts();
      if (Object.keys(drafts).some(k => k !== 'householdIncomeCents')) return;
      if (document.activeElement && document.activeElement.id === 'incomeInput') {
        document.activeElement.blur();
      }
      const st = workbench.getState();
      const target = st.incomeMode === 'annual' ? 14000000 : 3500000;
      workbench.applyMutation({
        patch: { householdIncomeCents: target },
        clearFieldDrafts: ['householdIncomeCents'],
        mergeKey: 'set-threshold'
      });
    };
  }

  const setFeeRefBtn = el('setFeeRefBtn');
  if (setFeeRefBtn) {
    setFeeRefBtn.onclick = () => {
      if (setFeeRefBtn.disabled) return;
      clearHashErrorOnUserAction();
      const drafts = workbench.getDrafts();
      if (Object.keys(drafts).some(k => k !== 'eceFeesCents')) return;
      if (document.activeElement && document.activeElement.id === 'feesInput') {
        document.activeElement.blur();
      }
      const st = workbench.getState();
      const target = st.feeMode === 'weekly' ? 30000 : 390000;
      workbench.applyMutation({
        patch: { eceFeesCents: target },
        clearFieldDrafts: ['eceFeesCents'],
        mergeKey: 'set-fee-ref'
      });
    };
  }

  globalThis.webAppCanReload = () => Object.keys(workbench.getDrafts()).length === 0;
}

if (typeof module !== 'undefined') {
  module.exports = fbCalcMod;
}
})();
