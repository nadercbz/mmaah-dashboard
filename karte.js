/* Mmaah Dashboard: 3D Reliefkarte der Startseite (Naders Zielbild vom 05.12.2026, _pruefung/konzept_mj_weiter_b_deutschland.png).
   Eigenes ES Modul, meldet sich als window.MmaahKarte an. three.js (0.170.0 über die Importmap) lädt erst, wenn die Startseite die Karte einbindet.
   Daten liegen lokal: media/de_hoehe.webp (Höhe in Grau, Deutschland in Alpha) und media/de_umriss.json, gebacken von tools/karte_daten_bauen.py.
   Bild: mattes Relief in Aubergine mit eingravierten Höhenlinien, glühende Kante in Orange Rot, weicher Schein nach außen.
   Pins, Namen, Headquarter und Infokarte sind HTML Knöpfe über der Karte (Tastatur, Screenreader, scharf).
   Bewegung: Maus über dem Hero neigt Karte und Panel gefedert und unterschiedlich stark, im Ruhezustand sanftes Schweben,
   bei prefers-reduced-motion steht alles still. Ohne WebGL oder ohne Daten zeigt die Startseite die Liste der Orte. */

const COL = { or: [255, 64, 5], au: [79, 4, 35], ge: [253, 226, 51], cr: [252, 250, 247] };
const LAT0 = 51.16, LON0 = 10.45, K = 1.25, COS0 = Math.cos(LAT0 * Math.PI / 180);
const HM = { lon0: 5.6, lon1: 15.3, lat0: 47.1, lat1: 55.2 };   /* muss zu tools/karte_daten_bauen.py passen */
const DATEN = { hoehe: "media/de_hoehe.webp?v=20261205d", umriss: "media/de_umriss.json?v=20261205d" };
const RELIEF = 0.42, WALL = 0.34, FOV = 30, TANH = Math.tan(FOV * Math.PI / 360);
const POL = 0.5, AZ = -0.16;
const px = (lon) => (lon - LON0) * COS0 * K;
const pz = (lat) => -(lat - LAT0) * K;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const v3 = (c) => c.map((x) => x / 255);
const PIN = '<svg class="km-pin" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 31c-1-3.4-3.3-6.6-5.7-9.6C3.9 18.4 2 15.8 2 12a10 10 0 0120 0c0 3.8-1.9 6.4-4.3 9.4-2.4 3-4.7 6.2-5.7 9.6z"/><circle cx="12" cy="12" r="3.6"/></svg>';

let datenPromise = null;
function ladeDaten() {
  if (!datenPromise) {
    datenPromise = Promise.all([
      fetch(DATEN.umriss).then((r) => { if (!r.ok) throw new Error("Umriss " + r.status); return r.json(); }),
      new Promise((res, rej) => { const im = new Image(); im.decoding = "async"; im.onload = () => res(im); im.onerror = () => rej(new Error("Höhenkarte fehlt")); im.src = DATEN.hoehe; }),
    ]).catch((e) => { datenPromise = null; throw e; });
  }
  return datenPromise;
}
function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(window.WebGL2RenderingContext && c.getContext("webgl2")); } catch (e) { return false; }
}
/* weiche Maske: Alpha verkleinern, mit Rand auffüllen, dreimal Kastenfilter (schnell, ohne ctx.filter) */
function weich(alpha, w, h, pad, r) {
  const W = w + pad * 2, H = h + pad * 2;
  let a = new Float32Array(W * H), b = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[(y + pad) * W + x + pad] = alpha[y * w + x];
  for (let n = 0; n < 3; n++) {
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * W + clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { b[y * W + x] = s / (2 * r + 1); s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = s / (2 * r + 1); s += b[Math.min(H - 1, y + r + 1) * W + x] - b[Math.max(0, y - r) * W + x]; } }
  }
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), id = g.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = Math.round(clamp(a[i], 0, 1) * 255); }
  g.putImageData(id, 0, 0);
  return c;
}

/* mount(root, opts) liefert sofort { destroy }. root ist .s-hero.
   opts: orte, proj (sec -> {t,status,nr}), hq (Links zu den Markenelementen), ic (Symbol Funktion), motion */
function mount(root, opts) {
  let dead = false, ctl = null, cleanup = null;
  const offs = [];
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); offs.push(() => el.removeEventListener(ev, fn, o)); };
  const api = { destroy() { dead = true; offs.forEach((f) => f()); offs.length = 0; if (cleanup) cleanup(); } };
  const stage = root.querySelector(".k-stage"), marks = root.querySelector(".k-marks"), card = root.querySelector(".k-panel");
  const list = root.querySelector("#kList"), listBtns = root.querySelectorAll(".k-listbtn");
  const ic = opts.ic || (() => ""), MOTION = opts.motion !== false;

  function fail(why) {
    if (dead) return;
    if (why) console.warn("Karte als Liste:", why);
    root.classList.add("k-fail");
    if (list) {
      list.hidden = false;
      list.querySelectorAll("button.kl-o").forEach((b) => { const d = document.createElement("div"); d.className = "kl-o"; d.innerHTML = b.innerHTML; b.replaceWith(d); });
    }
  }
  function setList(open) {
    if (!list || root.classList.contains("k-fail")) return;
    list.hidden = !open; listBtns.forEach((b) => b.setAttribute("aria-expanded", String(open)));
    if (open) { const f = list.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
  }
  listBtns.forEach((b) => on(b, "click", () => setList(list.hidden)));
  if (list) on(list, "click", (e) => {
    if (e.target.closest(".kl-x")) { setList(false); if (listBtns[0]) listBtns[0].focus(); return; }
    const b = e.target.closest("button[data-ort]"); if (!b || !ctl) return;
    setList(false); ctl.select(b.getAttribute("data-ort"));
  });

  if (!hasWebGL()) { fail("kein WebGL 2"); return api; }
  Promise.all([import("three"), ladeDaten()]).then(([THREE, [umriss, bild]]) => {
    if (dead) return;
    try { const r = build(THREE, umriss.ringe, bild); ctl = r.ctl; cleanup = r.cleanup; } catch (e) { fail(e && e.message); }
  }, (e) => fail(e && e.message));

  function build(THREE, rings, bild) {
    const mapEl = root.querySelector(".s-map");
    const mqS = window.matchMedia("(max-width:1100px)"), mqK = window.matchMedia("(max-width:760px)");
    const mobile = () => mqS.matches;   /* gestapelt: Karte oben, Kacheln darunter (wie im CSS) */
    const klein = () => mqK.matches;    /* Handy */
    let W = Math.max(1, stage.clientWidth), H = Math.max(1, stage.clientHeight);

    /* Höhen für Pins: Bild einmal in ein Canvas lesen */
    const IW = bild.naturalWidth, IH = bild.naturalHeight;
    const hc = document.createElement("canvas"); hc.width = IW; hc.height = IH;
    const hg = hc.getContext("2d", { willReadFrequently: true }); hg.drawImage(bild, 0, 0);
    const pix = hg.getImageData(0, 0, IW, IH).data;
    function hoehe(lon, lat) {
      const x = clamp((lon - HM.lon0) / (HM.lon1 - HM.lon0) * IW - 0.5, 0, IW - 1), y = clamp((HM.lat1 - lat) / (HM.lat1 - HM.lat0) * IH - 0.5, 0, IH - 1);
      const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(IW - 1, x0 + 1), y1 = Math.min(IH - 1, y0 + 1), fx = x - x0, fy = y - y0;
      const g = (xx, yy) => pix[(yy * IW + xx) * 4] / 255;
      return (g(x0, y0) * (1 - fx) + g(x1, y0) * fx) * (1 - fy) + (g(x0, y1) * (1 - fx) + g(x1, y1) * fx) * fy;
    }
    /* weiche Masken für Glut innen und Schein außen (kleine Auflösung reicht) */
    const SW = 224, SH = Math.round(224 * IH / IW), PAD = 44, PADF = 72;
    const sc = document.createElement("canvas"); sc.width = SW; sc.height = SH;
    const sg = sc.getContext("2d", { willReadFrequently: true }); sg.drawImage(bild, 0, 0, SW, SH);
    const sd = sg.getImageData(0, 0, SW, SH).data, alpha = new Float32Array(SW * SH);
    for (let i = 0; i < SW * SH; i++) alpha[i] = sd[i * 4 + 3] / 255;
    const rimCanvas = weich(alpha, SW, SH, PAD, 2), glowCanvas = weich(alpha, SW, SH, PAD, 13), floorCanvas = weich(alpha, SW, SH, PADF, 23);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, klein() ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    renderer.setClearColor(0x000000, 0);
    stage.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.01, 200);
    const world = new THREE.Group(); scene.add(world);

    const hTex = new THREE.Texture(bild); hTex.colorSpace = THREE.NoColorSpace; hTex.minFilter = THREE.LinearMipmapLinearFilter; hTex.magFilter = THREE.LinearFilter;
    hTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); hTex.needsUpdate = true;
    const rimTex = new THREE.CanvasTexture(rimCanvas), glowTex = new THREE.CanvasTexture(glowCanvas), floorTex = new THREE.CanvasTexture(floorCanvas);
    [rimTex, glowTex, floorTex].forEach((t) => { t.colorSpace = THREE.NoColorSpace; });

    const X0 = px(HM.lon0), X1 = px(HM.lon1), ZN = pz(HM.lat1), ZS = pz(HM.lat0), BW = X1 - X0, BH = ZS - ZN;
    const padU = PAD / (SW + 2 * PAD), padV = PAD / (SH + 2 * PAD);
    const uni = {
      uH: { value: hTex }, uRim: { value: rimTex }, uRelief: { value: RELIEF }, uDetail: { value: 1 },
      uTexel: { value: new THREE.Vector2(1 / IW, 1 / IH) }, uTexW: { value: new THREE.Vector2(BW / IW, BH / IH) },
      uRimO: { value: new THREE.Vector2(padU, padV) }, uRimS: { value: new THREE.Vector2(1 - 2 * padU, 1 - 2 * padV) },
      uLight: { value: new THREE.Vector3(-0.55, 0.75, -0.45).normalize() },
      cLow: { value: new THREE.Vector3(...v3([58, 10, 30])) }, cHigh: { value: new THREE.Vector3(...v3([112, 34, 64])) },
      cOr: { value: new THREE.Vector3(...v3(COL.or)) }, uB: { value: new THREE.Vector4(X0, ZN, BW, BH) }, uWall: { value: WALL },
      /* scharfe Stadtkachel beim Reinzoomen (media/detail, tools/karte_detail_bauen.py): Grenzen in UV der Grundkarte, Texelgröße, Höhenbereich */
      uD: { value: hTex }, uDA: { value: 0 }, uDB: { value: new THREE.Vector4(0, 0, 1, 1) }, uDT: { value: new THREE.Vector2(1, 1) },
      uDW: { value: new THREE.Vector2(1, 1) }, uDR: { value: new THREE.Vector3(0, 1, 1) },
    };

    /* Oberseite: Gitter, im Vertex Shader nach der Höhenkarte gehoben, außerhalb von Deutschland verworfen */
    const seg = klein() ? [150, 200] : [300, 400];
    const topGeo = new THREE.PlaneGeometry(BW, BH, seg[0], seg[1]); topGeo.rotateX(-Math.PI / 2); topGeo.translate(X0 + BW / 2, 0, ZN + BH / 2);
    const topMat = new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: `
        uniform sampler2D uH; uniform float uRelief;
        varying vec2 vUv; varying float vH;
        void main(){ vUv = uv; float h = texture2D(uH, uv).r; vH = h;
          vec3 p = position; p.y += h * uRelief;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `
        uniform sampler2D uH; uniform sampler2D uRim; uniform float uRelief; uniform float uDetail; uniform vec2 uTexel; uniform vec2 uTexW;
        uniform vec2 uRimO; uniform vec2 uRimS; uniform vec3 uLight; uniform vec3 cLow; uniform vec3 cHigh; uniform vec3 cOr;
        uniform sampler2D uD; uniform float uDA; uniform vec4 uDB; uniform vec2 uDT; uniform vec2 uDW; uniform vec3 uDR;
        varying vec2 vUv; varying float vH;
        void main(){
          vec4 t = texture2D(uH, vUv);
          if (t.a < 0.5) discard;
          float hl = texture2D(uH, vUv - vec2(uTexel.x, 0.0)).r, hr = texture2D(uH, vUv + vec2(uTexel.x, 0.0)).r;
          float hd = texture2D(uH, vUv - vec2(0.0, uTexel.y)).r, hu = texture2D(uH, vUv + vec2(0.0, uTexel.y)).r;
          float k = uRelief * 3.2 * uDetail;
          vec3 n = normalize(vec3((hl - hr) * k / (2.0 * uTexW.x), 1.0, (hu - hd) * k / (2.0 * uTexW.y)));
          float hh = vH;
          if (uDA > 0.001) {                              /* Stadtkachel: echte Höhe in Metern, je Kachel gestreckt, weich am Rand eingeblendet */
            vec2 d = (vUv - uDB.xy) / (uDB.zw - uDB.xy);
            float e = min(min(d.x, 1.0 - d.x), min(d.y, 1.0 - d.y));
            float wd = uDA * smoothstep(0.0, 0.22, e);
            if (wd > 0.001) {
              float dc = texture2D(uD, d).r;
              float dl = texture2D(uD, d - vec2(uDT.x, 0.0)).r, dr = texture2D(uD, d + vec2(uDT.x, 0.0)).r;
              float dd = texture2D(uD, d - vec2(0.0, uDT.y)).r, du = texture2D(uD, d + vec2(0.0, uDT.y)).r;
              float kd = uRelief * 3.2 * uDR.y * uDR.z * 0.26;
              vec3 nd = normalize(vec3((dl - dr) * kd / (2.0 * uDW.x), 1.0, (du - dd) * kd / (2.0 * uDW.y)));
              n = normalize(mix(n, nd, wd));
              hh = mix(vH, sqrt(max(uDR.x + dc * uDR.y, 0.0) / 3000.0), wd);
            }
          }
          float lam = max(dot(n, uLight), 0.0);
          vec3 col = mix(cLow, cHigh, smoothstep(0.1, 0.95, hh));
          col *= 0.38 + 0.9 * lam;
          float m = hh * hh * 28.0;                       /* Höhenlinien etwa alle 100 m */
          float w = fwidth(m);
          float line = (1.0 - smoothstep(0.0, w * 1.4, abs(fract(m + 0.5) - 0.5))) * clamp(1.0 - w * 2.5, 0.0, 1.0);
          col = mix(col, col * 0.5, line * 0.8 * uDetail);
          float rim = texture2D(uRim, uRimO + vUv * uRimS).a;
          col += cOr * (1.0 - smoothstep(0.5, 0.97, rim)) * 0.7;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const top = new THREE.Mesh(topGeo, topMat); world.add(top);

    /* Kante: Wand aus dem Umriss, glüht nach oben in Orange Rot, oberer Rand folgt dem Relief */
    const shapes = rings.map((r) => new THREE.Shape(r.map(([lo, la]) => new THREE.Vector2(px(lo), -pz(la)))));
    const wallGeo = new THREE.ExtrudeGeometry(shapes, { depth: WALL, bevelEnabled: false, curveSegments: 1 });
    wallGeo.rotateX(-Math.PI / 2); wallGeo.translate(0, -WALL, 0);
    const wallMat = new THREE.ShaderMaterial({
      uniforms: uni, side: THREE.DoubleSide,
      vertexShader: `
        uniform sampler2D uH; uniform float uRelief; uniform vec4 uB; uniform float uWall; varying float vT;
        void main(){ vec3 p = position;
          vec2 uv = vec2((p.x - uB.x) / uB.z, 1.0 - (p.z - uB.y) / uB.w);
          float h = texture2D(uH, uv).r;
          p.y += step(-0.0005, position.y) * h * uRelief;
          vT = clamp((position.y + uWall) / uWall, 0.0, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `
        uniform vec3 cOr; varying float vT;
        void main(){ vec3 deep = vec3(0.16, 0.02, 0.07);
          vec3 col = mix(deep, cOr, pow(vT, 2.2)) + vec3(1.0, 0.55, 0.3) * smoothstep(0.93, 1.0, vT) * 0.45;
          gl_FragColor = vec4(col, 1.0); }`,
    });
    const wall = new THREE.Mesh(wallGeo, [new THREE.MeshBasicMaterial({ visible: false }), wallMat]); world.add(wall);

    /* weicher Schein nach außen */
    const gW = BW / (1 - 2 * padU), gH = BH / (1 - 2 * padV);
    const glowGeo = new THREE.PlaneGeometry(gW, gH); glowGeo.rotateX(-Math.PI / 2); glowGeo.translate(X0 + BW / 2, -0.04, ZN + BH / 2);
    const glowMat = new THREE.ShaderMaterial({
      uniforms: { uG: { value: glowTex }, cOr: uni.cOr, uA: { value: 1.0 } }, transparent: true, depthWrite: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D uG; uniform vec3 cOr; uniform float uA; varying vec2 vUv; void main(){ float a = texture2D(uG, vUv).a; gl_FragColor = vec4(cOr, a * a * uA); }",
    });
    const glow = new THREE.Mesh(glowGeo, glowMat); glow.renderOrder = -1; world.add(glow);
    /* Lichtschein auf dem Boden rund um den Sockel, wie im Zielbild (05.12.2026) */
    const fU = PADF / (SW + 2 * PADF), fV = PADF / (SH + 2 * PADF);
    const floorGeo = new THREE.PlaneGeometry(BW / (1 - 2 * fU), BH / (1 - 2 * fV)); floorGeo.rotateX(-Math.PI / 2); floorGeo.translate(X0 + BW / 2, -WALL - 0.004, ZN + BH / 2);
    const floorMat = new THREE.ShaderMaterial({
      uniforms: { uG: { value: floorTex }, cOr: uni.cOr, uA: { value: 0.62 } }, transparent: true, depthWrite: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D uG; uniform vec3 cOr; uniform float uA; varying vec2 vUv; void main(){ float a = texture2D(uG, vUv).a; float e = smoothstep(0.0, 0.85, a) * (1.0 - smoothstep(0.9, 1.0, a) * 0.35); gl_FragColor = vec4(mix(cOr, vec3(1.0, 0.42, 0.16), a * 0.5), e * uA); }",
    });
    const floor = new THREE.Mesh(floorGeo, floorMat); floor.renderOrder = -2; world.add(floor);

    /* Orte */
    const ORTE = (opts.orte || []).filter((o) => isFinite(o.lat) && isFinite(o.lon))
      .map((o) => Object.assign({}, o, { pos: new THREE.Vector3(px(o.lon), hoehe(o.lon, o.lat) * RELIEF, pz(o.lat)) }));
    const BY = {}; ORTE.forEach((o) => { BY[o.id] = o; });
    const LADEN = ORTE.filter((o) => o.art !== "hq"), HQ = ORTE.find((o) => o.art === "hq");
    const label = (o) => (o.art === "hq" ? "Headquarter" : o.stadt + " " + o.name);
    const PRO_STADT = {}; LADEN.forEach((o) => { PRO_STADT[o.stadt] = (PRO_STADT[o.stadt] || 0) + 1; });
    const kurz = (o) => (PRO_STADT[o.stadt] > 1 ? o.name : o.stadt);
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    rings[0].forEach(([lo, la]) => { minX = Math.min(minX, px(lo)); maxX = Math.max(maxX, px(lo)); minZ = Math.min(minZ, pz(la)); maxZ = Math.max(maxZ, pz(la)); });
    const CX = (minX + maxX) / 2, CZ = (minZ + maxZ) / 2, SPAN_X = maxX - minX, SPAN_Z = maxZ - minZ;

    /* Linien (Headquarter und Infokarte) in einem SVG über der Karte */
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "k-lines"); svg.setAttribute("aria-hidden", "true");
    const mk = (t, cls) => { const e = document.createElementNS(NS, t); e.setAttribute("class", cls); svg.appendChild(e); return e; };
    const hqLine = mk("line", "l-hq"), hqDot = mk("circle", "d-hq"), cardLine = mk("line", "l-card");
    hqDot.setAttribute("r", "4");
    marks.appendChild(svg);

    const nodes = new Map();
    function makeNode(ids, kind) {
      const os = ids.map((i) => BY[i]);
      const pos = new THREE.Vector3(); os.forEach((o) => pos.add(o.pos)); pos.multiplyScalar(1 / os.length);
      const b = document.createElement("button");
      b.type = "button"; b.className = "km" + (kind === "hq" ? " hq" : kind === "cluster" ? " cl" : "");
      if (kind === "hq") {
        b.innerHTML = '<span class="hq-c" aria-hidden="true">HQ</span><span class="hq-k"><b>Headquarter</b><span>Nostitzstraße</span></span>';
        b.setAttribute("aria-label", "Headquarter Nostitzstraße, Markenelemente anzeigen");
      } else if (kind === "cluster") {
        const cities = {}; os.forEach((o) => { cities[o.stadt] = (cities[o.stadt] || 0) + 1; });
        const cs = Object.keys(cities).sort((a, c) => cities[c] - cities[a]);
        const name = cs.length === 1 ? cs[0] : cs.length === 2 ? cs[0] + " und " + cs[1] : cs[0] + " und Umgebung";
        const teil = name.replace(" und Potsdam", "").split(" und ");
        b.innerHTML = PIN + '<span class="km-n" aria-hidden="true">' + os.length + '</span><span class="km-l">' + esc(teil[0]) + (teil[1] ? '<span class="km-l2"> und ' + esc(teil[1]) + "</span>" : "") + "</span>";
        b.setAttribute("aria-label", name + ", " + os.length + " Läden, näher heran");
      } else {
        const o = os[0];
        b.innerHTML = PIN + '<span class="km-l">' + esc(kurz(o)) + "</span>";
        b.setAttribute("aria-label", label(o) + ", Infos anzeigen");
      }
      const key = kind === "hq" ? "hq" : ids.join("|");
      b.dataset.key = key;
      marks.appendChild(b);
      const n = { key, ids, kind, pos, btn: b, x: 0, y: 0 };
      nodes.set(key, n);
      return n;
    }
    function dropNode(n) { n.btn.remove(); nodes.delete(n.key); }
    if (HQ) makeNode([HQ.id], "hq");

    /* Kamera */
    const cam = { tx: CX, ty: 0, tz: CZ, dist: 15, pol: POL, az: AZ, fx: 0.27, fy: 0.56 };
    let anim = null, state = { mode: "overview" }, stack = [];
    function focus() { return mobile() ? { fx: 0.5, fy: 0.5 } : { fx: 0.31, fy: 0.565 }; }
    function overDist() {
      const needH = (SPAN_Z * Math.cos(POL) + (RELIEF + WALL) * Math.sin(POL) + 0.4) / (mobile() ? 0.9 : 0.73);
      const needW = (SPAN_X + 0.5) / (mobile() ? 0.92 : 0.37);
      return Math.max(needH / (2 * TANH), needW / (2 * TANH * (W / H)));
    }
    function camFor(s) {
      const f = focus();
      if (mobile() && s.mode !== "overview") f.fy = 0.24;   /* gestapelt: Infokarte liegt unten, Ort oben zeigen */
      if (s.mode === "overview") return { tx: CX, ty: 0, tz: CZ, dist: overDist(), pol: POL, az: AZ, fx: f.fx, fy: f.fy };
      if (s.mode === "cluster") {
        const os = s.ids.map((i) => BY[i]);
        let a = 1e9, b = -1e9, c = 1e9, d = -1e9, x = 0, z = 0;
        os.forEach((o) => { a = Math.min(a, o.pos.x); b = Math.max(b, o.pos.x); c = Math.min(c, o.pos.z); d = Math.max(d, o.pos.z); x += o.pos.x; z += o.pos.z; });
        const wFrac = mobile() ? 0.8 : 0.4, hFrac = mobile() ? 0.5 : 0.6;
        const need = Math.max(((d - c) + 0.03) * Math.cos(0.62) / hFrac, ((b - a) + 0.03) / (wFrac * (W / H)));
        return { tx: x / os.length, ty: 0.05, tz: z / os.length, dist: clamp((need / (2 * TANH)) * 1.1, overDist() * 0.045, overDist() * 0.6), pol: 0.62, az: AZ, fx: f.fx, fy: f.fy };
      }
      const o = BY[s.id];
      return { tx: o.pos.x, ty: o.pos.y, tz: o.pos.z, dist: overDist() * (o.art === "hq" ? 0.075 : 0.36), pol: 0.62, az: AZ + (o.art === "hq" ? 0.2 : -0.1), fx: f.fx, fy: f.fy };
    }
    function flyTo(t, instant) {
      const dur = instant || !MOTION ? 0 : 1300;
      if (!dur) { Object.assign(cam, t); anim = null; dirty = true; invalidate(); return; }
      anim = { from: Object.assign({}, cam), to: t, t0: performance.now(), dur };
      invalidate();
    }
    const tgt = new THREE.Vector3();
    function applyCam(tiltX, tiltY) {
      const pol = clamp(cam.pol + tiltY * 0.06, 0.2, 1.2), az = cam.az + tiltX * 0.07, s = Math.sin(pol);
      tgt.set(cam.tx, cam.ty, cam.tz);
      camera.position.set(cam.tx + cam.dist * s * Math.sin(az), cam.ty + cam.dist * Math.cos(pol), cam.tz + cam.dist * s * Math.cos(az));
      camera.lookAt(tgt);
      camera.near = Math.max(0.005, cam.dist * 0.03); camera.far = cam.dist * 8 + 40;
      camera.aspect = W / H;
      camera.setViewOffset(W, H, (0.5 - cam.fx) * W, (0.5 - cam.fy) * H, W, H);
      camera.updateProjectionMatrix();
    }

    /* Zusammenfassen nach Bildschirm Abstand */
    let lastKey = "", relayout = true;
    /* Namen ohne Überlappung: erst rechts vom Pin, sonst links, sonst ausblenden */
    function layoutLabels() {
      const fs = klein() ? 7.4 : 9, boxes = [];
      const hit = (a) => boxes.some((b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y);
      const list = [...nodes.values()].filter((n) => n.btn.style.visibility !== "hidden").sort((a, b) => (b.kind === "hq") - (a.kind === "hq") || a.y - b.y);
      list.forEach((n) => { boxes.push({ x: n.bx - 12, y: n.by - 34, w: 24, h: 34 }); if (n.kind === "hq") boxes.push({ x: n.bx - 20, y: n.by - 20, w: klein() ? 40 : 200, h: 44 }); });
      list.forEach((n) => {
        if (n.kind === "hq") return;
        const l = n.btn.querySelector(".km-l"); if (!l) return;
        const w = l.textContent.length * fs + 4, h = klein() ? 16 : 20, y = n.by - 10;
        const r = { x: n.bx + 13, y, w, h }, lf = { x: n.bx - 13 - w, y, w, h };
        let side = "r";
        if (hit(r)) side = hit(lf) ? "x" : "l";
        n.btn.classList.toggle("links", side === "l"); n.btn.classList.toggle("still", side === "x");
        if (side !== "x") boxes.push(side === "r" ? r : lf);
      });
    }
    const pv = new THREE.Vector3();
    function sync() {
      const k = [cam.tx, cam.tz, cam.dist, cam.pol, cam.az, cam.fx, cam.fy, W, H].map((x) => x.toFixed(3)).join();
      if (k === lastKey) return; lastKey = k; relayout = true;
      const R = klein() ? 30 : 34;
      const pts = LADEN.map((o) => { pv.copy(o.pos).project(camera); return { o, x: (pv.x * 0.5 + 0.5) * W, y: (-pv.y * 0.5 + 0.5) * H }; });
      const used = new Set(), want = new Set();
      const allein = new Set(state.mode === "ort" ? [state.id] : state.mode === "cluster" ? state.ids : []);
      pts.forEach((p) => {
        if (used.has(p.o.id)) return;
        const g = [p.o.id]; used.add(p.o.id);
        if (!allein.has(p.o.id)) pts.forEach((q) => { if (!used.has(q.o.id) && !allein.has(q.o.id) && Math.hypot(q.x - p.x, q.y - p.y) < R) { g.push(q.o.id); used.add(q.o.id); } });
        const key = g.join("|"); want.add(key);
        if (!nodes.has(key)) makeNode(g, g.length > 1 ? "cluster" : "laden");
      });
      nodes.forEach((n) => { if (n.kind !== "hq" && !want.has(n.key)) dropNode(n); });
      nodes.forEach((n) => n.btn.classList.toggle("on", state.mode === "ort" && n.ids.indexOf(state.id) >= 0));
    }

    /* Infokarte am Pin */
    const proj = opts.proj || {};
    function dot(st) { const s = String(st || "").toLowerCase(); return s.indexOf("geschlossen") >= 0 ? "zu" : /eröffnung|coming|soon/.test(s) ? "bald" : "auf"; }
    /* Öffnungszeiten (Nader 05.12.2026): woche kommt von mmaah.de (tools/orte_holen.py), je Tag [[auf, zu]] in Minuten, Zeit immer Berlin */
    const TG = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
    const hm = (m) => (m === 1440 ? "24:00" : String(Math.floor((m % 1440) / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"));
    function jetzt() {
      const t = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(new Date()).forEach((x) => { t[x.type] = x.value; });
      return { d: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(t.weekday), m: (+t.hour % 24) * 60 + +t.minute };
    }
    function live(o) {
      const w = o.woche; if (!w || !w.some((x) => x.length)) return null;
      const n = jetzt(), gestern = w[(n.d + 6) % 7] || [];
      for (const [a, b] of w[n.d] || []) if (n.m >= a && n.m < b) return { auf: true, t: "Jetzt geöffnet, bis " + hm(b) };
      for (const [a, b] of gestern) if (b > 1440 && n.m + 1440 < b) return { auf: true, t: "Jetzt geöffnet, bis " + hm(b) };
      for (let i = 0; i < 7; i++) {
        const d = (n.d + i) % 7, z = (w[d] || []).filter(([a]) => i > 0 || a > n.m).sort((x, y) => x[0] - y[0])[0];
        if (z) return { auf: false, t: "Geschlossen, öffnet " + (i === 0 ? "heute" : i === 1 ? "morgen" : TG[d]) + " " + hm(z[0]) };
      }
      return null;
    }
    function statusText(o) { const l = live(o); return l ? l : { auf: dot(o.status) === "auf", t: o.zeiten && !o.woche?.some((x) => x.length) ? o.zeiten : o.status, raw: true }; }
    function zeitenHtml(o) {
      if (!o.woche || !o.woche.some((x) => x.length)) return "";
      const heute = jetzt().d;
      return '<h3 class="kp-h">Öffnungszeiten</h3><dl class="kp-z">' + o.woche.map((z, i) => '<div' + (i === heute ? ' class="on"' : "") + "><dt>" + TG[i] + "</dt><dd>" +
        (z.length ? z.map(([a, b]) => hm(a) + " bis " + hm(b)).join(", ") : "geschlossen") + "</dd></div>").join("") + "</dl>";
    }
    function faktenHtml(o) {
      const g = o.google, maps = o.maps || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Mmaah " + o.adresse);
      const zeile = (k, v, cls) => "<div" + (cls ? ' class="' + cls + '"' : "") + "><dt>" + k + "</dt><dd>" + v + "</dd></div>";
      const offen = '<span class="kp-off">noch offen</span>';
      return '<dl class="kp-f">' +
        zeile("Google", g ? '<a href="' + esc(maps) + '" target="_blank" rel="noopener"><b>' + String(g.wert).replace(".", ",") + ' ★</b> <span>' + (g.anzahl ? esc(g.anzahl) + " Bewertungen" : "") + "</span></a>"
          : '<a href="' + esc(maps) + '" target="_blank" rel="noopener">Auf Google ansehen</a>') +
        zeile("Sitzplätze", o.sitzplaetze != null ? esc(o.sitzplaetze) : offen) +
        zeile("Tische", o.tische != null ? esc(o.tische) : offen) +
        "</dl>";
    }
    function renderCard() {
      root.dataset.mode = state.mode;
      if (state.mode === "overview") { card.hidden = true; card.innerHTML = ""; return; }
      let h = '<button class="kp-x" type="button" aria-label="' + (stack.length ? "Zurück" : "Zur Gesamtansicht") + '">' + ic("back") + "<span>" + (stack.length ? "Zurück" : "Gesamtansicht") + "</span></button>";
      if (state.mode === "cluster") {
        const os = state.ids.map((i) => BY[i]), cities = [...new Set(os.map((o) => o.stadt))];
        h += '<h2 class="kp-t">' + esc(cities.join(" und ")) + '</h2><p class="kp-sub">' + os.length + " Läden</p>" +
          '<ul class="kp-list">' + os.map((o) => '<li><button type="button" data-ort="' + esc(o.id) + '"><b>' + esc(o.name) + (cities.length > 1 ? ", " + esc(o.stadt) : "") + '</b><span><i class="kp-dot ' + (statusText(o).auf ? "auf" : dot(o.status) === "bald" ? "bald" : "zu") + '"></i>' + esc(statusText(o).t) + "</span>" + (o.sec ? "<em>Projekt</em>" : "") + "</button></li>").join("") + "</ul>";
      } else {
        const o = BY[state.id], hq = o.art === "hq", p = o.sec && proj[o.sec], st = hq ? { t: o.status } : statusText(o);
        if (!hq && o.bild) h += '<span class="kp-im"><img src="' + esc(o.bild) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></span>';
        h += '<h2 class="kp-t">' + (hq ? "Headquarter <br>Nostitzstraße" : esc(o.stadt) + " <br>" + esc(o.name)) + "</h2>" +
          '<p class="kp-adr">' + esc(o.adresse) + "</p>" + '<p class="kp-st"><i class="kp-dot ' + (hq ? "hq" : st.auf ? "auf" : dot(o.status) === "bald" ? "bald" : "zu") + '"></i>' + esc(st.t) + "</p>";
        if (!hq) {
          h += zeitenHtml(o) + faktenHtml(o);
          const kon = (o.telefon ? '<a class="kp-b sm" href="tel:' + esc(o.telefon.replace(/[^\d+]/g, "").replace(/^\+490/, "+49")) + '">' + esc(o.telefon) + "</a>" : "") +
            (o.bestellen ? '<a class="kp-b sm" href="' + esc(o.bestellen) + '" target="_blank" rel="noopener">Bestellen</a>' : "");
          if (kon) h += '<div class="kp-kon">' + kon + "</div>";
        }
        if (p && p.status !== o.status) h += '<p class="kp-pr">Projekt ' + esc(p.nr || "") + ": " + esc(p.status || "") + "</p>";
        if (hq) {
          h += '<p class="kp-lead">Alles, was die Marke betrifft</p><div class="kp-brand">' + (opts.hq || []).map((l) =>
            '<a href="' + esc(l.href) + '">' + ic(l.ic) + "<b>" + esc(l.t) + "</b><span>" + esc(l.d) + "</span></a>").join("") + "</div>";
        } else if (o.sec) {
          h += '<div class="kp-act">' + (o.viewer ? '<a class="kp-b or" href="#/' + esc(o.sec) + '/3d">' + ic("cube") + "Laden in 3D</a>" : "") + '<a class="kp-b" href="#/' + esc(o.sec) + '">Projekt</a></div>';
        } else {
          h += '<p class="kp-note">Für diesen Laden gibt es im Dashboard noch kein Projekt.</p>';
        }
      }
      card.innerHTML = h; card.hidden = false;
      card.classList.remove("in"); void card.offsetWidth; card.classList.add("in");
    }
    /* scharfe Stadtkachel: erst beim Reinzoomen laden, weich einblenden, in der Gesamtansicht ausblenden */
    const DET = { idx: null, tex: {}, cur: "", a: 0, ziel: 0, raf: 0 };
    fetch("media/detail/index.json?v=20261205c").then((r) => (r.ok ? r.json() : null)).then((j) => { DET.idx = j && j.kacheln; if (DET.idx) detailFuer(state); }).catch(() => {});
    function detailBlende() {
      if (DET.raf) return;
      const step = () => {
        DET.raf = 0; if (dead) return;
        DET.a += (DET.ziel - DET.a) * 0.14; if (Math.abs(DET.ziel - DET.a) < 0.01) DET.a = DET.ziel;
        uni.uDA.value = DET.a; invalidate();
        if (DET.a !== DET.ziel) DET.raf = requestAnimationFrame(step);
      };
      DET.raf = requestAnimationFrame(step);
    }
    function detailSetzen(key) {
      const k = DET.idx[key], tex = DET.tex[key];
      uni.uD.value = tex; DET.cur = key;
      const u0 = (k.lon0 - HM.lon0) / (HM.lon1 - HM.lon0), u1 = (k.lon1 - HM.lon0) / (HM.lon1 - HM.lon0);
      const v0 = (k.lat0 - HM.lat0) / (HM.lat1 - HM.lat0), v1 = (k.lat1 - HM.lat0) / (HM.lat1 - HM.lat0);
      uni.uDB.value.set(u0, v0, u1, v1); uni.uDT.value.set(1 / k.w, 1 / k.h);
      uni.uDW.value.set(BW * (u1 - u0) / k.w, BH * (v1 - v0) / k.h);
      uni.uDR.value.set(k.hmin, k.hmax - k.hmin, 1 / (2 * Math.sqrt(3000 * Math.max(k.hmit, 15))));
    }
    function detailFuer(s) {
      if (!DET.idx || s.mode === "overview") { DET.ziel = 0; detailBlende(); return; }
      const os = (s.mode === "cluster" ? s.ids : [s.id]).map((i) => BY[i]).filter(Boolean); if (!os.length) return;
      const lon = os.reduce((a, o) => a + o.lon, 0) / os.length, lat = os.reduce((a, o) => a + o.lat, 0) / os.length;
      const art = s.mode === "ort" && os[0].art !== "hq" ? "weit" : "nah";   /* Einzelladen: Kamera weiter weg, größere Kachel */
      const passt = (n) => { const k = DET.idx[n]; return lon > k.lon0 && lon < k.lon1 && lat > k.lat0 && lat < k.lat1; };
      const namen = Object.keys(DET.idx).filter(passt), key = namen.find((n) => (DET.idx[n].art || "nah") === art) || namen[0];
      if (!key) { DET.ziel = 0; detailBlende(); return; }
      const zeigen = () => { if (dead) return; if (DET.cur !== key) { if (DET.a > 0) DET.a = 0; detailSetzen(key); } DET.ziel = 1; detailBlende(); };
      if (DET.tex[key]) { zeigen(); return; }
      new THREE.TextureLoader().load(DET.idx[key].datei + "?v=20261205c", (t) => {
        t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); DET.tex[key] = t;
        const now = state; if (now.mode !== "overview") detailFuer(now);
      });
    }
    function go(s, push) {
      if (push === true && state.mode !== "overview") stack.push(state);
      if (s.mode === "overview") stack = [];
      state = s; lastKey = ""; renderCard(); flyTo(camFor(s)); detailFuer(s);
      const f = card.querySelector(".kp-t"); if (f && push !== "silent") { f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
    }
    function back() { go(stack.length ? stack.pop() : { mode: "overview" }, false); }
    function select(id) { if (BY[id]) go({ mode: "ort", id }, true); }

    on(marks, "click", (e) => {
      const b = e.target.closest(".km"); if (!b) return;
      const n = nodes.get(b.dataset.key); if (!n) return;
      if (n.kind === "cluster") go({ mode: "cluster", ids: n.ids.slice() }, true); else select(n.ids[0]);
    });
    on(card, "click", (e) => {
      if (e.target.closest(".kp-x")) { back(); return; }
      const b = e.target.closest("button[data-ort]"); if (b) select(b.getAttribute("data-ort"));
    });
    on(document, "keydown", (e) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (list && !list.hidden) { setList(false); return; }
      if (state.mode !== "overview") { e.preventDefault(); back(); }
    });

    /* Bewegung: Maus neigt Karte und Panel, zwei Federn mit verschiedener Trägheit, dazu sanftes Schweben */
    const panelEl = root.querySelector(".s-panel"), headEl = root.querySelector(".s-head"), navEl = root.querySelector(".s-nav"), tilesEl = root.querySelector(".s-tiles");
    const ptr = { x: 0, y: 0, over: false };
    const fMap = { x: 0, y: 0, vx: 0, vy: 0, k: 26, d: 7.5 }, fPan = { x: 0, y: 0, vx: 0, vy: 0, k: 44, d: 9 };
    const HOVER = MOTION && window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (HOVER) {
      on(root, "pointermove", (e) => {
        const r = root.getBoundingClientRect();
        ptr.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); ptr.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1); ptr.over = true; invalidate();
      });
      on(root, "pointerleave", () => { ptr.x = 0; ptr.y = 0; ptr.over = false; invalidate(); });
    }
    function feder(f, tx, ty, dt) {
      const ax = (tx - f.x) * f.k - f.vx * f.d, ay = (ty - f.y) * f.k - f.vy * f.d;
      f.vx += ax * dt; f.vy += ay * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      return Math.abs(f.vx) + Math.abs(f.vy) + Math.abs(tx - f.x) + Math.abs(ty - f.y) > 0.0008;
    }

    /* Zeichnen: nur wenn sichtbar und nur wenn sich etwas bewegt, ruhiges Schweben mit 30 Bildern */
    let raf = 0, visible = true, dirty = true, last = 0, lastT = performance.now();
    const t0 = performance.now(), hv = new THREE.Vector3();
    function invalidate() { dirty = true; if (!raf && visible && !dead) raf = requestAnimationFrame(frame); }
    function frame(now) {
      raf = 0; if (dead) return;
      const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      const t = (now - t0) / 1000;
      const idle = MOTION ? 1 - (ptr.over ? 0.75 : 0) : 0;
      const ix = Math.sin(t * 0.37) * 0.22 * idle, iy = Math.sin(t * 0.29 + 1.3) * 0.16 * idle;
      const mv1 = MOTION && feder(fMap, ptr.x + ix, ptr.y + iy, dt), mv2 = MOTION && feder(fPan, ptr.x + ix * 0.8, ptr.y + iy * 0.8, dt);
      const busy = !!anim || mv1 || mv2 || dirty;
      if (!busy && !(MOTION && now - last >= 33)) { if (visible && MOTION) raf = requestAnimationFrame(frame); return; }
      last = now; dirty = false;
      if (anim) {
        const p = clamp((now - anim.t0) / anim.dur, 0, 1), e = ease(p), a = anim.from, b = anim.to;
        ["tx", "ty", "tz", "pol", "az", "fx", "fy"].forEach((k) => { cam[k] = a[k] + (b[k] - a[k]) * e; });
        cam.dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * e);
        if (p >= 1) anim = null;
      }
      applyCam(0, 0); sync();
      applyCam(fMap.x, fMap.y);
      uni.uDetail.value = 0.35 + 0.65 * clamp(cam.dist / overDist(), 0, 1);   /* nah dran weniger Relief Kontrast, sonst wird die grobe Höhenkarte fleckig */
      if (MOTION) world.position.y = Math.sin(t * 0.6) * 0.03 * clamp(cam.dist / overDist(), 0, 1);
      world.updateMatrixWorld(true);
      renderer.render(scene, camera);
      /* Panel und Titel bewegen sich anders als die Karte: Tiefe */
      if (panelEl) { panelEl.style.setProperty("--px", fPan.x.toFixed(4)); panelEl.style.setProperty("--py", fPan.y.toFixed(4)); }
      if (headEl) { headEl.style.setProperty("--px", fPan.x.toFixed(4)); headEl.style.setProperty("--py", fPan.y.toFixed(4)); }
      const ov = state.mode === "overview";
      /* nah dran endet die Karte vor den Kacheln: Pins dahinter ausblenden */
      const hrB = root.getBoundingClientRect(), tR = tilesEl && !mobile() ? tilesEl.getBoundingClientRect() : null;
      const xMax = !ov && tR ? tR.left - hrB.left - 8 : W + 60;
      nodes.forEach((n) => {
        hv.copy(n.pos); world.localToWorld(hv); hv.project(camera);
        const x = (hv.x * 0.5 + 0.5) * W, y = (-hv.y * 0.5 + 0.5) * H, out = hv.z > 1 || x < -60 || x > xMax || y < -60 || y > H + 60;
        n.x = x; n.y = y;
        let bx = x, by = y;
        if (n.kind === "hq") {   /* in der Gesamtansicht sitzt der HQ Knopf etwas rechts unterhalb, mit Linie zum Ort */
          const k = ov && !anim ? 1 : ov ? ease(clamp((now - anim.t0) / anim.dur, 0, 1)) : 0;
          bx = x + (klein() ? 50 : 58) * k; by = y + (klein() ? -34 : 46) * k;
          hqLine.setAttribute("x1", x.toFixed(1)); hqLine.setAttribute("y1", y.toFixed(1)); hqLine.setAttribute("x2", bx.toFixed(1)); hqLine.setAttribute("y2", by.toFixed(1));
          hqDot.setAttribute("cx", x.toFixed(1)); hqDot.setAttribute("cy", y.toFixed(1));
          svg.classList.toggle("hq-off", out || k < 0.05);
        }
        n.bx = bx; n.by = by;
        n.btn.style.transform = "translate3d(" + bx.toFixed(1) + "px," + by.toFixed(1) + "px,0)";
        n.btn.style.visibility = out ? "hidden" : "";
      });
      if (relayout && !anim) { relayout = false; layoutLabels(); }
      placeCard();
      if (visible && (MOTION || anim || dirty)) raf = requestAnimationFrame(frame);
    }
    function placeCard() {
      if (card.hidden || mobile()) { cardLine.setAttribute("visibility", "hidden"); card.style.transform = ""; return; }
      const sel = state.mode === "ort" ? [...nodes.values()].find((n) => n.ids.indexOf(state.id) >= 0) : null;
      const ax = sel ? sel.x : cam.fx * W, ay = sel ? sel.y - 30 : cam.fy * H;
      const cw = card.offsetWidth, ch = card.offsetHeight, hr = root.getBoundingClientRect();
      const navR = navEl ? navEl.getBoundingClientRect() : null, tilesR = tilesEl ? tilesEl.getBoundingClientRect() : null;
      const yMin = headEl ? headEl.getBoundingClientRect().bottom - hr.top + 14 : 64;
      card.style.maxHeight = Math.max(160, H - yMin - 16) + "px";
      let x = ax + 40, y = ay - ch - 26;
      y = clamp(y, yMin, Math.max(yMin, H - ch - 12));
      const limit = Math.min(tilesR ? tilesR.left - hr.left - 14 : W, navR && y < navR.bottom - hr.top ? navR.left - hr.left - 14 : W);
      if (x + cw > limit) x = ax - 40 - cw;
      x = clamp(x, 8, Math.max(8, limit - cw));
      card.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      if (sel) {
        const ex = x > ax ? x : x + cw, ey = clamp(ay, y + 16, y + ch - 16);
        cardLine.setAttribute("x1", ax.toFixed(1)); cardLine.setAttribute("y1", ay.toFixed(1)); cardLine.setAttribute("x2", ex.toFixed(1)); cardLine.setAttribute("y2", ey.toFixed(1));
        cardLine.setAttribute("visibility", "visible");
      } else cardLine.setAttribute("visibility", "hidden");
    }

    const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting && !document.hidden; if (visible) { lastT = performance.now(); invalidate(); } }, { threshold: 0.01 });
    io.observe(stage);
    on(document, "visibilitychange", () => { visible = !document.hidden && stage.getBoundingClientRect().bottom > 0; if (visible) { lastT = performance.now(); invalidate(); } });
    const ro = new ResizeObserver(() => {
      const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight); if (w === W && h === H) return;
      W = w; H = h; renderer.setSize(W, H, false);
      Object.assign(cam, camFor(state)); anim = null; lastKey = ""; invalidate();
    });
    ro.observe(stage);

    Object.assign(cam, camFor(state)); if (MOTION) { cam.dist *= 1.12; cam.pol = POL - 0.12; }
    root.dataset.mode = "overview";
    stage.classList.add("ready"); root.classList.add("k-ready");
    go({ mode: "overview" }, "silent");
    invalidate();

    function cleanupAll() {
      cancelAnimationFrame(raf); raf = 0;
      io.disconnect(); ro.disconnect();
      nodes.forEach((n) => n.btn.remove()); nodes.clear(); svg.remove();
      [topGeo, wallGeo, glowGeo, floorGeo].forEach((g) => g.dispose());
      [topMat, wallMat, glowMat, floorMat, wall.material[0]].forEach((m) => m.dispose());
      [hTex, rimTex, glowTex, floorTex].forEach((t) => t.dispose()); Object.values(DET.tex).forEach((t) => t.dispose()); if (DET.raf) cancelAnimationFrame(DET.raf);
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
      if (panelEl) { panelEl.style.removeProperty("--px"); panelEl.style.removeProperty("--py"); }
      void mapEl;
    }
    return { ctl: { select, back }, cleanup: cleanupAll };
  }
  return api;
}

window.MmaahKarte = { mount };
window.dispatchEvent(new Event("mmaah-karte"));
