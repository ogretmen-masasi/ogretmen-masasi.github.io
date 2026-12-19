// Koşu ve patron: oyuncu, engeller, çarpışma, T-Rex, güçler, kapılar, otomatik oynatma
import * as THREE from 'three';
import { SERIT_X, YOL_UZUNLUK, GUC_SURE, sinir, yumusat, rastgeleUret } from './ayar.js';
import * as bolum from './bolum.js';
import * as D from './dunya.js';
import * as parc from './parcacik.js';
import * as ses from './ses.js';
import * as model from './model.js';
import * as arayuz from './arayuz.js';
import { biniciyiTak, biniciyiBirak, durus } from './binici.js';
import { TEMAS, TEMAS_SONU, HAMLE_SURESI, kuyruguSavur, kuyrukIziKur, kuyrukIziniCiz, kuyrukIziniGizle } from './kuyruk.js';
import { aktif as temaAktif } from './tema.js';
const orman = () => temaAktif().id === 'orman';
const col = () => temaAktif().id === 'col';
let vahaSon = -9;
let hamSon = -9;

// Modellerin baktığı yön: koşarken -z'ye (ileri) bakmaları için dönüş
export const YON_ILERI = Math.PI, YON_KAMERAYA = 0;
const ZIP = bolum.ZIPLAMA, HAVA = bolum.HAVA_SURE;
const RAMPA_VY = 14.5;
const BOSS_HIZ = 7.5, BOSS_Z = -17, BOSS_BUYUK = 3.0;
const ORTAK = {};   // bir kez kurulup her koşuda yeniden kullanılan geometri ve malzemeler
const GUCLER = ['turbo', 'miknatis', 'kalkan', 'ucma'];
export const YAKALANMA_SINIR = 3;   // v7: T-Rex 3 kez yakalarsa bölüm baştan başlar

export const k = {
  calisiyor: false, faz: 'yok', otomatik: false, tur: 'Triceratops',
  d: 0, t: 0, hiz: 0, serit: 1, x: 0, y: 0, vy: 0, havada: false, havaSure: 0,
  yumurta: 0, yildiz: 0, yakalanma: 0, carpma: 0, yakin: 0.25, guc: null, gucKalan: 0, kalkan: false,
  dokunulmaz: 0, yakalaniyor: 0, kapiSayac: 0, dogruKapi: 0, yanlisKapi: 0, sigdi: true,
};
let level = null, rastgele = null, aktif = [], kapilar = [], lavlar = [], oi = 0, ni = 0, ki = 0;
let oyuncu = null, trex = null, balon = null, kanat = null, hizCarpan = 1, kapiCarpan = 1, sendeCarpan = 1;
let zipTampon = 0, serMesafe = 0, tozSayac = 0, saldiriSayac = 5, ucmaYuk = 0, ucmaYildizSayac = 0, ucmaBitisPayi = 0, gucOnceki = null;
let konusSayac = 0, zipla2Konuldu = new Set(), yarimSoyledi = false, sersemYildiz = null, patron = null, kayaMesh = null;
let kapiHavuz = null;
let kuyrukIzi = null;

const grup = () => D.dunya.kosuGrubu;
const hizHedefFn = () => k.faz === 'patron' || k.faz === 'patronGiris' || k.faz === 'bitis' ? BOSS_HIZ : bolum.hizYol(k.d);

// ---------- Kurulum ----------
// Sahneden çıkarken yalnız bu nesneye özel kaynakları serbest bırak (paylaşılanlara dokunma)
function nesneKaldir(a) { grup().remove(a.mesh); const o = a.mesh.userData.ok; if (o) o.material.dispose(); }
function kapiKaldir(g) { grup().remove(g.mesh); for (const c of (g.mesh.userData.kapilar || [])) { c.isik.material.dispose(); c.levha.material.dispose(); } }
function lavKaldir(l) { grup().remove(l.mesh); if (l.mesh.userData.golge) l.mesh.userData.golge.geometry.dispose(); }
function temizle() {
  k.kuyrukHamlesi = null;
  D.kuyrukKamerasi(null);
  if(kuyrukIzi)kuyrukIziniGizle(kuyrukIzi);
  for (const a of aktif) nesneKaldir(a);
  for (const g of kapilar) kapiKaldir(g);
  for (const l of lavlar) lavKaldir(l);
  aktif = []; kapilar = []; lavlar = [];
  for (const o of [oyuncu, trex]) if (o) {grup().remove(o.kok); biniciyiBirak(o); model.serbestBirak(o);}
  if (kayaMesh) { grup().remove(kayaMesh); kayaMesh = null; }
  if (sersemYildiz) { grup().remove(sersemYildiz); sersemYildiz = null; }
  oyuncu = trex = balon = kanat = null; parc.temizle();
}

export function kosuBaslat(tur, tohum, usta = false) {
  temizle(); bolum.hazirla(); ses.besteyiSec(temaAktif().id);
  const t0 = tohum ?? ((Math.random() * 1e9) | 0);
  rastgele = rastgeleUret(t0); level = bolum.yolUret(rastgele, usta); kapiHavuz = level.havuz;
  Object.assign(k, {
    calisiyor: true, faz: 'kosu', tur, d: 0, t: 0, hiz: 0, serit: 1, x: 0, y: 0, vy: 0, havada: false, havaSure: 0,
    yumurta: 0, yildiz: 0, yakalanma: 0, carpma: 0, yakin: 0.25, guc: null, gucKalan: 0, kalkan: false,
    dokunulmaz: 0, yakalaniyor: 0, soru:null,sonKapi:null,kapiSayac: 0, dogruKapi: 0, yanlisKapi: 0, tohum: t0, kaybetti: false,
    biniciYon: 0, kuyrukHamlesi: null, kuyrukIsabet: 0, kapiYakalanma: null,
  });
  oi = ni = ki = 0; hizCarpan = kapiCarpan = sendeCarpan = 1; zipTampon = 0; ucmaYuk = 0; ucmaBitisPayi = 0; trexSaldiriKalan = 0; saldiriSayac = 5; yarimSoyledi = false; zipla2Konuldu = new Set(); patron = null; gucOnceki = null;
  oyuncu = model.klonla(tur, 3.72); oyuncu.kok.rotation.y = YON_ILERI; grup().add(oyuncu.kok);
  biniciyiTak(oyuncu,tur);
  if(!kuyrukIzi)kuyrukIzi=kuyrukIziKur(grup());
  model.oynat(oyuncu, 'Run'); oyuncu.kok.position.set(0, 0, 0);
  trex = model.klonla('Trex', 3.2); trex.kok.rotation.y = YON_ILERI; grup().add(trex.kok); model.oynat(trex, 'Run');
  // koruyucu balon ve kanatlar
  if (!ORTAK.balonG) {
    ORTAK.balonG = new THREE.SphereGeometry(1.25, 18, 14); ORTAK.balonM = new THREE.MeshBasicMaterial({ color: 0x66ddff, transparent: true, opacity: 0.22, depthWrite: false });
    ORTAK.kanatG = new THREE.BoxGeometry(1.7, 0.06, 0.9); ORTAK.kanatM = new THREE.MeshToonMaterial({ color: 0xfff1ff, emissive: 0x6a4a80, side: THREE.DoubleSide });
    ORTAK.kayaM = new THREE.MeshToonMaterial({ color: 0x9a7a88 });
  }
  balon = new THREE.Mesh(ORTAK.balonG, ORTAK.balonM);
  balon.position.y = 1.1; balon.visible = false; oyuncu.kok.add(balon);
  kanat = new THREE.Group(); kanat.position.y = 1.5; kanat.visible = false;
  for (const s of [-1, 1]) { const w = new THREE.Group(), p = new THREE.Mesh(ORTAK.kanatG, ORTAK.kanatM); p.position.x = s * 0.85; w.add(p); w.position.x = s * 0.35; w.userData.s = s; kanat.add(w); }
  oyuncu.kok.add(kanat);
  hamSon = -9; vahaSon = -9; D.temaUygula(temaAktif().id);
  D.gorunum({ kosu: true, secim: false }); D.patronGorunumu(false); D.kameraModu('kosu'); D.kameraGuncelle(0, true);
  arayuz.sayilar(0, 0); arayuz.tehlike(0); arayuz.yol(0); arayuz.guc(null, 0); arayuz.ipucu(false);
  tumunuYerlestir(0);
}
export function kosuBitir() { k.calisiyor = false; temizle(); }

// ---------- Girdi ----------
export function tus(yon) {
  if (!k.calisiyor || k.yakalaniyor > 0 || k.faz === 'patronGiris' || k.faz === 'bitis') return;
  if(k.kuyrukHamlesi){k.kuyrukHamlesi.girdi=yon;return;}
  const oncekiSerit = k.serit;
  if (yon === 'sol') k.serit = Math.max(0, k.serit - 1);
  else if (yon === 'sag') k.serit = Math.min(2, k.serit + 1);
  else if (yon === 'yukari') {
    if (k.guc === 'ucma') return;
    if (!k.havada) ziplat(ZIP.vy); else zipTampon = 0.18;
  }
  if(k.serit!==oncekiSerit)k.biniciYon=Math.sign(k.serit-oncekiSerit);
}
function ziplat(vy) {
  k.vy = vy; k.havada = true; k.havaSure = 0; ses.efekt.zipla();
  const e = model.oynat(oyuncu, 'Jump', { tek: true, hiz: 1 });
  if (e) e.timeScale = Math.max(0.5, e.getClip().duration / (2 * vy / ZIP.g));
}

// ---------- Güncelleme ----------
export function guncelle(dt, hizli = false) {
  if (!k.calisiyor) return;
  k.t += dt; k.soru=null;
  if(k.kuyrukHamlesi){kuyrukHamlesiGuncelle(dt,k.kuyrukHamlesi,hizli);return;}
  if (k.otomatik) otomatikKarar(dt);
  // hız
  const hedefCarpan = (k.guc === 'turbo' ? 1.5 : 1);
  hizCarpan = yumusat(hizCarpan, hedefCarpan, 1 - Math.exp(-dt * 4));
  kapiCarpan = yumusat(kapiCarpan, kapiYavaslat() ? 0.66 : 1, 1 - Math.exp(-dt * 3));
  sendeCarpan = yumusat(sendeCarpan, 1, 1 - Math.exp(-dt * 2.5));
  const hedefHiz = k.yakalaniyor > 0 ? 0 : hizHedefFn() * hizCarpan * kapiCarpan * sendeCarpan;
  k.hiz = yumusat(k.hiz, hedefHiz, 1 - Math.exp(-dt * (k.yakalaniyor > 0 ? 6 : 3)));
  if (k.hiz < 0.01) k.hiz = 0;
  k.d += k.hiz * dt;
  k.dokunulmaz = Math.max(0, k.dokunulmaz - dt);

  oyuncuGuncelle(dt);
  if (k.yakalaniyor > 0) yakalanmaGuncelle(dt);
  else if (k.faz === 'kosu') { seviyeGuncelle(dt); yakinGuncelle(dt); }
  else { if (k.faz === 'patron') yakinGuncelle(dt); patronGuncelle(dt); }   // v7: patronda da çarpmalar T-Rex'i yaklaştırır
  nesneleriGuncelle(dt);
  kapilariGuncelle(dt);
  lavlariGuncelle(dt);
  gucGuncelle(dt);
  trexGuncelle(dt);
  tumunuYerlestir(dt);
  D.propGuncelle(k.d, dt); D.yolKaydir(k.d, k.t);
  // arayüz
  arayuz.sayilar(k.yumurta, k.yildiz); arayuz.yol(k.d / YOL_UZUNLUK);
  if (!hizli) {
    model.guncelleMikser(oyuncu, dt); model.guncelleMikser(trex, dt);
    k.biniciYon*=Math.exp(-dt*3.8);
    durus(oyuncu,dt,{kosuyor:k.hiz>1,havada:k.havada||ucmaYuk>.2,zipHiz:k.vy,solSag:k.biniciYon});
    // hız hissi: hızlandıkça görüş açısı genişler, hafif titreşim ve rüzgâr çizgileri
    const hizOran = Math.max(0, Math.min(1, (k.hiz - 12) / 7.5));
    D.kameraEk((k.guc === 'turbo' ? 9 : 0) + hizOran * 5, k.havada && k.y > 2.2 ? 1.8 : 0);
    if (k.faz === 'kosu' && k.hiz > 13) { D.sars(0.03 + hizOran * 0.03); if (k.guc !== 'turbo' && Math.random() < dt * (3 + hizOran * 7)) parc.etki.hizCizgisi(k.x + (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 3), 0.6 + Math.random() * 2.5, -3 - Math.random() * 6); }
    parcacikEfektleri(dt);
  }
  // ekrana sığma bilgisi (test için)
  if (k.test) k.sigdi = [-3.3, 3.3].every(x => D.ekranaSigiyor(x, 0, 0) && D.ekranaSigiyor(x, 2.3, 0)) && D.ekranaSigiyor(k.x, 2.4 + k.y, 0);
}

function oyuncuGuncelle(dt) {
  const hx = SERIT_X[k.serit];
  const onceki = k.x; k.x = yumusat(k.x, hx, 1 - Math.exp(-dt * 14)); if (Math.abs(k.x - hx) < 0.003) k.x = hx;
  if (zipTampon > 0) { zipTampon -= dt; }
  // zıplama fiziği
  if (k.havada) {
    k.havaSure += dt; k.vy -= ZIP.g * dt; k.y += k.vy * dt;
    if (k.y <= 0 && k.vy < 0) {
      const sure = k.havaSure; k.y = 0; k.vy = 0; k.havada = false; k.rampaUcus = false;
      if (sure > 0.25) { ses.efekt.inis(); parc.etki.toz(k.x, 0); D.sars(0.22); }
      if (k.guc !== 'ucma') model.oynat(oyuncu, 'Run', { hiz: sinir(k.hiz / 10, 0.7, 1.8) });
      if (zipTampon > 0 && k.guc !== 'ucma') { zipTampon = 0; ziplat(ZIP.vy); }
    }
  }
  // uçma: yüksekte süzül
  const ucmaHedef = (k.guc === 'ucma' && k.gucKalan > 1.0) ? 3.3 : 0;
  ucmaYuk = yumusat(ucmaYuk, ucmaHedef, 1 - Math.exp(-dt * 3));
  if (ucmaYuk < 0.02 && ucmaHedef === 0) ucmaYuk = 0;
  const gy = k.y + ucmaYuk;
  const kok = oyuncu.kok;
  kok.position.set(k.x, gy, 0);
  const fark = hx - k.x;
  kok.rotation.z = sinir(fark,-1.8,1.8)*.11; kok.rotation.y = YON_ILERI - fark * 0.12;
  if (k.guc === 'ucma' || ucmaYuk > 0.1) { kok.rotation.x = -0.12; }
  else kok.rotation.x = k.havada ? -Math.sign(k.vy) * 0.08 : 0;
  // sendeleme: kısa yanıp sönme
  const yan = k.dokunulmaz > 0 && k.dokunulmaz < 3 && k.guc !== 'turbo' && k.yakalaniyor <= 0;
  kok.visible = !(yan && Math.floor(k.t * 14) % 2 === 0 && k.dokunulmaz < 1.2);
  // koşu hızı hareket hızına bağlı
  if (!k.havada && k.guc !== 'ucma' && oyuncu.aktifAd === 'Run' && oyuncu.aktif) oyuncu.aktif.timeScale = sinir(k.hiz / 10, 0.7, 1.8);
  balon.visible = k.kalkan; if (k.kalkan) { balon.scale.setScalar(1 + Math.sin(k.t * 6) * 0.04); }
  kanat.visible = k.guc === 'ucma' || ucmaYuk > 0.3;
  if (kanat.visible) for (const w of kanat.children) w.rotation.z = w.userData.s * Math.sin(k.t * 14) * 0.5;
  D.isikTakip(k.x);
}

function kapiYavaslat() { return kapilar.some(g => g.akis > 60 && g.durum < 3 && g.m - k.d < g.akis && g.m - k.d > -1); }

// ---------- Bölüm akışı ----------
function seviyeGuncelle(dt) {
  const on = k.d + 125;
  while (ni < level.nesneler.length && level.nesneler[ni].m <= on) nesneEkle(level.nesneler[ni++]);
  while (ki < level.kapilar.length && level.kapilar[ki].m <= on) kapiEkle(level.kapilar[ki++], bolum.KAPI_AKIS);
  while (oi < level.olaylar.length && level.olaylar[oi].m <= k.d) { lavBirak(level.olaylar[oi].serit); oi++; }
  // yolun yarısı
  if (!yarimSoyledi && k.d >= YOL_UZUNLUK / 2) { yarimSoyledi = true; ses.konus(temaAktif().yarim); }
  // nehir yaklaşınca "Zıpla!" ve ok
  let ok = false;
  for (const a of aktif) if (a.tip === 'nehir' && !a.gecti) {
    const dm = a.im - k.d;
    if (dm < 38 && dm > 4) { ok = true; if (!zipla2Konuldu.has(a)) { zipla2Konuldu.add(a); ses.konus(temaAktif().ziplaSes || 'g:zipla'); } }
    if (a.mesh.userData.ok) { const o = a.mesh.userData.ok; o.visible = dm < 38 && dm > 2; o.material.opacity = Math.floor(k.t * 6) % 2 ? 1 : 0.25; o.position.y = 3.3 + Math.sin(k.t * 8) * 0.25; }
  }
  arayuz.ipucu(ok);
  if (k.d >= YOL_UZUNLUK) patronBaslat();
}
function nesneEkle(v) {
  const mesh = bolum.gorunumUret(v); grup().add(mesh);
  aktif.push({ v, tip: v.tip, mesh, im: v.m, ix: SERIT_X[v.serit ?? 1], y0: mesh.position.y, alindi: false, gecti: false, etkisiz: false });
}
function ekNesne(tip, serit, im, y) { // çalışırken eklenen yıldız vb.
  const v = { tip, serit, y, m: im }; const mesh = bolum.gorunumUret(v); grup().add(mesh);
  aktif.push({ v, tip, mesh, im, ix: SERIT_X[serit], y0: y, alindi: false, gecti: false, etkisiz: false });
}

const yarim = { kaya: 0.95, cukur: bolum.BOYUT.cukur / 2 + 0.2, nehir: bolum.BOYUT.nehir / 2 + 0.2, rampa: 0.6 };
function nesneleriGuncelle(dt) {
  const px = k.x, yEtkin = k.y + ucmaYuk, merkezY = yEtkin + 0.9;
  const mik = k.guc === 'miknatis';
  for (let i = aktif.length - 1; i >= 0; i--) {
    const a = aktif[i], dm = a.im - k.d;
    if (dm < -10) { nesneKaldir(a); aktif.splice(i, 1); continue; }
    if (a.alindi || a.etkisiz) continue;
    if (a.tip === 'yumurta' || a.tip === 'yildiz' || a.tip === 'meyve') {
      if (mik && dm < 11 && dm > -1.5 && Math.abs(a.ix - px) < 4.6) a.cek = true;
      if (a.cek) { const f = 1 - Math.exp(-dt * 9); a.ix = yumusat(a.ix, px, f); a.y0 = yumusat(a.y0, merkezY, f); a.im = yumusat(a.im, k.d, f); }
      const ddm = a.im - k.d;
      if (Math.abs(ddm) < 1.0 && Math.abs(a.ix - px) < 1.15 && Math.abs(a.y0 - merkezY) < 1.5) {
        a.alindi = true; a.mesh.visible = false;
        if (a.tip === 'yildiz') k.yildiz++; else k.yumurta++;
        ses.efekt.ding();
        if (a.tip === 'meyve') {   // v5: meyve 1 yumurta sayılır, "ham!" ve renkli patlama
          const z = k.d - a.im, renk = a.v.cesit === 'muz' ? 0xffe14d : 0xff2d4b;
          parc.sacil(a.ix, a.y0, z, 22, { renk, renk2: 0x7dff6a, hiz: 5, omur: 0.6, boyut: 0.4, yercekimi: 3 });
          parc.sacil(a.ix, a.y0, z, 10, { renk: 0xff8fc8, renk2: 0x4dd2ff, hiz: 3.5, omur: 0.5, boyut: 0.3, yercekimi: 2 });
          if (k.t - hamSon > 2.2 && !ses.konusuyorMu()) { hamSon = k.t; ses.konus('g:ham'); }
        } else parc.etki.toplama(a.ix, a.y0, k.d - a.im, a.tip === 'yildiz' ? 0xffe14d : 0xfff2d6);
      }
      continue;
    }
    if (a.tip === 'vaha') {   // v6 çöl: vahanın içinden yerde geçince 3 sn turbo (başka güç yoksa)
      if (!a.gecti && Math.abs(dm) < 1.4 && Math.abs(px - a.ix) < 1.1 && yEtkin < 0.5) {
        a.gecti = true; ses.efekt.sicrama();
        parc.sacil(px, 0.3, -dm, 26, { renk: 0x5ad2f0, renk2: 0xe8fbff, hiz: 4.5, yukari: 5, omur: 0.7, boyut: 0.45, yercekimi: 10 });
        if ((k.guc === null || k.guc === 'turbo') && k.faz === 'kosu') { gucVer('turbo', 3); if (k.t - vahaSon > 4 && !ses.konusuyorMu()) { vahaSon = k.t; ses.konus('g:vaha'); } }
      }
      continue;
    }
    if ((a.tip === 'cukur' || a.tip === 'nehir') && !a.sicradi && dm < -yarim[a.tip] && (orman() || col()) && (a.tip === 'nehir' || Math.abs(px - a.ix) < 1.15)) {
      a.sicradi = true;   // v5: çamur/dere üstünden geçince sıçrar; v6 çölde kum savrulur
      const su = a.tip === 'nehir' && orman(), kum = col();
      if (!kum) ses.efekt.sicrama();
      parc.sacil(px, 0.3, -dm - yarim[a.tip], 18, { renk: kum ? 0xd99a5a : su ? 0x5cc4f2 : 0x7a4a26, renk2: kum ? 0xf5d49a : su ? 0xe8fbff : 0xa8784a, hiz: 4, yukari: 4, omur: 0.6, boyut: 0.4, yercekimi: 10 });
    }
    if (Math.abs(px - a.ix) > (a.tip === 'nehir' ? 99 : 1.15) && a.tip !== 'nehir') continue;
    const ay = Math.abs(dm);
    if (a.tip === 'kaya' && ay < yarim.kaya + 0.4 && yEtkin < 1.0) {
      if (k.guc === 'turbo') kayaKir(a); else if (carp('kaya')) { /* çarpıldı */ }
    } else if ((a.tip === 'cukur' || a.tip === 'nehir') && ay < yarim[a.tip] && yEtkin < 0.35) {
      carp(a.tip);
    } else if (a.tip === 'rampa' && ay < 0.6 && yEtkin < 0.3 && !a.gecti && !k.havada) {
      a.gecti = true; ziplat(RAMPA_VY); k.rampaUcus = true; ses.efekt.guc(); parc.etki.toplama(a.ix, 0.5, 0, 0xffb347);
    }
  }
}
function kayaKir(a) {
  a.alindi = true; a.mesh.visible = false; ses.efekt.kirilma(); D.sars(0.3);
  const o = orman();   // ormanda kütük kırılır, talaş saçılır
  if (a.mesh.userData.kaktus) {   // v6 çöl: kaktüs kenara savrulur (yeşil yaprak + pembe çiçek)
    parc.sacil(a.ix, 1.0, k.d - a.im, 20, { renk: 0x4caf50, renk2: 0x9be07a, hiz: 6, yukari: 4, omur: 0.9, boyut: 0.4, yercekimi: 10 });
    parc.sacil(a.ix, 1.8, k.d - a.im, 8, { renk: 0xff6fae, renk2: 0xffc0dc, hiz: 4, yukari: 5, omur: 0.9, boyut: 0.35, yercekimi: 8 }); return;
  }
  const cl = col();
  parc.sacil(a.ix, 0.8, k.d - a.im, 22, { renk: o ? 0xc08a4a : cl ? 0xc0623a : 0x8a6a78, renk2: o ? 0xf0d49a : cl ? 0xf0b080 : 0xc09aa8, hiz: 6, omur: 0.9, boyut: o ? 0.35 : 0.5, yercekimi: 12 });
}
function carp(kaynak) {
  if (k.dokunulmaz > 0 || k.guc === 'turbo' || (k.guc === 'ucma' && ucmaYuk > 0.5) || k.yakalaniyor > 0) return false;
  if (k.kalkan) { // bir çarpmayı yutar ve patlar
    k.kalkan = false; k.dokunulmaz = 0.9; ses.efekt.patlama(); parc.etki.patlama(k.x, 1.1, 0, 0x66ddff); D.sars(0.2); return false;
  }
  k.carpma++; k.sonCarpma = kaynak + '@' + k.d.toFixed(0) + ' y=' + k.y.toFixed(2) + ' serit=' + k.serit + ' x=' + k.x.toFixed(2) + ' guc=' + k.guc; k.dokunulmaz = 1.0 + 0.05; sendeCarpan = 0.45;
  ses.efekt.ups(); D.sars(0.35);
  parc.sacil(k.x, 1, 0, 10, { renk: 0xff7a1a, renk2: 0xffd24d, hiz: 4, omur: 0.5, boyut: 0.4, yercekimi: 4 });
  // v8: her çarpma (çukur, dere/yarık, kaya, lav) bir yakalanmadır; yakinGuncelle bu karede yakalar (1'in üstü, azalma payı için)
  if (k.faz === 'kosu' || k.faz === 'patron') k.yakin = 1.2;
  return true;
}

// ---------- T-Rex (kovalayan) ----------
function yakinGuncelle(dt) {
  k.yakin -= (k.guc === 'turbo' ? 0.14 : 0.010) * dt;   // v7: 0.018'di; çarpmalar daha geç unutulur (dokunmadan kazanılmasın)
  k.yakin = Math.max(0.12, k.yakin);
  if(k.yakin>=1)yakala();
}
function yakala(dogruSes=null) {
  if(k.yakalaniyor>0)return;
  k.yakin=1; k.yakalanma++; zipTampon=0;
  k.kaybetti=k.yakalanma>=YAKALANMA_SINIR;
  k.yakalaniyor=k.kaybetti ? (dogruSes?4.1:2.6) : (dogruSes?2.65:2.0);
  if(dogruSes){
    k.sonKapi.yakalandi=true;
    const T=trex.kok;
    k.kapiYakalanma={sure:k.yakalaniyor,mesafe:T.position.z,yan:T.position.x,boy:T.scale.x};
    ses.konus(['g:yanlis',dogruSes]);
    ses.efekt.ups();
  }else{
    ses.konus(k.kaybetti?'g:olmadi':'g:yakaladi');
    ses.efekt.kukre();
  }
  if(k.kaybetti)k.kayipGeriCagri?.('basla');
  trexSaldir(k.faz==='patron'?'Idle':'Run');
  model.oynat(oyuncu,'Idle');k.havada=false;k.y=0;k.vy=0;
}
function yakalanmaGuncelle(dt) {
  k.yakalaniyor -= dt;
  if (k.yakalaniyor <= 0 && k.kaybetti) { k.yakalaniyor = 0; if (k.kayipGeriCagri) k.kayipGeriCagri('bitti'); return; }
  if (k.yakalaniyor <= 0) {
    k.yakalaniyor = 0; k.kapiYakalanma=null; k.yakin = 0.2; k.dokunulmaz = 2.5; sendeCarpan = 0.8;
    model.oynat(oyuncu, 'Run'); model.oynat(trex, k.faz === 'patron' ? 'Idle' : 'Run');
  }
}
let trexSaldiriKalan = 0, trexSonraki = 'Run';
function trexSaldir(sonra) { model.oynat(trex, 'Attack', { tek: true }); trexSaldiriKalan = 1.0; trexSonraki = sonra; }

function kuyrukHamlesiBaslat(odul) {
  if(!oyuncu?.kuyruk?.length||!trex||k.yakalaniyor>0)return false;
  const yon=k.x<-.72 ? 1 : -1;
  const {x,z}=trex.kok.position;
  k.kuyrukHamlesi={
    t:0,yon,x,z,odul,nokta:null,cx:k.x,trexZ:z,
    oyuncuY:oyuncu.kok.position.y,girdi:null,
  };
  trexSaldiriKalan=0;
  saldiriSayac=Math.max(saldiriSayac,3);
  model.oynat(oyuncu,'Idle',{gecis:.14});
  model.oynat(trex,'Run',{gecis:.10});
  arayuz.tehlike(0);
  return true;
}
const ucNoktasi=new THREE.Vector3(), temasYeri=new THREE.Vector3();
function kuyrukHamlesiGuncelle(dt,h,hizli) {
  const T=trex.kok;
  const once=h.t;
  h.t=Math.min(HAMLE_SURESI,h.t+dt);
  const t=h.t, ileri=THREE.MathUtils.smoothstep(t,.17,.79);
  const bekle=t>=TEMAS&&t<TEMAS_SONU;
  const hazirlan=Math.sin(Math.PI*THREE.MathUtils.smoothstep(Math.min(t,TEMAS),0,TEMAS))*.105;
  const P=oyuncu.kok;
  P.position.set(k.x,yumusat(h.oyuncuY,0,THREE.MathUtils.smoothstep(t,0,.46)),0);
  P.visible=true;
  P.rotation.set(-.11*ileri+hazirlan,YON_ILERI-h.yon*.24*ileri,h.yon*.12*hazirlan);
  model.guncelleMikser(oyuncu,bekle?0:dt*.58);
  kuyruguSavur(oyuncu,h.yon,t);
  oyuncu.kuyruk.at(-1).localToWorld(ucNoktasi.copy(oyuncu.kuyrukUcu));
  if(once<.58&&t>=.58)ses.efekt.kuyrukSavur();

  if(!h.nokta){
    // Burnu savrulan kuyruğun ucuna denk getirmek için iki modeli aynı uzayda ölç.
    T.position.set(0,0,0);
    T.rotation.set(-.38*ileri,YON_ILERI+h.yon*.14*ileri,0);
    T.scale.set(1.04,yumusat(1.04,.86,ileri),1.04);
    const burun=trex.model.localToWorld(temasYeri.set(-h.yon*.04,.46,.89));
    const ucYakin=THREE.MathUtils.smoothstep(t,.66,TEMAS);
    const hedefX=yumusat(k.x+h.yon*.36,ucNoktasi.x-burun.x,ucYakin);
    const hedefZ=yumusat(3.28,ucNoktasi.z-burun.z,ucYakin);
    T.position.set(yumusat(h.x,hedefX,ileri),0,yumusat(h.z,hedefZ,ileri));
    model.guncelleMikser(trex,dt*.71);
  }
  if(t>=TEMAS&&!h.nokta){
    h.nokta=ucNoktasi.clone();
    h.temasX=T.position.x;h.temasZ=T.position.z;h.temasDonus=T.rotation.y;
    k.kuyrukIsabet++;
    k.yakin=Math.min(k.yakin,.12);
    k.sonKapi.hamle=true;
    ses.efekt.kuyrukTemas();
    if(!hizli){
      parc.sacil(h.nokta.x,h.nokta.y,h.nokta.z,42,{renk:0xffcf64,renk2:0xfff3c5,hiz:4.4,yukari:1.4,omur:.74,boyut:.33,yercekimi:1.6,kay:false});
      D.sars(.16);
    }
    model.oynat(trex,'Jump',{tek:true,hiz:1.05,gecis:.07});
  }
  if(h.nokta){
    const v=sinir((t-TEMAS_SONU)/.88,0,1), itme=1-(1-v)**2.7;
    const dus=Math.sin(Math.PI*v), geriZ=Math.max(5.70,h.temasZ+2.09);
    T.position.set(h.temasX+h.yon*.63*itme,.58*dus,yumusat(h.temasZ,geriZ,itme));
    T.rotation.set(yumusat(-.38,0,v)+.53*dus,yumusat(h.temasDonus,YON_ILERI-.18,v)+h.yon*.4*dus,h.yon*.24*dus);
    T.scale.set(1.04,yumusat(.86,1.04,v),1.04);
    model.guncelleMikser(trex,bekle?0:dt*.92);
    if(once<1.66&&t>=1.66&&!hizli)parc.etki.toz(T.position.x,T.position.z);
  }
  if(!hizli){
    h.trexZ=T.position.z;
    D.kameraEk(0,0);
    D.kuyrukKamerasi(h);
    durus(oyuncu,bekle?0:dt,{kosuyor:false,solSag:h.yon*(t<TEMAS?-.32:.38)});
    kuyrukIziniCiz(kuyrukIzi,oyuncu,h);
  }
  if(t>=HAMLE_SURESI){
    k.kuyrukHamlesi=null;
    D.kuyrukKamerasi(null);
    kuyrukIziniGizle(kuyrukIzi);
    k.y=0;k.vy=0;k.havada=false;
    k.dokunulmaz=Math.max(k.dokunulmaz,.32);
    T.rotation.set(0,YON_ILERI-.18,0);T.scale.setScalar(1.04);
    model.oynat(oyuncu,'Run');
    model.oynat(trex,'Run');
    gucVer(h.odul);
    if(h.girdi)tus(h.girdi);
  }
}

function trexGuncelle(dt) {
  if (!trex) return;
  if (k.faz === 'patron' || k.faz === 'bitis') {
    const hata=k.kapiYakalanma;
    if(hata&&k.yakalaniyor>0){
      const t=hata.sure-k.yakalaniyor;
      const ileri=THREE.MathUtils.smoothstep(t,0,.47);
      const geri=THREE.MathUtils.smoothstep(t,hata.sure-.52,hata.sure);
      const oran=ileri*(1-geri);
      const yana=k.x>.35?-.88:.88;
      const T=trex.kok;
      T.position.set(yumusat(hata.yan,k.x+yana,oran),0,yumusat(hata.mesafe,-3.75,oran));
      T.scale.setScalar(yumusat(hata.boy,1.50,oran));
      T.rotation.y=YON_KAMERAYA;
      return;
    }
    if (trexSaldiriKalan > 0) {
      trexSaldiriKalan -= dt;
      if (trexSaldiriKalan <= 0 && k.faz === 'patron' && patron && patron.evre !== 'sersem') model.oynat(trex, trexSonraki);
    }
    return;
  }
  if (k.faz === 'patronGiris') return;
  const yak = k.yakalaniyor > 0;
  // v2: yaklaştıkça belirgin biçimde öne gelir ve büyür (uzakta ekranın altında kalır)
  const yanEkran = D.dunya.kamera.aspect > 1.2, uzak = 1 - k.yakin;
  const hz = yak ? 2.15 : (yanEkran ? 2.05 + uzak * 2.6 : 2.74 + uzak * 3.72);
  const hedefX = sinir(k.x * .56 - (yanEkran ? 1.45 : .91),-3.3,2.4);
  const hx = yak ? sinir(k.x + (k.x>.35?-1.05:1.05),-3.28,3.28) : yumusat(trex.kok.position.x, hedefX, 1 - Math.exp(-dt * 3));
  trex.kok.position.set(hx, 0, yumusat(trex.kok.position.z, hz, 1 - Math.exp(-dt * (yak ? 7 : 3))));
  trex.kok.rotation.set(0,YON_ILERI-.18,0); trex.kok.scale.setScalar(0.99 + Math.min(1, k.yakin) * 0.23);
  arayuz.tehlike(yak ? 1 : Math.max(0, (k.yakin - 0.4) / 0.6));
  if (trex.aktifAd === 'Run' && trex.aktif) trex.aktif.timeScale = sinir(k.hiz / 9, 0.7, 1.7);
  if (trexSaldiriKalan > 0) { trexSaldiriKalan -= dt; if (trexSaldiriKalan <= 0 && !yak) model.oynat(trex, trexSonraki); }
  if (!yak) {
    saldiriSayac -= dt;
    if (saldiriSayac <= 0) { saldiriSayac = 6 + rastgele() * 3; ses.efekt.kukre(); trexSaldir('Run'); }
  }
}

// ---------- Güçler ----------
export function gucVer(ad, sure = GUC_SURE) {   // v6: süre seçilebilir (vaha 3 sn)
  if (ad === 'kalkan') { k.kalkan = true; }
  else { k.gucKalan = k.guc === ad ? Math.max(k.gucKalan, sure) : sure; k.guc = ad; gucOnceki = null; if (ad === 'ucma' && oyuncu && !k.havada) model.oynat(oyuncu, 'Run'); }
  ses.efekt.guc();
}
function gucGuncelle(dt) {
  if (k.guc) {
    k.gucKalan -= dt;
    if (k.guc === 'ucma') {
      ucmaYildizSayac -= dt;
      if (ucmaYildizSayac <= 0 && k.gucKalan > 1.2 && k.faz === 'kosu') { ucmaYildizSayac = 0.4; ekNesne('yildiz', k.serit, k.d + 15, 3.7); }
      if (k.gucKalan <= 1.0 && !ucmaBitisPayi) { // inişte altında engel olmasın
        ucmaBitisPayi = 1;
        for (const a of aktif) if (a.im - k.d > -1 && a.im - k.d < k.hiz * 2.6 && (a.tip === 'kaya' || a.tip === 'cukur' || a.tip === 'nehir')) { a.etkisiz = true; a.mesh.visible = false; parc.etki.toz(a.ix, k.d - a.im); }
        for (const l of lavlar) if (l.durum === 0) l.iptal = true;
      }
      if (k.gucKalan <= 0) k.dokunulmaz = Math.max(k.dokunulmaz, 0.8);
    }
    if (k.gucKalan <= 0) { const ucmaydi = k.guc === 'ucma'; k.guc = null; k.gucKalan = 0; ucmaBitisPayi = 0; if (ucmaydi && !k.havada && k.yakalaniyor <= 0) model.oynat(oyuncu, 'Run'); }
    if (k.guc === 'turbo') k.dokunulmaz = Math.max(k.dokunulmaz, 0.2);
  }
  if (k.guc) arayuz.guc(k.guc, k.gucKalan / GUC_SURE); else if (k.kalkan) arayuz.guc('kalkan', 1); else arayuz.guc(null, 0);
}
function parcacikEfektleri(dt) {
  tozSayac -= dt;
  if (tozSayac <= 0 && !k.havada && k.guc !== 'ucma' && k.hiz > 1) { tozSayac = 0.13; parc.sacil(k.x, 0.1, 0.4, 2, { renk: 0xb59a86, renk2: 0x8a7468, hiz: 0.8, yukari: 0.6, omur: 0.45, boyut: 0.4, yercekimi: 0 }); }
  if (k.guc === 'turbo') { parc.etki.alev(k.x, 0.9, 1.2); parc.etki.alev(k.x, 1.3, 1.5); parc.etki.hizCizgisi(k.x + (Math.random() - 0.5) * 6, 0.5 + Math.random() * 3, -4 - Math.random() * 6); }
  if (k.faz === 'kosu' || k.faz === 'patron') if (Math.random() < dt * 6) {
    if (orman()) {   // kelebek ve yaprak süzülür
      const kel = Math.random() < 0.4, x = (Math.random() - 0.5) * 18, z = -Math.random() * 40;
      parc.sacil(x, kel ? 1 + Math.random() * 2 : 4 + Math.random() * 3, z, 1, kel ? { renk: 0xff8fc8, renk2: 0xffe14d, hiz: 1.2, yukari: 1, omur: 1.6, boyut: 0.35, yercekimi: -0.3 } : { renk: 0x7dd34a, renk2: 0xe0c040, hiz: 0.8, omur: 2, boyut: 0.3, yercekimi: 1.2 });
    } else if (col()) {   // v6: yerde savrulan sıcak kum
      parc.sacil((Math.random() - 0.5) * 18, 0.2 + Math.random() * 0.6, -Math.random() * 40, 2, { renk: 0xe8b878, renk2: 0xc8864a, hiz: 1.5, omur: 1.4, boyut: 0.35, yercekimi: 0.2 });
    } else parc.etki.kivilcim((Math.random() - 0.5) * 16, 0.5, -Math.random() * 40);
  }
}

// ---------- Kapılar (harf ve sayı) ----------
function kapiEkle(veri, akis, mAyri) {
  const mesh = bolum.kapiGorunumu(veri); grup().add(mesh);
  kapilar.push({ veri, mesh, m: mAyri ?? veri.m, akis, durum: 0, tur: veri.tur });
}
function kapilariGuncelle(dt) {
  for (let i = kapilar.length - 1; i >= 0; i--) {
    const g = kapilar[i], dm = g.m - k.d;
    g.mesh.position.z = k.d - g.m; g.mesh.visible = dm > -1.0;
    if (dm < -12) { kapiKaldir(g); kapilar.splice(i, 1); continue; }
    const id = bolum.sesId(g.veri.tur, g.veri.deger);
    if (g.durum === 0 && dm <= g.akis) { g.durum = 1; ses.konus(['g:bul', id]); }
    if (g.durum === 1 && dm <= g.akis * 0.38) { g.durum = 2; ses.konus(id); }
    if (g.durum>0 && g.durum<3 && dm>0.2) k.soru=id;
    if (g.durum < 3 && dm <= 0.2) {
      g.durum = 3;
      let sec = 0, en = 9; SERIT_X.forEach((x, s) => { const f = Math.abs(x - k.x); if (f < en) { en = f; sec = s; } });
      kapiSonuc(g, sec);
    }
    if (g.parlama > 0) { g.parlama -= dt; for (const c of g.mesh.userData.kapilar) { c.isik.material.opacity = 0; } const c = g.mesh.userData.kapilar[g.parlamaSerit]; c.isik.material.opacity = Math.max(0, g.parlama)*.36; c.isik.scale.setScalar(2.1 + (1.5 - g.parlama) * 2); }
  }
}
function kapiSonuc(g, sec) {
  const v = g.veri, dogru = sec === v.dogruSerit; k.kapiSayac++;k.sonKapi={dogru,cevap:v.deger,t:k.t};
  const secId = bolum.sesId(v.tur, v.secenekler[sec]), dogruId = bolum.sesId(v.tur, v.deger);
  ses.efekt.kapi();
  if (dogru) {
    k.dogruKapi++; g.parlama = 1.5; g.parlamaSerit = sec;
    parc.etki.isik(SERIT_X[sec], 2.2, k.d - g.m);
    if (k.faz === 'kosu') {
      const ad = GUCLER[Math.floor(rastgele() * GUCLER.length)];
      const hamle=kuyrukHamlesiBaslat(ad);
      ses.konus([secId, 'g:aferin', 'g:' + ad]);
      if(hamle)g.mesh.visible=false;
      else gucVer(ad);
    } else { ses.konus([secId, 'g:aferin']); ses.efekt.guc(); }
    if (patron && patron.evre === 'kapiBekle') { patron.sonuc = true; }
  } else {
    k.yanlisKapi++; g.parlama = 0;
    if (patron && patron.evre === 'kapiBekle') { patron.sonuc = false; }
    yakala(dogruId);
  }
}

// ---------- Düşen lav topu ----------
function lavBirak(serit, sure = 1.5, cesit) {   // v6: çöl patronunda cesit 'cali' (yuvarlanan çalı topu)
  const mesh = bolum.lavTopuGorunumu(cesit); grup().add(mesh);
  const hizT = Math.max(k.hiz, 6);
  lavlar.push({ mesh, serit, t: sure, toplam: sure, m0: k.d + hizT * sure, durum: 0, puddle: 0, cali: cesit === 'cali' });
  if (cesit === 'cali') ses.efekt.cik(); else ses.efekt.lavDus();
}
function lavlariGuncelle(dt) {
  for (let i = lavlar.length - 1; i >= 0; i--) {
    const l = lavlar[i], x = SERIT_X[l.serit], z = k.d - l.m0, u = l.mesh.userData;
    l.mesh.position.set(x, 0, z);
    if (l.iptal) { lavKaldir(l); lavlar.splice(i, 1); continue; }
    if (l.durum === 0) {
      l.t -= dt; const oran = Math.max(0, l.t / l.toplam);
      if (l.cali) { u.top.position.set(0, 0.95 + Math.abs(Math.sin(oran * Math.PI * 3)) * 1.6 * oran, -oran * 34); u.top.rotation.x += dt * 9; }   // uzaktan zıplaya zıplaya yuvarlanır; gölgesi iniş yerinde bekler
      else { u.top.position.y = 0.8 + oran * oran * 18; u.top.rotation.x += dt * 5; }
      u.golge.scale.setScalar(0.4 + (1 - oran) * 1.1); u.halka.scale.setScalar(1 + Math.sin(k.t * 14) * 0.08 + oran * 0.3);
      u.halka.material.opacity = 0.55 + Math.floor(k.t * 8) % 2 * 0.3;
      if (l.t <= 0) {
        l.durum = 1; l.puddle = 0.5; u.top.visible = false; u.halka.visible = false;
        if (orman()) { ses.efekt.kirilma(); parc.sacil(x, 0.5, z, 26, { renk: 0x7a4a26, renk2: 0xf5f0e0, hiz: 5, omur: 0.7, boyut: 0.4, yercekimi: 10 }); }
        else if (col()) { ses.efekt.kirilma(); parc.sacil(x, 0.6, z, 28, l.cali ? { renk: 0xc8925a, renk2: 0xf0d49a, hiz: 5, yukari: 3, omur: 0.8, boyut: 0.4, yercekimi: 8 } : { renk: 0xc0623a, renk2: 0xe8b878, hiz: 5, omur: 0.7, boyut: 0.45, yercekimi: 10 }); }
        else { ses.efekt.lavInis(); parc.etki.patlama(x, 0.5, z); }
        D.sars(0.18);
        if (Math.abs(k.x - x) < 1.0 && Math.abs(l.m0 - k.d) < 2.4 && k.y + ucmaYuk < 2.2) carp('lav');
      }
    } else { l.puddle -= dt; u.golge.material.opacity = 0.45; if (l.puddle <= 0) { lavKaldir(l); lavlar.splice(i, 1); } }
  }
}

// ---------- Yerleştirme ----------
function tumunuYerlestir(dt) {
  for (const a of aktif) {
    if (a.alindi) continue;
    const m = a.mesh;
    m.position.x = a.ix; m.position.z = k.d - a.im;
    if (a.tip !== 'cukur' && a.tip !== 'nehir') m.visible = (a.im - k.d) > -1.2 && !a.alindi && !a.etkisiz;   // oyuncuyu geçince kamerayı örtmesin
    if (a.tip === 'meyve') { m.position.y = a.y0 + Math.sin(k.t * 3 + a.im) * 0.1; m.rotation.y += dt * 2.6; }
    else if (a.tip === 'yumurta') { m.position.y = a.y0 + Math.sin(k.t * 3 + a.im) * 0.08; m.rotation.y += dt * 2.4; }
    else if (a.tip === 'yildiz') { m.position.y = a.y0 + Math.sin(k.t * 3 + a.im) * 0.1; m.rotation.y += dt * 2.8; }
    else if (a.tip === 'cukur' || a.tip === 'nehir') { /* lav sabit */ }
  }
  if (trex && k.faz !== 'kosu') { /* patronda ayrıca ayarlanır */ }
}

// ---------- Patron ----------
function patronBaslat() {
  k.kuyrukHamlesi=null;
  if(kuyrukIzi)kuyrukIziniGizle(kuyrukIzi);
  k.faz = 'patronGiris'; ses.besteyiSec(temaAktif().id, true); patron = { t: 0, dalga: 0, evre: 'giris', sayac: 0, kapiNo: 0, volley: 0, bekleyen: [], soru: null, sonuc: null, sersem: 0, tohumSonuc: null };
  D.patronGorunumu(true); ses.konus(temaAktif().patron); arayuz.ipucu(false); arayuz.tehlike(0);
  for (const a of aktif) { a.etkisiz = true; a.mesh.visible = false; }
  kapilar.forEach(g => { g.durum = 3; });
  model.oynat(trex, 'Run'); patron.x0 = trex.kok.position.x; patron.z0 = trex.kok.position.z;
  k.yakin = 0;
}
function trexPatronYerlestir(dt) {
  const p = patron, T = trex.kok;
  if (p.evre === 'giris') {
    const u = sinir(p.t / 3.2, 0, 1), e = u * u * (3 - 2 * u);
    T.position.set(yumusat(p.x0, 5.2, Math.min(1, u * 3)) * (1 - e) + 0 * e, 0, yumusat(p.z0, BOSS_Z, e));
    T.scale.setScalar(yumusat(1, BOSS_BUYUK, e));
    T.rotation.y = YON_ILERI + Math.PI * e; if (trex.aktif && trex.aktifAd === 'Run') trex.aktif.timeScale = 1.6;
  }
}
function patronGuncelle(dt) {
  const p = patron; if (!p) return; p.t += dt;
  const T = trex.kok;
  if (k.faz === 'patronGiris') {
    trexPatronYerlestir(dt);
    if (p.t >= 3.2) { k.faz = 'patron'; p.evre = 'ata'; p.t = 0; p.volley = 0; p.bekleyen = []; T.position.set(0, 0, BOSS_Z); T.rotation.y = YON_KAMERAYA; model.oynat(trex, 'Idle'); ses.efekt.kukre(); p.soru = soruSonraki(); }
    return;
  }
  if (k.faz === 'bitis') { patronBitisGuncelle(dt); return; }
  if (orman()) { if (Math.random() < dt * 8) parc.sacil((Math.random() - 0.5) * 30, 30 + Math.random() * 12, -150, 1, { renk: 0x6cc24a, renk2: 0xc8e04a, hiz: 2, omur: 3, boyut: 1.4, yercekimi: 3, kay: false }); }   // dev ağaçtan yaprak
  else if (col()) { if (Math.random() < dt * 10) parc.sacil((Math.random() - 0.5) * 40, 1 + Math.random() * 4, -120 - Math.random() * 20, 1, { renk: 0xf0c080, renk2: 0xd99a5a, hiz: 2, omur: 3, boyut: 1.2, yercekimi: 0, kay: false }); }   // kanyondan kum savrulur
  else if (Math.random() < dt * 20) parc.sacil((Math.random() - 0.5) * 4, 44, -150, 1, { renk: 0xff7a1a, renk2: 0xffd24d, hiz: 4, yukari: 12, omur: 2.2, boyut: 1.6, yercekimi: 6, kay: false });
  // boss duruşu: kameraya bakar
  // kapı evresinde dev T-Rex geri çekilir: üç kapı da görünsün
  const geri = p.evre === 'kapiBekle' || (p.evre === 'ata' && p.volley >= 2);
  p.bz = yumusat(p.bz ?? BOSS_Z, geri ? BOSS_Z - 48 : BOSS_Z, 1 - Math.exp(-dt * 2.5));
  T.position.set(0, 0, p.bz); T.rotation.y = YON_KAMERAYA;
  if (p.evre === 'ata') {
    const plan = 1.0 + p.volley * 2.2;
    const cs = col() ? 'cali' : undefined;
    while (p.bekleyen.length && p.bekleyen[0].at <= p.t) { lavBirak(p.bekleyen.shift().serit, 1.5, cs); }
    if (p.volley < 2 && p.t >= plan) {
      p.volley++; trexSaldir('Idle'); ses.efekt.kukre();
      // v7: boş şerit hep oyuncunun durmadığı şeritlerden biri: kıpırdamayan oyuncuya top düşer, kaçan kurtulur
      const bos = [0, 1, 2].filter(s => s !== k.serit)[Math.floor(rastgele() * 2)], l = [0, 1, 2].filter(s => s !== bos);
      lavBirak(l[0], 1.6, cs); p.bekleyen.push({ at: p.t + 0.45, serit: l[1] });
    }
    if (p.volley >= 2 && p.t >= 1.0 + 2 * 2.2 + 0.3 && !p.bekleyen.length) { // kapı gelir
      p.evre = 'kapiBekle'; p.sonuc = null; model.oynat(trex, 'Idle');
      kapiEkle(bolum.kapiKaristir(p.soru, rastgele), 40, k.d + 40);
    }
  } else if (p.evre === 'kapiBekle') {
    if (p.sonuc === true) { p.evre = 'kaya'; p.t = 0; kayaOlustur(p.dalga >= 2); }
    else if (p.sonuc === false) { p.evre = 'ata'; p.t = 0; p.volley = 0; p.bekleyen = []; ses.konus('g:dalga', false); }
  } else if (p.evre === 'kaya') {
    const u = sinir(p.t / 1.8, 0, 1);
    kayaMesh.position.set(0, yumusat(14, 2.0 * kayaMesh.scale.x * 0.5, u * u), yumusat(-70, BOSS_Z + 3, u));
    kayaMesh.rotation.x -= dt * 7;
    if (u >= 1) {
      parc.etki.patlama(0, 2, BOSS_Z + 3, orman() ? 0x6cc24a : col() ? 0xe3a866 : 0xb08a98); D.sars(0.5); ses.efekt.patlama();
      if (p.dalga >= 2) { grup().remove(kayaMesh); kayaMesh = null; patronFinal(); }
      else { grup().remove(kayaMesh); kayaMesh = null; p.evre = 'sersem'; p.t = 0; sersemKur(); ses.konus('g:sersem'); model.oynat(trex, 'Death', { tek: true }); }
    }
  } else if (p.evre === 'sersem') {
    if (sersemYildiz) { sersemYildiz.rotation.y += dt * 4; sersemYildiz.position.y = 8.4 + Math.sin(k.t * 5) * 0.2; }
    if (p.t >= 3.2) {
      if (sersemYildiz) { grup().remove(sersemYildiz); sersemYildiz = null; }
      p.dalga++; p.evre = 'ata'; p.t = 0; p.volley = 0; p.bekleyen = []; p.soru = soruSonraki(); model.oynat(trex, 'Idle');
    }
  }
}
function soruSonraki() { // sayı, harf, sayı sırası (koşudaki 7 kapıdan sonra)
  const tur = (7 + patron.kapiNo) % 2 === 0 ? 'harf' : 'sayi'; patron.kapiNo++;
  const s = kapiHavuz.sonraki(tur) || kapiHavuz.sonraki(tur === 'harf' ? 'sayi' : 'harf');
  return s;
}
function kayaOlustur(buyuk) {
  if (orman()) {   // dev dal kırılıp düşer
    kayaMesh = new THREE.Group();
    const dal = new THREE.Mesh(bolum.geometriler.kutuk, bolum.malzemeler.kutuk); dal.scale.set(2.2, 0.55, 0.55); kayaMesh.add(dal);
    for (const x of [-1.6, -0.4, 0.9, 1.9]) { const y = new THREE.Mesh(bolum.geometriler.yuvarlak, bolum.malzemeler.kemerYaprak); y.scale.setScalar(0.7); y.position.set(x, 0.5, 0); kayaMesh.add(y); }
    kayaMesh.scale.setScalar(buyuk ? 3.2 : 2.0); kayaMesh.position.set(0, 14, -70); grup().add(kayaMesh); return;
  }
  if (col()) {   // v6: kum taşı sütun devrilip düşer
    kayaMesh = new THREE.Group();
    const s = new THREE.Mesh(bolum.geometriler.kutu, bolum.malzemeler.kumTasi); s.scale.set(0.9, 2.6, 0.9); kayaMesh.add(s);
    for (const y of [-0.8, 0, 0.8]) { const b = new THREE.Mesh(bolum.geometriler.kutu, bolum.malzemeler.kumTasiKoyu); b.scale.set(0.95, 0.15, 0.95); b.position.y = y; kayaMesh.add(b); }
    kayaMesh.scale.setScalar(buyuk ? 3.2 : 2.0); kayaMesh.position.set(0, 14, -70); grup().add(kayaMesh); return;
  }
  kayaMesh = new THREE.Mesh(bolum.geometriler.kaya, ORTAK.kayaM);
  kayaMesh.scale.setScalar(buyuk ? 3.2 : 2.0); kayaMesh.position.set(0, 14, -70); grup().add(kayaMesh);
}
function sersemKur() {
  sersemYildiz = new THREE.Group();
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(bolum.geometriler.yildiz, bolum.malzemeler.yildiz); m.scale.setScalar(2.2); const a = i / 4 * Math.PI * 2; m.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2); sersemYildiz.add(m); }
  sersemYildiz.position.set(0, 8.4, BOSS_Z); grup().add(sersemYildiz);
}
function patronFinal() {
  k.faz = 'bitis'; patron.evre = 'final'; patron.t = 0; patron.havai = 0;
  ses.efekt.kutlama(); ses.konus(temaAktif().bitti); model.oynat(trex, 'Jump'); k.hizHedefBitis = 0;
  for (const l of lavlar) l.iptal = true;
}
function patronBitisGuncelle(dt) {
  const p = patron, T = trex.kok; T.position.set(0, Math.abs(Math.sin(k.t * 5)) * 0.4, BOSS_Z); T.scale.setScalar(yumusat(T.scale.x, 2.4, 1 - Math.exp(-dt * 2)));
  T.rotation.y = YON_KAMERAYA;
  p.havai -= dt;
  if (p.havai <= 0 && orman()) {   // renkli kuşlar ve yapraklar
    p.havai = 0.3; const x = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 9), y = 3 + Math.random() * 5, z = BOSS_Z - 2 - Math.random() * 8;
    const r = [0xff4d6d, 0x4dd2ff, 0xffe14d, 0x9b6bff][Math.floor(Math.random() * 4)];
    parc.sacil(x, y, z, 34, { renk: r, renk2: r, hiz: 10, yukari: 4, omur: 1.6, boyut: 1.3, yercekimi: -1, kay: false });
    parc.sacil(x, y, z, 18, { renk: 0x3fae3a, renk2: 0xc8e04a, hiz: 6, omur: 2.2, boyut: 1.1, yercekimi: 3, kay: false });
    ses.efekt.cik();
  } else if (p.havai <= 0 && col()) {   // v6: kum fıskiyesi (koyu kanyonun önünde, alçakta) + konfeti
    p.havai = 0.3; const x = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 10), z = BOSS_Z - 3 - Math.random() * 6;
    parc.sacil(x, 0.5, z, 40, { renk: 0xffc46a, renk2: 0xfff0c0, hiz: 3, yukari: 14, yayilma: 0.25, omur: 1.6, boyut: 1.0, yercekimi: 12, kay: false });
    parc.etki.konfeti(x * 0.6, 5 + Math.random() * 3, BOSS_Z + 4, 30);
    ses.efekt.cik();
  } else if (p.havai <= 0) { p.havai = 0.35; parc.etki.havaiFisek((Math.random() - 0.5) * 30, 12 + Math.random() * 16, BOSS_Z - 10 - Math.random() * 20); ses.efekt.havai(); }
  if (p.t >= 5.5 && k.calisiyor) { k.calisiyor = false; k.faz = 'tamam'; if (k.bitisGeriCagri) k.bitisGeriCagri(); }
}

// ---------- Kutlama için dışarıya ----------
export function sonuc() {
  return { yildiz: Math.max(1, 3 - k.yakalanma), yumurta: k.yumurta, toplananYildiz: k.yildiz, sure: k.t };
}
export function kutlamaSahnesiKur() {
  // oyuncu ve T-Rex kameraya bakıp dans eder
  D.patronGorunumu(false); D.gorunum({ kosu: true, secim: false });
  for (const a of aktif) nesneKaldir(a); aktif = [];
  for (const g of kapilar) kapiKaldir(g); kapilar = [];
  for (const l of lavlar) lavKaldir(l); lavlar = [];
  if (kayaMesh) { grup().remove(kayaMesh); kayaMesh = null; }
  if (sersemYildiz) { grup().remove(sersemYildiz); sersemYildiz = null; }
  oyuncu.kok.visible = true; oyuncu.kok.position.set(1.15, 0, 0); oyuncu.kok.scale.setScalar(1.5); oyuncu.kok.rotation.set(0, YON_KAMERAYA, 0); balon.visible = false; kanat.visible = false;
  model.oynat(oyuncu, 'Jump'); if (oyuncu.aktif) { oyuncu.aktif.setLoop(THREE.LoopRepeat, Infinity); oyuncu.aktif.clampWhenFinished = false; oyuncu.aktif.timeScale = 1; }
  trex.kok.position.set(-1.8, 0, -0.5); trex.kok.rotation.set(0, YON_KAMERAYA, 0); trex.kok.scale.setScalar(1.7);
  model.oynat(trex, 'Jump'); if (trex.aktif) { trex.aktif.setLoop(THREE.LoopRepeat, Infinity); trex.aktif.clampWhenFinished = false; }
  arayuz.guc(null, 0); arayuz.ipucu(false); arayuz.tehlike(0);
  D.kameraModu('kutlama', 3.4); D.kameraEk(0, 0); D.kameraGuncelle(0, true);
}
export function kutlamaGuncelle(dt, hizli) {
  k.t += dt; if (!hizli) {
    model.guncelleMikser(oyuncu, dt); model.guncelleMikser(trex, dt);
    durus(oyuncu,dt,{secim:true});
  }
  oyuncu.kok.position.y = 0; oyuncu.kok.position.x = 1.15;
}
export const nesneler = () => aktif; export const lavListe = () => lavlar; export const kapiListe = () => kapilar;
export const trexNesne = () => trex; export const oyuncuNesne = () => oyuncu; export const patronDurum = () => patron;
export const trexMesafe = () => trex ? Math.round((trex.kok.position.z - 0) * 10) / 10 : null;

// ---------- Otomatik oynatma ----------
let otoBekle = 0, otoSon = 0;
function otomatikKarar(dt) {
  if (k.yakalaniyor > 0 || k.faz === 'patronGiris' || k.faz === 'bitis') return;
  otoBekle -= dt; const v = Math.max(k.hiz, 6);
  const bak = v * 1.9 + 4;
  // 1) hedef şerit: kapı varsa doğru kapı
  let hedef = null;
  const kp = kapilar.filter(g => g.durum < 3 && g.m - k.d < g.akis + 40).sort((a, b) => a.m - b.m)[0];
  if (kp) hedef = kp.veri.dogruSerit;
  else if (!k.guc) { const vh = aktif.find(a => a.tip === 'vaha' && !a.gecti && a.im - k.d > 0 && a.im - k.d < bak + 10); if (vh) hedef = SERIT_X.findIndex(x => Math.abs(x - vh.ix) < 0.5); }   // v6: vahaya yönel
  // 2) tehlike haritası
  const kaya = [false, false, false], yakinKaya = [false, false, false];
  const kayaGec = k.guc === 'turbo' || (k.guc === 'ucma' && ucmaYuk > 1);
  for (const a of aktif) {
    if (a.etkisiz || a.alindi || a.tip !== 'kaya') continue;
    const dm = a.im - k.d; if (dm > -2.4 && dm < bak) { const s = SERIT_X.findIndex(x => Math.abs(x - a.ix) < 0.5); if (s >= 0 && !kayaGec) { kaya[s] = true; if (dm < v * 0.9 + 2) yakinKaya[s] = true; } }
  }
  for (const l of lavlar) if (l.durum === 0 && !l.iptal && l.m0 - k.d < bak + 4 && l.m0 - k.d > -3) kaya[l.serit] = true;
  const mevcut = k.serit; let secilen = hedef ?? mevcut;
  if (kaya[secilen]) { // engelli: hedefe en yakın güvenli şerit
    const ad = [0, 1, 2].filter(s => !kaya[s]).sort((a, b) => Math.abs(a - secilen) - Math.abs(b - secilen));
    if (ad.length) secilen = ad[0];
  }
  if (secilen !== k.serit && otoBekle <= 0) {
    const adim = Math.sign(secilen - k.serit), sonraki = k.serit + adim;
    if (yakinKaya[sonraki] && sonraki !== secilen) { /* ara şerit şimdi tehlikeli: bir sonraki karede yeniden dene */ }
    else { k.otoSon = `t=${k.t.toFixed(2)} ${adim < 0 ? 'sol' : 'sag'} mevcut=${mevcut} secilen=${secilen} hedef=${hedef} kaya=${kaya.join()}`; tus(adim < 0 ? 'sol' : 'sag'); otoBekle = 0.16; }
  }
  // 3) zıplama: çukur ve nehir
  if (!k.havada && k.guc !== 'ucma' && k.guc !== 'turbo' && zipTampon <= 0) {
    const yar = v * HAVA * 0.5;
    for (const a of aktif) {
      if (a.etkisiz || a.alindi || (a.tip !== 'cukur' && a.tip !== 'nehir')) continue;
      if (a.tip === 'cukur' && Math.abs(a.ix - SERIT_X[k.serit]) > 0.6 && Math.abs(a.ix - k.x) > 1.3) continue;
      const dm = a.im - k.d;
      if (dm <= yar + 0.35 && dm > yar - 2.2) { tus('yukari'); break; }
    }
  }
}
