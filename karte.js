/* Mmaah Dashboard: 3D Deutschlandkarte der Startseite (seit 05.12.2026, Naders Wunsch).
   Eigenes ES Modul. Es meldet sich als window.MmaahKarte an, three.js (0.170.0 über die Importmap in index.html)
   und der Umriss (world-atlas@2, Land 276, topojson-client@3) werden erst geladen, wenn die Startseite die Karte einbindet.
   Aufbau: Platte in Aubergine, Pins in Orange Rot, Headquarter größer in Gelb und pulsierend. Pins werden in 3D gezeichnet,
   anklickbar sind Knöpfe darüber (Tastatur und Screenreader). Nah beieinander liegende Läden fasst die Karte je nach Zoom zusammen.
   Ohne WebGL oder ohne Umriss zeigt die Startseite die schlichte Liste der Orte (app.js baut sie, hier wird nur umgeschaltet). */

const ATLAS = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json";
const TOPO = "https://cdn.jsdelivr.net/npm/topojson-client@3/+esm";
const COL = { or: 0xFF4005, au: 0x4F0423, ge: 0xFDE233, cr: 0xFCFAF7 };
const LAT0 = 51.16, LON0 = 10.45, K = 1.25, COS0 = Math.cos(LAT0 * Math.PI / 180);
const DEPTH = 0.26, BEV = 0.035, TOP = DEPTH + BEV;
const FOV = 32, TANH = Math.tan(FOV * Math.PI / 360);
const CLUSTER_PX = 24;
const px = (lon) => (lon - LON0) * COS0 * K;
const pz = (lat) => -(lat - LAT0) * K;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

let ringsPromise = null;
function loadRings() {
  if (!ringsPromise) {
    ringsPromise = (async () => {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
      try {
        const [topo, atlas] = await Promise.all([
          import(TOPO),
          fetch(ATLAS, { signal: ctl.signal }).then((r) => { if (!r.ok) throw new Error("Umriss " + r.status); return r.json(); }),
        ]);
        const f = topo.feature(atlas, atlas.objects.countries).features.find((x) => String(x.id) === "276");
        if (!f) throw new Error("Deutschland fehlt im Umriss");
        return f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      } finally { clearTimeout(timer); }
    })().catch((e) => { ringsPromise = null; throw e; });
  }
  return ringsPromise;
}
function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; }
}
function radialTexture(THREE, inner, outer, mid) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  gr.addColorStop(0, inner); if (mid) gr.addColorStop(0.5, mid); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* mount(root, opts) liefert sofort { destroy }. root ist .k-hero mit .k-stage, .k-marks, .k-panel, #kList.
   opts: orte, proj (sec -> {t,status,nr}), hq (Links zu den Markenelementen), ic (Symbol Funktion), motion */
function mount(root, opts) {
  let dead = false, ctl = null, cleanup = null;
  const api = { destroy() { dead = true; offs.forEach((f) => f()); offs.length = 0; if (cleanup) cleanup(); } };
  const stage = root.querySelector(".k-stage"), marks = root.querySelector(".k-marks"), panel = root.querySelector(".k-panel");
  const list = root.querySelector("#kList"), listBtn = root.querySelector(".k-listbtn");
  const ic = opts.ic || (() => ""), MOTION = opts.motion !== false;
  const offs = [];   /* aufzuräumende Listener */
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); offs.push(() => el.removeEventListener(ev, fn, o)); };

  function fail(why) {
    if (dead) return;
    if (why) console.warn("Karte als Liste:", why);
    root.classList.add("k-fail");
    if (list) {
      list.hidden = false;
      list.querySelectorAll("button.kl-o").forEach((b) => { const d = document.createElement("div"); d.className = "kl-o"; d.innerHTML = b.innerHTML; b.replaceWith(d); });
    }
  }
  /* Liste ein und aus (gilt auch ohne Karte) */
  function setList(open) {
    if (!list || root.classList.contains("k-fail")) return;
    list.hidden = !open; if (listBtn) listBtn.setAttribute("aria-expanded", String(open));
    if (open) { const f = list.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
  }
  if (listBtn) on(listBtn, "click", () => setList(list.hidden));
  if (list) on(list, "click", (e) => {
    if (e.target.closest(".kl-x")) { setList(false); listBtn && listBtn.focus(); return; }
    const b = e.target.closest("button[data-ort]"); if (!b || !ctl) return;
    setList(false); ctl.select(b.getAttribute("data-ort"));
  });

  if (!hasWebGL()) { fail("kein WebGL"); return api; }


  Promise.all([import("three"), loadRings()]).then(([THREE, rings]) => {
    if (dead) return;
    try { const r = build(THREE, rings); ctl = r.ctl; cleanup = r.cleanup; } catch (e) { fail(e && e.message); }
  }, (e) => fail(e && e.message));

  function build(THREE, rings) {
    const W0 = () => Math.max(1, stage.clientWidth), H0 = () => Math.max(1, stage.clientHeight);
    let W = W0(), H = H0();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, W < 760 ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    stage.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.01, 200);
    const world = new THREE.Group(); scene.add(world);

    /* Licht: weich von oben, warm von Nordwest */
    scene.add(new THREE.HemisphereLight(0xFCFAF7, 0x4F0423, 1.15));
    const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-4, 10, 5); scene.add(sun);
    const rim = new THREE.DirectionalLight(0xFF4005, 0.35); rim.position.set(5, 2, -6); scene.add(rim);

    /* Platte aus dem Umriss */
    const shapes = [], edgeMat = new THREE.LineBasicMaterial({ color: COL.or, transparent: true, opacity: 0.9 });
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    rings.forEach((poly) => {
      const toV = (ring) => ring.map(([lon, lat]) => new THREE.Vector2(px(lon), -pz(lat)));
      const outer = toV(poly[0]); if (outer.length < 4) return;
      const sh = new THREE.Shape(outer);
      poly.slice(1).forEach((h) => sh.holes.push(new THREE.Path(toV(h))));
      shapes.push(sh);
      outer.forEach((v) => { minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minZ = Math.min(minZ, -v.y); maxZ = Math.max(maxZ, -v.y); });
      const pts = poly[0].map(([lon, lat]) => new THREE.Vector3(px(lon), TOP + 0.002, pz(lat)));
      const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), edgeMat); ln.renderOrder = 2; world.add(ln);
    });
    const plateGeo = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV * 0.6, bevelSegments: 2, curveSegments: 1 });
    plateGeo.rotateX(-Math.PI / 2);
    /* feines Punkteraster auf der Oberseite (Abstand rund 4,5 km), gibt beim Heranfahren Halt, aus der Ferne nur ein Schimmer */
    const dc = document.createElement("canvas"); dc.width = dc.height = 64;
    const dg = dc.getContext("2d"); dg.fillStyle = "#4F0423"; dg.fillRect(0, 0, 64, 64);
    dg.fillStyle = "rgba(252,250,247,0.16)"; dg.beginPath(); dg.arc(32, 32, 3.2, 0, Math.PI * 2); dg.fill();
    const dotTex = new THREE.CanvasTexture(dc); dotTex.colorSpace = THREE.SRGBColorSpace;
    dotTex.wrapS = dotTex.wrapT = THREE.RepeatWrapping; dotTex.repeat.set(22, 22); dotTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const topMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: dotTex, roughness: 0.82, metalness: 0.0 });
    const sideMat = new THREE.MeshStandardMaterial({ color: COL.au, roughness: 0.95, metalness: 0.0 });
    const plate = new THREE.Mesh(plateGeo, [topMat, sideMat]); world.add(plate);
    const CX = (minX + maxX) / 2, CZ = (minZ + maxZ) / 2, SPAN_X = maxX - minX, SPAN_Z = maxZ - minZ;

    /* weicher Schatten unter der Platte */
    const shTex = radialTexture(THREE, "rgba(79,4,35,0.34)", "rgba(79,4,35,0)", "rgba(79,4,35,0.12)");
    const shMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(SPAN_X * 1.25, SPAN_Z * 1.05), shMat);
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(CX, -0.6, CZ); scene.add(shadow);

    /* Pins: geteilte Geometrien und Materialien */
    const G = {
      stem: new THREE.CylinderGeometry(0.028, 0.028, 1, 8).translate(0, 0.5, 0),
      ball: new THREE.SphereGeometry(1, 24, 16),
      base: new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
      ring: new THREE.RingGeometry(0.78, 1, 48).rotateX(-Math.PI / 2),
    };
    const haloOr = radialTexture(THREE, "rgba(255,64,5,0.85)", "rgba(255,64,5,0)");
    const haloGe = radialTexture(THREE, "rgba(253,226,51,0.95)", "rgba(253,226,51,0)");
    const M = {
      or: new THREE.MeshBasicMaterial({ color: COL.or }),
      ge: new THREE.MeshBasicMaterial({ color: COL.ge }),
      rim: new THREE.MeshBasicMaterial({ color: COL.au, side: THREE.BackSide }),
      baseOr: new THREE.MeshBasicMaterial({ color: COL.or, transparent: true, opacity: 0.45, depthWrite: false }),
      baseGe: new THREE.MeshBasicMaterial({ color: COL.ge, transparent: true, opacity: 0.6, depthWrite: false }),
      haloOr: new THREE.SpriteMaterial({ map: haloOr, transparent: true, depthWrite: false, opacity: 0.55 }),
      haloGe: new THREE.SpriteMaterial({ map: haloGe, transparent: true, depthWrite: false, opacity: 0.7 }),
    };
    const pulseMat = new THREE.MeshBasicMaterial({ color: COL.ge, transparent: true, opacity: 0.6, depthWrite: false });

    function makePin(kind) {
      const hq = kind === "hq", cl = kind === "cluster";
      const H = hq ? 2.3 : 1, r = hq ? 0.2 : 0.15, mat = hq ? M.ge : M.or;
      const g = new THREE.Group();
      const stem = new THREE.Mesh(G.stem, mat); stem.scale.y = H; g.add(stem);
      if (!cl) {   /* Sammelpins bekommen statt Kugel die Zahl als Knopf darüber */
        const head = new THREE.Mesh(G.ball, mat); head.scale.setScalar(r); head.position.y = H; g.add(head);
        const rimM = new THREE.Mesh(G.ball, M.rim); rimM.scale.setScalar(r * 1.22); rimM.position.y = H; g.add(rimM);
      }
      const base = new THREE.Mesh(G.base, hq ? M.baseGe : M.baseOr); base.scale.setScalar(hq ? 0.2 : 0.13); base.position.y = 0.003; g.add(base);
      const halo = new THREE.Sprite(hq ? M.haloGe : M.haloOr); halo.scale.setScalar(r * (cl ? 6.5 : 5.5)); halo.position.y = H; g.add(halo);
      g.userData = { H, halo };
      if (hq) { const p = new THREE.Mesh(G.ring, pulseMat); p.scale.setScalar(0.22); p.position.y = 0.004; g.add(p); g.userData.pulse = p; }
      return g;
    }

    /* Orte */
    const ORTE = (opts.orte || []).filter((o) => isFinite(o.lat) && isFinite(o.lon)).map((o) => Object.assign({}, o, { pos: new THREE.Vector3(px(o.lon), TOP, pz(o.lat)) }));
    const BY = {}; ORTE.forEach((o) => { BY[o.id] = o; });
    const LADEN = ORTE.filter((o) => o.art !== "hq"), HQ = ORTE.find((o) => o.art === "hq");
    const label = (o) => (o.art === "hq" ? "Headquarter" : o.stadt + " " + o.name);

    /* Knoten = ein Pin mit Knopf: einzelner Ort, Sammelpin oder Headquarter */
    const nodes = new Map();
    function makeNode(ids, kind) {
      const os = ids.map((i) => BY[i]);
      const pos = new THREE.Vector3(); os.forEach((o) => pos.add(o.pos)); pos.multiplyScalar(1 / os.length);
      const pin = makePin(kind); pin.position.copy(pos); world.add(pin);
      const b = document.createElement("button");
      b.type = "button"; b.className = "km" + (kind === "hq" ? " hq" : kind === "cluster" ? " cl" : "");
      if (kind === "cluster") {
        const cities = {}; os.forEach((o) => { cities[o.stadt] = (cities[o.stadt] || 0) + 1; });
        const cs = Object.keys(cities).sort((a, c) => cities[c] - cities[a]);
        const name = cs.length === 1 ? cs[0] : cs.length === 2 ? cs[0] + " und " + cs[1] : cs[0] + " und Umgebung";
        b.innerHTML = '<span class="km-n" aria-hidden="true">' + os.length + '</span><span class="km-l">' + esc(name) + "</span>";
        b.setAttribute("aria-label", name + ", " + os.length + " Läden, näher heran");
      } else {
        const o = os[0];
        b.innerHTML = '<span class="km-l">' + esc(label(o)) + "</span>";
        b.setAttribute("aria-label", label(o) + ", Infos anzeigen");
      }
      const key = kind === "hq" ? "hq" : ids.join("|");
      b.dataset.key = key;
      marks.appendChild(b);
      const n = { key, ids, kind, pin, btn: b, pos, hover: false, sc: 1 };
      nodes.set(key, n);
      return n;
    }
    function dropNode(n) { world.remove(n.pin); n.btn.remove(); nodes.delete(n.key); }
    if (HQ) makeNode([HQ.id], "hq");

    /* Kamera Zustand: Ziel, Abstand, Neigung, Drehung, Bildverschiebung (für das Infofeld) */
    const cam = { tx: CX, ty: 0, tz: CZ, dist: 15, pol: 0.62, az: 0, ox: 0, oy: 0, yaw: 0, pitch: 0 };
    let anim = null, state = { mode: "overview" }, stack = [];
    const mobile = () => W < 760;
    function overDist() {
      const needH = SPAN_Z * Math.cos(0.62) + 0.9, needW = SPAN_X + 0.6;
      return Math.max(needH / (2 * TANH), needW / (2 * TANH * (W / H))) * (mobile() ? 1.04 : 1.1);
    }
    function camFor(s) {
      const pnl = s.mode !== "overview";
      const ox = pnl ? (mobile() ? 0 : -Math.min(W * 0.2, 230)) : (W > 900 ? -W * 0.06 : 0);
      const oy = pnl ? (mobile() ? H * 0.24 : 0) : (mobile() ? -H * 0.05 : 0);
      if (s.mode === "overview") return { tx: CX, ty: 0, tz: CZ, dist: overDist(), pol: 0.62, az: 0, ox, oy, yaw: 0, pitch: 0 };
      if (s.mode === "cluster") {
        const os = s.ids.map((i) => BY[i]);
        let a = 1e9, b = -1e9, c = 1e9, d = -1e9, x = 0, z = 0;
        os.forEach((o) => { a = Math.min(a, o.pos.x); b = Math.max(b, o.pos.x); c = Math.min(c, o.pos.z); d = Math.max(d, o.pos.z); x += o.pos.x; z += o.pos.z; });
        /* so nah, dass alle Läden der Gruppe in den freien Teil neben oder über dem Infofeld passen */
        const wFrac = mobile() ? 0.9 : Math.max(0.4, (W - 460) / W), hFrac = mobile() ? 0.42 : 0.8;
        const need = Math.max(((d - c) + 0.02) * Math.cos(0.72) / hFrac, ((b - a) + 0.02) / (wFrac * (W / H)));
        const dist = clamp((need / (2 * TANH)) * 1.15, 0.3, 8);
        return { tx: x / os.length, ty: TOP, tz: z / os.length, dist, pol: 0.72, az: 0, ox, oy, yaw: 0, pitch: 0 };
      }
      const o = BY[s.id];
      return { tx: o.pos.x, ty: TOP, tz: o.pos.z, dist: (o.art === "hq" ? 0.5 : 0.42) * (mobile() ? 1.35 : 1), pol: 0.86, az: o.art === "hq" ? 0.25 : -0.22, ox, oy, yaw: 0, pitch: 0 };
    }
    function flyTo(t, instant) {
      const from = Object.assign({}, cam), dur = instant || !MOTION ? 0 : 1250;
      if (!dur) { Object.assign(cam, t); anim = null; applyCam(); dirty = true; invalidate(); return; }
      anim = { from, to: t, t0: performance.now(), dur };
      invalidate();
    }
    const tgt = new THREE.Vector3();
    function applyCam() {
      const pol = clamp(cam.pol + cam.pitch, 0.25, 1.15), az = cam.az + cam.yaw, s = Math.sin(pol);
      tgt.set(cam.tx, cam.ty, cam.tz);
      camera.position.set(cam.tx + cam.dist * s * Math.sin(az), cam.ty + cam.dist * Math.cos(pol), cam.tz + cam.dist * s * Math.cos(az));
      camera.lookAt(tgt);
      camera.near = Math.max(0.005, cam.dist * 0.03); camera.far = cam.dist * 8 + 40;
      camera.aspect = W / H;
      if (cam.ox || cam.oy) camera.setViewOffset(W, H, cam.ox, cam.oy, W, H); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }

    /* Zusammenfassen nach Bildschirm Abstand, nur wenn sich die Kamera bewegt hat */
    let lastKey = "";
    const v3 = new THREE.Vector3();
    function sync() {
      const k = [cam.tx, cam.tz, cam.dist, cam.pol, cam.az, cam.yaw, cam.pitch, cam.ox, cam.oy, W, H].map((x) => x.toFixed(3)).join();
      if (k === lastKey) return; lastKey = k;
      const pts = LADEN.map((o) => { v3.copy(o.pos).project(camera); return { o, x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * H }; });
      const used = new Set(), want = new Set();
      pts.forEach((p) => {
        if (used.has(p.o.id)) return;
        const g = [p.o.id]; used.add(p.o.id);
        pts.forEach((q) => { if (!used.has(q.o.id) && Math.hypot(q.x - p.x, q.y - p.y) < CLUSTER_PX) { g.push(q.o.id); used.add(q.o.id); } });
        const key = g.join("|"); want.add(key);
        if (!nodes.has(key)) makeNode(g, g.length > 1 ? "cluster" : "laden");
      });
      nodes.forEach((n) => { if (n.kind !== "hq" && !want.has(n.key)) dropNode(n); });
    }

    /* Infofeld */
    const proj = opts.proj || {};
    function dot(st) { const s = String(st || "").toLowerCase(); return s.indexOf("geschlossen") >= 0 ? "zu" : /eröffnung|coming|soon/.test(s) ? "bald" : "auf"; }
    function renderPanel() {
      if (state.mode === "overview") { panel.hidden = true; panel.innerHTML = ""; root.dataset.mode = "overview"; return; }
      root.dataset.mode = state.mode;
      let h = '<div class="kp-top"><button class="btn sm kp-back" type="button">' + ic("back") + (stack.length ? "Zurück" : "Gesamtansicht") + "</button></div>";
      if (state.mode === "cluster") {
        const os = state.ids.map((i) => BY[i]), cities = [...new Set(os.map((o) => o.stadt))];
        h += '<h2 class="kp-t">' + esc(cities.join(" und ")) + '</h2><p class="kp-sub">' + os.length + " Läden</p>" +
          '<ul class="kp-list">' + os.map((o) => '<li><button type="button" data-ort="' + esc(o.id) + '"><b>' + esc(o.name) + (cities.length > 1 ? ", " + esc(o.stadt) : "") + "</b><span><i class=\"kp-dot " + dot(o.status) + '"></i>' + esc(o.status) + "</span>" + (o.sec ? '<em>Projekt</em>' : "") + "</button></li>").join("") + "</ul>";
      } else {
        const o = BY[state.id], hq = o.art === "hq", p = o.sec && proj[o.sec];
        h += '<p class="kp-art">' + (hq ? esc(o.stadt) : "Mmaah Laden") + '</p><h2 class="kp-t">' + esc(hq ? "Mmaah Headquarter" : label(o)) + "</h2>" +
          '<p class="kp-adr">' + ic("flag") + "<span>" + esc(o.adresse) + "</span></p>" +
          '<p class="kp-st"><i class="kp-dot ' + (hq ? "hq" : dot(o.status)) + '"></i>' + esc(o.status) + "</p>";
        if (p && p.status !== o.status) h += '<p class="kp-pr">Projekt ' + esc(p.nr || "") + ": " + esc(p.status || "") + "</p>";
        if (hq) {
          h += '<p class="kp-lead">Alles, was die Marke betrifft:</p><div class="kp-brand">' + (opts.hq || []).map((l) =>
            '<a href="' + esc(l.href) + '">' + ic(l.ic) + "<b>" + esc(l.t) + "</b><span>" + esc(l.d) + "</span></a>").join("") + "</div>";
        } else if (o.sec) {
          h += '<div class="kp-act">' + (o.viewer ? '<a class="btn or" href="#/' + esc(o.sec) + '/3d">' + ic("cube") + "In den Laden</a>" : "") +
            '<a class="btn" href="#/' + esc(o.sec) + '">Zum Projekt' + ic("chev") + "</a></div>";
        } else {
          h += '<p class="kp-note">Für diesen Laden gibt es im Dashboard noch kein Projekt.</p>';
        }
      }
      panel.innerHTML = h; panel.hidden = false;
      panel.classList.remove("in"); void panel.offsetWidth; panel.classList.add("in");
    }
    function go(s, push) {
      if (push && state.mode !== "overview") stack.push(state);
      if (s.mode === "overview") stack = [];
      state = s; renderPanel(); flyTo(camFor(s));
      nodes.forEach((n) => n.btn.classList.toggle("on", s.mode === "ort" && n.ids.indexOf(s.id) >= 0));
      const f = panel.querySelector(".kp-t"); if (f && push !== "silent") { f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
    }
    function back() { go(stack.length ? stack.pop() : { mode: "overview" }, false); }
    function select(id) { if (BY[id]) go({ mode: "ort", id }, true); }

    on(marks, "click", (e) => {
      const b = e.target.closest(".km"); if (!b || moved) return;
      const n = nodes.get(b.dataset.key); if (!n) return;
      if (n.kind === "cluster") go({ mode: "cluster", ids: n.ids.slice() }, true); else select(n.ids[0]);
    });
    on(marks, "pointerover", (e) => { const b = e.target.closest(".km"); const n = b && nodes.get(b.dataset.key); if (n) { n.hover = true; invalidate(); } });
    on(marks, "pointerout", (e) => { const b = e.target.closest(".km"); const n = b && nodes.get(b.dataset.key); if (n) { n.hover = false; invalidate(); } });
    on(marks, "focusin", (e) => { const n = nodes.get(e.target.dataset && e.target.dataset.key); if (n) { n.hover = true; invalidate(); } });
    on(marks, "focusout", (e) => { const n = nodes.get(e.target.dataset && e.target.dataset.key); if (n) { n.hover = false; invalidate(); } });
    on(panel, "click", (e) => {
      if (e.target.closest(".kp-back")) { back(); return; }
      const b = e.target.closest("button[data-ort]"); if (b) select(b.getAttribute("data-ort"));
    });
    on(document, "keydown", (e) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (list && !list.hidden) { setList(false); return; }
      if (state.mode !== "overview") { e.preventDefault(); back(); }
    });

    /* Ziehen dreht leicht, begrenzt. Am Handy nur waagrecht, senkrecht scrollt die Seite (touch-action: pan-y). */
    let drag = null, moved = false;
    on(stage, "pointerdown", (e) => {
      if (e.button) return;
      drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, mouse: e.pointerType === "mouse", id: e.pointerId }; moved = false;
    });
    on(window, "pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) { moved = true; stage.classList.add("drag"); if (anim) { Object.assign(cam, anim.to); anim = null; } }
      cam.yaw = clamp(drag.yaw - dx * 0.004, -0.5, 0.5);
      if (drag.mouse) cam.pitch = clamp(drag.pitch - dy * 0.003, -0.22, 0.22);
      invalidate();
    });
    const up = () => { if (!drag) return; drag = null; stage.classList.remove("drag"); setTimeout(() => { moved = false; }, 0); };
    on(window, "pointerup", up); on(window, "pointercancel", up);

    /* Zeichnen nur wenn sichtbar, ruhig mit 30 Bildern, schneller beim Fliegen und Ziehen */
    let raf = 0, visible = true, dirty = true, last = 0;
    const t0 = performance.now(), head = new THREE.Vector3();
    function invalidate() { dirty = true; if (!raf && visible && !dead) raf = requestAnimationFrame(frame); }
    function frame(now) {
      raf = 0; if (dead) return;
      const busy = !!anim || !!drag;
      if (!busy && !dirty && MOTION && now - last < 32) { raf = requestAnimationFrame(frame); return; }
      last = now; dirty = false;
      if (anim) {
        const p = clamp((now - anim.t0) / anim.dur, 0, 1), e = ease(p), a = anim.from, b = anim.to;
        ["tx", "ty", "tz", "pol", "az", "ox", "oy", "yaw", "pitch"].forEach((k) => { cam[k] = a[k] + (b[k] - a[k]) * e; });
        cam.dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * e);
        if (p >= 1) anim = null;
      }
      applyCam(); sync();
      const t = (now - t0) / 1000, f = clamp(cam.dist / overDist(), 0, 1);
      if (MOTION) {   /* sanftes Schweben, beim Heranfahren fast still */
        world.position.y = Math.sin(t * 0.7) * 0.06 * f * f;
        world.rotation.z = Math.sin(t * 0.37) * 0.012 * f * f;
        world.rotation.x = Math.sin(t * 0.29) * 0.008 * f * f;
      }
      const pinS = cam.dist * (mobile() ? 0.034 : 0.028) * (1 + (mobile() ? 0.2 : 0.55) * (1 - f));   /* nah dran etwas größere Pins */
      nodes.forEach((n) => {
        const sel = state.mode === "ort" && n.ids.indexOf(state.id) >= 0;
        const want = n.hover || sel ? 1.3 : 1;
        n.sc += (want - n.sc) * (MOTION ? 0.25 : 1);
        if (Math.abs(want - n.sc) > 0.003) dirty = true;
        n.pin.scale.setScalar(pinS * n.sc);
        const u = n.pin.userData;
        if (u.pulse) {
          const ph = MOTION ? (t % 2.2) / 2.2 : 0.35;
          u.pulse.scale.setScalar(0.22 + ph * 0.75); pulseMat.opacity = 0.65 * (1 - ph);
          u.halo.material.opacity = 0.55 + (MOTION ? Math.sin(t * 2.9) * 0.2 : 0.1);
        }
      });
      world.updateMatrixWorld(true);
      renderer.render(scene, camera);
      nodes.forEach((n) => {   /* Knopf genau auf den Pinkopf */
        head.set(0, n.pin.userData.H, 0); n.pin.localToWorld(head); head.project(camera);
        const x = (head.x * 0.5 + 0.5) * W, y = (-head.y * 0.5 + 0.5) * H, out = head.z > 1 || x < -40 || x > W + 40 || y < -40 || y > H + 40;
        n.btn.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
        n.btn.style.visibility = out ? "hidden" : "";
      });
      if (visible && (MOTION || anim || drag || dirty)) raf = requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting && !document.hidden; if (visible) invalidate(); }, { threshold: 0.01 });
    io.observe(stage);
    on(document, "visibilitychange", () => { visible = !document.hidden && stage.getBoundingClientRect().bottom > 0; if (visible) invalidate(); });
    const ro = new ResizeObserver(() => {
      const w = W0(), h = H0(); if (w === W && h === H) return;
      W = w; H = h; renderer.setSize(W, H, false);
      const t = camFor(state); Object.assign(cam, t, { yaw: cam.yaw, pitch: cam.pitch }); anim = null; invalidate();
    });
    ro.observe(stage);
    const mo = new MutationObserver(() => { shMat.opacity = document.documentElement.dataset.theme === "dark" ? 1.6 : 1; invalidate(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    Object.assign(cam, camFor(state)); if (MOTION) { cam.dist *= 1.18; cam.pol = 0.5; }
    root.dataset.mode = "overview";
    stage.classList.add("ready");
    go({ mode: "overview" }, "silent");
    invalidate();

    function cleanupAll() {
      cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect(); mo.disconnect();
      nodes.forEach((n) => n.btn.remove()); nodes.clear();
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { if (x.map) x.map.dispose(); x.dispose(); }); });
      Object.values(G).forEach((g) => g.dispose());
      Object.values(M).forEach((m) => m.dispose());
      [haloOr, haloGe, shTex, dotTex].forEach((t) => t.dispose());
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    }
    return { ctl: { select, back }, cleanup: cleanupAll };
  }
  return api;
}

window.MmaahKarte = { mount };
window.dispatchEvent(new Event("mmaah-karte"));
