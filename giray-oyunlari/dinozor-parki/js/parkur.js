import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const YOL = {orman:'toprak',col:'patika',volkan:'bazalt'};
const DIS = {orman:'orman',col:'kum',volkan:'bazalt'};
const loader = new THREE.TextureLoader();

function doku(ad, x, y) {
  const t=loader.load('resim/doku-'+ad+'.webp');
  t.colorSpace=THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;
  t.repeat.set(x,y); t.anisotropy=4;
  return t;
}
export function zeminDokulari(uzunluk) {
  const yol={}, dis={};
  for(const id of Object.keys(YOL)){
    yol[id]=doku(YOL[id],1,uzunluk/7.2);
    dis[id]=doku(DIS[id],85,uzunluk/5.1);
  }
  return {yol,dis};
}

export function patikaMalzemesi(map) {
  const m=new THREE.MeshStandardMaterial({map,roughness:.91,transparent:true,depthWrite:true});
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float x = vMapUv.x;
      float y = vMapUv.y;
      float kenar = min(x,1.0 - x);
      float s = sin(y*12.9) * cos(y*6.7) * 0.036;
      diffuseColor.a *= smoothstep(0.01,0.12,kenar+s);
      float oluk = min(abs(x-0.385),abs(x-0.615));
      float kosuk = .17 * exp(-oluk*oluk*2800.);
      diffuseColor.rgb *= 1.22 - kosuk;
    `);
  };
  m.customProgramCacheKey=()=> 'patika-kenari';
  return m;
}

const DEKOR = {
  orman:{tas:0x687764, ince:0x476548, renkler:[0x357c38,0x558c36,0x286543,0x719a52]},
  col:{tas:0xc17c52, ince:0xa56d49, renkler:[0x88935a,0x608051,0x87975b,0xa29662]},
  volkan:{tas:0x565365, ince:0x372e41, renkler:[0x866579,0x57485a,0xaf7c66,0xb47051]},
};
function yaprakG() {
  const p=[], index=[];
  for(let i=0;i<=7;i++){
    const t=i/7;
    const y=Math.sin(t*2.72)*.48+t*.04,z=t*.83;
    const w=Math.sin(Math.PI*t)*(.128-.057*t);
    p.push(-w,y-.06*Math.sin(t*Math.PI),z, 0,y,z, w,y-.06*Math.sin(t*Math.PI),z);
    if(i) for(let k=0;k<2;k++){const a=(i-1)*3+k;index.push(a,a+3,a+1,a+1,a+3,a+4)}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(index);g.computeVertexNormals();return g;
}
function instans(geo,mat,sayi,g) {
  const m=new THREE.InstancedMesh(geo,mat,sayi);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled=false;
  g.add(m);return m;
}
const tasGeo = new THREE.IcosahedronGeometry(1,1);
const cimenGeo = yaprakG();
const tasMat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.93,flatShading:true});
const yaprakMat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.77,side:THREE.DoubleSide});
const vurguMat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.45,emissive:0xae3414,emissiveIntensity:.17,flatShading:true});

export function dekorKur(sahne) {
  const g = new THREE.Group(); sahne.add(g);
  const surekli = [], N=70, bitkiler=24, dal=6, cikma=24;
  const tas = instans(tasGeo,tasMat,N,g);
  const yesil = instans(cimenGeo,yaprakMat,bitkiler*dal,g);
  const kristal = instans(new THREE.OctahedronGeometry(1,0),vurguMat,cikma,g);
  const renk = new THREE.Color();
  const sikaslar = [];
  let aktifTema='volkan';
  const nesne = new THREE.Object3D();
  const at = (m, i, x, y, z, sx, sy, sz, yatay, egim=0) => {
    nesne.position.set(x,y,z);nesne.rotation.set(0,yatay,egim);
    nesne.scale.set(sx,sy,sz);nesne.updateMatrix();m.setMatrixAt(i,nesne.matrix);
  };
  const renkAyarla = (m,i,c,k) => m.setColorAt(i,renk.setHex(c).multiplyScalar(k));
  for(let i=0;i<N;i++){
    const yan=i%2?1:-1;
    surekli.push({x:yan*(4.34+Math.random()*6.5), z:Math.random()*112, s:.13+Math.random()*.45,a:Math.random()*Math.PI});
  }
  const bitkiYer = surekli.slice(0,bitkiler).map(a=>({...a,x:a.x*1.16,s:.73+a.s,z:a.z+4.5}));
  const buyukBitkiYer = Array.from({length:11},(_,i)=>({
    x:(i%2?1:-1)*(5.95+(i*1.3)%2.7),z:7+i*8.2,s:.49+(i%5)*.12,a:i*1.22,
  }));
  new GLTFLoader().loadAsync('modeller/anim/Sikas.glb').then(({scene})=>{
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(!o.isMesh)return;
      const mesh=instans(o.geometry.clone().applyMatrix4(o.matrixWorld),o.material,buyukBitkiYer.length,g);
      mesh.visible=false;
      sikaslar.push(mesh);
    });
  }).catch(hata=>console.warn('Sikas modeli yüklenemedi',hata));
  const tekrar = (d,z) => 20 - ((20-d+z)%112+112)%112;
  function ayarla(id) {
    aktifTema=id;
    const b=DEKOR[id];
    yesil.visible=id!=='volkan'; kristal.visible=id==='volkan';
    for(let i=0;i<N;i++) renkAyarla(tas,i,i%3?b.tas:b.ince,.74+(i%11)*.046);
    for(let i=0;i<bitkiler*dal;i++) renkAyarla(yesil,i,b.renkler[(i+i/dal|0)%4],.74+(i%9)*.067);
    for(let i=0;i<cikma;i++) renkAyarla(kristal,i,b.renkler[i%4],1);
    for(const m of [tas,yesil,kristal])m.instanceColor.needsUpdate=true;
  }
  function ilerle(d) {
    for(let i=0;i<N;i++){
      const a=surekli[i];
      at(tas,i,a.x,a.s*.19,tekrar(d,a.z),a.s,a.s*.51,a.s*1.45,a.a);
    }
    if (yesil.visible) for(let i=0;i<bitkiler;i++){
      const a=bitkiYer[i], z=tekrar(d,a.z);
      for(let j=0;j<dal;j++){
        const s=a.s*(.66+j%3*.22);
        at(yesil,i*dal+j,a.x,.012,z,s,s,s,a.a+j*1.047);
      }
    }
    if (kristal.visible) for(let i=0;i<cikma;i++){
      const a=bitkiYer[i],s=a.s*.34;
      at(kristal,i,a.x,s*.36,tekrar(d,a.z),s*.43,s*1.5,s*.38,a.a,(i%4-1.5)*.21);
    }
    for(const m of sikaslar){
      m.visible=aktifTema==='orman';
      if(!m.visible)continue;
      for(let i=0;i<buyukBitkiYer.length;i++){
        const a=buyukBitkiYer[i];
        at(m,i,a.x,-.07,tekrar(d,a.z),a.s,a.s,a.s,a.a);
      }
      m.instanceMatrix.needsUpdate=true;
    }
    for(const m of [tas,yesil,kristal]) if(m.visible)m.instanceMatrix.needsUpdate=true;
  }
  return {grup:g,tema:ayarla,ilerle};
}
