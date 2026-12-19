import * as THREE from 'three';

// Dinoların kendi model uzayındaki anatomik işaretler [boyuna z, yükseklik y].
// Arka ve ön uzuvlarda sıra kalça/omuz, diz/dirsek, bilektir.
const ANATOMI = {
  Triceratops:{
    neck:[[.27,.08],[.51,.145]], tail:[[-.49,-.11],[-.68,-.205],[-.84,-.277]],
    hind:[[-.39,.085],[-.37,-.287],[-.46,-.53]], front:[[.145,.015],[.14,-.306],[.22,-.54]], widths:[.235,.224],legWidth:.205,
  },
  Stegosaurus:{
    neck:[[.49,.006],[.75,.14]], tail:[[-.34,-.061],[-.56,-.143],[-.75,-.147]],
    hind:[[-.14,.058],[-.006,-.264],[-.089,-.45]], front:[[.37,-.055],[.4,-.293],[.445,-.454]], widths:[.195,.18],legWidth:.183,
  },
  Parasaurolophus:{
    neck:[[.42,.13],[.65,.305]], tail:[[-.31,-.177],[-.55,-.25],[-.76,-.304]],
    hind:[[-.105,-.155],[0,-.437],[-.115,-.634]], arm:[[.328,-.14],[.371,-.315],[.475,-.565]], widths:[.155,.125],legWidth:.178,
  },
  Velociraptor:{
    neck:[[.425,.235],[.62,.432]], tail:[[-.2,.119],[-.46,.124],[-.72,.101]],
    hind:[[.048,.065],[.126,-.13],[-.007,-.345]], arm:[[.321,.032],[.362,-.145],[.467,-.357]], widths:[.136,.155],legWidth:.148,
  },
  Trex:{
    neck:[[.38,.244],[.546,.443]], tail:[[-.15,-.06],[-.427,-.226],[-.688,-.359]],
    hind:[[.04,.042],[.188,-.225],[.088,-.54]], arm:[[.445,.116],[.465,.028],[.509,-.069]], widths:[.264,.173],legWidth:.215,
  },
  Apatosaurus:{
    neck:[[.466,-.204],[.665,.17],[.751,.533],[.812,.751]], tail:[[-.12,-.427],[-.39,-.523],[-.67,-.534]],
    hind:[[-.006,-.345],[-.006,-.614],[.024,-.771]], front:[[.354,-.349],[.37,-.593],[.429,-.792]], widths:[.127,.124],legWidth:.138,
  },
};

const smooth=(a,b,n)=>THREE.MathUtils.smoothstep(n,a,b);
const lerp=THREE.MathUtils.lerp;
const ort=(a,b)=>lerp(a,b,.5);
const calcAngle=(a,b)=>Math.atan2(b.z-a.z,a.y-b.y);
const mesafe=(a,b)=>Math.hypot(a.z-b.z,a.y-b.y);

export function iskeletKur(ham, tur) {
  const data=ANATOMI[tur], kaynak=ham.geometry;
  const geo=kaynak.clone(), p=geo.attributes.position;
  geo.computeBoundingBox();
  const kemikler=[], konumlar=[];
  function kemik(x,y,z,parent=-1){
    const b=new THREE.Bone(), i=kemikler.length, v=new THREE.Vector3(x,y,z);
    konumlar.push(v);
    b.position.copy(v);
    if(parent>=0){b.position.sub(konumlar[parent]);kemikler[parent].add(b);}
    b.name='Kemik_'+i;kemikler.push(b);
    return i;
  }
  const govde=kemik(0,0,0);
  const boyun=data.neck.map(([z,y],i,a)=>kemik(0,y,z,i?kemikler.length-1:govde));
  const kuyruk=data.tail.map(([z,y],i)=>kemik(0,y,z,i?kemikler.length-1:govde));
  const uzuvlar=[];
  for(const [ad,noktalar] of [['hind',data.hind],['front',data.front||data.arm]]){
    for(const yan of [-1,1]){
      const t=ad==='hind'?0:1, x=data.widths[t]*yan;
      const isArm=!data.front&&ad==='front';
      const ids=noktalar.map(([z,y],i)=>kemik(x,y,z,i?kemikler.length-1:govde));
      uzuvlar.push({ad,yan,ids,noktalar,isArm,genislik:data.legWidth*(isArm?.64:1)});
    }
  }
  const indeks=[], agirlik=[];
  function agirlikVer(x,y,z){
    const dagilim=new Map();
    const ekle=(id,w)=>{if(w>0)dagilim.set(id,(dagilim.get(id)||0)+w);};
    const ayak=uzuvlar.filter(o=>o.yan*x>=0).map(o=>{
      const [[hz,hy],[dz,dy],[az,ay]]=o.noktalar;
      const merkez=y>dy?lerp(dz,hz,smooth(dy,hy,y)):lerp(az,dz,smooth(ay,dy,y));
      const alt=1-smooth(hy-.18,hy+.03,y);
      const uzak=Math.abs(z-merkez);
      const kenar=1-smooth(o.genislik*.52,o.genislik*1.3,uzak);
      const yan=smooth(.016,data.widths[o.ad==='hind'?0:1]*.69,Math.abs(x));
      return {o, w:alt*kenar*yan};
    }).sort((a,b)=>b.w-a.w)[0];
    const w=ayak?.w||0;
    if(w){
      const o=ayak.o,[,d,b]=o.noktalar;
      const alt=1-smooth(d[1]-.115,d[1]+.09,y);
      const taban=1-smooth(b[1]-.059,b[1]+.045,y);
      ekle(o.ids[0],w*(1-alt));
      ekle(o.ids[1],w*alt*(1-taban));
      ekle(o.ids[2],w*alt*taban);
    }
    const kalan=1-w;
    const neck=data.neck, tail=data.tail;
    let nw=0,tw=0;
    if(tur==='Apatosaurus') nw=smooth(neck[0][0]-.19,neck[0][0]+.08,z)*smooth(-.44,-.12,y);
    else if(tur==='Triceratops') nw=smooth(.185,.46,z)*smooth(-.30,-.13,y);
    else if(tur==='Parasaurolophus'||tur==='Velociraptor') nw=smooth(neck[0][0]-.14,neck[0][0]+.13,z)*smooth(neck[0][1]-.28,neck[0][1]+.10,y);
    else nw=smooth(neck[0][0]-.10,neck[0][0]+.19,z)*smooth(neck[0][1]-.26,neck[0][1]+.05,y);
    tw=1-smooth(tail[0][0]-.145,tail[0][0]+.09,z);
    function zincir(ids, d, v, oran){
      if(oran<=0)return;
      let k=0;
      while(k<d.length-2&&v>d[k+1])k++;
      const u=smooth(d[k],d[k+1],v);
      ekle(ids[k],oran*(1-u));ekle(ids[k+1],oran*u);
    }
    zincir(boyun,neck.map(([z,y])=>tur==='Apatosaurus'?y:z),tur==='Apatosaurus'?y:z,kalan*nw);
    zincir(kuyruk,tail.map(([z])=>-z),-z,kalan*tw);
    ekle(govde,kalan*(1-nw)*(1-tw));
    const son=[...dagilim].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const toplam=son.reduce((a,b)=>a+b[1],0)||1;
    for(let i=0;i<4;i++){indeks.push(son[i]?.[0]||0);agirlik.push((son[i]?.[1]||0)/toplam);}
  }
  for(let i=0;i<p.count;i++)agirlikVer(p.getX(i),p.getY(i),p.getZ(i));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indeks,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(agirlik,4));
  return {geo,kemikler,konumlar,govde,boyun,kuyruk,uzuvlar};
}

export function hareketler(ana, tur) {
  const {kemikler,konumlar,govde,boyun,kuyruk,uzuvlar}=ana;
  const D={Idle:3,Walk:1.18,Run:.68,Jump:.79,Attack:1.15,Death:1.06};
  const tmp=new THREE.Quaternion(), euler=new THREE.Euler();
  return Object.fromEntries(Object.entries(D).map(([ad,sure])=>{
    const son=36, zaman=[], deger=kemikler.map(()=>[]), konum=[];
    const dort=uzuvlar.every(o=>!o.isArm);
    const kos=ad==='Run'||ad==='Walk';
    const zip=ad==='Jump',sal=ad==='Attack';
    for(let frame=0;frame<=son;frame++){
      const t=frame/son, faz=t*2*Math.PI;
      zaman.push(t*sure);
      const rot=kemikler.map(()=>[0,0,0]);
      const bob = kos ? Math.cos(faz*2)*.017 : Math.sin(faz)*.009;
      konum.push(0,bob,0);
      rot[govde][0]=sal?Math.sin(Math.PI*t)*.105:(kos?.025*Math.sin(2*faz):.015*Math.sin(faz));
      rot[govde][2]=kos && !dort?.044*Math.sin(faz):0;
      boyun.forEach((id,i)=>{
        const ritm=t*2*Math.PI-(i+1)*.2;
        rot[id][0]=(sal&&i===0 ? .19*Math.sin(Math.PI*t) : (kos?.038:.022)*Math.sin(ritm));
        rot[id][1]=.049*Math.sin(ritm);
      });
      kuyruk.forEach((id,i)=>{
        const ritm=faz-i*.45;
        rot[id][0]=.07*Math.cos(ritm)*(kos?1:.5);
        rot[id][1]=Math.sin(ritm)*(kos?.19:.105)*(i===0?.65:1);
      });
      for(const o of uzuvlar){
        const [u,k,f]=o.ids, [A,B,C]=o.ids.map(i=>konumlar[i]);
        const ters = (o.yan===1)!==(dort&&o.ad==='front');
        const a=faz+(ters?Math.PI:0);
        if(o.isArm){
          rot[u][0]=(kos?.18:.045)*Math.sin(a)+(sal?.19*Math.sin(Math.PI*t):0);
          rot[k][0]=-.09*(kos?Math.cos(a):Math.sin(a));
          continue;
        }
        if(!kos&&!zip) continue;
        const stride=ad==='Run'?.14:.094;
        const yuk=ad==='Run'?.155:.093;
        const dx=zip?.075*Math.sin(Math.PI*t)*(o.ad==='front'?1:-1):stride*Math.cos(a);
        const dy=zip?.185*Math.sin(Math.PI*t):yuk*Math.max(0,Math.sin(a))-bob;
        const z=C.z+dx,y=C.y+dy;
        const l1=mesafe(A,B),l2=mesafe(B,C);
        const dist=THREE.MathUtils.clamp(Math.hypot(z-A.z,y-A.y),Math.abs(l1-l2)+.001,l1+l2-.001);
        const anaA=Math.atan2(z-A.z,A.y-y), ustA=calcAngle(A,B), altA=calcAngle(B,C);
        const yon=Math.sign(ustA-calcAngle(A,C))||(o.ad==='front'?-1:1);
        const aci=anaA+yon*Math.acos(THREE.MathUtils.clamp((l1*l1+dist*dist-l2*l2)/(2*l1*dist),-1,1));
        const By=A.y-l1*Math.cos(aci), Bz=A.z+l1*Math.sin(aci);
        const alt=Math.atan2(z-Bz,By-y);
        const ustRot=ustA-aci, altRot=altA-alt;
        rot[u][0]=ustRot;
        rot[k][0]=altRot-ustRot;
        rot[f][0]=-altRot-(kos?.095*Math.max(0,Math.sin(a)):0);
      }
      for(let i=0;i<kemikler.length;i++){
        tmp.setFromEuler(euler.set(...rot[i]));
        deger[i].push(tmp.x,tmp.y,tmp.z,tmp.w);
      }
    }
    const tracks=kemikler.map((b,i)=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',zaman,deger[i]));
    tracks.push(new THREE.VectorKeyframeTrack(kemikler[govde].name+'.position',zaman,konum));
    return [ad,new THREE.AnimationClip(tur+'_'+ad,sure,tracks)];
  }));
}
