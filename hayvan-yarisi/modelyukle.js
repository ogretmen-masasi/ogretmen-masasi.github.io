// Hazır 3B modelleri yükler: Kenney kart (GLB) ve Quaternius hayvan (OBJ). Yüklenemezse null döner, oyun yer tutucuyla sürer.
import * as THREE from 'three';
import { GLTFLoader } from './lib/addons/loaders/GLTFLoader.js';

async function glbYukle(url, doku) {
  const d = await (await fetch(url)).arrayBuffer();
  const dv = new DataView(d);
  const jl = dv.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 20, jl)));
  const bin = d.slice(20 + jl + 8);
  const TIP = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array };
  const KAC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const oku = (no) => {
    const a = j.accessors[no], bv = j.bufferViews[a.bufferView], T = TIP[a.componentType], n = KAC[a.type];
    const ofs = (bv.byteOffset || 0) + (a.byteOffset || 0);
    if (bv.byteStride && bv.byteStride !== n * T.BYTES_PER_ELEMENT) throw new Error('adımlı veri');
    return { dizi: new T(bin, ofs, a.count * n), n };
  };
  const mat = new THREE.MeshStandardMaterial({ map: doku, roughness: .6, metalness: 0 });
  const dugum = (i) => {
    const nd = j.nodes[i], o = nd.mesh !== undefined ? new THREE.Group() : new THREE.Group();
    o.name = nd.name || '';
    if (nd.mesh !== undefined) {
      for (const p of j.meshes[nd.mesh].primitives) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(...Object.values(oku(p.attributes.POSITION))));
        g.setAttribute('normal', new THREE.BufferAttribute(...Object.values(oku(p.attributes.NORMAL))));
        g.setAttribute('uv', new THREE.BufferAttribute(...Object.values(oku(p.attributes.TEXCOORD_0))));
        const ix = oku(p.indices); g.setIndex(new THREE.BufferAttribute(ix.dizi, 1));
        const m = new THREE.Mesh(g, mat); m.castShadow = true; o.add(m);
      }
    }
    if (nd.translation) o.position.fromArray(nd.translation);
    if (nd.rotation) o.quaternion.fromArray(nd.rotation);
    if (nd.scale) o.scale.fromArray(nd.scale);
    (nd.children || []).forEach((c) => o.add(dugum(c)));
    return o;
  };
  return dugum(j.scenes[j.scene || 0].nodes[0]);
}

async function objYukle(ad, deg = {}) {
  const [obj, mtl] = await Promise.all([fetch(`modeller/${ad}.obj`).then((r) => r.text()), fetch(`modeller/${ad}.mtl`).then((r) => r.text())]);
  const renk = {}; let cur = null;
  for (const s of mtl.split('\n')) {
    const w = s.trim().split(/\s+/);
    if (w[0] === 'newmtl') cur = w[1]; else if (w[0] === 'Kd') renk[cur] = deg[cur] ? new THREE.Color(deg[cur]) : new THREE.Color().setRGB(+w[1], +w[2], +w[3], THREE.LinearSRGBColorSpace);
  }
  const v = [], poz = [], col = []; let m = null;
  for (const s of obj.split('\n')) {
    const w = s.trim().split(/\s+/);
    if (w[0] === 'v') v.push([+w[1], +w[2], +w[3]]);
    else if (w[0] === 'usemtl') m = renk[w[1]] || new THREE.Color(0x888888);
    else if (w[0] === 'f') {
      const ix = w.slice(1).map((t) => parseInt(t, 10) - 1);
      for (let k = 1; k < ix.length - 1; k++) for (const i of [ix[0], ix[k], ix[k + 1]]) { poz.push(...v[i]); col.push(m.r, m.g, m.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingBox();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, flatShading: false }));
  mesh.castShadow = true;
  return mesh;
}

// v8: Codex'in ürettiği 4 model + Hunyuan3D domuzu (GLB, renkli/dokulu). Yüklenemezse null → eski modeller.
async function yeniYukle() {
  const yk = new GLTFLoader(), al = async (ad) => (await yk.loadAsync(`modeller/yeni-${ad}.glb`)).scene;
  const [araba, domuz, horoz, okuz, tavuk] = await Promise.all(['araba', 'domuz', 'horoz', 'okuz', 'tavuk'].map(al));
  const hayvan = { 0: domuz, 1: horoz, 2: okuz, 3: tavuk };
  for (const o of Object.values(hayvan)) o.traverse((n) => { if (n.isMesh) n.castShadow = true; });
  araba.traverse((n) => { if (n.isMesh) n.castShadow = true; });
  // v11: ek arabalar (Kenney Car Kit, CC0): ortak doku modeller/Textures/colormap.png
  const ek = {};
  for (const [no, ad] of [[1, 'yaris'], [2, 'gelecek']]) { try { const o = (await yk.loadAsync(`modeller/kenney-${ad}.glb`)).scene; o.traverse((n) => { if (n.isMesh) n.castShadow = true; }); ek[no] = o; } catch (e) { console.warn('ek araba yüklenemedi', ad, e); } }
  return { araba, hayvan, ek };
}

export async function modelleriYukle() {
  let yeni = null;
  try { yeni = await yeniYukle(); } catch (e) { console.warn('yeni modeller yüklenemedi, eskiler kullanılıyor', e); }
  try {
    const doku = await new THREE.TextureLoader().loadAsync('modeller/Textures/colormap.png');
    doku.colorSpace = THREE.SRGBColorSpace; doku.flipY = false; doku.anisotropy = 4;
    const karts = await Promise.all(['oobi', 'oodi', 'ooli', 'oopi'].map((a) => glbYukle(`modeller/kart-${a}.glb`, doku)));
    const hayvan = {};
    for (const [no, ad] of [[0, 'Pig'], [2, 'Cow'], [3, 'Chicken'], [1, 'Rooster']]) { try { hayvan[no] = await objYukle(ad, ad === 'Pig' ? { 'Material.003': 0xff9fbd, Material: 0x7a3a4a } : {}); } catch (e) { console.warn('hayvan yüklenemedi', ad, e); } }
    return { karts, hayvan, yeni };
  } catch (e) { console.warn('modeller yüklenemedi, yer tutucu kullanılıyor', e); return yeni ? { karts: [], hayvan: {}, yeni } : null; }
}
