import * as THREE from 'three';
import { TURLER } from './ayar.js';
import { basKesiti } from './binici-bas.js';

// Her tür için sırtın yüksekliği, öne doğru konumu ve eyer genişliği.
const EYER = {
  Triceratops:[.450,-.038,.333,.92],
  Stegosaurus:[.250,.477,.209,.90],
  Parasaurolophus:[.191,-.067,.227,.88],
  Apatosaurus:[-.084,.118,.209,.89],
  Velociraptor:[.306,.169,.217,.83],
  Trex:[.379,.222,.306,.84],
};
const ACIK = 'dinozorParki.binici';
let biniciAcik = true;
let hazir = false;
try { biniciAcik=localStorage.getItem(ACIK)!=='0'; } catch {}
export const biniciVar = () => hazir && biniciAcik;
export function biniciSec(deger) {
  biniciAcik=!!deger;
  try { localStorage.setItem(ACIK,biniciAcik?'1':'0'); } catch {}
}

const top = new THREE.SphereGeometry(1,20,14);
const kucukTop = new THREE.SphereGeometry(1,12,10);
const yukari = new THREE.Vector3(0,1,0);
const V = (x,y,z)=>new THREE.Vector3(x,y,z);
const mat = (color,roughness=.76,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const JEAN = mat(0x333d52,.86), JEAN_KOYU = mat(0x253147,.92);
const CEKET = mat(0x53647a,.88), KOL = mat(0x263a5b,.90), ASTAR = mat(0xc5c5be,.89);
const SAL = mat(0x2e3d59,.75), DERi = mat(0x614330,.76), DERi_KOYU = mat(0x3a2826,.83);
const DIKIS = mat(0xdeb884,.88), METAL = mat(0xc79e63,.48,.46);
const BOT = mat(0x564233,.88), TABAN = mat(0x27272b,.95), TEN = mat(0xc99a72,.74);
const YUZ = mat(0xfffbf2,.86);
const onMat = new THREE.MeshBasicMaterial({transparent:true,alphaTest:.12,toneMapped:false,depthWrite:false});
const yanMat=onMat.clone();
const fotoDuzlem=new THREE.PlaneGeometry(1,1);
const kameraKonu=new THREE.Vector3(), bakisYonu=new THREE.Vector3();
let basG;

export async function biniciYukle() {
  const loader=new THREE.TextureLoader();
  const [t,on,yan]=await Promise.all(['binici-doku.webp','giray-on.png','giray-yan.png'].map(ad=>loader.loadAsync('resim/'+ad)));
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  YUZ.map=t;YUZ.emissive.setHex(0x766753);YUZ.emissiveMap=t;YUZ.emissiveIntensity=.32;YUZ.needsUpdate=true;
  for(const [m,harita] of [[onMat,on],[yanMat,yan]]){
    harita.colorSpace=THREE.SRGBColorSpace;harita.anisotropy=4; m.map=harita;m.needsUpdate=true;
  }
  hazir=true;
}
function basGeometry() {
  if(basG)return basG;
  const p=[],uv=[],index=[],sx=76,sy=58;
  for(let j=0;j<=sy;j++)for(let i=0;i<=sx;i++){
    const u=i/sx,v=j/sy,d=basKesiti(u,v);
    p.push(d.x,d.y,d.z);uv.push(u,v);
    if(i&&j){
      const k=j*(sx+1)+i;
      const a=k-sx-2,b=k-sx-1,c=k-1;
      index.push(a,b,k,a,k,c);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  return basG=g;
}
function oval(parent,material,sx,sy,sz,x,y,z,shadow=true) {
  const m=new THREE.Mesh(top,material);
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);
  m.castShadow=shadow;m.receiveShadow=true;
  parent.add(m);return m;
}
function uzuvGeometry(){
  const g=new THREE.SphereGeometry(1,18,14),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i));
    const taper=(1-y*.12)*(1+.045*Math.sin(y*28+a*3)+.025*Math.cos(y*59+a*4));
    p.setXYZ(i,p.getX(i)*taper,y,p.getZ(i)*taper);
  }
  g.computeVertexNormals();return g;
}
const uzuvG=uzuvGeometry();
function uzuv(parent,m) {
  const a=new THREE.Mesh(uzuvG,m);
  a.castShadow=true;a.receiveShadow=true;parent.add(a);
  return a;
}
const yon=new THREE.Vector3();
function uzuvKonum(mesh,a,b,rx,rz=rx,kapla=.022) {
  yon.subVectors(b,a);
  mesh.position.addVectors(a,b).multiplyScalar(.5);
  mesh.scale.set(rx,(yon.length()+kapla)*.5,rz);
  mesh.quaternion.setFromUnitVectors(yukari,yon.normalize());
}
function inceCizgi(parent,color,points,radius=.009){
  const c = new THREE.CatmullRomCurve3(points.map(v=>V(...v)));
  const m=new THREE.Mesh(new THREE.TubeGeometry(c,18,radius,6,false),color);
  m.castShadow=true;parent.add(m);return m;
}
function semer(eyer,w) {
  const p=[],idx=[], nx=14, nz=12;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=(i/nx*2-1)*w*1.1;
    const z=j/nz*.77-.37;
    const y=.02-.24*(x/w)**2+.033*Math.cos(z*4);
    p.push(x,y,z);
    if(i&&j){
      const k=j*(nx+1)+i;
      idx.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
  const blanket=DERi.clone();blanket.side=THREE.DoubleSide;
  const pad=new THREE.Mesh(g,blanket);pad.castShadow=true;pad.receiveShadow=true;
  eyer.add(pad);
  const oturak=oval(eyer,DERi_KOYU,Math.min(w*.85,.36),.083,.345,0,.091,-.041);
  oturak.rotation.x=-.09;
  oval(eyer,DERi,.24,.105,.051,0,.143,-.337);
  oval(eyer,DERi,.188,.097,.055,0,.14,.245);
  for(const s of [-1,1]){
    inceCizgi(eyer,DIKIS,[[s*w*1.065,-.213,-.347],[s*w*1.074,-.221,-.125],[s*w*1.071,-.218,.133],[s*w*1.061,-.206,.357]],.012);
    const derin=w+.078;
    inceCizgi(eyer,DERi_KOYU,[[s*w*.83,-.111,.082],[s*derin,-.276,.146],[s*derin,-.479,.19]],.022);
    const halka=new THREE.Mesh(new THREE.TorusGeometry(.085,.013,8,24),METAL);
    halka.scale.set(.83,1.16,1);halka.rotation.y=Math.PI/2;
    halka.position.set(s*derin,-.482,.198);
    eyer.add(halka);
  }
  inceCizgi(eyer,DERi_KOYU,[[-.174,.247,.22],[-.172,.324,.332],[0,.349,.376],[.172,.324,.332],[.174,.247,.22]],.027);
}
export function biniciyiTak(d,tur) {
  const bone=d.model?.skeleton?.bones[0], id=TURLER[tur].model, nokta=EYER[id];
  if(!hazir||!bone||!nokta)return null;
  const [y,z,w,boy]=nokta,oran=d.model.scale.x;
  const oturak = new THREE.Group();
  oturak.name='Binici ve eyer';oturak.position.set(0,y+.012,z);oturak.scale.setScalar(1/oran);
  bone.add(oturak);
  const en=Math.max(.325,Math.min(.67,w*oran));
  semer(oturak,en);
  const govde=new THREE.Group(), bas=new THREE.Group();
  const basAg=new THREE.Mesh(basGeometry(),YUZ);
  basAg.scale.setScalar(.372);basAg.position.set(0,-.073,0);
  basAg.castShadow=true;basAg.receiveShadow=false;bas.add(basAg);
  const foto=new THREE.Mesh(fotoDuzlem,onMat);foto.position.set(.004,.137,.091);
  foto.scale.set(.293,.424,1);
  foto.visible=false;bas.add(foto);
  oturak.add(govde);
  govde.add(bas);
  bas.position.set(0,.627,.02);
  oval(govde,TEN,.070,.085,.072,0,.56,.013);
  const gomlek = oval(govde,CEKET,.209,.254,.139,0,.338,.009);
  gomlek.rotation.x=.13;
  oval(govde,JEAN_KOYU,.190,.112,.154,0,.114,-.02);
  oval(govde,ASTAR,.131,.182,.033,.0,.327,.131);
  oval(govde,SAL,.112,.054,.096,0,.532,.031);
  const sirt=oval(govde,DERi_KOYU,.164,.19,.071,0,.315,-.147);
  sirt.rotation.x=-.11;
  oval(govde,ASTAR,.105,.095,.037,0,.328,-.205,false);
  for(const s of [-1,1]){
    inceCizgi(govde,DERi,[[s*.133,.525,-.095],[s*.10,.493,.092],[s*.118,.326,.154],[s*.149,.215,.102]],.021);
    const kol = oval(govde,KOL,.087,.090,.095,s*.173,.422,-.005);
    kol.rotation.z=s*.28;
  }
  inceCizgi(govde,DIKIS,[[-.111,.191,.111],[0,.182,.159],[.111,.191,.111]],.009);
  const bacak=[],kollar=[];
  for(const s of [-1,1]) {
    const but=uzuv(oturak,JEAN),baldir=uzuv(oturak,JEAN);
    const diz=oval(oturak,JEAN_KOYU,.072,.077,.075,0,0,0);
    const ayakkabi=oval(oturak,BOT,.070,.064,.111,0,0,0);
    const taban=oval(oturak,TABAN,.073,.019,.115,0,0,0);
    const ustAyak=oval(oturak,BOT,.069,.091,.070,0,0,0);
    bacak.push({s,but,baldir,diz,ayakkabi,taban,ustAyak});
    const arm=uzuv(oturak,KOL),kolluk=uzuv(oturak,CEKET);
    const el=oval(oturak,TEN,.047,.042,.063,0,0,0);
    const basparmak=new THREE.Mesh(kucukTop,TEN);basparmak.scale.set(.021,.028,.039);oturak.add(basparmak);
    kollar.push({s,arm,kolluk,el,basparmak});
  }
  const state={oturak,govde,bas,basAg,foto,en,boy,bacak,kollar,egim:0,ileri:0,an:0};
  d.binici=state;
  durus(d,0,{secim:true});
  return state;
}

export function durus(d,dt,{solSag=0,havada=false,kosuyor=false,secim=false,zipHiz=0}={}){
  const b=d.binici;if(!b)return;
  b.oturak.visible=biniciAcik&&!d.golge;
  if(!b.oturak.visible)return;
  b.an+=dt;
  const faz=kosuyor?(d.aktif?.time||b.an)*2*Math.PI/.68:b.an*2;
  const esne=kosuyor?(havada?.012:.026)*Math.sin(faz*2):.008*Math.sin(faz);
  const a=dt===0?1:1-Math.exp(-dt*10);
  b.egim=THREE.MathUtils.lerp(b.egim,THREE.MathUtils.clamp(solSag,-1,1)*.235,a);
  b.ileri=THREE.MathUtils.lerp(b.ileri,kosuyor?(havada?.32:.17):.045,a);
  b.govde.position.set(0,.027+(kosuyor?-.018:0)+esne,0);
  b.govde.scale.setScalar(b.boy);
  b.govde.rotation.set(b.ileri+THREE.MathUtils.clamp(zipHiz/85,-.1,.11),.043*Math.sin(faz),b.egim);
  b.bas.rotation.set(-b.ileri*.68+.039*Math.sin(faz),secim?-.41+.13*Math.sin(b.an*1.5):-.16*solSag,-b.egim*.47);
  b.govde.updateMatrix();
  for(const o of b.bacak){
    const {s,but,baldir,diz,ayakkabi,taban,ustAyak}=o;
    const kalca=V(s*.122,.129,-.076).applyMatrix4(b.govde.matrix);
    const eklem=V(s*(b.en+.062),-.145+(havada?.037:0),.18);
    const bilek=V(s*(b.en+.074),-.448,.149);
    uzuvKonum(but,kalca,eklem,.096,.106,.155);
    uzuvKonum(baldir,eklem,bilek,.065,.070,.142);
    diz.position.copy(eklem);
    ayakkabi.position.copy(bilek).add(V(0,-.017,.056));
    taban.position.copy(ayakkabi.position).y-=.052;
    ustAyak.position.copy(bilek).y+=.028;
  }
  for(const o of b.kollar){
    const {s,arm,kolluk,el,basparmak}=o;
    const omuz=V(s*.161,.451,-.005).applyMatrix4(b.govde.matrix);
    const tutac=V(s*.143,.336,.324);
    const dirsek=V(s*.257,.273+(havada?.03:0),.107);
    uzuvKonum(arm,omuz,dirsek,.068,.073,.118);
    uzuvKonum(kolluk,dirsek,tutac,.055,.064,.102);
    el.position.copy(tutac);
    basparmak.position.copy(tutac).add(V(-s*.034,.018,.01));
  }
}

export function biniciBakis(d,kamera,onden=false) {
  const b=d?.binici;
  if(!b||!b.oturak.visible)return;
  kamera.getWorldPosition(kameraKonu);
  b.bas.worldToLocal(bakisYonu.copy(kameraKonu));
  const aci=Math.atan2(bakisYonu.x,bakisYonu.z);
  const goster=onden||Math.abs(aci)<1.98;
  b.foto.visible=goster;
  b.basAg.visible=!goster;
  if(!goster)return;
  const profil=!onden&&Math.abs(aci)>.76;
  b.foto.material=profil?yanMat:onMat;
  b.foto.position.set(0,.136,profil?.001:.075);
  b.foto.scale.set((profil?.448:.294)*(profil&&aci>0?-1:1),.425,1);
  b.foto.lookAt(kameraKonu);
  b.foto.rotateZ(b.egim*.22-.012);
}

export function biniciyiBirak(d) {
  if(!d.binici)return;
  // Eyer yastığı her dinozorun sırtına göre ayrı üretilir.
  const pad=d.binici.oturak.children[0];
  pad.geometry.dispose();pad.material.dispose();
  d.binici.oturak.traverse(o=>{if(o.isMesh&&o.geometry.type==='TubeGeometry')o.geometry.dispose();});
}
