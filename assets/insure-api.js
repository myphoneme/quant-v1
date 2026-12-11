// Phoneme Quant insurance page: the link to the Phoneme API (api.phoneme.in/insure/v1).
// Exposes window.PQAPI: lead(), vehicle(), toast(). Premiums on the page stay illustrative;
// only enquiries and vehicle lookups go to the API.
(function () {
  "use strict";
  var API = "https://api.phoneme.in/insure/v1";
  var TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  var siteKey = "";
  var ready = null;

  // CAPTCHA (Cloudflare Turnstile): on only when the API gives a site key.
  function captchaReady() {
    if (ready) return ready;
    ready = fetch(API + "/config")
      .then(function (res) { return res.ok ? res.json() : {}; })
      .then(function (config) {
        siteKey = (config && config.turnstile_site_key) || "";
        if (!siteKey || window.turnstile) return;
        return new Promise(function (resolve, reject) {
          var script = document.createElement("script");
          script.src = TURNSTILE;
          script.async = true;
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      })
      .catch(function () { siteKey = siteKey || ""; });
    return ready;
  }

  // One fresh token per request (each token works once). Invisible unless Cloudflare
  // wants the visitor to interact, then the box shows at the bottom of the screen.
  function captchaToken() {
    return captchaReady().then(function () {
      if (!siteKey || !window.turnstile) return "";
      return new Promise(function (resolve) {
        var box = document.createElement("div");
        box.className = "pq-captcha";
        document.body.appendChild(box);
        var done = false;
        var id = null;
        function finish(token) {
          if (done) return;
          done = true;
          try { if (id !== null) window.turnstile.remove(id); } catch (e) { /* already gone */ }
          box.remove();
          resolve(token || "");
        }
        try {
          id = window.turnstile.render(box, {
            sitekey: siteKey,
            appearance: "interaction-only",
            callback: finish,
            "error-callback": function () { finish(""); },
            "expired-callback": function () { finish(""); }
          });
        } catch (e) { finish(""); }
        setTimeout(function () { finish(""); }, 60000);
      });
    });
  }

  function post(path, body, timeoutMs) {
    return captchaToken().then(function (token) {
      var headers = { "Content-Type": "application/json" };
      if (token) headers["X-Turnstile-Token"] = token;
      var abort = new AbortController();
      var timer = setTimeout(function () { abort.abort(); }, timeoutMs || 20000);
      return fetch(API + path, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(body),
        signal: abort.signal
      }).finally(function () { clearTimeout(timer); });
    });
  }

  var PRODUCTS = {
    "health": "health", "car": "motor", "two-wheeler": "motor",
    "term-life": "term", "travel": "travel", "personal-accident": "accident"
  };

  // Save an enquiry and tell the visitor how it went.
  // Resolves true when the API stored it, false otherwise (never rejects).
  var tracking = { channel: "", campaign_id: null };
  function setTracking(t) {
    if (!t) return;
    if (t.channel) tracking.channel = String(t.channel).slice(0, 20).toLowerCase();
    var id = Number(t.campaign_id);
    if (id > 0) tracking.campaign_id = id;
  }
  function lead(slug, name, mobile, details, regNo, email) {
    var lines = [];
    Object.keys(details || {}).forEach(function (key) {
      var value = details[key];
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        lines.push(key + ": " + String(value).trim());
      }
    });
    var body = {
      name: String(name || "").trim().slice(0, 100),
      contact: String(mobile || "").trim(),
      product: PRODUCTS[slug] || "other",
      message: lines.join("; ").slice(0, 1000),
      source_page: ("insure/" + slug).slice(0, 100),
      consent: true,
      website: ""
    };
    var mail = String(email || "").trim().slice(0, 120);
    if (mail) body.email = mail;
    // attribute the enquiry to the campaign that brought the visitor here
    if (tracking.channel) body.channel = tracking.channel;
    if (tracking.campaign_id) body.campaign_id = tracking.campaign_id;
    var reg = String(regNo || "").toUpperCase().replace(/[\s-]/g, "");
    if (reg) body.reg_no = reg;
    return post("/leads", body)
      .then(function (res) {
        if (res.status === 400 && body.reg_no) { // a number the API does not accept: send without it
          delete body.reg_no;
          body.message = ("Registration (as typed): " + reg + "; " + body.message).slice(0, 1000);
          return post("/leads", body);
        }
        return res;
      })
      .then(function (res) { return res.ok; })
      .catch(function () { return false; })
      .then(function (ok) {
        toast(ok ? "Thank you. Our team will contact you about this enquiry."
                 : "We could not send your details. Please call 8527095766 or chat with us on WhatsApp.",
              ok ? "" : "error");
        return ok;
      });
  }

  // Vehicle facts for a registration number. Resolves {ok, data} or {ok: false, message}.
  function vehicle(regNo) {
    var reg = String(regNo || "").toUpperCase().replace(/[\s-]/g, "");
    var message = "Vehicle lookup is not available right now.";
    return post("/vehicle/lookup", { reg_no: reg, consent: true }, 35000)
      .then(function (res) {
        if (res.status === 400) message = "This registration number was not recognised.";
        if (res.status === 403) message = "The security check failed. Please refresh the page and try again.";
        if (res.status === 404) message = "No record was found for this number.";
        if (res.status === 429) message = "Too many checks right now. Please try again later.";
        if (!res.ok) throw new Error("lookup failed");
        return res.json();
      })
      .then(function (data) {
        if (!data || (!data.make && !data.model)) throw new Error("empty record");
        return { ok: true, data: data };
      })
      .catch(function () { return { ok: false, message: message }; });
  }

  // Short message at the bottom of the screen.
  function toast(text, kind) {
    var el = document.createElement("div");
    el.className = "pq-toast" + (kind === "error" ? " pq-toast-error" : "");
    el.setAttribute("role", "status");
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, kind === "error" ? 9000 : 5000);
  }

  var style = document.createElement("style");
  style.textContent =
    ".pq-captcha{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:1000}" +
    ".pq-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:1001;max-width:min(520px,calc(100% - 32px));" +
    "background:#111a30;color:#fff;padding:12px 18px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.2);font-size:15px}" +
    ".pq-toast-error{background:#b42318}";
  document.head.appendChild(style);

  captchaReady();
  window.PQAPI = { lead: lead, vehicle: vehicle, toast: toast, setTracking: setTracking };
})();
