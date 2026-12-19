// Paylaşılan tek parçacık havuzu (toplamalı karışım). Her seferinde yeni nesne yaratılmaz.
import * as THREE from 'three';

const N = 700;
const konum = new Float32Array(N * 3), renk = new Float32Array(N * 3), boyut = new Float32Array(N);
const hiz = new Float32Array(N * 3), omur = new Float32Array(N), omurTop = new Float32Array(N), yer = new Float32Array(N);
const temel = new Float32Array(N * 3), temelBoyut = new Float32Array(N), kay = new Uint8Array(N);
let imlec = 0;
export let nokta = null;
const malzeme = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { olcek: { value: 400 } },
  vertexShader: `attribute float boyut; attribute vec3 renk; varying vec3 vRenk; uniform float olcek;
    void main(){ vRenk = renk; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = boyut * olcek / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vRenk;
    void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if(r>0.5) discard; float a = smoothstep(0.5,0.0,r); gl_FragColor = vec4(vRenk * a, 1.0); }`,
});

export function kur(sahne) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(konum, 3));
  g.setAttribute('renk', new THREE.BufferAttribute(renk, 3));
  g.setAttribute('boyut', new THREE.BufferAttribute(boyut, 1));
  nokta = new THREE.Points(g, malzeme); nokta.frustumCulled = false; nokta.renderOrder = 5;
  sahne.add(nokta);
}
export function olcekAyarla(yuksekPiksel) { malzeme.uniforms.olcek.value = yuksekPiksel * 0.9; }

const gecici = new THREE.Color(), gc1 = new THREE.Color(), gc2 = new THREE.Color();
// sec: { renk, renk2, hiz, omur, boyut, yercekimi, yayilma, yukari, kay }
export function sacil(x, y, z, adet, sec = {}) {
  const c1 = gc1.set(sec.renk ?? 0xffffff), c2 = sec.renk2 != null ? gc2.set(sec.renk2) : null;
  const h = sec.hiz ?? 3, yay = sec.yayilma ?? 1, yuk = sec.yukari ?? 0;
  for (let k = 0; k < adet; k++) {
    const i = imlec; imlec = (imlec + 1) % N;
    const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.3) * Math.PI, s = h * (0.4 + Math.random() * 0.6);
    hiz[i * 3] = Math.cos(a) * Math.cos(b) * s * yay; hiz[i * 3 + 1] = Math.sin(b) * s + yuk; hiz[i * 3 + 2] = Math.sin(a) * Math.cos(b) * s * yay;
    konum[i * 3] = x; konum[i * 3 + 1] = y; konum[i * 3 + 2] = z;
    gecici.copy(c1); if (c2) gecici.lerp(c2, Math.random());
    temel[i * 3] = gecici.r; temel[i * 3 + 1] = gecici.g; temel[i * 3 + 2] = gecici.b;
    temelBoyut[i] = (sec.boyut ?? 0.35) * (0.6 + Math.random() * 0.8);
    omurTop[i] = omur[i] = (sec.omur ?? 0.7) * (0.6 + Math.random() * 0.8);
    yer[i] = sec.yercekimi ?? 8; kay[i] = sec.kay === false ? 0 : 1;
  }
}
// dünya kayma hızı: dünyayla birlikte akan parçacıklar +z yönünde kayar
export function guncelle(dt, dunyaHizi) {
  for (let i = 0; i < N; i++) {
    if (omur[i] <= 0) { boyut[i] = 0; continue; }
    omur[i] -= dt;
    if (omur[i] <= 0) { boyut[i] = 0; renk[i * 3] = renk[i * 3 + 1] = renk[i * 3 + 2] = 0; continue; }
    hiz[i * 3 + 1] -= yer[i] * dt;
    konum[i * 3] += hiz[i * 3] * dt;
    konum[i * 3 + 1] += hiz[i * 3 + 1] * dt;
    konum[i * 3 + 2] += hiz[i * 3 + 2] * dt + (kay[i] ? dunyaHizi * dt : 0);
    if (konum[i * 3 + 1] < 0.02 && yer[i] > 0) { konum[i * 3 + 1] = 0.02; hiz[i * 3 + 1] *= -0.3; }
    const k = omur[i] / omurTop[i];
    renk[i * 3] = temel[i * 3] * k; renk[i * 3 + 1] = temel[i * 3 + 1] * k; renk[i * 3 + 2] = temel[i * 3 + 2] * k;
    boyut[i] = temelBoyut[i] * (0.4 + 0.6 * k);
  }
  if (nokta) { const a = nokta.geometry.attributes; a.position.needsUpdate = a.renk.needsUpdate = a.boyut.needsUpdate = true; }
}
export function temizle() { omur.fill(0); boyut.fill(0); renk.fill(0); }

// hazır etkiler
export const etki = {
  toz(x, z) { sacil(x, 0.1, z, 8, { renk: 0xb59a86, renk2: 0x8a7468, hiz: 1.8, yayilma: 1, omur: 0.5, boyut: 0.5, yercekimi: 1 }); },
  toplama(x, y, z, renk = 0xffe14d) { sacil(x, y, z, 14, { renk, renk2: 0xffffff, hiz: 3.5, omur: 0.45, boyut: 0.3, yercekimi: 2 }); },
  kivilcim(x, y, z) { sacil(x, y, z, 3, { renk: 0xff7a1a, renk2: 0xffd24d, hiz: 2, yukari: 3, omur: 1.2, boyut: 0.25, yercekimi: 5 }); },
  patlama(x, y, z, renk = 0xff6a1a) { sacil(x, y, z, 40, { renk, renk2: 0xffe08a, hiz: 7, omur: 0.9, boyut: 0.5, yercekimi: 6 }); },
  isik(x, y, z) { sacil(x, y, z, 70, { renk: 0xfff2a0, renk2: 0xff9ad5, hiz: 9, omur: 1, boyut: 0.6, yercekimi: 1 }); },
  konfeti(x, y, z, adet = 60) { sacil(x, y, z, adet, { renk: 0xff4d6d, renk2: 0x4dd2ff, hiz: 9, yukari: 6, omur: 2.2, boyut: 0.4, yercekimi: 6, yayilma: 0.9, kay: false }); },
  havaiFisek(x, y, z) {
    const renkler = [0xff3b6b, 0x3bd1ff, 0xffe14d, 0x7dff6b, 0xc86bff]; const r = renkler[(Math.random() * renkler.length) | 0];
    sacil(x, y, z, 50, { renk: r, renk2: 0xffffff, hiz: 11, omur: 1.4, boyut: 1.0, yercekimi: 4, kay: false });
  },
  hizCizgisi(x, y, z) { sacil(x, y, z, 1, { renk: 0xffffff, renk2: 0xaee6ff, hiz: 0.3, omur: 0.35, boyut: 0.25, yercekimi: 0 }); },
  alev(x, y, z) { sacil(x, y, z, 2, { renk: 0xff5a00, renk2: 0xffd000, hiz: 1.2, omur: 0.4, boyut: 0.5, yercekimi: -2 }); },
};
