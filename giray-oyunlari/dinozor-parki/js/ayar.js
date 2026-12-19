// Sabitler, kayıt ve rastgelelik
export const SERIT_X = [-2.2, 0, 2.2];
export const YOL_UZUNLUK = 1700;      // koşu bu metrede biter, patron başlar
export const GUC_SURE = 6;
// v7: bütün Türk alfabesi (29 küçük harf) ve 0-9 rakamları; her koşuda karışık gelir
export const HARFLER = ['a', 'b', 'c', 'ç', 'd', 'e', 'f', 'g', 'ğ', 'h', 'ı', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'ö', 'p', 'r', 's', 'ş', 't', 'u', 'ü', 'v', 'y', 'z'];
export const RAKAMLAR = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const AYAR = { harfBuyuk: false };   // varsayılan küçük harf
// sesi ya da biçimi birbirine benzeyen harf grupları: yanlış seçenek doğrunun grubundan seçilmez
// v7: noktalı/çengelli eşler ve b-d-p, m-n, f-v gibi karışan harfler eklendi
export const BENZER = [['n', 'l'], ['t', 'k'], ['o', 'u'], ['e', 'i'], ['m', 'n'], ['b', 'd', 'p'], ['c', 'ç'], ['g', 'ğ'], ['ı', 'i'],
  ['o', 'ö'], ['u', 'ü'], ['ö', 'ü'], ['s', 'ş'], ['f', 'v'], ['j', 'y']];
export const BENZER_RAKAM = [[6, 9]];   // v7: 6 ile 9 aynı kapıda yan yana gelmez

// model: FBX dosyası; renk: ana renk; esik: açılması için gereken toplam yumurta; parla: hafif ışıltı
export const TURLER = {
  Trex:                { model: 'Trex', renk: 0x4caf50, boy: 3.6 },   // kovalayan
  Triceratops:         { model: 'Triceratops', renk: 0x2196f3, ad: 'g:tric', esik: 0 },
  Stegosaurus:         { model: 'Stegosaurus', renk: 0x9c27b0, ad: 'g:steg', esik: 0 },
  Parasaurolophus:     { model: 'Parasaurolophus', renk: 0xffc107, ad: 'g:para', esik: 0 },
  // eşikler: otomatik koşuda koşu başına 33-51 yumurta ölçüldü (03.12.2026); çocuk ~30 toplarsa 2-3 koşuda bir yeni dinozor
  Velociraptor:        { model: 'Velociraptor', renk: 0xff8f00, ad: 'g:raptor', esik: 50 },
  AltinTriceratops:    { model: 'Triceratops', renk: 0xf2a900, ad: 'g:altintric', esik: 110, parla: 0xffb300 },
  Apatosaurus:         { model: 'Apatosaurus', renk: 0x26a69a, ad: 'g:apato', esik: 180 },
  AtesStegosaurus:     { model: 'Stegosaurus', renk: 0xff5722, ad: 'g:atessteg', esik: 260, parla: 0xff3d00 },
  BuzRaptor:           { model: 'Velociraptor', renk: 0x80deea, ad: 'g:buzraptor', esik: 350, parla: 0x4dd0e1 },
  GeceParasaurolophus: { model: 'Parasaurolophus', renk: 0x5c6bc0, ad: 'g:gecepara', esik: 450, parla: 0x7c4dff },
  KralTrex:            { model: 'Trex', renk: 0xe53935, ad: 'g:kraltrex', esik: 560, parla: 0xff1744 },
};
for (const t of Object.values(TURLER)) t.boy = t.boy || 2.7;
export const ADAYLAR = Object.keys(TURLER).filter(id => id !== 'Trex');   // sırası = açılma sırası
export const acikMi = (id, yumurta) => TURLER[id].esik <= yumurta;
// açılmış ama yumurtadan çıkma gösterisi henüz yapılmamış dinozorlar
export const bekleyenler = kay => ADAYLAR.filter(id => TURLER[id].esik > 0 && acikMi(id, kay.yumurta) && !kay.cikan.includes(id));

// Tohumlu rastgele (testte ?tohum=123 ile yinelenebilir)
export function rastgeleUret(tohum) {
  let a = (tohum >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const sinir = (x, a, b) => Math.max(a, Math.min(b, x));
export const yumusat = (a, b, k) => a + (b - a) * k;

// Kayıt: localStorage 'dinozorParki.v1'; bozuk ya da erişilemezse varsayılan
const ANAHTAR = 'giray-oyunlari-dino-ilerleme-v1';
const BOLUMLER = ['orman', 'col', 'volkan'];
const VARSAYILAN = () => ({ yildiz: 0, yumurta: 0, enIyiSure: 0, acilan: ['Triceratops', 'Stegosaurus', 'Parasaurolophus'], cikan: [], son: 'Triceratops',
  bolumler: { orman: { bitti: false, yildiz: 0 }, col: { bitti: false, yildiz: 0 }, volkan: { bitti: false, yildiz: 0 } }, sonBolum: 'orman', gorulenBolum: ['orman'] });
const sayi = v => (typeof v === 'number' && isFinite(v) && v >= 0) ? Math.floor(v) : 0;
export function kayitOku() {
  const v = VARSAYILAN();
  try {
    const h = JSON.parse(localStorage.getItem(ANAHTAR));
    if (h && typeof h === 'object') {
      v.yildiz = sayi(h.yildiz); v.yumurta = sayi(h.yumurta); v.enIyiSure = sayi(h.enIyiSure);
      if (Array.isArray(h.acilan)) {
        const l = h.acilan.filter(x => ADAYLAR.includes(x));
        if (l.length) v.acilan = [...new Set(l)];
      }
      if (Array.isArray(h.cikan)) v.cikan = [...new Set(h.cikan.filter(x => ADAYLAR.includes(x)))];
      if (ADAYLAR.includes(h.son)) v.son = h.son;
      // bölümler (v4): her bölümde bitti + en iyi yıldız (0-3)
      if (h.bolumler && typeof h.bolumler === 'object') {
        for (const b of BOLUMLER) { const x = h.bolumler[b]; if (x && typeof x === 'object') v.bolumler[b] = { bitti: x.bitti === true, yildiz: Math.min(3, sayi(x.yildiz)) }; }
      } else if (v.enIyiSure > 0) { v.bolumler.volkan.bitti = true; v.sonBolum = 'volkan'; }   // v4 öncesi kayıt: volkanı bitirmiş, volkan açık kalsın
      if (BOLUMLER.includes(h.sonBolum)) v.sonBolum = h.sonBolum;
      // kilidi kırılma gösterisi yapılmış bölümler
      if (Array.isArray(h.gorulenBolum)) v.gorulenBolum = [...new Set(['orman', ...h.gorulenBolum.filter(x => BOLUMLER.includes(x))])];
      else for (const b of BOLUMLER) if (v.bolumler[b].bitti && !v.gorulenBolum.includes(b)) v.gorulenBolum.push(b);
    }
  } catch (e) { /* bozuk ya da yok: varsayılan */ }
  return v;
}
export function kayitYaz(k) {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(k)); } catch (e) { /* özel mod vb. */ }
}
