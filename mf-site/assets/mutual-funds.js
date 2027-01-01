// Mutual fund directory: loads the AMFI-derived catalogue and renders a filterable grid.
// No return calculations, ratings or recommendations are done here.
(function () {
  "use strict";

  var CATALOG_URL = "assets/mf-catalog.json";
  var WHATSAPP = "918527095766";
  var PAGE_SIZE = 12;

  var state = {
    group: "",
    category: "",
    query: "",
    page: 1,
    catalog: null,
    schemes: []
  };

  var els = {};
  var groupOrder = [];
  var categoryByGroup = {};

  function qs(id) { return document.getElementById(id); }

  function onReady() {
    els.search = qs("mf-search");
    els.category = qs("mf-category");
    els.chips = qs("mf-group-chips");
    els.grid = qs("mf-scheme-grid");
    els.count = qs("mf-result-count");
    els.empty = qs("mf-empty");
    els.clear = qs("mf-clear-filters");
    els.more = qs("mf-load-more");
    els.note = qs("mf-source-note");
    els.fineprint = qs("mf-fineprint");

    if (!els.grid) return;

    Array.prototype.forEach.call(document.querySelectorAll(".mf-category-card"), function (card) {
      card.addEventListener("click", function () {
        setGroup(card.getAttribute("data-group") || "", true);
      });
    });

    if (els.search) {
      var timer;
      els.search.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.query = els.search.value.trim().toLowerCase();
          state.page = 1;
          render();
        }, 110);
      });
    }

    if (els.category) {
      els.category.addEventListener("change", function () {
        state.category = els.category.value;
        state.page = 1;
        render();
      });
    }

    if (els.clear) {
      els.clear.addEventListener("click", function () {
        state.group = "";
        state.category = "";
        state.query = "";
        state.page = 1;
        if (els.search) els.search.value = "";
        syncChips();
        renderCategoryOptions();
        render();
      });
    }

    if (els.more) {
      els.more.addEventListener("click", function () {
        state.page += 1;
        render();
      });
    }

    loadCatalog();
  }

  function loadCatalog() {
    fetch(CATALOG_URL, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.schemes) || !data.schemes.length) {
          throw new Error("Catalogue is empty");
        }
        state.catalog = data;
        state.schemes = data.schemes;
        groupOrder = (data.groups || []).map(function (g) { return g.name; });
        buildCategoryIndex();
        updateSummary();
        updateCategoryTiles();
        buildChips();
        renderCategoryOptions();
        render();
      })
      .catch(function () {
        if (els.count) {
          els.count.textContent = "The scheme directory is being refreshed. Please message us for the current list.";
        }
        if (els.empty) {
          els.empty.hidden = false;
          els.empty.querySelector("h3").textContent = "The directory is temporarily unavailable.";
          els.empty.querySelector("p").textContent = "Message us on WhatsApp and we will send you the current scheme list.";
        }
        if (els.more) els.more.hidden = true;
        if (els.fineprint) els.fineprint.hidden = true;
      });
  }

  function updateSummary() {
    var c = state.catalog;
    if (els.note && c) {
      els.note.textContent = "NJ Wealth scheme master · Regular Plan · Growth · " + c.count.toLocaleString("en-IN") +
        " schemes · NAV as on " + c.as_of + " (last working day) · Source: NJ Wealth + AMFI.";
    }
    if (els.fineprint && c) {
      els.fineprint.textContent = "Eligibility is taken from NJ Wealth's scheme master. Scheme names, categories and NAV are matched from AMFI's daily NAV file (" +
        c.as_of + "). The directory excludes Direct plans, bonus/IDCW options, ETFs, SIF/long-short products and FMPs. " +
        "This page does not calculate returns, rank schemes or recommend one. NAV is the net asset value per unit as reported to AMFI and changes daily.";
    }
    if (c) {
      Array.prototype.forEach.call(document.querySelectorAll("[data-mf-hero-count]"), function (el) {
        el.textContent = c.count.toLocaleString("en-IN");
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-mf-hero-asof]"), function (el) {
        el.textContent = c.as_of;
      });
    }
  }

  function updateCategoryTiles() {
    var counts = {};
    (state.catalog.groups || []).forEach(function (g) { counts[g.name] = g.count; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-group-count]"), function (el) {
      var name = el.getAttribute("data-group-count");
      var count = counts[name];
      if (!count) {
        el.textContent = "Explore schemes →";
        return;
      }
      el.textContent = count.toLocaleString("en-IN") + (count === 1 ? " scheme" : " schemes") + " →";
    });
  }

  function buildCategoryIndex() {
    categoryByGroup = { "": [] };
    groupOrder.forEach(function (g) { categoryByGroup[g] = []; });
    var seenAll = {};
    state.schemes.forEach(function (s) {
      if (!categoryByGroup[s.group]) categoryByGroup[s.group] = [];
      if (categoryByGroup[s.group].indexOf(s.category) === -1) categoryByGroup[s.group].push(s.category);
      if (!seenAll[s.category]) {
        seenAll[s.category] = true;
        categoryByGroup[""].push(s.category);
      }
    });
    ["", ...groupOrder].forEach(function (g) {
      categoryByGroup[g] = categoryByGroup[g].slice().sort(function (a, b) {
        return a.localeCompare(b);
      });
    });
  }

  function buildChips() {
    if (!els.chips) return;
    els.chips.innerHTML = "";
    var all = document.createElement("button");
    all.type = "button";
    all.className = "mf-chip";
    all.setAttribute("data-group", "");
    all.textContent = "All";
    els.chips.appendChild(all);

    groupOrder.forEach(function (name) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mf-chip";
      btn.setAttribute("data-group", name);
      btn.textContent = name;
      els.chips.appendChild(btn);
    });

    Array.prototype.forEach.call(els.chips.querySelectorAll(".mf-chip"), function (chip) {
      chip.addEventListener("click", function () {
        setGroup(chip.getAttribute("data-group") || "", false);
      });
    });
    syncChips();
  }

  function syncChips() {
    if (!els.chips) return;
    Array.prototype.forEach.call(els.chips.querySelectorAll(".mf-chip"), function (chip) {
      var active = (chip.getAttribute("data-group") || "") === state.group;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function setGroup(group, scroll) {
    state.group = group;
    state.category = "";
    state.page = 1;
    syncChips();
    renderCategoryOptions();
    render();
    if (scroll) {
      var directory = qs("directory");
      if (directory) directory.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderCategoryOptions() {
    if (!els.category) return;
    var current = state.category;
    var categories = categoryByGroup[state.group] || [];
    els.category.innerHTML = "";
    var all = document.createElement("option");
    all.value = "";
    all.textContent = "All categories";
    els.category.appendChild(all);
    categories.forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      els.category.appendChild(option);
    });
    if (current && categories.indexOf(current) !== -1) {
      els.category.value = current;
    } else {
      state.category = "";
      els.category.value = "";
    }
  }

  function filteredSchemes() {
    var rows = state.schemes;
    if (state.group) {
      rows = rows.filter(function (s) { return s.group === state.group; });
    }
    if (state.category) {
      rows = rows.filter(function (s) { return s.category === state.category; });
    }
    if (state.query) {
      var q = state.query;
      rows = rows.filter(function (s) {
        return (s.name + " " + s.amc + " " + s.category + " " + s.group).toLowerCase().indexOf(q) !== -1;
      });
    }
    return rows;
  }

  function render() {
    if (!state.catalog) return;
    var rows = filteredSchemes();
    var visible = rows.slice(0, state.page * PAGE_SIZE);
    if (els.grid) {
      els.grid.innerHTML = "";
      visible.forEach(function (s) { els.grid.appendChild(schemeCard(s)); });
    }
    if (els.empty) els.empty.hidden = rows.length !== 0;
    if (els.more) {
      els.more.hidden = rows.length <= visible.length;
      els.more.textContent = "Show more schemes (" + Math.max(0, rows.length - visible.length).toLocaleString("en-IN") + " left)";
    }
    if (els.count) {
      var where = state.group ? " in " + state.group : "";
      els.count.textContent = rows.length.toLocaleString("en-IN") + (rows.length === 1 ? " scheme" : " schemes") +
        where + (state.query ? " matching your search" : "");
    }
  }

  function schemeCard(scheme) {
    var card = document.createElement("article");
    card.className = "mf-scheme-card";

    var top = document.createElement("div");
    top.className = "mf-card-top";
    var pill = document.createElement("span");
    pill.className = "mf-pill";
    pill.textContent = scheme.group;
    var plan = document.createElement("span");
    plan.className = "mf-plan-tag";
    plan.textContent = "Regular · Growth";
    top.appendChild(pill);
    top.appendChild(plan);
    card.appendChild(top);

    var title = document.createElement("h3");
    title.className = "mf-card-title";
    title.textContent = scheme.name;
    card.appendChild(title);

    var amc = document.createElement("p");
    amc.className = "mf-card-amc";
    amc.textContent = scheme.amc;
    card.appendChild(amc);

    var meta = document.createElement("div");
    meta.className = "mf-card-meta";
    var category = document.createElement("span");
    category.className = "mf-card-category";
    category.textContent = scheme.category;
    var nav = document.createElement("span");
    nav.className = "mf-card-nav";
    if (typeof scheme.nav === "number") {
      nav.textContent = "NAV ₹" + scheme.nav.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) +
        " · " + scheme.nav_date;
    } else {
      nav.textContent = "NAV " + scheme.nav_date;
    }
    meta.appendChild(category);
    meta.appendChild(nav);
    card.appendChild(meta);

    var actions = document.createElement("div");
    actions.className = "mf-card-actions";
    var message = "Hello Phoneme Quant, I want to check this mutual fund scheme on NJ Wealth: " +
      scheme.name + " (" + scheme.amc + "), category " + scheme.category +
      ". Please confirm availability and explain the process.";
    var link = document.createElement("a");
    link.className = "mf-card-link";
    link.href = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(message);
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Ask about this scheme →";
    actions.appendChild(link);
    card.appendChild(actions);

    return card;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady);
  } else {
    onReady();
  }
})();
