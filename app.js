/* Mmaah Dashboard. Reine Oberfläche, alle Inhalte kommen aus data.js (gebaut von build.py).
   Aufbau: Reiter oben = Gruppen (D.nav), Glas Pillen neben dem Titel = Unterseiten, Dock links = Schnellzugriff.
   Standorte und Projekte mit Viewer bekommen die 3D Ansicht eingebettet, sie lädt erst beim Klick. */
(function () {
  "use strict";
  var D = window.PZ;
  if (!D) { document.body.innerHTML = "<p style='padding:40px'>data.js fehlt. Bitte build.py ausführen.</p>"; return; }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmtSize = function (b) { return b >= 1e9 ? (b / 1e9).toFixed(1).replace(".", ",") + " GB" : b >= 1e6 ? Math.round(b / 1e6) + " MB" : b >= 1e3 ? Math.round(b / 1e3) + " KB" : b + " B"; };
  var fmtDur = function (s) { s = Math.round(s); var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; };
  var nf = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
  var norm = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss"); };
  var enc = function (p) { return p.split("/").map(encodeURIComponent).join("/"); };
  var MOTION = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (MOTION) document.documentElement.classList.add("js-motion");

  /* ---------- Symbole (eine Strichstärke, eigene Pfade) ---------- */
  var P = {
    home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10", star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    book: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13", image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5v.01",
    doc: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6", flag: "M5 21V4M5 4h11l-2 4 2 4H5",
    link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1", search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
    download: "M12 4v11M7 11l5 5 5-5M5 20h14", all: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    chev: "M9 6l6 6-6 6", back: "M15 6l-6 6 6 6", frame: "M4 4h16v16H4zM8 8h8v8H8z", ext: "M14 4h6v6M20 4l-9 9M18 13v6H5V6h6",
    sun: "M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    moon: "M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z", cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
    chair: "M7 3v10h10V3M6 13h12M7 13l-1 8M17 13l1 8M9 17h6", cone: "M12 3l6 17H6zM8.5 13h7M10 8.5h4M4 20h16",
    zip: "M5 4h10l4 4v12H5zM10 4v6h2v2h-2v2h2M10 18h2", megaphone: "M3 10v4h4l6 4V6L7 10zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11",
    box: "M3 7.5L12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9", folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", car: "M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM7.5 19v2M16.5 19v2M5 11h14M7.5 13.5v.01M16.5 13.5v.01",
    expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", shrink: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5", x: "M6 6l12 12M18 6L6 18",
    dots: "M5 12h.01M12 12h.01M19 12h.01", play: "M8 5v14l11-7z", info: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8v.01"
  };
  var ic = function (n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (P[n] || P.doc) + '"/></svg>'; };

  /* ---------- Daten aufbereiten ---------- */
  var IT = D.items;
  var GBY = {}; D.groups.forEach(function (g) { (GBY[g.sec] = GBY[g.sec] || []).push(g); });
  var SEC_OF = {}; D.groups.forEach(function (g) { g.ids.forEach(function (i) { if (!SEC_OF[i]) SEC_OF[i] = [g.sec, g.title]; }); });
  var ZIPS = {}; (D.zips || []).forEach(function (z) { ZIPS[z.id] = z; });
  var ALL_IDS = Object.keys(SEC_OF);
  var TYPE_LABEL = { image: "Bild", video: "Video", pdf: "PDF", text: "Text", web: "Seite", design: "Design", audio: "Audio", data: "Datei", model: "3D" };
  var NAVG = D.nav, GRP = {}, SEC2G = {}, SECL = {};
  NAVG.forEach(function (g) { GRP[g.id] = g; g.items.forEach(function (i) { SEC2G[i[0]] = g.id; SECL[i[0]] = i[1]; }); });
  var PROJ = {}; (D.proj || []).forEach(function (p) { PROJ[p.id] = p; });
  var KX = {}; D.kontext.forEach(function (k) { KX[k.id] = k; });
  var WEB = {}; D.webapps.forEach(function (w) { if (w.sec) WEB[w.sec] = w; });
  var secIds = function (s) { var out = [], seen = {}; (GBY[s] || []).forEach(function (g) { g.ids.forEach(function (i) { if (!seen[i]) { seen[i] = 1; out.push(i); } }); }); return out; };
  var secCount = function (s) { return secIds(s).length; };
  var famOf = function (g) { return g.title.split(": ")[0]; };
  var gHref = function (g) { return "#/" + (g.items.length === 1 ? g.items[0][0] : g.id); };

  /* ---------- Hilfen ---------- */
  function toast(t) { var e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(function () { e.classList.remove("on"); }, 2000); }
  function copy(t, msg) {
    var done = function () { toast(msg || "Kopiert"); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fb); else fb();
    function fb() { var a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); done(); } catch (e) { toast("Kopieren nicht möglich"); } a.remove(); }
  }
  function rise(text) {
    var k = 0, step = text.length > 34 ? 12 : 20;
    var vis = text.split(" ").map(function (w) { return '<span class="w">' + Array.from(w).map(function (c) { return '<span class="c" style="--i:' + (k++ * step / 20) + '">' + esc(c) + "</span>"; }).join("") + "</span>"; }).join(" ");
    return '<span class="sr">' + esc(text) + '</span><span aria-hidden="true">' + vis + "</span>";
  }
  /* lange Wörter wie VERPACKUNGSFAMILIE nie mitten im Wort umbrechen: Schrift verkleinern, bis die Zeile passt */
  function fitTitle(root) {
    var h = $(".ph h1", root); if (!h) return;
    h.style.fontSize = "";
    var fs = parseFloat(getComputedStyle(h).fontSize), words = $$(".w", h), guard = 0;
    var tooWide = function () { var max = h.parentElement.clientWidth; return words.some(function (w) { return w.offsetWidth > max + 1; }); };
    while (tooWide() && guard++ < 24 && fs > 22) { fs -= 2; h.style.fontSize = fs + "px"; }
  }
  function countUp(root) {
    $$("[data-count]", root).forEach(function (el) {
      var to = +el.getAttribute("data-count");
      if (!MOTION || to < 10) { el.textContent = nf(to); return; }
      var t0 = performance.now(), dur = 1100;
      (function f(t) { var p = Math.min(1, (t - t0) / dur), e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p); el.textContent = nf(Math.round(to * e)); if (p < 1) requestAnimationFrame(f); })(t0);
    });
  }
  function coverOf(sec) {
    var p = PROJ[sec], id = p && p.cover;
    if (!id || !IT[id]) id = secIds(sec).filter(function (i) { return IT[i].th; })[0];
    return id ? IT[id] : null;
  }
  function projCount(sec) {
    if (sec === "logos") return D.logos.length + " Logos";
    if (sec === "kontext") return D.kontext.length + " Steckbriefe";
    if (sec === "web") return D.webapps.length + " Seiten";
    var n = secCount(sec); return n ? nf(n) + (n === 1 ? " Datei" : " Dateien") : "Noch keine Dateien";
  }

  /* ---------- Hell und Dunkel ---------- */
  function themeMode() { try { var m = localStorage.getItem("pz-theme"); return m === "light" || m === "dark" ? m : "auto"; } catch (e) { return "auto"; } }
  function effTheme() { var m = themeMode(); return m === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : m; }
  function applyTheme() {
    var t = effTheme(); document.documentElement.setAttribute("data-theme", t);
    $$("[data-theme-btn]").forEach(function (b) {
      b.setAttribute("aria-label", t === "dark" ? "Zu hell wechseln" : "Zu dunkel wechseln");
      var i = $(".ti", b); if (i) i.innerHTML = ic(t === "dark" ? "sun" : "moon");
      var tip = $(".tip", b); if (tip) tip.textContent = t === "dark" ? "Hell" : "Dunkel";
      var lb = $(".lbx", b); if (lb) lb.textContent = t === "dark" ? "Hell" : "Dunkel";
    });
    var m = $('meta[name="theme-color"]'); if (m) m.setAttribute("content", t === "dark" ? "#16060D" : "#FCFAF7");
  }
  function toggleTheme(btn) {
    var swap = function () { try { localStorage.setItem("pz-theme", effTheme() === "dark" ? "light" : "dark"); } catch (e) {} applyTheme(); };
    if (!MOTION || !document.startViewTransition || !btn) { swap(); return; }
    var r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, root = document.documentElement.style;
    root.setProperty("--vx", x + "px"); root.setProperty("--vy", y + "px");
    root.setProperty("--vr", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px");
    document.startViewTransition(swap);
  }

  /* ---------- Rahmen: Dock, Reiter, Handy Leiste, Mehr Sheet ---------- */
  function buildChrome() {
    var dk = function (href, icon, label, key, title) { return '<a class="dk" href="' + href + '" data-dock="' + key + '"' + (title ? ' title="' + esc(title) + '"' : "") + '><span class="ti">' + ic(icon) + "</span>" + esc(label) + "</a>"; };
    $("#dock").innerHTML = dk("#/start", "home", "Start", "start") +
      '<button class="dk" type="button" data-act="search" title="Alles durchsuchen (⌘K)"><span class="ti">' + ic("search") + "</span>Suche</button>" +
      dk("#/alle", "all", "Dateien", "alle", "Alle Dateien") + dk("#/downloads", "download", "Downloads", "downloads", "Downloads als ZIP") + dk("#/kontext", "book", "Fakten", "kontext", "Projekte und Fakten") +
      '<hr><button class="dk" type="button" data-theme-btn><span class="ti"></span><span class="lbx"></span></button>';
    $("#tabs").innerHTML = '<span class="ind" aria-hidden="true"></span><div class="tl">' +
      NAVG.map(function (g) { return '<a href="' + gHref(g) + '" data-g="' + g.id + '">' + esc(g.t) + "</a>"; }).join("") +
      '</div><div class="hl" aria-hidden="true">' + NAVG.map(function (g) { return "<span>" + esc(g.t) + "</span>"; }).join("") + "</div>";
    var md = function (href, icon, label, key) { return '<a class="dk" href="' + href + '" data-mdock="' + key + '"><span class="ti">' + ic(icon) + "</span>" + esc(label) + "</a>"; };
    $("#mdock").innerHTML = md("#/start", "home", "Start", "start") + md("#/standorte", "flag", "Standorte", "standorte") + md("#/kampagnen", "megaphone", "Kampagnen", "kampagnen") +
      '<button class="dk" type="button" data-act="search"><span class="ti">' + ic("search") + "</span>Suche</button>" +
      '<button class="dk" type="button" data-act="more" data-mdock="more" aria-haspopup="dialog"><span class="ti">' + ic("dots") + "</span>Mehr</button>";
    $("#moreB").innerHTML = '<div class="sh-hd"><h2 id="moreT">Alle Bereiche</h2><button class="icon-btn" type="button" data-act="more-x" aria-label="Schließen">' + ic("x") + "</button></div>" + NAVG.map(function (g) {
      return '<div class="sh-g"><h3>' + esc(g.t) + '</h3><div class="chips">' + g.items.map(function (i) { return '<a class="chip" href="#/' + i[0] + '">' + ic(i[2]) + esc(i[1]) + "</a>"; }).join("") + "</div></div>";
    }).join("") + '<div class="sh-g"><h3>Werkzeuge</h3><div class="chips"><a class="chip" href="#/alle">' + ic("all") + 'Alle Dateien</a><a class="chip" href="#/downloads">' + ic("zip") + 'Downloads</a><button class="chip" type="button" data-theme-btn><span class="ti"></span><span class="lbx"></span></button></div></div>';
    $("#stand").textContent = "Stand " + D.stand;
    $("#searchTop").innerHTML = ic("search"); $("#srIc").innerHTML = ic("search"); $("#lbDlI").innerHTML = ic("download");
    $("#lbX").innerHTML = ic("x"); $("#drX").innerHTML = ic("x"); $("#lbPrev").innerHTML = ic("back"); $("#lbNext").innerHTML = ic("chev");
  }

  var TAB = { g: null };
  function placeTab(gid, animate) {
    var tabs = $("#tabs"), a = gid && $('a[data-g="' + gid + '"]', tabs);
    $$("a[data-g]", tabs).forEach(function (x) { if (x === a) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
    if (!a || !tabs.offsetWidth) { tabs.classList.add("off"); TAB.g = null; return; }
    var l = a.offsetLeft + 5, r = tabs.clientWidth - (l + a.offsetWidth);
    var was = TAB.g !== null && !tabs.classList.contains("off");
    tabs.classList.remove("go-r", "go-l");
    if (animate && was && MOTION) { tabs.classList.add("anim", l > TAB.l ? "go-r" : "go-l"); } else tabs.classList.remove("anim");
    tabs.style.setProperty("--l", l + "px"); tabs.style.setProperty("--r", r + "px");
    tabs.classList.remove("off"); TAB.g = gid; TAB.l = l;
    if (tabs.scrollWidth > tabs.clientWidth) { var c = a.offsetLeft - (tabs.clientWidth - a.offsetWidth) / 2; tabs.scrollTo({ left: c, behavior: animate && MOTION ? "smooth" : "auto" }); }
  }

  /* ---------- Seitenkopf ---------- */
  function pageHead(title, gid, cur, lead, actions) {
    var g = gid && GRP[gid], subs = "";
    if (g && g.items.length > 1) subs = '<nav class="subs pane" aria-label="Unterseiten von ' + esc(g.t) + '">' + g.items.map(function (i) {
      return '<a href="#/' + i[0] + '"' + (i[0] === cur ? ' aria-current="page"' : "") + ">" + esc(i[1]) + "</a>";
    }).join("") + "</nav>";
    return '<div class="ph"><h1 class="rise">' + rise(title) + "</h1>" + subs + "</div>" + (lead ? '<p class="lead">' + esc(lead) + "</p>" : "") + (actions ? '<div class="ph-act">' + actions + "</div>" : "");
  }

  /* ---------- Karten ---------- */
  var CTX = {};
  function card(it, ctx, opt) {
    opt = opt || {};
    var vid = it.t === "video", doc = it.t === "pdf";
    var inner = it.th ? '<img src="' + esc(it.th) + '" alt="" loading="lazy" decoding="async">' : '<span class="ext">' + esc(it.e) + "</span>";
    if (vid) inner += '<span class="play">' + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></span>' + (it.d ? '<span class="badge">' + fmtDur(it.d) + "</span>" : "");
    if (it.t === "model") inner += '<span class="badge">' + (it.e === "glb" ? "3D drehbar" : "3D " + esc(it.e.toUpperCase())) + "</span>";
    if (doc && it.pg) inner += '<span class="badge">' + it.pg + (it.pg === 1 ? " Seite" : " Seiten") + "</span>";
    var sub = esc(it.e.toUpperCase()) + ", " + fmtSize(it.s);
    if (opt.sec && SEC_OF[it.id]) sub = esc(SEC_OF[it.id][1]) + ", " + sub;
    return '<article class="it' + (opt.land != null ? " land" : "") + '"' + (opt.land != null ? ' style="--d:' + opt.land + '"' : "") + '><button class="it-th' + (doc ? " doc" : "") + (it.a || !it.th ? " tr" : "") + '" type="button" data-open="' + it.id + '" data-ctx="' + ctx + '" aria-label="' + esc(it.n) + ' öffnen">' + inner + "</button>" +
      '<div class="it-meta"><b title="' + esc(it.n) + '">' + esc(it.n) + "</b><span>" + sub + "</span></div>" +
      (it.x ? '<span class="dl off" title="In der Online Fassung nicht enthalten, Original auf Anfrage" aria-label="Download nur auf Anfrage">' + ic("download") + "</span>" :
        '<a class="dl" href="' + esc(it.p) + '" download' + (it.dn ? '="' + esc(it.dn) + '"' : "") + ' aria-label="' + esc(it.n) + ' herunterladen" title="' + (it.lq ? "Herunterladen (Web Qualität)" : "Herunterladen") + '">' + ic("download") + "</a>") + "</article>";
  }
  function zipBtn(zid, label) {
    var z = ZIPS[zid]; if (!z) return "";
    return '<a class="btn sm or" href="' + esc(z.href) + '" download>' + ic("zip") + esc(label || "Alles als ZIP") + ", " + fmtSize(z.s) + "</a>";
  }
  function projCard(p, d) {
    var cv = coverOf(p.id), w = WEB[p.id], im;
    if (p.id === "logos") im = '<div class="pc-im logo"><img src="media/logo.svg" alt="" loading="lazy"></div>';
    else if (cv && (cv.th || cv.pv)) im = '<div class="pc-im"><img src="' + esc(cv.th) + '" alt="" loading="lazy" decoding="async">';
    else im = '<div class="pc-im empty">' + ic(GRP[p.gruppe] ? (p.id === "kontext" ? "book" : p.id === "web" ? "link" : GRP[p.gruppe].ic) : "frame");
    if (p.id !== "logos") im += (p.nr ? '<span class="tag nr">Projekt ' + esc(p.nr) + "</span>" : "") + (w ? '<span class="tag vw-badge">' + (/3D/.test(w.t) ? ic("cube") + "3D Ansicht" : ic("play") + "Live Seite") + "</span>" : "") + "</div>";
    return '<a class="pc pane land" style="--d:' + d + '" href="#/' + p.id + '">' + im + '<div class="pc-bd"><h3>' + esc(p.t) + '</h3><span class="o">' + esc(p.ort || "") + "</span></div>" +
      '<div class="pc-ft"><span class="st">' + esc(p.status || "") + '</span><span class="ct">' + projCount(p.id) + "</span></div></a>";
  }

  /* ---------- Start: 3D Deutschlandkarte als Hero, darunter To Do und Projekte (Nader 05.12.2026: cooler, minimalistischer) ---------- */
  var KARTE = null;   /* laufende Karte, wird beim Seitenwechsel aufgeräumt */
  function ortListe(O) {
    var by = {}, order = [];
    O.forEach(function (o) { var c = o.art === "hq" ? "Headquarter" : o.stadt; if (!by[c]) { by[c] = []; order.push(c); } by[c].push(o); });
    return '<div class="k-list pane" id="kList" hidden><div class="kl-hd"><h2>Alle Orte</h2><button class="icon-btn kl-x" type="button" aria-label="Liste schließen">' + ic("x") + '</button></div><div class="kl-cols">' + order.map(function (c) {
      return '<section class="kl-g"><h3>' + esc(c) + (by[c].length > 1 ? " <em>" + by[c].length + "</em>" : "") + "</h3><ul>" + by[c].map(function (o) {
        var acts = o.art === "hq" ? '<a class="btn sm" href="#/logos">' + ic("star") + "Markenelemente</a>" :
          (o.viewer ? '<a class="btn sm or" href="#/' + esc(o.sec) + '/3d">' + ic("cube") + "Laden in 3D</a>" : "") + (o.sec ? '<a class="btn sm" href="#/' + esc(o.sec) + '">Projekt</a>' : "");
        return '<li><button class="kl-o" type="button" data-ort="' + esc(o.id) + '"><b>' + esc(o.art === "hq" ? "Nostitzstraße, Kreuzberg" : o.name) + "</b><span>" + esc(o.adresse) + "</span><em>" + esc(o.status) + "</em></button>" + (acts ? '<span class="kl-a">' + acts + "</span>" : "") + "</li>";
      }).join("") + "</ul></section>";
    }).join("") + "</div></div>";
  }
  function tageBis(iso) {   /* ganze Tage vom heutigen Datum bis zum Datum (beide um Mitternacht) */
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return null;
    var z = new Date(+m[1], +m[2] - 1, +m[3]), h = new Date(); h = new Date(h.getFullYear(), h.getMonth(), h.getDate());
    return Math.round((z - h) / 864e5);
  }
  function viewStart() {
    var O = D.orte || [], nL = O.filter(function (o) { return o.art !== "hq"; }).length, E = D.eroeffnung;
    /* Startseite 1:1 nach Naders Zielbild (05.12.2026): Logo und Titel oben, Karte frei links, dunkles Panel rechts mit Menü, Countdown, To Do, Zuletzt fertig. Darunter nichts. */
    var cd = "";
    if (E) {
      var t = tageBis(E.datum);
      cd = '<section class="s-cd"' + (E.hinweis ? ' title="' + esc(E.hinweis) + '"' : "") + "><h2>" + (t != null && t > 0 ? "Tage bis " + esc(E.name) : esc(E.name)) + "</h2>" +
        (t != null && t > 0 ? (E.sec ? '<a class="s-big" href="#/' + esc(E.sec) + '">' : '<p class="s-big">') + '<span aria-hidden="true">' + t + '</span><span class="sr">' + t + (t === 1 ? " Tag" : " Tage") + (E.hinweis ? ", " + esc(E.hinweis) : "") + "</span>" + (E.sec ? "</a>" : "</p>") : '<p class="s-open">' + esc(E.name) + " ist offen</p>") + "</section>";
    }
    var todo = '<section class="s-box s-todo"><h2>To Do</h2>' + ((D.todos || []).length ? '<ul class="s-tl">' + D.todos.map(function (t) {
      var inner = '<span class="s-cb" aria-hidden="true"></span><span class="s-tt">' + esc(t.t) + "</span>";
      return "<li>" + (t.sec ? '<a href="#/' + esc(t.sec) + '" title="' + esc((PROJ[t.sec] || {}).t || SECL[t.sec] || "Zum Projekt") + '">' + inner + "</a>" : "<div>" + inner + "</div>") + "</li>";
    }).join("") + "</ul>" : '<p class="s-note">Nichts offen.</p>') + "</section>";
    var last = '<section class="s-box s-last"><h2>Zuletzt fertig</h2><ul>' + (D.zuletzt || []).map(function (z) {
      var it = z.id && IT[z.id];
      return '<li><a href="#/' + esc(z.sec) + '"><span class="s-th">' + (it && it.th ? '<img src="' + esc(it.th) + '" alt="" loading="lazy" decoding="async">' : "") + '</span><span class="s-lx"><span class="s-lt">' + esc(z.t) + "</span>" + (SECL[z.sec] ? '<span class="s-ls">' + esc(SECL[z.sec]) + "</span>" : "") + "</span></a></li>";
    }).join("") + "</ul></section>";
    var nav = '<nav class="s-nav" aria-label="Bereiche">' + NAVG.map(function (g, i) { return '<a href="' + gHref(g) + '"' + (i === 0 ? ' class="on"' : "") + ">" + esc(g.t) + "</a>"; }).join("") + "</nav>";
    return '<section class="s-hero k-hero" data-mode="overview" aria-labelledby="sTitel">' +
      '<div class="s-head"><a class="s-logo" href="#/logos" aria-label="mmaah! Korean Street Food, zu den Grafikdateien"><img src="media/logo_ksf.svg" alt="mmaah! Korean Street Food" width="2208" height="795" translate="no"></a>' +
        '<h1 class="s-h1" id="sTitel">' + nL + " Läden</h1></div>" +
      '<div class="s-panel">' + nav + '<div class="s-tiles">' + cd + todo + last + presseBox() + "</div></div>" +
      '<div class="s-map"><div class="k-stage"><div class="k-load" role="status"><span class="spin" aria-hidden="true"></span>Karte wird geladen</div></div>' +
      '<div class="k-marks" role="group" aria-label="Orte auf der Karte"></div>' +
      '<div class="k-panel" role="region" aria-label="Infos zum Ort" hidden></div></div>' +
      ortListe(O) +
      '<p class="s-credit">Karte: Höhen Terrain Tiles (Mapzen, AWS Open Data) mit SRTM, GMTED und EU-DEM (Copernicus, EU). Umriss Natural Earth. Läden mmaah.de/locations, Stand 05.12.2026.</p>' +
      "</section>";
  }
  /* ---------- Presse (Nader 05.12.2026): neueste Artikel zu Mmaah, presse.json kommt aus tools/presse.py (Build und täglich per GitHub Actions) ---------- */
  var PR = { list: [], i: 0 };
  function presseBox() {
    return '<section class="s-box s-presse" aria-labelledby="sPrT"><div class="s-ph"><h2 id="sPrT">Presse</h2><span class="s-pst" id="sPrS"></span></div>' +
      '<div class="s-pr" id="sPr" aria-busy="true"><p class="s-note">Artikel werden geladen …</p></div></section>';
  }
  function prDatum(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? m[3] + "." + m[2] + "." + m[1] : ""; }
  function prHost(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  /* Artikel ohne eigenes Bild bekommen ein Titelbild im Mmaah CI (Nader 05.12.2026): Aubergine, Logo mit KOREAN STREET FOOD oben mittig,
     Schlagwort aus dem Titel gestapelt im Blocksatz (Orange, Weiß, Blau), darunter ein echtes freigestelltes Produkt von mmaah.de, immer ganz im Bild. */
  var PR_FOOD = [["mmaah-mixed-bucket", 720, 614], ["korean-fried-chicken-7st", 720, 396], ["k-cheese-fries", 720, 363], ["mmaah-bites-bucket", 720, 571],
    ["hotgogi", 720, 372], ["bbq-wings", 720, 405], ["busan-spicy", 720, 337], ["chicken-galbi", 720, 387], ["mmaah-wings-bucket", 720, 548], ["special-potatoes", 720, 349]];
  var PR_STADT = ["Hamburg", "Dresden", "Düsseldorf", "Heilbronn", "Potsdam", "München", "Leipzig", "Bonn", "Münster", "Karlsruhe", "Oldenburg", "Tegel", "Berlin"];
  var PR_FARBE = ["#FF4005", "#FCFAF7", "#3B8BFF"];
  function prThema(t) {
    if (/preis|award|auszeichn|gewinnt|gewonnen/i.test(t)) return ["PREIS", "GEWONNEN"];
    if (/nominiert/i.test(t)) return ["JETZT", "NOMINIERT"];
    if (/design|brand/i.test(t)) return ["NEUES", "DESIGN"];
    if (/franchise|partner/i.test(t)) return ["FRANCHISE", "PARTNER"];
    if (/plant|standorte|expan|baut .* aus/i.test(t)) return ["WIR", "WACHSEN"];
    for (var i = 0; i < PR_STADT.length; i++) if (t.indexOf(PR_STADT[i]) >= 0) return ["NEU IN", PR_STADT[i].toUpperCase()];
    if (/eat korean|flavou?r/i.test(t)) return ["EAT", "KOREAN"];
    return ["MMAAH!", "IN DER PRESSE"];
  }
  var prCtx = null;
  function prBreite(txt) {   /* Breite bei 100 px Archivo 900 */
    if (!prCtx) prCtx = document.createElement("canvas").getContext("2d");
    prCtx.font = "900 100px Archivo, sans-serif";
    return prCtx.measureText(txt).width || txt.length * 62;
  }
  function prFoodNr(a) {
    if (a._f == null) { var h = 0; for (var i = 0; i < a.t.length; i++) h = (h * 31 + a.t.charCodeAt(i)) | 0; a._f = Math.abs(h) % PR_FOOD.length; }
    return a._f;
  }
  function prCover(a, wide) {
    var W = wide ? 800 : 400, H = 400, L = prThema(a.t), f = PR_FOOD[prFoodNr(a)];
    var lw = wide ? 190 : 150, lh = lw * 795.03 / 2208.16, ly = 26;
    var box = wide ? 330 : 300, tx = wide ? 56 : 50, tw = box, top = wide ? 128 : ly + lh + 26, budget = wide ? 210 : 100, gap = 0.1;
    var fs = L.map(function (z) { return tw * 100 / prBreite(z); }), caps = fs.map(function (v) { return v * 0.72; });
    var tot = caps.reduce(function (x, y) { return x + y; }, 0) + gap * caps[0] * (L.length - 1), k = Math.min(1, budget / tot);
    tw *= k; fs = fs.map(function (v) { return v * k; }); caps = caps.map(function (v) { return v * k; }); tot *= k;
    if (wide) top = 128 + (budget - tot) / 2;
    var cx = tx + box / 2, y = top, txt = "", g = gap * caps[0];
    L.forEach(function (z, i) {
      y += caps[i];
      txt += '<text x="' + cx + '" y="' + y.toFixed(1) + '" font-size="' + fs[i].toFixed(1) + '" fill="' + PR_FARBE[i % 3] + '" textLength="' + tw.toFixed(1) + '" lengthAdjust="spacing">' + esc(z) + "</text>";
      y += g;
    });
    var fx, fy, fw, fh;
    if (wide) { fx = 420; fy = 112; fw = 350; fh = 262; } else { fx = 34; fy = top + tot + 20; fw = 332; fh = 384 - fy; }
    return '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
      '<rect width="' + W + '" height="' + H + '" fill="#4F0423"/>' +
      '<image href="media/logo_ksf.svg" x="' + (W - lw) / 2 + '" y="' + ly + '" width="' + lw + '" height="' + lh.toFixed(1) + '"/>' +
      '<g font-family="Archivo, sans-serif" font-weight="900" text-anchor="middle">' + txt + "</g>" +
      '<image href="media/presse/' + f[0] + '.webp" x="' + fx + '" y="' + fy.toFixed(1) + '" width="' + fw + '" height="' + fh.toFixed(1) + '" preserveAspectRatio="xMidYMax meet"/></svg>';
  }
  function prBild(a, cls) {
    var wide = cls === "pr-hero", i = PR.list.indexOf(a);
    if (!a.img) return '<span class="' + cls + ' pr-cv">' + prCover(a, wide) + "</span>";
    return '<span class="' + cls + '"><img src="' + esc(a.img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-pi="' + i + '" data-wide="' + (wide ? 1 : 0) + '"></span>';
  }
  function prFehlbild(root) {   /* Bild der Zeitung lädt nicht: dann ebenfalls das Mmaah Titelbild */
    $$("img[data-pi]", root).forEach(function (im) {
      im.addEventListener("error", function () {
        var s = im.parentNode, a = PR.list[+im.getAttribute("data-pi")]; if (!a) return;
        s.classList.add("pr-cv"); s.innerHTML = prCover(a, im.getAttribute("data-wide") === "1");
      }, { once: true });
    });
  }
  function loadPresse() {
    var box = $("#sPr"); if (!box) return;
    fetch("presse.json?h=" + Math.floor(Date.now() / 36e5), { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      var L = (d.artikel || []).filter(function (a) { return a.t && a.u; }); PR.list = L;
      var nr = 0; L.forEach(function (a) { if (!a.img) a._f = nr++ % PR_FOOD.length; });   /* nebeneinander nie dasselbe Produkt */
      var warte = document.fonts && document.fonts.load ? Promise.race([document.fonts.load("900 100px Archivo"), new Promise(function (r) { setTimeout(r, 1500); })]) : Promise.resolve();
      return warte.then(function () { return d; }, function () { return d; });
    }).then(function (d) {
      var L = PR.list;
      if (!$("#sPr")) return;
      box.removeAttribute("aria-busy");
      if (!L.length) { box.innerHTML = '<p class="s-note">Gerade keine Artikel gefunden.</p>'; return; }
      var st = $("#sPrS"); if (st && d.stand) st.textContent = L.length + " Artikel, Stand " + prDatum(d.stand).slice(0, 6);
      box.innerHTML = '<ul class="s-prl">' + L.map(function (a, i) {
        return '<li><button class="pr-k" type="button" data-pr="' + i + '">' + prBild(a, "pr-im") +
          '<span class="pr-m">' + esc(a.q) + (a.d ? " · " + prDatum(a.d) : "") + '</span><span class="pr-t">' + esc(a.t) + "</span></button></li>";
      }).join("") + "</ul>";
      prFehlbild(box);
      box.addEventListener("click", function (e) { var b = e.target.closest("[data-pr]"); if (b) openPresse(+b.getAttribute("data-pr")); });
    }).catch(function () { var b = $("#sPr"); if (b) { b.removeAttribute("aria-busy"); b.innerHTML = '<p class="s-note">Presse gerade nicht erreichbar.</p>'; } });
  }
  function openPresse(i) {
    var dl = $("#pr"), L = PR.list; if (!dl || !L.length) return;
    PR.i = (i + L.length) % L.length; var a = L[PR.i], host = prHost(a.u), viaGoogle = /news\.google\./.test(host);
    $("#prB").innerHTML = prBild(a, "pr-hero") +
      '<div class="pr-tx"><p class="pr-m">' + esc(a.q) + (a.d ? " · " + prDatum(a.d) : "") + '</p><h2 id="prT">' + esc(a.t) + "</h2>" +
      (a.txt ? "<p class=\"pr-sum\">" + esc(a.txt) + "</p>" : "") +
      '<div class="pr-act"><a class="btn or" id="prGo" href="' + esc(a.u) + '" target="_blank" rel="noopener noreferrer">Artikel lesen</a>' +
      '<a class="btn" href="' + esc(a.u) + '" target="_blank" rel="noopener noreferrer">Neuer Tab</a></div>' +
      '<p class="pr-src">' + (viaGoogle ? "Link über Google News" : esc(host)) + " · " + (PR.i + 1) + " von " + L.length + "</p></div>";
    prFehlbild($("#prB"));
    $("#prGo").addEventListener("click", function (e) {   /* echtes Pop-up Fenster mittig über dem Dashboard, sonst neuer Tab */
      var w = Math.min(1120, screen.availWidth - 80), h = Math.min(860, screen.availHeight - 80);
      var x = (window.screenX || 0) + Math.max(0, (window.outerWidth - w) / 2), y = (window.screenY || 0) + Math.max(0, (window.outerHeight - h) / 2);
      var win = window.open(a.u, "mmaahPresse", "popup=yes,width=" + w + ",height=" + h + ",left=" + Math.round(x) + ",top=" + Math.round(y));
      if (win) { e.preventDefault(); try { win.opener = null; } catch (er) {} win.focus(); }
    });
    if (!dl.open) dl.showModal();
  }
  function bindPresseDialog() {
    var dl = $("#pr"); if (!dl || dl.dataset.b) return; dl.dataset.b = 1;
    $("#prX").innerHTML = ic("x"); $("#prPrev").innerHTML = ic("back"); $("#prNext").innerHTML = ic("chev");
    $("#prX").addEventListener("click", function () { dl.close(); });
    $("#prPrev").addEventListener("click", function () { openPresse(PR.i - 1); });
    $("#prNext").addEventListener("click", function () { openPresse(PR.i + 1); });
    dl.addEventListener("click", function (e) { if (e.target === dl) dl.close(); });
    dl.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") openPresse(PR.i - 1); else if (e.key === "ArrowRight") openPresse(PR.i + 1); });
  }
  function bindStart() {
    var root = $(".k-hero"); if (!root) return;
    bindPresseDialog(); loadPresse();
    var P2 = {}; (D.proj || []).forEach(function (p) { P2[p.id] = { t: p.t, status: p.status, nr: p.nr }; });
    var hq = [
      { href: "#/logos", ic: "star", t: "Grafikdateien und CI", d: "Logos, Badges, Farben, Schriften" },
      { href: "#/ci-regeln", ic: "book", t: "CI Regeln", d: "Was für jede Mmaah Arbeit gilt" },
      { href: "#/grafik", ic: "image", t: "Grafik und Druck", d: (PROJ.grafik || {}).status || "Plakate, Merch, Social" },
      { href: "#/kontext", ic: "doc", t: "Projekte und Fakten", d: D.kontext.length + " Steckbriefe" }
    ];
    var done = false, mount = function () {
      if (done || !window.MmaahKarte || !root.isConnected) return; done = true;
      KARTE = window.MmaahKarte.mount(root, { orte: D.orte || [], proj: P2, hq: hq, ic: ic, motion: MOTION });
    };
    if (window.MmaahKarte) mount();
    else {
      window.addEventListener("mmaah-karte", mount, { once: true });
      setTimeout(function () {   /* Modul kam nicht (alter Browser, Fehler): schlichte Liste zeigen */
        if (done || !root.isConnected) return; done = true; root.classList.add("k-fail");
        var l = $("#kList", root); if (l) { l.hidden = false; $$("button.kl-o", l).forEach(function (b) { var x = document.createElement("div"); x.className = "kl-o"; x.innerHTML = b.innerHTML; b.parentNode.replaceChild(x, b); }); }
      }, 9000);
    }
  }
  function viewGroup(g) {
    var ps = (D.proj || []).filter(function (p) { return p.gruppe === g.id; });
    if (g.id === "kampagnen") {   /* je Kampagne ein Plakat, darunter der Name, Klick führt in die Kampagne (Nader 05.12.2026) */
      return pageHead(g.t, g.id, null, g.d) + '<div class="posters">' + ps.map(function (p, i) {
        var cv = coverOf(p.id), src = cv ? (cv.pv || cv.th) : "";
        return '<a class="poster-k land" style="--d:' + i + '" href="#/' + p.id + '"><span class="pk-im">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async">' : "") + "</span>" +
          '<span class="pk-t">' + esc(p.t) + '</span><span class="pk-s">' + esc(p.ort || "") + "</span></a>";
      }).join("") + "</div>";
    }
    return pageHead(g.t, g.id, null, g.d) + '<div class="pgrid" style="margin-top:28px">' + ps.map(function (p, i) { return projCard(p, i); }).join("") + "</div>";
  }

  /* ---------- Eingebettete 3D Ansicht ---------- */
  var VW = { src: "local" };
  function viewerSrc(w) { return (VW.src === "live" || !w.local) && w.live ? w.live : "dateien/" + enc(w.local); }
  function viewerHTML(w, sec) {
    var cv = coverOf(sec), poster = cv ? (cv.pv || cv.th) : "";
    var both = w.local && w.live;
    var is3d = /3D/.test(w.t);
    return '<section class="vw pane" id="vw" aria-label="' + esc(w.t) + '"><div class="vw-stage" id="vwStage">' +
      '<button class="vw-go" type="button" id="vwGo"><span class="play">' + ic(is3d ? "cube" : "play") + "</span><b>" + (is3d ? "3D Ansicht laden" : "Seite hier ansehen") + "</b><small>Lädt erst beim Klick, damit das Dashboard schnell bleibt</small></button>" +
      (poster ? '<img class="poster" src="' + esc(poster) + '" alt="" loading="lazy">' : "") + "</div>" +
      '<div class="vw-bar"><div class="t"><b>' + esc(w.t) + "</b><span>" + esc(w.d) + "</span></div>" +
      (both ? '<div class="seg" role="group" aria-label="Fassung" id="vwSeg"><span class="si" aria-hidden="true"></span><button type="button" data-src="local" aria-pressed="' + (VW.src === "local") + '">Lokal</button><button type="button" data-src="live" aria-pressed="' + (VW.src === "live") + '">Live</button></div>' : "") +
      '<button class="btn sm" type="button" id="vwFs">' + ic("expand") + "<span>Vollbild</span></button>" +
      '<a class="btn sm" id="vwTab" href="' + esc(viewerSrc(w)) + '" target="_blank" rel="noopener">' + ic("ext") + "Neuer Tab</a></div></section>";
  }
  function bindViewer(w, auto, scroll) {
    var vw = $("#vw"); if (!vw) return;
    var stage = $("#vwStage"), timer;
    function load() {
      var old = $("iframe", stage); if (old) old.remove();
      var wait = $(".vw-wait", stage); if (wait) wait.remove();
      stage.classList.add("live");
      stage.insertAdjacentHTML("beforeend", '<div class="vw-wait" role="status"><span class="spin" aria-hidden="true"></span><span>' + esc(w.t) + " wird geladen…</span></div>");
      var f = document.createElement("iframe");
      f.src = viewerSrc(w); f.title = w.t; f.setAttribute("allow", "fullscreen; xr-spatial-tracking; accelerometer; gyroscope");
      f.setAttribute("allowfullscreen", ""); f.referrerPolicy = "no-referrer";
      f.addEventListener("load", function () { clearTimeout(timer); var x = $(".vw-wait", stage); if (x) x.classList.add("done"); });
      stage.appendChild(f);
      clearTimeout(timer);
      timer = setTimeout(function () { var x = $(".vw-wait", stage); if (x && !x.classList.contains("done")) x.innerHTML = '<span class="spin" aria-hidden="true"></span><span>Das dauert länger als sonst. Die 3D Daten sind groß.</span><a href="' + esc(viewerSrc(w)) + '" target="_blank" rel="noopener">In neuem Tab öffnen</a>'; }, 25000);
      var go = $("#vwGo"); if (go) go.remove();
      var pst = $(".poster", stage); if (pst) pst.remove();
    }
    $("#vwGo").addEventListener("click", load);
    var seg = $("#vwSeg");
    if (seg) {
      segPlace(seg);
      seg.addEventListener("click", function (e) {
        var b = e.target.closest("[data-src]"); if (!b) return; VW.src = b.getAttribute("data-src");
        $$("[data-src]", seg).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); segPlace(seg);
        $("#vwTab").href = viewerSrc(w);
        if ($("iframe", stage)) load();
        toast(VW.src === "live" ? "Live Fassung von GitHub" : "Lokale Fassung aus dem Projektordner");
      });
    }
    var fsb = $("#vwFs");
    function setFs(on) { vw.classList.toggle("fs", on); document.documentElement.style.overflow = on ? "hidden" : ""; fsb.innerHTML = ic(on ? "shrink" : "expand") + "<span>" + (on ? "Vollbild beenden" : "Vollbild") + "</span>"; if (on && !$("iframe", stage)) load(); }
    fsb.addEventListener("click", function () {
      var on = !vw.classList.contains("fs");
      if (on && vw.requestFullscreen && document.fullscreenEnabled) { vw.requestFullscreen().then(function () { setFs(true); }, function () { setFs(true); }); }
      else { if (document.fullscreenElement) document.exitFullscreen(); setFs(on); }
    });
    VW.exitFs = function () { if (vw.classList.contains("fs")) setFs(false); };
    if (auto) load();
    if (scroll) setTimeout(function () { vw.scrollIntoView({ block: "center", behavior: MOTION ? "smooth" : "auto" }); }, 80);
  }
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && VW.exitFs) VW.exitFs(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !document.fullscreenElement && VW.exitFs && $("#vw.fs") && !$("dialog[open]")) VW.exitFs(); });
  function segPlace(seg) {
    var b = $('[aria-pressed="true"]', seg), si = $(".si", seg); if (!b || !si) return;
    si.style.width = b.offsetWidth + "px"; si.style.transform = "translateX(" + b.offsetLeft + "px)";
  }

  /* ---------- Galerien eines Bereichs ---------- */
  var LIB = {}, PAGE = 48;
  function libState(sec) { return LIB[sec] || (LIB[sec] = { q: "", g: "", more: {} }); }
  function libGroups(sec) {
    var st = libState(sec), qs = norm(st.q).split(/\s+/).filter(Boolean);
    return (GBY[sec] || []).filter(function (g) { return !g.top && (g.arch || !st.g || famOf(g) === st.g); }).map(function (g) {
      var ids = g.ids.filter(function (i) { if (!qs.length) return true; var t = norm(IT[i].n + " " + IT[i].f + " " + g.title); return qs.every(function (q) { return t.indexOf(q) >= 0; }); });
      return { g: g, ids: ids };
    }).filter(function (x) { return x.ids.length; });
  }
  function groupHTML(x, sec, first) {
    var g = x.g, st = libState(sec), lim = PAGE + (st.more[g.id] || 0), ids = x.ids, ctx = "g" + g.id;
    CTX[ctx] = ids;
    var size = 0; g.ids.forEach(function (i) { size += IT[i].s; });
    var h = '<div class="sec-h"><h2>' + esc(g.title) + '</h2><span class="n">' + nf(ids.length) + (ids.length !== g.ids.length ? " von " + nf(g.ids.length) : "") + (ids.length === 1 ? " Datei, " : " Dateien, ") + fmtSize(size) + '</span><span class="sp"></span>' + (g.zip ? zipBtn(g.zip) : "") + "</div>";
    if (g.desc) h += '<p class="sec-d">' + esc(g.desc) + "</p>";
    h += '<div class="grid ' + (g.ar === "v" ? "v" : g.ar === "w" ? "w" : "") + '">' + ids.slice(0, lim).map(function (i, k) { return card(IT[i], ctx, first && k < 12 ? { land: k } : null); }).join("") + "</div>";
    if (ids.length > lim) h += '<div class="more"><button class="btn" type="button" data-more="' + g.id + '" data-sec="' + sec + '">Weitere ' + nf(ids.length - lim) + " anzeigen</button></div>";
    return h;
  }
  function libBody(sec, anim) {
    /* Oben der aktuelle Stand, darunter alles Ältere zugeklappt unter Archiv (Nader 05.12.2026) */
    var st = libState(sec), all = libGroups(sec), gs = all.filter(function (x) { return !x.g.arch; }), ar = all.filter(function (x) { return x.g.arch; });
    if (!gs.length && !ar.length) return '<div class="empty-st pane"><b>Nichts gefunden</b><p>Anderen Suchbegriff probieren oder den Filter auf Alle stellen.</p></div>';
    var h = gs.map(function (x, k) { return groupHTML(x, sec, anim && k === 0); }).join("");
    if (ar.length) {
      var n = 0; ar.forEach(function (x) { n += x.ids.length; });
      h += '<details class="archiv pane" id="archiv" data-sec="' + esc(sec) + '"' + (st.archOpen || st.q ? " open" : "") + '><summary><span class="ar-t">' + ic("folder") + "Archiv</span>" +
        '<span class="ar-n">' + ar.length + (ar.length === 1 ? " Galerie, " : " Galerien, ") + nf(n) + (n === 1 ? " Datei" : " Dateien") + '</span><span class="ar-c" aria-hidden="true">' + ic("chev") + "</span></summary>" +
        '<p class="sec-d">Ältere Versionen, Vorlagen und Entwürfe, die für den aktuellen Stand nicht mehr gebraucht werden.</p>' +
        ar.map(function (x) { return groupHTML(x, sec, false); }).join("") + "</details>";
    }
    return h;
  }
  function topHTML(sec) {
    var tops = (GBY[sec] || []).filter(function (g) { return g.top; });
    return tops.map(function (g) { return '<div class="top-g">' + groupHTML({ g: g, ids: g.ids }, sec, true) + "</div>"; }).join("");
  }
  function viewSec(sec, sub) {
    var m = D.sec[sec] || [(PROJ[sec] || {}).t || SECL[sec] || sec, ""], st = libState(sec), gs = GBY[sec] || [], w = WEB[sec];
    var act = (KX[sec] ? '<button class="btn sm" type="button" data-steck="' + sec + '">' + ic("info") + "Steckbrief</button>" : "");
    var h = pageHead(m[0], SEC2G[sec], sec, m[1], act);
    h += topHTML(sec);
    if (w) h += viewerHTML(w, sec);
    if (!gs.length) return h + '<div class="empty-st pane" style="margin-top:28px">' + ic("frame") + "<b>Hier liegt noch nichts</b><p>Sobald im Projektordner Designs oder Renders liegen, erscheinen sie nach dem nächsten Build automatisch hier.</p></div>";
    h += '<div class="toolbar"><input type="search" id="libQ" placeholder="In ' + esc(m[0]) + ' suchen…" value="' + esc(st.q) + '" aria-label="In ' + esc(m[0]) + ' suchen"></div>';
    var fams = [], fc = {}; gs.forEach(function (g) { if (g.arch || g.top) return; var f = famOf(g); if (!(f in fc)) { fc[f] = 0; fams.push(f); } fc[f] += g.ids.length; });
    if (fams.length > 1) h += '<div class="chips" id="libChips" role="group" aria-label="Galerie filtern"><button class="chip" type="button" data-g="" aria-pressed="' + (!st.g) + '">Alle <em>' + nf(secCount(sec)) + "</em></button>" +
      fams.map(function (f) { return '<button class="chip" type="button" data-g="' + esc(f) + '" aria-pressed="' + (st.g === f) + '">' + esc(f) + " <em>" + nf(fc[f]) + "</em></button>"; }).join("") + "</div>";
    return h + '<div id="libBody">' + libBody(sec, true) + "</div>";
  }
  function bindLib(sec) {
    var q = $("#libQ"), t;
    document.addEventListener("toggle", function (e) { var d = e.target; if (d && d.id === "archiv") libState(d.getAttribute("data-sec")).archOpen = d.open; }, true);
    if (q) q.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { libState(sec).q = q.value; libState(sec).more = {}; $("#libBody").innerHTML = libBody(sec); }, 140); });
    var ch = $("#libChips");
    if (ch) ch.addEventListener("click", function (e) {
      var b = e.target.closest("[data-g]"); if (!b) return; libState(sec).g = b.getAttribute("data-g"); libState(sec).more = {};
      $$("[data-g]", ch).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); $("#libBody").innerHTML = libBody(sec);
    });
  }

  /* ---------- Alle Dateien ---------- */
  var ALL = { q: "", type: "", sec: "", sort: "name", n: 80 };
  function allList() {
    var qs = norm(ALL.q).split(/\s+/).filter(Boolean);
    var l = ALL_IDS.filter(function (i) {
      var it = IT[i]; if (ALL.type && it.t !== ALL.type) return false;
      if (ALL.sec && SEC_OF[i][0] !== ALL.sec) return false;
      if (!qs.length) return true; var t = norm(it.n + " " + it.f + " " + SEC_OF[i][1]); return qs.every(function (q) { return t.indexOf(q) >= 0; });
    });
    l.sort(function (a, b) { return ALL.sort === "neu" ? IT[b].m - IT[a].m : ALL.sort === "gross" ? IT[b].s - IT[a].s : IT[a].n.localeCompare(IT[b].n, "de"); });
    return l;
  }
  function allBody() {
    var l = allList(); CTX.alle = l;
    var h = '<div class="sec-h"><h2>' + nf(l.length) + ' Dateien</h2><span class="n">' + fmtSize(l.reduce(function (s, i) { return s + IT[i].s; }, 0)) + "</span></div>";
    h += l.length ? '<div class="grid">' + l.slice(0, ALL.n).map(function (i) { return card(IT[i], "alle", { sec: 1 }); }).join("") + "</div>" : '<div class="empty-st pane"><b>Nichts gefunden</b><p>Suchbegriff kürzen oder Bereich und Typ auf Alle stellen.</p></div>';
    if (l.length > ALL.n) h += '<div class="more"><button class="btn" type="button" id="allMore">Weitere ' + nf(l.length - ALL.n) + " anzeigen</button></div>";
    return h;
  }
  function viewAlle() {
    var types = {}; ALL_IDS.forEach(function (i) { types[IT[i].t] = (types[IT[i].t] || 0) + 1; });
    var secs = Object.keys(GBY).filter(function (s) { return s !== "marke"; });
    var h = pageHead("Alle Dateien", null, null, "Jede Datei im Dashboard an einem Ort. Filtern, sortieren, vergrößern, herunterladen.");
    h += '<div class="toolbar"><input type="search" id="alQ" placeholder="Alle Dateien durchsuchen…" value="' + esc(ALL.q) + '" aria-label="Alle Dateien durchsuchen">' +
      '<select id="alSec" aria-label="Bereich"><option value="">Alle Bereiche</option>' + secs.map(function (s) { return '<option value="' + s + '"' + (ALL.sec === s ? " selected" : "") + ">" + esc((D.sec[s] || [SECL[s] || s])[0]) + "</option>"; }).join("") + '<option value="marke"' + (ALL.sec === "marke" ? " selected" : "") + ">Brand Guideline</option></select>" +
      '<div class="seg" role="group" aria-label="Sortierung" id="alSort"><span class="si" aria-hidden="true"></span>' + [["name", "Name"], ["neu", "Neueste"], ["gross", "Größte"]].map(function (o) { return '<button type="button" data-sort="' + o[0] + '" aria-pressed="' + (ALL.sort === o[0]) + '">' + o[1] + "</button>"; }).join("") + "</div></div>";
    h += '<div class="chips" id="alTypes" role="group" aria-label="Dateityp"><button class="chip" type="button" data-t="" aria-pressed="' + (!ALL.type) + '">Alle <em>' + nf(ALL_IDS.length) + "</em></button>" +
      Object.keys(types).sort(function (a, b) { return types[b] - types[a]; }).map(function (t) { return '<button class="chip" type="button" data-t="' + t + '" aria-pressed="' + (ALL.type === t) + '">' + (TYPE_LABEL[t] || t) + " <em>" + nf(types[t]) + "</em></button>"; }).join("") + "</div>";
    return h + '<div id="alBody">' + allBody() + "</div>";
  }
  function bindAlle() {
    var t, upd = function () { ALL.n = 80; $("#alBody").innerHTML = allBody(); };
    $("#alQ").addEventListener("input", function (e) { clearTimeout(t); t = setTimeout(function () { ALL.q = e.target.value; upd(); }, 140); });
    $("#alSec").addEventListener("change", function (e) { ALL.sec = e.target.value; upd(); });
    var seg = $("#alSort"); segPlace(seg);
    seg.addEventListener("click", function (e) { var b = e.target.closest("[data-sort]"); if (!b) return; ALL.sort = b.getAttribute("data-sort"); $$("[data-sort]", seg).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); segPlace(seg); upd(); });
    $("#alTypes").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (!b) return; ALL.type = b.getAttribute("data-t"); $$("#alTypes [data-t]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); upd(); });
    $("#alBody").addEventListener("click", function (e) { if (e.target.closest("#allMore")) { ALL.n += 160; $("#alBody").innerHTML = allBody(); } });
  }

  /* ---------- Downloads ---------- */
  function viewDownloads() {
    var h = pageHead("Downloads", null, null, "Ganze Pakete auf einmal laden. Einzelne Dateien lädst du direkt an jeder Karte über den runden Knopf.");
    var zs = (D.zips || []).slice().sort(function (a, b) { return a.title.localeCompare(b.title, "de"); });
    h += zs.length ? '<div class="zl" style="margin-top:28px">' + zs.map(function (z, i) {
      return '<a class="zr pane land" style="--d:' + Math.min(i, 12) + '" href="' + esc(z.href) + '" download><span class="zi">' + ic("zip") + "</span><div><b>" + esc(z.title.replace(/_/g, " ")) + "</b><small>" + (z.n ? nf(z.n) + " Dateien, " : "") + fmtSize(z.s) + '</small></div><span class="dl" aria-hidden="true">' + ic("download") + "</span></a>";
    }).join("") + "</div>" : '<div class="empty-st pane"><b>Keine Pakete</b><p>Mit python3.14 -I build.py --zips werden sie neu gebaut.</p></div>';
    return h;
  }

  /* ---------- Logos und CI ---------- */
  function swatch(c) {
    return '<button class="sw" type="button" data-copy="' + c.hex + '" title="Klicken kopiert den HEX Wert"><i style="background:' + c.hex + '"></i><div><b>' + esc(c.n) + "</b><span>" + c.hex + ", RGB " + esc(c.rgb) + "</span><span>" + esc(c.rolle) + "</span></div></button>";
  }
  function viewLogos() {
    var h = pageHead("Grafikdateien und CI", "ci", "logos", "Alle Original Grafikdateien von Mmaah und die verbindlichen CI Regeln. Alles Neue richtet sich danach. Originale werden nie verändert, auch kein größerer Rand ums Logo.", zipBtn("Logos_SVG", "Alle Logos als SVG"));
    var R = D.regeln || [];
    if (R.length) {
      h += '<div class="sec-h"><h2>CI Regeln</h2><span class="n">verbindlich für alles, was entsteht</span></div><div class="ci-regeln">' + R.map(function (k, i) {
        return '<section class="ci-k pane land" style="--d:' + Math.min(i, 12) + '"><h3>' + esc(k.t) + "</h3><ul>" + k.r.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul></section>";
      }).join("") + "</div>";
    }
    h += '<div class="sec-h"><h2>Logos</h2><span class="n">' + D.logos.length + " Varianten als SVG</span></div><div class='logos'>";
    D.logos.forEach(function (l, i) {
      var it = IT[l.id];
      h += '<article class="lg pane land" style="--d:' + Math.min(i, 12) + '"><button class="lg-pv ' + (l.dark ? "dk2" : "") + '" type="button" data-open="' + l.id + '" data-ctx="logos" aria-label="' + esc(l.title) + ' vergrößern">' + (it && it.th ? '<img src="' + esc(it.th) + '" alt="' + esc(l.title) + '" loading="lazy">' : "") + "</button>" +
        '<div class="lg-in"><div><span class="tag">' + esc(l.kind) + "</span></div><b>" + esc(l.title) + '</b><div class="lg-fm">' + l.files.map(function (f) { return '<a class="chip" href="' + esc(f.p) + '" download title="' + fmtSize(f.s) + '">' + ic("download") + esc(f.l) + "</a>"; }).join("") + "</div></div></article>";
    });
    CTX.logos = D.logos.map(function (l) { return l.id; }).filter(Boolean);
    h += "</div>";
    h += '<div class="sec-h"><h2>Farben</h2><span class="n">Klick kopiert den HEX Wert</span></div><div class="swatches">' + D.colors.map(swatch).join("") + "</div>";
    h += '<div class="sec-h"><h2>Schriften</h2></div><div class="fonts">' + D.fonts.map(function (f, i) {
      return '<div class="font-c pane"><div><span class="tag">' + esc(f.rolle) + '</span></div><div class="spec' + (i === 2 ? " hg" : "") + '">' + (i === 2 ? "먹자 꿀맛" : "EAT KOREAN SINCE 2012") + "</div><b>" + esc(f.n) + "</b><p>" + esc(f.d) + "</p></div>";
    }).join("") + "</div>";
    (GBY.logos || []).concat(GBY.marke || []).forEach(function (g) {
      CTX["g" + g.id] = g.ids;
      h += '<div class="sec-h"><h2>' + esc(g.title) + '</h2><span class="n">' + g.ids.length + ' Dateien</span><span class="sp"></span>' + (g.zip ? zipBtn(g.zip) : "") + "</div>" + (g.desc ? '<p class="sec-d">' + esc(g.desc) + "</p>" : "") + '<div class="grid">' + g.ids.map(function (i) { return card(IT[i], "g" + g.id); }).join("") + "</div>";
    });
    return h;
  }

  /* ---------- Figuren (für den Fall, dass welche dazukommen) ---------- */
  function viewFiguren(id) {
    var f = id && D.figuren.filter(function (x) { return x.id === id; })[0];
    if (!f) return pageHead("Figuren", null, null, D.figuren.length ? "Alle Figuren mit Steckbrief und Bildern." : "Für Mmaah sind keine Figuren angelegt.") +
      '<div class="figs" style="margin-top:24px">' + D.figuren.map(function (x) { var it = IT[x.ids[0]]; return '<a class="fig pane" href="#/figuren/' + x.id + '"><div class="fig-im" style="--fc:' + x.farbe + '33">' + (it && it.th ? '<img src="' + esc(it.th) + '" alt="">' : "") + '</div><div class="fig-in"><b>' + esc(x.name) + "</b><span>" + esc(x.rolle) + "</span></div></a>"; }).join("") + "</div>";
    var ctx = "f" + f.id; CTX[ctx] = f.ids;
    return '<a class="back" href="#/figuren">' + ic("back") + "Alle Figuren</a>" + pageHead(f.name, null, null, f.text) + '<div class="grid" style="margin-top:24px">' + f.ids.map(function (i) { return card(IT[i], ctx); }).join("") + "</div>";
  }

  /* ---------- Kontext ---------- */
  function ctxText(k) {
    var t = k.title + "\n" + k.lead + "\n\n";
    k.blocks.forEach(function (b) {
      if (b.title) t += b.title + "\n";
      if (b.t === "p" || b.t === "note") t += b.x + "\n\n";
      if (b.t === "list") t += b.items.map(function (x) { return "• " + x; }).join("\n") + "\n\n";
      if (b.t === "facts") t += b.rows.map(function (r) { return r[0] + ": " + r[1]; }).join("\n") + "\n\n";
      if (b.t === "table") t += b.head.join(" | ") + "\n" + b.rows.map(function (r) { return r.join(" | "); }).join("\n") + "\n\n";
    });
    return t.trim();
  }
  function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s)]+)/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + u.replace(/^https?:\/\//, "").replace(/\/$/, "") + "</a>"; }); }
  function blockHTML(b) {
    if (b.t === "p") return "<p>" + linkify(b.x) + "</p>";
    if (b.t === "note") return '<div class="note">' + linkify(b.x) + "</div>";
    if (b.t === "list") return (b.title ? "<h3>" + esc(b.title) + "</h3>" : "") + "<ul>" + b.items.map(function (x) { return "<li>" + linkify(x) + "</li>"; }).join("") + "</ul>";
    if (b.t === "facts") return "<dl>" + b.rows.map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + linkify(r[1]) + "</dd>"; }).join("") + "</dl>";
    if (b.t === "table") return '<div class="tw"><table><thead><tr>' + b.head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" + b.rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + linkify(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
    return "";
  }
  var KQ = "";
  function kxList(open) {
    var qs = norm(KQ).split(/\s+/).filter(Boolean);
    var l = D.kontext.filter(function (k) { if (!qs.length) return true; var t = norm(ctxText(k)); return qs.every(function (q) { return t.indexOf(q) >= 0; }); });
    if (!l.length) return '<div class="empty-st pane"><b>Nichts gefunden</b><p>Anderen Begriff probieren.</p></div>';
    return l.map(function (k) {
      return '<details class="pane" id="k-' + k.id + '"' + (open === k.id || qs.length ? " open" : "") + '><summary><span class="ti">' + ic(k.icon) + "</span>" + esc(k.title) + '<span class="chev">' + ic("chev") + '</span></summary><div class="kb"><p class="lead">' + esc(k.lead) + "</p>" + k.blocks.map(blockHTML).join("") +
        '<div class="row">' + (GBY[k.id] || WEB[k.id] ? '<a class="btn sm or" href="#/' + k.id + '">Zum Projekt</a>' : "") + '<button class="btn sm" type="button" data-copyk="' + k.id + '">Als Text kopieren</button></div></div></details>';
    }).join("");
  }
  function viewKontext() {
    return pageHead("Projekte und Fakten", "ci", "kontext", "Steckbriefe aller Projekte: Adressen, Stand, Briefings und Entscheidungen zum Nachlesen und Kopieren.") +
      '<div class="toolbar"><input type="search" id="kxQ" placeholder="In den Steckbriefen suchen…" value="' + esc(KQ) + '" aria-label="In den Steckbriefen suchen"></div><div class="kx" id="kxList">' + kxList(ROUTE.sub) + "</div>";
  }
  function bindKontext(open) {
    var t; $("#kxQ").addEventListener("input", function (e) { clearTimeout(t); t = setTimeout(function () { KQ = e.target.value; $("#kxList").innerHTML = kxList(null); }, 140); });
    if (open) { var el = $("#k-" + open); if (el) setTimeout(function () { el.scrollIntoView({ block: "start", behavior: MOTION ? "smooth" : "auto" }); }, 60); }
  }
  function openSteck(id) {
    var k = KX[id]; if (!k) return;
    $("#drT").textContent = k.title;
    $("#drB").innerHTML = '<div class="kb"><p class="lead">' + esc(k.lead) + "</p>" + k.blocks.map(blockHTML).join("") + '<div class="row"><button class="btn sm" type="button" data-copyk="' + k.id + '">Als Text kopieren</button><a class="btn sm" href="#/kontext/' + k.id + '">Alle Steckbriefe</a></div></div>';
    $("#drawer").showModal();
  }

  /* ---------- Web und Viewer ---------- */
  function viewWeb() {
    return pageHead("Web und 3D Viewer", "3d", "web", "Die Läden zum Herumklicken, dazu Kampagne, Verpackung, Website, Menuboard und Gesamtboard. Mit Viewer im Dashboard öffnet sich die Ansicht eingebettet auf der Projektseite.") +
      '<div class="apps" style="margin-top:28px">' + D.webapps.map(function (w, i) {
        return '<div class="app pane land" style="--d:' + Math.min(i, 12) + '"><div><span class="tag ' + (w.tag === "Live" ? "or" : "") + '">' + esc(w.tag) + "</span></div><b>" + esc(w.t) + "</b><p>" + esc(w.d) + '</p><div class="row">' +
          (w.sec ? '<a class="btn sm au" href="#/' + w.sec + '/3d">' + ic("cube") + "Im Dashboard ansehen</a>" : "") +
          (w.live ? '<a class="btn sm" href="' + esc(w.live) + '" target="_blank" rel="noopener">' + ic("ext") + "Live öffnen</a>" : "") +
          (w.local && !w.sec ? '<a class="btn sm" href="dateien/' + enc(w.local) + '" target="_blank" rel="noopener">' + ic("ext") + "Lokale Fassung</a>" : "") + "</div></div>";
      }).join("") + "</div>";
  }

  /* ---------- Router ---------- */
  var ROUTE = { id: "", sub: "" }, FIRST = true;
  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/"), id = decodeURIComponent(parts[0] || "start"), sub = decodeURIComponent(parts[1] || "");
    if (GRP[id] && GRP[id].items.length === 1) id = GRP[id].items[0][0];
    ROUTE.id = id; ROUTE.sub = sub; VW.exitFs = null; document.documentElement.style.overflow = "";
    var v = $("#view"), html, after = null, gid = SEC2G[id] || (GRP[id] ? id : null), dock = null, title;
    if (KARTE) { KARTE.destroy(); KARTE = null; }
    if (id === "start") { html = viewStart(); after = bindStart; dock = "start"; title = ""; }
    else if (GRP[id]) { html = viewGroup(GRP[id]); title = GRP[id].t; }
    else if (id === "logos" || id === "ci-regeln") { html = viewLogos(); title = "Grafikdateien und CI"; }
    else if (id === "kontext") { html = viewKontext(); after = function () { bindKontext(sub); }; title = "Projekte und Fakten"; dock = "kontext"; }
    else if (id === "web") { html = viewWeb(); title = "Web und 3D Viewer"; }
    else if (id === "alle") { if (sub) { ALL.type = { bild: "image", video: "video", pdf: "pdf", "3d": "model" }[sub] || ""; ALL.n = 80; } html = viewAlle(); after = bindAlle; dock = "alle"; title = "Alle Dateien"; }
    else if (id === "downloads") { html = viewDownloads(); dock = "downloads"; title = "Downloads"; }
    else if (id === "figuren") { html = viewFiguren(sub); title = "Figuren"; }
    else if (SEC2G[id] || GBY[id]) {
      html = viewSec(id, sub); title = (D.sec[id] || [SECL[id] || id])[0];
      after = function () { bindLib(id); if (WEB[id]) bindViewer(WEB[id], true, sub === "3d"); };   /* 3D Ansicht lädt sofort beim Öffnen (Nader 05.12.2026) */
    } else { id = "start"; html = viewStart(); after = bindStart; dock = "start"; title = ""; }
    document.documentElement.classList.toggle("is-start", id === "start");
    v.innerHTML = html; if (after) after();
    fitTitle(v); countUp(v);
    $$("[data-dock]").forEach(function (a) { if (a.getAttribute("data-dock") === dock) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    $$("[data-mdock]").forEach(function (a) { var k = a.getAttribute("data-mdock"); if (k === id || k === gid || (k === "start" && dock === "start") || (k === "more" && dock !== "start" && gid !== "standorte" && gid !== "kampagnen")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    placeTab(gid, !FIRST);
    document.title = (title ? title + ", " : "") + "Mmaah Dashboard";
    if (!(id === "kontext" && sub) && sub !== "3d") window.scrollTo(0, 0);
    if (!FIRST) v.focus({ preventScroll: true });
    FIRST = false;
  }
  window.addEventListener("hashchange", function () { if ($("#more").open) $("#more").close(); if ($("#drawer").open) $("#drawer").close(); route(); });
  var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { placeTab(TAB.g || SEC2G[ROUTE.id] || (GRP[ROUTE.id] ? ROUTE.id : null), false); $$(".seg").forEach(segPlace); fitTitle($("#view")); }, 120); });

  /* ---------- Klicks ---------- */
  document.addEventListener("click", function (e) {
    var o = e.target.closest("[data-open]"); if (o) { openLb(o.getAttribute("data-open"), o.getAttribute("data-ctx")); return; }
    var m = e.target.closest("[data-more]");
    if (m) { var s = m.getAttribute("data-sec"), g = m.getAttribute("data-more"); libState(s).more[g] = (libState(s).more[g] || 0) + 96; $("#libBody").innerHTML = libBody(s); return; }
    var c = e.target.closest("[data-copy]"); if (c) { copy(c.getAttribute("data-copy"), c.getAttribute("data-copy") + " kopiert"); return; }
    var k = e.target.closest("[data-copyk]"); if (k) { var kk = KX[k.getAttribute("data-copyk")]; if (kk) copy(ctxText(kk), "Steckbrief kopiert"); return; }
    var st = e.target.closest("[data-steck]"); if (st) { openSteck(st.getAttribute("data-steck")); return; }
    var th = e.target.closest("[data-theme-btn]"); if (th) { toggleTheme(th); return; }
    var a = e.target.closest("[data-act]"); if (!a) return;
    var act = a.getAttribute("data-act");
    if (act === "search") openSearch(); else if (act === "more") $("#more").showModal(); else if (act === "more-x") $("#more").close();
  });
  ["drawer", "more"].forEach(function (id) { var d = $("#" + id); d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); });
  $("#drX").addEventListener("click", function () { $("#drawer").close(); });
  $("#searchTop").addEventListener("click", openSearch);

  /* ---------- Lightbox ---------- */
  var lb = $("#lb"), LB = { list: [], i: 0 };
  function mdToHtml(src) {
    var lines = src.replace(/\r/g, "").split("\n"), out = [], i = 0;
    var inl = function (t) { return esc(t).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>").replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>'); };
    var cells = function (l) { return l.replace(/^\||\|$/g, "").split("|").map(function (x) { return x.trim(); }); };
    while (i < lines.length) {
      var l = lines[i], m;
      if (/^\s*$/.test(l)) { i++; continue; }
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { var n = Math.min(m[1].length, 3); out.push("<h" + n + ">" + inl(m[2]) + "</h" + n + ">"); i++; continue; }
      if (/^-{3,}\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
      if (/^\|/.test(l) && /^\|?\s*:?-{2,}/.test(lines[i + 1] || "")) {
        var hd = cells(l); i += 2; var rows = []; while (i < lines.length && /^\|/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
        out.push('<div class="tw"><table><thead><tr>' + hd.map(function (x) { return "<th>" + inl(x) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + inl(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>"); continue;
      }
      if (/^\s*[-*]\s+/.test(l)) { var li = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { li.push("<li>" + inl(lines[i].replace(/^\s*[-*]\s+/, "")) + "</li>"); i++; } out.push("<ul>" + li.join("") + "</ul>"); continue; }
      if (/^\s*\d+\.\s+/.test(l)) { var lo = []; while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { lo.push("<li>" + inl(lines[i].replace(/^\s*\d+\.\s+/, "")) + "</li>"); i++; } out.push("<ol>" + lo.join("") + "</ol>"); continue; }
      if (/^>\s?/.test(l)) { var q = []; while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, "")); i++; } out.push("<blockquote>" + inl(q.join(" ")) + "</blockquote>"); continue; }
      var p = []; while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(#{1,4}\s|\||\s*[-*]\s|\s*\d+\.\s|>|-{3,})/.test(lines[i])) { p.push(lines[i]); i++; }
      if (!p.length) { p.push(lines[i]); i++; }
      out.push("<p>" + inl(p.join(" ")) + "</p>");
    }
    return out.join("\n");
  }
  function viewerSecOf(it) {
    var hit = null;
    D.webapps.forEach(function (w) {
      if (!w.sec || hit) return;
      var dir = w.local ? w.local.split("/").slice(0, -1).join("/") + "/" : null;
      if ((dir && it.f.indexOf(dir) === 0) || (it.viewer && it.viewer === w.live)) hit = w.sec;
    });
    return hit;
  }
  function stageHTML(it) {
    var src = esc(it.p);
    if (it.x) return '<div class="lb-info pane">' + (it.th ? '<img src="' + esc(it.th) + '" alt="">' : "") + "<b>" + esc(it.n) + "</b><p>Diese Datei (" + esc(it.e.toUpperCase()) + ", " + fmtSize(it.s) + ") ist in der Online Fassung nicht enthalten. Das Original gibt es auf Anfrage, es liegt im Projektordner.</p></div>";
    if (it.t === "image") return '<img src="' + esc(it.pv || it.p) + '" alt="' + esc(it.n) + '">';
    if (it.t === "video") return '<video controls autoplay playsinline preload="metadata" src="' + src + '"' + (it.th ? ' poster="' + esc(it.th) + '"' : "") + ' onerror="this.outerHTML=\'<div class=lb-err>Dieses Videoformat spielt der Browser nicht ab. Bitte herunterladen.</div>\'"></video>';
    if (it.t === "audio") return '<div class="lb-info"><b>' + esc(it.n) + '</b><audio controls autoplay src="' + src + '" style="width:100%"></audio></div>';
    if (it.t === "model" && it.e === "glb") {
      loadMV(); var vs = viewerSecOf(it);
      return '<model-viewer src="' + src + '" camera-controls touch-action="pan-y" shadow-intensity="0.6" exposure="1" environment-image="neutral" interaction-prompt="none" loading="eager" alt="' + esc(it.n) + '" style="background:var(--pane-2)">' + (it.th ? '<img slot="poster" src="' + esc(it.th) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : "") + '<div slot="progress-bar" class="mv-load">3D Modell wird geladen…</div></model-viewer>' +
        (vs ? '<a class="btn sm or mv-go" href="#/' + vs + '/3d" data-close-lb>' + ic("cube") + "Begehbare 3D Ansicht mit Ansichten</a>" : "") + '<p class="mv-tip">Ziehen dreht, Mausrad zoomt, Rechtsklick verschiebt</p>';
    }
    if (it.t === "pdf") return '<iframe src="' + src + '#view=FitH" title="' + esc(it.n) + '"></iframe>';
    if (it.t === "web") return '<iframe src="' + src + '" title="' + esc(it.n) + '"></iframe>';
    if (it.t === "text") { var tx = D.texts[it.id]; if (tx != null) return '<div class="doc md pane">' + (it.e === "md" ? mdToHtml(tx) : "<pre style='white-space:pre-wrap;font:inherit'>" + esc(tx) + "</pre>") + "</div>"; }
    return '<div class="lb-info pane">' + (it.th ? '<img src="' + esc(it.th) + '" alt="">' : "") + "<b>" + esc(it.n) + "</b><p>Dieses Format zeigt der Browser nicht an (" + esc(it.e.toUpperCase()) + "). Lade die Datei herunter und öffne sie im passenden Programm.</p></div>";
  }
  function loadMV() {
    if ((window.customElements && customElements.get("model-viewer")) || document.getElementById("mvScript")) return;
    /* die GLBs sind mit meshopt komprimiert, model-viewer braucht dafür den Decoder */
    self.ModelViewerElement = self.ModelViewerElement || {};
    self.ModelViewerElement.meshoptDecoderLocation = "https://cdn.jsdelivr.net/npm/meshoptimizer@0.21.0/meshopt_decoder.js";
    var sc = document.createElement("script"); sc.type = "module"; sc.id = "mvScript";
    sc.src = "https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js"; document.head.appendChild(sc);
  }
  function showLb() {
    var id = LB.list[LB.i], it = IT[id]; if (!it) return;
    $("#lbT").textContent = it.n;
    var dir = it.f.split("/").slice(0, -1).join(" / ");
    $("#lbS").textContent = it.e.toUpperCase() + ", " + fmtSize(it.s) + (it.w ? ", " + it.w + " x " + it.h + " px" : "") + (it.d ? ", " + fmtDur(it.d) : "") + (it.lq ? ", Web Qualität" : "") + (LB.list.length > 1 ? ", " + (LB.i + 1) + " von " + LB.list.length : "") + ", " + dir;
    var dl = $("#lbDl"); dl.href = it.p; dl.setAttribute("download", it.dn || it.f.split("/").pop());
    $("#lbTab").href = it.p; dl.hidden = $("#lbTab").hidden = !!it.x;
    $("#lbStage").innerHTML = stageHTML(it);
    var mv = $("#lbStage model-viewer"); if (mv) mv.addEventListener("load", function () { var p = $(".mv-load", mv); if (p) p.remove(); });
    $("#lbPrev").disabled = LB.i <= 0; $("#lbNext").disabled = LB.i >= LB.list.length - 1;
    $("#lbPrev").hidden = $("#lbNext").hidden = LB.list.length < 2;
  }
  function openLb(id, ctx) {
    var list = CTX[ctx] && CTX[ctx].indexOf(id) >= 0 ? CTX[ctx] : [id];
    LB.list = list; LB.i = list.indexOf(id);
    if (!lb.open) lb.showModal();
    showLb();
  }
  function stopMedia() { $$("video,audio", lb).forEach(function (m) { m.pause(); }); $("#lbStage").innerHTML = ""; }
  $("#lbX").addEventListener("click", function () { lb.close(); });
  lb.addEventListener("close", stopMedia);
  lb.addEventListener("click", function (e) { if (e.target === lb || e.target.closest("[data-close-lb]")) lb.close(); });
  $("#lbPrev").addEventListener("click", function () { if (LB.i > 0) { LB.i--; showLb(); } });
  $("#lbNext").addEventListener("click", function () { if (LB.i < LB.list.length - 1) { LB.i++; showLb(); } });
  document.addEventListener("keydown", function (e) {
    if (lb.open && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.target.closest("video,audio,input,iframe,model-viewer")) { e.preventDefault(); if (e.key === "ArrowLeft") $("#lbPrev").click(); else $("#lbNext").click(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); }
  });

  /* ---------- Suche ---------- */
  var sr = $("#srch"), SR = { sel: 0, hits: [] };
  var KIDX = D.kontext.map(function (k) { return { k: k, t: norm(ctxText(k)) }; });
  var PIDX = (D.proj || []).map(function (p) { return { p: p, t: norm([p.t, p.ort, p.status, p.nr ? "projekt " + p.nr : "", (GRP[p.gruppe] || {}).t, (D.sec[p.id] || ["", ""])[1]].join(" ")) }; });
  var WIDX = D.webapps.map(function (w) { return { w: w, t: norm(w.t + " " + w.d) }; });
  function runSearch(q) {
    var qs = norm(q).split(/\s+/).filter(Boolean), res = $("#srRes");
    if (!qs.length) {
      SR.hits = []; var h0 = '<div class="sr-h">Projekte</div>';
      (D.proj || []).filter(function (p) { return SEC2G[p.id] && GRP[p.gruppe] && p.gruppe !== "ci" && p.gruppe !== "3d"; }).forEach(function (p) {
        SR.hits.push({ href: "#/" + p.id }); var cv = coverOf(p.id);
        h0 += '<a class="sr-r" role="option" href="#/' + p.id + '" data-hit="' + (SR.hits.length - 1) + '"><span class="th">' + (cv && cv.th ? '<img src="' + esc(cv.th) + '" alt="" loading="lazy">' : ic(GRP[p.gruppe].ic)) + "</span><div><b>" + esc(p.t) + "</b><small>" + esc([p.ort, p.status].filter(Boolean).join(", ")) + "</small></div></a>";
      });
      res.innerHTML = h0; SR.sel = 0; mark(); return;
    }
    var items = ALL_IDS.map(function (i) { var it = IT[i], n = norm(it.n), t = n + " " + norm(it.f + " " + SEC_OF[i][1]);
      if (!qs.every(function (x) { return t.indexOf(x) >= 0; })) return null; return { i: i, sc: (qs.every(function (x) { return n.indexOf(x) >= 0; }) ? 0 : 1) * 1e9 + n.length }; }).filter(Boolean).sort(function (a, b) { return a.sc - b.sc; });
    var match = function (x) { return qs.every(function (q) { return x.t.indexOf(q) >= 0; }); };
    var rang = function (x) { var t = norm(x.p.t), o = norm([x.p.t, x.p.ort, x.p.status, x.p.nr ? "projekt " + x.p.nr : ""].join(" ")); return qs.every(function (q) { return t.indexOf(q) >= 0; }) ? 0 : qs.every(function (q) { return o.indexOf(q) >= 0; }) ? 1 : 2; };
    var ps = PIDX.filter(match).map(function (x, k) { return { x: x, r: rang(x), k: k }; }).sort(function (a, b) { return a.r - b.r || a.k - b.k; }).map(function (y) { return y.x; }), ks = KIDX.filter(match), ws = WIDX.filter(match);
    var h = "", hits = [];
    if (ps.length) { h += '<div class="sr-h">Projekte</div>'; ps.slice(0, 6).forEach(function (x) { var p = x.p, cv = coverOf(p.id); hits.push({ href: "#/" + p.id }); h += '<a class="sr-r" role="option" href="#/' + p.id + '" data-hit="' + (hits.length - 1) + '"><span class="th">' + (cv && cv.th ? '<img src="' + esc(cv.th) + '" alt="" loading="lazy">' : ic((GRP[p.gruppe] || {}).ic)) + "</span><div><b>" + esc(p.t) + "</b><small>" + esc([p.ort, p.status].filter(Boolean).join(", ")) + "</small></div></a>"; }); }
    if (ks.length) { h += '<div class="sr-h">Steckbriefe</div>'; ks.slice(0, 4).forEach(function (x) { hits.push({ href: "#/kontext/" + x.k.id }); h += '<a class="sr-r" role="option" href="#/kontext/' + x.k.id + '" data-hit="' + (hits.length - 1) + '"><span class="th">' + ic(x.k.icon) + "</span><div><b>" + esc(x.k.title) + "</b><small>" + esc(x.k.lead) + "</small></div></a>"; }); }
    if (ws.length) { h += '<div class="sr-h">3D Viewer und Seiten</div>'; ws.slice(0, 4).forEach(function (x) { var u = x.w.sec ? "#/" + x.w.sec + "/3d" : (x.w.live || "dateien/" + enc(x.w.local)); hits.push({ href: u, ext: !x.w.sec }); h += '<a class="sr-r" role="option" href="' + esc(u) + '"' + (x.w.sec ? "" : ' target="_blank" rel="noopener"') + ' data-hit="' + (hits.length - 1) + '"><span class="th">' + ic(x.w.sec ? "cube" : "link") + "</span><div><b>" + esc(x.w.t) + "</b><small>" + esc(x.w.d) + "</small></div></a>"; }); }
    if (items.length) {
      var top = items.slice(0, 40).map(function (x) { return x.i; }); CTX.srch = items.map(function (x) { return x.i; });
      h += '<div class="sr-h">Dateien, ' + nf(items.length) + " Treffer</div>";
      top.forEach(function (i) { var it = IT[i]; hits.push({ open: i }); h += '<button class="sr-r" role="option" type="button" data-hit="' + (hits.length - 1) + '"><span class="th">' + (it.th ? '<img src="' + esc(it.th) + '" alt="" loading="lazy">' : esc(it.e)) + "</span><div><b>" + esc(it.n) + "</b><small>" + esc(SEC_OF[i][1]) + ", " + it.e.toUpperCase() + ", " + fmtSize(it.s) + "</small></div></button>"; });
    }
    res.innerHTML = h || '<div class="sr-empty">Nichts gefunden. Kürzer suchen, zum Beispiel nur den Ort oder den Dateityp.</div>'; SR.hits = hits; SR.sel = 0; mark();
  }
  function mark() { $$(".sr-r[data-hit]", sr).forEach(function (e, k) { e.classList.toggle("on", k === SR.sel); e.setAttribute("aria-selected", k === SR.sel); }); var on = $(".sr-r.on", sr); if (on) on.scrollIntoView({ block: "nearest" }); }
  function openSearch() { if ($("#more").open) $("#more").close(); if (!sr.open) sr.showModal(); $("#srQ").focus(); $("#srQ").select(); runSearch($("#srQ").value); }
  function pickHit(k) {
    var h = SR.hits[k]; if (!h) return; sr.close();
    if (h.open) openLb(h.open, "srch"); else if (h.ext) window.open(h.href, "_blank", "noopener"); else location.hash = h.href;
  }
  $("#srX").addEventListener("click", function () { sr.close(); });
  sr.addEventListener("click", function (e) { if (e.target === sr) sr.close(); });
  $("#srQ").addEventListener("input", function (e) { runSearch(e.target.value); });
  $("#srQ").addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); SR.sel = Math.min(SR.sel + 1, SR.hits.length - 1); mark(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); SR.sel = Math.max(SR.sel - 1, 0); mark(); }
    else if (e.key === "Enter") { e.preventDefault(); pickHit(SR.sel); }
  });
  $("#srRes").addEventListener("click", function (e) { var h = e.target.closest("[data-hit]"); if (h) { e.preventDefault(); pickHit(+h.getAttribute("data-hit")); } });

  /* ---------- Start ---------- */
  buildChrome(); applyTheme(); route();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitTitle($("#view")); placeTab(TAB.g || SEC2G[ROUTE.id] || (GRP[ROUTE.id] ? ROUTE.id : null), false); $$(".seg").forEach(segPlace); });
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { if (themeMode() === "auto") applyTheme(); });
})();
