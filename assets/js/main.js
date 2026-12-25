/* QR Tools Hub: theme, mobile nav, homepage search, recently used. */
(function () {
  "use strict";
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem("qr-theme");
    if (saved) root.setAttribute("data-theme", saved);
    else if (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches)
      root.setAttribute("data-theme", "dark");
  } catch (e) {}

  document.addEventListener("DOMContentLoaded", function () {
    var toggle = document.querySelector("#theme-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", next);
        try { localStorage.setItem("qr-theme", next); } catch (e) {}
      });
    }
    var burger = document.querySelector("#nav-toggle");
    var nav = document.querySelector("#main-nav");
    if (burger && nav) {
      burger.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        burger.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    /* homepage instant search */
    var search = document.querySelector("#tool-search");
    if (search) {
      var cards = Array.prototype.slice.call(document.querySelectorAll(".tool-card"));
      var empty = document.querySelector("#search-empty");
      search.addEventListener("input", function () {
        var q = search.value.trim().toLowerCase();
        var visible = 0;
        cards.forEach(function (card) {
          var hit = !q || card.getAttribute("data-search").indexOf(q) !== -1;
          card.hidden = !hit;
          if (hit) visible++;
        });
        if (empty) empty.hidden = visible !== 0;
        document.querySelectorAll(".tools-section").forEach(function (sec) {
          var any = sec.querySelector(".tool-card:not([hidden])");
          sec.hidden = !any;
        });
      });
    }

    /* recently used (tool pages record, homepage shows) */
    try {
      var tool = window.QR_TOOL;
      if (tool && tool.slug) {
        var list = JSON.parse(localStorage.getItem("qr-recent") || "[]");
        list = list.filter(function (s) { return s !== tool.slug; });
        list.unshift(tool.slug);
        localStorage.setItem("qr-recent", JSON.stringify(list.slice(0, 4)));
      }
      var recentWrap = document.querySelector("#recent-section");
      if (recentWrap) {
        var slugs = JSON.parse(localStorage.getItem("qr-recent") || "[]");
        var grid = document.querySelector("#recent-grid");
        var shown = 0;
        slugs.forEach(function (slug) {
          var card = document.querySelector('.tool-card[data-slug="' + slug + '"]');
          if (card && grid) { grid.appendChild(card.cloneNode(true)); shown++; }
        });
        recentWrap.hidden = shown === 0;
      }
    } catch (e) {}
  });
})();
