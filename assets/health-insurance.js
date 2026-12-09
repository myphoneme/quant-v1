// Phoneme Quant: Health tab. Plans, premiums and hospitals are SAMPLE data.
    (function () {
      // --- CATALOG DATA (Plain-language health plans & pincode hubs) ---
      const DEFAULT_MEMBERS = [
        { id: "self", label: "Self", defaultAge: 32, badge: "Primary", custom: false },
        { id: "spouse", label: "Spouse", defaultAge: 29, badge: "Floater", custom: false },
        { id: "son", label: "Son", defaultAge: 4, badge: "Child", custom: false },
        { id: "daughter", label: "Daughter", defaultAge: 6, badge: "Child", custom: false },
        { id: "father", label: "Father", defaultAge: 61, badge: "Parent", custom: false },
        { id: "mother", label: "Mother", defaultAge: 58, badge: "Parent", custom: false }
      ];

      const CONDITION_OPTIONS = [
        "Diabetes",
        "Hypertension",
        "Thyroid",
        "Asthma",
        "None"
      ];

      const SI_TIERS = [500000, 1000000, 1500000, 2500000, 5000000];

      const HEALTH_ADDONS = [
        {
          id: "consumables",
          name: "Consumables Cover Rider",
          tag: "Out-of-Pocket Shield",
          benefitSummary: "Covers non-payable items like PPE kits, gloves, syringes, surgical disposables, and registration charges during hospitalization.",
          extraAnnual10L: 1650,
          verdictNote: "Covers non-medical consumables so hospital bills stay closer to actual treatment costs."
        },
        {
          id: "claimBooster",
          name: "Super Bonus / Claim Booster",
          tag: "Cover Growth",
          benefitSummary: "Boosts cumulative bonus accumulation on renewal even if a claim is made, helping your cover stay ahead of medical inflation.",
          extraAnnual10L: 1450,
          verdictNote: "Accelerates bonus buildup alongside your existing base cover."
        },
        {
          id: "pedAccelerator",
          name: "PED Wait-Period Reduction",
          tag: "Faster Waiting Relief",
          benefitSummary: "Reduces waiting periods on declared pre-existing conditions (subject to insurer underwriting and product eligibility).",
          extraAnnual10L: 2200,
          verdictNote: "Shortens waiting timelines on eligible pre-existing conditions per policy terms."
        }
      ];

      // Internal NJ Insurance Brokers rate-card reference placeholder (kept off the frontend UI).
      // Replace/populate with exact insurer & product slab rates from NJ Insurance's official rate card.
      const NJ_INSURANCE_RATE_CARD = Object.freeze({
        broker: "NJ Insurance Brokers Private Limited",
        pospCertificate: "POSPN72044",
        // Map planId -> exact rate-card rule/slab when reconciled against NJ Insurance's rate card
        byPlanId: {}
      });

      const HEALTH_CATALOG = [
        {
          id: "niva-reassure",
          insurer: "Insurer A",
          plan: "Sample Plan A",
          baseAnnual10L: 13600,
          roomRentCap: "No Room Rent Cap (Any Room)",
          hasNoRoomRent: true,
          consumables: "Optional / Booster Add-on",
          hasConsumables: false,
          restoration: "Unlimited Forever Restoration",
          hasRestoration: true,
          pedWaiting: "3 Years PED (2 Yrs Specific)",
          csrBand: "Strong Claim Track Record",
          cashlessCount: 10400,
          verdicts: [
            { ok: true, text: "Unlimited restoration kicks in even for the same illness." },
            { ok: true, text: "No room rent restriction avoids proportional deductions." },
            { ok: false, text: "Check consumables rider if you want zero out-of-pocket deductions." }
          ]
        },
        {
          id: "hdfc-optima",
          insurer: "Insurer B",
          plan: "Sample Plan B",
          baseAnnual10L: 15900,
          roomRentCap: "No Room Rent Cap (Any Room)",
          hasNoRoomRent: true,
          consumables: "Built-in Non-Medical Cover",
          hasConsumables: true,
          restoration: "Unlimited 100% Restoration",
          hasRestoration: true,
          pedWaiting: "3 Years PED (30-Day Initial)",
          csrBand: "High Solvency & Cashless Reach",
          cashlessCount: 13200,
          verdicts: [
            { ok: true, text: "Doubles base sum insured from Day 1 automatically." },
            { ok: true, text: "Includes consumables protection without extra add-on friction." },
            { ok: false, text: "Higher starting premium than basic or capped plans." }
          ]
        },
        {
          id: "care-supreme",
          insurer: "Insurer C",
          plan: "Sample Plan C",
          baseAnnual10L: 12100,
          roomRentCap: "No Room Rent Cap",
          hasNoRoomRent: true,
          consumables: "Add-on / Plan Variant Dependent",
          hasConsumables: false,
          restoration: "Unlimited Automatic Recharge",
          hasRestoration: true,
          pedWaiting: "4 Years PED (2 Yrs Specific)",
          csrBand: "Wide Standalone Health Network",
          cashlessCount: 21000,
          verdicts: [
            { ok: true, text: "Competitive pricing with strong bonus accumulation potential." },
            { ok: true, text: "Large hospital network across metros and Tier-2/3 cities." },
            { ok: false, text: "4-year PED waiting period is longer than several peer plans." }
          ]
        },
        {
          id: "acko-platinum",
          insurer: "Insurer D",
          plan: "Sample Plan D",
          baseAnnual10L: 11400,
          roomRentCap: "No Room Rent Cap",
          hasNoRoomRent: true,
          consumables: "Included in Plan Scope",
          hasConsumables: true,
          restoration: "100% Restoration Included",
          hasRestoration: true,
          pedWaiting: "Standard Waiting Terms Apply",
          csrBand: "Digital-First Claim Workflow",
          cashlessCount: 11500,
          verdicts: [
            { ok: true, text: "Streamlined digital journey and transparent zero room-rent cap." },
            { ok: true, text: "Budget-friendly annual outflow for younger families." },
            { ok: false, text: "Verify specific hospital empanelment in your exact neighborhood." }
          ]
        }
      ];

      // --- APPLICATION STATE ---
      const state = {
        step: 1,
        memberCatalog: DEFAULT_MEMBERS.map((m) => ({ ...m })),
        selectedMembers: ["self", "spouse"],
        ages: {
          self: 32,
          spouse: 29,
          son: 4,
          daughter: 6,
          father: 61,
          mother: 58
        },
        pincode: "201305",
        conditions: ["None"],
        sumInsured: 1500000,
        tenure: 1,
        sortBy: "recommended",
        addons: {
          consumables: false,
          claimBooster: false,
          pedAccelerator: false
        },
        filters: {
          noRoomRent: false,
          consumables: false,
          restoration: false
        },
        compareIds: ["niva-reassure", "hdfc-optima"]
      };

      // --- DOM REFERENCES ---
      const views = {
        1: document.getElementById("view-step-1"),
        2: document.getElementById("view-step-2")
      };

      const stepPills = {
        1: document.getElementById("step-pill-1"),
        2: document.getElementById("step-pill-2")
      };

      const funnelHeading = document.getElementById("funnel-heading");
      const profileSummaryPills = document.getElementById("profile-summary-pills");
      const statusBanner = document.getElementById("status-banner");
      const statusBannerText = document.getElementById("status-banner-text");

      // --- HELPERS ---
      function formatINR(amount) {
        return "Rs " + Math.round(amount).toLocaleString("en-IN");
      }

      function formatLakhsOrCrores(val) {
        if (val >= 10000000) {
          return (val / 10000000).toFixed(val % 10000000 === 0 ? 0 : 1) + " Cr";
        }
        return Math.round(val / 100000) + " Lakh";
      }

      function showToast(message) {
        statusBannerText.textContent = message;
        statusBanner.classList.remove("hidden");
      }

      function getMemberById(id) {
        return state.memberCatalog.find((m) => m.id === id);
      }

      function getRegionHub(pin) {
        const clean = (pin || "").replace(/\D/g, "");
        if (/^(110|201|122|202)/.test(clean)) {
          return {
            name: "Delhi NCR / Noida & Greater Noida Hub",
            metroMultiplier: 1.08,
            hospitals: [
              { name: "Sample Hospital 1", area: "Sample area", dist: "2.4 km" },
              { name: "Sample Hospital 2", area: "Sample area", dist: "5.1 km" },
              { name: "Sample Hospital 3", area: "Sample area", dist: "7.8 km" },
              { name: "Sample Hospital 4", area: "Sample area", dist: "11.2 km" }
            ]
          };
        }
        if (/^(400|401|411)/.test(clean)) {
          return {
            name: "Mumbai / Pune Metro Hub",
            metroMultiplier: 1.12,
            hospitals: [
              { name: "Sample Hospital 5", area: "Sample area", dist: "3.2 km" },
              { name: "Sample Hospital 6", area: "Sample area", dist: "5.6 km" },
              { name: "Sample Hospital 7", area: "Sample area", dist: "4.8 km" }
            ]
          };
        }
        return {
          name: "Regional Tier-1 / Tier-2 Care Hub",
          metroMultiplier: 0.96,
          hospitals: [
            { name: "Sample Hospital 8", area: "Sample area", dist: "2.0 km" },
            { name: "Sample Hospital 9", area: "Sample area", dist: "4.1 km" },
            { name: "Sample Hospital 10", area: "Sample area", dist: "6.3 km" }
          ]
        };
      }

      function computeRecommendedSI() {
        const hasSenior = state.selectedMembers.some((id) => (state.ages[id] || 0) >= 60);
        const memberCount = Math.max(1, state.selectedMembers.length);
        const hub = getRegionHub(state.pincode);
        let base = 1000000;
        if (memberCount >= 3 || hub.metroMultiplier > 1.05) base = 1500000;
        if (hasSenior && memberCount >= 3) base = 2500000;
        return base;
      }

      // Evaluates indicative POSP / NJ Insurance product scope & rate factors for the current intake
      function evaluateNJProductContext() {
        const activeAges = state.selectedMembers.map((id) => Number(state.ages[id]) || 30);
        const maxAge = activeAges.length ? Math.max(...activeAges) : 30;
        const memberCount = Math.max(1, state.selectedMembers.length);
        const hub = getRegionHub(state.pincode);
        const recommendedSI = computeRecommendedSI();

        const countFactor = 1 + Math.max(0, memberCount - 1) * 0.42;
        const ageFactor = maxAge >= 60 ? 1.85 : maxAge >= 45 ? 1.38 : maxAge >= 35 ? 1.12 : 1.0;
        const condFactor =
          state.conditions.length && !state.conditions.includes("None") ? 1.1 : 1.0;
        const combinedFactor = Number((countFactor * ageFactor * hub.metroMultiplier * condFactor).toFixed(2));

        // Plain-language scope note for POSP (POSPN72044) vs. broker/insurer product rules
        let scopeBadge = "Standard POSP Eligible";
        let scopeNote =
          "Plain-vanilla health covers within IRDAI POS guidelines can be processed via POSP (POSPN72044); higher Sum Insured or complex underwriting may route through NJ Insurance Brokers Pvt Ltd.";

        if (recommendedSI > 2500000 || maxAge >= 65) {
          scopeBadge = "Verify Insurer / POS Limit";
          scopeNote =
            "Higher Sum Insured (>₹25L) or senior age bands often trigger stricter insurer underwriting, co-pay/room-rent clauses, or non-POS product rules—confirm exact slab on the insurer's approved sheet.";
        } else if (maxAge >= 45) {
          scopeBadge = "Pre-Policy Check Possible";
          scopeNote =
            "Members aged 45+ may require medical screening or specific waiting/co-pay terms depending on the insurer plan mapped under NJ Insurance Brokers Pvt Ltd.";
        }

        return {
          combinedFactor,
          scopeBadge,
          scopeNote,
          recommendedSI
        };
      }

      function computePlanPricing(plan) {
        const hub = getRegionHub(state.pincode);
        const activeAges = state.selectedMembers.map((id) => Number(state.ages[id]) || 30);
        const maxAge = activeAges.length ? Math.max(...activeAges) : 30;
        const countFactor = 1 + Math.max(0, state.selectedMembers.length - 1) * 0.42;
        const ageFactor = maxAge >= 60 ? 1.85 : maxAge >= 45 ? 1.38 : maxAge >= 35 ? 1.12 : 1.0;
        const siFactor = Math.pow(state.sumInsured / 1000000, 0.58);
        const condFactor =
          state.conditions.length && !state.conditions.includes("None") ? 1.1 : 1.0;

        const selectedAddonDefs = HEALTH_ADDONS.filter((a) => Boolean(state.addons[a.id]));
        const addonAnnualBase = selectedAddonDefs.reduce(
          (sum, addon) => sum + addon.extraAnnual10L * siFactor,
          0
        );

        const tenureDiscount = state.tenure === 3 ? 0.9 : state.tenure === 2 ? 0.95 : 1.0;
        const annualBase =
          (plan.baseAnnual10L * siFactor + addonAnnualBase) *
          countFactor *
          ageFactor *
          hub.metroMultiplier *
          condFactor;
        const netTotal = Math.round(annualBase * state.tenure * tenureDiscount);
        const gstTotal = Math.round(netTotal * 0.18);
        const grossTotal = netTotal + gstTotal;
        const monthlyApprox = Math.round(grossTotal / (12 * state.tenure));

        return {
          netTotal,
          gstTotal,
          grossTotal,
          monthlyApprox,
          selectedAddons: selectedAddonDefs
        };
      }

      // Internal back-office payout resolver (never rendered on the frontend UI).
      // Matches NJ Insurance rate-card rules once populated in NJ_INSURANCE_RATE_CARD.byPlanId.
      function resolveNJRateCardPayout(plan, pricing) {
        const rule = NJ_INSURANCE_RATE_CARD.byPlanId[plan.id];
        if (!rule) return null;
        if (typeof rule.resolver === "function") {
          return rule.resolver({ plan, pricing, state: { ...state } });
        }
        if (typeof rule.ratePct === "number") {
          const basis = rule.basis === "gross" ? pricing.grossTotal : pricing.netTotal;
          return Math.round(basis * (rule.ratePct / 100));
        }
        return null;
      }

      // --- RENDER FUNCTIONS ---
      function renderTopSummary() {
        const headings = {
          1: "Select members, enter ages & pincode on one screen",
          2: "Compare curated health plans & cashless fit"
        };
        funnelHeading.textContent = headings[state.step];

        Object.entries(stepPills).forEach(([stepNum, el]) => {
          const num = Number(stepNum);
          if (num === state.step) {
            el.className = "step-pill text-left p-2.5 rounded-xl border border-orange-500 bg-orange-50 text-orange-950 transition";
          } else if (num < state.step) {
            el.className = "step-pill text-left p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-50 transition";
          } else {
            el.className = "step-pill text-left p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 transition";
          }
        });

        const memberLabels = state.selectedMembers
          .map((id) => {
            const opt = getMemberById(id);
            return opt ? `${opt.label} (${state.ages[id]})` : id;
          })
          .join(", ");

        profileSummaryPills.innerHTML = `
          <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium">${memberLabels || "None"}</span>
          <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium">PIN: ${state.pincode || "201305"}</span>
          <span class="px-2.5 py-1 rounded-full bg-orange-50 text-orange-800 font-semibold">Cover: ${formatLakhsOrCrores(state.sumInsured)}</span>
        `;
      }

      function renderMemberAges() {
        const agesContainer = document.getElementById("member-ages-container");
        agesContainer.innerHTML = "";

        state.selectedMembers.forEach((id) => {
          const opt = getMemberById(id);
          if (!opt) return;
          const card = document.createElement("div");
          card.className = "p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3";
          card.innerHTML = `
            <div>
              <div class="text-sm font-bold text-slate-900">${opt.label}</div>
              <div class="text-xs text-slate-500">Age in completed years</div>
            </div>
            <input
              type="number"
              min="1"
              max="95"
              value="${state.ages[id]}"
              data-member-age="${id}"
              class="w-20 px-3 py-2 bg-white border border-slate-300 rounded-xl text-center font-bold text-sm text-slate-900 focus:ring-2 focus:ring-orange-500 outline-none"
            />
          `;
          const input = card.querySelector("input");
          input.addEventListener("change", (e) => {
            const val = Math.max(1, Math.min(95, Number(e.target.value) || opt.defaultAge));
            state.ages[id] = val;
            e.target.value = val;
            updateRecommendedCoverBox();
            renderTopSummary();
          });
          agesContainer.appendChild(card);
        });
      }

      function renderStep1() {
        const grid = document.getElementById("member-tiles-grid");
        grid.innerHTML = "";

        state.memberCatalog.forEach((opt) => {
          const isSelected = state.selectedMembers.includes(opt.id);
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `p-4 rounded-2xl border text-left transition flex flex-col justify-between gap-2 ${
            isSelected
              ? "border-[#FF6B27] bg-orange-50/70 ring-2 ring-orange-500/25"
              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
          }`;
          btn.innerHTML = `
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-bold text-slate-900">${opt.label}</span>
              <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                isSelected ? "bg-[#FF6B27] text-white" : "bg-slate-100 text-slate-600"
              }">${isSelected ? "Selected" : opt.badge}</span>
            </div>
            <span class="text-xs text-slate-500">Age: ${state.ages[opt.id] ?? opt.defaultAge} yrs</span>
          `;
          btn.addEventListener("click", () => {
            if (isSelected) {
              if (state.selectedMembers.length === 1) {
                showToast("At least one family member must remain selected.");
                return;
              }
              state.selectedMembers = state.selectedMembers.filter((id) => id !== opt.id);
            } else {
              if (state.ages[opt.id] == null) {
                state.ages[opt.id] = opt.defaultAge;
              }
              state.selectedMembers = [...state.selectedMembers, opt.id];
            }
            renderStep1();
            renderTopSummary();
          });
          grid.appendChild(btn);
        });

        const names = state.selectedMembers
          .map((id) => getMemberById(id)?.label)
          .filter(Boolean)
          .join(", ");
        document.getElementById("selected-members-preview").textContent = names || "None";

        renderMemberAges();

        const pinInput = document.getElementById("input-pincode");
        pinInput.value = state.pincode;

        const condContainer = document.getElementById("conditions-container");
        condContainer.innerHTML = "";
        CONDITION_OPTIONS.forEach((cond) => {
          const active = state.conditions.includes(cond);
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = `px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
            active
              ? "bg-[#0F172A] text-white border-[#0F172A]"
              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
          }`;
          chip.textContent = cond;
          chip.addEventListener("click", () => {
            if (cond === "None") {
              state.conditions = ["None"];
            } else {
              const withoutNone = state.conditions.filter((c) => c !== "None");
              if (withoutNone.includes(cond)) {
                const next = withoutNone.filter((c) => c !== cond);
                state.conditions = next.length ? next : ["None"];
              } else {
                state.conditions = [...withoutNone, cond];
              }
            }
            renderStep1();
          });
          condContainer.appendChild(chip);
        });

        updateRecommendedCoverBox();
      }

      function updateRecommendedCoverBox() {
        const hub = getRegionHub(state.pincode);
        document.getElementById("pincode-hub-label").textContent = `Detected Hub: ${hub.name}`;
        const rec = computeRecommendedSI();
        document.getElementById("recommended-si-display").textContent = `${formatINR(rec)} (${formatLakhsOrCrores(rec)})`;

        const njCtx = evaluateNJProductContext();
        document.getElementById("nj-posp-scope-badge").textContent = njCtx.scopeBadge;
        document.getElementById("nj-posp-scope-note").textContent = njCtx.scopeNote;
        document.getElementById("nj-rate-multiplier-display").textContent = `${njCtx.combinedFactor.toFixed(2)}x`;
      }

      function renderStep2() {
        document.getElementById("hospital-btn-pin").textContent = state.pincode || "201305";

        // Render Health Policy Add-ons & Benefit Cards
        const addonsContainer = document.getElementById("health-addons-container");
        addonsContainer.innerHTML = "";
        const selectedAddonCount = HEALTH_ADDONS.filter((a) => state.addons[a.id]).length;
        document.getElementById("active-addons-count").textContent =
          selectedAddonCount === 0
            ? "0 Add-ons Selected"
            : `${selectedAddonCount} Add-on${selectedAddonCount > 1 ? "s" : ""} Selected`;

        HEALTH_ADDONS.forEach((addon) => {
          const isChecked = Boolean(state.addons[addon.id]);
          const card = document.createElement("div");
          card.className = `p-3.5 rounded-xl border transition flex flex-col justify-between gap-2.5 ${
            isChecked
              ? "border-[#FF6B27] bg-orange-50/70 ring-1 ring-orange-500/30"
              : "border-slate-200 bg-slate-50/70 hover:bg-white"
          }`;
          card.innerHTML = `
            <div class="space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <label class="inline-flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    data-addon-id="${addon.id}"
                    ${isChecked ? "checked" : ""}
                    class="mt-0.5 rounded accent-[#FF6B27]"
                  />
                  <span class="text-xs font-bold text-slate-900 leading-snug">${addon.name}</span>
                </label>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                  isChecked ? "bg-[#FF6B27] text-white" : "bg-white border border-slate-200 text-slate-600"
                }">${addon.tag}</span>
              </div>
              <p class="text-[11px] text-slate-600 leading-relaxed pl-5">
                <strong>Benefit:</strong> ${addon.benefitSummary}
              </p>
            </div>
            <div class="pl-5 text-[10px] text-orange-800 font-medium">
              Same ${formatLakhsOrCrores(state.sumInsured)} Base Cover • Rider terms per insurer
            </div>
          `;

          card.querySelector("[data-addon-id]")?.addEventListener("change", (e) => {
            state.addons[addon.id] = e.target.checked;
            renderStep2();
          });

          addonsContainer.appendChild(card);
        });

        // Render Sum Insured pills
        const siContainer = document.getElementById("si-pills-container");
        siContainer.innerHTML = "";
        SI_TIERS.forEach((amt) => {
          const active = state.sumInsured === amt;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
            active
              ? "bg-[#FF6B27] text-white border-[#FF6B27]"
              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
          }`;
          btn.textContent = formatLakhsOrCrores(amt);
          btn.addEventListener("click", () => {
            state.sumInsured = amt;
            renderTopSummary();
            renderStep2();
          });
          siContainer.appendChild(btn);
        });

        // Filter chip active styles
        const chipMap = [
          ["filter-no-room-rent", state.filters.noRoomRent],
          ["filter-consumables", state.filters.consumables],
          ["filter-restoration", state.filters.restoration]
        ];
        chipMap.forEach(([id, isOn]) => {
          const el = document.getElementById(id);
          el.className = `filter-chip px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
            isOn
              ? "border-orange-600 bg-orange-50 text-orange-900"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`;
        });

        // Filter and sort catalog
        let filtered = HEALTH_CATALOG.filter((plan) => {
          if (state.filters.noRoomRent && !plan.hasNoRoomRent) return false;
          if (state.filters.consumables && !plan.hasConsumables) return false;
          if (state.filters.restoration && !plan.hasRestoration) return false;
          return true;
        });

        const enriched = filtered.map((plan) => ({
          plan,
          pricing: computePlanPricing(plan)
        }));

        if (state.sortBy === "price_low") {
          enriched.sort((a, b) => a.pricing.grossTotal - b.pricing.grossTotal);
        } else if (state.sortBy === "hospitals_high") {
          enriched.sort((a, b) => b.plan.cashlessCount - a.plan.cashlessCount);
        }

        const grid = document.getElementById("plans-grid");
        grid.innerHTML = "";

        if (!enriched.length) {
          grid.innerHTML = `
            <div class="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <p class="text-sm font-semibold text-slate-800">No plans match all active filter combinations.</p>
              <button id="btn-reset-filters" type="button" class="px-4 py-2 rounded-xl bg-[#FF6B27] text-white text-xs font-semibold">
                Reset Feature Filters
              </button>
            </div>
          `;
          document.getElementById("btn-reset-filters")?.addEventListener("click", () => {
            state.filters = { noRoomRent: false, consumables: false, restoration: false };
            renderStep2();
          });
          renderCompareTray();
          return;
        }

        enriched.forEach(({ plan, pricing }) => {
          const isCompared = state.compareIds.includes(plan.id);
          const card = document.createElement("article");
          card.className = "bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4";

          const baseVerdicts = [...plan.verdicts];
          if (plan.id === "niva-reassure" && state.addons.consumables) {
            baseVerdicts[2] = {
              ok: true,
              text: "Consumables Cover Rider selected to help cover non-medical hospital items."
            };
          }
          if (plan.id === "care-supreme" && state.addons.pedAccelerator) {
            baseVerdicts[2] = {
              ok: true,
              text: "PED Wait-Period Reduction rider added to help shorten waiting terms (subject to insurer rules)."
            };
          }
          pricing.selectedAddons.forEach((addon) => {
            baseVerdicts.push({
              ok: true,
              text: `${addon.name}: ${addon.verdictNote}`
            });
          });

          const verdictsHtml = baseVerdicts
            .map(
              (v) => `
              <li class="flex items-start gap-2 text-xs text-slate-700">
                <span class="font-bold shrink-0 ${v.ok ? "text-emerald-600" : "text-amber-600"}">${v.ok ? "[+]" : "[!]"}</span>
                <span>${v.text}</span>
              </li>
            `
            )
            .join("");

          const addonsPillHtml = pricing.selectedAddons.length
            ? `<div class="flex flex-wrap gap-1.5">
                ${pricing.selectedAddons
                  .map(
                    (a) => `<span class="px-2 py-0.5 rounded-md bg-orange-50 border border-orange-200 text-orange-900 text-[10px] font-semibold">+ ${a.name}</span>`
                  )
                  .join("")}
               </div>`
            : `<div class="text-[11px] text-slate-500">Base cover only (${formatLakhsOrCrores(state.sumInsured)})</div>`;

          card.innerHTML = `
            <div class="space-y-4">
              <div class="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <span class="text-[11px] font-bold uppercase tracking-wider text-orange-700">${plan.insurer}</span>
                  <h3 class="text-base font-bold text-slate-900">${plan.plan}</h3>
                  <p class="text-[11px] text-slate-500 mt-0.5">${plan.csrBand} • ${plan.cashlessCount.toLocaleString("en-IN")}+ Hospitals</p>
                </div>
                <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 text-xs font-extrabold tabular-nums shrink-0">
                  ${formatLakhsOrCrores(state.sumInsured)}
                </span>
              </div>

              ${addonsPillHtml}

              <div class="grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                <div>
                  <span class="text-[10px] uppercase text-slate-400 font-bold block">Room Rent</span>
                  <span class="font-semibold text-slate-800">${plan.hasNoRoomRent ? "No Cap" : plan.roomRentCap}</span>
                </div>
                <div>
                  <span class="text-[10px] uppercase text-slate-400 font-bold block">Restoration</span>
                  <span class="font-semibold text-slate-800">${plan.hasRestoration ? "Unlimited" : plan.restoration}</span>
                </div>
                <div class="col-span-2 pt-1 border-t border-slate-200/70">
                  <span class="text-[10px] uppercase text-slate-400 font-bold block">Waiting Period Note</span>
                  <span class="font-medium text-slate-700">${plan.pedWaiting}</span>
                </div>
              </div>

              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Phoneme Quant Plain Verdict
                </div>
                <ul class="space-y-1.5">${verdictsHtml}</ul>
              </div>
            </div>

            <div class="pt-4 border-t border-slate-100 space-y-3">
              <div class="flex items-baseline justify-between gap-2">
                <div>
                  <div class="text-2xl font-extrabold text-slate-900 tabular-nums">
                    ${formatINR(pricing.monthlyApprox)}<span class="text-xs font-normal text-slate-500">/mo approx</span>
                  </div>
                  <div class="text-[11px] text-slate-500 tabular-nums">
                    Total (${state.tenure} yr incl. 18% GST): <strong>${formatINR(pricing.grossTotal)}</strong>
                  </div>
                </div>
                <label class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" data-compare-id="${plan.id}" ${isCompared ? "checked" : ""} class="rounded accent-orange-600" />
                  <span>Compare</span>
                </label>
              </div>

              <div class="flex gap-2">
                <button
                  type="button"
                  data-share-id="${plan.id}"
                  class="px-3.5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 transition"
                >
                  Share
                </button>
                <button
                  type="button"
                  data-select-id="${plan.id}"
                  class="bubble-btn flex-1 py-2.5 px-4 rounded-xl bg-[#FF6B27] hover:bg-[#E0551A] text-white text-xs font-semibold transition"
                >
                  Proceed via Principal
                </button>
              </div>
            </div>
          `;

          card.querySelector("[data-compare-id]")?.addEventListener("change", (e) => {
            const pid = e.target.getAttribute("data-compare-id");
            if (e.target.checked) {
              if (state.compareIds.length >= 3) {
                e.target.checked = false;
                showToast("You can compare up to 3 health plans side by side.");
                return;
              }
              state.compareIds = [...state.compareIds, pid];
            } else {
              state.compareIds = state.compareIds.filter((x) => x !== pid);
            }
            renderCompareTray();
          });

          card.querySelector("[data-share-id]")?.addEventListener("click", () => {
            openQuoteModal(plan, pricing, false);
          });

          card.querySelector("[data-select-id]")?.addEventListener("click", () => {
            openQuoteModal(plan, pricing, true);
          });

          grid.appendChild(card);
        });

        renderCompareTray();
      }

      function renderCompareTray() {
        const tray = document.getElementById("compare-tray");
        const container = document.getElementById("compare-matrix-content");
        const selectedPlans = HEALTH_CATALOG.filter((p) => state.compareIds.includes(p.id));

        if (selectedPlans.length < 2) {
          tray.classList.add("hidden");
          return;
        }

        tray.classList.remove("hidden");

        const headers = selectedPlans
          .map((p) => `<th class="py-2 px-3 text-left font-bold text-orange-300 border-b border-white/10">${p.insurer} — ${p.plan}</th>`)
          .join("");

        const rows = [
          {
            label: `Total (${state.tenure} Yr Incl. GST)`,
            vals: selectedPlans.map((p) => `<span class="font-extrabold tabular-nums">${formatINR(computePlanPricing(p).grossTotal)}</span>`)
          },
          {
            label: "Room Rent Rule",
            vals: selectedPlans.map((p) => p.roomRentCap)
          },
          {
            label: "Restoration Benefit",
            vals: selectedPlans.map((p) => p.restoration)
          },
          {
            label: "Consumables",
            vals: selectedPlans.map((p) =>
              state.addons.consumables ? "Added via Rider (Per Terms)" : p.consumables
            )
          },
          {
            label: "Selected Add-ons",
            vals: selectedPlans.map((p) => {
              const pr = computePlanPricing(p);
              return pr.selectedAddons.length
                ? pr.selectedAddons.map((a) => a.name).join(", ")
                : "None (Base Cover Only)";
            })
          },
          {
            label: "PED Waiting Period",
            vals: selectedPlans.map((p) => p.pedWaiting)
          }
        ];

        const bodyRows = rows
          .map(
            (r) => `
            <tr class="border-b border-white/10 text-xs">
              <td class="py-2.5 px-3 font-semibold text-slate-300 whitespace-nowrap">${r.label}</td>
              ${r.vals.map((v) => `<td class="py-2.5 px-3 text-white">${v}</td>`).join("")}
            </tr>
          `
          )
          .join("");

        container.innerHTML = `
          <table class="w-full border-collapse">
            <thead>
              <tr class="text-xs">
                <th class="py-2 px-3 text-left text-slate-400 border-b border-white/10">Feature</th>
                ${headers}
              </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        `;
      }

      function openHospitalModal() {
        const pin = state.pincode || "201305";
        const hub = getRegionHub(pin);
        document.getElementById("modal-pin-display").textContent = pin;
        document.getElementById("modal-hub-subtitle").textContent = hub.name;

        const listEl = document.getElementById("hospital-list-container");
        listEl.innerHTML = hub.hospitals
          .map(
            (h) => `
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div class="font-bold text-slate-900">${h.name}</div>
                <div class="text-slate-500">${h.area}</div>
              </div>
              <span class="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-800 font-bold shrink-0">${h.dist}</span>
            </div>
          `
          )
          .join("");

        document.getElementById("hospital-modal").classList.remove("hidden");
      }

      function openQuoteModal(plan, pricing, isProceed) {
        const membersText = state.selectedMembers
          .map((id) => {
            const opt = getMemberById(id);
            return `${opt ? opt.label : id} (${state.ages[id]}y)`;
          })
          .join(", ");

        const addonsText = pricing.selectedAddons.length
          ? pricing.selectedAddons.map((a) => a.name).join(", ")
          : "None";

        const summary = [
          `PHONEME QUANT — Health Insurance Summary`,
          `SAMPLE ONLY - illustrative figures, not a quote or offer`,
          `Tagline: "Ur Money. Ur Rules."`,
          `----------------------------------------`,
          `Plan: ${plan.insurer} — ${plan.plan}`,
          `Members: ${membersText}`,
          `Pincode: ${state.pincode || "201305"}`,
          `Sum Insured: ${formatLakhsOrCrores(state.sumInsured)} (${formatINR(state.sumInsured)})`,
          `Add-ons: ${addonsText}`,
          `Tenure: ${state.tenure} Year(s)`,
          `Approx Monthly: ${formatINR(pricing.monthlyApprox)}/mo`,
          `Total Payable (incl. 18% GST): ${formatINR(pricing.grossTotal)}`,
          `----------------------------------------`,
          `Distributed via NJ Insurance Brokers Pvt Ltd (Cert: POSPN72044)`,
          `Support Desk: +91 85270 95766 | phonemequant@gmail.com`
        ].join("\n");

        document.getElementById("quote-modal-title").textContent = isProceed
          ? `Proposal & Assistance — ${plan.insurer}`
          : `Share Health Quote — ${plan.plan}`;
        document.getElementById("quote-summary-box").textContent = summary;
        document.getElementById("btn-whatsapp-link").href =
          `https://wa.me/918527095766?text=${encodeURIComponent(summary)}`;
        document.getElementById("quote-modal").classList.remove("hidden");
      }

      function goToStep(stepNum) {
        state.step = stepNum;
        Object.entries(views).forEach(([k, el]) => {
          el.classList.toggle("hidden", Number(k) !== stepNum);
        });
        renderTopSummary();
        if (stepNum === 1) renderStep1();
        if (stepNum === 2) renderStep2();
      }

      // --- EVENT LISTENERS ---
      stepPills[1].addEventListener("click", () => goToStep(1));
      stepPills[2].addEventListener("click", () => goToStep(2));

      const addMemberPanel = document.getElementById("add-member-panel");
      document.getElementById("btn-add-extra-member").addEventListener("click", () => {
        addMemberPanel.classList.toggle("hidden");
      });
      document.getElementById("btn-cancel-add-member").addEventListener("click", () => {
        addMemberPanel.classList.add("hidden");
      });
      document.getElementById("btn-confirm-add-member").addEventListener("click", () => {
        const relationSelect = document.getElementById("new-member-relation");
        const ageInput = document.getElementById("new-member-age");
        const baseLabel = relationSelect.value;
        const cleanAge = Math.max(1, Math.min(95, Number(ageInput.value) || 10));

        // Ensure unique ID & label if user adds multiple custom members
        const slugBase = baseLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        let uniqueId = slugBase;
        let uniqueLabel = baseLabel;
        let counter = 2;
        while (state.memberCatalog.some((m) => m.id === uniqueId || m.label === uniqueLabel)) {
          uniqueId = `${slugBase}-${counter}`;
          uniqueLabel = `${baseLabel} (${counter})`;
          counter += 1;
        }

        state.memberCatalog.push({
          id: uniqueId,
          label: uniqueLabel,
          defaultAge: cleanAge,
          badge: "Added",
          custom: true
        });
        state.ages[uniqueId] = cleanAge;
        state.selectedMembers.push(uniqueId);

        addMemberPanel.classList.add("hidden");
        renderStep1();
        renderTopSummary();
        showToast(`Added ${uniqueLabel} (Age ${cleanAge}) to your policy intake.`);
      });

      document.getElementById("btn-check-pincode").addEventListener("click", () => {
        const val = document.getElementById("input-pincode").value.replace(/\D/g, "").slice(0, 6);
        if (val.length !== 6) {
          showToast("Please enter a valid 6-digit Indian pincode (e.g., 201305).");
          return;
        }
        state.pincode = val;
        updateRecommendedCoverBox();
        renderTopSummary();
        showToast(`Pincode ${val} updated. Recommended cover adjusted for regional care costs.`);
      });

      document.getElementById("input-pincode").addEventListener("change", (e) => {
        const val = e.target.value.replace(/\D/g, "").slice(0, 6);
        if (val.length === 6) {
          state.pincode = val;
          updateRecommendedCoverBox();
          renderTopSummary();
        }
      });

      document.getElementById("btn-to-step-2").addEventListener("click", () => {
        const rawPin = document.getElementById("input-pincode").value.replace(/\D/g, "").slice(0, 6);
        if (rawPin.length === 6) state.pincode = rawPin;
        state.sumInsured = computeRecommendedSI();
        goToStep(2);
      });

      document.getElementById("select-tenure").addEventListener("change", (e) => {
        state.tenure = Number(e.target.value);
        renderStep2();
      });

      document.getElementById("select-sort").addEventListener("change", (e) => {
        state.sortBy = e.target.value;
        renderStep2();
      });

      document.getElementById("filter-no-room-rent").addEventListener("click", () => {
        state.filters.noRoomRent = !state.filters.noRoomRent;
        renderStep2();
      });

      document.getElementById("filter-consumables").addEventListener("click", () => {
        state.filters.consumables = !state.filters.consumables;
        renderStep2();
      });

      document.getElementById("filter-restoration").addEventListener("click", () => {
        state.filters.restoration = !state.filters.restoration;
        renderStep2();
      });

      document.getElementById("btn-open-hospital-modal").addEventListener("click", openHospitalModal);
      document.getElementById("btn-close-hospital-modal").addEventListener("click", () => {
        document.getElementById("hospital-modal").classList.add("hidden");
      });

      document.getElementById("btn-close-quote-modal").addEventListener("click", () => {
        document.getElementById("quote-modal").classList.add("hidden");
      });

      document.getElementById("btn-copy-quote").addEventListener("click", () => {
        const text = document.getElementById("quote-summary-box").textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            () => showToast("Health quote summary copied to clipboard."),
            () => showToast("Summary ready—select and copy from the box above.")
          );
        } else {
          showToast("Summary ready—select and copy from the box above.");
        }
      });

      document.getElementById("btn-clear-compare").addEventListener("click", () => {
        state.compareIds = [];
        renderStep2();
      });

      document.getElementById("btn-restart-flow").addEventListener("click", () => goToStep(1));
      document.getElementById("status-banner-close").addEventListener("click", () => {
        statusBanner.classList.add("hidden");
      });

      // --- INITIALIZE ---
      goToStep(1);
    })();
  
