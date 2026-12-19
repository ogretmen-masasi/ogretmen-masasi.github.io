// Bölüm temaları: orman → çöl → volkan (sırayla açılır).
// İç oyun mantığı (engel türleri, çarpışma) üç bölümde aynı; burada yalnız bölüme göre değişenler durur.
// Aşama 1 (04.12.2026): tema altyapısı. Aşama 2 (v5): orman görünüşü (dunya.js / bolum.js içinde temaya göre). Aşama 3 (v6): çöl görünüşü, vaha (3 sn turbo), çalı topu patronu.
// siklik: engel sıklığı (volkan 1; 0,75 = parçalar arası boşluk 1/0,75 kat). ziplaSes: üç şeridi kesen engelden önce söylenen.
// ekParca: bu bölümde parça havuzuna eklenen ağırlıklar (ormanda meyve, çölde vaha).
export const SIRA = ['orman', 'col', 'volkan'];
export const TEMALAR = {
  orman:  { simge: '🌳', resim: 'resim/orman.webp',  ad: 'g:orman',  kilitSes: null,         hizBas: 10, hizEk: 6, siklik: 0.75, ziplaSes: 'g:dere', ekParca: { meyve: 3 },
            macera: 'g:ormanmacera', yarim: 'g:ormanyarim', patron: 'g:ormanpatron', bitti: 'g:ormanbitti' },
  col:    { simge: '🏜️', resim: 'resim/col.webp',    ad: 'g:col',    kilitSes: 'g:onceorman', hizBas: 11, hizEk: 7, siklik: 0.9, ziplaSes: 'g:yarik', ekParca: { vaha: 2 },
            macera: 'g:colmacera', yarim: 'g:colyarim', patron: 'g:colpatron', bitti: 'g:colbitti' },
  volkan: { simge: '🌋', resim: 'resim/volkan.webp', ad: 'g:volkanad', kilitSes: 'g:oncecol',   hizBas: 12, hizEk: 7.5, siklik: 1, ziplaSes: 'g:zipla', ekParca: null,
            macera: 'g:volkanmacera', yarim: 'g:volkan', patron: 'g:patron', bitti: 'g:bitti' },
};
for (const id in TEMALAR) TEMALAR[id].id = id;   // aktif().id ile hangi bölüm olduğu okunur
export const tema = { id: 'volkan' };          // şu anki bölüm
export const aktif = () => TEMALAR[tema.id];
export function temaSec(id) { if (TEMALAR[id]) tema.id = id; return tema.id; }

// Bölüm açık mı: orman hep açık; sonraki, öncekinin bitmesiyle açılır. Bitmiş bölüm hep açık kalır (eski kayıtta volkan).
export function bolumAcik(id, bolumler) {
  const i = SIRA.indexOf(id); if (i < 0) return false;
  if (i === 0 || bolumler[id]?.bitti) return true;
  return !!bolumler[SIRA[i - 1]]?.bitti;
}
