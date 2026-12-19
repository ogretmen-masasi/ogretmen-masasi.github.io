import * as THREE from 'three';

export const TEMAS = .84;
export const TEMAS_SONU = 1.05;
export const HAMLE_SURESI = 2.28;
const POZ = [[0,0],[.39,-.43],[.58,-1.07],[.66,-.93],[TEMAS,1.23],[TEMAS_SONU,1.23],[1.25,.66],[1.53,-.18],[1.83,0],[HAMLE_SURESI,0]];
const karistir = THREE.MathUtils.lerp;
const yumusak = n => n*n*(3-2*n);
const MAX = 17;

function aci(t) {
  let i=1;
  while(i<POZ.length-1&&t>POZ[i][0])i++;
  const [a,x]=POZ[i-1], [b,y]=POZ[i];
  return karistir(x,y,yumusak(THREE.MathUtils.clamp((t-a)/(b-a),0,1)));
}
export function kuyruguSavur(d,yon,t) {
  const deger=aci(t);
  for(let i=0;i<d.kuyruk.length;i++){
    const kemik=d.kuyruk[i];
    kemik.rotation.set(.48*deger*(1-i*.27),yon*deger*[.64,.52,.34][i],0);
  }
}

export function kuyrukIziKur(grup) {
  const g=new THREE.BufferGeometry(), p=new Float32Array(MAX*6), uv=new Float32Array(MAX*4), idx=[];
  for(let i=0;i<MAX;i++){
    uv.set([i/(MAX-1),0,i/(MAX-1),1],i*4);
    if(i>0){const j=i*2;idx.push(j-2,j-1,j,j-1,j+1,j);}
  }
  g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
  const m=new THREE.ShaderMaterial({
    uniforms:{parlak:{value:1}},side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:false,
    blending:THREE.AdditiveBlending,
    vertexShader:'varying vec2 vUV; void main(){vUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 vUV; uniform float parlak;
      void main(){
        float profil=pow(sin(vUV.y*3.14159),.8);
        float alfa=profil*pow(1.-vUV.x,1.45)*parlak;
        vec3 renk=mix(vec3(1.,.45,.12),vec3(1.,.94,.60),profil);
        gl_FragColor=vec4(renk,alfa*.82);
      }
    `,
  });
  const iz=new THREE.Mesh(g,m);iz.frustumCulled=false;iz.renderOrder=4;iz.visible=false;
  const dalga=new THREE.Mesh(new THREE.RingGeometry(.78,1,44),
    new THREE.MeshBasicMaterial({color:0xffdd89,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false}));
  dalga.rotation.x=-Math.PI*.38;dalga.renderOrder=4;dalga.visible=false;
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.translate(128,128);
  const renk=ctx.createRadialGradient(0,0,0,0,0,124);
  renk.addColorStop(0,'#fff');renk.addColorStop(.39,'#fff5ae');renk.addColorStop(.83,'#ffd45f');renk.addColorStop(1,'#eb9023');
  ctx.beginPath();
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10-Math.PI/2,r=i%2?41:(i%4?93:121);
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();ctx.lineJoin='round';ctx.strokeStyle='#723a18';ctx.lineWidth=11;ctx.stroke();
  ctx.fillStyle=renk;ctx.fill();ctx.strokeStyle='#fff5b8';ctx.lineWidth=3;ctx.stroke();
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const parilti=new THREE.Sprite(new THREE.SpriteMaterial({
    map:tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  }));
  parilti.visible=false;parilti.renderOrder=7;
  grup.add(iz,dalga,parilti);
  return {iz,dalga,parilti,p,gecmis:[],uc:new THREE.Vector3(),ic:new THREE.Vector3()};
}

export function kuyrukIziniGizle(v){
  v.iz.visible=false;v.dalga.visible=false;v.parilti.visible=false;v.gecmis.length=0;
}

export function kuyrukIziniCiz(v,d,hamle){
  if(!hamle){kuyrukIziniGizle(v);return;}
  const t=hamle.t;
  if(t>.57&&t<TEMAS+.02){
    const kemik=d.kuyruk.at(-1);
    kemik.localToWorld(v.uc.copy(d.kuyrukUcu));
    v.ic.copy(v.uc).y+=.46;
    v.uc.y-=.24;
    v.gecmis.unshift([v.uc.clone(),v.ic.clone(),t]);
    v.gecmis.length=Math.min(MAX,v.gecmis.length);
  }
  const arr=v.gecmis;
  while(arr.length&&t-arr.at(-1)[2]>.47)arr.pop();
  v.iz.visible=arr.length>1;
  if(arr.length>1){
    for(let i=0;i<MAX;i++){
      const [a,b]=arr[Math.min(arr.length-1,i)];
      v.p.set([a.x,a.y,a.z,b.x,b.y,b.z],i*6);
    }
    v.iz.geometry.attributes.position.needsUpdate=true;
    v.iz.material.uniforms.parlak.value=1-THREE.MathUtils.smoothstep(t,TEMAS+.06,TEMAS+.45);
  }
  const son=t-TEMAS;
  v.dalga.visible=!!hamle.nokta&&son>=0&&son<.68;
  if(v.dalga.visible){
    v.dalga.position.copy(hamle.nokta);
    v.dalga.scale.setScalar(.38+son*3.75);
    v.dalga.material.opacity=(1-son/.68)*.79;
  }
  v.parilti.visible=!!hamle.nokta&&son>=0&&son<.34;
  if(v.parilti.visible){
    const u=son/.34;
    v.parilti.position.copy(hamle.nokta);
    v.parilti.scale.setScalar((.64+.53*Math.sin(Math.PI*Math.min(1,u*1.35)))*(1-u*.43));
    v.parilti.material.opacity=1-THREE.MathUtils.smoothstep(u,.62,1);
  }
}
