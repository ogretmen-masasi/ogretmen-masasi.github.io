// Dünya: çizici, kamera, ışık, gökyüzü, zemin, kenar süsleri
import * as THREE from 'three';
import { SERIT_X, yumusat } from './ayar.js';
import * as parc from './parcacik.js';
import { zeminDokulari, patikaMalzemesi, dekorKur } from './parkur.js';

export const dunya = {};
const YOL_GENIS = 9.6;
// Bölüm görünüşleri (v5 orman, v6 çöl).
const GORUNUS = {
  volkan: { gok: ['#2b1650', '#8e3a74', '#ff7a45', '#ffb061'], sis: 0x7a3b5e, sisYakin: 45, sisUzak: 135, hemi: [0xffd3b0, 0x6a3a6a, 2.1], gunes: [0xffe0c0, 2.4],
            taban: 0x5a3d52, halka: 0xff7a1a },
  orman:  { gok: ['#54b8d4', '#82d4e0', '#bdeed2', '#e6f8c6'], sis: 0x91c5a9, sisYakin: 36, sisUzak: 145, hemi: [0xfff6dc, 0x456252, 1.72], gunes: [0xffebbb, 2.6],
            taban: 0x547840, halka: 0xfbec9c },
  // çöl (v6): kanyon gökyüzü (üstte koyu turuncu, ufukta sarı), sıcak kum sisi; patronda zemin koyulaşır (parçacıklar görünsün)
  col:    { gok: ['#c2552e', '#ec8a3e', '#ffc46a', '#ffe3a6'], sis: 0xf2c48c, sisYakin: 44, sisUzak: 132, hemi: [0xfff0d0, 0x9a5a3a, 2.2], gunes: [0xffe6b8, 2.6],
            taban: 0xc8864a, halka: 0xffd24d },
};
let aktifG = 'volkan';
export const gorunusAdi = () => aktifG;
let props = [], kamHedef = { x: 0, y: 6, z: 12, bx: 0, by: 1, bz: -8, fov: 55 }, kamSimdi = null;
let sarsinti = 0, fovEk = 0, geriEk = 0;
let kuyrukKadraj = null, kuyrukSusu = null, kuyrukArka = null;
export const kam = { yarimGenislik: 3.5, mod: 'kosu', D: 10, noktalar: null };

function gokTexture(r) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, r[0]); gr.addColorStop(0.45, r[1]); gr.addColorStop(0.8, r[2]); gr.addColorStop(1, r[3]);
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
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

function yumusakGolge() {
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'), d=g.createRadialGradient(32,32,2,32,32,32);
  d.addColorStop(0,'#082c32a0');d.addColorStop(.6,'#082c3240');d.addColorStop(1,'#082c3200');
  g.fillStyle=d;g.fillRect(0,0,64,64);
  return new THREE.CanvasTexture(c);
}
const pikselOrani = () => Math.min(window.devicePixelRatio || 1, 1.65);

export function kur(tuval) {
  const r = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(pikselOrani());
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.18;
  const s = new THREE.Scene();
  dunya.gok = { volkan: gokTexture(GORUNUS.volkan.gok), orman: gokTexture(GORUNUS.orman.gok), col: gokTexture(GORUNUS.col.gok) };
  s.background = dunya.gok.volkan; s.fog = new THREE.Fog(GORUNUS.volkan.sis, 45, 135);
  const k = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
  dunya.hemi = new THREE.HemisphereLight(0xffd3b0, 0x6a3a6a, 2.1); s.add(dunya.hemi);
  const gunes = new THREE.DirectionalLight(0xffe0c0, 2.4); gunes.position.set(-6, 14, 8); gunes.target.position.set(0, 0, 0);
  gunes.castShadow = true; gunes.shadow.mapSize.set(1024, 1024);
  const sc = gunes.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 40; gunes.shadow.bias = -0.0008;
  const kenarIsigi = new THREE.DirectionalLight(0xa0ecff, 1.35);
  kenarIsigi.position.set(3,5,-6);
  s.add(gunes, gunes.target, kenarIsigi);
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
  const dokular = zeminDokulari(312);
  dunya.yolTexler = dokular.yol;
  dunya.disTexler = dokular.dis;
  dunya.yolTex = dunya.yolTexler.volkan;
  dunya.yolMalzeme = patikaMalzemesi(dunya.yolTex);
  const yol = new THREE.Mesh(new THREE.PlaneGeometry(YOL_GENIS, 312), dunya.yolMalzeme);
  yol.rotation.x = -Math.PI / 2; yol.position.set(0, 0, -128); yol.receiveShadow = true; g.add(yol);
  // dış zemin (yolun yanları)
  dunya.disMalzeme = new THREE.MeshStandardMaterial({ color: 0x82838e, map:dunya.disTexler.volkan, roughness: .96 });
  const dis = new THREE.Mesh(new THREE.PlaneGeometry(436, 312), dunya.disMalzeme);
  dis.rotation.x = -Math.PI / 2; dis.position.set(0, -0.025, -128); dis.receiveShadow = true; g.add(dis);
  dunya.dekor=dekorKur(g);
  // lav kanalları
  dunya.lavTex = lavTexture(); dunya.lavTex.repeat.set(1, 312 / 4);
  dunya.lavMalzeme = new THREE.MeshBasicMaterial({ map: dunya.lavTex, color: 0xffffff });
  dunya.kanallar = [];
  for (const x of [-5.4, 5.4]) {
    const lav = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 312), dunya.lavMalzeme);
    lav.rotation.x = -Math.PI / 2; lav.position.set(x, 0.02, -128); g.add(lav);
    const parla = new THREE.PointLight(0xff6a1a, 6, 12, 1.5); parla.position.set(x * 0.8, 1.2, -2); g.add(parla); // yakın yeri turuncu aydınlatır
    dunya.kanallar.push(lav, parla);
  }
}
function arkaPlanKur() {
  const yukle = ad => { const tex = new THREE.TextureLoader().load(ad); tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(3, 0.58); tex.offset.set(0, 0.42); tex.wrapS = THREE.MirroredRepeatWrapping; return tex; };
  dunya.arkaTex = { volkan: yukle('resim/volkan.webp'), orman: yukle('resim/orman.webp'), col: yukle('resim/col.webp') };
  const tex = dunya.arkaTex.volkan;
  const yuk = 95, gen = 492;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(gen, yuk), new THREE.MeshBasicMaterial({ map: tex, fog: false, transparent: true, opacity: 0.94, depthWrite: false, toneMapped:false }));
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
  const govdeG = new THREE.CylinderGeometry(0.31, 0.62, 1, 10), koniG = new THREE.ConeGeometry(1, 1, 10);
  const egreltiM = new THREE.MeshToonMaterial({ color: 0x4b7948 });
  const sapM = new THREE.MeshStandardMaterial({color:0xc6b998,roughness:.96});
  const sapkaM = new THREE.MeshStandardMaterial({color:0x9c4c2e,roughness:.72});
  const benekM = new THREE.MeshStandardMaterial({color:0xd9c9a1,roughness:.94});
  const benekG = new THREE.SphereGeometry(0.073, 7, 5), sapkaG = new THREE.SphereGeometry(0.55, 20, 11, 0, Math.PI * 2, 0, Math.PI / 2);
  const agacG=new THREE.PlaneGeometry(1,1).translate(0,.5,0), loader=new THREE.TextureLoader();
  const agacM=['egrelti','arokarya'].map(ad=>{
    const map=loader.load('resim/agac-'+ad+'.webp');map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    return new THREE.MeshBasicMaterial({map,alphaTest:.67,side:THREE.DoubleSide,color:0xf6f6e5});
  });
  const agacGolge = new THREE.MeshBasicMaterial({map:yumusakGolge(),transparent:true,depthWrite:false,opacity:.63});
  const golgeG = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const agac = boy => {
    const g=new THREE.Group();
    const tip=Number(Math.random()>.55), m=new THREE.Mesh(agacG,agacM[tip]);
    m.scale.set(boy*(tip?.83:1.09),boy,1);
    const golge=new THREE.Mesh(golgeG,agacGolge);
    golge.scale.set(boy*.75,1,boy*.55);golge.position.y=.006;
    g.add(m,golge);g.userData.yaprak=m;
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
    else { tur = 'agac'; mesh = agac(5.4 + Math.random() * 2.7); }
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
  const arkaM = new THREE.MeshBasicMaterial({map:dunya.arkaTex.volkan,color:0xc6e7ec,transparent:true,opacity:.51,depthWrite:false,fog:false,toneMapped:false});
  const arka = new THREE.Mesh(new THREE.PlaneGeometry(76,41),arkaM);
  arka.position.set(0,1.4,-16);arka.renderOrder=-2;g.add(arka);
  dunya.secimArka=arkaM;
  dunya.tabanM = new THREE.MeshStandardMaterial({ color: 0xffffff,roughness:.95,map:dunya.disTexler.orman.clone() });
  dunya.tabanM.map.repeat.set(1,1);
  const kenarM = new THREE.MeshStandardMaterial({color:0x716d61,roughness:.93,map:new THREE.TextureLoader().load('resim/doku-bazalt.webp')});
  kenarM.map.colorSpace=THREE.SRGBColorSpace;
  const taban = new THREE.Mesh(new THREE.CylinderGeometry(3.18, 3.58, 0.42, 36), [kenarM,dunya.tabanM,kenarM]);
  taban.position.set(0, -0.2, 0); taban.receiveShadow = true; g.add(taban);
  dunya.secHalkaM = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  const halka = new THREE.Mesh(new THREE.TorusGeometry(3.03, 0.027, 6, 56), dunya.secHalkaM);
  halka.rotation.x = Math.PI / 2; halka.position.y = 0.025; g.add(halka);
  const kaya = new THREE.Mesh(new THREE.CylinderGeometry(3.51,2.05,1.12,16,1),kenarM);
  kaya.position.y=-.94;g.add(kaya);
  const golge = new THREE.Mesh(new THREE.PlaneGeometry(3.7,3.2), new THREE.MeshBasicMaterial({map:yumusakGolge(),transparent:true,depthWrite:false}));
  golge.rotation.x=-Math.PI/2;golge.position.y=.016;g.add(golge);
  const mermer = new THREE.IcosahedronGeometry(.42,0);
  const cimen = new THREE.MeshStandardMaterial({color:0x5c9277,roughness:.88,flatShading:true});
  for(let i=0;i<12;i++) {
    const a=i*Math.PI*2/12;
    const m=new THREE.Mesh(mermer,i%3===0?cimen:kenarM);
    m.position.set(Math.cos(a)*2.82,.04,Math.sin(a)*2.82);
    m.scale.set(.53+(i%3)*.30,.36+(i%4)*.27,.49);
    m.rotation.set(a,.6+a*2, .08*i);g.add(m);
  }
}

// Kenar süslerini dünya kaymasına göre yerleştir
export function propGuncelle(d, dt) {
  for (const p of props) {
    if (p.tema !== aktifG) continue;
    let z = d - p.m;
    while (z > 16) { p.m += p.span; z = d - p.m; }
    while (z < 16 - p.span) { p.m -= p.span; z = d - p.m; }   // v5: yeni koşuda süsler geride kalmasın (önce yalnız ileri kayıyordu)
    p.mesh.position.z = z;
    if(p.tema==='orman'&&p.tur==='agac'){
      const cam=dunya.kamera.position,yaprak=p.mesh.userData.yaprak;
      yaprak.rotation.y=Math.atan2(cam.x-p.mesh.position.x,Math.max(2,cam.z-z))-p.mesh.rotation.y;
      yaprak.rotation.z=.021*Math.sin(d*.09+p.m*.23);
    }
    if (p.tur === 'baca' && z < -3 && z > -70 && Math.random() < dt * 3) parc.sacil(p.mesh.position.x, 2.4, z, 1, { renk: 0x7a6070, renk2: 0xb09aa8, hiz: 0.6, yukari: 2.2, omur: 1.6, boyut: 1.5, yercekimi: -0.5 });
    if (p.tur === 'kristal') p.mesh.rotation.y += dt * 0.5;
  }
}
export function yolKaydir(d, t) {
  dunya.yolTex.offset.y = d / 7.2;
  dunya.lavTex.offset.y = d / 4 + t * 0.15;
  dunya.disMalzeme.map.offset.y = d / 5.1;
  dunya.dekor.ilerle(d);
  const p = 0.85 + Math.sin(t * 4) * 0.15; dunya.lavMalzeme.color.setScalar(p);
}
export function patronGorunumu(acik) {
  const G = GORUNUS[aktifG];
  dunya.buyukVolkan.visible = acik && aktifG === 'volkan';
  dunya.buyukAgac.visible = acik && aktifG === 'orman';
  dunya.buyukKanyon.visible = acik && aktifG === 'col';
  const taban = {orman:[0xb1b0a0,0x9aa195],col:[0xd6baac,0xbc9d8b],volkan:[0x858395,0xac94a0]}[aktifG];
  dunya.disMalzeme.color.setHex(taban[acik?1:0]);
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
  dunya.disMalzeme.map=dunya.disTexler[aktifG];dunya.disMalzeme.needsUpdate=true;
  dunya.dekor.tema(aktifG);
  for (const k of dunya.kanallar) k.visible = aktifG === 'volkan';
  dunya.huzme.visible = aktifG === 'orman';
  dunya.arkaPlan.material.map = dunya.arkaTex[aktifG]; dunya.arkaPlan.material.needsUpdate = true;
  dunya.secimArka.map = dunya.arkaTex[aktifG]; dunya.secimArka.needsUpdate = true;
  dunya.tabanM.map.copy(dunya.disTexler[aktifG]);dunya.tabanM.map.repeat.set(1.8,1.8);dunya.tabanM.map.offset.set(0,0);
  dunya.tabanM.color.setHex(G.taban).lerp(new THREE.Color(0xffffff),.79); dunya.secHalkaM.color.setHex(G.halka);
  patronGorunumu(false);
}

// ---- Kamera ----
const rad = Math.PI / 180;
export function boyutlandir() {
  const w = window.innerWidth || 800, h = window.innerHeight || 600;
  dunya.r.setPixelRatio(pikselOrani());
  dunya.r.setSize(w, h, false);
  dunya.kamera.aspect = w / h; dunya.kamera.updateProjectionMatrix();
  parc.olcekAyarla(h * pikselOrani());
  kameraHesapla();
}
// Görüş açısı en-boy oranına göre ayarlanır: yarı genişlik her zaman ekrana sığar
export function kameraHesapla() {
  const k = dunya.kamera, W = kam.yarimGenislik, asp = k.aspect;
  if (kam.mod==='binici'&&kam.egy) {
    const {y,z}=kam.egy;
    const dik=asp<1;
    kamHedef={x:1.72,y:y+.30,z:z+(dik?4.06:4.83),bx:.18,by:y-(dik?.86:.73),bz:z+.46,fov:43};
    return;
  }
  const kosuMu = kam.mod === 'kosu' || kam.mod === 'patron';
  const fov = kosuMu ? (asp < 1 ? 60 : 55) : (kam.mod === 'secim' && asp < 1 ? 58 : 55);
  const konum = D => {
    if (kam.mod === 'secim') return { x: 0, y: 2.4 + D * 0.3, z: D, bx: 0, by: 0.9, bz: 0, fov };
    if (kam.mod === 'kutlama') return { x: 0, y: 2.0 + D * 0.12, z: D, bx: 0, by: 1.9, bz: 0, fov };
    return { x: 1.67, y: 2.58 + D * 0.22, z: D, bx: -.75, by: 1.0, bz: -7, fov };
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
export function biniciKamerasi(y,z) {
  kam.egy={y,z};
  kameraModu('binici',3.5);
}
export function kuyrukKamerasi(h) {
  kuyrukKadraj=h;
  if(h&&!kuyrukSusu){
    kuyrukSusu=new Map();
    for(const p of props){
      if(p.mesh.visible&&p.mesh.position.x*h.yon>0&&Math.abs(p.mesh.position.z-2)<20){
        kuyrukSusu.set(p.mesh,true);p.mesh.visible=false;
      }
    }
    if(!kuyrukArka){
      kuyrukArka=new THREE.Mesh(new THREE.PlaneGeometry(104,29),new THREE.MeshBasicMaterial({
        map:dunya.arkaTex[aktifG],color:0xabc6c6,side:THREE.DoubleSide,toneMapped:false,
      }));
      dunya.kosuGrubu.add(kuyrukArka);
    }
    kuyrukArka.material.map=dunya.arkaTex[aktifG];
    kuyrukArka.material.needsUpdate=true;
    kuyrukArka.position.set(h.cx-h.yon*29,9,2);
    kuyrukArka.rotation.y=h.yon*Math.PI*.5;
    kuyrukArka.visible=true;
  }else if(!h&&kuyrukSusu){
    for(const [mesh,gorunur] of kuyrukSusu)mesh.visible=gorunur;
    kuyrukSusu=null;
    kuyrukArka.visible=false;
  }
}
export function sars(g) { sarsinti = Math.max(sarsinti, g); }
export function kameraEk(fov, geri) { fovEk = fov; geriEk = geri; }
export function kameraGuncelle(dt, hemen = false) {
  const k = dunya.kamera, a = hemen ? 1 : 1 - Math.exp(-dt * 5);
  for (const f of ['x', 'y', 'z', 'bx', 'by', 'bz', 'fov']) kamSimdi[f] = yumusat(kamSimdi[f], kamHedef[f], a);
  sarsinti *= Math.exp(-dt * 7);
  const sx = (Math.random() - 0.5) * sarsinti, sy = (Math.random() - 0.5) * sarsinti;
  let x=kamSimdi.x, y=kamSimdi.y, z=kamSimdi.z+geriEk;
  let bx=kamSimdi.bx, by=kamSimdi.by, bz=kamSimdi.bz, f=kamSimdi.fov+fovEk;
  if(kuyrukKadraj){
    const {t,cx,yon,trexZ}=kuyrukKadraj;
    const gir=THREE.MathUtils.smoothstep(t,0,.29);
    const cik=THREE.MathUtils.smoothstep(t,1.88,2.27);
    const oran=gir*(1-cik), dik=k.aspect<1;
    const kenar=2*Math.max(0,.49-k.aspect);
    const merkezZ=Math.max(1.10,trexZ*.50);
    const dikMesafe=11.08+Math.max(0,trexZ-2.65)*1.32+kenar*14;
    x=yumusat(x,cx+yon*(dik?dikMesafe:6.65),oran);
    y=yumusat(y,dik?4.04:2.98,oran);
    z=yumusat(z,merkezZ-(dik?1.92:1.57),oran);
    bx=yumusat(bx,cx,oran);by=yumusat(by,dik?1.60:1.55,oran);bz=yumusat(bz,merkezZ,oran);
    f=yumusat(f,dik?65:47,oran);
  }
  k.position.set(x + sx, y + sy, z);
  k.lookAt(bx,by,bz);
  if (Math.abs(k.fov - f) > 0.01) { k.fov = f; k.updateProjectionMatrix(); }
}
// Bir dünya noktası ekrana sığıyor mu (-1..1)
export function ekranaSigiyor(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(dunya.kamera);
  return Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z < 1;
}
export function gorunum(g) { dunya.kosuGrubu.visible = !!g.kosu; dunya.secimGrubu.visible = !!g.secim; }
export function isikTakip(x) { dunya.gunes.position.x = x - 6; dunya.gunes.target.position.x = x; }
