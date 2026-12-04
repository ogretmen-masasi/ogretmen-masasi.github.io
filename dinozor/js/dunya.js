// Dünya: çizici, kamera, ışık, gökyüzü, zemin, kenar süsleri
import * as THREE from 'three';
import { SERIT_X, yumusat } from './ayar.js';
import * as parc from './parcacik.js';

export const dunya = {};
const YOL_GENIS = 9.6;
// Bölüm görünüşleri (v5 orman, v6 çöl).
const GORUNUS = {
  volkan: { gok: ['#2b1650', '#8e3a74', '#ff7a45', '#ffb061'], sis: 0x7a3b5e, sisYakin: 45, sisUzak: 135, hemi: [0xffd3b0, 0x6a3a6a, 2.1], gunes: [0xffe0c0, 2.4],
            dis: 0x3a2538, disPatron: 0x5a3d52, resim: 'resim/volkan.webp', taban: 0x5a3d52, halka: 0xff7a1a },
  orman:  { gok: ['#2a9fd0', '#6fd0e6', '#bdeed2', '#e6f8c6'], sis: 0xa6dcc0, sisYakin: 42, sisUzak: 130, hemi: [0xfff6dc, 0x3f6e3a, 2.3], gunes: [0xfff0c8, 2.7],
            dis: 0x4e8f3a, disPatron: 0x5c9c46, resim: 'resim/orman.webp', taban: 0x6a9a4a, halka: 0xffe14d },
  // çöl (v6): kanyon gökyüzü (üstte koyu turuncu, ufukta sarı), sıcak kum sisi; patronda zemin koyulaşır (parçacıklar görünsün)
  col:    { gok: ['#c2552e', '#ec8a3e', '#ffc46a', '#ffe3a6'], sis: 0xf2c48c, sisYakin: 44, sisUzak: 132, hemi: [0xfff0d0, 0x9a5a3a, 2.2], gunes: [0xffe6b8, 2.6],
            dis: 0xd99a5a, disPatron: 0x8a4a2e, resim: 'resim/col.webp', taban: 0xc8864a, halka: 0xffd24d },
};
let aktifG = 'volkan';
export const gorunusAdi = () => aktifG;
let props = [], kamHedef = { x: 0, y: 6, z: 12, bx: 0, by: 1, bz: -8, fov: 55 }, kamSimdi = null;
let sarsinti = 0, fovEk = 0, geriEk = 0;
export const kam = { yarimGenislik: 3.5, mod: 'kosu', D: 10, noktalar: null };

function gokTexture(r) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, r[0]); gr.addColorStop(0.45, r[1]); gr.addColorStop(0.8, r[2]); gr.addColorStop(1, r[3]);
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function yolTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#5a3d52'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(30,15,35,0.25)' : 'rgba(150,110,130,0.14)'; const s = 4 + Math.random() * 16; g.fillRect(Math.random() * 256, Math.random() * 256, s, s * 0.7); }
  g.strokeStyle = 'rgba(25,10,30,0.5)'; g.lineWidth = 2;
  for (let i = 0; i < 9; i++) { g.beginPath(); let x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  // şerit çizgileri (kesikli)
  g.fillStyle = 'rgba(255,200,150,0.35)';
  for (const f of [0.5 - 1.1 / YOL_GENIS, 0.5 + 1.1 / YOL_GENIS]) for (let y = 0; y < 256; y += 64) g.fillRect(f * 256 - 2, y, 4, 32);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function ormanYolTexture() {   // toprak patika: çakıl, yaprak, kenarda çimen
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#b08455'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 300; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(90,55,30,0.22)' : 'rgba(235,200,150,0.2)'; const s = 3 + Math.random() * 12; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, s, s * 0.6, Math.random() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = '#d8c3a0'; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 2.5, 0, 7); g.fill(); }   // çakıl
  for (let i = 0; i < 14; i++) { g.fillStyle = ['#e8a33a', '#7cb342', '#d4692a'][i % 3]; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 5, 2.5, Math.random() * 3, 0, 7); g.fill(); }   // yaprak
  for (const kx of [0, 256]) for (let i = 0; i < 60; i++) { g.strokeStyle = Math.random() < 0.5 ? '#4e8f3a' : '#6fb04a'; g.lineWidth = 2; const y = Math.random() * 256, x = kx + (kx ? -1 : 1) * Math.random() * 14; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (kx ? -1 : 1) * (4 + Math.random() * 8), y - 6 - Math.random() * 8); g.stroke(); }
  g.fillStyle = 'rgba(255,250,225,0.45)';
  for (const f of [0.5 - 1.1 / YOL_GENIS, 0.5 + 1.1 / YOL_GENIS]) for (let y = 0; y < 256; y += 64) g.fillRect(f * 256 - 2, y, 4, 32);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function colYolTexture() {   // kum yolu: dalga izleri, çakıl, kenarda koyu kum
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#e8b878'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(170,100,50,0.16)' : 'rgba(255,235,190,0.22)'; const s = 3 + Math.random() * 12; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, s, s * 0.5, 0, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(180,110,55,0.35)'; g.lineWidth = 2;
  for (let y = 10; y < 256; y += 22) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + Math.sin(x / 20 + y) * 3); g.stroke(); }   // rüzgâr izi
  for (let i = 0; i < 30; i++) { g.fillStyle = '#b8743e'; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1.2 + Math.random() * 2, 0, 7); g.fill(); }
  for (const kx of [0, 256]) { const gr = g.createLinearGradient(kx, 0, kx ? 236 : 20, 0); gr.addColorStop(0, 'rgba(160,80,40,0.55)'); gr.addColorStop(1, 'rgba(160,80,40,0)'); g.fillStyle = gr; g.fillRect(kx ? 236 : 0, 0, 20, 256); }
  g.fillStyle = 'rgba(255,250,230,0.5)';
  for (const f of [0.5 - 1.1 / YOL_GENIS, 0.5 + 1.1 / YOL_GENIS]) for (let y = 0; y < 256; y += 64) g.fillRect(f * 256 - 2, y, 4, 32);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function serit3Texture() {   // kızıl kaya katmanları (kanyon sütunu)
  const c = document.createElement('canvas'); c.width = 16; c.height = 128; const g = c.getContext('2d');
  const renk = ['#b5532e', '#d27a44', '#9a4228', '#e09a5a', '#c0603a'];
  let y = 0, i = 0; while (y < 128) { const h = 8 + Math.random() * 18; g.fillStyle = renk[i++ % renk.length]; g.fillRect(0, y, 16, h); y += h; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function huzmeTexture() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,250,210,0.9)'); gr.addColorStop(1, 'rgba(255,250,210,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 128);
  const t = new THREE.CanvasTexture(c); return t;
}
function lavTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#ff5a00'; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 30; i++) { g.fillStyle = Math.random() < 0.5 ? '#ffd24d' : '#c02800'; g.beginPath(); g.ellipse(Math.random() * 64, Math.random() * 128, 4 + Math.random() * 10, 3 + Math.random() * 8, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function kur(tuval) {
  const r = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Scene();
  dunya.gok = { volkan: gokTexture(GORUNUS.volkan.gok), orman: gokTexture(GORUNUS.orman.gok), col: gokTexture(GORUNUS.col.gok) };
  s.background = dunya.gok.volkan; s.fog = new THREE.Fog(GORUNUS.volkan.sis, 45, 135);
  const k = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
  dunya.hemi = new THREE.HemisphereLight(0xffd3b0, 0x6a3a6a, 2.1); s.add(dunya.hemi);
  const gunes = new THREE.DirectionalLight(0xffe0c0, 2.4); gunes.position.set(-6, 14, 8); gunes.target.position.set(0, 0, 0);
  gunes.castShadow = true; gunes.shadow.mapSize.set(1024, 1024);
  const sc = gunes.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 40; gunes.shadow.bias = -0.0008;
  s.add(gunes, gunes.target);
  Object.assign(dunya, { r, sahne: s, kamera: k, gunes, kosuGrubu: new THREE.Group(), secimGrubu: new THREE.Group() });
  s.add(dunya.kosuGrubu, dunya.secimGrubu);
  parc.kur(s);
  zeminKur(); arkaPlanKur(); propKur(); ormanPropKur(); colPropKur(); secimKur();
  temaUygula('volkan');
  kamSimdi = { ...kamHedef };
  boyutlandir();
  return dunya;
}

function zeminKur() {
  const g = dunya.kosuGrubu;
  dunya.yolTexler = { volkan: yolTexture(), orman: ormanYolTexture(), col: colYolTexture() };
  for (const t of Object.values(dunya.yolTexler)) t.repeat.set(1, 280 / YOL_GENIS);
  dunya.yolTex = dunya.yolTexler.volkan;
  dunya.yolMalzeme = new THREE.MeshLambertMaterial({ map: dunya.yolTex });
  const yol = new THREE.Mesh(new THREE.PlaneGeometry(YOL_GENIS, 280), dunya.yolMalzeme);
  yol.rotation.x = -Math.PI / 2; yol.position.set(0, 0, -135); yol.receiveShadow = true; g.add(yol);
  // dış zemin (yolun yanları)
  dunya.disMalzeme = new THREE.MeshLambertMaterial({ color: 0x3a2538 });
  const dis = new THREE.Mesh(new THREE.PlaneGeometry(160, 300), dunya.disMalzeme);
  dis.rotation.x = -Math.PI / 2; dis.position.set(0, -0.05, -135); dis.receiveShadow = true; g.add(dis);
  // lav kanalları
  dunya.lavTex = lavTexture(); dunya.lavTex.repeat.set(1, 280 / 4);
  dunya.lavMalzeme = new THREE.MeshBasicMaterial({ map: dunya.lavTex, color: 0xffffff });
  dunya.kanallar = [];
  for (const x of [-5.4, 5.4]) {
    const lav = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 280), dunya.lavMalzeme);
    lav.rotation.x = -Math.PI / 2; lav.position.set(x, 0.02, -135); g.add(lav);
    const parla = new THREE.PointLight(0xff6a1a, 6, 12, 1.5); parla.position.set(x * 0.8, 1.2, -2); g.add(parla); // yakın yeri turuncu aydınlatır
    dunya.kanallar.push(lav, parla);
  }
}
function arkaPlanKur() {
  const yukle = ad => { const tex = new THREE.TextureLoader().load(ad); tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(3, 0.58); tex.offset.set(0, 0.42); tex.wrapS = THREE.MirroredRepeatWrapping; return tex; };
  dunya.arkaTex = { volkan: yukle('resim/volkan.webp'), orman: yukle('resim/orman.webp'), col: yukle('resim/col.webp') };
  const tex = dunya.arkaTex.volkan;
  const yuk = 95, gen = 492;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(gen, yuk), new THREE.MeshBasicMaterial({ map: tex, fog: false, transparent: true, opacity: 0.95, depthWrite: false }));
  m.position.set(0, yuk / 2 - 3, -170); m.renderOrder = -1; dunya.kosuGrubu.add(m); dunya.arkaPlan = m;
  // patron için büyük volkan
  const v = new THREE.Group();
  const kc = document.createElement('canvas'); kc.width = 128; kc.height = 128; const kg = kc.getContext('2d');
  const kgr = kg.createLinearGradient(0, 0, 0, 128); kgr.addColorStop(0, '#ff9a3a'); kgr.addColorStop(0.18, '#b8401f'); kgr.addColorStop(1, '#4a2a40'); kg.fillStyle = kgr; kg.fillRect(0, 0, 128, 128);
  kg.strokeStyle = '#ffb347'; kg.lineWidth = 3; for (let i = 0; i < 14; i++) { let x = Math.random() * 128; kg.beginPath(); kg.moveTo(x, 4); for (let y = 4; y < 128; y += 12) { x += (Math.random() - 0.5) * 10; kg.lineTo(x, y); } kg.stroke(); }
  const kt = new THREE.CanvasTexture(kc); kt.colorSpace = THREE.SRGBColorSpace; kt.wrapS = THREE.RepeatWrapping; kt.repeat.set(3, 1);
  const koni = new THREE.Mesh(new THREE.ConeGeometry(36, 44, 28, 1, true), new THREE.MeshBasicMaterial({ map: kt, fog: false }));
  koni.position.y = 22; v.add(koni);
  const agiz = new THREE.Mesh(new THREE.CircleGeometry(3.2, 16), new THREE.MeshBasicMaterial({ color: 0xffb040, fog: false }));
  agiz.rotation.x = -Math.PI / 2; agiz.position.y = 43.5; v.add(agiz);
  const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hg = hc.getContext('2d'); const hgr = hg.createRadialGradient(32, 32, 0, 32, 32, 32); hgr.addColorStop(0, 'rgba(255,200,80,1)'); hgr.addColorStop(1, 'rgba(255,80,0,0)'); hg.fillStyle = hgr; hg.fillRect(0, 0, 64, 64);
  const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); hs.scale.set(22, 16, 1); hs.position.y = 46; v.add(hs);
  v.position.set(0, 0, -150); v.visible = false; dunya.kosuGrubu.add(v); dunya.buyukVolkan = v;
  // orman patronu için dev ağaç (gövde + yaprak kümeleri)
  const a = new THREE.Group();
  const govdeM = new THREE.MeshToonMaterial({ color: 0x7a4a2a, fog: false }), yaprakM = new THREE.MeshToonMaterial({ color: 0x3f9a3a, fog: false }), yaprakM2 = new THREE.MeshToonMaterial({ color: 0x6cc24a, fog: false });
  const govde = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 7.5, 44, 12), govdeM); govde.position.y = 22; a.add(govde);
  for (const [x, y, z, r, m2] of [[0, 50, 0, 18, 0], [-16, 42, 4, 13, 1], [16, 43, 2, 13, 1], [-8, 58, 2, 12, 1], [9, 57, -2, 12, 0], [0, 38, 10, 10, 0]]) {
    const y2 = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m2 ? yaprakM2 : yaprakM); y2.position.set(x, y, z); a.add(y2);
  }
  for (const sx of [-1, 1]) { const dal = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2, 16, 8), govdeM); dal.position.set(sx * 8, 34, 0); dal.rotation.z = -sx * 0.9; a.add(dal); }
  a.position.set(0, 0, -150); a.visible = false; dunya.kosuGrubu.add(a); dunya.buyukAgac = a;
  // çöl patronu için kanyon: koyu kızıl katmanlı kaya tepeleri (parçacıklar önünde görünsün diye koyu)
  const kn = new THREE.Group(), st = serit3Texture();
  const kM = new THREE.MeshBasicMaterial({ map: st, color: 0x9a7a6a, fog: false }), ustM = new THREE.MeshBasicMaterial({ color: 0x8a4a2e, fog: false });
  for (const [x, z, r, h] of [[-30, 0, 16, 34], [30, -4, 17, 38], [-9, -14, 12, 26], [12, -12, 11, 30], [0, -22, 22, 20]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 9), kM); m.position.set(x, h / 2, z); kn.add(m);
    const u = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.84, r * 0.82, 1.6, 9), ustM); u.position.set(x, h + 0.8, z); kn.add(u);
  }
  kn.position.set(0, 0, -150); kn.visible = false; dunya.kosuGrubu.add(kn); dunya.buyukKanyon = kn;
}
function propKur() {
  const kayaGeo = new THREE.DodecahedronGeometry(1, 0), krGeo = new THREE.OctahedronGeometry(1, 0), bacaGeo = new THREE.CylinderGeometry(0.5, 1, 2.2, 7);
  const kayaMal = new THREE.MeshToonMaterial({ color: 0x6b4a5a }), krMal = new THREE.MeshToonMaterial({ color: 0xb25cff, emissive: 0x6a1fb0, emissiveIntensity: 0.8 });
  const bacaMal = new THREE.MeshToonMaterial({ color: 0x5a3a48 });
  const N = 34, ARALIK = 7;
  for (let i = 0; i < N; i++) {
    const sag = i % 2 === 0, tur = i % 7 === 3 ? 'baca' : (i % 3 === 0 ? 'kristal' : 'kaya');
    let mesh;
    if (tur === 'kaya') { mesh = new THREE.Mesh(kayaGeo, kayaMal); const s = 0.9 + Math.random() * 1.6; mesh.scale.set(s, s * (0.7 + Math.random() * 0.5), s); }
    else if (tur === 'kristal') { mesh = new THREE.Mesh(krGeo, krMal); const s = 0.7 + Math.random() * 0.9; mesh.scale.set(s * 0.6, s * 2, s * 0.6); }
    else { mesh = new THREE.Mesh(bacaGeo, bacaMal); }
    mesh.castShadow = false;
    const x = (sag ? 1 : -1) * (7.3 + Math.random() * 6);
    mesh.position.x = x; mesh.rotation.y = Math.random() * 6;
    mesh.position.y = tur === 'kristal' ? mesh.scale.y * 0.8 : tur === 'baca' ? 1.1 : mesh.scale.y * 0.6;
    dunya.kosuGrubu.add(mesh);
    props.push({ mesh, m: i * ARALIK + Math.random() * 3, tur, span: N * ARALIK, duman: 0, tema: 'volkan' });
  }
}
// Orman kenar süsleri: büyük toon ağaçlar (iki sıra), eğreltiotu, mantar, güneş huzmesi
function ormanPropKur() {
  const govdeG = new THREE.CylinderGeometry(0.35, 0.55, 1, 7), tepeG = new THREE.IcosahedronGeometry(1, 0), koniG = new THREE.ConeGeometry(1, 1, 7);
  const govdeM = new THREE.MeshToonMaterial({ color: 0x7a4a2a });
  const yaprakM = [0x3f9a3a, 0x58b947, 0x2f7f3a, 0x8ccf4e].map(c => new THREE.MeshToonMaterial({ color: c }));
  const egreltiM = new THREE.MeshToonMaterial({ color: 0x4caf50 }), sapM = new THREE.MeshToonMaterial({ color: 0xfff3dc }), sapkaM = new THREE.MeshToonMaterial({ color: 0xe53935 });
  const benekM = new THREE.MeshBasicMaterial({ color: 0xffffff }), benekG = new THREE.SphereGeometry(0.09, 6, 4), sapkaG = new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const agac = (boy) => {
    const g = new THREE.Group(), gv = new THREE.Mesh(govdeG, govdeM); gv.scale.set(boy * 0.35, boy, boy * 0.35); gv.position.y = boy / 2; g.add(gv);
    const yuvarlak = Math.random() < 0.6;
    for (let j = 0; j < 3; j++) {
      const m = yaprakM[(Math.random() * 4) | 0];
      if (yuvarlak) { const t = new THREE.Mesh(tepeG, m); const r = boy * (0.5 - j * 0.09); t.scale.setScalar(r); t.position.set((Math.random() - 0.5) * boy * 0.4, boy * (0.95 + j * 0.3), (Math.random() - 0.5) * boy * 0.3); g.add(t); }
      else { const t = new THREE.Mesh(koniG, m); const r = boy * (0.55 - j * 0.13); t.scale.set(r, boy * 0.55, r); t.position.y = boy * (0.85 + j * 0.32); g.add(t); }
    }
    return g;
  };
  const ekle = (mesh, m, span, tur) => { mesh.visible = false; dunya.kosuGrubu.add(mesh); props.push({ mesh, m, tur, span, duman: 0, tema: 'orman' }); };
  // yakın sıra
  const N = 30, ARALIK = 7;
  for (let i = 0; i < N; i++) {
    const sag = i % 2 === 0, x = (sag ? 1 : -1) * (7.4 + Math.random() * 5);
    let mesh, tur;
    if (i % 5 === 2) { tur = 'egrelti'; mesh = new THREE.Group(); for (let j = 0; j < 6; j++) { const y = new THREE.Mesh(koniG, egreltiM); y.scale.set(0.25, 1.6, 0.6); const a = j / 6 * Math.PI * 2; y.position.set(Math.cos(a) * 0.4, 0.6, Math.sin(a) * 0.4); y.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); mesh.add(y); } mesh.scale.setScalar(1 + Math.random() * 0.6); }
    else if (i % 5 === 4) { tur = 'mantar'; mesh = new THREE.Group(); const sp = new THREE.Mesh(govdeG, sapM); sp.scale.set(0.5, 0.6, 0.5); sp.position.y = 0.3; const sk = new THREE.Mesh(sapkaG, sapkaM); sk.position.y = 0.55; mesh.add(sp, sk); for (let j = 0; j < 5; j++) { const b = new THREE.Mesh(benekG, benekM); const a = j / 5 * Math.PI * 2; b.position.set(Math.cos(a) * 0.35, 0.85, Math.sin(a) * 0.35); mesh.add(b); } mesh.scale.setScalar(1.2 + Math.random() * 0.8); }
    else { tur = 'agac'; mesh = agac(3.5 + Math.random() * 2.5); }
    mesh.position.x = x; mesh.rotation.y = Math.random() * 6;
    ekle(mesh, i * ARALIK + Math.random() * 3, N * ARALIK, tur);
  }
  // uzak sıra: daha büyük ağaçlar (yoğun orman hissi)
  const N2 = 18, A2 = 12;
  for (let i = 0; i < N2; i++) { const mesh = agac(6 + Math.random() * 4); mesh.position.x = (i % 2 ? 1 : -1) * (14 + Math.random() * 9); mesh.rotation.y = Math.random() * 6; ekle(mesh, i * A2 + Math.random() * 5, N2 * A2, 'agac'); }
  // güneş huzmeleri (yerinde durur, dünya kaymaz)
  const hm = new THREE.MeshBasicMaterial({ map: huzmeTexture(), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  dunya.huzme = new THREE.Group();
  for (const [x, z, r] of [[-9, -35, 0.35], [7, -55, -0.3], [-3, -80, 0.25]]) { const h = new THREE.Mesh(new THREE.PlaneGeometry(4, 34), hm); h.position.set(x, 15, z); h.rotation.z = r; dunya.huzme.add(h); }
  dunya.huzme.visible = false; dunya.kosuGrubu.add(dunya.huzme);
}
// Çöl kenar süsleri (v6): gülen yuvarlak kaktüs, kızıl kaya sütunu, kum tepesi, sevimli kemik; uzakta kanyon kayaları
function colPropKur() {
  const yuvG = new THREE.SphereGeometry(1, 12, 9), silG = new THREE.CylinderGeometry(1, 1, 1, 10), tepeG = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const kaktusM = new THREE.MeshToonMaterial({ color: 0x4caf50 }), cicekM = new THREE.MeshBasicMaterial({ color: 0xff6fae });
  const kayaM = new THREE.MeshToonMaterial({ map: serit3Texture() }), kumM = new THREE.MeshToonMaterial({ color: 0xf0c080 }), kemikM = new THREE.MeshToonMaterial({ color: 0xfff6e6 });
  const kaktus = boy => {   // gövde + iki kol + tepede çiçek
    const g = new THREE.Group();
    const gv = new THREE.Mesh(silG, kaktusM); gv.scale.set(0.45, boy, 0.45); gv.position.y = boy / 2; g.add(gv);
    const tp = new THREE.Mesh(yuvG, kaktusM); tp.scale.setScalar(0.45); tp.position.y = boy; g.add(tp);
    for (const sx of [-1, 1]) {
      const h = boy * (0.35 + Math.random() * 0.2), k1 = new THREE.Mesh(silG, kaktusM); k1.scale.set(0.28, 0.55, 0.28); k1.rotation.z = sx * Math.PI / 2; k1.position.set(sx * 0.6, h, 0); g.add(k1);
      const k2 = new THREE.Mesh(silG, kaktusM); k2.scale.set(0.28, boy * 0.3, 0.28); k2.position.set(sx * 0.85, h + boy * 0.15, 0); g.add(k2);
      const u = new THREE.Mesh(yuvG, kaktusM); u.scale.setScalar(0.28); u.position.set(sx * 0.85, h + boy * 0.3, 0); g.add(u);
    }
    const c = new THREE.Mesh(yuvG, cicekM); c.scale.setScalar(0.2); c.position.y = boy + 0.42; g.add(c);
    return g;
  };
  const ekle = (mesh, m, span, tur) => { mesh.visible = false; dunya.kosuGrubu.add(mesh); props.push({ mesh, m, tur, span, duman: 0, tema: 'col' }); };
  const N = 30, ARALIK = 7;
  for (let i = 0; i < N; i++) {
    const sag = i % 2 === 0, x = (sag ? 1 : -1) * (7.4 + Math.random() * 5);
    let mesh, tur;
    if (i % 6 === 1) { tur = 'sutun'; mesh = new THREE.Group(); const h = 4 + Math.random() * 4, r = 1 + Math.random() * 0.6; const s = new THREE.Mesh(silG, kayaM); s.scale.set(r, h, r); s.position.y = h / 2; mesh.add(s); const u = new THREE.Mesh(silG, kayaM); u.scale.set(r * 1.25, 0.6, r * 1.25); u.position.y = h; mesh.add(u); }
    else if (i % 6 === 3) { tur = 'tepe'; mesh = new THREE.Mesh(tepeG, kumM); mesh.scale.set(2.5 + Math.random() * 2, 0.9 + Math.random() * 0.8, 2 + Math.random()); }
    else if (i % 6 === 5) { tur = 'kemik'; mesh = new THREE.Group(); const k = new THREE.Mesh(silG, kemikM); k.scale.set(0.12, 1.3, 0.12); k.rotation.z = Math.PI / 2; k.position.y = 0.15; mesh.add(k); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(yuvG, kemikM); b.scale.setScalar(0.16); b.position.set(sx * 0.65, 0.15, sz * 0.12); mesh.add(b); } mesh.scale.setScalar(1.3); }
    else { tur = 'kaktus'; mesh = kaktus(2.2 + Math.random() * 1.6); }
    mesh.position.x = x; mesh.rotation.y = tur === 'kaktus' ? (Math.random() - 0.5) * 0.8 : Math.random() * 6;
    ekle(mesh, i * ARALIK + Math.random() * 3, N * ARALIK, tur);
  }
  // uzak sıra: büyük kanyon kayaları
  const N2 = 16, A2 = 13;
  for (let i = 0; i < N2; i++) {
    const mesh = new THREE.Group(), h = 7 + Math.random() * 9, r = 3 + Math.random() * 3;
    const s = new THREE.Mesh(silG, kayaM); s.scale.set(r, h, r * 0.8); s.position.y = h / 2; mesh.add(s);
    mesh.position.x = (i % 2 ? 1 : -1) * (16 + Math.random() * 9); mesh.rotation.y = Math.random() * 6;
    ekle(mesh, i * A2 + Math.random() * 5, N2 * A2, 'sutun');
  }
}
function secimKur() {
  const g = dunya.secimGrubu; g.visible = false;
  dunya.tabanM = new THREE.MeshToonMaterial({ color: 0x5a3d52 });
  const taban = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, 0.4, 28), dunya.tabanM);
  taban.position.set(0, -0.2, 0); taban.receiveShadow = true; g.add(taban);
  dunya.secHalkaM = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  const halka = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.18, 6, 40), dunya.secHalkaM);
  halka.rotation.x = Math.PI / 2; halka.position.y = 0.05; g.add(halka);
}

// Kenar süslerini dünya kaymasına göre yerleştir
export function propGuncelle(d, dt) {
  for (const p of props) {
    if (p.tema !== aktifG) continue;
    let z = d - p.m;
    while (z > 16) { p.m += p.span; z = d - p.m; }
    while (z < 16 - p.span) { p.m -= p.span; z = d - p.m; }   // v5: yeni koşuda süsler geride kalmasın (önce yalnız ileri kayıyordu)
    p.mesh.position.z = z;
    if (p.tur === 'baca' && z < -3 && z > -70 && Math.random() < dt * 3) parc.sacil(p.mesh.position.x, 2.4, z, 1, { renk: 0x7a6070, renk2: 0xb09aa8, hiz: 0.6, yukari: 2.2, omur: 1.6, boyut: 1.5, yercekimi: -0.5 });
    if (p.tur === 'kristal') p.mesh.rotation.y += dt * 0.5;
  }
}
export function yolKaydir(d, t) {
  dunya.yolTex.offset.y = d / YOL_GENIS;
  dunya.lavTex.offset.y = d / 4 + t * 0.15;
  const p = 0.85 + Math.sin(t * 4) * 0.15; dunya.lavMalzeme.color.setScalar(p);
}
export function patronGorunumu(acik) {
  const G = GORUNUS[aktifG];
  dunya.buyukVolkan.visible = acik && aktifG === 'volkan';
  dunya.buyukAgac.visible = acik && aktifG === 'orman';
  dunya.buyukKanyon.visible = acik && aktifG === 'col';
  dunya.disMalzeme.color.setHex(acik ? G.disPatron : G.dis);
  for (const p of props) p.mesh.visible = !acik && p.tema === aktifG;
  dunya.sahne.fog.near = acik ? 60 : G.sisYakin;
}
// Bölüm görünüşünü uygula (orman / çöl / volkan)
export function temaUygula(id) {
  aktifG = GORUNUS[id] ? id : 'volkan';
  const G = GORUNUS[aktifG], s = dunya.sahne;
  s.background = dunya.gok[aktifG]; s.fog.color.setHex(G.sis); s.fog.near = G.sisYakin; s.fog.far = G.sisUzak;
  dunya.hemi.color.setHex(G.hemi[0]); dunya.hemi.groundColor.setHex(G.hemi[1]); dunya.hemi.intensity = G.hemi[2];
  dunya.gunes.color.setHex(G.gunes[0]); dunya.gunes.intensity = G.gunes[1];
  dunya.yolTex = dunya.yolTexler[aktifG]; dunya.yolMalzeme.map = dunya.yolTex; dunya.yolMalzeme.needsUpdate = true;
  dunya.disMalzeme.color.setHex(G.dis);
  for (const k of dunya.kanallar) k.visible = aktifG === 'volkan';
  dunya.huzme.visible = aktifG === 'orman';
  dunya.arkaPlan.material.map = dunya.arkaTex[aktifG]; dunya.arkaPlan.material.needsUpdate = true;
  dunya.tabanM.color.setHex(G.taban); dunya.secHalkaM.color.setHex(G.halka);
  patronGorunumu(false);
}

// ---- Kamera ----
const rad = Math.PI / 180;
export function boyutlandir() {
  const w = window.innerWidth || 800, h = window.innerHeight || 600;
  dunya.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  dunya.r.setSize(w, h, false);
  dunya.kamera.aspect = w / h; dunya.kamera.updateProjectionMatrix();
  parc.olcekAyarla(h * Math.min(window.devicePixelRatio || 1, 2));
  kameraHesapla();
}
// Görüş açısı en-boy oranına göre ayarlanır: yarı genişlik her zaman ekrana sığar
export function kameraHesapla() {
  const k = dunya.kamera, W = kam.yarimGenislik, asp = k.aspect;
  const kosuMu = kam.mod === 'kosu' || kam.mod === 'patron';
  const fov = kosuMu ? (asp < 1 ? 60 : 55) : (kam.mod === 'secim' && asp < 1 ? 58 : 55);
  const konum = D => {
    if (kam.mod === 'secim') return { x: 0, y: 2.4 + D * 0.3, z: D, bx: 0, by: 0.9, bz: 0, fov };
    if (kam.mod === 'kutlama') return { x: 0, y: 2.0 + D * 0.12, z: D, bx: 0, by: 1.9, bz: 0, fov };
    return { x: 0, y: 2.6 + D * 0.24, z: D, bx: 0, by: 1.0, bz: -7, fov };
  };
  // kenar payıyla yarı genişlik ve oyuncu başı ekrana sığana dek uzaklaş (dar dikte yeterince geri)
  const noktalar = kam.mod === 'secim' ? kam.noktalar || [] : [[-W, 0, 0], [W, 0, 0], [-W, 2.3, 0], [W, 2.3, 0]];
  const sigar = D => {
    const h = konum(D); k.fov = fov; k.updateProjectionMatrix();
    k.position.set(h.x, h.y, h.z); k.lookAt(h.bx, h.by, h.bz); k.updateMatrixWorld(true);
    return noktalar.every(([x, y, z]) => { const v = new THREE.Vector3(x, y, z).project(k); return Math.abs(v.x) <= 0.98 && Math.abs(v.y) <= 0.97; });
  };
  let D = kosuMu ? 7 : 6;
  while (D < 60 && !sigar(D)) D += 0.25;
  kam.D = D; kamHedef = konum(D);
}
export function kameraModu(mod, yarimGenislik) {
  kam.mod = mod; kam.yarimGenislik = yarimGenislik ?? 3.4;
  kameraHesapla();
}
export function sars(g) { sarsinti = Math.max(sarsinti, g); }
export function kameraEk(fov, geri) { fovEk = fov; geriEk = geri; }
export function kameraGuncelle(dt, hemen = false) {
  const k = dunya.kamera, a = hemen ? 1 : 1 - Math.exp(-dt * 5);
  for (const f of ['x', 'y', 'z', 'bx', 'by', 'bz', 'fov']) kamSimdi[f] = yumusat(kamSimdi[f], kamHedef[f], a);
  sarsinti *= Math.exp(-dt * 7);
  const sx = (Math.random() - 0.5) * sarsinti, sy = (Math.random() - 0.5) * sarsinti;
  k.position.set(kamSimdi.x + sx, kamSimdi.y + sy, kamSimdi.z + geriEk);
  k.lookAt(kamSimdi.bx, kamSimdi.by, kamSimdi.bz);
  const f = kamSimdi.fov + fovEk;
  if (Math.abs(k.fov - f) > 0.01) { k.fov = f; k.updateProjectionMatrix(); }
}
// Bir dünya noktası ekrana sığıyor mu (-1..1)
export function ekranaSigiyor(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(dunya.kamera);
  return Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1;
}
export function gorunum(g) { dunya.kosuGrubu.visible = !!g.kosu; dunya.secimGrubu.visible = !!g.secim; }
export function isikTakip(x) { dunya.gunes.position.x = x - 6; dunya.gunes.target.position.x = x; }
