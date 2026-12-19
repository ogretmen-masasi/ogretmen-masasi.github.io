const rows = [
  // Yükseklik, başın yarı eni, ön ve arka profil derinliği, iki fotoğraftaki satır.
  [0.00,.090,.300,-.145,1008,815],
  [0.06,.201,.351,-.260,992,789],
  [0.12,.251,.387,-.305,954,743],
  [0.20,.291,.406,-.365,885,676],
  [0.26,.313,.416,-.410,826,626],
  [0.31,.325,.421,-.453,777,589],
  [0.345,.328,.423,-.472,748,541],
  [0.38,.332,.424,-.486,711,500],
  [0.43,.337,.422,-.498,658,452],
  [0.49,.334,.420,-.511,602,396],
  [0.55,.333,.418,-.520,545,345],
  [0.62,.340,.422,-.524,482,283],
  [0.69,.342,.418,-.519,420,223],
  [0.76,.337,.408,-.508,359,166],
  [0.84,.319,.390,-.477,292,114],
  [0.91,.282,.310,-.410,227,66],
  [0.96,.219,.212,-.315,174,36],
  [0.986,.141,.107,-.206,144,23],
  [1.00,.018,-.022,-.098,130,20],
];
function kurve(y,k){
  let i=0;
  while(i<rows.length-2&&rows[i+1][0]<y)i++;
  const a=rows[i], b=rows[i+1], p=rows[Math.max(0,i-1)], q=rows[Math.min(rows.length-1,i+2)];
  const d=b[0]-a[0],t=(y-a[0])/d,t2=t*t,t3=t*t2;
  const m0=(b[k]-p[k])/(b[0]-p[0])*d,m1=(q[k]-a[k])/(q[0]-a[0])*d;
  return (2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*m1;
}
function yumusak(a,b,v){
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);
}
export function basKesiti(u,y){
  const a=(u-.5)*2*Math.PI;
  const c=Math.cos(a),s=Math.sin(a);
  const w=kurve(y,1),front=kurve(y,2),back=kurve(y,3);
  const orta=w*s;
  const ilmek=(yy,dy,xx,dx)=>Math.exp(-(((y-yy)/dy)**2+((orta-xx)/dx)**2));
  const burun = .073*ilmek(.351,.039,0,.073)+.044*ilmek(.397,.095,0,.061);
  const dudak = .015*ilmek(.203,.044,0,.126);
  const goz = -.019*ilmek(.466,.046,Math.sign(s)*.147,.084);
  const cene=-.06*(1-yumusak(.08,.30,y));
  const yan=.02-.13*(1-yumusak(.03,.2,y));
  const kulak=.045*Math.exp(-((y-.401)**2)/.009-((Math.abs(a)-1.57)**2)/.048);
  const x=orta+Math.sign(s)*kulak;
  const on = Math.max(0,c);
  let z=yan+(front-yan)*on**.74+(back-yan)*Math.max(0,-c)**.86+(burun+dudak+goz)*on**3;
  z+=cene*Math.abs(s)**3;
  const frontPx=623+(x*805)+23*(1-y)+16*Math.sin(y*Math.PI);
  const sidePx=520+z*820;
  const frontPy=kurve(y,4),sidePy=kurve(y,5);
  return {x,y,z,a,frontPx,frontPy,sidePx,sidePy};
}
