# LAW-SPEC — `nz-familyboost` (New Zealand 2026 IRD FamilyBoost Childcare Rebate)

> **Truth-First Constitution (`R274` proposed)**:
> 1. **沒有經過查核的真實知識規格，不開發。**（寫任何 `descriptor.json`、`calc.js`、`app.js` 或 Oracle 之前，必須先完成本文件並通過 R0 獨立雙核。）
> 2. **沒有確認真實依據的變動，不修改既有計算規則。**（凡例行巡檢或外界回報異動，必先走「變更核實閘門」確認是否為已生效修法；只要確認本文件不合現況，即使舊自動化測試全綠，App 也必須連動修改。）
> 3. **Oracle 必須獨立推導自一次官方法源**，禁止從 `descriptor.json` 或程式執行結果反推標準答案。

---

## 1. Metadata & Effective Window

- **App Slug**: `nz-familyboost`
- **Primary Model / Region**: `M14` (Childcare Subsidy / Tax Credit) · `NZ` (`timeZone`: `Pacific/Auckland`)
- **Active Law Window**: `2026-01-01` to `2026-12-31` (`reviewDue`: `2027-01-01`, statutory rules enacted effective `2025-07-01`)
- **R0 Status**: `R0-VERIFIED` (Codex Session: 01a2c709-9cdf-76e0-92d6-d6906d601fce · Checked At: 2026-12-30)

---

## 2. Official Primary Sources（一次官方法源）

| # | Authority / Statute / Gazette | Effective Window | Status | Official URL |
|---|---|---|---|---|
| S1 | New Zealand Parliament — *Income Tax Act 2007*, Subpart MH (Sections MH 1 – MH 6: FamilyBoost tax credits) | `2025-07-01` – open | `in-force` | `https://www.legislation.govt.nz/act/public/2007/97/en/2026-04-01/parts/DLM1518405/` |
| S2 | New Zealand Parliament — *Income Tax (FamilyBoost) Amendment Act 2025* (2025 No 50; Budget 2025 expansion) | `2025-07-01` – open | `in-force` | `https://www.legislation.govt.nz/act/public/2025/50/en/latest/` |
| S3 | Inland Revenue (IRD) — How much FamilyBoost can you claim (quarterly payment rates, thresholds & abatement) | `2025-07-01` – open | `in-force` | `https://www.ird.govt.nz/familyboost/how-much-familyboost-can-you-claim` |
| S4 | Inland Revenue (IRD) — Can you get FamilyBoost (eligibility, caregiver residency, licensed ECE & exclusions) | `2025-07-01` – open | `in-force` | `https://www.ird.govt.nz/familyboost/can-you-get-familyboost` |

> **Regime Distinction (Critical — Do NOT Confuse)**:
> - **In-force 2026 regime (quarters starting on or after `2025-07-01`)**: **40%** reimbursement rate, **NZ$1,560/quarter** (NZ$120/week) maximum household cap, **NZ$35,000/quarter** abatement threshold, **7 cents per complete dollar (7%)** abatement rate, **NZ$57,286/quarter** (~NZ$229,144/year, commonly cited as ~NZ$229,100/yr) upper phase-out cutoff.
> - **Legacy pre-1 July 2025 regime (`2024-07-01` to `2025-06-30` quarters — DO NOT apply to 2026)**: 25% reimbursement rate, NZ$975/quarter (NZ$75/week) cap, NZ$35,000/quarter threshold, **9.75 cents per complete dollar (9.75%)** abatement rate, NZ$45,000/quarter (NZ$180,000/year) cutoff.
> - **Future 2027 proposals**: No enacted statutory change taking effect in 2027 is in force as of `2026-12-30`.

---

## 3. Statutory Parameters, Tables & Calculation Semantics

### 3.1 Parameters & Thresholds (In-Force 2026, Quarters Starting ≥ `2025-07-01`)

| Parameter | Statutory Value | Statutory Basis | Notes |
|---|---|---|---|
| Reimbursement rate | **40%** (`0.40`) | Income Tax Act 2007, s MH 3 | Applied to eligible out-of-pocket licensed ECE fees |
| Maximum quarterly credit | **NZ$1,560.00 / quarter** | Income Tax Act 2007, s MH 3 | Equivalent to NZ$120/week × 13 weeks (40% of NZ$300/wk = NZ$3,900/qtr). **Per household**, NOT per child |
| Abatement income threshold | **NZ$35,000 / quarter** | Income Tax Act 2007, s MH 5(2) | Annual equivalent NZ$140,000/year |
| Abatement rate | **7 cents per complete dollar (`0.07`)** | Income Tax Act 2007, s MH 5(2) | Lowered from 9.75c/$1 to 7c/$1 effective `2025-07-01` |
| Upper income cutoff (full phase-out) | **NZ$57,286 / quarter** | Income Tax Act 2007, s MH 5(3) | Annual equivalent NZ$229,144/yr (~NZ$229,100/yr). At NZ$57,285: abatement = NZ$1,559.95 (NZ$0.05 credit); at NZ$57,286+: statutory abatement is capped at exactly **NZ$1,560.00** under `s MH 5(3)`, yielding **NZ$0.00** |
| Claim quarters (3-monthly) | Q1: `04-01`–`06-30`; Q2: `07-01`–`09-30`; Q3: `10-01`–`12-31`; Q4: `01-01`–`03-31` | IRD / Subpart MH | Claimed via myIR **after** each quarter ends |
| Retroactive claim deadline | **4 years** from end of relevant quarter | Tax Administration / IRD | Each quarter claimed separately in myIR |

### 3.2 Formula, Calculation Order & Statutory Rounding

Let:
- $F_{\text{net}} = \max(0,\; F_{\text{invoiced}} - S_{\text{WINZ}} - D_{\text{donations}})$ be total quarterly out-of-pocket eligible licensed ECE fees (GST-inclusive final amount charged to the household across all eligible children aged 5 and under, after 20 Hours ECE and Work and Income Childcare Subsidy have been deducted, excluding voluntary donations).
- $I_{\text{qtr}}$ be the quarterly household tax credit income (`s MH 4`):
  - For salary, wages, and other income taxed at source (PAYE): IRD uses actual income received in that specific quarter.
  - For self-employed or other untaxed income: IRD uses the latest filed annual income tax return divided by 4.
  - For mixed income: IRD uses the greater of the two quarterly bases.

**Exact Statutory Calculation Order**:
1. **Unabated Fee Credit (`s MH 3`)**:
   $$C_{\text{fee}} = 0.40 \times F_{\text{net}}$$
2. **Complete-Dollar Excess Income (`s MH 5(2)`)**:
   $$E = \lfloor \max(0,\; I_{\text{qtr}} - 35{,}000) \rfloor$$
   *(Fractional cents above NZ$35,000 do not form a "complete dollar" and are truncated downward via `Math.floor`.)*
3. **Abatement Amount (`s MH 5(2)` & `s MH 5(3)`)**:
   $$A = \begin{cases} 1{,}560.00 & \text{if } I_{\text{qtr}} \ge 57{,}286 \\ 0.07 \times E & \text{if } I_{\text{qtr}} < 57{,}286 \end{cases}$$
   *(Under `s MH 5(3)`, once quarterly household income reaches or exceeds NZ$57,286, the statutory abatement amount is exactly NZ$1,560.00 — capped at the maximum credit, not NZ$1,560.02.)*
4. **Income-Abated Maximum Cap (`s MH 3`, `s MH 5(3)`)**:
   $$C_{\text{cap}} = 1{,}560.00 - A$$
5. **Final Quarterly FamilyBoost Tax Credit (`s MH 3`)**:
   $$C_{\text{qtr}} = \text{round\_half\_up}\!\left(\min(C_{\text{fee}},\; C_{\text{cap}}),\; 2\right)$$
   *(Flooring income excess to complete dollars is statutory under `s MH 5(2)`. Final cent `HALF_UP` rounding to 2 decimal places is a documented product estimation convention.)*

**Statutory Rules vs Product Estimation Proxies**:
- **Hard Statutory Rules**: 40% rate (`s MH 3`), NZ$1,560/quarter per-household cap (`s MH 3`), NZ$35,000/quarter abatement threshold (`s MH 5(2)`), 7c per complete dollar abatement (`s MH 5(2)`), exact NZ$1,560.00 abatement cap at NZ$57,286+/quarter (`s MH 5(3)`), quarterly assessment on net out-of-pocket licensed ECE fees.
- **Documented Product Estimation Conventions & Proxies (for user convenience)**:
  - Final cent `HALF_UP` rounding of $C_{\text{qtr}}$ to 2 decimal places (when $0.40 \times F_{\text{net}}$ produces sub-cent fractions).
  - If a user enters **weekly** ECE fees rather than a quarterly invoice total, the app converts $F_{\text{net}} = F_{\text{weekly}} \times 13$ (standard 13-week quarter; actual myIR claims use exact invoiced totals for that quarter).
  - If a user enters **annual** household income rather than quarterly income, the app derives complete excess quarterly dollars directly via exact integer floor $\lfloor \max(0,\; I_{\text{annual,cents}} - 14{,}000{,}000) / 400 \rfloor$ (and compares $I_{\text{annual}} \ge \text{NZ\$}229{,}144.00$ for the `s MH 5(3)` cutoff) with quarterly display income floored to cents ($\lfloor I_{\text{annual,cents}} / 4 \rfloor$), avoiding premature upward cent rounding across complete-dollar or cutoff boundaries (e.g., `NZ$229,143.99/yr` → `NZ$57,285.9975/qtr` → `22,285` complete excess dollars → `NZ$0.05` credit). Actual IRD assessment for PAYE uses that quarter's actual earnings.
  - Equivalent weekly rebate ($C_{\text{qtr}} / 13$) and annualized projection ($C_{\text{qtr}} \times 4$) are informational display helpers only.

### 3.3 Eligibility, Exceptions & Exclusions

- **Child age**: Child(ren) must be **aged 5 and under** (eligible up to the day before turning 6).
- **Residency**: Caregiver must be a **New Zealand tax resident**.
- **Household registration**: Only **1 caregiver per household** can register and claim. The NZ$1,560/quarter cap applies to the **entire household**, regardless of whether 1, 2, or more eligible children are enrolled.
- **Separated caregivers**: Caregivers living in separate households who each have regular day-to-day care, incur ECE costs, and hold separate ECE invoices may each claim independently for their own household.
- **Licensed ECE requirement**: Provider must be a **licensed early childhood education (ECE) service** (e.g., licensed centre, Kōhanga Reo, licensed home-based ECE). Invoice must show provider name, address, licence number, GST number (if applicable), invoice number/date, billpayer name, children's names, period covered, and final amount charged after subsidies (invoice number/date and final netted total prevent double-deducting already-netted subsidies).
- **Inclusions & Exclusions**:
  - **Included**: Required ECE fees and optional provider charges billed on the invoice (e.g., meals, nappies, excursions), GST-inclusive.
  - **Excluded**: Voluntary donations, fundraising and non-education items; amounts already funded by **20 Hours ECE** (Ministry of Education) or **Childcare Subsidy** (MSD / Work and Income); unlicensed childcare/babysitters/private nannies outside licensed home-based networks; primary school fees and OSCAR after-school care for children aged 6+.

---

## 4. Independent Ground-Truth Spot Checks（獨立手算官方算例）

> Derived directly from Section 2–3 primary statutory text (Income Tax Act 2007 Subpart MH, post-`2025-07-01`) BEFORE coding:

1. **Case 1 (Default / Below Abatement Threshold, Uncapped)**: Quarterly household income = `NZ$30,000` (annual `NZ$120,000`), quarterly net eligible ECE fees = `NZ$2,600` (`NZ$200/wk × 13`) → `E = floor(max(0, 30000 - 35000)) = 0` → `A = $0.00` → `C_cap = $1,560.00`; `C_fee = 0.40 × 2600 = $1,040.00`; `min(1040.00, 1560.00)` = **`NZ$1,040.00/quarter`** (`NZ$80.00/wk` equiv.; net out-of-pocket `NZ$1,560.00/quarter`).
2. **Case 2 (Maximum Household Cap Boundary at Exact Threshold)**: Quarterly household income = `NZ$35,000` (annual `NZ$140,000`), quarterly net eligible ECE fees = `NZ$4,550` (`NZ$350/wk × 13`, e.g., 2 children combined) → `E = floor(35000 - 35000) = 0` → `A = $0.00` → `C_cap = $1,560.00`; `C_fee = 0.40 × 4550 = $1,820.00`; `min(1820.00, 1560.00)` = **`NZ$1,560.00/quarter`** (`NZ$120.00/wk` equiv.; capped at household ceiling).
3. **Case 3 (Mid-Abatement Zone — Income Cap Binding; Contrast vs Legacy Cutoff)**: Quarterly household income = `NZ$45,000` (annual `NZ$180,000` — received `$0.00` under pre-July 2025 rules), quarterly net eligible ECE fees = `NZ$3,900` (`NZ$300/wk × 13`) → `E = floor(45000 - 35000) = 10,000` complete dollars → `A = 0.07 × 10000 = $700.00` → `C_cap = 1560 - 700 = $860.00`; `C_fee = 0.40 × 3900 = $1,560.00`; `min(1560.00, 860.00)` = **`NZ$860.00/quarter`** (`NZ$66.15/wk` equiv.; net out-of-pocket `NZ$3,040.00/quarter`).
4. **Case 4 (Mid-Abatement Zone — Fee Share Binding & Complete-Dollar Floor)**: Quarterly household income = `NZ$42,500.75`, quarterly net eligible ECE fees = `NZ$2,000` (after WINZ Childcare Subsidy) → `E = floor(42500.75 - 35000) = 7,500` complete dollars (fractional `$0.75` excluded per `s MH 5(2)`) → `A = 0.07 × 7500 = $525.00` → `C_cap = 1560 - 525 = $1,035.00`; `C_fee = 0.40 × 2000 = $800.00`; `min(800.00, 1035.00)` = **`NZ$800.00/quarter`** (`NZ$61.54/wk` equiv.; fee share binds).
5. **Case 5 (Upper Cutoff Cliff — `NZ$57,285` vs `NZ$57,286`)**: Quarterly net eligible ECE fees = `NZ$3,900`; (5a) quarterly income = `NZ$57,285` → `E = 22,285` → `A = 0.07 × 22285 = $1,559.95` → `C_cap = 1560 - 1559.95 = $0.05` → **`NZ$0.05/quarter`**; (5b) quarterly income = `NZ$57,286` (annual `NZ$229,144`) → statutory abatement capped at **`$1,560.00`** under `s MH 5(3)` → `C_cap = 1560 - 1560 = $0.00` → **`NZ$0.00/quarter`** (full phase-out).

---

## 5. Uncertainties & Open Questions
- None.

---

## 6. Change Verification Gate Log（既有 App 變更核實紀錄）

| Date | Reported Change | Classification | Primary Evidence | Action Taken |
|---|---|---|---|---|
| `2026-12-30` | Initial R0 baseline (2026 in-force FamilyBoost under Income Tax Act 2007 Subpart MH as amended effective `2025-07-01`) | `verified-enacted-in-force` | S1, S2, S3, S4 | R0 dual-verified by Codex (`01a2c709-9cdf-76e0-92d6-d6906d601fce`); cleared for build |

> Allowed classifications: `verified-enacted-in-force`（更新規格→Oracle→程式）｜`enacted-future-scheduled`（建未來版本規則集，不動現行）｜`draft-or-announcement`（僅追蹤，不改現行）｜`misread-or-false-alarm`（記誤判原因，維持原程式）｜`implementation-bug`（依已確認規格修程式）｜`insufficient-evidence`（暫緩變更，交叉查核）。
