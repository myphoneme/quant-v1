// Phoneme Quant - motor third-party premium calculator with registration lookup.
//
// Third-party premium is fixed by the IRDAI tariff and identical at every
// insurer, so it can be shown exactly. Own-damage premium is priced by the
// insurer and is deliberately not computed here.
//
// The registration number is resolved through Phoneme Quant's own backend
// (POST /insure/v1/vehicle/lookup), which in turn calls Karza server-side. No
// vendor key is present in this file. The endpoint requires a Cloudflare
// Turnstile token, so the widget is rendered from the site key the backend
// publishes, and the lookup simply falls back to manual entry when it cannot run.
//
// Tariff: IRDAI/MoRTH notification, FY 2025-26. Re-verify every April.
(function () {
  "use strict";

  var GST_RATE = 0.18;
  // Override with window.PQ_API_BASE before load: unset = absolute API origin
  // (production), "" = same-origin paths when served behind a proxy.
  var API_BASE = (typeof window !== "undefined" && typeof window.PQ_API_BASE === "string")
    ? window.PQ_API_BASE : "https://api.phoneme.in";
  var CONFIG_API = API_BASE + "/insure/v1/config";
  var VEHICLE_API = API_BASE + "/insure/v1/vehicle/lookup";

  var TARIFF = {
    car: {
      label: "Private car",
      annual: [
        { max: 999, label: "Up to 1,000 cc", premium: 2094 },
        { max: 1500, label: "1,000 to 1,500 cc", premium: 3416 },
        { max: Infinity, label: "Above 1,500 cc", premium: 7897 }
      ],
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

  var captchaWidget = null;
  var lookupAbort = null;

  function $(id) { return document.getElementById(id); }
  function money(n) { return "\u20b9" + Math.round(n).toLocaleString("en-IN"); }
  function status(msg, kind) {
    var el = $("tp-status");
    if (!el) return;
    el.textContent = msg || "";
    el.className = "field-hint" + (kind ? " " + kind : "");
  }

  function rowsFor(type, term) {
    var t = TARIFF[type] || TARIFF.car;
    return term > 1 ? t.longTerm : t.annual;
  }

  function fillBandOptions() {
    var type = $("tp-type").value;
    var term = parseInt($("tp-term").value, 10) || 1;
    var rows = rowsFor(type, term);
    var select = $("tp-cc");
    var previous = select.value;
    select.innerHTML = "";
    rows.forEach(function (row, i) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = row.premium ? row.label : row.label + " (not published)";
      select.appendChild(opt);
    });
    if (previous !== "" && rows[parseInt(previous, 10)]) select.value = previous;
  }

  function monthsSince(iso) {
    if (!iso) return null;
    var start = new Date(String(iso).slice(0, 10) + "T00:00:00");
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
    return {
      pct: Math.min(0.9, 0.5 + ((months - 60) / 12) * 0.1),
      label: "above 5 years (agreed between insurer and insured)",
      estimated: true
    };
  }

  function calc() {
    var typeEl = $("tp-type"), termEl = $("tp-term"), ccEl = $("tp-cc");
    if (!typeEl || !termEl || !ccEl) return;

    var term = parseInt(termEl.value, 10) || 1;
    var rows = rowsFor(typeEl.value, term);
    var row = rows[parseInt(ccEl.value, 10)] || rows[0];

    if (row.premium == null) {
      $("tp-premium").textContent = "Not published";
      $("tp-gst").textContent = "-";
      $("tp-total").textContent = "-";
      $("tp-note").textContent = "The tariff for this band and term is not published; use the one-year policy.";
    } else {
      var gst = Math.round(row.premium * GST_RATE);
      $("tp-premium").textContent = money(row.premium);
      $("tp-gst").textContent = money(gst);
      $("tp-total").textContent = money(row.premium + gst);
      $("tp-band").textContent = row.label + (term > 1 ? " \u00b7 " + term + " years" : " \u00b7 1 year");
      $("tp-note").textContent = "Fixed by the IRDAI tariff and identical at every insurer.";
    }

    var priceEl = $("tp-price"), dateEl = $("tp-date"), idvOut = $("tp-idv");
    if (idvOut) {
      var price = priceEl ? parseFloat(priceEl.value) : NaN;
      var months = dateEl ? monthsSince(dateEl.value) : null;
      if (!(price > 0)) {
        idvOut.textContent = "Add the ex-showroom price";
      } else if (months == null) {
        idvOut.textContent = "Add the first registration date";
      } else {
        var dep = depreciationFor(months);
        idvOut.textContent = money(price * (1 - dep.pct)) + " (" +
          Math.round(dep.pct * 100) + "% depreciation" + (dep.estimated ? ", estimate" : "") + ")";
      }
    }
  }

  // ---------------------------------------------------------------- lookup

  function initCaptcha() {
    var box = $("tp-captcha");
    if (!box) return;
    fetch(CONFIG_API)
      .then(function (res) { return res.json(); })
      .then(function (config) {
        if (!config || !config.turnstile_site_key) return; // lookup stays disabled
        var script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.onload = function () {
          if (!window.turnstile) return;
          captchaWidget = window.turnstile.render(box, { sitekey: config.turnstile_site_key });
        };
        document.head.appendChild(script);
      })
      .catch(function () { /* leave the lookup unavailable */ });
  }

  function captchaToken() {
    if (!window.turnstile || !captchaWidget) return "";
    return window.turnstile.getResponse(captchaWidget) || "";
  }

  function resetCaptcha() {
    if (window.turnstile && captchaWidget) window.turnstile.reset(captchaWidget);
  }

  function bandIndexFor(type, engineCc) {
    var cc = Number(engineCc);
    if (!(cc > 0)) return null;
    var rows = TARIFF[type].annual;
    for (var i = 0; i < rows.length; i++) {
      if (cc <= rows[i].max && rows[i].premium != null) return i;
    }
    return null;
  }

  function applyVehicle(vehicle) {
    var cls = String(vehicle.vehicle_class || "");
    var type = /two|2w|motor ?cycle|scooter|bike/i.test(cls) ? "bike" : "car";
    var typeEl = $("tp-type");
    typeEl.value = type;
    $("tp-term").value = type === "bike" ? "5" : "1";
    fillBandOptions();

    var idx = bandIndexFor(type, vehicle.engine_cc);
    if (idx != null) {
      $("tp-cc").value = String(idx);
    }

    if (vehicle.registration_date) {
      $("tp-date").value = String(vehicle.registration_date).slice(0, 10);
    }

    calc();

    var bits = [];
    if (vehicle.make || vehicle.model) bits.push([vehicle.make, vehicle.model].filter(Boolean).join(" "));
    if (vehicle.fuel) bits.push(vehicle.fuel);
    if (vehicle.engine_cc) bits.push(vehicle.engine_cc + " cc");
    if (vehicle.insurance_expiry) bits.push("cover to " + vehicle.insurance_expiry);
    status(bits.length ? "Found: " + bits.join(" \u00b7 ") :
      "Vehicle found, but engine capacity was not returned \u2014 select it below.", "success");
  }

  function lookup() {
    var regInput = $("tp-reg");
    if (!regInput) return;
    var reg = regInput.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (reg.length < 6) { status("Enter a valid registration number.", "error"); return; }
    if ($("tp-consent") && !$("tp-consent").checked) {
      status("Please tick the consent box before we look up the vehicle.", "error");
      return;
    }

    var button = $("tp-fetch");
    button.disabled = true;
    status("Looking up " + reg + "\u2026");

    var headers = { "Content-Type": "application/json" };
    var token = captchaToken();
    if (token) headers["X-Turnstile-Token"] = token;

    if (lookupAbort) lookupAbort.abort();
    lookupAbort = ("AbortController" in window) ? new AbortController() : { signal: undefined, abort: function () {} };
    var timer = setTimeout(function () { lookupAbort.abort(); }, 12000);

    fetch(VEHICLE_API, {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ reg_no: reg, consent: true }),
      signal: lookupAbort.signal
    })
      .then(function (res) {
        if (res.status === 403) throw new Error("The security check did not pass. Refresh the page and try again.");
        if (res.status === 404) throw new Error("No record found for that number. Enter the details manually.");
        if (res.status === 429) throw new Error("Too many lookups right now. Please try again shortly.");
        if (!res.ok) throw new Error("Lookup is unavailable right now. Enter the details manually.");
        return res.json();
      })
      .then(function (data) {
        if (!data || (!data.make && !data.model && !data.engine_cc)) {
          throw new Error("That record has no usable vehicle details. Enter them manually.");
        }
        applyVehicle(data);
      })
      .catch(function (err) {
        status(err && err.name === "AbortError"
          ? "The lookup took too long. Enter the details manually."
          : (err && err.message) || "Lookup failed. Enter the details manually.", "error");
      })
      .then(function () {
        clearTimeout(timer);
        button.disabled = false;
        resetCaptcha(); // tokens are single use
      });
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
    var fetchBtn = $("tp-fetch");
    if (fetchBtn) fetchBtn.addEventListener("click", lookup);
    var regInput = $("tp-reg");
    if (regInput) {
      regInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); lookup(); }
      });
    }
    initCaptcha();
    calc();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wire);
  } else {
    wire();
  }
})();
