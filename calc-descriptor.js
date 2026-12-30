'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "nz-familyboost",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "C",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "NZ",
    "jurisdiction": "NZ-National",
    "taxYear": 2026,
    "effectiveFrom": "2026-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-01",
    "authority": "Inland Revenue (ird.govt.nz) — Income Tax Act 2007, Subpart MH (Sections MH 1–MH 6), as amended by the Income Tax (FamilyBoost) Amendment Act 2025 (2025 No 50, effective 1 July 2025)",
    "officialUrl": "https://www.ird.govt.nz/familyboost/how-much-familyboost-can-you-claim",
    "checkedAt": "2026-12-30",
    "timeZone": "Pacific/Auckland",
    "sources": [
      "Income Tax Act 2007, Subpart MH (Sections MH 1–MH 6, legislation.govt.nz/act/public/2007/97/en/2026-04-01/parts/DLM1518405/) & Income Tax (FamilyBoost) Amendment Act 2025 (2025 No 50, effective 1 July 2025): Raises the FamilyBoost tax credit from 25% to 40% of eligible out-of-pocket licensed ECE fees, lifts the maximum quarterly household credit from NZ$975 to NZ$1,560/quarter (NZ$120/week), lowers the abatement rate from 9.75c to 7c per complete dollar above NZ$35,000/quarter (s MH 5(2)), and caps statutory abatement at exactly NZ$1,560.00 at NZ$57,286+/quarter (~NZ$229,144/yr) under s MH 5(3).",
      "Inland Revenue (ird.govt.nz/familyboost/how-much-familyboost-can-you-claim & can-you-get-familyboost): Quarterly assessment across standard 3-month quarters (Apr–Jun, Jul–Sep, Oct–Dec, Jan–Mar), claimable via myIR after each quarter ends (up to 4 years retroactively). Caregivers must be NZ tax residents with children aged 5 and under attending a licensed ECE service. The NZ$1,560/quarter cap applies per household across all eligible children combined."
    ],
    "exclusions": [
      "Informational local estimate for New Zealand IRD FamilyBoost (2026 in-force post-1 July 2025 rules) only — does not replace an official Inland Revenue myIR assessment.",
      "Excludes legacy pre-1 July 2025 quarters (25% / NZ$975 / 9.75c abatement / NZ$45,000 cutoff), voluntary donations, fundraising or non-education charges, unlicensed care, OSCAR/school fees for children aged 6+, and already-funded 20 Hours ECE or MSD Childcare Subsidy amounts."
    ],
    "assumptions": [
      "All monetary values are calculated 100% in exact integer New Zealand cents (1 NZD = 100c, BigInt, zero floating-point). Complete-dollar truncation of quarterly income excess above NZ$35,000 is statutory under s MH 5(2); final cent HALF_UP rounding is a documented product estimation convention.",
      "When Annual Household Income mode is selected, complete excess quarterly dollars are computed directly as floor(max(0, annualCents - 14000000) / 400) and the s MH 5(3) cutoff is evaluated at annualCents >= 22914400 (with quarterly display income floored to cents via floor(annualCents / 4)), preventing premature upward cent rounding across complete-dollar boundaries (e.g., NZ$229,143.99/yr retains NZ$0.05). Actual IRD assessment uses actual quarterly PAYE income or latest tax return ÷ 4 for untaxed/self-employed income (greater of the two if mixed).",
      "When Weekly ECE Fees mode is selected, quarterly fees are estimated as weeklyFee × 13 weeks. Actual myIR claims use exact invoiced totals for the relevant 3-month quarter, net of 20 Hours ECE and Work and Income Childcare Subsidy."
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "ruleSets": [
    {
      "id": "nz-familyboost-2026",
      "from": "2026-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "nz2026"
    }
  ],
  "format": {
    "currency": "NZD",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "incomeMode",
      "type": "enum",
      "options": [
        "quarterly",
        "annual"
      ],
      "default": "quarterly",
      "privacy": "private",
      "required": true
    },
    {
      "id": "householdIncomeNzd",
      "type": "money",
      "min": "0",
      "max": "800000000",
      "default": "30000.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "feeMode",
      "type": "enum",
      "options": [
        "quarterly",
        "weekly"
      ],
      "default": "quarterly",
      "privacy": "private",
      "required": true
    },
    {
      "id": "eceFeesNzd",
      "type": "money",
      "min": "0",
      "max": "65000000",
      "default": "2600.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "winzSubsidyNzd",
      "type": "money",
      "min": "0",
      "max": "65000000",
      "default": "0.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "childrenCount",
      "type": "enum",
      "options": [
        "1",
        "2",
        "3plus"
      ],
      "default": "1",
      "privacy": "private",
      "required": true
    },
    {
      "id": "claimQuarter",
      "type": "enum",
      "options": [
        "q1_apr_jun",
        "q2_jul_sep",
        "q3_oct_dec",
        "q4_jan_mar"
      ],
      "default": "q3_oct_dec",
      "privacy": "private",
      "required": true
    }
  ],
  "presets": [
    {
      "id": "full-40pct-30k",
      "kind": "official",
      "values": {
        "incomeMode": "quarterly",
        "householdIncomeNzd": "30000.00",
        "feeMode": "quarterly",
        "eceFeesNzd": "2600.00",
        "winzSubsidyNzd": "0.00",
        "childrenCount": "1",
        "claimQuarter": "q3_oct_dec"
      }
    },
    {
      "id": "max-cap-two-kids",
      "kind": "official",
      "values": {
        "incomeMode": "quarterly",
        "householdIncomeNzd": "35000.00",
        "feeMode": "quarterly",
        "eceFeesNzd": "4550.00",
        "winzSubsidyNzd": "0.00",
        "childrenCount": "2",
        "claimQuarter": "q3_oct_dec"
      }
    },
    {
      "id": "abated-180k-annual",
      "kind": "official",
      "values": {
        "incomeMode": "annual",
        "householdIncomeNzd": "180000.00",
        "feeMode": "quarterly",
        "eceFeesNzd": "3900.00",
        "winzSubsidyNzd": "0.00",
        "childrenCount": "1",
        "claimQuarter": "q3_oct_dec"
      }
    },
    {
      "id": "cliff-57285",
      "kind": "official",
      "values": {
        "incomeMode": "quarterly",
        "householdIncomeNzd": "57285.00",
        "feeMode": "quarterly",
        "eceFeesNzd": "3900.00",
        "winzSubsidyNzd": "0.00",
        "childrenCount": "2",
        "claimQuarter": "q3_oct_dec"
      }
    }
  ],
  "params": {
    "nz2026": {
      "rebateRateNum": "40",
      "rebateRateDen": "100",
      "maxQuarterCreditCents": "156000",
      "maxEligibleFeeRefCents": "390000",
      "abatementThresholdCents": "3500000",
      "annualAbatementThresholdCents": "14000000",
      "abatementCentsPerDollar": "7",
      "upperCutoffCents": "5728600",
      "annualUpperCutoffCents": "22914400",
      "centsPerDollar": "100",
      "annualCentsPerQuarterlyDollar": "400",
      "weeksPerQuarter": "13",
      "quartersPerYear": "4",
      "bpsScale": "10000",
      "maxIncomeInputCents": "800000000",
      "maxFeeInputCents": "65000000",
      "incomeModeMap": {
        "quarterly": "0",
        "annual": "1"
      },
      "feeModeMap": {
        "quarterly": "0",
        "weekly": "1"
      },
      "childrenCountMap": {
        "1": "1",
        "2": "2",
        "3plus": "3"
      },
      "claimQuarterMap": {
        "q1_apr_jun": "1",
        "q2_jul_sep": "2",
        "q3_oct_dec": "3",
        "q4_jan_mar": "4"
      }
    }
  },
  "nodes": [
    {
      "id": "checkedIncomeInputCents",
      "op": "round.clamp",
      "args": [
        "$in.householdIncomeNzd"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxIncomeInputCents",
      "errorField": "householdIncomeNzd"
    },
    {
      "id": "checkedFeeInputCents",
      "op": "round.clamp",
      "args": [
        "$in.eceFeesNzd"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxFeeInputCents",
      "errorField": "eceFeesNzd"
    },
    {
      "id": "checkedWinzInputCents",
      "op": "round.clamp",
      "args": [
        "$in.winzSubsidyNzd"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxFeeInputCents",
      "errorField": "winzSubsidyNzd"
    },
    {
      "id": "incomeModeCode",
      "op": "lookup.exact",
      "args": [
        "$p.incomeModeMap",
        "$in.incomeMode"
      ]
    },
    {
      "id": "feeModeCode",
      "op": "lookup.exact",
      "args": [
        "$p.feeModeMap",
        "$in.feeMode"
      ]
    },
    {
      "id": "childrenCountNum",
      "op": "lookup.exact",
      "args": [
        "$p.childrenCountMap",
        "$in.childrenCount"
      ]
    },
    {
      "id": "claimQuarterNum",
      "op": "lookup.exact",
      "args": [
        "$p.claimQuarterMap",
        "$in.claimQuarter"
      ]
    },
    {
      "id": "isAnnualIncome",
      "op": "logic.eq",
      "args": [
        "$n.incomeModeCode",
        {
          "int": "1"
        }
      ]
    },
    {
      "id": "isWeeklyFee",
      "op": "logic.eq",
      "args": [
        "$n.feeModeCode",
        {
          "int": "1"
        }
      ]
    },
    {
      "id": "annualDiv4Cents",
      "op": "math.mulDivRound",
      "args": [
        "$n.checkedIncomeInputCents",
        {
          "int": "1"
        },
        "$p.quartersPerYear"
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "quarterlyIncomeCents",
      "op": "logic.if",
      "args": [
        "$n.isAnnualIncome",
        "$n.annualDiv4Cents",
        "$n.checkedIncomeInputCents"
      ]
    },
    {
      "id": "quarterlyMul4Cents",
      "op": "math.mul",
      "args": [
        "$n.checkedIncomeInputCents",
        "$p.quartersPerYear"
      ]
    },
    {
      "id": "annualIncomeEstCents",
      "op": "logic.if",
      "args": [
        "$n.isAnnualIncome",
        "$n.checkedIncomeInputCents",
        "$n.quarterlyMul4Cents"
      ]
    },
    {
      "id": "weeklyFeeMul13Cents",
      "op": "math.mul",
      "args": [
        "$n.checkedFeeInputCents",
        "$p.weeksPerQuarter"
      ]
    },
    {
      "id": "quarterlyGrossFeeCents",
      "op": "logic.if",
      "args": [
        "$n.isWeeklyFee",
        "$n.weeklyFeeMul13Cents",
        "$n.checkedFeeInputCents"
      ]
    },
    {
      "id": "weeklyWinzMul13Cents",
      "op": "math.mul",
      "args": [
        "$n.checkedWinzInputCents",
        "$p.weeksPerQuarter"
      ]
    },
    {
      "id": "quarterlyWinzCents",
      "op": "logic.if",
      "args": [
        "$n.isWeeklyFee",
        "$n.weeklyWinzMul13Cents",
        "$n.checkedWinzInputCents"
      ]
    },
    {
      "id": "netEligibleFeeRawCents",
      "op": "math.sub",
      "args": [
        "$n.quarterlyGrossFeeCents",
        "$n.quarterlyWinzCents"
      ]
    },
    {
      "id": "netEligibleFeeCents",
      "op": "math.max",
      "args": [
        "$n.netEligibleFeeRawCents",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "unabatedFeeCreditCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.netEligibleFeeCents",
        "$p.rebateRateNum",
        "$p.rebateRateDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "excessIncomeRawCents",
      "op": "math.sub",
      "args": [
        "$n.quarterlyIncomeCents",
        "$p.abatementThresholdCents"
      ]
    },
    {
      "id": "excessIncomeCents",
      "op": "math.max",
      "args": [
        "$n.excessIncomeRawCents",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "completeExcessDollarsQtr",
      "op": "math.mulDivRound",
      "args": [
        "$n.excessIncomeCents",
        {
          "int": "1"
        },
        "$p.centsPerDollar"
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "excessAnnualRawCents",
      "op": "math.sub",
      "args": [
        "$n.checkedIncomeInputCents",
        "$p.annualAbatementThresholdCents"
      ]
    },
    {
      "id": "excessAnnualCents",
      "op": "math.max",
      "args": [
        "$n.excessAnnualRawCents",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "completeExcessDollarsAnn",
      "op": "math.mulDivRound",
      "args": [
        "$n.excessAnnualCents",
        {
          "int": "1"
        },
        "$p.annualCentsPerQuarterlyDollar"
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "completeExcessDollars",
      "op": "logic.if",
      "args": [
        "$n.isAnnualIncome",
        "$n.completeExcessDollarsAnn",
        "$n.completeExcessDollarsQtr"
      ]
    },
    {
      "id": "rawAbatementCents",
      "op": "math.mul",
      "args": [
        "$n.completeExcessDollars",
        "$p.abatementCentsPerDollar"
      ]
    },
    {
      "id": "atOrAboveUpperCutoffQtr",
      "op": "logic.gte",
      "args": [
        "$n.quarterlyIncomeCents",
        "$p.upperCutoffCents"
      ]
    },
    {
      "id": "atOrAboveUpperCutoffAnn",
      "op": "logic.gte",
      "args": [
        "$n.checkedIncomeInputCents",
        "$p.annualUpperCutoffCents"
      ]
    },
    {
      "id": "atOrAboveUpperCutoff",
      "op": "logic.if",
      "args": [
        "$n.isAnnualIncome",
        "$n.atOrAboveUpperCutoffAnn",
        "$n.atOrAboveUpperCutoffQtr"
      ]
    },
    {
      "id": "abatementUncappedCents",
      "op": "math.min",
      "args": [
        "$n.rawAbatementCents",
        "$p.maxQuarterCreditCents"
      ]
    },
    {
      "id": "abatementCents",
      "op": "logic.if",
      "args": [
        "$n.atOrAboveUpperCutoff",
        {
          "int": "156000"
        },
        "$n.abatementUncappedCents"
      ]
    },
    {
      "id": "incomeAbatedCapCents",
      "op": "math.sub",
      "args": [
        "$p.maxQuarterCreditCents",
        "$n.abatementCents"
      ]
    },
    {
      "id": "quarterlyCreditCents",
      "op": "math.min",
      "args": [
        "$n.unabatedFeeCreditCents",
        "$n.incomeAbatedCapCents"
      ]
    },
    {
      "id": "weeklyCreditEquivCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.quarterlyCreditCents",
        {
          "int": "1"
        },
        "$p.weeksPerQuarter"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "annualCreditEstCents",
      "op": "math.mul",
      "args": [
        "$n.quarterlyCreditCents",
        "$p.quartersPerYear"
      ]
    },
    {
      "id": "netOutOfPocketQuarterCents",
      "op": "math.sub",
      "args": [
        "$n.netEligibleFeeCents",
        "$n.quarterlyCreditCents"
      ]
    },
    {
      "id": "netOutOfPocketWeekCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.netOutOfPocketQuarterCents",
        {
          "int": "1"
        },
        "$p.weeksPerQuarter"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "annualNetOutOfPocketCents",
      "op": "math.mul",
      "args": [
        "$n.netOutOfPocketQuarterCents",
        "$p.quartersPerYear"
      ]
    },
    {
      "id": "hasPositiveFee",
      "op": "logic.gt",
      "args": [
        "$n.netEligibleFeeCents",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "safeFeeDenomCents",
      "op": "math.max",
      "args": [
        "$n.netEligibleFeeCents",
        {
          "int": "1"
        }
      ]
    },
    {
      "id": "rawEffectiveRebateBps",
      "op": "math.mulDivRound",
      "args": [
        "$n.quarterlyCreditCents",
        "$p.bpsScale",
        "$n.safeFeeDenomCents"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "effectiveRebateBps",
      "op": "logic.if",
      "args": [
        "$n.hasPositiveFee",
        "$n.rawEffectiveRebateBps",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "aboveThresholdQtr",
      "op": "logic.gt",
      "args": [
        "$n.quarterlyIncomeCents",
        "$p.abatementThresholdCents"
      ]
    },
    {
      "id": "aboveThresholdAnn",
      "op": "logic.gt",
      "args": [
        "$n.checkedIncomeInputCents",
        "$p.annualAbatementThresholdCents"
      ]
    },
    {
      "id": "aboveThreshold",
      "op": "logic.if",
      "args": [
        "$n.isAnnualIncome",
        "$n.aboveThresholdAnn",
        "$n.aboveThresholdQtr"
      ]
    },
    {
      "id": "belowUpperCutoff",
      "op": "logic.not",
      "args": [
        "$n.atOrAboveUpperCutoff"
      ]
    },
    {
      "id": "inAbatementZone",
      "op": "logic.and",
      "args": [
        "$n.aboveThreshold",
        "$n.belowUpperCutoff"
      ]
    },
    {
      "id": "feeCreditExceedsCap",
      "op": "logic.gt",
      "args": [
        "$n.unabatedFeeCreditCents",
        "$n.incomeAbatedCapCents"
      ]
    },
    {
      "id": "capIsBinding",
      "op": "logic.and",
      "args": [
        "$n.feeCreditExceedsCap",
        "$n.hasPositiveFee"
      ]
    },
    {
      "id": "feeExceeds3900Cap",
      "op": "logic.gt",
      "args": [
        "$n.netEligibleFeeCents",
        "$p.maxEligibleFeeRefCents"
      ]
    }
  ],
  "outputs": [
    {
      "id": "quarterlyIncomeCents",
      "ref": "$n.quarterlyIncomeCents",
      "type": "money"
    },
    {
      "id": "annualIncomeEstCents",
      "ref": "$n.annualIncomeEstCents",
      "type": "money"
    },
    {
      "id": "quarterlyGrossFeeCents",
      "ref": "$n.quarterlyGrossFeeCents",
      "type": "money"
    },
    {
      "id": "quarterlyWinzCents",
      "ref": "$n.quarterlyWinzCents",
      "type": "money"
    },
    {
      "id": "netEligibleFeeCents",
      "ref": "$n.netEligibleFeeCents",
      "type": "money"
    },
    {
      "id": "unabatedFeeCreditCents",
      "ref": "$n.unabatedFeeCreditCents",
      "type": "money"
    },
    {
      "id": "completeExcessDollars",
      "ref": "$n.completeExcessDollars",
      "type": "integer"
    },
    {
      "id": "abatementCents",
      "ref": "$n.abatementCents",
      "type": "money"
    },
    {
      "id": "incomeAbatedCapCents",
      "ref": "$n.incomeAbatedCapCents",
      "type": "money"
    },
    {
      "id": "quarterlyCreditCents",
      "ref": "$n.quarterlyCreditCents",
      "type": "money"
    },
    {
      "id": "weeklyCreditEquivCents",
      "ref": "$n.weeklyCreditEquivCents",
      "type": "money"
    },
    {
      "id": "annualCreditEstCents",
      "ref": "$n.annualCreditEstCents",
      "type": "money"
    },
    {
      "id": "netOutOfPocketQuarterCents",
      "ref": "$n.netOutOfPocketQuarterCents",
      "type": "money"
    },
    {
      "id": "netOutOfPocketWeekCents",
      "ref": "$n.netOutOfPocketWeekCents",
      "type": "money"
    },
    {
      "id": "annualNetOutOfPocketCents",
      "ref": "$n.annualNetOutOfPocketCents",
      "type": "money"
    },
    {
      "id": "effectiveRebateBps",
      "ref": "$n.effectiveRebateBps",
      "type": "integer"
    },
    {
      "id": "atOrAboveUpperCutoff",
      "ref": "$n.atOrAboveUpperCutoff",
      "type": "boolean"
    },
    {
      "id": "inAbatementZone",
      "ref": "$n.inAbatementZone",
      "type": "boolean"
    },
    {
      "id": "capIsBinding",
      "ref": "$n.capIsBinding",
      "type": "boolean"
    },
    {
      "id": "feeExceeds3900Cap",
      "ref": "$n.feeExceeds3900Cap",
      "type": "boolean"
    },
    {
      "id": "childrenCountNum",
      "ref": "$n.childrenCountNum",
      "type": "integer"
    },
    {
      "id": "claimQuarterNum",
      "ref": "$n.claimQuarterNum",
      "type": "integer"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "quarterlyCreditCents",
          "incomeAbatedCapCents",
          "abatementCents",
          "annualCreditEstCents"
        ]
      },
      {
        "type": "compare"
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "result",
      "input",
      "detail"
    ]
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "r0-case1-default-30k-2600",
      "r0-case2-threshold-cap-35k-4550",
      "r0-case3-mid-abate-45k-3900",
      "r0-case4-floor-42500-75-fee-binds",
      "r0-case5a-cliff-57285",
      "r0-case5b-cliff-57286-zero",
      "cliff-57285-99-floor-keeps-5c",
      "threshold-35000-99-zero-abatement",
      "threshold-35001-00-7c-abatement",
      "exact-3900-fee-full-cap",
      "fee-3900-01-exceeds-cap",
      "fee-3900-02-half-up-cap-binds",
      "zero-income-zero-fee",
      "zero-income-3000-fee",
      "winz-subsidy-deduction-quarterly",
      "winz-exceeds-fee-floors-zero",
      "winz-deduction-weekly-mode",
      "weekly-300-full-120-wk",
      "weekly-450-two-kids-capped",
      "annual-income-140k-exact",
      "annual-income-180k-mid",
      "annual-income-200k-mid",
      "annual-income-229140-5c",
      "annual-income-229143-99-keeps-5c",
      "annual-income-229144-zero",
      "annual-income-250k-zero",
      "cent-rounding-half-up-100-04",
      "annual-odd-cent-floor",
      "max-bounds-2m-50k"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
