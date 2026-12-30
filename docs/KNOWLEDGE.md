# KNOWLEDGE — `nz-familyboost`

## 🎯 願景、憲法與真人原話
- **Truth-First Constitution (`R274`)**: 沒有經過查核的真實知識規格，不開發；Oracle 必須獨立推導自一次官方法源（Income Tax Act 2007 Subpart MH 與 IRD 官方指南）。
- **100% 離線隱私優先**: 家庭所得與托兒費用屬私密資料，預設 `privacy.share: "none"`，僅在使用者主動勾選 `#shareIncludeScenarioBtn` 時才將情境參數附於 `#` hash 連結。

## 💡 給人看的技術真相與決策依據
- **2025-07-01 擴大新制 vs 舊制**: 紐西蘭 Budget 2025（*Income Tax (FamilyBoost) Amendment Act 2025*, 2025 No 50）自 2025-07-01 起將退稅率由 25% 調升至 **40%**、每戶每季上限由 NZ$975 調升至 **NZ$1,560**（NZ$120/週）、扣減率由 9.75c **調降至 7c**（而非調升至 8c），使歸零門檻由 NZ$45,000/季（NZ$180k/年）擴大至 **NZ$57,286/季**（約 NZ$229,144/年）。
- **s MH 5(2) 整元無條件捨去 & s MH 5(3) 扣減上限**: 超出 NZ$35,000 的季所得須先以 `FLOOR` 取整數元（complete dollars）再乘以 7c；故 NZ$57,285.99 仍保留 NZ$0.05 退稅，至 NZ$57,286.00 起依 `s MH 5(3)` 法定扣減鎖定為精確 **NZ$1,560.00**（非 NZ$1,560.02），實領 NZ$0.00。
- **每戶上限非每人上限**: NZ$1,560/季為整戶合併上限（不隨 2 胎或 3 胎倍增）。

## ⭐ 核心決策與踩坑解法
- **`calculator-kit` v1.1.0 共享護欄**: `calc.js` 直接呼叫 `CalculatorKit.assertPlainObjectKeys`、`parseStrictScenarioHash`、`resolveEvaluationDateStrict`、`formatMinorCurrencyBigInt`、`roundMajorNumberToMinorBigInt`，零手寫樣板且通過全部 BigInt 精度與邊界防護。

## 📥 近期收件區
- `2026-12-30`: 初版建置完成，待 Codex R1 獨立驗收與 GH 發布員首發上架。
