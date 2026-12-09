import * as THREE from 'three';
import { modelleriYukle } from './modelyukle.js';
import { clone as klonla } from './lib/addons/utils/SkeletonUtils.js';

/* ===== Ayarlar ===== */
const IZLE = location.hash === '#izle';          // PC: sadece canlı izler
const MOBIL = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const GENIS = 40;                                // yol genişliği
const ORNEK = 600;                               // pist örnek sayısı
const HAYVANLAR = [
  { ad: 'Domuz', sim: '🐷' }, { ad: 'Hindi', sim: '🦃' },
  { ad: 'Öküz', sim: '🐮' }, { ad: 'Tavuk', sim: '🐔' },
];
const ARABA_RENK = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047];
const $ = (id) => document.getElementById(id);
const MODEL = await modelleriYukle();            // hazır 3B modeller (yoksa null → yer tutucu)

/* ===== Sahne ===== */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const kamera = new THREE.PerspectiveCamera(62, 1, 0.5, 900);
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x4a6b2a, 1.05); scene.add(hemi);
const gunes = new THREE.DirectionalLight(0xfff1d0, 2.4);
gunes.position.set(60, 90, 40);
gunes.castShadow = true;
gunes.shadow.mapSize.set(MOBIL ? 1024 : 2048, MOBIL ? 1024 : 2048);
Object.assign(gunes.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 260 });
gunes.shadow.bias = -0.0004;
scene.add(gunes, gunes.target);

function boyutla() {
  renderer.setSize(innerWidth, innerHeight, false);
  kamera.aspect = innerWidth / innerHeight;
  kamera.fov = kamera.aspect < 1 ? 78 : 62;
  kamera.updateProjectionMatrix();
}
addEventListener('resize', boyutla); boyutla();

/* ===== Bölümler ===== */
const TEMALAR = {
  cim:    { zemin: '#5fae3c', sema: ['#2d7fe0', '#8fd0ff', '#eaf7ff'], sis: 0xcfeaff, agac: 'cam', yaprak: 0x2e8b3d, govde: 0x6b4423, asfalt: '#4b4f58', hemi: [0xcfe8ff, 0x4a6b2a], yogun: 260 },
  orman:  { zemin: '#2f7a3a', sema: ['#3a7bb0', '#9cc6d8', '#dcecea'], sis: 0xbfd8d0, agac: 'cam', yaprak: 0x1f6a34, govde: 0x5a3a1e, asfalt: '#44484f', hemi: [0xbfe0d0, 0x2a5a2a], yogun: 520 },
  col:    { zemin: '#d9b46a', sema: ['#3a8fe0', '#ffd9a0', '#fff0d0'], sis: 0xffe6bf, agac: 'kaktus', yaprak: 0x4f9a3a, govde: 0x4f9a3a, asfalt: '#57524c', hemi: [0xfff0d0, 0xb08a4a], yogun: 200 },
  kar:    { zemin: '#eef6ff', sema: ['#6aa5e8', '#c8e2ff', '#f4faff'], sis: 0xe3f0ff, agac: 'cam', yaprak: 0xe4f0f6, govde: 0x5a4a3a, asfalt: '#5a6478', hemi: [0xe0f0ff, 0xaac0d8], yogun: 300 },
  volkan: { zemin: '#3a2a2a', sema: ['#2a0a12', '#b8401a', '#ffb15a'], sis: 0x7a2e1a, agac: 'kuru', yaprak: 0x2a1a1a, govde: 0x241a18, asfalt: '#35343c', hemi: [0xffb080, 0x502010], yogun: 180 },
};
// tur: tur sayısı; yag/diken/kaya/gok: tuzak sayıları; hiz: rakip hız çarpanı
const BOLUMLER = [
  { ad: 'Çiftlik Yolu', tema: 'cim',    sekil: [[-150,-90],[150,-90],[150,90],[-150,90]], r: 60, tur: 2, yag: 4, diken: 3, kaya: 0, gok: 0, hiz: 0.96 },
  { ad: 'Çam Ormanı',   tema: 'orman',  sekil: [[-160,-100],[160,-100],[160,20],[70,20],[70,110],[-160,110]], r: 50, tur: 3, yag: 4, diken: 4, kaya: 1, gok: 0, hiz: 0.98 },
  { ad: 'Sıcak Çöl',    tema: 'col',    sekil: [[-170,-100],[90,-100],[170,-30],[170,60],[60,110],[-40,40],[-110,110],[-170,60]], r: 50, tur: 3, yag: 3, diken: 5, kaya: 2, gok: 1, hiz: 1.00 },
  { ad: 'Buz Dağı',     tema: 'kar',    sekil: [[-160,-90],[160,-90],[170,40],[0,120],[-170,40]], r: 55, tur: 3, yag: 9, diken: 4, kaya: 2, gok: 0, hiz: 1.02 },
  { ad: 'Ateş Yanardağı', tema: 'volkan', sekil: [[-170,-60],[-80,-110],[120,-110],[170,-30],[120,40],[-10,40],[-30,110],[-170,110]], r: 45, tur: 3, yag: 4, diken: 5, kaya: 3, gok: 4, hiz: 1.04 },
];

/* v11b: pist = köşeli çokgen; köşeler yay ile yuvarlanır, kenarlar tam düz kalır. Başlangıç, ilk kenarın ortasında (düzlükte) */
function pistNoktalari(sekil, yr) {
  const mid = [(sekil[0][0] + sekil[1][0]) / 2, (sekil[0][1] + sekil[1][1]) / 2], poly = [mid, ...sekil.slice(1), sekil[0]], n = poly.length, cik = [];
  for (let i = 0; i < n; i++) {
    const P = poly[i], A = poly[(i + n - 1) % n], B = poly[(i + 1) % n];
    let u = [A[0] - P[0], A[1] - P[1]], v = [B[0] - P[0], B[1] - P[1]]; const lu = Math.hypot(...u), lv = Math.hypot(...v);
    u = [u[0] / lu, u[1] / lu]; v = [v[0] / lv, v[1] / lv];
    const s = [u[0] + v[0], u[1] + v[1]], ls = Math.hypot(...s);
    if (ls < 1e-6) { cik.push(P); continue; }
    const th = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    const d = Math.min(yr / Math.tan(th / 2), .48 * Math.min(lu, lv)), rr = d * Math.tan(th / 2), k = rr / Math.sin(th / 2);
    const T1 = [P[0] + u[0] * d, P[1] + u[1] * d], C = [P[0] + s[0] / ls * k, P[1] + s[1] / ls * k];
    const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]), a2 = Math.atan2(P[1] + v[1] * d - C[1], P[0] + v[0] * d - C[0]);
    const dl = ((a2 - a1 + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, m = Math.max(2, Math.floor(Math.abs(dl) * rr / 6));
    for (let j = 0; j <= m; j++) { const a = a1 + dl * j / m; cik.push([C[0] + Math.cos(a) * rr, C[1] + Math.sin(a) * rr]); }
  }
  const o = [];
  for (let i = 0; i < cik.length; i++) { const a = cik[i], b = cik[(i + 1) % cik.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.floor(l / 8)); for (let j = 0; j < m; j++) o.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); }
  return o;
}
let orn, teg, yan, ADIM, dunya = null, bolum = 0, TUR_SAYISI = 2;
const tehlikeler = [];
let rs = 1; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;   // sabit rastgele: PC ile telefon aynı sahneyi görür

function temizle(g) {
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
  });
}
function doku(ciz, w = 256, h = 256, tekrar = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  ciz(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (tekrar) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function seritYap(ic, dis, yukseklik, uzunlukOlcek) {
  const pos = [], uv = [], idx = [];
  let m = 0;
  for (let i = 0; i <= ORNEK; i++) {
    const k = i % ORNEK, p = orn[k], n = yan[k];
    pos.push(p.x + n.x * ic, yukseklik, p.z + n.y * ic, p.x + n.x * dis, yukseklik, p.z + n.y * dis);
    uv.push(0, m / uzunlukOlcek, 1, m / uzunlukOlcek);
    m += ADIM;
    if (i < ORNEK) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function pistedenUzakMi(x, z, m) {
  for (let i = 0; i < ORNEK; i += 2) { const dx = x - orn[i].x, dz = z - orn[i].z; if (dx * dx + dz * dz < m * m) return false; }
  return true;
}
const yerPos = (i, lat) => [orn[i].x + yan[i].x * lat, orn[i].z + yan[i].y * lat];

function bolumKur(no) {
  bolum = no; const L = BOLUMLER[no], T = TEMALAR[L.tema]; TUR_SAYISI = L.tur; rs = 7 + no * 131;
  if (dunya) { scene.remove(dunya); temizle(dunya); }
  tehlikeler.length = 0;
  dunya = new THREE.Group(); scene.add(dunya);
  // gökyüzü, sis, ışık
  { const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, T.sema[0]); gr.addColorStop(.55, T.sema[1]); gr.addColorStop(1, T.sema[2]); g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
    if (scene.background && scene.background.dispose) scene.background.dispose();
    scene.background = new THREE.CanvasTexture(c); scene.background.colorSpace = THREE.SRGBColorSpace;
    scene.fog = new THREE.Fog(T.sis, 120, 430); hemi.color.setHex(T.hemi[0]); hemi.groundColor.setHex(T.hemi[1]); }
  // pist şekli
  const nok = pistNoktalari(L.sekil, L.r).map((p) => new THREE.Vector3(p[0], 0, p[1]));   // v11b: düz yollar + yumuşak köşeler
  const egri = new THREE.CatmullRomCurve3(nok, true, 'centripetal');
  orn = egri.getSpacedPoints(ORNEK).slice(0, ORNEK);
  teg = orn.map((p, i) => { const b = orn[(i + 1) % ORNEK], a = orn[(i - 1 + ORNEK) % ORNEK]; return new THREE.Vector2(b.x - a.x, b.z - a.z).normalize(); });
  yan = teg.map((t) => new THREE.Vector2(t.y, -t.x));
  ADIM = egri.getLength() / ORNEK;
  // zemin
  const cim = doku((g, w, h) => {
    g.fillStyle = T.zemin; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.10)'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 5); }
  });
  cim.repeat.set(90, 90);
  const z = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: cim, roughness: 1 }));
  z.rotation.x = -Math.PI / 2; z.position.y = -0.05; z.receiveShadow = true; dunya.add(z);
  // yol
  const asfalt = doku((g, w, h) => {
    g.fillStyle = T.asfalt; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = '#f4f4f4'; g.fillRect(8, 0, 10, h); g.fillRect(w - 18, 0, 10, h);
    g.fillStyle = '#ffd93b'; g.fillRect(w / 2 - 5, 0, 10, h * 0.5);
  });
  const yol = new THREE.Mesh(seritYap(-GENIS / 2, GENIS / 2, 0.02, 32), new THREE.MeshStandardMaterial({ map: asfalt, roughness: .85, side: THREE.DoubleSide }));
  yol.receiveShadow = true; dunya.add(yol);
  const kerb = doku((g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e53935'; g.fillRect(0, i * h / 4, w, h / 4); } }, 32, 128);
  for (const [a, b] of [[-GENIS / 2 - 1.4, -GENIS / 2], [GENIS / 2, GENIS / 2 + 1.4]]) {
    const k = new THREE.Mesh(seritYap(a, b, 0.05, 5.6), new THREE.MeshStandardMaterial({ map: kerb, roughness: .7, side: THREE.DoubleSide }));
    k.receiveShadow = true; dunya.add(k);
  }
  const bc = doku((g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * w / 16, y * h / 4, w / 16, h / 4); } }, 256, 64, false);
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(GENIS, 3), new THREE.MeshStandardMaterial({ map: bc }));
  bs.position.set(orn[0].x, 0.07, orn[0].z); bs.rotation.set(0, Math.atan2(teg[0].x, teg[0].y) + Math.PI / 2, 0); bs.rotateX(-Math.PI / 2); dunya.add(bs);
  // ağaçlar
  const NA = T.yogun, gm = new THREE.MeshStandardMaterial({ color: T.govde, roughness: 1 }), ym = new THREE.MeshStandardMaterial({ color: T.yaprak, roughness: .9, emissive: L.tema === 'volkan' ? 0x331000 : 0x000000 });
  const gG = T.agac === 'kaktus' ? new THREE.CylinderGeometry(.55, .6, 4.4, 10) : T.agac === 'kuru' ? new THREE.CylinderGeometry(.15, .45, 4, 6) : new THREE.CylinderGeometry(.35, .5, 2, 6);
  const yG = T.agac === 'kaktus' ? new THREE.CylinderGeometry(.3, .3, 2.6, 8) : T.agac === 'kuru' ? new THREE.ConeGeometry(1.2, 1.6, 5) : new THREE.ConeGeometry(2.2, 5.5, 8);
  const G = new THREE.InstancedMesh(gG, T.agac === 'kaktus' ? ym : gm, NA), Y = new THREE.InstancedMesh(yG, ym, NA), m4 = new THREE.Matrix4(), qd = new THREE.Quaternion(), qz = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
  let n = 0;
  while (n < NA) {
    const s = (rnd() < .5 ? -1 : 1), d = 14 + rnd() * 90, ki = Math.floor(rnd() * ORNEK), x = orn[ki].x + yan[ki].x * s * d, zz = orn[ki].z + yan[ki].y * s * d;
    if (!pistedenUzakMi(x, zz, 13)) continue;
    const sc = .8 + rnd() * 1.1;
    if (T.agac === 'kaktus') { m4.compose(new THREE.Vector3(x, 2.2 * sc, zz), qd, new THREE.Vector3(sc, sc, sc)); G.setMatrixAt(n, m4); m4.compose(new THREE.Vector3(x, 2.6 * sc, zz), qz, new THREE.Vector3(sc, sc * 1.1, sc)); Y.setMatrixAt(n, m4); }
    else if (T.agac === 'kuru') { m4.compose(new THREE.Vector3(x, 2 * sc, zz), qd, new THREE.Vector3(sc, sc, sc)); G.setMatrixAt(n, m4); m4.compose(new THREE.Vector3(x, 4.4 * sc, zz), qd, new THREE.Vector3(sc, sc, sc)); Y.setMatrixAt(n, m4); }
    else { m4.compose(new THREE.Vector3(x, sc, zz), qd, new THREE.Vector3(sc, sc, sc)); G.setMatrixAt(n, m4); m4.compose(new THREE.Vector3(x, 4.4 * sc, zz), qd, new THREE.Vector3(sc, sc, sc)); Y.setMatrixAt(n, m4); }
    n++;
  }
  G.castShadow = Y.castShadow = true; dunya.add(G, Y);
  tuzakKur(L);
}

/* ===== Tuzaklar ===== */
function tuzakYerleri(sayi, bas, son) {   // eşit aralıklı, hafif kaymalı pist indeksleri
  const r = [], aralik = (son - bas) / Math.max(1, sayi);
  for (let k = 0; k < sayi; k++) r.push(Math.floor(bas + aralik * (k + .2 + rnd() * .6)) % ORNEK);
  return r;
}
function yagYap() {
  const g = new THREE.Group();
  const koyu = new THREE.MeshStandardMaterial({ color: 0x07070d, roughness: .04, metalness: .9, emissive: 0x120a26 });
  const parcalar = [[0, 0, 3.4, 1, 1.25], [1.9, .8, 2.0, 1, 1], [-1.9, -.6, 2.2, 1.1, .9], [.5, -2.2, 1.8, 1, 1], [-.8, 2.3, 1.7, 1, 1]];
  parcalar.forEach(([x, z, r, sx, sz], k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, .35, 32), koyu); m.position.set(x, .18 + k * .01, z); m.scale.set(sx, 1, sz); m.receiveShadow = true; g.add(m); });
  const halka = new THREE.Mesh(new THREE.RingGeometry(4.4, 5.2, 40), new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: .8, side: THREE.DoubleSide }));
  halka.rotation.x = -Math.PI / 2; halka.position.y = .12; g.add(halka);
  const parilti = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: .55 }));
  parilti.rotation.x = -Math.PI / 2; parilti.position.set(-.8, .4, .5); parilti.scale.set(1.3, .7, 1); g.add(parilti);
  g.userData = { halka, parilti }; return g;
}
function nitroYap() {   // v10: yolda hızlandıran parlak ok levhası
  const g = new THREE.Group();
  const taban = new THREE.Mesh(new THREE.PlaneGeometry(8, 9), new THREE.MeshBasicMaterial({ color: 0x0a4fd0, transparent: true, opacity: .8, side: THREE.DoubleSide }));
  taban.rotation.x = Math.PI / 2; taban.position.y = .1; g.add(taban);
  const sh = new THREE.Shape(); [[-2.6, -1], [0, .8], [2.6, -1], [2.6, -2.1], [0, -.3], [-2.6, -2.1]].forEach(([x, y], k) => k ? sh.lineTo(x, y) : sh.moveTo(x, y));
  const ok = [];
  for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0xfff23a, transparent: true, opacity: .9, side: THREE.DoubleSide }));
    m.rotation.x = Math.PI / 2; m.position.set(0, .16 + k * .01, -2.6 + k * 2.7); g.add(m); ok.push(m);
  }
  g.userData = { ok }; return g;
}
function dikenYap() {
  const g = new THREE.Group(), met = new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: .35, metalness: .7 }), uc = new THREE.MeshStandardMaterial({ color: 0xd0d4dc, roughness: .25, metalness: .8 });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), met));
  const N = 26;
  for (let k = 0; k < N; k++) {
    const y = 1 - (k / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = k * 2.399963, d = new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r);
    const c = new THREE.Mesh(new THREE.ConeGeometry(.24, .9, 8), uc); c.position.copy(d).multiplyScalar(1.3); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); g.add(c);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const kok = new THREE.Group(); g.position.y = 1.35; kok.add(g); kok.userData.top = g; return kok;
}
function kayaYap() {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), new THREE.MeshStandardMaterial({ color: 0x8b8378, roughness: .95, flatShading: true }));
  m.castShadow = true; m.position.y = 2.1; g.add(m); g.userData.top = m; return g;
}
function gokYap() {
  const g = new THREE.Group();
  const uyari = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.6, 40), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: .8, side: THREE.DoubleSide }));
  uyari.rotation.x = -Math.PI / 2; uyari.position.y = .15; g.add(uyari);
  const tas = new THREE.Group();
  tas.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshStandardMaterial({ color: 0x3a2418, emissive: 0xff5a00, emissiveIntensity: 1.3, roughness: .8, flatShading: true })));
  const kuy = new THREE.Mesh(new THREE.ConeGeometry(1.5, 9, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: .55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  kuy.position.set(0, 5.5, -2); kuy.rotation.x = -.45; tas.add(kuy);
  g.add(tas);
  const patla = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(patla);
  g.userData = { uyari, tas, patla }; return g;
}
function tuzakKur(L) {
  const ekle = (obj) => { tehlikeler.push(obj); dunya.add(obj.mesh); };
  tuzakYerleri(L.yag, 45, ORNEK - 25).forEach((i) => { const lat = (rnd() - .5) * 20, [x, z] = yerPos(i, lat), m = yagYap(); m.position.set(x, 0, z); m.rotation.y = rnd() * 6; ekle({ tip: 'yag', mesh: m, x, z, r: 4.4, statik: true }); });
  tuzakYerleri(L.diken, 50, ORNEK - 20).forEach((i) => { const lat = (rnd() - .5) * 26, [x, z] = yerPos(i, lat), m = dikenYap(); m.position.set(x, 0, z); ekle({ tip: 'diken', mesh: m, x, z, r: 2.1, statik: true }); });
  tuzakYerleri(L.kaya, 80, ORNEK - 40).forEach((i) => { const m = kayaYap(); ekle({ tip: 'kaya', mesh: m, i, faz: rnd() * 6, lat: 0, x: orn[i].x, z: orn[i].z, r: 2.9 }); });
  for (let k = 0; k < L.gok; k++) { const m = gokYap(); m.visible = true; ekle({ tip: 'gok', mesh: m, faz: 0, bekle: 3 + k * 2.2 + rnd() * 3, p: 0, x: 0, z: 0, y: 0, r: 5.6, vurdu: false }); }
  { // nitro: hiçbir tuzağa 50 birimden yakın olmasın (hemen önünde/arkasında değil)
    const aday = tuzakYerleri(24, 40, ORNEK - 20), secilen = [];
    for (const idx of aday) {
      if (secilen.length >= 4) break;
      const [x, z] = yerPos(idx, (rnd() - .5) * 14);
      if (tehlikeler.some((h) => h.tip !== 'gok' && Math.hypot(h.x - x, h.z - z) < 50)) continue;
      if (secilen.some((q) => Math.hypot(q.x - x, q.z - z) < 120)) continue;
      secilen.push({ idx, x, z });
    }
    secilen.forEach(({ idx, x, z }) => { const m = nitroYap(); m.position.set(x, 0, z); m.rotation.y = Math.atan2(teg[idx].x, teg[idx].y); ekle({ tip: 'nitro', mesh: m, x, z, r: 3.4, statik: true }); });
  }
  tehlikeler.forEach((h) => { if (h.tip === 'gok') gokGoster(h); });
}
function gokGoster(h) {
  const u = h.mesh.userData; // faz: 0 yok, 1 uyarı, 2 düşüş, 3 patlama
  u.uyari.visible = h.faz === 1 || h.faz === 2; u.tas.visible = h.faz === 2; u.patla.visible = h.faz === 3;
  h.mesh.position.set(h.x, 0, h.z);
  if (h.faz === 1) { u.uyari.material.opacity = .45 + .45 * Math.sin(h.p * 30); u.uyari.scale.setScalar(1); }
  if (h.faz === 2) { u.tas.position.set(-h.y * .5, h.y, -h.y * .5); u.tas.rotation.y += .2; u.uyari.material.opacity = .9; u.uyari.scale.setScalar(1 - h.p * .2); }
  if (h.faz === 3) { const s = 1.5 + h.p * 5.5; u.patla.scale.set(s, s * .8, s); u.patla.position.y = s * .5; u.patla.material.opacity = .85 * (1 - h.p); }
}
const kayaLat = (h, t) => 23 * Math.sin(t * .85 + h.faz);

/* ===== Hayvanlar (yer tutucu: kutu/küre; sonra hazır modellerle değişecek) ===== */
const malz = (renk, p = .7) => new THREE.MeshStandardMaterial({ color: renk, roughness: p });
function kure(r, renk, x, y, z, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), malz(renk)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m; }
function koni(r, h, renk, x, y, z, rx = 0, rz = 0) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), malz(renk)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; return m; }
function silindir(r, h, renk, x, y, z, rx = 0) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), malz(renk)); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; return m; }
function gozler(g, y, z, ayrik = .22, r = .09) { for (const s of [-1, 1]) { g.add(kure(r * 1.6, 0xffffff, s * ayrik, y, z)); g.add(kure(r, 0x111111, s * ayrik, y, z + r * 1.1)); } }

const HAY_AYAR = { 0: { boy: 3.0, don: 0 }, 2: { boy: 3.2, don: 0 }, 1: { boy: 2.6, don: 0 }, 3: { boy: 2.2, don: 0 } };   // boy: gövde uzunluğu, don: başı +z'ye çevirme açısı
const YENI_HAY = { 0: { yuk: 2.3, don: Math.PI / 2, alt: -.4 }, 1: { yuk: 2.6, don: 0, alt: -.4 }, 2: { yuk: 2.5, don: 0, alt: -.4 }, 3: { yuk: 2.4, don: 0, alt: -.4 } };   // yuk: boy (yükseklik), don: başı +z'ye çevirme, alt: koltuğa gömme
function hayvanYap(i) {
  const g = new THREE.Group();
  if (MODEL && MODEL.yeni && MODEL.yeni.hayvan[i]) {   // v8: Codex/Hunyuan modelleri
    const m = klonla(MODEL.yeni.hayvan[i]), a = YENI_HAY[i];
    const k = new THREE.Group(); k.add(m); k.rotation.y = a.don; k.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(k), o = a.yuk / (b.max.y - b.min.y);
    m.scale.setScalar(o); k.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(k); k.position.set(-(b3.max.x + b3.min.x) / 2, -b3.min.y + a.alt, -(b3.max.z + b3.min.z) / 2);
    g.add(k); return g;
  }
  if (MODEL && MODEL.hayvan[i]) {
    const m = MODEL.hayvan[i].clone(), b = m.geometry.boundingBox, a = HAY_AYAR[i];
    const o = a.boy / (b.max.z - b.min.z);
    m.scale.setScalar(o); m.position.set(-(b.max.x + b.min.x) / 2 * o, -b.min.y * o, -(b.max.z + b.min.z) / 2 * o);
    const k = new THREE.Group(); k.add(m); k.rotation.y = a.don; g.add(k);
    return g;
  }
  if (i === 0) { // domuz
    const P = 0xffb3c7;
    g.add(kure(.8, P, 0, .75, -.15, 1, .9, 1.15), kure(.55, P, 0, 1.35, .55), silindir(.28, .25, 0xff8fae, 0, 1.28, 1.06, Math.PI / 2));
    for (const s of [-1, 1]) { g.add(kure(.05, 0x6a2a3b, s * .1, 1.28, 1.2), koni(.2, .35, 0xff8fae, s * .38, 1.85, .45, 0, -s * .5)); }
    gozler(g, 1.5, .98, .22); g.add(kure(.16, P, 0, .85, -1.0));
  } else if (i === 1) { // hindi
    g.add(kure(.75, 0x8a5a2b, 0, .75, -.1, 1, .95, 1.2));
    const renkler = [0x6b3f1c, 0xb5651d, 0x8a5a2b, 0xd49a4a, 0x6b3f1c];
    renkler.forEach((c, k) => { const a = (k - 2) * .42, m = koni(.38, 1.5, c, Math.sin(a) * .9, 1.45 + Math.cos(a) * .35, -.75, -.5, -a); m.rotation.set(-.45, 0, -a * .9); g.add(m); });
    g.add(silindir(.15, .8, 0xd04a3b, 0, 1.45, .55, -.3), kure(.3, 0x9a5b2e, 0, 1.95, .8), koni(.1, .3, 0xffa500, 0, 1.92, 1.1, Math.PI / 2), kure(.1, 0xd02a2a, 0, 1.7, 1.02, .8, 1.6, .8));
    gozler(g, 2.02, 1.02, .16, .06);
  } else if (i === 2) { // öküz
    const K = 0x6b3a1e;
    g.add(kure(.85, K, 0, .8, -.2, 1, .95, 1.25), kure(.55, K, 0, 1.35, .6, 1, 1, 1.1), kure(.42, 0xf2b8a8, 0, 1.2, 1.1, 1.1, .8, .9), kure(.25, 0xf2f2f2, .2, 1.05, -.3, 1, 1, 1));
    for (const s of [-1, 1]) {
      g.add(koni(.1, .7, 0xf5f0dc, s * .55, 1.95, .5, 0, -s * 1.0), koni(.16, .3, K, s * .5, 1.55, .35, 0, -s * 1.5), kure(.05, 0x222222, s * .13, 1.2, 1.5));
    }
    gozler(g, 1.55, 1.05, .25, .08); g.add(kure(.12, 0x222222, 0, .85, -1.2));
  } else { // tavuk
    g.add(kure(.7, 0xffffff, 0, .75, -.1, 1, .95, 1.15), kure(.42, 0xffffff, 0, 1.45, .6), koni(.14, .4, 0xffa500, 0, 1.4, 1.1, Math.PI / 2));
    for (let k = 0; k < 3; k++) g.add(kure(.12, 0xe02424, 0, 1.9 + (k === 1 ? .08 : 0), .45 + k * .13));
    g.add(kure(.1, 0xe02424, 0, 1.15, 1.0, .8, 1.6, .8));
    for (const s of [-1, 1]) g.add(kure(.35, 0xf0f0f0, s * .62, .85, -.1, .35, .9, 1));
    g.add(koni(.4, 1.0, 0xf2f2f2, 0, 1.05, -1.0, -1.1, 0));
    gozler(g, 1.55, 1.0, .2, .07);
  }
  return g;
}
// v8: yeni araba tek kırmızı; 'scarlet' malzemesi ve 'striped' dokusunun tonunu pikselden döndür (ctx.filter iPhone'da yok)
const ARABA_TON = [5, 212, 52, 125];   // kırmızı, mavi, sarı, yeşil (derece)
const tonMat = {};
function tonluMalzeme(mat, renkNo) {
  const an = mat.name + renkNo; if (tonMat[an]) return tonMat[an];
  const im = mat.map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const cx = c.getContext('2d'); cx.drawImage(im, 0, 0);
  const d = cx.getImageData(0, 0, c.width, c.height), p = d.data, fark = ARABA_TON[renkNo % 4] - 5;
  for (let q = 0; q < p.length; q += 4) {
    const r = p[q] / 255, gg = p[q + 1] / 255, b = p[q + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dl = mx - mn;
    if (dl < .12) continue;   // beyaz/siyah/gri aynı kalsın
    let h = mx === r ? ((gg - b) / dl + 6) % 6 : mx === gg ? (b - r) / dl + 2 : (r - gg) / dl + 4;
    h = ((h * 60 + fark) % 360 + 360) % 360;
    const sa = dl / (1 - Math.abs(2 * l - 1)), ch = (1 - Math.abs(2 * l - 1)) * sa, x = ch * (1 - Math.abs((h / 60) % 2 - 1)), mm = l - ch / 2;
    const [r2, g2, b2] = h < 60 ? [ch, x, 0] : h < 120 ? [x, ch, 0] : h < 180 ? [0, ch, x] : h < 240 ? [0, x, ch] : h < 300 ? [x, 0, ch] : [ch, 0, x];
    p[q] = (r2 + mm) * 255; p[q + 1] = (g2 + mm) * 255; p[q + 2] = (b2 + mm) * 255;
  }
  cx.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = mat.map.flipY; t.colorSpace = mat.map.colorSpace; t.wrapS = mat.map.wrapS; t.wrapT = mat.map.wrapT;
  const m2 = mat.clone(); m2.map = t; return (tonMat[an] = m2);
}
const ARABA_AD = ['Klasik', 'Yarış', 'Gelecek'];
const RAKIP_ARABA = [0, 1, 2, 0];   // rakip arabaları sabit; yalnız oyuncunun arabası seçilir
const EK_AYAR = { 1: { ol: 2.3, y: .42, z: -.12 }, 2: { ol: 2.3, y: .42, z: -.1 } };   // v11: ek araba ölçeği ve hayvan koltuğu (model biriminde)
function arabaYap(renkNo, hayvanNo, modelNo = 0) {
  if (modelNo && MODEL && MODEL.yeni && MODEL.yeni.ek && MODEL.yeni.ek[modelNo]) {
    const g = new THREE.Group(), k = klonla(MODEL.yeni.ek[modelNo]), e = EK_AYAR[modelNo];
    k.scale.setScalar(e.ol); g.add(k);
    const sl = new THREE.Group(); sl.position.set(0, e.y * e.ol, e.z * e.ol); g.add(sl);
    g.userData = { slot: sl, hayvan: -1 };
    if (renkNo === 0) { const ok = okYap(); ok.position.y = 6.2; g.add(ok); g.userData.ok = ok; }
    hayvanKoy(g, hayvanNo);
    return g;
  }
  if (MODEL && MODEL.yeni) {
    const g = new THREE.Group(), k = klonla(MODEL.yeni.araba), OL = 1.5;
    k.traverse((n) => { if (n.isMesh && n.material && (n.material.name === 'scarlet' || n.material.name === 'striped')) n.material = tonluMalzeme(n.material, renkNo); });
    k.scale.setScalar(OL); g.add(k); g.updateMatrixWorld(true);
    let koltuk = null; k.traverse((n) => { if (n.name === 'Seat_cushion') koltuk = n; });
    const kb = new THREE.Box3().setFromObject(koltuk), kc = kb.getCenter(new THREE.Vector3());
    const sl = new THREE.Group(); sl.position.set(0, kb.max.y, kc.z); sl.scale.setScalar(1); g.add(sl);
    g.userData = { slot: sl, hayvan: -1 };
    if (renkNo === 0) { const ok = okYap(); ok.position.y = 6.2; g.add(ok); g.userData.ok = ok; }
    hayvanKoy(g, hayvanNo);
    return g;
  }
  if (MODEL) {
    const g = new THREE.Group(), k = MODEL.karts[renkNo % 4].clone(true);
    k.scale.setScalar(3.2); k.traverse((n) => { if (n.name === 'character') n.visible = false; }); g.add(k);
    const sl = new THREE.Group(); sl.position.set(0, 1.35, -.3); sl.scale.setScalar(1.8); g.add(sl);
    g.userData = { slot: sl, hayvan: -1 };
    if (renkNo === 0) { const ok = okYap(); ok.position.y = 6.2; g.add(ok); g.userData.ok = ok; }
    hayvanKoy(g, hayvanNo);
    return g;
  }
  const g = new THREE.Group(), R = ARABA_RENK[renkNo];
  const govde = new THREE.Mesh(new THREE.BoxGeometry(2.3, .7, 4.2), malz(R, .35)); govde.position.y = .6; govde.castShadow = true;
  const burun = new THREE.Mesh(new THREE.BoxGeometry(1.9, .5, 1.4), malz(R, .35)); burun.position.set(0, .55, 2.3); burun.castShadow = true;
  const koltuk = new THREE.Mesh(new THREE.BoxGeometry(1.7, .5, 1.3), malz(0x222222)); koltuk.position.set(0, 1.0, -.7);
  const kanat = new THREE.Mesh(new THREE.BoxGeometry(2.6, .15, .6), malz(0x222222)); kanat.position.set(0, 1.55, -2.2); kanat.castShadow = true;
  const ayak = [-1, 1].map((s) => { const a = new THREE.Mesh(new THREE.BoxGeometry(.12, .8, .4), malz(0x222222)); a.position.set(s * .9, 1.15, -2.2); return a; });
  g.add(govde, burun, koltuk, kanat, ...ayak);
  for (const [x, z, r] of [[-1.2, 1.5, .55], [1.2, 1.5, .55], [-1.25, -1.4, .65], [1.25, -1.4, .65]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .5, 20), malz(0x1a1a1a, .9)); t.rotation.z = Math.PI / 2; t.position.set(x, r, z); t.castShadow = true; g.add(t);
    const j = new THREE.Mesh(new THREE.CylinderGeometry(r * .55, r * .55, .52, 12), malz(0xdddddd, .3)); j.rotation.z = Math.PI / 2; j.position.set(x, r, z); g.add(j);
  }
  const sl = new THREE.Group(); sl.position.set(0, 1.15, -.55); sl.scale.setScalar(1.05); g.add(sl);
  g.userData = { slot: sl, hayvan: -1 };
  hayvanKoy(g, hayvanNo);
  return g;
}
function okYap() {
  const m = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xffd400 }));
  m.rotation.x = Math.PI; return m;
}
function hayvanKoy(araba, no) {
  const d = araba.userData; if (d.hayvan === no) return;
  d.slot.clear(); d.slot.add(hayvanYap(no)); d.hayvan = no;
}


/* ===== Parçacıklar (kıvılcım, ateş) ===== */
const parc = [], pg = new THREE.SphereGeometry(.2, 6, 4);
const pm = { sari: new THREE.MeshBasicMaterial({ color: 0xffe066 }), turuncu: new THREE.MeshBasicMaterial({ color: 0xff7a1a }), beyaz: new THREE.MeshBasicMaterial({ color: 0xffffff }) };
for (let i = 0; i < 120; i++) { const m = new THREE.Mesh(pg, pm.sari); m.visible = false; scene.add(m); parc.push({ m, vx: 0, vy: 0, vz: 0, omur: 0, omur0: 1 }); }
function parcik(x, z, tur, adet, guc = 1) {
  let k = 0;
  for (const p of parc) {
    if (p.omur > 0) continue;
    p.m.material = pm[tur] || pm.sari; p.m.position.set(x, 1.2, z);
    const a = Math.random() * 6.28, s = (4 + Math.random() * 9) * guc;
    p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s; p.vy = (4 + Math.random() * 9) * guc; p.omur = p.omur0 = .5 + Math.random() * .5; p.m.visible = true;
    if (++k >= adet) break;
  }
}
function parcGuncelle(dt) {
  for (const p of parc) {
    if (p.omur <= 0) continue;
    p.omur -= dt; p.vy -= 22 * dt; p.m.position.x += p.vx * dt; p.m.position.y = Math.max(.1, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
    p.m.scale.setScalar(Math.max(.05, p.omur / p.omur0)); if (p.omur <= 0) p.m.visible = false;
  }
}
const olay = [];                                    // PC izleyicisine gidecek patlama/kıvılcım olayları
function olayEkle(c, x, z) { olay.push([c, +x.toFixed(1), +z.toFixed(1)]); olayUygula(c, x, z); }
function olayUygula(c, x, z) { if (c === 'c') parcik(x, z, 'sari', 8); else if (c === 'f') parcik(x, z, 'turuncu', 40, 1.5); else if (c === 's') parcik(x, z, 'beyaz', 10); }

/* ===== Arabalar ===== */
const SON_DEGER = { baz: 46, ivme: 2.2, don: 3.2 };
const arabalar = [];
let ipucuZ = 0;
function ipucu(m) { const e = $('ipucu'); e.textContent = m; e.style.opacity = 1; clearTimeout(ipucuZ); ipucuZ = setTimeout(() => e.style.opacity = 0, 1100); }

function baslangicDiz(secilen) {
  arabalar.forEach((a) => { scene.remove(a.mesh); temizle(a.mesh); }); arabalar.length = 0;
  const hayv = [secilen, ...[0, 1, 2, 3].filter((x) => x !== secilen)];
  const geriler = [27, 6, 13, 20], yanlar = [0, -8, 8, -8];      // oyuncu en arkada: rakipler önde görünür
  for (let k = 0; k < 4; k++) {
    const i0 = (ORNEK - Math.round(geriler[k] / ADIM)) % ORNEK, p = orn[i0], n = yan[i0], t = teg[i0];
    const a = {
      k, oyuncu: k === 0, x: p.x + n.x * yanlar[k], z: p.z + n.y * yanlar[k], h: Math.atan2(t.x, t.y), v: 0, steer: 0, i: i0, tur: -1, yanal: 0,
      kx: 0, kz: 0, bit: 0, yavas: 0, sal: 0, spin: 0, sd: 1, bekle: {}, hayvan: hayv[k], mesh: arabaYap(k, hayv[k], k === 0 ? arabaSec : RAKIP_ARABA[k]),
      hizAI: 43 + Math.random() * 5, serit: (Math.random() - .5) * 18, sald: Math.random() < .8, saldT: 0,
    };
    a.mesh.position.set(a.x, 0, a.z); a.mesh.rotation.y = a.h; scene.add(a.mesh); arabalar.push(a);
  }
}
const norm = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

function yolaBak(a) {
  let en = a.i, ed = 1e9;
  for (let d = -25; d <= 25; d++) {
    const k = (a.i + d + ORNEK) % ORNEK, dx = a.x - orn[k].x, dz = a.z - orn[k].z, q = dx * dx + dz * dz;
    if (q < ed) { ed = q; en = k; }
  }
  if (a.i > ORNEK * .85 && en < ORNEK * .15) a.tur++;
  else if (a.i < ORNEK * .15 && en > ORNEK * .85) a.tur--;
  a.i = en;
  a.yanal = (a.x - orn[en].x) * yan[en].x + (a.z - orn[en].z) * yan[en].y;
}

/* ===== Durum ===== */
let durum = 'menu', secilen = 0, arabaSec = +(localStorage.getItem('hy_araba') || 0), bitenSayi = 0, T = 0;
const girdi = { sol: false, sag: false };
let acik = +(localStorage.getItem('hy_acik') || 1);

const ilerleme = (a) => a.tur * ORNEK + a.i;
function siraBul(a) { let s = 1; for (const b of arabalar) if (b !== a && ((b.bit && !a.bit) || (!b.bit && !a.bit && ilerleme(b) > ilerleme(a)) || (b.bit && a.bit && b.bit < a.bit))) s++; return s; }

function itme(a, nx, nz, g) { a.kx += nx * g; a.kz += nz * g; }
function vurus(a, h, hi, nx, nz) {
  const o = a.oyuncu;
  if (h.tip === 'nitro') { a.nitro = 1.7; a.v += 10; a.bekle[hi] = 3; olayEkle('s', a.x, a.z); if (o) { ipucu('NİTRO! 🚀'); sesNitro(); } return; }
  if (o) sesVur();
  if (h.tip === 'yag') { a.spin = 1.0; a.sd = Math.random() < .5 ? 1 : -1; a.yavas = 1.3; a.bekle[hi] = 2.5; if (o) ipucu('Kaydın! 🛢️'); }
  else if (h.tip === 'diken') { itme(a, nx, nz, 18); a.v *= .35; a.yavas = 1; a.sal = .5; a.bekle[hi] = 1.5; h.vur = .4; olayEkle('s', a.x, a.z); if (o) ipucu('Ay! Dikenli top!'); }
  else if (h.tip === 'kaya') { itme(a, nx, nz, 26); a.spin = .7; a.sd = nx > 0 ? 1 : -1; a.v *= .4; a.yavas = 1.4; a.sal = .5; a.bekle[hi] = 1.5; olayEkle('s', a.x, a.z); if (o) ipucu('Kaya çarptı!'); }
  else if (h.tip === 'gok') { itme(a, nx, nz, 30); a.spin = 1.0; a.sd = nx > 0 ? 1 : -1; a.v *= .4; a.yavas = 1.6; a.sal = .6; if (o) ipucu('Göktaşı! 🔥'); }
}
function tehlikeGuncelle(dt) {
  for (const h of tehlikeler) {
    if (h.tip === 'nitro') { h.mesh.userData.ok.forEach((m, k) => { m.material.opacity = .35 + .6 * Math.max(0, Math.sin(T * 9 - k * 1.3)); }); }
    else if (h.tip === 'yag') { const u = h.mesh.userData; u.halka.material.opacity = .55 + .35 * Math.sin(T * 5 + h.x); u.parilti.position.x = -.8 + Math.sin(T * 1.5 + h.z) * .9; }
    else if (h.tip === 'kaya') { h.lat = kayaLat(h, T); kayaKoy(h); }
    else if (h.tip === 'diken') { const u = h.mesh.userData.top; u.rotation.y += dt * 1.5; if (h.vur > 0) { h.vur -= dt; u.position.y = 1.35 + Math.sin((1 - h.vur / .4) * Math.PI) * 1.2; } else u.position.y = 1.35; }
    else if (h.tip === 'gok') {
      if (h.faz === 0) { h.bekle -= dt; if (h.bekle <= 0 && durum === 'yaris') gokBasla(h); }
      else if (h.faz === 1) { h.t += dt; h.p = h.t / 1.3; if (h.p >= 1) { h.faz = 2; h.t = 0; h.p = 0; } }
      else if (h.faz === 2) { h.t += dt; h.p = h.t / .5; h.y = 70 * (1 - h.p); if (h.p >= 1) { h.faz = 3; h.t = 0; h.p = 0; h.vurdu = false; } }
      else if (h.faz === 3) {
        if (!h.vurdu) { h.vurdu = true; olayEkle('f', h.x, h.z); for (const a of arabalar) { const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz); if (d < h.r) vurus(a, h, -1, dx / (d || 1), dz / (d || 1)); } }
        h.t += dt; h.p = h.t / .6; if (h.p >= 1) { h.faz = 0; h.bekle = 4 + Math.random() * 4; }
      }
      gokGoster(h);
    }
  }
}
function gokBasla(h) {
  const a = Math.random() < .55 ? arabalar[0] : arabalar[Math.floor(Math.random() * 4)];
  const tx = a.x + Math.sin(a.h) * a.v * 1.8, tz = a.z + Math.cos(a.h) * a.v * 1.8;
  let en = 0, ed = 1e9; for (let k = 0; k < ORNEK; k++) { const dx = tx - orn[k].x, dz = tz - orn[k].z, q = dx * dx + dz * dz; if (q < ed) { ed = q; en = k; } }
  const [x, z] = yerPos(en, Math.max(-6, Math.min(6, (tx - orn[en].x) * yan[en].x + (tz - orn[en].z) * yan[en].y)));
  h.x = x; h.z = z; h.faz = 1; h.t = 0; h.p = 0; h.y = 70;
}
function kayaKoy(h) { const [x, z] = yerPos(h.i, h.lat); h.x = x; h.z = z; h.mesh.position.set(x, 0, z); h.mesh.userData.top.rotation.z = -h.lat * .6; h.mesh.userData.top.rotation.x = h.lat * .25; }

function aiHedef(a) {
  const n0 = (a.i + 16) % ORNEK;
  let tx = orn[n0].x + yan[n0].x * a.serit, tz = orn[n0].z + yan[n0].y * a.serit;
  a.saldT -= 1 / 60; if (a.saldT <= 0) { a.saldT = 2 + Math.random() * 3; a.sald = Math.random() < .8; }
  if (a.sald && durum === 'yaris' && a.spin <= 0 && Math.abs(a.yanal) < GENIS / 2 - 1.5) {     // yakındaki yarışçıya yan vur: kavga!
    let en = null, ed = 15 * 15;
    for (const b of arabalar) {
      if (b === a) continue;
      const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz, ileri = dx * Math.sin(a.h) + dz * Math.cos(a.h);
      if (q < ed && ileri > -5) { ed = q; en = b; }
    }
    if (en) { tx = en.x + Math.sin(en.h) * en.v * .12; tz = en.z + Math.cos(en.h) * en.v * .12; }
  }
  return [tx, tz];
}

function guncelle(dt) {
  const oyuncu = arabalar[0], L = BOLUMLER[bolum];
  tehlikeGuncelle(dt);
  for (const a of arabalar) {
    if (a.spin > 0) { a.spin -= dt; a.h += a.sd * dt * 9; a.steer = 0; }
    else if (a.oyuncu) a.steer += (((girdi.sol ? 1 : 0) - (girdi.sag ? 1 : 0)) - a.steer) * Math.min(1, dt * 6);
    else { const [tx, tz] = aiHedef(a); a.steer = Math.max(-1, Math.min(1, norm(Math.atan2(tx - a.x, tz - a.z) - a.h) * 2.2)); }
    const kosu = durum === 'yaris' || durum === 'bitti';
    let tavan = kosu ? SON_DEGER.baz : 0;
    if (!a.oyuncu) {
      tavan = kosu ? a.hizAI * L.hiz : 0;
      const fark = ilerleme(oyuncu) - ilerleme(a);                   // yakın tut: ayrılan rakip yavaşlar, geride kalan yetişir
      tavan *= fark > 25 ? 1.17 : fark < -55 ? .86 : 1;
    }
    if (a.nitro > 0) { a.nitro -= dt; tavan *= 1.4; }
    if (a.bit && a.oyuncu) tavan = 24;
    if (Math.abs(a.yanal) > GENIS / 2) tavan *= .8;
    for (const k in a.bekle) if (a.bekle[k] > 0) a.bekle[k] -= dt;
    if (a.yavas > 0) { tavan *= .5; a.yavas -= dt; }
    a.v += (tavan - a.v) * Math.min(1, dt * SON_DEGER.ivme);
    a.h += a.steer * SON_DEGER.don * dt * (.35 + .65 * Math.min(1, a.v / 18));
    if (a.oyuncu && a.spin <= 0 && kosu) {   // v11 yol yardımı: basmayınca araba yolu kendisi izler, basınca hafif yardım eder
      const j = (a.i + 8) % ORNEK, pk = Math.max(-1, Math.min(1, a.yanal / (GENIS / 2))) * .5, ta = Math.atan2(teg[j].x - yan[j].x * pk, teg[j].y - yan[j].y * pk), gir = (girdi.sol ? 1 : 0) - (girdi.sag ? 1 : 0);
      a.h += norm(ta - a.h) * dt * (gir ? .6 : 2.6);
    }
    a.x += Math.sin(a.h) * a.v * dt + a.kx * dt; a.z += Math.cos(a.h) * a.v * dt + a.kz * dt;
    a.kx *= Math.max(0, 1 - dt * 5); a.kz *= Math.max(0, 1 - dt * 5);
    yolaBak(a);
    const sinir = GENIS / 2 + 4;
    if (Math.abs(a.yanal) > sinir) {
      const it = (Math.abs(a.yanal) - sinir) * Math.sign(a.yanal);
      a.x -= yan[a.i].x * it; a.z -= yan[a.i].y * it; a.v *= .96;
      a.h += norm(Math.atan2(teg[a.i].x, teg[a.i].y) - a.h) * Math.min(1, dt * 3);
    }
    // tuzaklar
    tehlikeler.forEach((h, hi) => {
      if (h.tip === 'gok' || a.bekle[hi] > 0) return;
      const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz), R = h.tip === 'yag' ? h.r : h.r + 1.2;
      if (d < R) vurus(a, h, hi, dx / (d || 1), dz / (d || 1));
    });
    if (!a.bit && a.tur >= TUR_SAYISI) { a.bit = performance.now(); bitenSayi++; if (a.oyuncu) bitir(); }
  }
  // araba-araba çarpışması
  for (let p = 0; p < arabalar.length; p++) for (let q = p + 1; q < arabalar.length; q++) {
    const A = arabalar[p], B = arabalar[q], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), R = 2.5;
    if (d < R * 2 && d > 0.001) {
      const nx = dx / d, nz = dz / d, it = (R * 2 - d) / 2;
      A.x -= nx * it; A.z -= nz * it; B.x += nx * it; B.z += nz * it;
      const goreli = (A.v * Math.sin(A.h) - B.v * Math.sin(B.h)) * nx + (A.v * Math.cos(A.h) - B.v * Math.cos(B.h)) * nz;
      const g = Math.max(8, Math.min(24, Math.abs(goreli) * .9));
      itme(A, -nx, -nz, g); itme(B, nx, nz, g); A.v *= .9; B.v *= .9; A.sal = B.sal = .4;
      if (Math.abs(goreli) > 6 && (A.sal < .5)) { if (Math.abs(goreli) > 14 && Math.random() < .5) { const s = Math.random() < .5 ? A : B; if (s.spin <= 0) { s.spin = .45; s.sd = Math.random() < .5 ? 1 : -1; } } olayEkle('c', (A.x + B.x) / 2, (A.z + B.z) / 2); if (A.oyuncu || B.oyuncu) sesCarp(); }
    }
  }
}
function gorselGuncelle(dt, t) {
  for (const a of arabalar) {
    a.mesh.position.set(a.x, 0, a.z); a.mesh.rotation.y = a.h;
    if (a.mesh.userData.ok) { a.mesh.userData.ok.position.y = 6.2 + Math.sin(t * 5) * .4; a.mesh.userData.ok.rotation.y = t * 2; }
    a.mesh.rotation.z = -a.steer * Math.min(1, a.v / 40) * .09;
    const zip = Math.sin(t * 22 + a.k) * Math.min(1, a.v / 46) * .03 + (a.sal > 0 ? Math.sin(t * 60) * .12 * a.sal / .4 : 0);
    a.mesh.position.y = Math.abs(zip) * 2; a.sal = Math.max(0, a.sal - dt);
  }
}
function kameraGuncelle(dt, h) {
  const o = arabalar[0], f = new THREE.Vector3(Math.sin(o.h), 0, Math.cos(o.h));
  const arka = kamera.aspect < 1 ? 10 : 8, yuk = kamera.aspect < 1 ? 8.8 : 6.8;   // v9: daha dik
  const hedef = new THREE.Vector3(o.x - f.x * arka, yuk, o.z - f.z * arka);
  kamera.position.lerp(hedef, h ? 1 : Math.min(1, dt * 5.5));
  kamera.lookAt(o.x + f.x * 6, 0.8, o.z + f.z * 6);
  kamera.fov += ((kamera.aspect < 1 ? 78 : 62) + o.v * .3 - kamera.fov) * Math.min(1, dt * 3); kamera.updateProjectionMatrix();
  gunes.position.set(o.x + 60, 90, o.z + 40); gunes.target.position.set(o.x, 0, o.z);
}

/* ===== Arayüz ===== */
function hayvanDugmeleri() {
  const kap = $('hayvanlar'); kap.innerHTML = '';
  HAYVANLAR.forEach((h, i) => {
    const b = document.createElement('div'); b.className = 'hayvan' + (i === secilen ? ' sec' : ''); b.textContent = h.sim; b.title = h.ad;
    b.onclick = () => { secilen = i; hayvanDugmeleri(); if (arabalar[0]) degistirHayvan(i); }; kap.appendChild(b);
  });
  const k2 = $('hayvanSec'); k2.innerHTML = '';
  HAYVANLAR.forEach((h, i) => {
    const b = document.createElement('button'); b.className = i === secilen ? 'sec' : ''; b.textContent = h.sim;
    b.onclick = () => { secilen = i; hayvanDugmeleri(); if (arabalar[0]) degistirHayvan(i); }; k2.appendChild(b);
  });
}
/* v11b: araba seçim menüsü (ayrı ekran, resimli kartlar) */
const onizle = {};
function onizleYap(no) {
  if (onizle[no]) return onizle[no];
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(260, 160); r.setPixelRatio(1);
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(3, 6, 4); s.add(d);
  const m = klonla(no === 0 ? MODEL.yeni.araba : MODEL.yeni.ek[no]), b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), u = 3.2 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
  m.scale.setScalar(u); m.position.set(-c.x * u, -b.min.y * u, -c.z * u); const g = new THREE.Group(); g.add(m); g.rotation.y = 2.4; s.add(g);
  const k = new THREE.PerspectiveCamera(32, 260 / 160, .1, 50); k.position.set(0, 3.2, 5.6); k.lookAt(0, .45, 0);
  r.render(s, k); const url = r.domElement.toDataURL('image/png'); r.dispose(); return (onizle[no] = url);
}
const arabaVar = (i) => i === 0 || (MODEL && MODEL.yeni && MODEL.yeni.ek && MODEL.yeni.ek[i]);
function arabaDugmeleri() {
  const ac = $('arabaAc'); if (!ac || !MODEL || !MODEL.yeni) return;
  ac.style.display = ''; ac.innerHTML = '<img src="' + onizleYap(arabaSec) + '"><span>🏎️ Araba: <b>' + ARABA_AD[arabaSec] + '</b><br>değiştirmek için dokun</span>';
  ac.onclick = arabaMenuAc;
}
function arabaMenuAc() {
  const m = $('arabaMenu'), kap = $('arabaKartlar'); kap.innerHTML = '';
  ARABA_AD.forEach((ad, i) => {
    if (!arabaVar(i)) return;
    const k = document.createElement('div'); k.className = 'kart' + (i === arabaSec ? ' sec' : '');
    k.innerHTML = '<img src="' + onizleYap(i) + '"><b>' + ad + '</b><em>' + (i === arabaSec ? '✔ SEÇİLDİ' : 'Seç') + '</em>';
    k.onclick = () => { arabaSec = i; localStorage.setItem('hy_araba', i); baslangicDiz(secilen); arabaMenuAc(); arabaDugmeleri(); };
    kap.appendChild(k);
  });
  m.style.display = 'flex'; $('arabaTamam').onclick = () => { m.style.display = 'none'; };
}
function degistirHayvan(i) {
  const o = arabalar[0], eski = o.hayvan, diger = arabalar.find((a, k) => k && a.hayvan === i);
  o.hayvan = i; hayvanKoy(o.mesh, i); if (diger) { diger.hayvan = eski; hayvanKoy(diger.mesh, eski); }
}
function bolumDugmeleri() {
  const kap = $('bolumler'); kap.innerHTML = '';
  BOLUMLER.forEach((b, i) => {
    const d = document.createElement('div'); d.className = 'bolum' + (i === bolum ? ' sec' : '') + (i >= acik ? ' kilit' : ''); d.textContent = i < acik ? (i + 1) : '🔒'; d.title = b.ad;
    d.onclick = () => { if (i < acik) { bolumKur(i); baslangicDiz(secilen); kameraGuncelle(1, true); bolumDugmeleri(); $('bolumAd').textContent = b.ad; } }; kap.appendChild(d);
  });
  $('bolumAd').textContent = BOLUMLER[bolum].ad;
}
function sayim() {
  durum = 'sayim'; bip(440, .18, 'square', .14); $('buyuk').style.color = '#fff'; $('buyuk').style.fontSize = ''; $('buyuk').textContent = '3';
  const ad = ['3', '2', '1', 'HADİ!']; let k = 0;
  const z = setInterval(() => {
    k++; $('buyuk').textContent = ad[k]; bip(k === 3 ? 880 : 440, k === 3 ? .45 : .18, 'square', .14); $('buyuk').style.color = k === 3 ? '#7dff6b' : '#fff';
    if (k === 3) { durum = 'yaris'; setTimeout(() => { if (durum === 'yaris') $('buyuk').textContent = ''; }, 900); clearInterval(z); }
  }, 900);
}
function bitir() {
  const s = siraBul(arabalar[0]), gecti = s <= 3, son = bolum >= BOLUMLER.length - 1;
  $('buyuk').style.color = '#ffd93b'; $('buyuk').style.fontSize = 'clamp(36px,9vw,90px)';
  const yildiz = gecti ? '⭐'.repeat(4 - s) : '';
  const dugme = (id, yazi) => `<button class="dugme" style="pointer-events:auto;font-size:28px;margin:8px 6px 0" id="${id}">${yazi}</button>`;
  if (gecti) { acik = Math.max(acik, Math.min(BOLUMLER.length, bolum + 2)); localStorage.setItem('hy_acik', acik); }
  $('buyuk').innerHTML = (s === 1 ? '🏆 BİRİNCİ!' : s + '. oldun') + '<br>' + yildiz + '<br>' + (gecti ? (son ? '🎉 ŞAMPİYON! 🎉<br>' : 'Bölüm geçildi!<br>') : 'Biraz daha hızlı!<br>')
    + (gecti && !son ? dugme('sonraki', 'Sonraki bölüm ▶') : '') + dugme('tekrar', 'Tekrar');
  if ($('sonraki')) $('sonraki').onclick = () => { bolum++; $('buyuk').innerHTML = ''; yeniYaris(); };
  $('tekrar').onclick = () => { $('buyuk').innerHTML = ''; yeniYaris(); };
  durum = 'bitti'; sesKazan(gecti);
}
function yeniYaris() {
  bolumKur(bolum); baslangicDiz(secilen); bitenSayi = 0; kamera.position.set(0, 20, 0); kameraGuncelle(1, true); sayim();
}

/* ===== Girdi ===== */
const tus = (e, d) => { if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') girdi.sol = d; if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') girdi.sag = d; };
addEventListener('keydown', (e) => tus(e, true)); addEventListener('keyup', (e) => tus(e, false));
function dokunma(el, ad) {
  const ac = (e) => { e.preventDefault(); girdi[ad] = true; el.classList.add('bas'); }, kapa = (e) => { e.preventDefault(); girdi[ad] = false; el.classList.remove('bas'); };
  el.addEventListener('pointerdown', ac); el.addEventListener('pointerup', kapa); el.addEventListener('pointerleave', kapa); el.addEventListener('pointercancel', kapa);
}
/* ===== Sesler (v9: dosyasız, tarayıcıda üretilir) ===== */
const SES = { c: null, m: null, mg: null };
function sesAc() {
  try {
    if (!SES.c) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; SES.c = new C();
      SES.m = SES.c.createOscillator(); SES.m.type = 'sawtooth'; SES.mg = SES.c.createGain(); SES.mg.gain.value = 0;
      const f = SES.c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; SES.m.connect(f); f.connect(SES.mg); SES.mg.connect(SES.c.destination); SES.m.start();
    }
    if (SES.c.state === 'suspended') SES.c.resume();
  } catch (e) {}
}
function bip(fr, sure = .15, tip = 'square', ses = .12, gecik = 0, fr2 = 0) {
  if (!SES.c) return;
  try {
    const t = SES.c.currentTime + gecik, o = SES.c.createOscillator(), g = SES.c.createGain();
    o.type = tip; o.frequency.setValueAtTime(fr, t); if (fr2) o.frequency.exponentialRampToValueAtTime(fr2, t + sure);
    g.gain.setValueAtTime(ses, t); g.gain.exponentialRampToValueAtTime(.001, t + sure); o.connect(g); g.connect(SES.c.destination); o.start(t); o.stop(t + sure + .02);
  } catch (e) {}
}
function motorSesi(v, acik) {
  if (!SES.c || !SES.m) return;
  const t = SES.c.currentTime; SES.m.frequency.setTargetAtTime(55 + Math.max(0, v) * 2.6, t, .08); SES.mg.gain.setTargetAtTime(acik ? .05 : 0, t, .1);
}
const sesNitro = () => { bip(300, .5, 'sawtooth', .14, 0, 1200); }, sesVur = () => { bip(260, .3, 'sawtooth', .16, 0, 70); }, sesCarp = () => { bip(150, .12, 'square', .14, 0, 80); };
function sesKazan(iyi) { (iyi ? [523, 659, 784, 1047] : [392, 330]).forEach((f, i) => bip(f, .22, 'triangle', .16, i * .16)); }
function selamVer() {
  sesAc();
  try {
    const k = new SpeechSynthesisUtterance('Giray, hoş geldin!'); k.lang = 'tr-TR'; k.rate = .95; k.pitch = 1.1;
    const t = speechSynthesis.getVoices().find((v) => /^tr/i.test(v.lang)); if (t) k.voice = t;
    speechSynthesis.cancel(); speechSynthesis.speak(k);
  } catch (e) {}
}
function yarisEkrani() { $('menu').style.display = 'none'; $('ust').style.display = 'flex'; $('hayvanSec').style.display = 'flex'; $('dok').style.display = MOBIL ? 'block' : 'none'; }

/* ===== Eş zamanlı izleme ===== */
let gonderSon = 0, izleVeri = null, gonderKapali = false; // site kopyası: canlı izleme sunucusu yoksa gönderme kapanır
function gonder(t) {
  if (IZLE || gonderKapali || t - gonderSon < 50) return; gonderSon = t;
  const dyn = tehlikeler.filter((h) => !h.statik).map((h) => h.tip === 'kaya' ? ['k', +h.lat.toFixed(2)] : ['g', h.faz, +h.x.toFixed(1), +h.z.toFixed(1), +h.y.toFixed(1), +h.p.toFixed(2)]);
  const d = { d: arabalar.map((a) => [+a.x.toFixed(2), +a.z.toFixed(2), +a.h.toFixed(3), a.hayvan, a.k, +a.v.toFixed(1), +a.steer.toFixed(2)]), tur: Math.max(1, Math.min(TUR_SAYISI, arabalar[0].tur + 1)), tt: TUR_SAYISI, sira: siraBul(arabalar[0]), durum, yaz: $('buyuk').textContent, lv: bolum, h: dyn, e: olay.splice(0) };
  fetch('/durum', { method: 'POST', body: JSON.stringify(d), keepalive: true }).then((r) => { if (!r.ok) gonderKapali = true; }).catch(() => { gonderKapali = true; });
}
function izleBaslat() {
  $('menu').style.display = 'none'; $('ust').style.display = 'flex'; $('bag').style.display = 'block'; $('bag').textContent = 'Telefon bekleniyor…';
  bolumKur(0); baslangicDiz(0);
  const es = new EventSource('/akis');
  es.onmessage = (e) => {
    const v = JSON.parse(e.data); izleVeri = v; $('bag').textContent = 'Canlı izleme ✓';
    if (v.lv !== bolum) { bolumKur(v.lv); baslangicDiz(0); }
    v.d.forEach((r, i) => { const a = arabalar[i]; if (!a) return; a.hx = r[0]; a.hz = r[1]; a.hh = r[2]; a.v = r[5]; a.steer = r[6]; if (a.hayvan !== r[3]) { a.hayvan = r[3]; hayvanKoy(a.mesh, r[3]); } });
    const dyn = tehlikeler.filter((h) => !h.statik);
    (v.h || []).forEach((r, i) => {
      const h = dyn[i]; if (!h) return;
      if (r[0] === 'k') { h.lat = r[1]; kayaKoy(h); } else { h.faz = r[1]; h.x = r[2]; h.z = r[3]; h.y = r[4]; h.p = r[5]; gokGoster(h); }
    });
    (v.e || []).forEach((o) => olayUygula(o[0], o[1], o[2]));
    $('tur').textContent = 'Tur ' + v.tur + '/' + v.tt; $('sira').textContent = v.sira + '.'; $('buyuk').textContent = v.yaz || '';
  };
  es.onerror = () => { $('bag').textContent = 'Bağlantı bekleniyor…'; };
}

/* ===== Döngü ===== */
let onceki = performance.now();
function dongu(t) {
  requestAnimationFrame(dongu);
  const dt = Math.min(.05, (t - onceki) / 1000); onceki = t; T = t / 1000;
  if (IZLE) {
    for (const a of arabalar) if (a.hx !== undefined) { const k = Math.min(1, dt * 14); a.x += (a.hx - a.x) * k; a.z += (a.hz - a.z) * k; a.h += norm(a.hh - a.h) * k; }
    for (const h of tehlikeler) if (h.tip === 'diken') { h.mesh.userData.top.rotation.y += dt * 1.5; }
    gorselGuncelle(dt, T); if (arabalar[0]) kameraGuncelle(dt, !izleVeri);
  } else if (arabalar.length) {
    if (durum !== 'menu') guncelle(dt); else tehlikeGuncelle(0);
    gorselGuncelle(dt, T); kameraGuncelle(dt, false); motorSesi(arabalar[0].v, durum === 'yaris');
    $('tur').textContent = 'Tur ' + Math.max(1, Math.min(TUR_SAYISI, arabalar[0].tur + 1)) + '/' + TUR_SAYISI; $('sira').textContent = siraBul(arabalar[0]) + '.';
    gonder(t);
  }
  parcGuncelle(dt);
  renderer.render(scene, kamera);
}

hayvanDugmeleri(); arabaDugmeleri();
if (IZLE) izleBaslat();
else {
  bolumKur(0); baslangicDiz(secilen); kameraGuncelle(1, true); bolumDugmeleri();
  $('basla').onclick = () => { selamVer(); yarisEkrani(); yeniYaris(); };
  dokunma($('sol'), 'sol'); dokunma($('sag'), 'sag');
}
requestAnimationFrame(dongu);
window.__oyun = { arabalar, girdi, get orn() { return orn; }, norm, tehlikeler, get durum() { return durum; }, get bolum() { return bolum; }, set bolum(v) { bolum = v; }, BOLUMLER };
