import {ikon} from './park.js';
// Arayüz: büyük simgeli düğmeler; yazı neredeyse yok
const $ = id => document.getElementById(id);
export const ekranlar = ['yukleme', 'harita', 'secim', 'kosu', 'duraklat', 'kutlama'];
const GUC_SIMGE = { turbo: '🚀', miknatis: '🧲', kalkan: '🛡️', ucma: '🪽' };
const GUC_RENK = { turbo: '#ff7a1a', miknatis: '#ff4d6d', kalkan: '#4dd2ff', ucma: '#c9a0ff' };

export function goster(adlar) {
  for (const e of ekranlar) $(e).classList.toggle('acik', adlar.includes(e));
}
export function yuklemeIlerle(k) {
  const ler = $('ayakCubuk').children, n = Math.round(k * ler.length);
  for (let i = 0; i < ler.length; i++) ler[i].classList.toggle('dolu', i < n);
}
export function yuklemeGoster(v) { $('yukleme').classList.toggle('acik', v); }
export function oynatHazir(cb) { const b = $('oynat'); b.classList.add('hazir'); b.onclick = () => { b.onclick = null; cb(); }; }
export function oynatGizle() { $('oynat').classList.remove('hazir'); $('ayakCubuk').style.display = 'none'; }
export function ayakCubuguGoster() { $('ayakCubuk').style.display = ''; }
export function secimOnay(g, cb) { const b = $('secimOnay'); b.classList.toggle('hazir', g); b.onclick = () => cb && cb(); }
// Harita: duraklar [{ id, simge, resim, acik, yildiz }]; dokun(id), onay()
export function haritaKur(duraklar, yumurta, dokun, onay) {
  const k = $('hDuraklar'); k.innerHTML = '';
  duraklar.forEach((d, i) => {
    if (i) { const y = document.createElement('div'); y.className = 'yolcuk'; k.appendChild(y); }
    const b = document.createElement('button'); b.className = 'durak' + (d.acik ? '' : ' kilitli'); b.id = 'durak_' + d.id; b.setAttribute('aria-label', d.id);
    const ad=['Orman','Çöl','Volkan'][i]; b.setAttribute('aria-label',ad); b.innerHTML='<div class="yuz"><div class="kilit">'+ikon('kilit')+'</div></div><em>'+(i+1)+'</em><strong>'+ad+'</strong><div class="yild"></div>';
    b.querySelector('.yild').innerHTML = [0, 1, 2].map(j => '<i' + (j >= d.yildiz ? ' class="bos"' : '') + '>'+ikon('star')+'</i>').join('');
    b.onclick = e => { e.stopPropagation(); dokun(d.id); };
    k.appendChild(b);
  });
  $('haritaYumurta').textContent = yumurta;
  $('haritaOnay').onclick = e => { e.stopPropagation(); onay(); };
}
export function haritaSecili(id) { for (const b of $('hDuraklar').querySelectorAll('.durak')) b.classList.toggle('secili', b.id === 'durak_' + id); }
export function haritaKilitKir(id) {
  const b = $('durak_' + id); if (!b) return;
  b.classList.add('kilitli', 'kiriliyor');
  setTimeout(() => b.classList.remove('kilitli', 'kiriliyor'), 1500);
}
export function secGeri(cb) { $('secGeri').onclick = e => { e.stopPropagation(); cb(); }; }
export function bolumSimge(s) { $('yolVolkan').innerHTML = ikon('bayrak'); }
export function secimOklari(sol, sag) {
  $('secSol').onclick = e => { e.stopPropagation(); sol(); };
  $('secSag').onclick = e => { e.stopPropagation(); sag(); };
}
// seçim bilgisi: toplam yumurta, kilitli dinozor için kalan yumurta, sıra noktaları
export function secimBilgi({ sira, toplam, acik, kalan, yumurta, aciklar }) {
  $('secToplam').textContent = yumurta;
$('dinoAd').textContent=['Triceratops','Stegosaurus','Parasaurolophus','Velociraptor','Altın Triceratops','Apatosaurus','Ateş Stegosaurus','Buz Raptoru','Gece Parasaurolophus','Kral T-Rex'][sira];
$('dinoNo').textContent=(sira+1)+' / '+toplam;
  const k = $('secKilit'); k.classList.toggle('acik', !acik);
  if (!acik) $('secKalan').textContent = kalan;
  const n = $('secNokta');
  if (n.children.length !== toplam) { n.innerHTML = ''; for (let i = 0; i < toplam; i++) n.appendChild(document.createElement('i')); }
  for (let i = 0; i < toplam; i++) { const e = n.children[i]; e.className = (i === sira ? 'su ' : '') + (aciklar[i] ? 'ac' : ''); }
  $('secSol').style.visibility = sira > 0 ? '' : 'hidden';
  $('secSag').style.visibility = sira < toplam - 1 ? '' : 'hidden';
}
// Yumurta çatlatma: 3 dokunuş; her dokunuşta sallanır, çatlak büyür; sonunda parlar ve kapanır
export function yumurtaGoster(renk, dokun, bitti) {
  const o = $('yumurtaCik'), y = $('yumurtaBuyuk');
  const r = '#' + renk.toString(16).padStart(6, '0');
  y.style.setProperty('--r', r); y.className = ''; o.className = 'acik';
  let adim = 0, bekle = false;
  o.onclick = () => {
    if (bekle || adim >= 3) return;
    adim++; dokun && dokun(adim);
    y.className = 'c' + adim; void y.offsetWidth; y.classList.add('salla');
    if (adim === 3) {
      bekle = true;
      setTimeout(() => { o.classList.add('parla'); }, 350);
      setTimeout(() => { o.className = ''; o.onclick = null; bitti && bitti(); }, 1100);
    }
  };
}

let sonYumurta = -1, sonYildiz = -1;
export function sayilar(yumurta, yildiz) {
  if (yumurta !== sonYumurta) { $('yumurtaSayi').textContent = yumurta; sonYumurta = yumurta; }
  if (yildiz !== sonYildiz) { $('yildizSayi').textContent = yildiz; sonYildiz = yildiz; }
}
let sonYol = -1;
export function yol(k) {
  k = Math.max(0, Math.min(1, k)); if (Math.abs(k - sonYol) < 0.002) return; sonYol = k;
  const genislik = $('yol').clientWidth - 6; if(genislik<0){sonYol=-1;return}
  $('yolDolgu').style.width = Math.round(k * genislik) + 'px';
  $('yolDino').style.left = Math.round(3 + k * genislik) + 'px';
}
let sonGuc = '';
export function guc(ad, oran) {
  const el = $('guc');
  if (!ad) { if (sonGuc) { el.classList.remove('acik'); sonGuc = ''; } return; }
  if (ad !== sonGuc) { $('gucSimge').textContent = GUC_SIMGE[ad]; el.style.setProperty('--r', GUC_RENK[ad]); el.classList.add('acik'); sonGuc = ad; }
  el.style.setProperty('--p', Math.round(Math.max(0, Math.min(1, oran)) * 100) + '%');
}
// T-Rex yaklaşınca ekran kenarı kızarır (0..1)
let sonTehlike = -1;
export function tehlike(o) {
  o = Math.round(Math.max(0, Math.min(1, o)) * 20) / 20; if (o === sonTehlike) return; sonTehlike = o;
  const el = $('tehlike'); el.style.opacity = o; el.classList.toggle('nabiz', o >= 0.5);
}
export function olmadi(g) { $('olmadi').classList.toggle('acik', g); }   // v7: 3 yakalanmada
export function ipucu(g) { $('ipucuOk').classList.toggle('acik', g); }
export function duraklatDugme(cb) { $('duraklatDugme').onclick = e => { e.stopPropagation(); cb(); }; }
export function duraklatMenu(devam, yeniden, sesDegis) {
  $('devamDugme').onclick = () => devam(); $('yenidenDugme').onclick = () => yeniden();
  $('sesDugme').onclick = () => sesDegis();
}
export function sesSimge(acik) { $('sesDugme').innerHTML = ikon(acik?'ses':'sus'); }
export function kutlama(yildiz, yumurta, tekrar, ana) {
  const y = $('yildizlar'); y.innerHTML = '';
  for (let i = 0; i < 3; i++) { const e = document.createElement('i'); e.innerHTML = ikon('star'); if (i >= yildiz) e.className = 'bos'; e.style.animationDelay = (0.2 + i * 0.3) + 's'; y.appendChild(e); }
  $('yumurtaToplam').textContent = yumurta;
  $('tekrarDugme').onclick = () => tekrar(); $('anaDugme').onclick = () => ana();
}
