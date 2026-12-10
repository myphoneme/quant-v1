// Phoneme Quant - motor third-party premium calculator.
//
// The third-party premium is fixed by the IRDAI tariff and is identical at every
// insurer, so it can be shown exactly. The own-damage premium is priced by the
// insurer and is deliberately not computed here.
//
// Tariff: IRDAI/MoRTH notification, FY 2025-26. Re-verify every April.
(function () {
  "use strict";

  var GST_RATE = 0.18;

  var TARIFF = {
    car: {
      label: "Private car",
      annual: [
        { max: 999, label: "Up to 1,000 cc", premium: 2094 },
        { max: 1500, label: "1,000 to 1,500 cc", premium: 3416 },
        { max: Infinity, label: "Above 1,500 cc", premium: 7897 }
      ],
      // Multi-year TP is published only for new vehicles.
      longTerm: [
        { max: 999, label: "Up to 1,000 cc", premium: 6521 },
        { max: 1500, label: "1,000 to 1,500 cc", premium: null },
        { max: Infinity, label: "Above 1,500 cc", premium: null }
      ]
    },
    bike: {
      label: "Two-wheeler",
      annual: [
        { max: 75, label: "Up to 75 cc", premium: 538 },
        { max: 150, label: "75 to 150 cc", premium: 714 },
        { max: 350, label: "150 to 350 cc", premium: 1366 },
        { max: Infinity, label: "Above 350 cc", premium: 2804 }
      ],
      longTerm: [
        { max: 75, label: "Up to 75 cc", premium: 2901 },
        { max: 150, label: "75 to 150 cc", premium: 2804 },
        { max: 350, label: "150 to 350 cc", premium: 7365 },
        { max: Infinity, label: "Above 350 cc", premium: 15117 }
      ]
    }
  };

  // IDV depreciation bands from IRDAI-registered motor policy wordings.
  var DEPRECIATION = [
    { maxMonths: 6, pct: 0.05, label: "not exceeding 6 months" },
    { maxMonths: 12, pct: 0.10, label: "6 months to 1 year" },
    { maxMonths: 24, pct: 0.20, label: "1 to 2 years" },
    { maxMonths: 36, pct: 0.30, label: "2 to 3 years" },
    { maxMonths: 48, pct: 0.40, label: "3 to 4 years" },
    { maxMonths: 60, pct: 0.50, label: "4 to 5 years" }
  ];

  function $(id) { return document.getElementById(id); }
  function money(n) { return "\u20b9" + Math.round(n).toLocaleString("en-IN"); }

  function bandsFor(type) {
    var t = TARIFF[type] || TARIFF.car;
    return { annual: t.annual, longTerm: t.longTerm };
  }

  function fillBandOptions() {
    var type = $("tp-type").value;
    var term = parseInt($("tp-term").value, 10) || 1;
    var rows = term > 1 ? bandsFor(type).longTerm : bandsFor(type).annual;
    var select = $("tp-cc");
    var previous = select.value;
    select.innerHTML = "";
    rows.forEach(function (row, i) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = row.premium ? row.label : row.label + " (not published)";
      select.appendChild(opt);
    });
    if (previous && rows[parseInt(previous, 10)]) select.value = previous;
  }

  function monthsSince(iso) {
    if (!iso) return null;
    var start = new Date(iso + "T00:00:00");
    if (isNaN(start.getTime())) return null;
    var now = new Date();
    var months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    if (now.getDate() < start.getDate()) months -= 1;
    return Math.max(0, months);
  }

  function depreciationFor(months) {
    for (var i = 0; i < DEPRECIATION.length; i++) {
      if (months <= DEPRECIATION[i].maxMonths) {
        return { pct: DEPRECIATION[i].pct, label: DEPRECIATION[i].label, estimated: false };
      }
    }
    var extra = (months - 60) / 12;
    return {
      pct: Math.min(0.9, 0.5 + extra * 0.1),
      label: "above 5 years (agreed between insurer and insured)",
      estimated: true
    };
  }

  function calc() {
    var typeEl = $("tp-type"), termEl = $("tp-term"), ccEl = $("tp-cc");
    if (!typeEl || !termEl || !ccEl) return;

    var type = typeEl.value;
    var term = parseInt(termEl.value, 10) || 1;
    var rows = term > 1 ? bandsFor(type).longTerm : bandsFor(type).annual;
    var row = rows[parseInt(ccEl.value, 10)] || rows[0];

    if (row.premium == null) {
      $("tp-premium").textContent = "Not published";
      $("tp-gst").textContent = "-";
      $("tp-total").textContent = "-";
      $("tp-note").textContent = "The tariff for this band and term is not published; use the one-year policy.";
      return;
    }

    var gst = Math.round(row.premium * GST_RATE);
    $("tp-premium").textContent = money(row.premium);
    $("tp-gst").textContent = money(gst);
    $("tp-total").textContent = money(row.premium + gst);
    $("tp-band").textContent = row.label + (term > 1 ? " \u00b7 " + term + " years" : " \u00b7 1 year");
    $("tp-note").textContent = "Fixed by the IRDAI tariff and identical at every insurer.";

    // IDV, if the user supplies a price and date.
    var price = parseFloat(($("tp-price") || {}).value || "");
    var date = ($("tp-date") || {}).value || "";
    var idvOut = $("tp-idv");
    if (idvOut) {
      if (!isNaN(price) && price > 0) {
        var months = monthsSince(date);
        if (months == null) {
          idvOut.textContent = "Add the first registration date";
        } else {
          var dep = depreciationFor(months);
          var idv = price * (1 - dep.pct);
          idvOut.textContent = money(idv) + " (" + Math.round(dep.pct * 100) + "% depreciation" +
            (dep.estimated ? ", estimate" : "") + ")";
        }
      } else {
        idvOut.textContent = "Add the ex-showroom price";
      }
    }
  }

  function wire() {
    if (!$("tp-type")) return;
    fillBandOptions();
    ["tp-type", "tp-term", "tp-cc", "tp-price", "tp-date"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener("change", function () {
        if (id === "tp-type" || id === "tp-term") fillBandOptions();
        calc();
      });
      el.addEventListener("input", calc);
    });
    calc();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wire);
  } else {
    wire();
  }
})();
