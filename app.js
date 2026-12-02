(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var DATA = JSON.parse($("#projects-data").textContent);
  var P = DATA.projects;
  var byId = {};
  P.forEach(function (p, i) { byId[p.id] = i; });

  /* ---------- theme ---------- */
  var root = document.documentElement;
  $("#theme").addEventListener("click", function () {
    var t = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("theme", t); } catch (e) {}
  });

  /* ---------- search + filter ---------- */
  var q = $("#q"), cards = $$(".card"), chips = $$(".chip"), count = $("#count"), empty = $("#empty");
  var tag = "all";
  var grid = $("#grid");
  function layout() {
    var vis = cards.filter(function (c) { return !c.hidden; });
    var n = vis.length, wideNow = window.matchMedia("(min-width: 1100px)").matches, twoCol = window.matchMedia("(min-width: 700px)").matches;
    cards.forEach(function (c) { c.classList.remove("last", "big", "wide"); });
    grid.className = "grid n" + n + (n % 2 === 1 ? " odd" : "");
    if (n % 2 === 1) vis[n - 1].classList.add("last");
    if (n === 5) { vis[3].classList.add("big"); vis[4].classList.add("big"); }
    /* a lone card on a row is shown side by side (image left, text right) so the row is filled */
    if (n === 1 && twoCol) vis[0].classList.add("wide");
    else if (n % 2 === 1 && twoCol && !wideNow) vis[n - 1].classList.add("wide");
  }
  var rz;
  window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(layout, 120); });
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  var hay = cards.map(function (c) { return norm(c.getAttribute("data-search")); });

  function apply() {
    var terms = norm(q.value.trim()).split(/\s+/).filter(Boolean);
    var shown = 0;
    cards.forEach(function (c, i) {
      var okTag = tag === "all" || (" " + c.getAttribute("data-tags") + " ").indexOf(" " + tag + " ") > -1;
      var okQ = terms.every(function (t) { return hay[i].indexOf(t) > -1; });
      c.hidden = !(okTag && okQ);
      if (!c.hidden) shown++;
    });
    count.textContent = shown === cards.length ? "Showing all " + shown : "Showing " + shown + " of " + cards.length;
    empty.hidden = shown !== 0;
    layout();
  }
  layout();
  var timer;
  q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(apply, 60); });
  chips.forEach(function (ch) {
    ch.addEventListener("click", function () {
      tag = ch.getAttribute("data-tag");
      chips.forEach(function (o) { o.setAttribute("aria-pressed", String(o === ch)); });
      apply();
    });
  });
  $("#reset").addEventListener("click", function () {
    q.value = ""; tag = "all";
    chips.forEach(function (o) { o.setAttribute("aria-pressed", String(o.getAttribute("data-tag") === "all")); });
    apply(); q.focus();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "/" && document.activeElement !== q && !dlg.open && !/input|textarea/i.test(ev.target.tagName)) {
      ev.preventDefault(); q.focus();
    }
  });

  /* ---------- details dialog ---------- */
  var dlg = $("#dlg"), body = $("#d-body"), cur = -1, opener = null;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (k) { if (k) n.appendChild(k); });
    return n;
  }
  function list(items, cls) {
    return el("ul", { "class": cls }, items.map(function (t) { return el("li", { text: t }); }));
  }

  function render(i) {
    var p = P[i];
    var img = el("img", {
      src: "img/" + p.id + "-1280.webp", width: "1280", height: "800",
      alt: "Screenshot of " + p.name, decoding: "async"
    });
    var app = DATA.base + "/" + p.id + "/";
    var share = el("button", { "class": "btn", type: "button", text: "Share" });
    share.addEventListener("click", function () { shareLink(p); });
    var node = el("div", null, [
      el("div", { "class": "shot a-" + p.id }, [img]),
      el("div", { "class": "pad" }, [
        el("ul", { "class": "tags a-" + p.id }, p.tags.map(function (t) { return el("li", { "class": "tag", text: t }); })),
        el("h3", { id: "d-title", text: p.name }),
        el("p", { "class": "tagline", text: p.tagline }),
        el("p", { text: p.summary }),
        p.challenge ? el("p", { "class": "challenge" }, [el("span", { text: "Challenge" }), document.createTextNode(p.challenge)]) : null,
        el("h4", { text: "What it does" }), list(p.features, "list"),
        el("h4", { text: "Data" }), list(p.data, "pills"),
        el("h4", { text: "Built with" }), list(p.tech, "pills"),
        el("h4", { text: "Made for" }), el("p", { text: p.users }),
        el("h4", { text: "Licence" }), el("p", { text: p.license }),
        el("div", { "class": "actions" }, [
          el("a", { "class": "btn primary", href: app, target: "_blank", rel: "noopener noreferrer", text: "Open " + p.name + " ↗" }),
          el("a", { "class": "btn", href: DATA.gh + "/" + p.id, target: "_blank", rel: "noopener noreferrer", text: "Source code" }),
          share
        ])
      ])
    ]);
    body.replaceChildren(node);
    body.scrollTop = 0;
    $("#d-pos").textContent = (i + 1) + " / " + P.length;
    $("#d-prev").disabled = i === 0;
    $("#d-next").disabled = i === P.length - 1;
  }

  function open(id, push) {
    var i = byId[id];
    if (i === undefined) return;
    cur = i;
    render(i);
    if (!dlg.open) {
      opener = document.activeElement;
      if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
      document.body.style.overflow = "hidden";
    }
    var h = "#p/" + id;
    if (location.hash !== h) {
      if (push) history.pushState({ p: id }, "", h); else history.replaceState({ p: id }, "", h);
    }
    $("#d-close").focus();
  }
  function close(fromHistory) {
    if (!dlg.open) return;
    if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open");
  }
  dlg.addEventListener("close", function () {
    document.body.style.overflow = "";
    if (/^#p\//.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + "#projects");
    if (opener && opener.focus) opener.focus();
  });
  dlg.addEventListener("click", function (ev) { if (ev.target === dlg) close(); });
  $("#d-close").addEventListener("click", function () { close(); });
  $("#d-prev").addEventListener("click", function () { if (cur > 0) open(P[cur - 1].id); });
  $("#d-next").addEventListener("click", function () { if (cur < P.length - 1) open(P[cur + 1].id); });
  dlg.addEventListener("keydown", function (ev) {
    if (ev.key === "ArrowLeft" && cur > 0) open(P[cur - 1].id);
    if (ev.key === "ArrowRight" && cur < P.length - 1) open(P[cur + 1].id);
  });
  /* swipe between projects on touch screens */
  var sx = null, sy = null;
  dlg.addEventListener("touchstart", function (ev) { sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; }, { passive: true });
  dlg.addEventListener("touchend", function (ev) {
    if (sx === null) return;
    var dx = ev.changedTouches[0].clientX - sx, dy = ev.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) {
      if (dx < 0 && cur < P.length - 1) open(P[cur + 1].id);
      if (dx > 0 && cur > 0) open(P[cur - 1].id);
    }
    sx = null;
  }, { passive: true });

  document.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest("[data-open]");
    if (!t) return;
    ev.preventDefault();
    open(t.getAttribute("data-open"), true);
  });
  function fromHash() {
    var m = /^#p\/([\w-]+)$/.exec(location.hash);
    if (m && byId[m[1]] !== undefined) open(m[1]); else if (dlg.open) close();
  }
  window.addEventListener("popstate", fromHash);
  fromHash();

  /* ---------- share ---------- */
  var toastT;
  function toast(msg) {
    var t = $(".toast") || document.body.appendChild(el("div", { "class": "toast", role: "status" }));
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function shareLink(p) {
    var url = location.origin + location.pathname + "#p/" + p.id;
    if (navigator.share) {
      navigator.share({ title: p.name, text: p.tagline, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { toast("Link copied"); }, function () { toast(url); });
    } else { toast(url); }
  }

  /* ---------- nav highlight ---------- */
  if ("IntersectionObserver" in window) {
    var links = $$("nav a");
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["projects", "compare"].forEach(function (id) { io.observe(document.getElementById(id)); });
  }

  /* ---------- offline / instant repeat visits ---------- */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
