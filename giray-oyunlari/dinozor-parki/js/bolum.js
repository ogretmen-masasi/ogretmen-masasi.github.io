// Bölüm düzeni (elle tasarlanmış parçalar, rastgele sıralı) ve nesne görünümleri
import * as THREE from 'three';
import { SERIT_X, YOL_UZUNLUK, HARFLER, RAKAMLAR, BENZER, BENZER_RAKAM, AYAR } from './ayar.js';
import { manifestteVar } from './ses.js';
import { aktif } from './tema.js';

// Hız, gidilen yola bağlıdır: 12 m/s'den 19,5 m/s'ye yavaşça artar (v1: 9'dan 15'e)
export const hizYol = m => { const t = aktif(); return t.hizBas + t.hizEk * Math.min(1, Math.max(0, m / YOL_UZUNLUK)); };   // v2: %30 daha hızlı; v4: hız bölüme göre (tema.js)
export const BOYUT = { cukur: 2.4, nehir: 4, kaya: 1.7, rampa: 4 };
export const ZIPLAMA = { vy: 11, g: 28 };                 // havada kalma ~0,79 sn
export const HAVA_SURE = 2 * ZIPLAMA.vy / ZIPLAMA.g;
export const KAPI_AKIS = 70;                               // kapıdan önce yavaşlama ve ses mesafesi
const KAPI_ILK = 200, KAPI_ARA = 225, KAPI_SAYI = 7;
export const kapiMesafeleri = () => Array.from({ length: KAPI_SAYI }, (_, i) => KAPI_ILK + i * KAPI_ARA);

function karistir(a, r) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const sec = (a, r) => a[Math.floor(r() * a.length)];

// ---- Harf/sayı soruları: bir koşuda aynı harf ya da sayı iki kez gelmez ----
// v7: sorulan (doğru) değer yalnız sesi olanlardan seçilir; sesi olmayan harfler yanlış seçenek olarak görünür.
// Ses listesi yüklenemediyse (boş) hepsi sorulabilir. Rakamın kaydı yoksa sayı sözcüğü (n:) okunur.
export const sesId = (tur, deger) => tur === 'harf' ? 's:' + deger : (manifestteVar('d:' + deger) || !manifestteVar('n:' + deger) ? 'd:' : 'n:') + deger;
const sesliMi = (tur, deger) => manifestteVar(sesId(tur, deger));
export function kapiHavuzu(r) {
  const secil = (liste, tur) => { const l = liste.filter(x => sesliMi(tur, x)); return karistir(l.length >= 4 ? l : liste, r); };
  const harf = secil(HARFLER, 'harf'), sayi = secil(RAKAMLAR, 'sayi');
  return {
    sonraki(tur) {
      const deger = tur === 'harf' ? harf.shift() : sayi.shift();
      if (deger === undefined) return null;
      return soruKur(tur, deger, r);
    },
  };
}
export function soruKur(tur, deger, r) {
  const benzer = new Set();
  for (const g of (tur === 'harf' ? BENZER : BENZER_RAKAM)) if (g.includes(deger)) g.forEach(x => benzer.add(x));
  const havuz = (tur === 'harf' ? HARFLER : RAKAMLAR).filter(h => h !== deger && !benzer.has(h));
  // iki yanlış seçenek birbirine de benzemesin (ör. b ile d aynı kapıda)
  const yanlis = [];
  for (const x of karistir(havuz, r)) {
    if (yanlis.length >= 2) break;
    if (yanlis.some(y => (tur === 'harf' ? BENZER : BENZER_RAKAM).some(g => g.includes(x) && g.includes(y)))) continue;
    yanlis.push(x);
  }
  return kapiKaristir({ tur, deger, yanlis }, r);
}
// doğru kapının yeri rastgele; dalga tekrarında yeniden karıştırılır
export function kapiKaristir(s, r) {
  const dogruSerit = Math.floor(r() * 3), secenekler = []; let y = 0;
  for (let i = 0; i < 3; i++) secenekler.push(i === dogruSerit ? s.deger : s.yanlis[y++]);
  return { tur: s.tur, deger: s.deger, yanlis: s.yanlis, dogruSerit, secenekler };
}

// ---- Parçalar ----
// Her parça: (r, a) => { uzun, nesneler: [{tip, m(göreli), serit, y?}], olaylar: [...] }
function yumSira(serit, n, m0 = 0, ara = 1.8) { return Array.from({ length: n }, (_, i) => ({ tip: 'yumurta', m: m0 + i * ara, serit })); }
function yayYildiz(serit, m0, n, hiz, tepe = 2.1) { // havada yay biçiminde yıldız dizisi
  return Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n; return { tip: 'yildiz', m: m0 + k * hiz * HAVA_SURE * 0.9, serit, y: 0.9 + Math.sin(k * Math.PI) * tepe }; });
}
const PARCALAR = {
  yum: (r) => ({ uzun: 10, nesneler: yumSira(Math.floor(r() * 3), 6) }),
  yumzig: (r) => { const n = []; let s = Math.floor(r() * 3); for (let i = 0; i < 8; i++) { n.push({ tip: 'yumurta', m: i * 2, serit: s }); if (i % 2 === 1) s = Math.max(0, Math.min(2, s + (r() < 0.5 ? -1 : 1))); } return { uzun: 15, nesneler: n }; },
  yildizSira: (r) => { const sr = Math.floor(r() * 3); return { uzun: 10, nesneler: Array.from({ length: 5 }, (_, i) => ({ tip: 'yildiz', m: i * 2, serit: sr, y: 0.9 })) }; },
  kaya1: (r) => { const k = Math.floor(r() * 3), b = (k + 1 + Math.floor(r() * 2)) % 3; return { uzun: 8, nesneler: [{ tip: 'kaya', m: 4, serit: k }, ...yumSira(b, 4, 0, 2)] }; },
  kaya2: (r) => { const bos = Math.floor(r() * 3); return { uzun: 9, nesneler: [...[0, 1, 2].filter(s => s !== bos).map(s => ({ tip: 'kaya', m: 4, serit: s })), ...yumSira(bos, 5, 0, 2)] }; },
  cukur: (r, a) => { const s = Math.floor(r() * 3); return { uzun: 12, nesneler: [{ tip: 'cukur', m: 5, serit: s }, ...yumSira(s, 2, 0, 1.6), ...yayYildiz(s, 5 - a.hiz * HAVA_SURE * 0.45, 3, a.hiz, 1.4)] }; },
  cukur2: (r) => { const bos = Math.floor(r() * 3); return { uzun: 10, nesneler: [...[0, 1, 2].filter(s => s !== bos).map(s => ({ tip: 'cukur', m: 4, serit: s })), ...yumSira(bos, 5, 0, 2)] }; },
  nehir: (r, a) => ({ uzun: 14, nesneler: [{ tip: 'nehir', m: 5, serit: 1 }, ...yayYildiz(1, 5 - a.hiz * HAVA_SURE * 0.45, 3, a.hiz, 1.5).map(x => ({ ...x, serit: Math.floor(r() * 3) }))] }),
  lav: (r) => { const s = Math.floor(r() * 3), t = (s + 1 + Math.floor(r() * 2)) % 3; return { uzun: 8, nesneler: yumSira(t, 5, 0, 1.8), olaylar: [{ tip: 'lavtopu', m: 0, serit: s }] }; },
  lav2: (r) => { const s = Math.floor(r() * 3); return { uzun: 14, nesneler: yumSira((s + 1) % 3, 4, 0, 2), olaylar: [{ tip: 'lavtopu', m: 0, serit: s }, { tip: 'lavtopu', m: 8, serit: (s + 1) % 3 }] }; },
  rampa: (r, a) => { const s = Math.floor(r() * 3); return { uzun: 4 + a.hiz * HAVA_SURE * 1.3, nesneler: [...yumSira(s, 3, -6, 2), { tip: 'rampa', m: 2, serit: s }, ...yayYildiz(s, 2.3, 6, a.hiz * 1.32, 2.6)] }; },
  // orman: meyve sırası (çilek, muz); her meyve 1 yumurta sayılır
  meyve: (r) => { const s = Math.floor(r() * 3), zig = r() < 0.4; const n = []; let sr = s; for (let i = 0; i < 6; i++) { n.push({ tip: 'meyve', m: i * 1.9, serit: sr, cesit: i % 2 ? 'muz' : 'cilek' }); if (zig && i === 2) sr = (sr + 1 + Math.floor(r() * 2)) % 3; } return { uzun: 12, nesneler: n }; },
  // çöl: vaha (bir şeritte su birikintisi; içinden geçince 3 sn turbo), önünde yumurta sırası onu gösterir
  vaha: (r) => { const s = Math.floor(r() * 3); return { uzun: 10, nesneler: [...yumSira(s, 3, 0, 1.8), { tip: 'vaha', m: 7, serit: s }] }; },
  karisik: (r) => { const p = [0, 1, 2].sort(() => r() - 0.5); return { uzun: 10, nesneler: [{ tip: 'kaya', m: 4, serit: p[0] }, { tip: 'cukur', m: 4, serit: p[1] }, ...yumSira(p[2], 5, 0, 2)] }; },
  slalom: (r,a) => {
    const ilk = r()<.5 ? 0 : 2, son = 2-ilk, ara = Math.max(13,a.hiz*1.31);
    return {uzun:ara+11,nesneler:[
      {tip:'kaya',m:5,serit:1}, {tip:'kaya',m:5,serit:son},
      {tip:'kaya',m:5+ara,serit:1}, {tip:'cukur',m:5+ara,serit:ilk},
      ...yumSira(ilk,4,0,1.55), ...yumSira(son,4,ara,1.55)
    ]};
  },
};
const KATMAN = [  // ilerlemeye göre ağırlıklı havuz
  { bitis: 0.1, ag: { yum: 4, yumzig: 3, yildizSira: 2 } },                                  // ilk ~20 sn: yalnız yumurta, tek tük kaya
  { bitis: 0.3, ag: { yum: 2, yumzig: 2, yildizSira: 1, kaya1: 3, cukur: 3 } },
  { bitis: 0.6, ag: { yum: 1, yumzig: 1, kaya1: 2, kaya2: 1, cukur: 3, nehir: 2, lav: 2, rampa: 2, cukur2: 1, karisik: 1 } },
  { bitis: 9, ag: { yum: 1, kaya1: 2, kaya2: 2, cukur: 2, nehir: 2, lav: 2, lav2: 2, rampa: 2, cukur2: 2, karisik: 2 } },
];

export function yolUret(r, usta=false) {
  const nesneler = [], olaylar = [], kapilar = [], havuz = kapiHavuzu(r);
  const kapiM = kapiMesafeleri();
  kapiM.forEach((m, i) => { const s = havuz.sonraki(i % 2 === 0 ? 'harf' : 'sayi'); kapilar.push({ tip: 'kapi', m, ...s }); });
  const yasak = kapiM.map(m => [m - KAPI_AKIS - 12, m + 30]);
  let m = 45, son = '', yumurtaSayisi = 0;
  const bitis = YOL_UZUNLUK - 70;
  while (m < bitis) {
    const z = yasak.find(([a, b]) => m + 5 > a && m < b);
    if (z) { m = z[1]; continue; }
    const k = KATMAN.find(x => m / YOL_UZUNLUK < x.bitis), ek = aktif().ekParca;
    const agirliklar = {...k.ag,...ek};
    if(usta&&m>220) agirliklar.slalom=7;
    const adaylar = Object.entries(agirliklar).filter(([ad]) => ad !== son && !(ad.startsWith('kaya') && m < 110));
    let top = adaylar.reduce((t, [, w]) => t + w, 0), x = r() * top, secilen = adaylar[0][0];
    for (const [ad, w] of adaylar) { x -= w; if (x <= 0) { secilen = ad; break; } }
    son = secilen;
    const hiz = hizYol(m), p = PARCALAR[secilen](r, { hiz });
    const bas = m + (p.nesneler.some(n => n.m < 0) ? 7 : 0);
    if (yasak.some(([a, b]) => bas + p.uzun + 6 > a && bas < b)) { m = yasak.find(([a, b]) => bas + p.uzun + 6 > a && bas < b)[1]; continue; }
    for (const n of p.nesneler) nesneler.push({ ...n, m: bas + n.m });
    let lavSon = 0;
    for (const o of (p.olaylar || [])) { olaylar.push({ ...o, m: bas + o.m }); lavSon = Math.max(lavSon, bas + o.m + Math.max(hiz, 6) * 1.5); } // topun iniş yeri de parçanın parçası
    // engeller arasında en az ~1,3 sn tepki payı
    const sonraki = Math.max(bas + p.uzun, lavSon) + hiz * 1.3 + 3;
    m = sonraki + (sonraki - m) * (1 / (aktif().siklik || 1) - 1);   // v5: ormanda engeller daha seyrek (volkanda değişmez)
  }
  nesneler.forEach(n => { if (n.tip === 'yumurta' || n.tip === 'meyve') yumurtaSayisi++; });
  nesneler.sort((a, b) => a.m - b.m); olaylar.sort((a, b) => a.m - b.m);
  return { nesneler, olaylar, kapilar, havuz, yumurtaSayisi };
}

// ---- Görünümler (geometri ve malzemeler paylaşılır) ----
const G = {}, M = {}, T = {};
function haloTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function yumurtaTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff3d6'; g.fillRect(0, 0, 128, 128);
  const renkler = ['#4fc3f7', '#ff7aa8', '#7bd88f', '#ffb347'];
  for (let i = 0; i < 18; i++) { g.fillStyle = renkler[i % 4]; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 7, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function okTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#ffee33'; g.strokeStyle = '#7a3b00'; g.lineWidth = 8; g.beginPath();
  g.moveTo(64, 8); g.lineTo(116, 70); g.lineTo(82, 70); g.lineTo(82, 120); g.lineTo(46, 120); g.lineTo(46, 70); g.lineTo(12, 70); g.closePath(); g.fill(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function lavTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ff5a00'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#ffd24d' : '#d83a00'; g.beginPath(); g.ellipse(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 8, 2 + Math.random() * 6, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function suTex(koyu, acik, kopuk) {   // çamur / dere yüzeyi
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = koyu; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 3 ? acik : kopuk; g.beginPath(); g.ellipse(Math.random() * 64, Math.random() * 64, 3 + Math.random() * 9, 1.5 + Math.random() * 3, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function cilekTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ff2d4b'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffe680';
  for (let y = 4; y < 64; y += 9) for (let x = (y % 18 ? 4 : 8); x < 64; x += 9) { g.beginPath(); g.ellipse(x, y, 1.6, 2.4, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function kaktusYuzTex() {   // gülen yüz (gözler + gülümseme), saydam zemin
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#1e2a12'; for (const x of [44, 84]) { g.beginPath(); g.ellipse(x, 52, 9, 12, 0, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; for (const x of [47, 87]) { g.beginPath(); g.arc(x, 48, 3.5, 0, 7); g.fill(); }
  g.strokeStyle = '#1e2a12'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(64, 70, 22, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  g.fillStyle = 'rgba(255,120,150,0.7)'; for (const x of [30, 98]) { g.beginPath(); g.ellipse(x, 74, 9, 6, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function yarikTex() {   // kanyon yarığı: ortası çok koyu, kenara doğru kızıl
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#a4532c'); gr.addColorStop(0.22, '#4a1e10'); gr.addColorStop(0.5, '#120604'); gr.addColorStop(0.78, '#4a1e10'); gr.addColorStop(1, '#a4532c');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
function kutukUcTex() {   // kütük kesiti: halkalar
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#e8c48a'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#a8743e'; g.lineWidth = 2;
  for (let r = 6; r < 32; r += 6) { g.beginPath(); g.arc(32, 32, r, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function hazirla() {
  if (G.kaya) return;
  T.halo = haloTex(); T.ok = okTex();
  G.kaya = new THREE.DodecahedronGeometry(0.95, 0);
  G.yumurta = new THREE.SphereGeometry(0.34, 14, 10);
  const yildizSekil = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.2 : 0.46; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? yildizSekil.lineTo(x, y) : yildizSekil.moveTo(x, y); }
  G.yildiz = new THREE.ExtrudeGeometry(yildizSekil, { depth: 0.14, bevelEnabled: false }); G.yildiz.translate(0, 0, -0.07);
  G.duz = new THREE.PlaneGeometry(1, 1); G.kutu = new THREE.BoxGeometry(1, 1, 1);
  const tel = new THREE.Shape(); tel.moveTo(0, 0); tel.lineTo(RAMPA_UZ, 0); tel.lineTo(RAMPA_UZ, RAMPA_YUK); tel.lineTo(0, 0);
  G.rampa = new THREE.ExtrudeGeometry(tel, { depth: 1.9, bevelEnabled: false }); G.rampa.translate(-RAMPA_UZ / 2, 0, -0.95);
  G.top = new THREE.SphereGeometry(0.8, 16, 12); G.halka = new THREE.RingGeometry(0.55, 0.95, 28);
  M.kaya = new THREE.MeshToonMaterial({ color: 0x8a6a78 });
  M.yumurta = new THREE.MeshToonMaterial({ map: yumurtaTex(), color: 0xffffff, emissive: 0x332a20 });
  M.yildiz = new THREE.MeshBasicMaterial({ color: 0xffe14d });
  M.halo = new THREE.SpriteMaterial({ map: T.halo, color: 0xffd24d, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  M.haloTuruncu = new THREE.SpriteMaterial({ map: T.halo, color: 0xff7a1a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  M.lav = new THREE.MeshBasicMaterial({ map: lavTex() });
  M.kenar = new THREE.MeshToonMaterial({ color: 0x4a2a38 });
  M.rampa = new THREE.MeshToonMaterial({ color: 0xe0a030, emissive: 0x402800 });
  M.ok = new THREE.MeshBasicMaterial({ map: T.ok, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  M.top = new THREE.MeshBasicMaterial({ color: 0xff4a10 });
  M.halka = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const tasDoku = new THREE.TextureLoader().load('resim/doku-bazalt.webp');
  tasDoku.colorSpace = THREE.SRGBColorSpace;
  M.tas = new THREE.MeshStandardMaterial({ color:0x9d8897, map:tasDoku, roughness:.87 });
  M.kaya.map = tasDoku;
  M.golge = new THREE.MeshBasicMaterial({ color: 0x300000, transparent: true, opacity: 0.45, depthWrite: false });
  // ---- orman (v5) ----
  G.kutuk = new THREE.CylinderGeometry(0.62, 0.62, 2.0, 12); G.kutuk.rotateZ(Math.PI / 2);
  G.kutukUc = new THREE.CircleGeometry(0.6, 12);
  G.cilek = new THREE.ConeGeometry(0.34, 0.6, 12); G.cilek.rotateX(Math.PI); G.yaprakcik = new THREE.ConeGeometry(0.3, 0.14, 6);
  G.muz = new THREE.TorusGeometry(0.38, 0.12, 8, 14, Math.PI * 0.9);
  G.hindistan = new THREE.SphereGeometry(0.75, 14, 10);
  G.yuvarlak = new THREE.IcosahedronGeometry(1, 0);
  M.kutuk = new THREE.MeshToonMaterial({ color: 0x8a5530 }); M.kutukUc = new THREE.MeshToonMaterial({ map: kutukUcTex(), side: THREE.DoubleSide });
  M.yosun = new THREE.MeshToonMaterial({ color: 0x6cc24a });
  M.camur = new THREE.MeshBasicMaterial({ map: suTex('#3d220e', '#5a3418', '#9a6a3a') });
  M.su = new THREE.MeshBasicMaterial({ map: suTex('#2f9fe0', '#5cc4f2', '#e8fbff') });
  M.camurKenar = new THREE.MeshToonMaterial({ color: 0x6b3f1c }); M.kabarcik = new THREE.MeshToonMaterial({ color: 0xa8784a, emissive: 0x2a1404 });
  M.ormanKenar = new THREE.MeshToonMaterial({ color: 0x8f8a80 });
  M.ormanRampa = new THREE.MeshToonMaterial({ color: 0x9a6236, emissive: 0x2a1404 });
  M.cilek = new THREE.MeshToonMaterial({ map: cilekTex(), emissive: 0x330008 }); M.cilekYaprak = new THREE.MeshToonMaterial({ color: 0x3fae3a });
  M.muz = new THREE.MeshToonMaterial({ color: 0xffe14d, emissive: 0x403000 });
  M.hindistan = new THREE.MeshToonMaterial({ color: 0x7a4a26 });
  M.halkaOrman = new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  M.golgeOrman = new THREE.MeshBasicMaterial({ color: 0x1a2a10, transparent: true, opacity: 0.4, depthWrite: false });
  M.haloCamur = new THREE.SpriteMaterial({ map: T.halo, color: 0xffd27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.45 });
  M.haloMavi = new THREE.SpriteMaterial({ map: T.halo, color: 0x9fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 });
  // ---- çöl (v6) ----
  G.kaktusGovde = new THREE.CapsuleGeometry(0.55, 0.75, 6, 12); G.kaktusKol = new THREE.CapsuleGeometry(0.2, 0.4, 4, 8);
  G.kemer = new THREE.TorusGeometry(1.04, 0.24, 8, 18, Math.PI);
  G.cali = new THREE.TorusGeometry(0.72, 0.07, 5, 14);
  G.vaha = new THREE.CircleGeometry(1, 24);
  M.kaktus = new THREE.MeshToonMaterial({ color: 0x4caf50 }); M.kaktusYuz = new THREE.MeshBasicMaterial({ map: kaktusYuzTex(), transparent: true, depthWrite: false });
  M.cicek = new THREE.MeshBasicMaterial({ color: 0xff6fae });
  M.colKaya = new THREE.MeshToonMaterial({ color: 0xc0623a });
  M.kumCukur = new THREE.MeshBasicMaterial({ map: suTex('#8a4a22', '#a85e2e', '#c47a42') });
  M.yarik = new THREE.MeshBasicMaterial({ map: yarikTex() });
  M.kumKenar = new THREE.MeshToonMaterial({ color: 0xe0a464 }); M.yarikKenar = new THREE.MeshToonMaterial({ color: 0xb5532e });
  M.colRampa = new THREE.MeshToonMaterial({ color: 0xf0bf78, emissive: 0x3a2008 });
  const patika = new THREE.TextureLoader().load('resim/doku-patika.webp');
  patika.colorSpace = THREE.SRGBColorSpace;
  M.kumTasi = new THREE.MeshStandardMaterial({ color:0xc99b79, map:patika, roughness:.92 });
  M.kumTasiKoyu = new THREE.MeshStandardMaterial({ color:0xaa7355, map:patika, roughness:.9 });
  M.colKaya.map = patika;
  M.cali = new THREE.MeshToonMaterial({ color: 0xc8925a });
  M.vaha = new THREE.MeshBasicMaterial({ map: suTex('#0a64a8', '#1d9ad6', '#8ae0ff') });
  M.sazlik = new THREE.MeshToonMaterial({ color: 0x5cbf4a });
  M.halkaCol = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  M.golgeCol = new THREE.MeshBasicMaterial({ color: 0x5a2a10, transparent: true, opacity: 0.45, depthWrite: false });
  M.haloKum = new THREE.SpriteMaterial({ map: T.halo, color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 });
  M.agacKemer = new THREE.MeshToonMaterial({ color: 0x7a4a2a }); M.kemerYaprak = new THREE.MeshToonMaterial({ color: 0x4caf50 }); M.kemerCicek = new THREE.MeshBasicMaterial({ color: 0xff8fc8 });
}
const orman = () => aktif().id === 'orman';
const col = () => aktif().id === 'col';
const RAMPA_UZ = 4, RAMPA_YUK = 1.1;
export const halo = () => { const s = new THREE.Sprite(M.halo); s.scale.set(1.6, 1.6, 1); return s; };

function kapiTex(metin, renk) {
  const anahtar = metin + renk; if (T[anahtar]) return T[anahtar];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const acik = g.createLinearGradient(0,7,0,248);
  acik.addColorStop(0,'#fffcdf');acik.addColorStop(.21,renk);acik.addColorStop(1,renk);
  g.fillStyle = '#081c2f'; g.beginPath();g.roundRect(4, 5, 248, 248, 38);g.fill();
  g.fillStyle=acik;g.beginPath();g.roundRect(13, 14, 230, 226, 27);g.fill();
  g.lineWidth = 4;g.strokeStyle='#fff8d8';g.stroke();
  g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = '#fff6d9'; g.fillStyle = '#16192c'; g.font = '1000 220px Nunito, "Arial Rounded MT Bold", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeText(metin, 128, 138, 226); g.fillText(metin, 128, 138, 226);   // v7: geniş harf (m, w) taşmasın
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (T[anahtar] = t);
}
const KAPI_RENK = ['#ff4f7b', '#2fb4ff', '#ffc929'];
export const harfMetni = deger => typeof deger === 'number' ? String(deger) : (AYAR.harfBuyuk ? deger.toLocaleUpperCase('tr-TR') : deger);

// nesne verisinden görünüm üretir (konum dünya z'sini oyun belirler)
export function gorunumUret(n) {
  const g = new THREE.Group(); g.userData.n = n;
  switch (n.tip) {
    case 'yumurta': { const e = new THREE.Mesh(G.yumurta, M.yumurta); e.scale.set(1, 1.3, 1); e.castShadow = false; g.add(e); g.position.y = 0.85; break; }
    case 'yildiz': { const s = new THREE.Mesh(G.yildiz, M.yildiz); s.scale.setScalar(1.3); g.add(s, halo()); g.position.y = n.y ?? 1; break; }
    case 'meyve': {
      if (n.cesit === 'muz') { const b = new THREE.Mesh(G.muz, M.muz); b.rotation.z = -Math.PI * 0.45 - 0.3; b.scale.setScalar(1.25); g.add(b); }
      else { const c = new THREE.Mesh(G.cilek, M.cilek); c.scale.setScalar(1.15); const y = new THREE.Mesh(G.yaprakcik, M.cilekYaprak); y.position.y = 0.38; g.add(c, y); }
      const h = halo(); h.scale.set(1.3, 1.3, 1); g.add(h); g.position.y = 0.9; break;
    }
    case 'vaha': {   // su birikintisi + kenarında kum ve saz; parlak mavi ışık
      const su = new THREE.Mesh(G.vaha, M.vaha); su.rotation.x = -Math.PI / 2; su.scale.set(1.0, 1.6, 1); su.position.y = 0.12; g.add(su);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, t = new THREE.Mesh(G.yuvarlak, M.kumKenar); t.scale.set(0.3, 0.12, 0.3); t.position.set(Math.cos(a) * 1.05, 0.04, Math.sin(a) * 1.65); g.add(t); }
      for (const sx of [-1, 1]) for (let j = 0; j < 3; j++) { const sz = new THREE.Mesh(G.kaktusKol, M.sazlik); sz.scale.set(0.35, 1.3, 0.35); sz.position.set(sx * (1.0 + j * 0.08), 0.45, -0.6 + j * 0.5); sz.rotation.z = sx * (0.15 + j * 0.1); g.add(sz); }
      // parlak ışık konmaz: kum zeminde suyu beyaza boğuyordu
      g.userData.su = su; g.position.y = 0; break;
    }
    case 'kaya': if (col() && n.m % 3 >= 1) {   // çölde çoğu kaya gülen kaktüs (üçte biri kızıl kaya)
      const gv = new THREE.Mesh(G.kaktusGovde, M.kaktus); gv.position.y = 0.95; gv.castShadow = true; g.add(gv);
      for (const sx of [-1, 1]) { const kol = new THREE.Mesh(G.kaktusKol, M.kaktus); kol.position.set(sx * 0.68, 1.05 + (sx > 0 ? 0.15 : 0), 0); kol.rotation.z = -sx * 0.35; g.add(kol); }
      const yz = new THREE.Mesh(G.duz, M.kaktusYuz); yz.scale.setScalar(0.95); yz.position.set(0, 1.05, 0.56); g.add(yz);
      const c = new THREE.Mesh(G.yuvarlak, M.cicek); c.scale.setScalar(0.18); c.position.y = 1.9; g.add(c);
      g.userData.kaktus = true; g.position.y = 0; break;
    } else if (col()) { const k = new THREE.Mesh(G.kaya, M.colKaya); k.scale.set(1.15, 1.0, 1.0); k.rotation.y = Math.random() * 3; k.castShadow = true; g.add(k); g.position.y = 0.85; break; }
    else if (orman()) {   // devrilmiş kütük
      const k = new THREE.Mesh(G.kutuk, M.kutuk); k.castShadow = true; g.add(k);
      for (const sx of [-1, 1]) { const u = new THREE.Mesh(G.kutukUc, M.kutukUc); u.rotation.y = sx * Math.PI / 2; u.position.x = sx * 1.001; g.add(u); }
      const ys = new THREE.Mesh(G.yuvarlak, M.yosun); ys.scale.set(0.5, 0.18, 0.4); ys.position.set(0.3, 0.58, 0); g.add(ys);
      g.position.y = 0.62; break;
    } else { const k = new THREE.Mesh(G.kaya, M.kaya); k.scale.set(1.15, 1.0, 1.0); k.rotation.y = Math.random() * 3; k.castShadow = true; g.add(k); g.position.y = 0.85; break; }
    case 'cukur': case 'nehir': {
      const gen = n.tip === 'nehir' ? 6.7 : 1.9, uz = BOYUT[n.tip];
      const orm = orman(), cl = col(), yuzey = orm ? (n.tip === 'nehir' ? M.su : M.camur) : cl ? (n.tip === 'nehir' ? M.yarik : M.kumCukur) : M.lav, kenar = orm ? M.ormanKenar : cl ? (n.tip === 'nehir' ? M.yarikKenar : M.kumKenar) : M.kenar;
      const lav = new THREE.Mesh(G.duz, yuzey); lav.rotation.x = -Math.PI / 2; lav.scale.set(gen, uz, 1); lav.position.y = 0.04; g.add(lav);
      if (orm && n.tip === 'cukur') {   // çamur gölü: yuvarlak çamur kenarı ve kabarcıklar
        const say = Math.max(4, Math.round(gen / 0.45)), kx = Math.max(3, Math.round(uz / 0.45));
        const blob = (x, z) => { const t = new THREE.Mesh(G.yuvarlak, M.camurKenar); const r = 0.24 + Math.random() * 0.1; t.scale.set(r * 1.2, r * 0.9, r * 1.2); t.position.set(x, r * 0.35, z); g.add(t); };
        for (let i = 0; i <= say; i++) for (const sz of [-1, 1]) blob(-gen / 2 + i * gen / say, sz * (uz / 2 + 0.05));
        for (let i = 1; i < kx; i++) for (const sx of [-1, 1]) blob(sx * (gen / 2 + 0.05), -uz / 2 + i * uz / kx);
        for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(G.yuvarlak, M.kabarcik); b.scale.setScalar(0.14 + Math.random() * 0.1); b.position.set((Math.random() - 0.5) * gen * 0.7, 0.1, (Math.random() - 0.5) * uz * 0.6); g.add(b); }
      } else if (orm && n.tip === 'nehir') {   // dere: kenarda yuvarlak taşlar
        for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(G.yuvarlak, kenar); const r = 0.22 + Math.random() * 0.16; t.scale.set(r * 1.3, r * 0.8, r); t.position.set(-gen / 2 + 0.4 + i * (gen - 0.8) / 8, r * 0.4, sz * (uz / 2 + 0.1)); g.add(t); }
      } else if (cl) {   // kum çukuru: yumuşak kum tümsekleri; yarık: iki yanında kırık kızıl kaya
        const say = Math.max(4, Math.round(gen / (n.tip === 'nehir' ? 0.7 : 0.45)));
        for (let i = 0; i <= say; i++) for (const sz of [-1, 1]) { const t = new THREE.Mesh(n.tip === 'nehir' ? G.kaya : G.yuvarlak, kenar); const rr = n.tip === 'nehir' ? 0.3 + Math.random() * 0.15 : 0.26 + Math.random() * 0.1; t.scale.set(rr * 1.3, rr * (n.tip === 'nehir' ? 0.7 : 0.5), rr); t.rotation.y = Math.random() * 3; t.position.set(-gen / 2 + i * gen / say, rr * 0.25, sz * (uz / 2 + 0.08)); g.add(t); }
        if (n.tip === 'cukur') for (const sx of [-1, 1]) for (let i = 1; i < 4; i++) { const t = new THREE.Mesh(G.yuvarlak, kenar); t.scale.set(0.3, 0.14, 0.3); t.position.set(sx * (gen / 2 + 0.06), 0.04, -uz / 2 + i * uz / 4); g.add(t); }
      } else {
        for (const sx of [-1, 1]) { const k = new THREE.Mesh(G.kutu, kenar); k.scale.set(0.2, 0.25, uz + 0.4); k.position.set(sx * (gen / 2 + 0.05), 0.12, 0); g.add(k); }
        for (const sz of [-1, 1]) { const k = new THREE.Mesh(G.kutu, kenar); k.scale.set(gen + 0.3, 0.25, 0.2); k.position.set(0, 0.12, sz * (uz / 2 + 0.05)); g.add(k); }
      }
      { const h = halo(); h.material = orm ? (n.tip === 'nehir' ? M.haloMavi : M.haloCamur) : cl ? M.haloKum : M.haloTuruncu; h.scale.set(gen + 2, 2.2, 1); h.position.y = 0.7; g.add(h); }
      g.userData.yuzey = lav;
      if (n.tip === 'nehir') { const ok = new THREE.Mesh(G.duz, M.ok.clone()); ok.scale.set(1.6, 1.6, 1); ok.position.set(0, 3.3, 0); ok.visible = false; g.add(ok); g.userData.ok = ok; }
      g.position.y = 0; break;
    }
    case 'rampa': {
      const r = new THREE.Mesh(G.rampa, orman() ? M.ormanRampa : col() ? M.colRampa : M.rampa); r.rotation.y = Math.PI / 2; r.castShadow = true; g.add(r);
      if (col()) for (const sx of [-1, 1]) for (let j = 0; j < 3; j++) { const t = new THREE.Mesh(G.yuvarlak, M.colRampa); const s2 = 0.5 + j * 0.18; t.scale.set(0.45, s2, 0.9); t.position.set(sx * 0.95, s2 * 0.4, 1.3 - j * 1.3); g.add(t); }   // kum tepesi: yanlarda yumuşak kum
      break;
    }
    case 'kapi': break;
  }
  g.position.x = n.tip === 'nehir' ? 0 : SERIT_X[n.serit ?? 1];
  return g;
}

export function kapiGorunumu(k) {
  const g = new THREE.Group(); g.userData.kapi = k;
  for (let i = 0; i < 3; i++) {
    const x = SERIT_X[i], d = new THREE.Group(); d.position.x = x;
    if (col()) {   // kum taşı kemer: katmanlı sütunlar ve yuvarlak tepe
      for (const sx of [-1, 1]) { const s = new THREE.Mesh(G.kutu, M.kumTasi); s.scale.set(0.3, 3.9, 0.5); s.position.set(sx * 1.04, 1.95, 0); s.castShadow = true; d.add(s);
        for (const y of [0.9, 2.1, 3.2]) { const b = new THREE.Mesh(G.kutu, M.kumTasiKoyu); b.scale.set(0.34, 0.14, 0.54); b.position.set(sx * 1.04, y, 0); d.add(b); } }
      const ust = new THREE.Mesh(G.kemer, M.kumTasi); ust.position.y = 3.9; ust.scale.set(1, 0.6, 1); d.add(ust);
    } else if (orman()) {   // yapraklı ağaç kemeri
      for (const sx of [-1, 1]) { const s = new THREE.Mesh(G.kutu, M.agacKemer); s.scale.set(0.26, 3.9, 0.36); s.position.set(sx * 1.04, 1.95, 0); s.castShadow = true; d.add(s); }
      for (let j = 0; j < 5; j++) { const y = new THREE.Mesh(G.yuvarlak, M.kemerYaprak); y.scale.set(0.55, 0.42, 0.42); y.position.set(-1.05 + j * 0.525, 4.05 + (j % 2) * 0.12, 0); d.add(y); }
      for (const cx of [-0.8, 0.25, 0.95]) { const c = new THREE.Mesh(G.yuvarlak, M.kemerCicek); c.scale.setScalar(0.13); c.position.set(cx, 4.25, 0.35); d.add(c); }
    } else {
      for (const sx of [-1, 1]) { const s = new THREE.Mesh(G.kutu, M.tas); s.scale.set(0.22, 3.9, 0.5); s.position.set(sx * 1.02, 1.95, 0); s.castShadow = true; d.add(s); }
      const ust = new THREE.Mesh(G.kutu, M.tas); ust.scale.set(2.1, 0.3, 0.6); ust.position.y = 3.95; d.add(ust);
    }
    const levha = new THREE.Mesh(G.duz, new THREE.MeshBasicMaterial({ map: kapiTex(harfMetni(k.secenekler[i]), KAPI_RENK[i]), transparent: true }));
    levha.scale.set(1.98, 1.98, 1); levha.position.set(0, 2.5, 0.15); d.add(levha);
    const isik = new THREE.Sprite(M.halo); isik.scale.set(4, 4, 1); isik.position.set(0, 2.5, 0.3); isik.material = isik.material.clone(); isik.material.opacity = 0.0; d.add(isik);
    g.add(d); (g.userData.kapilar ||= []).push({ d, isik, levha });
  }
  return g;
}
export function lavTopuGorunumu(cesit) {
  const g = new THREE.Group();
  const orm = orman(), cl = col();
  let top;
  if (cl && cesit === 'cali') {   // çalı topu: iç içe halkalar (yuvarlanır)
    top = new THREE.Group();
    for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(G.cali, M.cali); h.rotation.set(i * 0.9, i * 1.7, i * 0.5); top.add(h); }
    const ic = new THREE.Mesh(G.yuvarlak, M.cali); ic.scale.setScalar(0.35); top.add(ic);
    top.scale.setScalar(1.25);
  } else if (cl) { top = new THREE.Mesh(G.kaya, M.colKaya); top.scale.setScalar(0.85); }   // kayalıktan düşen taş
  else top = new THREE.Mesh(orm ? G.hindistan : G.top, orm ? M.hindistan : M.top);
  g.add(top);
  if (!orm && !cl) { const h = new THREE.Sprite(M.haloTuruncu); h.scale.set(3.2, 3.2, 1); g.add(h); }   // ormanda hindistancevizi parlamaz
  const halka = new THREE.Mesh(G.halka, orm ? M.halkaOrman : cl ? M.halkaCol : M.halka); halka.rotation.x = -Math.PI / 2; halka.position.y = 0.06; g.add(halka);
  const golge = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), orm ? M.golgeOrman : cl ? M.golgeCol : M.golge); golge.rotation.x = -Math.PI / 2; golge.position.y = 0.05; g.add(golge);
  g.userData = { top, halka, golge }; return g;
}
export const malzemeler = M;
export const geometriler = G;
