// Ses: önceden üretilmiş konuşmalar (manifest) + WebAudio ile sentezlenmiş efektler ve müzik.
// Hiçbir ses hatası oyunu durdurmaz.
let ctx = null, ana = null, muzikKazanc = null, konusKazanc = null;
const tampon = {};            // id -> AudioBuffer
let manifest = {};
let sifirTamponu = null;
const konusmaTamponu = id => (id === 'n:0' && sifirTamponu) || tampon[id];
export const durum = { acik: true, muzikAcik: true, sessizMod: false, acildi: false };
let sira = [];                // konuşma kuyruğu
let caliyor = null;           // { k, bitir }

function baslat() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    ana = ctx.createGain(); ana.gain.value = durum.acik ? 0.9 : 0; ana.connect(ctx.destination);
    muzikKazanc = ctx.createGain(); muzikKazanc.gain.value = 0.16; muzikKazanc.connect(ana);
    konusKazanc = ctx.createGain(); konusKazanc.gain.value = 1; konusKazanc.connect(ana);
  } catch (e) { ctx = null; }
  return ctx;
}

// Manifest ve ses dosyalarını yükle; ilerleme geri çağrısı (0..1). Eksik dosya sessizce atlanır.
export async function yukle(ilerle) {
  baslat();
  try { manifest = await (await fetch('ses/manifest.json')).json(); } catch (e) { manifest = {}; }
  const idler = Object.keys(manifest); let bitti = 0;
  await Promise.all(idler.map(async id => {
    try {
      const r = await fetch('ses/' + manifest[id].f);
      const b = await r.arrayBuffer();
      if (ctx) tampon[id] = await new Promise((ok, hata) => ctx.decodeAudioData(b, ok, hata));
    } catch (e) { /* ses yok: sessiz devam */ }
    bitti++; if (ilerle) ilerle(bitti / idler.length);
  }));
}
export const var_mi = id => !!tampon[id];
export const manifestIdleri = () => Object.keys(manifest);
// v7: ses listesinde var mı (liste yüklenemediyse her şey var sayılır, oyun durmaz)
export const manifestteVar = id => !Object.keys(manifest).length || id in manifest;

// Tarayıcı kuralı: ilk dokunuşta çağrılır
export function ac() {
  baslat(); if (!ctx) return;
  durum.acildi = true;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  muzikBaslat();
}
export function durdur() { if (ctx && ctx.state === 'running') return ctx.suspend().catch(() => {}); }
export function surdur() { if (ctx && durum.acildi && ctx.state !== 'running') ctx.resume().catch(() => {}); }
export function sesAcKapa(v) {
  durum.acik = v;
  if (ana && ctx) ana.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.05);
}
export function muzikAcKapa(v) { durum.muzikAcik = v; muzikKis(konusuyorMu()); }
export function ozelSifir(kayit) { sifirTamponu = kayit; }
export async function kaydiCoz(veri) {
  const a = baslat();
  const raw = await a.decodeAudioData(veri);
  const samples = raw.getChannelData(0);
  const adim = Math.floor(raw.sampleRate * .02);
  let ilk = -1, son = 0, peak = 0;
  for (let i = 0; i < samples.length; i += adim) {
    let toplam = 0;
    const bitis = Math.min(samples.length, i + adim);
    for (let j = i; j < bitis; j++) {
      toplam += samples[j] ** 2;
      peak = Math.max(peak, Math.abs(samples[j]));
    }
    if (Math.sqrt(toplam / (bitis - i)) > .008) {
      if (ilk < 0) ilk = i;
      son = bitis;
    }
  }
  if (ilk < 0 || son - ilk < .14 * raw.sampleRate) throw Error('Duyulabilir ses bulunamadı');
  const bas = Math.max(0, ilk - 4 * adim);
  const bitis = Math.min(samples.length, son + 5 * adim);
  const cikti = a.createBuffer(1, bitis - bas, raw.sampleRate);
  const duzey = Math.min(6, .78 / peak);
  const kanal = cikti.getChannelData(0);
  for (let i = 0; i < kanal.length; i++) {
    const yumusak = Math.min(1, i / adim, (kanal.length - 1 - i) / adim);
    kanal[i] = samples[bas + i] * duzey * yumusak;
  }
  return cikti;
}

// ---- Konuşma ----
// id ya da id listesi çalar; hepsi bitince çözülen söz döner. yeniKonus: önceki konuşmayı keser.
export const gunluk = [];   // söylenmek istenen son cümleler (deneme için)
export function konus(idler, yeniKonus = true) {
  if (!Array.isArray(idler)) idler = [idler];
  gunluk.push(idler.join(' ')); if (gunluk.length > 60) gunluk.shift();
  if (durum.sessizMod || !ctx || !durum.acildi) return Promise.resolve();
  if (yeniKonus) konusDurdur();
  return new Promise(bitti => {
    sira.push({ idler: idler.filter(konusmaTamponu), bitti });
    siradaki();
  });
}
function siradaki() {
  if (caliyor || !sira.length) return;
  const g = sira[0];
  if (!g.idler.length) { sira.shift(); g.bitti(); return siradaki(); }
  const id = g.idler.shift();
  try {
    const k = ctx.createBufferSource(); k.buffer = konusmaTamponu(id); k.connect(konusKazanc);
    muzikKis(true);
    let bitirildi = false, zm = null;
    const bitir = () => {
      if (bitirildi) return; bitirildi = true; clearTimeout(zm);
      if (caliyor && caliyor.k !== k) return;   // başka konuşma başlamış: ona dokunma
      caliyor = null;
      if (!sira.length || (sira.length === 1 && !sira[0].idler.length)) muzikKis(false);
      siradaki();
    };
    k.onended = bitir; caliyor = { k, bitir };
    k.start();
    zm = setTimeout(bitir, k.buffer.duration * 1000 + 600); // güvenlik: kuyruk takılmasın
    caliyor.zm = zm;
  } catch (e) { caliyor = null; siradaki(); }
}
export const konusuyorMu = () => !!caliyor || sira.length > 0;
export function konusDurdur() {
  const eski = sira; sira = [];
  if (caliyor) { clearTimeout(caliyor.zm); try { caliyor.k.onended = null; caliyor.k.stop(); } catch (e) {} caliyor = null; }
  eski.forEach(g => g.bitti());
  muzikKis(false);
}
function muzikKis(kis) {
  if (!muzikKazanc || !ctx) return;
  muzikKazanc.gain.setTargetAtTime(durum.muzikAcik ? (kis ? 0.05 : 0.16) : 0, ctx.currentTime, 0.1);
}

// ---- Sentezlenmiş efektler ----
function hazirMi() { return !durum.sessizMod && ctx && durum.acildi; }
function ton(f1, f2, sure, tur = 'sine', ses = 0.3, gecikme = 0) {
  if (!hazirMi()) return;
  try {
    const t0 = ctx.currentTime + gecikme, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tur; o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + sure);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(ses, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + sure);
    o.connect(g); g.connect(ana); o.start(t0); o.stop(t0 + sure + 0.05);
  } catch (e) {}
}
let gurultuTampon = null;
function gurultu(sure, ses = 0.3, filtre = 1200, gecikme = 0) {
  if (!hazirMi()) return;
  try {
    if (!gurultuTampon) {
      gurultuTampon = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = gurultuTampon.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + gecikme, k = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    k.buffer = gurultuTampon; f.type = 'lowpass'; f.frequency.value = filtre;
    g.gain.setValueAtTime(ses, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + sure);
    k.connect(f); f.connect(g); g.connect(ana); k.start(t0, 0, Math.min(sure + 0.05, 0.95));
  } catch (e) {}
}
export const efekt = {
  zipla() { ton(300, 720, 0.18, 'square', 0.12); },
  inis() { ton(160, 60, 0.14, 'sine', 0.35); gurultu(0.1, 0.18, 500); },
  ding() { ton(1175, 1175, 0.12, 'triangle', 0.22); ton(1568, 1568, 0.2, 'triangle', 0.22, 0.07); },
  guc() { [523, 659, 784, 1047].forEach((f, i) => ton(f, f, 0.16, 'triangle', 0.25, i * 0.07)); },
  kirilma() { gurultu(0.4, 0.5, 900); ton(220, 50, 0.3, 'sawtooth', 0.2); },
  ups() { ton(420, 180, 0.28, 'triangle', 0.3); },
  // sevimli, çizgi film gibi kükreme: korkutucu değil
  kukre() { ton(240, 120, 0.5, 'sawtooth', 0.16); ton(250, 140, 0.5, 'square', 0.07, 0.02); ton(520, 330, 0.3, 'triangle', 0.1, 0.05); },
  kutlama() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => ton(f, f, 0.2, 'triangle', 0.25, i * 0.11)); },
  patlama() { gurultu(0.7, 0.6, 1500); ton(180, 40, 0.6, 'sawtooth', 0.3); },
  havai() { gurultu(0.3, 0.3, 4000); ton(900, 200, 0.4, 'sine', 0.15); },
  lavDus() { ton(900, 120, 0.5, 'sine', 0.12); },
  lavInis() { gurultu(0.3, 0.4, 700); ton(120, 40, 0.25, 'sine', 0.3); },
  kapi() { ton(660, 660, 0.1, 'triangle', 0.2); },
  kuyrukSavur() { gurultu(.27,.21,1450); ton(240,980,.21,'sine',.12); },
  kuyrukTemas() { ton(275,125,.17,'triangle',.26); ton(670,440,.15,'sine',.16,.035); gurultu(.22,.14,680,.06); },
  cik() { ton(2200, 2900, 0.07, 'sine', 0.1); ton(2400, 3200, 0.07, 'sine', 0.1, 0.1); },   // kuş cıvıltısı (orman)
  sicrama() { gurultu(0.25, 0.25, 900); ton(500, 200, 0.15, 'sine', 0.12); },   // çamur / su sıçraması
};

// Aynı tema, dört farklı düzenleme. Her dizi dört ölçülük bir ezgi.
const BESTELER = {
  menu: { bpm:94, kok:261.63, tur:'sine', bas:[0,5,9,7], ezgi:[0,4,7,null,9,7,4,null, 5,9,12,null,14,12,9,null, 4,7,12,null,16,14,12,null, 2,7,9,11,14,11,7,null] },
  orman: { bpm:116, kok:293.66, tur:'sine', bas:[0,5,0,7], ezgi:[0,4,7,9,7,null,4,null, 5,9,12,14,12,null,9,null, 7,9,12,16,14,null,12,9, 7,9,7,4,2,4,2,null] },
  col: { bpm:131, kok:261.63, tur:'triangle', bas:[0,1,8,7], ezgi:[0,null,1,4,7,null,4,1, 0,1,4,null,5,7,5,null, 8,null,7,5,4,1,4,null, 7,8,7,4,1,null,0,null] },
  volkan: { bpm:145, kok:220, tur:'triangle', bas:[0,-4,-2,-5], ezgi:[0,null,3,7,10,7,3,null, 0,3,8,7,8,null,3,0, 2,5,10,null,12,10,5,null, 2,5,7,10,7,5,2,null] },
};
let besteAdi = 'menu', final = false, shakerTamponu = null;
let muzikZamanlayici = null, adim = 0, sonrakiZaman = 0;
export function besteyiSec(ad, son = false) {
  if (!BESTELER[ad] || (ad === besteAdi && final === son)) return;
  besteAdi = ad; final = son; adim = 0;
  if (ctx) sonrakiZaman = ctx.currentTime + .12;
}
export const muzikDurumu = () => ({ besteAdi, final, acik: durum.muzikAcik });
function muzikBaslat() {
  if (muzikZamanlayici || !ctx) return;
  sonrakiZaman = ctx.currentTime + 0.1;
  muzikZamanlayici = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (durum.sessizMod || !durum.muzikAcik || !durum.acik) { sonrakiZaman = ctx.currentTime + 0.05; return; }
    if (sonrakiZaman < ctx.currentTime) sonrakiZaman = ctx.currentTime + 0.05; // askıdan dönünce yetişmeye çalışma
    const beste = BESTELER[besteAdi];
    const sn = 30 / (beste.bpm + (final ? 10 : 0));
    while (sonrakiZaman < ctx.currentTime + .14) {
      muzikAdim(adim++, sonrakiZaman, sn, beste);
      sonrakiZaman += sn;
    }
  }, 80);
}
function muzikOsc(f, t0, sure, tur, ses, hedef) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tur; o.frequency.setValueAtTime(f, t0); if (hedef) o.frequency.exponentialRampToValueAtTime(hedef, t0 + sure);
  g.gain.setValueAtTime(.0001, t0);
  g.gain.exponentialRampToValueAtTime(ses, t0 + .007);
  g.gain.exponentialRampToValueAtTime(.0001, t0 + sure);
  o.connect(g); g.connect(muzikKazanc); o.start(t0); o.stop(t0 + sure + 0.02);
}
function shaker(t0, v, frekans) {
  if (!shakerTamponu) {
    shakerTamponu = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .09), ctx.sampleRate);
    const data = shakerTamponu.getChannelData(0);
    for (let i=0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1-i/data.length)**4;
  }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = shakerTamponu; f.type = 'bandpass'; f.frequency.value = frekans; f.Q.value = .5; g.gain.value = v;
  s.connect(f); f.connect(g); g.connect(muzikKazanc); s.start(t0);
}
function muzikAdim(n, t0, sn, beste) {
  const i = n % beste.ezgi.length;
  const adim = i % 8, kok = beste.bas[Math.floor(i/8)];
  const yumusak = besteAdi === 'orman' || besteAdi === 'menu';
  const derece = beste.ezgi[i];
  const frekans = nota => beste.kok * 2 ** (nota / 12);
  if (derece !== null) {
    const f = frekans(derece);
    muzikOsc(f, t0, sn*(yumusak?2.3:1.4), beste.tur, .31);
    muzikOsc(f*(yumusak?3:2), t0, .07, 'sine', .075);
  }
  if (adim === 0 || (!yumusak && adim === 5)) {
    muzikOsc(frekans(kok-12), t0, sn*2.8, 'sine', .37);
  }
  if (yumusak && adim === 4) muzikOsc(frekans(kok+7), t0, sn*2.6, 'sine', .13);
  if (besteAdi === 'menu') return;
  if (adim === 0 || adim === 4 || (final && adim === 6)) {
    muzikOsc(yumusak?185:116, t0, .16, 'sine', final?.58:.36, yumusak?96:48);
  }
  if ([2,6].includes(adim) || (besteAdi === 'col' && adim === 7)) {
    shaker(t0, final?.32:.18, yumusak?4700:2600);
  }
}
