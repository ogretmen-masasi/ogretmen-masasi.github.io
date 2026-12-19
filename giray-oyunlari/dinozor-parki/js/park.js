import * as ses from './ses.js';

const el = id => document.getElementById(id);
const simgeler = {
  play:'▶', sag:'❯', sol:'❮', ayar:'⚙', kilit:'🔒', star:'★', yer:'◆',
  pause:'❚❚', ses:'♪', sus:'♪̸', home:'⌂', yenile:'↻', bayrak:'⚑', tik:'✓', kalp:'♥',
  muzik:'♫', muziksiz:'♫̸'
};
export const ikon = ad => '<span class="ico '+ad+'" aria-hidden="true">'+simgeler[ad]+'</span>';
const AYAR_ANAHTAR = 'dinozorParki.v11.ayar';
const SES_ANAHTAR = 'dinozorParki.v11.sifir';
export const park = {tempo:'normal', muzik:true};
const TEMPOLAR = ['normal','sakin','usta'];
const TEMPO_ADI = {normal:'Normal', sakin:'Sakin', usta:'Usta'};
const TEMPO_BILGI = {
  normal:'Bölüm ilerledikçe koşu hızlanır.',
  sakin:'Engellere hazırlanmak için daha fazla zaman.',
  usta:'Daha hızlı koşu ve art arda iki şerit değişimi.',
};
export const tempoCarpani = () => park.tempo==='sakin' ? .77 : park.tempo==='usta' ? 1.11 : 1;
let soru = null, sonHak = -1, sonDogru = -1, rehber = true, uyariZamani;
let ayarAcik = false, kayit = null, kayitBekliyor = false;
let ozelTampon = null;

function sakla() {
  try { localStorage.setItem(AYAR_ANAHTAR,JSON.stringify(park)); } catch {}
}
function ayarCiz() {
  el('sakin').textContent = 'Tempo · '+TEMPO_ADI[park.tempo];
  el('sakin').dataset.tempo = park.tempo;
  el('tempoAcikla').textContent = TEMPO_BILGI[park.tempo];
  el('nota').textContent = park.muzik ? 'Müzik açık' : 'Müzik kapalı';
  el('nota').setAttribute('aria-pressed',park.muzik);
  el('varsay').disabled = !ozelTampon;
  muzikDugme();
}
function muzikDegis() {
  park.muzik = !park.muzik;
  ses.muzikAcKapa(park.muzik);
  ayarCiz(); sakla();
}
export function muzikDugme() {
  el('muzik').innerHTML = ikon(park.muzik?'muzik':'muziksiz');
  el('muzik').setAttribute('aria-pressed',park.muzik);
}
export function hazir() {
  try {
    const a = JSON.parse(localStorage.getItem(AYAR_ANAHTAR));
    if (a) {
      park.tempo = TEMPOLAR.includes(a.tempo) ? a.tempo : (a.sakin ? 'sakin' : 'normal');
      park.muzik = a.muzik !== false;
    }
  } catch {}
  ses.muzikAcKapa(park.muzik);
  document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=ikon(i.dataset.i));
  el('pollen').innerHTML = Array.from({length:16},(_,i)=>'<i style="left:'+((i*83)%101)+'%;top:'+(60+(i*13)%40)+'%;--t:'+(4+i%5)+'s;--d:-'+(i%8)+'s"></i>').join('');
  el('dinle').onclick=()=>{ if(soru && !el('duraklat').classList.contains('acik')) ses.konus(soru); };
  el('muzik').onclick=muzikDegis;
  el('nota').onclick=muzikDegis;
  el('sakin').onclick=()=>{
    park.tempo=TEMPOLAR[(TEMPOLAR.indexOf(park.tempo)+1)%TEMPOLAR.length];
    ayarCiz(); sakla();
  };
  const d=el('ayarlar');
  el('ayarAc').onclick=()=>{ayarAcik=true;ses.konusDurdur();d.showModal();ayarCiz();};
  el('kapat').onclick=()=>d.close();
  d.addEventListener('close',()=>{ayarAcik=false;if(kayit?.state==='recording')kayit.stop();ses.surdur();});
  el('kaydet').onclick=sesKaydet;
  el('ornek').onclick=()=>{ses.surdur();ses.konus('n:0');};
  el('varsay').onclick=()=>{
    try { localStorage.removeItem(SES_ANAHTAR); } catch {}
    ozelTampon=null;ses.ozelSifir(null);
    el('kayitYazi').textContent='Varsayılan ses geri yüklendi.';ayarCiz();
  };
  try {
    const raw=localStorage.getItem(SES_ANAHTAR);
    if(raw) {
      const veri=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
      ses.kaydiCoz(veri.buffer).then(tampon=>{
        ozelTampon=tampon;ses.ozelSifir(tampon);
        el('kayitYazi').textContent='Kendi ses kaydın kullanılıyor.';ayarCiz();
      }).catch(()=>{});
    }
  } catch {}
  ayarCiz();
}
export function uyari(yazi) {
  const b=el('bilgi');clearTimeout(uyariZamani);
  b.textContent=yazi;b.classList.toggle('var',!!yazi);
  if(yazi)uyariZamani=setTimeout(()=>b.classList.remove('var'),2400);
}
export function skor(k, sifirla=false) {
  if(sifirla){sonHak=-1;sonDogru=-1;soru=null;}
  if(sonHak!==k.yakalanma) {
    sonHak=k.yakalanma;
    el('hak').innerHTML=Array.from({length:3},(_,i)=>'<span class="'+(i<3-sonHak?'':'bos')+'">'+ikon('kalp')+'</span>').join('');
    el('hak').setAttribute('aria-label',Math.max(0,3-sonHak)+' hak kaldı');
  }
  if(sonDogru!==k.dogruKapi) {
    sonDogru=k.dogruKapi;el('dogru').innerHTML=ikon('tik')+' '+sonDogru;
    el('dogru').setAttribute('aria-label',sonDogru+' doğru kapı');
  }
  soru=k.soru;
  el('dinle').hidden=!soru;
  const sonuc=k.sonKapi;
  const hamle=k.kuyrukHamlesi, panel=el('kuyrukPanel');
  panel.hidden=!hamle;
  el('kosu').classList.toggle('kuyruk-sahnesi',!!hamle);
  if(hamle){
    const metin=el('kuyrukMetin'), alt=el('kuyrukAlt');
    const durum=!hamle.nokta?'hazir':hamle.t<1.26?'vur':'geri';
    if(panel.dataset.evre!==durum){
      panel.dataset.evre=durum;
      metin.textContent=durum==='hazir'?'Kuyruk savruluyor…':durum==='vur'?'KUYRUK VURUŞU!':'T-Rex geri çekildi!';
    }
    const cevap='✓ '+sonuc?.cevap+' doğru';
    if(alt.textContent!==cevap)alt.textContent=cevap;
    el('mesaj').textContent='';
    return;
  }
  panel.dataset.evre='';
  el('mesaj').classList.toggle('hamle',!!sonuc?.hamle);
  el('mesaj').classList.toggle('yakalandi',!!sonuc?.yakalandi);
  const gecen=sonuc?k.t-sonuc.t:Infinity;
  el('mesaj').textContent=sonuc&&gecen<(sonuc.yakalandi?3.1:sonuc.hamle?1.95:1.55)
    ? (sonuc.dogru?'✓  '+sonuc.cevap+(sonuc.hamle?' · Kuyruk hamlesi!':'')
      : sonuc.yakalandi&&gecen<.76?'T-Rex yakaladı!':'Doğru cevap  '+sonuc.cevap) : '';
  el('kilavuz').hidden=!rehber||k.t>4.4;
  if(k.t>4.4)rehber=false;
}
async function sesKaydet() {
  if(kayit?.state==='recording'){kayit.stop();return;}
  if(kayitBekliyor)return;
  const dugme=el('kaydet'), durum=el('kayitYazi');
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
    durum.textContent='Mikrofon için oyunu HTTPS üzerinden veya bu bilgisayarda localhost ile aç.';return;
  }
  kayitBekliyor=true;dugme.disabled=true;
  let akis;
  try {
    akis=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1}});
    if(!ayarAcik){akis.getTracks().forEach(t=>t.stop());return;}
    await ses.durdur();
    if(!ayarAcik){akis.getTracks().forEach(t=>t.stop());return;}
    const cihaz=new MediaRecorder(akis);
    kayit=cihaz;
    const parcalar=[];
    let zaman;
    cihaz.ondataavailable=e=>{if(e.data.size) parcalar.push(e.data);};
    cihaz.onstop=async()=>{
      clearTimeout(zaman);akis.getTracks().forEach(t=>t.stop());
      kayit=null;dugme.textContent='Kaydet';dugme.disabled=true;ses.surdur();
      try {
        if(!ayarAcik)return;
        const veri=await new Blob(parcalar).arrayBuffer();
        const tampon=await ses.kaydiCoz(veri.slice(0));
        if(!ayarAcik)return;
        let duz='';
        for(const byte of new Uint8Array(veri)) duz+=String.fromCharCode(byte);
        localStorage.setItem(SES_ANAHTAR,btoa(duz));
        ozelTampon=tampon;ses.ozelSifir(tampon);ayarCiz();
        durum.textContent='Ses bu cihazda kaydedildi. Dinle düğmesiyle kontrol edebilirsin.';
      } catch {
        if(ayarAcik)durum.textContent='Kayıt saklanamadı. “Sıfır” dedikten sonra yeniden dene.';
      } finally {dugme.disabled=false;el('ornek').disabled=false;}
    };
    cihaz.start();dugme.textContent='Bitir';dugme.disabled=false;el('ornek').disabled=true;
    durum.textContent='Şimdi “sıfır” de. Kayıt en fazla 3 saniye sürer.';
    zaman=setTimeout(()=>{if(cihaz.state==='recording')cihaz.stop();},3000);
  } catch {
    akis?.getTracks().forEach(t=>t.stop());
    ses.surdur();durum.textContent='Mikrofona erişilemedi. Tarayıcının mikrofon iznini kontrol et.';
  } finally {
    kayitBekliyor=false;dugme.disabled=false;
  }
}
