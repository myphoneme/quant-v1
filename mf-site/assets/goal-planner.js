// Goal Planner — client-side only. No data leaves the browser.
// The projection is a deterministic illustration, not a forecast or advice.
(function () {
  "use strict";

  var CATALOG_URL = "assets/mf-catalog.json";
  var DEFAULT_SCHEMES = {
    core: "Parag Parikh Flexi Cap Fund",
    index: "UTI Nifty 50 Index Fund",
    growth: "Nippon India Small Cap Fund",
    hybrid: "HDFC Balanced Advantage Fund",
    debt: "SBI Corporate Bond Fund",
    gold: "Axis Gold Fund"
  };

  var RISK_LEVELS = [
    { key: "conservative", label: "Conservative", equity: 30, hybrid: 20, debt: 45, gold: 5, description: "A debt-oriented mix for capital stability and a shorter horizon." },
    { key: "moderate", label: "Moderate", equity: 50, hybrid: 20, debt: 25, gold: 5, description: "A balanced mix with a meaningful debt cushion." },
    { key: "aggressive", label: "Aggressive", equity: 70, hybrid: 15, debt: 10, gold: 5, description: "An equity-led mix for a longer horizon with more tolerance for volatility." },
    { key: "very-aggressive", label: "Very Aggressive", equity: 90, hybrid: 5, debt: 5, gold: 0, description: "A high-equity mix for a long horizon; expect larger swings." }
  ];

  var SLEEVES = [
    { key: "core", label: "Core equity", categoryLabel: "Flexi Cap", defaultName: DEFAULT_SCHEMES.core,
      filter: function (s) { return s.category === "Flexi Cap"; }, share: function (a) { return a.equity * 0.55; } },
    { key: "index", label: "Nifty 50 index", categoryLabel: "Nifty 50 index funds", defaultName: DEFAULT_SCHEMES.index,
      filter: function (s) { return s.category === "Index" && /nifty 50/i.test(s.name); }, share: function (a) { return a.equity * 0.20; } },
    { key: "growth", label: "Growth equity", categoryLabel: "Small Cap", defaultName: DEFAULT_SCHEMES.growth,
      filter: function (s) { return s.category === "Small Cap"; }, share: function (a) { return a.equity * 0.25; } },
    { key: "hybrid", label: "Hybrid", categoryLabel: "Balanced Advantage", defaultName: DEFAULT_SCHEMES.hybrid,
      filter: function (s) { return s.category === "Balanced Advantage"; }, share: function (a) { return a.hybrid; } },
    { key: "debt", label: "Debt", categoryLabel: "Corporate Bond", defaultName: DEFAULT_SCHEMES.debt,
      filter: function (s) { return s.category === "Corporate Bond"; }, share: function (a) { return a.debt; } },
    { key: "gold", label: "Gold", categoryLabel: "Gold fund of funds", defaultName: DEFAULT_SCHEMES.gold,
      filter: function (s) { return s.group === "Fund of Funds" && /gold/i.test(s.name); }, share: function (a) { return a.gold; } }
  ];

  var GOAL_DEFAULTS = {
    wealth: { target: 10000000, targetToday: false, years: 10, existing: 0, currentSip: 0, expectedReturn: 10, stepUp: 5, inflation: 6 },
    aum: { target: 50000000, targetToday: false, years: 15, existing: 0, currentSip: 0, expectedReturn: 10, stepUp: 5, inflation: 6 },
    education: { target: 5000000, targetToday: true, years: 15, existing: 0, currentSip: 0, expectedReturn: 10, stepUp: 5, inflation: 8 },
    home: { target: 10000000, targetToday: true, years: 7, existing: 0, currentSip: 0, expectedReturn: 9, stepUp: 5, inflation: 6 },
    emergency: { target: 500000, targetToday: true, years: 2, existing: 0, currentSip: 0, expectedReturn: 6, stepUp: 0, inflation: 6 },
    retirement: { currentAge: 35, retirementAge: 60, lifeExpectancy: 85, currentExpense: 50000, postReturn: 7, existing: 0, currentSip: 0, expectedReturn: 10, stepUp: 5, inflation: 6 }
  };

  var GOAL_LABELS = {
    wealth: "Wealth target",
    retirement: "Retirement corpus",
    aum: "Target AUM",
    education: "Education corpus",
    home: "Home corpus",
    emergency: "Emergency corpus"
  };

  var state = {
    goal: "wealth",
    target: 10000000,
    targetToday: false,
    years: 10,
    existing: 0,
    currentSip: 0,
    expectedReturn: 10,
    stepUp: 5,
    inflation: 6,
    currentAge: 35,
    retirementAge: 60,
    lifeExpectancy: 85,
    currentExpense: 50000,
    postReturn: 7,
    riskCategory: "moderate",
    selectedSchemes: {}
  };

  var catalog = [];
  var schemeByCode = {};
  var els = {};
  var yearNow = new Date().getFullYear();

  function $(id) { return document.getElementById(id); }
  function num(value, fallback) {
    var n = parseFloat(value);
    return isFinite(n) ? n : fallback;
  }
  function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function fmtINR(value) {
    var n = Number(value) || 0;
    var sign = n < 0 ? "-" : "";
    return sign + "₹" + Math.round(Math.abs(n)).toLocaleString("en-IN");
  }
  function fmtShort(value) {
    var n = Number(value) || 0;
    if (n >= 10000000) return "₹" + (n / 10000000).toFixed(2).replace(/\.00$/, "") + " Cr";
    if (n >= 100000) return "₹" + (n / 100000).toFixed(2).replace(/\.00$/, "") + " L";
    if (n >= 1000) return "₹" + Math.round(n / 1000) + "k";
    return "₹" + Math.round(n);
  }
  function pct(value) { return (Number(value) || 0).toFixed(1) + "%"; }

  function sipFV(monthly, years, annualReturn, stepUp) {
    if (monthly <= 0 || years <= 0) return 0;
    var months = Math.round(years * 12);
    var monthlyRate = annualReturn / 100 / 12;
    var contribution = monthly;
    var balance = 0;
    for (var m = 0; m < months; m += 1) {
      if (m > 0 && m % 12 === 0) contribution *= 1 + stepUp / 100;
      balance = (balance + contribution) * (1 + monthlyRate);
    }
    return balance;
  }
  function lumpFV(amount, years, annualReturn) {
    return amount * Math.pow(1 + annualReturn / 100, years);
  }
  function solveSIP(gap, years, annualReturn, stepUp) {
    if (gap <= 0 || years <= 0) return 0;
    var low = 0;
    var high = Math.max(gap, 1000);
    for (var i = 0; i < 70; i += 1) {
      var mid = (low + high) / 2;
      if (sipFV(mid, years, annualReturn, stepUp) >= gap) high = mid;
      else low = mid;
    }
    return Math.ceil(high);
  }
  function retirementAtRetirement(age, retireAge, life, expense, inflation, postReturn) {
    var years = Math.max(1, retireAge - age);
    var retirementYears = Math.max(1, life - retireAge);
    var expenseAtRetirement = expense * Math.pow(1 + inflation / 100, years);
    var realReturn = (1 + postReturn / 100) / (1 + inflation / 100) - 1;
    var realMonthly = Math.pow(1 + realReturn, 1 / 12) - 1;
    var months = retirementYears * 12;
    var corpus;
    if (Math.abs(realMonthly) < 1e-9) corpus = expenseAtRetirement * months;
    else corpus = expenseAtRetirement * (1 - Math.pow(1 + realMonthly, -months)) / realMonthly * (1 + realMonthly);
    return { years: years, retirementYears: retirementYears, expenseAtRetirement: expenseAtRetirement, corpus: corpus };
  }

  function readNumber(id, fallback) {
    var el = document.getElementById(id);
    return num(el && el.value, fallback);
  }
  function syncState() {
    state.target = Math.max(0, readNumber("gp-target", state.target));
    state.targetToday = !!(els.targetToday && els.targetToday.checked);
    state.years = clamp(readNumber("gp-years", state.years), 1, 40);
    state.existing = Math.max(0, readNumber("gp-existing", state.existing));
    state.currentSip = Math.max(0, readNumber("gp-current-sip", state.currentSip));
    state.expectedReturn = clamp(readNumber("gp-return", state.expectedReturn), 0, 30);
    state.stepUp = clamp(readNumber("gp-stepup", state.stepUp), 0, 30);
    state.inflation = clamp(readNumber("gp-inflation", state.inflation), 0, 20);
    state.currentAge = clamp(readNumber("gp-current-age", state.currentAge), 18, 80);
    state.retirementAge = clamp(readNumber("gp-retire-age", state.retirementAge), 30, 90);
    state.lifeExpectancy = clamp(readNumber("gp-life-expectancy", state.lifeExpectancy), 40, 100);
    state.currentExpense = Math.max(0, readNumber("gp-expense", state.currentExpense));
    state.postReturn = clamp(readNumber("gp-post-return", state.postReturn), 0, 30);
  }

  function writeForm() {
    var d = GOAL_DEFAULTS[state.goal];
    if (state.goal === "retirement") {
      state.currentAge = d.currentAge;
      state.retirementAge = d.retirementAge;
      state.lifeExpectancy = d.lifeExpectancy;
      state.currentExpense = d.currentExpense;
      state.postReturn = d.postReturn;
    } else {
      state.target = d.target;
      state.targetToday = d.targetToday;
      state.years = d.years;
    }
    state.existing = d.existing;
    state.currentSip = d.currentSip;
    state.expectedReturn = d.expectedReturn;
    state.stepUp = d.stepUp;
    state.inflation = d.inflation;

    els.goal.value = state.goal;
    els.target.value = state.target;
    els.targetToday.checked = state.targetToday;
    els.years.value = state.years;
    els.existing.value = state.existing;
    els.currentSip.value = state.currentSip;
    els.return.value = state.expectedReturn;
    els.stepup.value = state.stepUp;
    els.inflation.value = state.inflation;
    els.currentAge.value = state.currentAge;
    els.retireAge.value = state.retirementAge;
    els.lifeExpectancy.value = state.lifeExpectancy;
    els.expense.value = state.currentExpense;
    els.postReturn.value = state.postReturn;
    updateVisibility();
    updateLabels();
    updateGoalCards();
  }

  function updateLabels() {
    els.returnVal.textContent = state.expectedReturn + "%";
    els.stepupVal.textContent = state.stepUp + "%";
    els.inflationVal.textContent = state.inflation + "%";
    els.postReturnVal.textContent = state.postReturn + "%";
    els.returnLabel.textContent = (state.goal === "retirement" ? "Pre-retirement expected return: " : "Expected annual return: ");
    els.returnLabel.appendChild(els.returnVal);
  }

  function updateVisibility() {
    var isRetirement = state.goal === "retirement";
    Array.prototype.forEach.call(document.querySelectorAll(".gp-nonretire"), function (el) { el.hidden = isRetirement; });
    Array.prototype.forEach.call(document.querySelectorAll(".gp-retire-only"), function (el) { el.hidden = !isRetirement; });
    var showInflation = isRetirement || state.targetToday;
    Array.prototype.forEach.call(document.querySelectorAll(".gp-inflation-field"), function (el) { el.hidden = !showInflation; });
  }

  function updateGoalCards() {
    Array.prototype.forEach.call(document.querySelectorAll(".gp-goal-card"), function (card) {
      card.classList.toggle("is-active", card.getAttribute("data-goal") === state.goal);
    });
  }

  function getRiskProfile(years) {
    var baseIndex = RISK_LEVELS.findIndex(function (level) { return level.key === state.riskCategory; });
    if (baseIndex < 0) baseIndex = 1;
    var capIndex = years < 3 ? 0 : years < 5 ? 1 : years < 7 ? 2 : 3;
    var finalIndex = Math.min(baseIndex, capIndex);
    return {
      baseIndex: baseIndex, finalIndex: finalIndex,
      base: RISK_LEVELS[baseIndex], level: RISK_LEVELS[finalIndex], capped: baseIndex > finalIndex
    };
  }

  function calculatePlan() {
    var retirement = state.goal === "retirement";
    var years;
    var target;
    var targetSub;
    var targetLabel = GOAL_LABELS[state.goal];
    var expenseAtRetirement = 0;
    var error = "";
    if (retirement) {
      if (state.retirementAge <= state.currentAge) error = "Retirement age must be higher than current age.";
      if (state.lifeExpectancy <= state.retirementAge) error = "Life expectancy must be higher than retirement age.";
      var r = retirementAtRetirement(state.currentAge, state.retirementAge, state.lifeExpectancy, state.currentExpense, state.inflation, state.postReturn);
      years = r.years;
      target = r.corpus;
      expenseAtRetirement = r.expenseAtRetirement;
      targetLabel = "Retirement corpus at age " + state.retirementAge;
      targetSub = years + " years to retirement · estimated expense at retirement " + fmtINR(expenseAtRetirement) + "/month";
      if (error) {
        return { error: error, years: years, target: target, targetLabel: targetLabel,
          targetSub: targetSub, projected: 0, gap: 0, additionalSip: 0, lumpsum: 0, currentSip: state.currentSip,
          totalSip: state.currentSip, targetToday: false };
      }
    } else {
      years = clamp(state.years, 1, 40);
      target = state.targetToday ? state.target * Math.pow(1 + state.inflation / 100, years) : state.target;
      targetSub = "At " + (yearNow + years) + " · " + years + " " + (years === 1 ? "year" : "years") + (state.targetToday ? " · inflated at " + state.inflation + "%" : "");
      if (state.target <= 0) error = "Enter a target amount above zero.";
      targetLabel = GOAL_LABELS[state.goal];
      if (error) {
        return { error: error, years: years, target: target, targetLabel: targetLabel, targetSub: targetSub,
          projected: 0, gap: 0, additionalSip: 0, lumpsum: 0, currentSip: state.currentSip,
          totalSip: state.currentSip, targetToday: state.targetToday };
      }
    }
    var projected = lumpFV(state.existing, years, state.expectedReturn) + sipFV(state.currentSip, years, state.expectedReturn, state.stepUp);
    var gap = Math.max(target - projected, 0);
    var additionalSip = solveSIP(gap, years, state.expectedReturn, state.stepUp);
    var lumpsum = gap / Math.pow(1 + state.expectedReturn / 100, years);
    return {
      error: error, years: years, target: target, targetLabel: targetLabel,
      targetSub: targetSub, projected: projected, gap: gap, additionalSip: additionalSip,
      lumpsum: lumpsum, currentSip: state.currentSip, totalSip: state.currentSip + additionalSip,
      targetToday: state.targetToday, expenseAtRetirement: expenseAtRetirement
    };
  }

  function renderResult(plan) {
    var target = plan.target || 0;
    var projected = plan.projected || 0;
    var progress = target > 0 ? clamp(projected / target * 100, 0, 100) : 0;
    els.resultLabel.textContent = plan.targetLabel || "Target corpus";
    els.targetOut.textContent = fmtINR(target);
    els.resultSub.textContent = plan.targetSub || "";
    els.status.textContent = plan.error ? "Check your inputs" : (plan.gap <= 0 ? "On track" : "Gap to close");
    els.status.classList.toggle("is-on-track", !plan.error && plan.gap <= 0);
    els.progressBar.style.width = progress.toFixed(1) + "%";
    els.progress.parentElement.setAttribute("aria-valuenow", progress.toFixed(0));
    els.progressLabel.textContent = plan.error ? plan.error : "Current plan covers " + pct(progress) + " of the target";
    els.currentOut.textContent = fmtINR(projected);
    els.gapOut.textContent = fmtINR(plan.gap);
    els.sipOut.textContent = fmtINR(plan.additionalSip);
    els.lumpsumOut.textContent = fmtINR(plan.lumpsum);
    els.currentSipOut.textContent = fmtINR(plan.currentSip);
    els.totalSipOut.textContent = fmtINR(plan.totalSip);
    els.resultNote.textContent = "Assumes " + state.expectedReturn + "% annual return and " + state.stepUp +
      "% annual step-up" + (state.goal === "retirement" ? ", with " + state.inflation + "% inflation and " + state.postReturn + "% post-retirement return." : ".") +
      " Not a guarantee; not investment advice.";
  }

  function renderChart(plan) {
    if (plan.error || !plan.years) {
      els.chart.innerHTML = '<p class="gp-chart-empty">' + esc(plan.error || "Enter a target to see the projection.") + "</p>";
      return;
    }
    var years = plan.years;
    var current = [];
    var topup = [];
    for (var y = 0; y <= years; y += 1) {
      current.push(lumpFV(state.existing, y, state.expectedReturn) + sipFV(state.currentSip, y, state.expectedReturn, state.stepUp));
      topup.push(lumpFV(state.existing, y, state.expectedReturn) + sipFV(state.currentSip + plan.additionalSip, y, state.expectedReturn, state.stepUp));
    }
    var max = Math.max(plan.target, topup[topup.length - 1], current[current.length - 1], 1) * 1.12;
    var W = 700, H = 290;
    var left = 64, right = 18, top = 18, bottom = 38;
    var plotW = W - left - right;
    var plotH = H - top - bottom;
    var x = function (year) { return left + (years ? year / years * plotW : 0); };
    var yVal = function (value) { return top + plotH - (value / max * plotH); };
    var path = function (values) {
      return values.map(function (value, index) {
        return (index === 0 ? "M" : "L") + x(index).toFixed(1) + " " + yVal(value).toFixed(1);
      }).join(" ");
    };
    var grid = "";
    for (var g = 0; g <= 4; g += 1) {
      var gy = top + plotH * (1 - g / 4);
      grid += '<line x1="' + left + '" y1="' + gy.toFixed(1) + '" x2="' + (left + plotW) + '" y2="' + gy.toFixed(1) + '" stroke="#e2e8f0" stroke-width="1"/>';
      grid += '<text x="' + (left - 9) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" fill="#64748b" font-size="10">' + esc(fmtShort(max * g / 4)) + "</text>";
    }
    var targetY = yVal(plan.target);
    var ticks = years <= 10 ? [0, years] : [0, Math.round(years / 2), years];
    var xLabels = ticks.map(function (year) {
      return '<text x="' + x(year).toFixed(1) + '" y="' + (top + plotH + 21) + '" text-anchor="middle" fill="#64748b" font-size="10">' + (year === 0 ? "Now" : "Year " + year) + "</text>";
    }).join("");
    els.chart.innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Projected corpus vs target">' +
      grid + xLabels +
      '<line x1="' + left + '" y1="' + targetY.toFixed(1) + '" x2="' + (left + plotW) + '" y2="' + targetY.toFixed(1) + '" stroke="#94a3b8" stroke-width="1.7" stroke-dasharray="6 5"/>' +
      '<text x="' + (left + plotW) + '" y="' + (targetY - 7).toFixed(1) + '" text-anchor="end" fill="#64748b" font-size="10">Target</text>' +
      '<path d="' + path(current) + '" fill="none" stroke="#0F172A" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="' + path(topup) + '" fill="none" stroke="#FF6B27" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + x(years) + '" cy="' + yVal(topup[topup.length - 1]) + '" r="4" fill="#FF6B27"/>' +
      "</svg>";
    var inflationUsed = state.goal === "retirement" || state.targetToday;
    els.chartNote.textContent = "Assumes " + state.expectedReturn + "% annual return" +
      (state.stepUp ? ", " + state.stepUp + "% annual step-up" : "") +
      (inflationUsed ? " and " + state.inflation + "% inflation" : "") + ". " +
      (state.goal === "retirement" ? "Retirement corpus uses " + state.postReturn + "% post-retirement return. " : "") +
      "Not a guarantee.";
    els.chart.setAttribute("aria-label", "Projected corpus " + fmtShort(plan.projected) + " versus target " + fmtShort(plan.target) + " over " + plan.years + " years");
  }

  function renderRisk(plan) {
    var risk = getRiskProfile(plan.years || state.years);
    els.riskBadge.textContent = risk.base.label;
    els.riskDescription.textContent = risk.base.description;
    els.riskBase.textContent = risk.base.label;
    els.riskFinal.textContent = risk.level.label;
    els.riskYears.textContent = (plan.years || state.years) + " " + ((plan.years || state.years) === 1 ? "year" : "years");
    els.riskMeter.innerHTML = RISK_LEVELS.map(function (level, index) {
      return '<span class="' + (index === risk.finalIndex ? "is-on" : "") + '"></span>';
    }).join("");
    els.riskMeter.setAttribute("aria-label", "Sample mix: " + risk.level.label);
    els.riskAlloc.innerHTML = [
      ["Equity", risk.level.equity, "equity"],
      ["Debt", risk.level.debt, "debt"],
      ["Hybrid", risk.level.hybrid, "hybrid"],
      ["Gold", risk.level.gold, "gold"]
    ].map(function (item) {
      return '<div class="gp-alloc-row gp-alloc-' + item[2] + '"><span>' + item[0] + '</span><div class="gp-alloc-bar"><i style="width:' + item[1] + '%"></i></div><strong>' + item[1] + "%</strong></div>";
    }).join("");
    els.riskNote.textContent = risk.capped
      ? "The NJ risk appetite is " + risk.base.label + ". The " + (plan.years || state.years) + "-year horizon caps the sample mix at " + risk.level.label + ". The risk appetite comes from NJ's standard questionnaire; this is an illustration, not a recommendation."
      : "The risk appetite comes from NJ's standard questionnaire. The sample mix applies the goal horizon. This is an illustration, not a recommendation or a SEBI-compliant risk assessment.";
    return risk;
  }

  function schemeOptionsFor(sleeve) {
    var options = catalog.filter(sleeve.filter).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var selected = state.selectedSchemes[sleeve.key];
    if (!selected || !options.some(function (s) { return s.code === selected; })) {
      var defaultScheme = options.find(function (s) { return s.name === sleeve.defaultName; });
      selected = defaultScheme ? defaultScheme.code : (options[0] ? options[0].code : "");
      state.selectedSchemes[sleeve.key] = selected;
    }
    return options;
  }

  function renderSample(plan, risk) {
    var alloc = risk.level;
    var baseSip = plan.gap > 0 ? plan.additionalSip : plan.currentSip;
    var baseLumpsum = plan.gap > 0 ? plan.lumpsum : 0;
    var sipLabel = plan.gap > 0 ? "Additional SIP" : "Current SIP";
    els.sipHead.textContent = sipLabel;
    els.sampleProfile.textContent = risk.level.label;
    els.sampleHorizon.textContent = (plan.years || state.years) + "-year horizon";
    var rows = "";
    var totalSip = 0;
    var totalLumpsum = 0;
    SLEEVES.forEach(function (sleeve) {
      var weight = sleeve.share(alloc);
      if (weight <= 0) return;
      var options = schemeOptionsFor(sleeve);
      var selected = state.selectedSchemes[sleeve.key];
      var scheme = schemeByCode[selected] || options.find(function (s) { return s.code === selected; }) || null;
      var optionHtml = options.map(function (item) {
        return '<option value="' + esc(item.code) + '"' + (item.code === selected ? " selected" : "") + ">" + esc(item.name) + "</option>";
      }).join("");
      var sip = baseSip * weight / 100;
      var lump = baseLumpsum * weight / 100;
      totalSip += sip;
      totalLumpsum += lump;
      rows +=
        '<tr>' +
        '<td data-label="Sleeve"><span class="gp-sleeve-name">' + esc(sleeve.label) + '</span><span class="gp-sleeve-cat">' + esc(sleeve.categoryLabel) + "</span></td>" +
        '<td data-label="Sample scheme" class="gp-scheme-cell">' +
        '<span class="gp-scheme-print">' + esc(scheme ? scheme.name : sleeve.defaultName) + "</span>" +
        '<select class="gp-scheme-select" data-sleeve="' + esc(sleeve.key) + '" aria-label="Sample scheme for ' + esc(sleeve.label) + '">' + optionHtml + "</select>" +
        '<div class="gp-scheme-meta">' + (scheme ? esc(scheme.amc) + " · NAV " + fmtINR(scheme.nav) : "Scheme data loading") + "</div>" +
        "</td>" +
        '<td data-label="Weight">' + pct(weight) + "</td>" +
        '<td data-label="' + sipLabel + '">' + fmtINR(sip) + "</td>" +
        '<td data-label="Lumpsum today">' + fmtINR(lump) + "</td>" +
        "</tr>";
    });
    els.sampleBody.innerHTML = rows || '<tr><td colspan="5" class="gp-sample-empty">Choose a risk profile to see the sample mix.</td></tr>';
    els.sampleFoot.innerHTML =
      '<tr><td colspan="2" data-label="Total">Total</td><td data-label="Weight">100.0%</td><td data-label="' + sipLabel + '">' +
      fmtINR(totalSip) + '</td><td data-label="Lumpsum today">' + fmtINR(totalLumpsum) + "</td></tr>";
    els.sampleNote.textContent = plan.gap > 0
      ? "The SIP and lumpsum columns are alternatives: use one route, not both, for the same gap. Amounts are illustrative."
      : "Your current plan is projected to meet the target; no additional SIP is needed. The SIP column shows your current SIP for illustration.";
    var message = "Hello Phoneme Quant, I used the Goal Planner.\n" +
      "Goal: " + (plan.targetLabel || "Goal") + "\n" +
      "Target: " + fmtINR(plan.target) + "\n" +
      "Time horizon: " + (plan.years || state.years) + " years\n" +
      "Additional monthly SIP: " + fmtINR(plan.additionalSip) + "\n" +
      "Lumpsum today: " + fmtINR(plan.lumpsum) + "\n" +
      "Basic risk profile: " + risk.level.label + "\n" +
      "Please help me review this plan. It is an illustrative, educational plan.";
    els.whatsapp.href = "https://wa.me/918527095766?text=" + encodeURIComponent(message);
  }

  function renderAll() {
    var plan = calculatePlan();
    renderResult(plan);
    renderChart(plan);
    var risk = renderRisk(plan);
    renderSample(plan, risk);
  }

  function setGoal(goal, scroll) {
    if (!GOAL_DEFAULTS[goal]) return;
    state.goal = goal;
    writeForm();
    renderAll();
    if (scroll) {
      var planner = $("planner");
      if (planner) planner.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function initialise() {
    els.goal = $("gp-goal");
    els.target = $("gp-target");
    els.targetToday = $("gp-target-today");
    els.years = $("gp-years");
    els.existing = $("gp-existing");
    els.currentSip = $("gp-current-sip");
    els.return = $("gp-return");
    els.returnVal = $("gp-return-val");
    els.returnLabel = $("gp-return-label");
    els.stepup = $("gp-stepup");
    els.stepupVal = $("gp-stepup-val");
    els.inflation = $("gp-inflation");
    els.inflationVal = $("gp-inflation-val");
    els.currentAge = $("gp-current-age");
    els.retireAge = $("gp-retire-age");
    els.lifeExpectancy = $("gp-life-expectancy");
    els.expense = $("gp-expense");
    els.postReturn = $("gp-post-return");
    els.postReturnVal = $("gp-post-return-val");
    els.resultLabel = $("gp-result-label");
    els.targetOut = $("gp-target-out");
    els.resultSub = $("gp-result-sub");
    els.status = $("gp-result-status");
    els.progressBar = $("gp-progress-bar");
    els.progress = els.progressBar.parentElement;
    els.progressLabel = $("gp-progress-label");
    els.currentOut = $("gp-current-out");
    els.gapOut = $("gp-gap-out");
    els.sipOut = $("gp-sip-out");
    els.lumpsumOut = $("gp-lumpsum-out");
    els.currentSipOut = $("gp-current-sip-out");
    els.totalSipOut = $("gp-total-sip-out");
    els.resultNote = $("gp-result-note");
    els.chart = $("gp-chart");
    els.chartNote = $("gp-chart-note");
    els.riskBadge = $("gp-risk-badge");
    els.riskDescription = $("gp-risk-description");
    els.riskBase = $("gp-risk-base");
    els.riskFinal = $("gp-risk-final");
    els.riskYears = $("gp-risk-years");
    els.riskMeter = $("gp-risk-meter");
    els.riskAlloc = $("gp-risk-alloc");
    els.riskNote = $("gp-risk-note");
    els.sipHead = $("gp-sip-head");
    els.sampleProfile = $("gp-sample-profile");
    els.sampleHorizon = $("gp-sample-horizon");
    els.sampleBody = $("gp-sample-body");
    els.sampleFoot = $("gp-sample-foot");
    els.sampleNote = $("gp-sample-note");
    els.whatsapp = $("gp-whatsapp");

    var checkedRiskCategory = document.querySelector('input[name="gp-risk-category"]:checked');
    if (!checkedRiskCategory) {
      var defaultRiskCategory = document.querySelector('input[name="gp-risk-category"][value="moderate"]');
      if (defaultRiskCategory) defaultRiskCategory.checked = true;
    }

    if (els.goal) els.goal.addEventListener("change", function () { setGoal(els.goal.value, false); });
    document.querySelectorAll(".gp-goal-card").forEach(function (card) {
      card.addEventListener("click", function () { setGoal(card.getAttribute("data-goal"), true); });
    });
    var form = $("gp-form");
    if (form) {
      form.addEventListener("input", function (event) {
        if (event.target.id === "gp-goal") return;
        syncState();
        updateVisibility();
        updateLabels();
        renderAll();
      });
      form.addEventListener("change", function (event) {
        if (event.target.id === "gp-goal") return;
        syncState();
        updateVisibility();
        updateLabels();
        renderAll();
      });
    }
    document.querySelectorAll('input[name="gp-risk-category"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        state.riskCategory = radio.value;
        renderAll();
      });
    });
    var resetPlan = $("gp-reset-plan");
    if (resetPlan) resetPlan.addEventListener("click", function () { setGoal(state.goal, false); });
    var resetSample = $("gp-reset-sample");
    if (resetSample) resetSample.addEventListener("click", function () {
      state.selectedSchemes = {};
      ensureDefaultSelections();
      renderAll();
    });
    var sampleBody = $("gp-sample-body");
    if (sampleBody) {
      sampleBody.addEventListener("change", function (event) {
        if (event.target.classList.contains("gp-scheme-select")) {
          state.selectedSchemes[event.target.getAttribute("data-sleeve")] = event.target.value;
          renderAll();
        }
      });
    }
    var printButtons = [$("gp-print-plan"), $("gp-print-plan-2")];
    printButtons.forEach(function (button) {
      if (button) button.addEventListener("click", function () { window.print(); });
    });

    if (els.goal) els.goal.value = state.goal;
    writeForm();
    renderAll();
    loadCatalog();
  }

  function ensureDefaultSelections() {
    SLEEVES.forEach(function (sleeve) {
      var selected = state.selectedSchemes[sleeve.key];
      var options = catalog.filter(sleeve.filter);
      if (selected && options.some(function (s) { return s.code === selected; })) return;
      var found = options.find(function (s) { return s.name === sleeve.defaultName; });
      state.selectedSchemes[sleeve.key] = found ? found.code : (options[0] ? options[0].code : "");
    });
  }

  function loadCatalog() {
    fetch(CATALOG_URL, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        catalog = Array.isArray(data.schemes) ? data.schemes : [];
        schemeByCode = {};
        catalog.forEach(function (scheme) { schemeByCode[scheme.code] = scheme; });
        Array.prototype.forEach.call(document.querySelectorAll("[data-gp-scheme-count]"), function (el) {
          el.textContent = catalog.length.toLocaleString("en-IN");
        });
        ensureDefaultSelections();
        renderAll();
      })
      .catch(function () {
        ensureDefaultSelections();
        renderAll();
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialise);
  } else {
    initialise();
  }
})();
