// FBX dinozor modelleri: yükleme, malzeme düzeltmesi, boyut, hareket oynatıcı
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { TURLER } from './ayar.js';

const yuklenen = {};   // model adı -> ham model (klonlanır)

// FBX malzemeleri saydam ve koyu gelir: parça adına göre parlak toon malzeme (tür = TURLER kimliği)
function renk(tur, parca) {
  const p = (parca || '').toLowerCase(), t = TURLER[tur];
  if (p === 'black') return new THREE.Color(0x222222);
  if (p === 'red') return new THREE.Color(t.parla ? 0xffffff : 0xe53935);
  if (p === 'purple') return new THREE.Color(t.model === 'Triceratops' ? 0x42a5f5 : 0x7e57c2).lerp(new THREE.Color(t.renk), t.parla ? 0.9 : 0);
  const c = new THREE.Color(t.renk);
  if (p.startsWith('light') || p === 'material') c.offsetHSL(0, t.parla ? 0 : -0.1, t.parla ? 0.1 : 0.25);
  else if (p.startsWith('dark')) c.offsetHSL(0, 0, -0.15);
  return c;
}
// 3 basamaklı ışık: çizgi film görünümü
let basamak = null;
function basamakDoku() {
  if (basamak) return basamak;
  basamak = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  basamak.minFilter = basamak.magFilter = THREE.NearestFilter; basamak.needsUpdate = true;
  return basamak;
}
const GOLGE_MAT = new THREE.MeshBasicMaterial({ color: 0x1c1030 });
// Kontur: arka yüzü normal boyunca biraz şişirilmiş koyu kopya (iskeletle birlikte oynar)
function konturMat(kalinlik) {
  const m = new THREE.MeshBasicMaterial({ color: 0x1a0d26, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed += normalize(objectNormal) * ' + kalinlik.toFixed(5) + ';\n#include <project_vertex>'); };
  m.customProgramCacheKey = () => 'kontur' + kalinlik.toFixed(5);
  return m;
}

export async function yukleHepsi(ilerle) {
  const yukleyici = new FBXLoader(); const adlar = [...new Set(Object.values(TURLER).map(t => t.model))]; let bitti = 0;
  await Promise.all(adlar.map(ad => new Promise(tamam => {
    yukleyici.load('modeller/' + ad + '.fbx', m => {
      m.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true; o.frustumCulled = false;
        o.userData.parcalar = [].concat(o.material).map(x => x.name);   // renk her kopyada parça adına göre verilir
      });
      yuklenen[ad] = m; bitti++; if (ilerle) ilerle(bitti / adlar.length); tamam();
    }, undefined, e => { console.warn('model yüklenemedi', ad, e); bitti++; if (ilerle) ilerle(bitti / adlar.length); tamam(); });
  })));
}
export const modelVar = tur => !!yuklenen[TURLER[tur].model];

// Kopyayı boya: golge = kilitli dinozor için koyu gölge
export function boya(d, golge) {
  for (const o of d.govdeler || []) { o.material = golge ? (Array.isArray(o.material) ? o.material.map(() => GOLGE_MAT) : GOLGE_MAT) : o.userData.asil; }
  for (const o of d.konturlar || []) o.visible = !golge;
  d.golge = !!golge;
}

// Yeni bir dinozor kopyası: { kok, model, mikser, eylemler, boy }
export function klonla(tur, boy = TURLER[tur].boy) {
  const kaynak = yuklenen[TURLER[tur].model];
  const kok = new THREE.Group();
  if (!kaynak) { // model yoksa sade yer tutucu: oyun yine çalışır
    const g = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 1.2, 4, 8), new THREE.MeshToonMaterial({ color: TURLER[tur].renk }));
    g.rotation.x = Math.PI / 2; g.position.y = 0.8; kok.add(g);
    return { kok, model: g, mikser: null, eylemler: {}, boy, aktif: null, govdeler: [], konturlar: [] };
  }
  const m = SkeletonUtils.clone(kaynak);
  m.animations = kaynak.animations;
  // her kopyaya kendi renkleri + kontur
  const govdeler = [], konturlar = [], parla = TURLER[tur].parla;
  m.traverse(o => {
    if (!o.isMesh || o.userData.kontur) return;
    const yeni = (o.userData.parcalar || ['']).map(ad => new THREE.MeshToonMaterial({
      color: renk(tur, ad), gradientMap: basamakDoku(), name: ad,
      emissive: parla && ad.toLowerCase() !== 'black' ? new THREE.Color(parla) : new THREE.Color(0), emissiveIntensity: parla ? 0.22 : 0,
    }));
    o.userData.asil = Array.isArray(o.material) ? yeni : yeni[0];
    o.material = o.userData.asil; govdeler.push(o);
  });
  for (const o of govdeler) {
    if (!o.isSkinnedMesh) continue;
    o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.getSize(new THREE.Vector3());
    const kon = new THREE.SkinnedMesh(o.geometry, konturMat(Math.max(b.x, b.y, b.z) * 0.016));
    kon.userData.kontur = true; kon.frustumCulled = false; kon.castShadow = false;
    kon.position.copy(o.position); kon.quaternion.copy(o.quaternion); kon.scale.copy(o.scale);
    o.parent.add(kon); kon.bind(o.skeleton, o.bindMatrix); konturlar.push(kon);
  }
  const k0 = new THREE.Box3().setFromObject(m), b0 = k0.getSize(new THREE.Vector3());
  m.scale.multiplyScalar(boy / Math.max(b0.x, b0.y, b0.z));
  m.updateMatrixWorld(true);
  const k1 = new THREE.Box3().setFromObject(m), mer = k1.getCenter(new THREE.Vector3());
  m.position.x -= mer.x; m.position.z -= mer.z; m.position.y -= k1.min.y;
  kok.add(m);
  const mikser = new THREE.AnimationMixer(m), eylemler = {};
  for (const ad of ['Idle', 'Walk', 'Run', 'Jump', 'Attack', 'Death']) {
    const klip = m.animations.find(a => new RegExp('_' + ad + '$', 'i').test(a.name)) || m.animations.find(a => new RegExp(ad, 'i').test(a.name));
    if (klip) eylemler[ad] = mikser.clipAction(klip);
  }
  return { kok, model: m, mikser, eylemler, boy, aktif: null, govdeler, konturlar };
}

// Hareketi oynat: tek = bir kez oyna ve son karede kal; hiz = oynatma hızı
export function oynat(d, ad, { tek = false, hiz = 1, gecis = 0.15 } = {}) {
  const e = d.eylemler[ad]; if (!e) return null;
  e.setLoop(tek ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); e.clampWhenFinished = tek; e.timeScale = hiz;
  if (d.aktif && d.aktif !== e) { e.reset().play(); e.crossFadeFrom(d.aktif, gecis, false); }
  else if (!d.aktif || tek) { e.reset().play(); }
  e.enabled = true; d.aktif = e; d.aktifAd = ad;
  return e;
}
export function guncelleMikser(d, dt) { if (d.mikser) d.mikser.update(dt); }
