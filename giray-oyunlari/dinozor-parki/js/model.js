import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { TURLER } from './ayar.js';
import { iskeletKur, hareketler } from './iskelet.js';

const modeller = new Map();
const GOLGE = new THREE.MeshBasicMaterial({color:0x213044});
const VARYANTLAR = {
  AltinTriceratops:0xffca78, AtesStegosaurus:0xff9b68, BuzRaptor:0xb0d9ff,
  GeceParasaurolophus:0xb1a9ee, KralTrex:0xe77964,
};
export async function yukleHepsi(ilerle) {
  const yukleyici = new GLTFLoader();
  const turler = [...new Set(Object.values(TURLER).map(t=>t.model))];
  let bitti=0;
  await Promise.all(turler.map(async tur=>{
    try {
      const gltf=await yukleyici.loadAsync('modeller/dogal/'+tur+'.glb');
      let ham;
      gltf.scene.traverse(o=>{if(o.isMesh&&!ham)ham=o;});
      if(!ham)throw Error('Model geometrisi bulunamadı');
      const a=iskeletKur(ham,tur);
      const m=new THREE.SkinnedMesh(a.geo,ham.material);
      m.add(a.kemikler[a.govde]);
      m.updateMatrixWorld(true);m.bind(new THREE.Skeleton(a.kemikler));
      m.castShadow=true;m.frustumCulled=false;
      const p=a.geo.attributes.position, enArka=a.geo.boundingBox.min.z;
      const kuyrukUcu=new THREE.Vector3(),v=new THREE.Vector3();
      let ucAdedi=0;
      for(let i=0;i<p.count;i++)if(p.getZ(i)<enArka+.026){
        kuyrukUcu.add(v.fromBufferAttribute(p,i));ucAdedi++;
      }
      kuyrukUcu.multiplyScalar(1/Math.max(ucAdedi,1)).sub(a.konumlar[a.kuyruk.at(-1)]);
      modeller.set(tur,{mesh:m,klipler:hareketler(a,tur),kuyruk:a.kuyruk,kuyrukUcu});
    } catch(hata) { console.error(tur+' modeli yüklenemedi',hata); }
    finally { ilerle?.(++bitti/turler.length); }
  }));
}
export const modelVar = tur => modeller.has(TURLER[tur].model);
export function klonla(tur, boy=TURLER[tur].boy) {
  const kaynak=modeller.get(TURLER[tur].model), kok=new THREE.Group();
  if(!kaynak) return {kok,boy,eylemler:{},aktif:null};
  const m=clone(kaynak.mesh);
  const mat = m.material.clone();
  mat.roughness=.8;
  mat.metalness=.03;
  if(mat.normalMap) mat.normalScale.setScalar(.92);
  if(VARYANTLAR[tur]){
    mat.color.setHex(VARYANTLAR[tur]);
    mat.emissive.setHex(VARYANTLAR[tur]);
    mat.emissiveIntensity=.033;
  } else if(tur==='Triceratops') {
    mat.color.setHex(0xdce5ed);
  }
  m.material=mat;
  const b=m.geometry.boundingBox, d=b.getSize(new THREE.Vector3()), ort=b.getCenter(new THREE.Vector3());
  const oran=boy/Math.max(d.x,d.y,d.z);
  m.scale.setScalar(oran);m.position.set(-ort.x*oran,-b.min.y*oran,-ort.z*oran);
  kok.add(m);
  const mikser=new THREE.AnimationMixer(m);
  const eylemler=Object.fromEntries(Object.entries(kaynak.klipler).map(([ad,klip])=>[ad,mikser.clipAction(klip)]));
  const kuyruk=kaynak.kuyruk.map(i=>m.skeleton.bones[i]);
  return {kok,model:m,mikser,eylemler,boy,asil:mat,aktif:null,golge:false,kuyruk,kuyrukUcu:kaynak.kuyrukUcu};
}
export function boya(d, golge) {
  if(d.model) d.model.material=golge?GOLGE:d.asil;
  d.golge=!!golge;
}
export function serbestBirak(d) {
  d.mikser?.stopAllAction();if(d.model)d.mikser?.uncacheRoot(d.model);
  d.asil?.dispose();d.model?.skeleton.dispose();
}
export function oynat(d,ad,{tek=false,hiz=1,gecis=.13}={}){
  const e=d.eylemler[ad];
  if(!e)return null;
  e.setLoop(tek?THREE.LoopOnce:THREE.LoopRepeat,Infinity);
  e.clampWhenFinished=tek;e.timeScale=hiz;e.enabled=true;
  if(d.aktif&&d.aktif!==e){e.reset().setEffectiveWeight(1).play();e.crossFadeFrom(d.aktif,gecis,false);}
  else if(!d.aktif||tek)e.reset().setEffectiveWeight(1).play();
  d.aktif=e;d.aktifAd=ad;
  return e;
}
export function guncelleMikser(d,dt){d.mikser?.update(dt);}
