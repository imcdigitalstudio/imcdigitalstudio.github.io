// IMC DIGITAL STUDIO: a live 3D app factory.
// Robots roam, a belt carries café cups, rockets, alarm clocks and spoons,
// and the giant phone shows each app in turn.
import * as THREE from './vendor/three.module.min.js';

const stage = document.querySelector('.stage');
const canvas = document.getElementById('factory');
if (stage && canvas) start();

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { stage.classList.add('nogl'); return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 640px)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  const target = new THREE.Vector3(0, 3.4, 0);
  cam.position.set(30, 26, 30);
  cam.lookAt(target);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xdcd8f0, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-6, 26, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 4;
  scene.add(sun);

  // Everything sits in one group, turned so its x axis runs across the screen.
  const world = new THREE.Group();
  const BASE = 0.32;
  world.rotation.y = BASE;
  scene.add(world);

  // ---------- materials ----------
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.45, metalness: 0.05 }, o));
  const mat = {
    white: M(0xffffff, { roughness: 0.35 }), floor: M(0xf7f6fc, { roughness: 0.8 }), edge: M(0xe9e6f6),
    ink: M(0x1f1d2b, { roughness: 0.3 }), dark: M(0x34324a, { roughness: 0.5 }), grey: M(0xb9b7c9),
    purple: M(0x6b5cff), purple2: M(0x8f7bff), lilac: M(0xd9d2ff), coral: M(0xff6b5b), orange: M(0xff9a3c),
    kraft: M(0xd6a46b, { roughness: 0.8 }), red: M(0xff4d4d), pink: M(0xffa3c4), green: M(0x9fd66b), boba: M(0x2a1d24, { roughness: 0.2 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }),
    glowP: new THREE.MeshBasicMaterial({ color: 0xa58bff }), glowC: new THREE.MeshBasicMaterial({ color: 0xff7a93 }),
    glowW: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  };
  const box = (w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; return o; };
  const cyl = (rt, rb, h, m, s = 24) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m); o.castShadow = o.receiveShadow = true; return o; };
  const sph = (r, m, s = 16) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, s, s), m); o.castShadow = true; return o; };
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  function rrect(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  const slab = (w, d, h, r, m) => {
    const g = new THREE.ExtrudeGeometry(rrect(w, d, r), { depth: h, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
  };

  // ---------- app tiles: glossy 3D app icons ----------
  const iconNames = ['pour-cafe', 'wake-battle', 'launch-away', 'spoonly', 'removethebg', 'imc-card'];
  const tl = new THREE.TextureLoader();
  const iconMats = iconNames.map(n => { const tx = tl.load('img/' + n + '.png'); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: tx, roughness: 0.28, metalness: 0.05 }); });
  const tileGeo = new THREE.ExtrudeGeometry(rrect(1, 1, 0.24), { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 8 });
  { const p = tileGeo.attributes.position, u = tileGeo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5); }
  const faceCam = []; // tiles that turn to face the viewer
  function tile(i, withBase = true) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(tileGeo, [iconMats[i % iconMats.length], mat.white]); m.castShadow = true;
    const holder = new THREE.Group(); holder.add(m); m.position.set(0, 0, -0.07); holder.position.y = withBase ? 0.7 : 0.5; holder.rotation.x = -0.12;
    g.add(holder);
    if (withBase) { g.add(at(cyl(0.34, 0.4, 0.1, mat.white, 20), 0, 0.05, 0)); g.add(at(cyl(0.05, 0.05, 0.2, mat.grey, 8), 0, 0.18, 0)); }
    g.userData.holder = holder;
    return g;
  }

  // ---------- floor ----------
  const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.12 }));
  shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.position.y = -0.62; shadowFloor.receiveShadow = true;
  world.add(shadowFloor);
  world.add(at(slab(24, 17, 0.45, 1.4, mat.floor), 0, -0.6, 0));
  // floor lane lines
  for (const [w, d, x, z] of [[20, 0.08, 0, 6.6], [0.08, 12, -10.2, 0.4], [0.08, 12, 10.2, 0.4]]) world.add(at(box(w, 0.02, d, mat.lilac), x, -0.02, z));

  // ---------- giant phone ----------
  const phone = new THREE.Group();
  const bodyG = new THREE.ExtrudeGeometry(rrect(5.4, 10.6, 0.9), { depth: 0.6, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4, curveSegments: 12 });
  bodyG.translate(0, 0, -0.3);
  const body = new THREE.Mesh(bodyG, mat.ink); body.castShadow = body.receiveShadow = true;
  phone.add(body);
  const scr = document.createElement('canvas'); scr.width = 512; scr.height = 1024;
  const sctx = scr.getContext('2d');
  const tex = new THREE.CanvasTexture(scr); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.ShapeGeometry(rrect(4.9, 10.1, 0.6)), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  // map UVs of the shape to 0..1
  const pos = screen.geometry.attributes.position, uv = screen.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 4.9 + 0.5, pos.getY(i) / 10.1 + 0.5);
  screen.position.set(0, 0, 0.41);
  phone.add(screen);
  const notch = new THREE.Mesh(new THREE.ShapeGeometry(rrect(1.5, 0.3, 0.15)), mat.ink); notch.position.set(0, 4.7, 0.42); phone.add(notch);
  phone.position.set(0, 5.45, -3.6);
  world.add(phone);
  world.add(at(slab(6.4, 1.8, 0.35, 0.5, mat.edge), 0, -0.15, -3.6));

  const apps = [...document.querySelectorAll('.slide')].map(s => ({
    name: s.querySelector('b').textContent, tag: s.querySelector('span').textContent,
    soon: s.querySelector('span').classList.contains('soon'), img: s.querySelector('img').src,
  }));
  const imgs = apps.map(a => { const im = new Image(); im.decoding = 'async'; im.src = a.img; im.onload = () => drawScreen(cur, 1); return im; });
  let cur = 0;
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawScreen(i, k) {
    const c = sctx, a = apps[i]; if (!a) return;
    const g = c.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f1eeff');
    c.fillStyle = g; c.fillRect(0, 0, 512, 1024);
    c.fillStyle = '#1f1d2b'; c.font = '600 26px -apple-system,Segoe UI,Arial,sans-serif'; c.textAlign = 'center';
    c.fillText('9:41', 90, 70);
    c.globalAlpha = k;
    const s = 230 * (0.9 + 0.1 * k), x = 256 - s / 2, y = 330 - s / 2 + (1 - k) * 30;
    c.save(); c.shadowColor = 'rgba(80,60,200,.35)'; c.shadowBlur = 40; c.shadowOffsetY = 18;
    rr(c, x, y, s, s, s * 0.23); c.fillStyle = '#fff'; c.fill(); c.restore();
    c.save(); rr(c, x, y, s, s, s * 0.23); c.clip();
    if (imgs[i] && imgs[i].complete && imgs[i].naturalWidth) c.drawImage(imgs[i], x, y, s, s);
    c.restore();
    c.fillStyle = '#1f1d2b'; c.font = '800 50px -apple-system,Segoe UI,Arial,sans-serif';
    c.fillText(a.name, 256, 560);
    c.font = '700 28px -apple-system,Segoe UI,Arial,sans-serif';
    const tw = c.measureText(a.tag).width + 44;
    rr(c, 256 - tw / 2, 600, tw, 52, 26); c.fillStyle = a.soon ? '#efeaff' : '#e3f7ea'; c.fill();
    c.fillStyle = a.soon ? '#6b5cff' : '#137a43'; c.fillText(a.tag, 256, 636);
    c.globalAlpha = 1;
    // page dots
    apps.forEach((_, j) => { c.beginPath(); c.arc(256 + (j - (apps.length - 1) / 2) * 30, 900, j === i ? 9 : 7, 0, 7); c.fillStyle = j === i ? '#6b5cff' : '#d6d1f2'; c.fill(); });
    rr(c, 186, 975, 140, 10, 5); c.fillStyle = '#1f1d2b'; c.fill();
    tex.needsUpdate = true;
  }
  drawScreen(0, 1);

  // ---------- conveyor belt (a stadium-shaped loop) ----------
  const L = 4.6, R = 2.4, BZ = 1.6, BY = 1.15;
  const per = 4 * L + 2 * Math.PI * R;
  function belt(t) { // t: 0..1 → point + angle on the loop
    let d = ((t % 1) + 1) % 1 * per;
    if (d < 2 * L) return [-L + d, BZ + R, 0];
    d -= 2 * L;
    if (d < Math.PI * R) { const a = d / R; return [L + Math.sin(a) * R, BZ + Math.cos(a) * R, a]; }
    d -= Math.PI * R;
    if (d < 2 * L) return [L - d, BZ - R, -Math.PI];
    d -= 2 * L;
    const a = d / R; return [-L - Math.sin(a) * R, BZ - Math.cos(a) * R, Math.PI + a];
  }
  function stadium(r) {
    const s = new THREE.Shape();
    s.moveTo(-L, BZ + r); s.lineTo(L, BZ + r); s.absarc(L, BZ, r, Math.PI / 2, -Math.PI / 2, true);
    s.lineTo(-L, BZ - r); s.absarc(-L, BZ, r, -Math.PI / 2, -Math.PI * 1.5, true);
    return s;
  }
  {
    const outer = stadium(R + 0.75); outer.holes.push(stadium(R - 0.75));
    const g = new THREE.ExtrudeGeometry(outer, { depth: 0.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 40 });
    g.rotateX(-Math.PI / 2); g.translate(0, BY - 0.55, 2 * BZ);
    const m = new THREE.Mesh(g, mat.dark); m.castShadow = m.receiveShadow = true; world.add(m);
    const rim = stadium(R + 0.95); rim.holes.push(stadium(R + 0.82));
    const rg = new THREE.ExtrudeGeometry(rim, { depth: 0.5, bevelEnabled: false, curveSegments: 40 });
    rg.rotateX(-Math.PI / 2); rg.translate(0, BY - 0.45, 2 * BZ);
    world.add(new THREE.Mesh(rg, mat.purple));
    // legs
    for (let i = 0; i < 12; i++) { const [x, z] = belt(i / 12); world.add(at(cyl(0.13, 0.13, BY - 0.5, mat.grey, 10), x, (BY - 0.5) / 2 - 0.2, z)); }
  }
  // moving slats + glowing side lights
  const slatN = small ? 70 : 110;
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.06, 1.35), mat.ink, slatN);
  slats.receiveShadow = true; world.add(slats);
  const dotN = 26;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), dotN); world.add(dots);
  for (let i = 0; i < dotN; i++) dots.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0xff7a93 : 0xa58bff));
  const dummy = new THREE.Object3D();

  // ---------- futuristic touches ----------
  const add = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  // glowing edge around the platform
  {
    const ring = rrect(24.5, 17.5, 1.55); ring.holes.push(rrect(24.1, 17.1, 1.4));
    const g = new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelEnabled: false, curveSegments: 16 }); g.rotateX(-Math.PI / 2);
    world.add(at(new THREE.Mesh(g, mat.glowP), 0, -0.14, 0));
  }
  // fine light grid on the floor
  {
    const pts = [];
    for (let x = -11; x <= 11; x += 1) pts.push(x, 0, -7.6, x, 0, 7.6);
    for (let z = -7; z <= 7; z += 1) pts.push(-11.4, 0, z, 11.4, 0, z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    world.add(at(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xb8acff, transparent: true, opacity: 0.35 })), 0, -0.04, 0));
  }
  // the studio logo: on the belt's front panel, and as a floating hologram
  const logoImg = new Image(); logoImg.src = 'img/imc-logo.png';
  const panelC = document.createElement('canvas'); panelC.width = 2048; panelC.height = 280;
  const panelT = new THREE.CanvasTexture(panelC); panelT.colorSpace = THREE.SRGBColorSpace; panelT.anisotropy = 4;
  function drawPanel() {
    const c = panelC.getContext('2d');
    const g = c.createLinearGradient(0, 0, 2048, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#f1edff'); g.addColorStop(1, '#ffffff');
    c.fillStyle = g; c.fillRect(0, 0, 2048, 280);
    c.fillStyle = '#6b5cff'; c.fillRect(0, 0, 2048, 12); c.fillRect(0, 268, 2048, 12);
    c.font = '800 78px -apple-system,Segoe UI,Arial,sans-serif'; c.textBaseline = 'middle';
    const tw = c.measureText('IMC DIGITAL STUDIO').width;
    for (let i = 0; i < 2; i++) {
      const x = i * 1024 + (1024 - (230 + tw)) / 2;
      if (logoImg.complete && logoImg.naturalWidth) c.drawImage(logoImg, x, 25, 230, 230);
      c.fillStyle = '#2a2550'; c.fillText('IMC DIGITAL STUDIO', x + 230, 146);
    }
    panelT.needsUpdate = true;
  }
  drawPanel(); logoImg.onload = drawPanel;
  {
    const ph = BY + 0.12;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2 * L + 0.4, ph), new THREE.MeshBasicMaterial({ map: panelT, toneMapped: false }));
    panel.position.set(0, ph / 2 - 0.07, BZ + R + 0.97); world.add(panel);
  }
  const logoTex = new THREE.TextureLoader().load('img/imc-logo.png'); logoTex.colorSpace = THREE.SRGBColorSpace;
  const holo = new THREE.Group(); holo.position.set(0, 0, BZ); world.add(holo);
  holo.add(at(cyl(1.1, 1.25, 0.25, mat.ink, 32), 0, -0.05, 0));
  const padGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 32), mat.glowP); padGlow.position.y = 0.1; holo.add(padGlow);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.9, 4.0, 32, 1, true), add(0x8f7bff)); beam.position.y = 2.1; holo.add(beam);
  const logoSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: logoTex, transparent: true, depthWrite: false })); logoSprite.scale.set(small ? 5.2 : 4.2, small ? 5.2 : 4.2, 1); logoSprite.position.y = 3.9; holo.add(logoSprite);
  const rings = [0.9, 1.25].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 48), i ? mat.glowC : mat.glowP); m.rotation.x = Math.PI / 2; m.position.y = 1.2 + i * 0.8; holo.add(m); return m; });
  // scanner arch over the front of the belt
  const arch = new THREE.Group(); arch.position.set(-1.8, 0, BZ + R); world.add(arch);
  for (const z of [-1.0, 1.0]) { arch.add(at(box(0.22, BY + 2.1, 0.22, mat.ink), 0, (BY + 2.1) / 2 - 0.1, z)); arch.add(at(box(0.06, BY + 1.9, 0.06, mat.glowP), 0.12, (BY + 2.1) / 2 - 0.1, z)); }
  arch.add(at(box(0.34, 0.3, 2.3, mat.ink), 0, BY + 2.05, 0));
  arch.add(at(box(0.08, 0.06, 2.0, mat.glowC), 0.18, BY + 2.05, 0));
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), add(0xa58bff)); scan.rotation.y = Math.PI / 2; scan.position.y = BY + 0.95; arch.add(scan);

  // ---------- belt items ----------
  function cup(top) {
    const g = new THREE.Group();
    const layers = [mat.boba, mat.pink, mat.orange, top];
    layers.forEach((m, i) => g.add(at(cyl(0.34 + i * 0.02, 0.32 + i * 0.02, 0.24, m), 0, 0.14 + i * 0.24, 0)));
    for (let i = 0; i < 6; i++) g.add(at(sph(0.07, mat.boba, 8), Math.cos(i) * 0.25, 0.1, Math.sin(i) * 0.25));
    g.add(at(cyl(0.44, 0.36, 1.05, mat.glass, 20), 0, 0.53, 0));
    g.add(at(cyl(0.46, 0.46, 0.08, mat.white), 0, 1.07, 0));
    const straw = cyl(0.05, 0.05, 0.9, mat.purple, 8); straw.position.set(0.12, 1.35, 0); straw.rotation.z = -0.25; g.add(straw);
    return g;
  }
  function rocket() {
    const g = new THREE.Group();
    g.add(at(cyl(0.32, 0.36, 1.0, mat.white), 0, 0.75, 0));
    g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 24), mat.coral), 0, 1.55, 0));
    g.add(at(cyl(0.22, 0.28, 0.2, mat.grey), 0, 0.17, 0));
    const win = sph(0.13, mat.purple2); win.position.set(0, 0.95, 0.3); win.scale.z = 0.4; g.add(win);
    for (let i = 0; i < 3; i++) { const f = box(0.06, 0.45, 0.4, mat.coral); const a = i * 2.094; f.position.set(Math.sin(a) * 0.36, 0.45, Math.cos(a) * 0.36); f.rotation.y = a; g.add(f); }
    return g;
  }
  function clock() {
    const g = new THREE.Group();
    const face = cyl(0.55, 0.55, 0.32, mat.red, 28); face.rotation.x = Math.PI / 2; face.position.y = 0.8; g.add(face);
    const dial = cyl(0.45, 0.45, 0.05, mat.white, 28); dial.rotation.x = Math.PI / 2; dial.position.set(0, 0.8, 0.17); g.add(dial);
    const h1 = box(0.05, 0.28, 0.02, mat.ink); h1.position.set(0, 0.92, 0.2); g.add(h1);
    const h2 = box(0.04, 0.36, 0.02, mat.ink); h2.position.set(0.12, 0.83, 0.2); h2.rotation.z = -1.1; g.add(h2);
    for (const s of [-1, 1]) { const b = sph(0.2, mat.red); b.scale.y = 0.6; b.position.set(s * 0.36, 1.38, 0); g.add(b); g.add(at(cyl(0.04, 0.04, 0.32, mat.grey, 8), s * 0.32, 0.18, 0)); }
    return g;
  }
  function spoon() {
    const g = new THREE.Group();
    const bowl = sph(0.3, mat.white, 20); bowl.scale.set(1, 0.32, 1.35); bowl.position.y = 0.2; g.add(bowl);
    const handle = box(0.12, 0.07, 1.1, mat.white); handle.position.set(0, 0.25, -0.8); handle.rotation.x = -0.12; g.add(handle);
    return g;
  }
  function gift(m) {
    const g = new THREE.Group();
    g.add(at(box(0.8, 0.7, 0.8, m), 0, 0.35, 0));
    g.add(at(box(0.84, 0.72, 0.14, mat.white), 0, 0.35, 0));
    g.add(at(box(0.14, 0.72, 0.84, mat.white), 0, 0.35, 0));
    const bow = sph(0.13, mat.white); bow.position.y = 0.76; bow.scale.x = 1.8; g.add(bow);
    return g;
  }
  const T = i => () => { const o = tile(i); o.userData.face = true; return o; };
  const makers = [T(0), () => cup(mat.green), T(1), clock, T(2), rocket, T(3), spoon, T(4), () => cup(mat.pink), T(5), rocket, T(0), clock, T(2), () => cup(mat.orange)];
  const items = makers.map((mk, i) => { const o = mk(); o.scale.setScalar(small ? (o.userData.face ? 1.3 : 1.1) : 1.0); world.add(o); return { o, t: i / makers.length, face: !!o.userData.face }; });

  // ---------- robot arms beside the belt ----------
  function arm(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(at(slab(1.6, 1.6, 0.5, 0.3, mat.purple), 0, -0.15, 0));
    g.add(at(cyl(0.55, 0.65, 0.5, mat.white), 0, 0.6, 0));
    const turn = new THREE.Group(); turn.position.y = 0.85; g.add(turn);
    const j1 = new THREE.Group(); turn.add(j1);
    const up = box(0.42, 2.0, 0.42, mat.white); up.position.y = 1.0; j1.add(up);
    j1.add(at(sph(0.32, mat.purple), 0, 0, 0));
    const j2 = new THREE.Group(); j2.position.y = 2.0; j1.add(j2);
    j2.add(sph(0.3, mat.purple));
    const fore = box(0.34, 0.34, 1.7, mat.white); fore.position.z = 0.85; j2.add(fore);
    const hand = new THREE.Group(); hand.position.z = 1.75; j2.add(hand);
    hand.add(at(cyl(0.2, 0.2, 0.25, mat.ink, 12), 0, -0.1, 0));
    const f1 = box(0.08, 0.5, 0.12, mat.ink), f2 = f1.clone(); f1.position.set(-0.13, -0.45, 0); f2.position.set(0.13, -0.45, 0); hand.add(f1, f2);
    const lamp = at(cyl(0.12, 0.12, 0.5, mat.glowC, 12), 0.7, 1.0, -0.6); g.add(lamp); g.add(at(cyl(0.04, 0.04, 1.0, mat.grey, 6), 0.7, 0.4, -0.6));
    g.scale.setScalar(1.25);
    world.add(g);
    return { g, turn, j1, j2, f1, f2, lamp };
  }
  const arms = [arm(-4.4, -2.4), arm(4.4, -2.4)];

  // ---------- shelves, boxes, cones ----------
  function shelf(x, z, rot, seed) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
    for (const sx of [-1.6, 1.6]) for (const sz of [-0.55, 0.55]) g.add(at(box(0.1, 4.2, 0.1, mat.white), sx, 2.1, sz));
    for (let r = 0; r < 4; r++) {
      g.add(at(box(3.4, 0.08, 1.2, mat.white), 0, 0.3 + r * 1.1, 0));
      g.add(at(box(3.3, 0.03, 0.05, mat.glowP), 0, 0.36 + r * 1.1, 0.58));
      for (let c = 0; c < 4; c++) if ((r * 5 + c * 3 + seed) % 7 !== 0) {
        const tt = tile(r * 4 + c + seed, false); tt.scale.setScalar(0.62); tt.position.set(-1.15 + c * 0.77, 0.34 + r * 1.1, 0.1); g.add(tt);
      }
    }
    world.add(g);
  }
  shelf(-8.2, -4.6, 0, 0); shelf(-8.2, -1.6, 0, 2); shelf(8.2, -4.6, 0, 3); shelf(8.2, -1.6, 0, 5);
  function cone(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); g.add(at(box(0.6, 0.06, 0.6, mat.coral), 0, 0.03, 0)); g.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.75, 16), mat.coral), 0, 0.42, 0)); g.add(at(cyl(0.17, 0.2, 0.12, mat.white, 16), 0, 0.42, 0)); g.children.forEach(c => c.castShadow = true); world.add(g); }
  [[-7.4, 8.0], [-11, -6.8], [11, -6.8], [-6.2, -3.4], [3.6, -5.6]].forEach(p => cone(...p));
  function pallet(x, z, n, m) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    for (let i = 0; i < 3; i++) g.add(at(box(1.8, 0.12, 0.35, mat.kraft), 0, 0.06, -0.6 + i * 0.6));
    g.add(at(box(1.8, 0.08, 1.6, mat.kraft), 0, 0.16, 0));
    for (let i = 0; i < n; i++) g.add(at(box(0.8, 0.7, 0.75, m), -0.42 + (i % 2) * 0.84, 0.55 + Math.floor(i / 4) * 0.72, -0.38 + (Math.floor(i / 2) % 2) * 0.78));
    world.add(g);
  }
  const podium = new THREE.Group(); podium.position.set(-9.85, 0, 3.8); world.add(podium);
  podium.add(at(cyl(1.0, 1.15, 0.35, mat.white, 32), 0, 0.17, 0));
  podium.add(at(new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.04, 8, 40), mat.glowP), 0, 0.36, 0)).rotation.x = Math.PI / 2;
  const showTile = tile(5, false); showTile.scale.setScalar(1.5); showTile.position.y = 0.2; podium.add(showTile);

  // ---------- delivery van ----------
  const van = new THREE.Group();
  van.add(at(slab(2.4, 4.4, 2.2, 0.35, mat.purple), 0, 0.4, 0));
  van.add(at(slab(2.42, 1.6, 1.4, 0.3, mat.white), 0, 0.42, 2.4));
  const ws = box(2.0, 0.8, 0.05, mat.ink); ws.position.set(0, 1.5, 3.2); ws.rotation.x = -0.35; van.add(ws);
  van.add(at(box(2.45, 0.35, 4.2, mat.white), 0, 1.3, -0.1));
  for (const [x, z] of [[-1.2, -1.3], [1.2, -1.3], [-1.2, 2.3], [1.2, 2.3]]) { const w = cyl(0.42, 0.42, 0.3, mat.ink, 18); w.rotation.z = Math.PI / 2; w.position.set(x, 0.38, z); van.add(w); }
  const hl = at(box(0.5, 0.18, 0.05, mat.glowW), 0.65, 0.95, 3.22), hl2 = hl.clone(); hl2.position.x = -0.65; van.add(hl, hl2);
  van.position.set(9.8, 0, 6.8); van.rotation.y = -Math.PI / 2; van.scale.setScalar(0.85);
  world.add(van);

  // ---------- roaming robots ----------
  function robot(color, carry) {
    const g = new THREE.Group();
    const base = cyl(0.42, 0.46, 0.28, mat.ink, 20); base.position.y = 0.2; g.add(base);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 32), mat.glowP); halo.rotation.x = Math.PI / 2; halo.position.y = 0.08; g.add(halo);
    const bodyM = M(color);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.5, 6, 16), mat.white); torso.position.y = 0.95; torso.castShadow = true; g.add(torso);
    const belly = cyl(0.41, 0.41, 0.22, bodyM, 20); belly.position.y = 0.82; g.add(belly);
    const head = new THREE.Group(); head.position.y = 1.72; g.add(head);
    const hb = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.24, 6, 16), mat.white); hb.rotation.z = Math.PI / 2; hb.castShadow = true; head.add(hb);
    const visor = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.36, 4, 12), mat.ink); visor.rotation.z = Math.PI / 2; visor.position.set(0, 0, 0.2); visor.scale.set(1, 1, 0.6); head.add(visor);
    const strip = box(0.5, 0.06, 0.02, mat.glowP); strip.position.set(0, 0, 0.34); head.add(strip);
    head.add(at(cyl(0.025, 0.025, 0.35, mat.grey, 6), 0, 0.45, 0));
    const tip = sph(0.08, mat.glowC, 10); tip.position.y = 0.66; head.add(tip);
    const armL = box(0.14, 0.5, 0.14, mat.white), armR = armL.clone();
    armL.position.set(-0.52, 1.05, 0.15); armR.position.set(0.52, 1.05, 0.15); g.add(armL, armR);
    let load = null;
    if (typeof carry === 'number') { load = tile(carry, false); load.scale.setScalar(0.75); load.position.set(0, 0.75, 0.5); load.userData.face = true; }
    if (carry === 'cups') { load = new THREE.Group(); load.position.set(0, 1.0, 0.55); load.add(at(box(0.9, 0.06, 0.6, mat.lilac), 0, 0, 0)); [-0.25, 0.25].forEach(x => { const c = cup(x < 0 ? mat.green : mat.pink); c.scale.setScalar(0.42); c.position.set(x, 0.03, 0); load.add(c); }); }
    if (load) { g.add(load); armL.rotation.x = armR.rotation.x = -1.2; armL.position.z = armR.position.z = 0.35; }
    g.scale.setScalar(1.15);
    world.add(g);
    return { g, head, tip, armL, armR, load };
  }
  // each robot drives around its own loop of way-points
  const routes = [
    { pts: [[-11.2, 7.3], [-8.5, 7.3], [-8.5, 0.3], [-11.2, 0.3]], color: 0x6b5cff, carry: 0, speed: 1.5 },
    { pts: [[8.5, -0.2], [8.5, 4.4], [11.2, 4.4], [11.2, -0.2]], color: 0xff6b5b, carry: 'cups', speed: 1.3 },
    { pts: [[-5.6, -7.3], [5.6, -7.3], [5.6, -6.3], [-5.6, -6.3]], color: 0x8f7bff, carry: 3, speed: 1.7 },
    { pts: [[10.7, -6.6], [10.7, -1.4], [11.4, -1.4], [11.4, -6.6]], color: 0x23b26d, carry: 1, speed: 1.1 },
  ];
  const bots = routes.map((r, i) => {
    const segs = r.pts.map((p, j) => { const q = r.pts[(j + 1) % r.pts.length]; return { p, q, len: Math.hypot(q[0] - p[0], q[1] - p[1]) }; });
    const total = segs.reduce((s, x) => s + x.len, 0);
    return Object.assign(robot(r.color, r.carry), { segs, total, speed: r.speed, d: (i * 3.7) % total, yaw: 0 });
  });
  function routePos(b) {
    let d = b.d % b.total;
    for (const s of b.segs) { if (d <= s.len) { const k = d / s.len; return [s.p[0] + (s.q[0] - s.p[0]) * k, s.p[1] + (s.q[1] - s.p[1]) * k, Math.atan2(s.q[0] - s.p[0], s.q[1] - s.p[1])]; } d -= s.len; }
    const s = b.segs[0]; return [s.p[0], s.p[1], 0];
  }

  // ---------- delivery: robots bring each app to a customer's phone ----------
  function customer(x, z, hoodie) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI; // faces the factory, back to the viewer
    const jeans = M(0x3b4a6b), skin = M(0xe2b393), hair = M(0x2b211d), top = M(hoodie);
    for (const s of [-0.13, 0.13]) { g.add(at(cyl(0.11, 0.1, 0.72, jeans, 10), s, 0.36, 0)); g.add(at(box(0.18, 0.08, 0.3, mat.white), s, 0.04, 0.05)); }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.42, 6, 14), top); torso.position.y = 1.12; torso.castShadow = true; g.add(torso);
    const head = sph(0.23, skin, 16); head.position.y = 1.78; g.add(head);
    const hairM = sph(0.25, hair, 16); hairM.position.set(0, 1.82, -0.04); hairM.scale.set(1, 0.95, 1); g.add(hairM);
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 20), top); hood.position.set(0, 1.5, -0.08); hood.rotation.x = Math.PI / 2; g.add(hood);
    for (const s of [-1, 1]) { const a = box(0.14, 0.5, 0.14, top); a.position.set(s * 0.25, 1.22, 0.2); a.rotation.x = -1.0; a.rotation.z = -s * 0.25; g.add(a); }
    const ph = box(0.26, 0.44, 0.04, mat.ink); ph.position.set(0, 1.42, 0.42); ph.rotation.x = -0.5; g.add(ph);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.38), new THREE.MeshBasicMaterial({ color: 0xffffff })); glow.position.set(0, 1.43, 0.4); glow.rotation.x = -0.5 + Math.PI; g.add(glow);
    const cs = small ? 1.55 : 1.3; g.scale.setScalar(cs);
    world.add(g);
    return { g, phone: new THREE.Vector3(x, 1.75 * cs, z - 0.42 * cs), glow };
  }
  const CYCLE = 6.4;
  const deliveries = [[-6.2, 0xff6b8a, 0], [-1.4, 0x5a7bff, 2.1], [3.2, 0x23b26d, 4.2]].map(([x, hoodie, off], i) => {
    const r = robot([0xffa13c, 0x6b5cff, 0xff6b5b][i], i);
    const cust = customer(x, 8.1, hoodie);
    const fly = tile(i, false); fly.visible = false; world.add(fly);
    const burstM = new THREE.MeshBasicMaterial({ color: 0xa58bff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const burst = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 32), burstM); burst.rotation.x = Math.PI / 2; burst.position.copy(cust.phone); world.add(burst);
    return { r, cust, fly, burst, off, A: [x + 1.3, 5.45], B: [x, 7.15], n: -1, yaw: Math.PI };
  });
  const lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
  function setIcon(obj, i) { obj.userData.holder.children[0].material = [iconMats[i % 5], mat.white]; }
  function runDelivery(d, time, dt) {
    const T = time + d.off, c = T % CYCLE, n = Math.floor(T / CYCLE);
    const app = (n * 2 + d.off * 3) % 5 | 0;
    if (n !== d.n) { d.n = n; setIcon(d.r.load, app); setIcon(d.fly, app); }
    let x, z, want, loadOn = false;
    const [ax, az] = d.A, [bx, bz] = d.B;
    if (c < 1.0) { x = ax; z = az; want = Math.atan2(bx - ax, bz - az); loadOn = true; }
    else if (c < 2.9) { const k = ease((c - 1.0) / 1.9); x = lerp(ax, bx, k); z = lerp(az, bz, k); want = Math.atan2(bx - ax, bz - az); loadOn = true; }
    else if (c < 4.2) { x = bx; z = bz; want = Math.atan2(bx - ax, bz - az); }
    else { const k = ease((c - 4.2) / 2.2); x = lerp(bx, ax, k); z = lerp(bz, az, k); want = Math.atan2(ax - bx, az - bz); }
    let dy = want - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 6);
    const b = d.r; b.g.position.set(x, Math.abs(Math.sin(time * 7 + d.off)) * 0.05, z); b.g.rotation.y = d.yaw;
    b.head.rotation.y = Math.sin(time * 1.3 + d.off) * 0.3; b.tip.visible = Math.sin(time * 5 + d.off) > -0.3;
    b.load.visible = loadOn; b.load.rotation.y = Math.PI / 4 - world.rotation.y - d.yaw;
    // the app tile flies from the robot into the customer's phone
    if (c >= 2.9 && c < 4.2) {
      const k = (c - 2.9) / 1.3, e = ease(Math.min(1, k / 0.75));
      const sx = bx + Math.sin(d.yaw) * 0.6, sz = bz + Math.cos(d.yaw) * 0.6;
      d.fly.visible = k < 0.8;
      d.fly.position.set(lerp(sx, d.cust.phone.x, e), lerp(1.0, d.cust.phone.y, e) + Math.sin(e * Math.PI) * 0.9, lerp(sz, d.cust.phone.z, e));
      d.fly.scale.setScalar(0.75 * (1 - Math.max(0, (k - 0.55) / 0.25)) + 0.001);
      d.fly.rotation.y = Math.PI / 4 - world.rotation.y;
      const g = Math.max(0, (k - 0.55) / 0.45);
      d.burst.material.opacity = g > 0 ? 0.9 * (1 - g) : 0; d.burst.scale.setScalar(1 + g * 2.2);
      d.cust.glow.material.color.setHex(g > 0 ? 0xc9bcff : 0xffffff);
    } else { d.fly.visible = false; d.burst.material.opacity = 0; d.cust.glow.material.color.setHex(0xffffff); }
  }

  // ---------- drone ----------
  const drone = new THREE.Group();
  drone.add(at(slab(1.0, 1.0, 0.3, 0.3, mat.white), 0, 0, 0));
  const rotors = [];
  for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
    const armd = box(1.3, 0.08, 0.1, mat.white); armd.position.set(x / 2, 0.2, z / 2); armd.rotation.y = Math.atan2(-z, x); drone.add(armd);
    drone.add(at(cyl(0.08, 0.08, 0.2, mat.purple, 8), x, 0.28, z));
    const p = box(0.9, 0.02, 0.1, mat.purple2); p.position.set(x, 0.4, z); drone.add(p); rotors.push(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 6, 24), mat.lilac); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.4, z); drone.add(ring);
  }
  drone.add(at(cyl(0.03, 0.03, 0.5, mat.grey, 6), 0, -0.25, 0));
  const pkg = tile(4, false); pkg.scale.setScalar(0.85); pkg.position.y = -1.35; drone.add(pkg);
  world.add(drone);

  // ---------- size, input, loop ----------
  let W = 1, H = 1, narrow = false;
  function resize() {
    const r = stage.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    const aspect = W / H;
    narrow = aspect < 1.1 || W < 600;
    // phones: zoom in on the belt, the logo and the customers; wide screens: show the whole factory
    const halfW = narrow ? 9.6 : Math.max(15.6, 9.6 * aspect), halfH = halfW / aspect;
    target.copy(narrow ? world.localToWorld(new THREE.Vector3(-0.4, 4.4, 2.2)) : new THREE.Vector3(0, 3.4, 0));
    cam.left = -halfW; cam.right = halfW; cam.top = halfH; cam.bottom = -halfH; cam.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  let tx = 0, ty = 0, dragX = 0, dragging = false, lastX = 0;
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    if (dragging) { dragX += (e.clientX - lastX) * 0.006; lastX = e.clientX; dragX = Math.max(-0.7, Math.min(0.7, dragX)); }
    if (e.pointerType === 'mouse') { tx = ((e.clientX - r.left) / r.width - 0.5); ty = ((e.clientY - r.top) / r.height - 0.5); }
  });
  stage.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; });
  addEventListener('pointerup', () => { dragging = false; });
  stage.addEventListener('pointerleave', () => { tx = ty = 0; });

  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !reduce) loopStart(); }).observe(stage);

  const clock3 = new THREE.Clock();
  let time = 0, swap = 0, fade = 1, running = false;
  function frame(dt) {
    time += dt;
    // gentle camera sway, mouse tilt and drag turn
    world.rotation.y += ((BASE + Math.sin(time * 0.15) * 0.08 + tx * 0.25 + dragX) - world.rotation.y) * Math.min(1, dt * 3);
    const cy = target.y + 26 - ty * 8;
    cam.position.set(target.x + 30, cam.position.y + (cy - cam.position.y) * Math.min(1, dt * 3), target.z + 30);
    cam.lookAt(target);

    // belt slats and lights
    const sp = 0.028;
    for (let i = 0; i < slatN; i++) { const [x, z, a] = belt(i / slatN + time * sp); dummy.position.set(x, BY + 0.04, z); dummy.rotation.set(0, a, 0); dummy.updateMatrix(); slats.setMatrixAt(i, dummy.matrix); }
    slats.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < dotN; i++) {
      const [x, z] = belt(i / dotN - time * 0.05);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.7 + 0.3 * Math.sin(time * 4 + i));
      const ox = x - (x > L ? L : x < -L ? -L : x), oz = z - BZ, len = Math.hypot(ox, oz) || 1; // outward from the loop's middle
      dummy.position.set(x + ox / len * 0.89, BY + 0.09, z + oz / len * 0.89);
      dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
    dummy.scale.setScalar(1);
    for (const it of items) { const [x, z, a] = belt(it.t + time * sp); it.o.position.set(x, BY + 0.07, z); it.o.rotation.y = it.face ? Math.PI / 4 - world.rotation.y : a + Math.PI / 2; }

    // hologram and scanner
    logoSprite.position.y = 3.9 + Math.sin(time * 1.6) * 0.2;
    rings[0].rotation.z = time * 1.2; rings[1].rotation.z = -time * 0.8;
    rings[0].position.y = 1.0 + (time * 0.6 % 1) * 3.4; rings[0].scale.setScalar(1 - (time * 0.6 % 1) * 0.3);
    beam.material.opacity = 0.16 + Math.sin(time * 2.2) * 0.06;
    padGlow.scale.setScalar(0.92 + Math.sin(time * 3) * 0.06);
    scan.material.opacity = 0.18 + Math.max(0, Math.sin(time * 3)) * 0.35;

    // robot arms pick and place
    arms.forEach((a, i) => {
      const s = time * 1.2 + i * 2;
      a.turn.rotation.y = Math.sin(s * 0.5) * 0.9 + (i ? -0.4 : 0.4);
      a.j1.rotation.x = 0.35 + Math.sin(s) * 0.25;
      a.j2.rotation.x = 0.9 + Math.sin(s + 1) * 0.35;
      const g = 0.13 + Math.max(0, Math.sin(s * 2)) * 0.1; a.f1.position.x = -g; a.f2.position.x = g;
      a.lamp.material = (Math.floor(time * 1.5 + i) % 2) ? mat.glowC : mat.glowP;
    });

    // roaming robots
    for (const b of bots) {
      b.d += b.speed * dt;
      const [x, z, yaw] = routePos(b);
      let dy = yaw - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += dy * Math.min(1, dt * 6);
      b.g.position.set(x, Math.abs(Math.sin(time * 7 + b.d)) * 0.06, z);
      b.g.rotation.y = b.yaw;
      b.head.rotation.y = Math.sin(time * 1.3 + b.d) * 0.35;
      if (b.load && b.load.userData.face) b.load.rotation.y = Math.PI / 4 - world.rotation.y - b.yaw;
      b.tip.visible = Math.sin(time * 5 + b.d) > -0.3;
      if (!b.load) { b.armL.rotation.x = Math.sin(time * 6 + b.d) * 0.6; b.armR.rotation.x = -Math.sin(time * 6 + b.d) * 0.6; }
    }

    for (const d of deliveries) runDelivery(d, time, dt);

    // drone flies a lazy figure eight
    const dtm = time * 0.35;
    drone.position.set(5.5 + Math.sin(dtm) * 4.2, 8.6 + Math.sin(time * 1.6) * 0.35, -1 + Math.sin(dtm * 2) * 2.6);
    drone.rotation.z = Math.cos(dtm) * 0.12; drone.rotation.x = Math.cos(dtm * 2) * 0.1;
    rotors.forEach((p, i) => p.rotation.y = time * 30 + i);
    pkg.rotation.y = Math.PI / 4 - world.rotation.y + Math.sin(time) * 0.3;
    showTile.rotation.y = time * 0.6; showTile.position.y = 0.25 + Math.sin(time * 1.5) * 0.08;

    // van breathes as if idling
    van.position.y = Math.abs(Math.sin(time * 9)) * 0.025;

    // phone screen: next app every few seconds
    swap += dt;
    if (swap > 2.6) { swap = 0; cur = (cur + 1) % apps.length; fade = 0; }
    if (fade < 1) { fade = Math.min(1, fade + dt * 2.4); drawScreen(cur, 1 - Math.pow(1 - fade, 3)); }

    renderer.render(scene, cam);
  }
  function loop() {
    if (!visible) { running = false; return; }
    frame(Math.min(clock3.getDelta(), 0.05));
    requestAnimationFrame(loop);
  }
  function loopStart() { if (running) return; running = true; clock3.getDelta(); requestAnimationFrame(loop); }

  frame(0.016);
  stage.classList.add('live');
  if (!reduce) loopStart();
}
