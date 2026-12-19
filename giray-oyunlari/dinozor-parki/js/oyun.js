import {park, tempoCarpani, hazir, uyari, skor, ikon} from './park.js';
// Dinozor Parkı - Volkan bölümü: açılış, seçim, ana döngü, girdi, kutlama, deneme arayüzü
import * as THREE from 'three';
import { AYAR, ADAYLAR, TURLER, kayitOku, kayitYaz, YOL_UZUNLUK, acikMi, bekleyenler } from './ayar.js';
import * as D from './dunya.js';
import * as parc from './parcacik.js';
import * as ses from './ses.js';
import * as model from './model.js';
import * as bolum from './bolum.js';
import * as arayuz from './arayuz.js';
import * as kosu from './kosu.js';
import { biniciYukle, biniciVar, biniciSec, biniciyiTak, durus, biniciBakis } from './binici.js';
import { SIRA, TEMALAR, tema, aktif, temaSec, bolumAcik } from './tema.js';

const url = new URLSearchParams(location.search);
const TEST = url.get('test') === '1';
AYAR.harfBuyuk = url.get('harf') === 'buyuk';   // varsayılan küçük harf
const k = kosu.k; k.test = TEST;
let sahne = 'yukleme';            // yukleme | kapak | harita | secim | kosu | patron | kutlama
let duraklatildi = false, gizli = false, seciliTur = null, kayit = kayitOku();
let adaylar = [];                  // seçim ekranındaki dinozorlar
let fps = 60, sonKare = performance.now(), kutlamaSayac = 0, ilkHarita = true, haritaSecim = 'orman', haritaZaman = 0;
const raycast = new THREE.Raycaster();

// ---------- Açılış ----------
async function baslat() {
  const tuval = document.getElementById('tuval');
  try { D.kur(tuval); } catch (e) { console.error('çizici kurulamadı', e); window.uyariGoster && window.uyariGoster('webgl'); return; }
  bolum.hazirla();
  let a = [0, 0, 0];
  const goster = () => arayuz.yuklemeIlerle((a[0] + a[1] + a[2]) / 3);
  const yaz = (i, v) => { a[i] = v; goster(); };
  try { await Promise.all([
    model.yukleHepsi(v => yaz(0, v)),
    ses.yukle(v => yaz(1, v)),
    (async () => {
      await Promise.allSettled([document.fonts.load('900 100px Nunito'),biniciYukle()]);
      yaz(2,1);
    })(),
  ]); } catch (e) { console.error(e); }
  yaz(0, 1); yaz(1, 1); yaz(2, 1);
  secimKur(); hazir();
  D.dunya.r.setAnimationLoop(kare);
  sahne = 'kapak'; window.oyunYuklendi = true;
  arayuz.oynatHazir(() => {
    ses.ac();
    try { const el = document.documentElement; (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {}); } catch (e) {}
    arayuz.oynatGizle(); haritayaGit(true);
  });
  if (TEST) kurTest();
}

// ---------- Harita: orman → çöl → volkan, sırayla açılır ----------
function haritayaGit(konus) {
  sahne = 'harita'; ses.besteyiSec('menu'); seciliTur = null;
  if (kosu.k.calisiyor) kosu.kosuBitir();
  D.gorunum({ kosu: false, secim: false }); D.patronGorunumu(false);
  kayit = kayitOku();
  const acik = id => bolumAcik(id, kayit.bolumler);
  const yeni = SIRA.filter(id => acik(id) && !kayit.gorulenBolum.includes(id));   // kilidi yeni açılanlar: gösteriyle açılır
  haritaSecim = yeni.length ? yeni[yeni.length - 1] : (acik(kayit.sonBolum) ? kayit.sonBolum : SIRA.filter(acik).pop());
  arayuz.haritaKur(SIRA.map(id => ({ id, simge: TEMALAR[id].simge, resim: TEMALAR[id].resim, acik: acik(id) && !yeni.includes(id), yildiz: kayit.bolumler[id].yildiz })),
    kayit.yumurta, haritaDokun, haritaOnayla);
  arayuz.haritaSecili(haritaSecim);
  arayuz.goster(['harita']);
  const z = ++haritaZaman;
  if (yeni.length) {
    for (const id of yeni) kayit.gorulenBolum.push(id);
    kayitYaz(kayit);
    setTimeout(() => { if (sahne !== 'harita' || z !== haritaZaman) return; for (const id of yeni) arayuz.haritaKilitKir(id); ses.efekt.kutlama(); ses.konus(['g:yeniyer', TEMALAR[haritaSecim].ad]); }, 700);
  } else if (konus) ses.konus(ilkHarita ? ['g:merhaba2', 'g:nereye'] : ['g:nereye']);
  ilkHarita = false;
}
function haritaDokun(id) {
  if (sahne !== 'harita') return;
  kayit = kayitOku();
  if (!bolumAcik(id, kayit.bolumler)) { uyari(id==='col'?'Önce ormanı bitir':'Önce çölü bitir'); ses.konus(TEMALAR[id].kilitSes); ses.efekt.ups?.(); return; }
  uyari(""); haritaSecim = id; arayuz.haritaSecili(id); ses.konus(TEMALAR[id].ad); ses.efekt.ding();
}
function haritaOnayla() {
  if (sahne !== 'harita') return;
  kayit = kayitOku(); if (!bolumAcik(haritaSecim, kayit.bolumler)) return;
  temaSec(haritaSecim); D.temaUygula(aktif().id); kayit.sonBolum = haritaSecim; kayitYaz(kayit);
  secimeGit('macera');
}

// ---------- Seçim: dinozorlar sırayla gezilir (ortadaki büyük, yanlardakiler küçük) ----------
let secSira = 0, yakindanBak = true;
const kameraNoktasi=new THREE.Vector3();
function secimKur() {
  const g = D.dunya.secimGrubu;
  adaylar = ADAYLAR.map((tur, i) => {
    const d = model.klonla(tur, 3.5); d.kok.rotation.y = 0;
    biniciyiTak(d,tur);
    d.tur = tur; model.oynat(d, 'Idle'); g.add(d.kok);
    const hedef = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hedef.position.y = 1.3; hedef.userData.aday = i; d.kok.add(hedef); d.hedef = hedef;
    const halka = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.22, 8, 36), new THREE.MeshBasicMaterial({ color: 0x7dff8a, transparent: true, blending: THREE.AdditiveBlending })); halka.rotation.x = Math.PI / 2; halka.position.y = 0.1; halka.visible = false; d.kok.add(halka); d.halka = halka;
    return d;
  });
  arayuz.secimOklari(() => secKaydir(-1), () => secKaydir(1));
  document.getElementById('biniciDugme').onclick = () => {
    if(yumurtaAcik)return;
    biniciSec(!biniciVar());
    secOrtayiGoster(false);ses.efekt.ding();
  };
  document.getElementById('biniciYakin').onclick=()=>{
    if(yumurtaAcik)return;
    yakindanBak=!yakindanBak;
    secimKamerasi();
  };
  arayuz.secGeri(() => { if (sahne === 'secim' && !yumurtaAcik) haritayaGit(false); });
}
// i. dinozorun ortaya göre hedef yeri ve boyu
function secYer(i) {
  const f = i - secSira, dik = innerWidth < innerHeight;
  if (f === 0) return { x: 0, z: 0, s: innerWidth<innerHeight ? 1.08 : 1.24, gor: true };
  const ara = dik ? 3.6 : 5.4;
  return { x: Math.sign(f) * (ara + (Math.abs(f) - 1) * 3), z: -2.2 - (Math.abs(f) - 1) * 2, s: 0.62, gor: false };
}
function secimDuzeni(hemen = true) {
  adaylar.forEach((d, i) => {
    const y = secYer(i); d.kok.visible = y.gor; if(!hemen && y.gor){d.kok.position.x=Math.sign(d.kok.position.x)*.9;d.kok.position.z=0;d.kok.scale.setScalar(y.s*.85)}
    if (hemen) { d.kok.position.set(y.x, 0, y.z); d.kok.scale.setScalar(y.s); }
    d.kok.rotation.y = y.x === 0 ? .65 : -Math.sign(y.x) * 0.6;
  });
  D.dunya.secimGrubu.updateMatrixWorld(true);
  D.kam.noktalar = [[-2.3, 0, 0], [2.3, 0, 0], [0, 3.9, 0], [0, -0.2, 1.6]];
  if (innerWidth >= innerHeight) D.kam.noktalar.push([-4.6, 1.2, -2.2], [4.6, 1.2, -2.2]);   // yan ekranda komşular da görünsün
  secimKamerasi();
}
function secimKamerasi(){
  const d=adaylar[secSira], b=d?.binici;
  const btn=document.getElementById('biniciYakin'), gorunur=!!b&&!d.golge&&biniciVar();
  const portre=gorunur&&yakindanBak;
  document.getElementById('secim').classList.toggle('binici-yakin',portre);
  btn.hidden=!gorunur;
  btn.textContent=portre?'Dinozorun tamamı':'Giray’a yakından bak';
  btn.setAttribute('aria-pressed',String(portre));
  if(portre){
    b.bas.getWorldPosition(kameraNoktasi);
    D.biniciKamerasi(kameraNoktasi.y+.11,kameraNoktasi.z);
  }else D.kameraModu('secim',3.5);
}
function secimeGit(konus, odak) {
  sahne = 'secim'; ses.besteyiSec(tema.id); D.kameraEk(0,0); seciliTur = null;
  if (kosu.k.calisiyor) kosu.kosuBitir();
  kayit = kayitOku();
  for (const d of adaylar) model.boya(d, !acikMi(d.tur, kayit.yumurta));
  secSira = Math.max(0, ADAYLAR.indexOf(odak || kayit.son));
  D.gorunum({ kosu: false, secim: true }); D.patronGorunumu(false); secimDuzeni(true); D.kameraGuncelle(0, true);
  arayuz.goster(['secim']);
  for (const d of adaylar) { d.halka.visible = false; d.kok.position.y = 0; model.oynat(d, 'Idle'); }
  secOrtayiGoster(false);
  if (konus) ses.konus(konus === 'macera' ? [aktif().macera, 'g:secim'] : ['g:secim']);
  if (!odak) setTimeout(yumurtaKontrol, 600);   // açılmış ama çıkmamış dinozor varsa yumurta gelir
}
function secKaydir(yon) {
  if (sahne !== 'secim' || yumurtaAcik) return;
  const yeni = Math.max(0, Math.min(ADAYLAR.length - 1, secSira + yon));
  if (yeni === secSira) return;
  secSira = yeni; secimDuzeni(false); secOrtayiGoster(true);
}
// ortadaki dinozoru seçili yap; kilitliyse kalan yumurtayı söyle
function secOrtayiGoster(konus) {
  const d = adaylar[secSira], acik = !d.golge, kalan = TURLER[d.tur].esik - kayit.yumurta;
  adaylar.forEach((x, j) => { x.halka.visible = false; });
  seciliTur = acik ? d.tur : null;
  durus(d,0,{secim:true});
  const biniciDugme=document.getElementById('biniciDugme');
  biniciDugme.hidden=!acik||!d.binici;
  biniciDugme.textContent=biniciVar()?'Giray biniyor':'Giray’ı bindir';
  biniciDugme.setAttribute('aria-pressed',String(biniciVar()));
  secimKamerasi();
  arayuz.secimBilgi({ sira: secSira, toplam: ADAYLAR.length, acik, kalan, yumurta: kayit.yumurta, aciklar: adaylar.map(x => !x.golge) });
  arayuz.secimOnay(acik, secimiOnayla);
  if (!konus) return;
  if (acik) { model.oynat(d, 'Jump', { tek: true }); setTimeout(() => { if (sahne === 'secim' && !d.golge) model.oynat(d, 'Idle'); }, 1200); ses.konus(TURLER[d.tur].ad); ses.efekt.ding(); }
  else ses.konus(kalan <= 200 ? ['n:' + kalan, 'g:dahayumurta'] : ['g:cokyumurta']);
}
function adayaDokun(i) {
  if (i !== secSira) { secKaydir(i - secSira); return; }
  secOrtayiGoster(true);
}
function secimiOnayla() { if (seciliTur) { kayit = kayitOku(); kayit.son = seciliTur; kayitYaz(kayit); koşuyaBasla(seciliTur); } }

// ---------- Yumurtadan yeni dinozor çıkması ----------
let yumurtaAcik = false;
function yumurtaKontrol() {
  if (yumurtaAcik || (sahne !== 'secim' && sahne !== 'kutlama')) return;
  kayit = kayitOku();
  const id = bekleyenler(kayit)[0]; if (!id) return;
  yumurtaAcik = true; arayuz.secimOnay(false);
  ses.konus('g:yumurtacik');
  arayuz.yumurtaGoster(TURLER[id].renk, () => ses.efekt.kirilma(), () => {
    // çıktı: kaydı hemen yaz (veri kaybı olmasın), sonra yeni dinozoru göster
    kayit = kayitOku(); if (!kayit.cikan.includes(id)) kayit.cikan.push(id); kayit.son = id; kayitYaz(kayit);
    yumurtaAcik = false;
    secimeGit(false, id);
    const d = adaylar[ADAYLAR.indexOf(id)];
    model.oynat(d, 'Jump', { tek: true }); setTimeout(() => { if (sahne === 'secim') model.oynat(d, 'Idle'); }, 1300);
    parc.etki.konfeti(0, 3, 0, 120); ses.efekt.kutlama();
    ses.konus(['g:yenidino', TURLER[id].ad]);
    setTimeout(yumurtaKontrol, 4500);   // bir tane daha bekliyorsa
  });
}

// ---------- Koşu ----------
function koşuyaBasla(tur, tohum) {
  seciliTur = tur; duraklatildi = false;
  kosu.k.bitisGeriCagri = kutlamayaGec;
  kosu.k.kayipGeriCagri = bolumKaybedildi;
  arayuz.olmadi(false);
  arayuz.bolumSimge(aktif().simge);
  kosu.kosuBaslat(tur, tohum ?? (url.get('tohum') ? +url.get('tohum') : undefined), park.tempo === 'usta');
  document.getElementById('biniciKosuPortre').hidden=!biniciVar();
  skor(k,true); arayuz.goster(['kosu']); sahne = 'kosu';
  ses.konus('g:basla');
}
// v7: T-Rex 3 kez yakaladı: kısa yazı ve ses, toplanan yumurtalar kaybolmaz, aynı bölüm baştan
let kayipSayisi = 0;
function bolumKaybedildi(evre) {
  if (evre === 'basla') { arayuz.olmadi(true); return; }
  kayipSayisi++; yumurtaBiriktir(); koşuyaBasla(seciliTur);
}
function kutlamayaGec() {
  if (sahne === 'kutlama') return;   // iki kez çağrılıp kaydın çift yazılmasını önler
  const s = kosu.sonuc(); document.getElementById('sonuc').innerHTML=ikon('tik')+k.dogruKapi+' / '+k.kapiSayac+' kapı';
  kosu.kutlamaSahnesiKur();
  sahne = 'kutlama'; kutlamaSayac = 0;
  // kayıt: veri kaybı olmasın, her okuma/yazma korumalı
  kayit = kayitOku();
  kayit.yildiz += s.toplananYildiz; kayit.yumurta += s.yumurta;
  const sure = Math.round(s.sure); if (!kayit.enIyiSure || sure < kayit.enIyiSure) kayit.enIyiSure = sure;
  if (seciliTur && !kayit.acilan.includes(seciliTur)) kayit.acilan.push(seciliTur);
  const b = kayit.bolumler[tema.id]; b.bitti = true; b.yildiz = Math.max(b.yildiz, Math.min(3, s.yildiz | 0));
  kayitYaz(kayit);
  arayuz.kutlama(s.yildiz, s.yumurta, () => { koşuyaBasla(seciliTur); }, () => { haritayaGit(true); });
  arayuz.goster(['kutlama']);
  ses.efekt.kutlama();
  ses.konus(['n:' + Math.min(200, s.yumurta), 'g:yumurta']);
  parc.etki.konfeti(0, 2, 0, 90);
  setTimeout(() => { if (sahne === 'kutlama') yumurtaKontrol(); }, 3500);
}
// yarıda bırakılan koşunun yumurtaları da birikir
function yumurtaBiriktir() {
  if (!k.calisiyor || !k.yumurta) return;
  kayit = kayitOku(); kayit.yumurta += k.yumurta; kayitYaz(kayit); k.yumurta = 0;
}
function anaSayfa() { kosu.kosuBitir(); sahne = 'kapak'; arayuz.ayakCubuguGoster(); arayuz.yuklemeIlerle(1); arayuz.goster(['yukleme']); arayuz.oynatHazir(() => { arayuz.oynatGizle(); haritayaGit(true); }); D.gorunum({ kosu: false, secim: false }); }

function duraklat(v) {
  if (sahne !== 'kosu' && sahne !== 'patron') return;
  if (v === duraklatildi) return;
  duraklatildi = v; arayuz.goster(v ? ['kosu', 'duraklat'] : ['kosu']);
  if (v) { ses.konusDurdur(); ses.durdur(); } else ses.surdur();
  arayuz.sesSimge(ses.durum.acik);
}
arayuz.duraklatDugme(() => duraklat(true));
arayuz.duraklatMenu(() => duraklat(false), () => { duraklat(false); yumurtaBiriktir(); koşuyaBasla(seciliTur); }, () => { ses.sesAcKapa(!ses.durum.acik);  arayuz.sesSimge(ses.durum.acik); });
document.getElementById('mapBack').onclick=()=>{duraklat(false);yumurtaBiriktir();haritayaGit(true)};
document.addEventListener('visibilitychange', () => {
  gizli = document.hidden;
  if (gizli) { ses.konusDurdur(); if (sahne === 'kosu' || sahne === 'patron') duraklat(true); ses.durdur(); }
  else { sonKare = performance.now(); if (!duraklatildi) ses.surdur(); }
});

// ---------- Ana döngü ----------
function simule(dt, hizli = false) {
  if (sahne === 'kosu' || sahne === 'patron') {
    kosu.guncelle(dt, hizli); if(!hizli)skor(k);
    const yeni = (k.faz === 'patron' || k.faz === 'patronGiris' || k.faz === 'bitis') ? 'patron' : 'kosu';
    if (yeni !== sahne && k.calisiyor) sahne = yeni;
  } else if (sahne === 'secim') {
    const a = 1 - Math.exp(-dt * 9);
    adaylar.forEach((d, i) => { if (!d.kok.visible) return; const y = secYer(i); d.kok.position.x += (y.x - d.kok.position.x) * a; d.kok.position.z += (y.z - d.kok.position.z) * a; d.kok.scale.setScalar(d.kok.scale.x + (y.s - d.kok.scale.x) * a); });
    if (!hizli) for (const d of adaylar) {
      if (!d.kok.visible) continue;
      model.guncelleMikser(d, dt);
      durus(d,dt,{secim:true});
      d.kok.rotation.y = .65 + .16*Math.sin(performance.now()/2400);
    }
  } else if (sahne === 'kutlama') {
    kosu.kutlamaGuncelle(dt, hizli); kutlamaSayac += dt;
    if (!hizli && kutlamaSayac < 6 && Math.random() < dt * 2.5) parc.etki.konfeti((Math.random() - 0.5) * 8, 4 + Math.random() * 2, -1, 20);
  }
  parc.guncelle(dt, (sahne === 'kosu' || sahne === 'patron') ? k.hiz : 0);
}
function kare() {
  const simdi = performance.now(); let dt = (simdi - sonKare) / 1000; sonKare = simdi;
  if (dt > 0.1) dt = 0.1; if (dt <= 0) dt = 1 / 120;
  fps = fps * 0.95 + (1 / dt) * 0.05;
  if(gizli||['kapak','harita'].includes(sahne))return;
  if(!duraklatildi)simule((sahne==='kosu'||sahne==='patron') ? dt*tempoCarpani() : dt);
  D.kameraGuncelle(duraklatildi ? 0 : dt);
  if(sahne==='secim') biniciBakis(adaylar[secSira],D.dunya.kamera,yakindanBak);
  else if(sahne==='kosu'||sahne==='patron'||sahne==='kutlama'){
    biniciBakis(kosu.oyuncuNesne(),D.dunya.kamera,sahne==='kutlama');
  }
  D.dunya.r.render(D.dunya.sahne, D.dunya.kamera);
}
window.addEventListener('resize', () => { D.boyutlandir(); if (sahne === 'secim') secimDuzeni(); D.kameraGuncelle(0, true); });
window.addEventListener('orientationchange', () => setTimeout(() => { D.boyutlandir(); if (sahne === 'secim') secimDuzeni(); D.kameraGuncelle(0, true); }, 250));

// ---------- Girdi: kaydırma, dokunma, klavye ----------
const parmak = new Map();
const EŞİK = 25;
const tuvalOlay = document.getElementById('tuval');
document.addEventListener('contextmenu', e => e.preventDefault());
['gesturestart', 'gesturechange', 'dblclick'].forEach(ad => document.addEventListener(ad, e => e.preventDefault()));
document.addEventListener('touchmove', e => {if(!e.target.closest('dialog')) e.preventDefault()}, { passive: false });
tuvalOlay.addEventListener('pointerdown', e => {
  if (!duraklatildi) ses.surdur();
  parmak.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), tamam: false });
  try { tuvalOlay.setPointerCapture(e.pointerId); } catch (x) {}
});
tuvalOlay.addEventListener('pointermove', e => {
  const p = parmak.get(e.pointerId); if (!p || p.kullanildi) return;   // bir parmak hareketi en çok bir hamle
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (Math.abs(dx) >= EŞİK || -dy >= EŞİK) {          // parmak kalkmadan da algıla
    p.kullanildi = true;
    if (sahne === 'secim') { if (Math.abs(dx) > -dy) secKaydir(dx < 0 ? 1 : -1); }
    else if (Math.abs(dx) > -dy) kosu.tus(dx < 0 ? 'sol' : 'sag'); else kosu.tus('yukari');
  }
});
function bitir(e) {
  const p = parmak.get(e.pointerId); parmak.delete(e.pointerId); if (!p) return;
  if (e.type === 'pointerup' && sahne === 'secim' && !yumurtaAcik && !p.kullanildi && Math.hypot(e.clientX - p.x, e.clientY - p.y) < EŞİK) { secimDokun(e); return; }
  if (e.type === 'pointerup' && (sahne === 'kosu' || sahne === 'patron') && !duraklatildi) {
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.kullanildi && Math.hypot(dx, dy) < EŞİK) kosu.tus('yukari');   // kullanılmamış dokunuş (uzun basma dahil): zıpla
  }
}
tuvalOlay.addEventListener('pointerup', bitir); tuvalOlay.addEventListener('pointercancel', bitir);
window.addEventListener('keydown', e => {
  const t = e.key; if(document.querySelector('dialog[open]'))return;
  if (duraklatildi && t !== 'Escape' && t !== 'p') return;   // duraklatılmışken oyun tuşları çalışmaz
  if (sahne === 'harita') {
    const i = SIRA.indexOf(haritaSecim);
    if (t === 'ArrowLeft' || t === 'ArrowDown') haritaDokun(SIRA[Math.max(0, i - 1)]); else if (t === 'ArrowRight' || t === 'ArrowUp') haritaDokun(SIRA[Math.min(2, i + 1)]); else if (t === 'Enter') haritaOnayla();
    return;
  }
  if (sahne === 'secim') { if (yumurtaAcik) return; if (t === 'ArrowLeft') secKaydir(-1); else if (t === 'ArrowRight') secKaydir(1); else if (t === 'Enter') secimiOnayla(); return; }
  if (t === 'ArrowLeft' || t === 'a') kosu.tus('sol'); else if (t === 'ArrowRight' || t === 'd') kosu.tus('sag');
  else if (t === 'ArrowUp' || t === ' ' || t === 'w') { kosu.tus('yukari'); e.preventDefault(); }
  else if (t === 'Escape' || t === 'p') duraklat(!duraklatildi);
});
function secimDokun(e) {
  const r = tuvalOlay.getBoundingClientRect();
  raycast.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), D.dunya.kamera);
  const vurus = raycast.intersectObjects(adaylar.filter(d=>d.kok.visible).map(d => d.hedef), false)[0];
  if (vurus) adayaDokun(vurus.object.userData.aday);
}

// ---------- Deneme arayüzü (?test=1) ----------
function kurTest() {
  const durumVer = () => ({
    sahne, faz: k.faz, hiz: +k.hiz.toFixed(2), serit: k.serit, x: +k.x.toFixed(2), y: +k.y.toFixed(2),
    yildiz: k.yildiz, yumurta: k.yumurta, guc: k.guc ? { ad: k.guc, kalan: +k.gucKalan.toFixed(2) } : (k.kalkan ? { ad: 'kalkan', kalan: null } : null),
    trexMesafe: kosu.trexMesafe(), yakin: +k.yakin.toFixed(2), fps: Math.round(fps),
    mesafe: +k.d.toFixed(1), yol: +(k.d / YOL_UZUNLUK).toFixed(3), sure: +k.t.toFixed(1),
    yakalanma: k.yakalanma, kayip: kayipSayisi, carpma: k.carpma, sonCarpma: k.sonCarpma, otoSon: k.otoSon, kapi: { gecilen: k.kapiSayac, dogru: k.dogruKapi, yanlis: k.yanlisKapi },
    patron: kosu.patronDurum() ? { dalga: kosu.patronDurum().dalga, evre: kosu.patronDurum().evre } : null,
    sigdi: k.sigdi, otomatik: k.otomatik, duraklatildi, pencere: [innerWidth, innerHeight], hata: window.__hatalar || [],
  });
  window.oyunTest = {
    durum: durumVer,
    git(ad) {
      if (ad === 'harita') haritayaGit(false);
      else if (ad === 'secim') secimeGit(false);
      else if (ad === 'kapak') anaSayfa();
      else if (ad === 'kosu') koşuyaBasla(seciliTur || 'Triceratops');
      else if (ad === 'patron') { koşuyaBasla(seciliTur || 'Triceratops'); k.d = YOL_UZUNLUK - 1; this.ileriSar(1.5); }
      else if (ad === 'kutlama') { if (!k.calisiyor) koşuyaBasla(seciliTur || 'Triceratops'); kutlamayaGec(); }
      return durumVer();
    },
    ileriSar(sn) {
      ses.durum.sessizMod = true; const adim = 1 / 30; let n = Math.round(sn / adim);
      try { while (n-- > 0 && sahne !== 'kutlama') simule(adim, true); } finally { ses.durum.sessizMod = false; }
      return durumVer();
    },
    tus(yon) { kosu.tus(yon); return durumVer(); },
    otomatik(a) { k.otomatik = !!a; return a; },
    sec(tur) { if (sahne !== 'secim') secimeGit(false); const i = ADAYLAR.indexOf(tur); if (i >= 0) adayaDokun(i); return durumVer(); },
    onayla() { secimiOnayla(); return durumVer(); },
    guc(ad) { kosu.gucVer(ad); return durumVer(); },
    kapilar() { return kosu.kapiListe().map(g => ({ m: +g.m.toFixed(0), tur: g.veri.tur, deger: g.veri.deger, secenekler: g.veri.secenekler, dogruSerit: g.veri.dogruSerit, durum: g.durum })); },
    nesneSayilari() { const s = {}; for (const a of kosu.nesneler()) s[a.tip] = (s[a.tip] || 0) + 1; return s; },
    kayit() { return kayitOku(); },
    duraklat(v) { duraklat(v); return durumVer(); },
    sigiyorMu() { const o = []; for (const x of [-3.3, 0, 3.3]) o.push(D.ekranaSigiyor(x, 0, 0)); o.push(D.ekranaSigiyor(k.x, 2.4, 0)); return o; },
    cevre(m = 30) { return kosu.nesneler().filter(a => !a.alindi && !a.etkisiz && Math.abs(a.im - k.d) < m && a.tip !== 'yumurta' && a.tip !== 'yildiz').map(a => ({ tip: a.tip, ix: +a.ix.toFixed(1), dm: +(a.im - k.d).toFixed(1) })).concat(kosu.lavListe().map(l => ({ tip: 'lav', serit: l.serit, t: +l.t.toFixed(2), dm: +(l.m0 - k.d).toFixed(1) }))); },
    sesGunluk() { return { acildi: ses.durum.acildi, son: ses.gunluk.slice(-15) }; },
    yakinAyarla(v) { k.yakin = v; return durumVer(); },
    serit(s) { k.serit = s; return durumVer(); },
    sahneAd: () => sahne,
    // bölüm: haritada dokun + onayla (kilitliyse harita kalır)
    bolum(id) { if (sahne !== 'harita') haritayaGit(false); haritaDokun(id); if (haritaSecim === id) haritaOnayla(); return { sahne, tema: tema.id }; },
    harita() { return { sahne, secili: haritaSecim, tema: tema.id, duraklar: [...document.querySelectorAll('.durak')].map(b => ({ id: b.id.slice(6), kilitli: b.classList.contains('kilitli'), secili: b.classList.contains('secili'), yildiz: b.querySelectorAll('.yild i:not(.bos)').length })) }; },
  };
  window.__hatalar = [];
  window.addEventListener('error', e => window.__hatalar.push(String(e.message)));
  window.addEventListener('unhandledrejection', e => window.__hatalar.push(String(e.reason)));
  window.oyunHazir = true;
}
baslat();
