// Phoneme Quant: insurance page (tabs, vehicle lookup, cover estimates).
(function () {
  "use strict";
  var VEHICLE_API = "https://api.phoneme.in/insure/v1/vehicle/lookup";
  var REMINDER_API = "https://api.phoneme.in/insure/v1/reminders";
  var CONFIG_API = "https://api.phoneme.in/insure/v1/config";

  // On http, move to https only once https really serves this site. A trusted or accepted
  // certificate is not enough: without our own certificate the host shows a placeholder,
  // where this image does not exist.
  if (location.protocol === "http:" && location.hostname === "insure.phonemequant.com") {
    var probe = new Image();
    probe.onload = function () {
      location.replace("https://" + location.host + location.pathname + location.search + location.hash);
    };
    probe.src = "https://" + location.host + "/assets/phonemequant-mark-64.png?probe=" + Date.now();
  }

  function $(id) { return document.getElementById(id); }
  function fmtINR(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }

  // CAPTCHA (Cloudflare Turnstile). Shown only when the API says it is switched on.
  var captcha = {}; // box id -> widget id
  fetch(CONFIG_API)
    .then(function (res) { return res.json(); })
    .then(function (config) {
      if (!config.turnstile_site_key) return;
      var script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.onload = function () {
        ["vehicle-captcha", "r-captcha"].forEach(function (id) {
          captcha[id] = window.turnstile.render("#" + id, { sitekey: config.turnstile_site_key });
        });
      };
      document.head.appendChild(script);
    })
    .catch(function () {}); // the API still refuses requests that need a token

  function postHeaders(box) {
    var headers = { "Content-Type": "application/json" };
    var token = box in captcha ? window.turnstile.getResponse(captcha[box]) : "";
    if (token) headers["X-Turnstile-Token"] = token;
    return headers;
  }
  function captchaPending(box) {
    return box in captcha && !window.turnstile.getResponse(captcha[box]);
  }
  function resetCaptcha(box) { // each token works once
    if (box in captcha) window.turnstile.reset(captcha[box]);
  }

  // Tabs
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () {
      selectTab(tab);
      history.replaceState(null, "", "#" + tab.dataset.tab);
    });
    tab.addEventListener("keydown", function (e) {
      var step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (step) selectTab(tabs[(i + step + tabs.length) % tabs.length], true);
    });
  });
  tabs.forEach(function (tab) {
    if (location.hash === "#" + tab.dataset.tab) selectTab(tab);
  });

  function addToEnquiry(text) {
    $("message").value = text;
    $("enquiry").scrollIntoView();
    $("name").focus({ preventScroll: true });
  }

  // Motor: vehicle lookup. Never shows sample data when the lookup fails.
  var REG = /^(?=.*\d)[A-Z0-9]{6,11}$/; // the API checks the exact format
  var FIELDS = ["make", "model", "fuel", "reg_year", "rto", "insurance_expiry", "insurer", "registration_date",
    "manufactured", "vehicle_class", "body_type", "color", "engine_cc", "seating", "fitness_upto", "puc_expiry", "tax_upto"];

  function vehicleStatus(text, kind) {
    var el = $("vehicle-status");
    el.textContent = text;
    el.className = "form-status show " + kind;
  }
  function showVehicle(data) {
    FIELDS.forEach(function (key) {
      $("v-" + key).textContent = data && data[key] ? String(data[key]) : "—";
    });
  }
  $("vehicle-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var reg = $("reg-no").value.toUpperCase().replace(/[\s-]/g, "");
    showVehicle(null);
    if (!REG.test(reg)) {
      vehicleStatus("Enter a valid registration number, for example UP16AB1234.", "error");
      return;
    }
    if (!$("vehicle-consent").checked) {
      vehicleStatus("Please tick the consent box to check this vehicle.", "error");
      return;
    }
    if (captchaPending("vehicle-captcha")) {
      vehicleStatus("Please complete the security check.", "error");
      return;
    }
    var button = $("vehicle-submit");
    button.disabled = true;
    vehicleStatus("Checking…", "success");
    var abort = new AbortController();
    var timer = setTimeout(function () { abort.abort(); }, 35000);
    var message = "Vehicle lookup is not available right now.";
    fetch(VEHICLE_API, {
      method: "POST",
      headers: postHeaders("vehicle-captcha"),
      body: JSON.stringify({ reg_no: reg, consent: true }),
      signal: abort.signal
    })
      .then(function (res) {
        if (res.status === 400) message = "Please check the registration number.";
        if (res.status === 403) message = "The security check failed. Please refresh the page and try again.";
        if (res.status === 404) message = "No record was found for this number.";
        if (res.status === 429) message = "Too many checks. Please try again later.";
        if (!res.ok) throw new Error("lookup failed");
        return res.json();
      })
      .then(function (data) {
        // A response without a make or model is not a usable record.
        if (!data || (!data.make && !data.model)) throw new Error("empty record");
        showVehicle(data);
        vehicleStatus("Details found.", "success");
        $("r-reg").value = reg;
        var d = /^(\d{2})-(\d{2})-(\d{4})$/.exec(data.insurance_expiry || "");
        $("r-expiry").value = d ? d[3] + "-" + d[2] + "-" + d[1] : "";
      })
      .catch(function () {
        vehicleStatus(message + " You can still send us your number in the enquiry form.", "error");
      })
      .then(function () {
        clearTimeout(timer);
        resetCaptcha("vehicle-captcha");
        button.disabled = false;
      });
  });
  $("vehicle-enquire").addEventListener("click", function () {
    var reg = $("reg-no").value.trim().toUpperCase();
    addToEnquiry("Motor insurance enquiry." + (reg ? " Vehicle: " + reg : ""));
  });

  // Renewal reminder: contact details the owner types in themselves.
  function reminderStatus(text, kind) {
    var el = $("r-status");
    el.textContent = text;
    el.className = "form-status full show " + kind;
  }
  $("reminder-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var body = {
      name: $("r-name").value.trim(),
      mobile: $("r-mobile").value.trim(),
      email: $("r-email").value.trim() || null,
      reg_no: $("r-reg").value.trim(),
      insurance_expiry: $("r-expiry").value || null,
      consent: $("r-consent").checked,
      website: $("r-website").value
    };
    if (!body.name || !body.mobile || !body.reg_no || !body.consent) {
      reminderStatus("Please enter your name, mobile number and vehicle number, and tick the consent box.", "error");
      return;
    }
    if (captchaPending("r-captcha")) {
      reminderStatus("Please complete the security check.", "error");
      return;
    }
    var button = $("r-submit");
    button.disabled = true;
    var failed = "We could not save your reminder. Please try again or message us on WhatsApp.";
    fetch(REMINDER_API, { method: "POST", headers: postHeaders("r-captcha"), body: JSON.stringify(body) })
      .then(function (res) {
        if (res.status === 400) failed = "Please check your mobile number, email, vehicle number and date.";
        if (res.status === 403) failed = "The security check failed. Please refresh the page and try again.";
        if (!res.ok) throw new Error("not saved");
        $("reminder-form").reset();
        reminderStatus("Saved. We will contact you before your insurance expires.", "success");
      })
      .catch(function () { reminderStatus(failed, "error"); })
      .then(function () {
        resetCaptcha("r-captcha");
        button.disabled = false;
      });
  });

  // Health: future cost of a hospital bill against existing cover.
  var healthSummary = "";
  function health() {
    var bill = +$("h-bill").value, rate = +$("h-inflation").value;
    var years = +$("h-years").value, cover = +$("h-cover").value;
    var future = bill * Math.pow(1 + rate / 100, years);
    var gap = Math.max(future - cover, 0);
    var period = years + (years === 1 ? " year" : " years");
    $("h-bill-val").textContent = fmtINR(bill);
    $("h-inflation-val").textContent = rate + "%";
    $("h-years-val").textContent = period;
    $("h-cover-val").textContent = fmtINR(cover);
    $("h-future").textContent = fmtINR(future);
    $("h-existing").textContent = "− " + fmtINR(cover);
    $("h-gap").textContent = fmtINR(gap);
    healthSummary = "Estimated cover gap " + fmtINR(gap) + " (" + period + " ahead).";
  }
  // Health: family, suggested cover and add-ons. Nothing here leaves the browser.
  var members = ["Self", "Spouse", "Son", "Daughter", "Father", "Mother"].map(function (name) {
    return { name: name, on: name === "Self", age: "" };
  });
  var CONDITIONS = ["Diabetes", "Hypertension", "Thyroid", "Asthma"];
  var conditions = {};
  var COVERS = [500000, 1000000, 1500000, 2500000, 5000000];
  var chosenCover = 0; // 0 = follow the suggestion
  var ADDONS = [
    ["Consumables cover", "Pays for items usually left out of a claim, such as gloves, PPE kits, syringes and other disposables."],
    ["Super bonus / claim booster", "Grows your bonus cover at renewal, in some policies even after a claim, to help keep up with medical costs."],
    ["Pre-existing disease wait reduction", "Shortens the waiting period for declared conditions, subject to the insurer's underwriting and eligibility."]
  ];

  function el(tag, text) {
    var node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }
  function lakh(n) { return n >= 10000000 ? n / 10000000 + " crore" : n / 100000 + " lakh"; }
  function chip(box, text, on, click) {
    var button = el("button", text);
    button.type = "button";
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.addEventListener("click", function () {
      click(button);
      if (button.isConnected) return;
      // the group was redrawn: keep keyboard focus on the same choice
      Array.prototype.forEach.call($(box).children, function (b) {
        if (b.textContent === text) b.focus();
      });
    });
    $(box).appendChild(button);
  }
  function chosen() { return members.filter(function (m) { return m.on; }); }
  function suggestedCover() {
    var list = chosen();
    var metro = /^(110|122|201|202|400|401|411)/.test($("h-pincode").value.trim());
    if (list.length >= 3 && list.some(function (m) { return +m.age >= 60; })) return 2500000;
    return list.length >= 3 || metro ? 1500000 : 1000000;
  }
  function renderCover() {
    var suggested = suggestedCover();
    $("h-suggest").textContent = "₹" + lakh(suggested);
    $("h-si").textContent = "";
    COVERS.forEach(function (amount) {
      chip("h-si", "₹" + lakh(amount), amount === (chosenCover || suggested), function () {
        chosenCover = amount;
        renderCover();
      });
    });
  }
  function renderMembers() {
    $("h-members").textContent = "";
    $("h-ages").textContent = "";
    members.forEach(function (m) {
      chip("h-members", m.name, m.on, function () {
        m.on = !m.on;
        renderMembers();
      });
      if (!m.on) return;
      var label = el("label", m.name + " age");
      var input = el("input");
      input.type = "number";
      input.min = 0;
      input.max = 100;
      input.inputMode = "numeric";
      input.value = m.age;
      input.addEventListener("input", function () {
        m.age = input.value;
        renderCover();
      });
      label.appendChild(input);
      $("h-ages").appendChild(label);
    });
    renderCover();
  }
  $("h-add").addEventListener("click", function () {
    if (members.length >= 12) return;
    var base = $("h-extra").value;
    var name = base;
    var n = 1;
    while (members.some(function (m) { return m.name === name; })) name = base + " " + ++n;
    members.push({ name: name, on: true, age: "" });
    renderMembers();
  });
  CONDITIONS.forEach(function (name) {
    chip("h-conditions", name, false, function (button) {
      conditions[name] = !conditions[name];
      button.setAttribute("aria-pressed", conditions[name] ? "true" : "false");
    });
  });
  ADDONS.forEach(function (addon) {
    var label = el("label");
    label.className = "addon";
    var box = el("input");
    box.type = "checkbox";
    box.value = addon[0];
    var text = el("span", addon[0]);
    text.appendChild(el("small", addon[1]));
    label.appendChild(box);
    label.appendChild(text);
    $("h-addons").appendChild(label);
  });
  $("h-pincode").addEventListener("input", renderCover);
  renderMembers();

  $("health-enquire").addEventListener("click", function () {
    var people = chosen().map(function (m) { return m.name + (m.age ? " (" + m.age + ")" : ""); });
    var health = CONDITIONS.filter(function (name) { return conditions[name]; });
    var addons = Array.prototype.map.call($("h-addons").querySelectorAll("input:checked"), function (box) { return box.value; });
    var pin = $("h-pincode").value.trim();
    addToEnquiry("Health insurance enquiry." +
      (people.length ? " Members: " + people.join(", ") + "." : "") +
      (pin ? " Pincode: " + pin + "." : "") +
      (health.length ? " Pre-existing: " + health.join(", ") + "." : "") +
      " Cover: ₹" + lakh(chosenCover || suggestedCover()) + "." +
      (addons.length ? " Add-ons: " + addons.join(", ") + "." : "") +
      " " + healthSummary);
  });

  // Term: income multiple plus loans, less existing cover.
  var termSummary = "";
  function term() {
    var age = +$("t-age").value, income = +$("t-income").value;
    var loans = +$("t-loans").value, cover = +$("t-cover").value;
    var multiple = 60 - age > 25 ? 15 : 12;
    var estimate = Math.max(income * multiple + loans - cover, 0);
    $("t-age-val").textContent = age + " years";
    $("t-income-val").textContent = fmtINR(income);
    $("t-loans-val").textContent = fmtINR(loans);
    $("t-cover-val").textContent = fmtINR(cover);
    $("t-estimate").textContent = fmtINR(estimate);
    $("t-multiple").textContent = multiple + " × annual income";
    $("t-replace").textContent = fmtINR(income * multiple);
    $("t-loans-row").textContent = "+ " + fmtINR(loans);
    $("t-cover-row").textContent = "− " + fmtINR(cover);
    termSummary = "Term insurance enquiry. Estimated cover " + fmtINR(estimate) + ".";
  }
  $("term-enquire").addEventListener("click", function () { addToEnquiry(termSummary); });

  ["h-bill", "h-inflation", "h-years", "h-cover"].forEach(function (id) { $(id).addEventListener("input", health); });
  ["t-age", "t-income", "t-loans", "t-cover"].forEach(function (id) { $(id).addEventListener("input", term); });
  health();
  term();
})();
