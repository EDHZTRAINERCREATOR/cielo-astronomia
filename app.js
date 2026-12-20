"use strict";
/* ===== Estado y utilidades ===== */
const $=i=>document.getElementById(i);
const pad=n=>String(n).padStart(2,'0');
const CARD=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
const card=az=>CARD[Math.round(rev(az)/22.5)%16];
const fmtT=(d,s)=>d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit',...(s?{second:'2-digit'}:{})});
const fmtD=d=>d.toLocaleDateString('es',{weekday:'short',day:'numeric',month:'short'});
const fmtDT=d=>fmtD(d)+' '+fmtT(d);
const deg=(x,n=0)=>x.toFixed(n)+'°';
const hms=ra=>{const h=ra/15,hh=Math.floor(h),m=Math.floor((h-hh)*60);return hh+'h '+pad(m)+'m'};
const dms=d=>(d<0?'−':'+')+Math.abs(d).toFixed(1)+'°';
function h(tag,props,...kids){const e=document.createElement(tag);for(const k in props||{}){if(k==='class')e.className=props[k];else if(k.startsWith('on'))e.addEventListener(k.slice(2),props[k]);else e.setAttribute(k,props[k])}for(const c of kids.flat())if(c!=null&&c!==false)e.append(c.nodeType?c:document.createTextNode(c));return e}
const TYPES={g:'Galaxia',gc:'Cúmulo globular',oc:'Cúmulo abierto',pn:'Nebulosa planetaria',snr:'Remanente de supernova',neb:'Nebulosa',dn:'Nebulosa oscura',ast:'Región del cielo'};
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};

const S={lat:4.711,lon:-74.072,elev:2600,place:'Bogotá',live:true,manual:null,play:false,t:new Date(),
  mode:'map',cam:false,lim:6.0,dsoLim:10.5,azOff:0,altOff:0,red:false,
  layers:{cons:true,names:true,grid:true,mw:true,dso:true,sats:true},
  fov:55,view:{az:180,alt:40},sens:{on:false,src:'',cam:null,last:0,raw:null},
  sel:null,auto:null,target:null,tab:'cielo',sats:[],loaded:false};
Object.assign(S,store.get('cielo2.settings',{}));
if(S.layers&&S.layers.eq===undefined)S.layers.eq=false;
const saveSettings=()=>store.set('cielo2.settings',{lat:S.lat,lon:S.lon,elev:S.elev,place:S.place,lim:S.lim,azOff:S.azOff,altOff:S.altOff,red:S.red,layers:S.layers,fov:S.fov});
const nowT=()=>S.live?new Date():new Date(S.manual);
const D={stars:null,dso:null,cons:null,mw:null};
const F={}; // datos por cuadro

/* ===== Carga de catálogos ===== */
async function loadData(){
  const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.json()});
  const [st,dso,cons,mw]=await Promise.all([get('data/stars.json'),get('data/dso.json'),get('data/cons.json'),get('data/mw.json')]);
  const P=precessionMatrix(new Date());const pv=(ra,dec)=>{const v=eqVec(ra,dec);return[P[0]*v[0]+P[1]*v[1]+P[2]*v[2],P[3]*v[0]+P[4]*v[1]+P[5]*v[2],P[6]*v[0]+P[7]*v[1]+P[8]*v[2]]};
  const n=st.s.length;D.stars={n,x:new Float32Array(n),y:new Float32Array(n),z:new Float32Array(n),mag:new Float32Array(n),bv:new Float32Array(n),names:st.n};
  st.s.forEach((s,i)=>{const v=pv(s[0],s[1]);D.stars.x[i]=v[0];D.stars.y[i]=v[1];D.stars.z[i]=v[2];D.stars.mag[i]=s[2];D.stars.bv[i]=s[3]});
  D.dso=dso.map(o=>{const v=pv(o[2],o[3]);return{id:o[0],name:o[1],ra:o[2],dec:o[3],mag:o[4],type:o[5],a:o[6],b:o[7],con:o[8],v}});
  D.cons=cons.map(c=>({id:c.id,es:c.es,la:c.la,gen:c.gen,cv:pv(c.c[0],c.c[1]),lines:c.l.map(seg=>seg.map(p=>pv(p[0],p[1]))),rings:prepRings(c.b)}));
  D.consById={};D.cons.forEach(c=>D.consById[c.id]=c);
  D.mw=mw.map(c=>({v:pv(c[0],c[1]),l:c[2]}));
  S.loaded=true;
}
function prepRings(b){return b.map(ring=>{const o=[ring[0].slice()];for(let i=1;i<ring.length;i++){let [x,y]=ring[i];const px=o[o.length-1][0];while(x-px>180)x-=360;while(x-px<-180)x+=360;o.push([x,y])}
  const d=o[o.length-1][0]-o[0][0];if(Math.abs(d)>180){const pole=(o.reduce((s,p)=>s+p[1],0)/o.length)>0?90:-90;o.push([o[o.length-1][0],pole],[o[0][0],pole])}return o})}
function pip(lon,lat,ring){let ins=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const[xi,yi]=ring[i],[xj,yj]=ring[j];if(((yi>lat)!==(yj>lat))&&(lon<(xj-xi)*(lat-yi)/(yj-yi)+xi))ins=!ins}return ins}
/* constelación de un punto (ra, dec en grados, época de la fecha ≈ J2000) */
function conOf(ra,dec){const lon=ra>180?ra-360:ra;for(const c of D.cons)for(const ring of c.rings)for(const k of[-360,0,360])if(pip(lon+k,dec,ring))return c;
  let best=null,bd=-2;const v=eqVec(ra,dec);for(const c of D.cons){const d=v[0]*c.cv[0]+v[1]*c.cv[1]+v[2]*c.cv[2];if(d>bd){bd=d;best=c}}return best}
function conOfVec(x,y,z){return conOf(rev(Math.atan2(y,x)*R2D),Math.asin(clamp(z,-1,1))*R2D)}

/* ===== Nombres ===== */
const GREEK={'α':'α','β':'β','γ':'γ','δ':'δ','ε':'ε','ζ':'ζ','η':'η','θ':'θ','ι':'ι','κ':'κ','λ':'λ','μ':'μ','ν':'ν','ξ':'ξ','ο':'ο','π':'π','ρ':'ρ','σ':'σ','τ':'τ','υ':'υ','φ':'φ','χ':'χ','ψ':'ψ','ω':'ω'};
function starInfo(i){
  const nm=D.stars.names[i],mag=D.stars.mag[i];let name='',desig='',con=null;
  if(nm){con=D.consById[nm[3]]||null;const gen=con?con.gen:'';
    if(nm[1])desig=nm[1].replace(/(\d)/g,m=>'¹²³⁴⁵⁶⁷⁸⁹'[m-1]||m)+' '+gen;else if(nm[2])desig=nm[2]+' '+gen;
    name=nm[0]||desig;if(nm[0]&&desig)name=nm[0]}
  if(!con)con=conOfVec(D.stars.x[i],D.stars.y[i],D.stars.z[i]);
  if(!name)name='Estrella de mag '+mag.toFixed(1);
  return{name,desig:nm&&nm[0]?desig:'',con,mag};
}
function bvRGB(bv){const stops=[[-0.3,155,176,255],[0,185,205,255],[0.4,248,247,255],[0.8,255,236,200],[1.2,255,200,140],[1.8,255,160,110]];
  if(bv<=stops[0][0])return stops[0].slice(1);for(let i=1;i<stops.length;i++)if(bv<=stops[i][0]){const a=stops[i-1],b=stops[i],t=(bv-a[0])/(b[0]-a[0]);return[1,2,3].map(k=>Math.round(a[k]+(b[k]-a[k])*t))}return stops[stops.length-1].slice(1)}
const BVCOL=[];for(let i=0;i<=40;i++)BVCOL.push(bvRGB(-0.4+i*0.075));
const bvCss=(bv,red)=>{if(red)return'rgb(255,140,120)';const c=BVCOL[clamp(Math.round((bv+0.4)/0.075),0,40)];return'rgb('+c[0]+','+c[1]+','+c[2]+')'};

/* ===== Orientación de la cámara (modo Apuntar) ===== */
const norm3=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function rotZ(v,deg){const c=Math.cos(deg*D2R),s=Math.sin(deg*D2R);return[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]]}
/* cámara: {r,u,f} en ENU. Con sensor: de la matriz del dispositivo; sin sensor: del rumbo/altura manual */
function manualCam(){const f=altAzToEnu(S.view.alt,S.view.az),r=norm3([Math.cos(S.view.az*D2R),-Math.sin(S.view.az*D2R),0]);return{r,u:cross(r,f),f}}
function sensorCam(raw){ // raw: columnas de la matriz dispositivo→tierra: right, up, z(sale por la pantalla)
  let r=raw.r,u=raw.u,f=[-raw.z[0],-raw.z[1],-raw.z[2]];
  const off=S.azOff;if(off){r=rotZ(r,-off);u=rotZ(u,-off);f=rotZ(f,-off)}
  return{r,u,f}}
function eulerToRaw(alpha,beta,gamma){const a=alpha*D2R,b=beta*D2R,g=gamma*D2R,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
  return{r:[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg],u:[-sa*cb,ca*cb,sb],z:[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg]}}
function quatToRaw(q){const[x,y,z,w]=q;return{r:[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],u:[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],z:[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]}}
function pushSensor(raw){ // suavizado exponencial de la matriz
  const k=0.3;let m=S.sens.raw;if(!m){S.sens.raw={r:raw.r.slice(),u:raw.u.slice(),z:raw.z.slice()}}
  else{for(const key of['r','u','z'])for(let i=0;i<3;i++)m[key][i]+=(raw[key][i]-m[key][i])*k;
    m.r=norm3(m.r);m.z=norm3(m.z);m.u=norm3(cross(m.z,m.r));m.r=norm3(cross(m.u,m.z))}
  S.sens.last=performance.now();
}
let sensorObj=null,evtOn=false;
function sensorStatus(t){const el=$('sensMsg');if(el)el.textContent=t}
async function enableSensors(){
  if(S.sens.on)return true;
  sensorStatus('Activando sensores…');
  try{if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){const r=await DeviceOrientationEvent.requestPermission();if(r!=='granted'){sensorStatus('Permiso de sensores denegado.');return false}}}catch(e){}
  let gotSensor=false;
  try{
    if('AbsoluteOrientationSensor' in window){
      const sensor=new AbsoluteOrientationSensor({frequency:30,referenceFrame:'screen'});
      sensor.addEventListener('reading',()=>{gotSensor=true;S.sens.src='AbsoluteOrientationSensor';pushSensor(quatToRaw(sensor.quaternion))});
      sensor.addEventListener('error',e=>{if(!evtOn)startEvents()});
      sensor.start();sensorObj=sensor;
    }
  }catch(e){}
  setTimeout(()=>{if(!gotSensor&&!evtOn)startEvents()},1200);
  S.sens.on=true;return true;
}
function startEvents(){
  evtOn=true;
  const onEv=e=>{if(e.alpha==null||e.beta==null)return;if(sensorObj&&S.sens.src==='AbsoluteOrientationSensor')return;S.sens.src=e.absolute?'deviceorientationabsolute':'deviceorientation (relativa)';pushSensor(eulerToRaw(e.alpha,e.beta,e.gamma||0))};
  window.addEventListener('deviceorientationabsolute',onEv,true);
  window.addEventListener('deviceorientation',e=>{if(S.sens.src==='deviceorientationabsolute'||S.sens.src==='AbsoluteOrientationSensor')return;onEv(e)},true);
}
function disableSensors(){S.sens.on=false;S.sens.raw=null;try{sensorObj&&sensorObj.stop()}catch(e){}sensorObj=null}
function getCam(){return S.sens.on&&S.sens.raw?sensorCam(S.sens.raw):manualCam()}
let wake=null;async function keepAwake(on){try{if(on&&navigator.wakeLock&&!wake){wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null})}else if(!on&&wake){await wake.release();wake=null}}catch(e){}}

/* ===== Dibujo ===== */
const cv=$('sky'),ctx=cv.getContext('2d'),mwc=document.createElement('canvas'),mwx=mwc.getContext('2d');
let W=300,H=300,DPR=1,labels=[],hits=[];
function sizeCanvas(){const r=cv.parentElement.getBoundingClientRect();const w=Math.max(200,Math.round(r.width)),hh=Math.max(200,Math.round(r.height));DPR=Math.min(2,window.devicePixelRatio||1);
  if(w!==W||hh!==H||cv.width!==Math.round(w*DPR)){W=w;H=hh;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);cv.style.width=W+'px';cv.style.height=H+'px'}}
function mixHex(a,b,t){const p=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));const A=p(a),B=p(b);return'rgb('+A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')+')'}
function placeLabel(txt,x,y,font,color,align){ctx.font=font;const w=ctx.measureText(txt).width,hgt=13;const x0=align==='right'?x-w:x,r=[x0-2,y-hgt,x0+w+2,y+3];
  for(const q of labels)if(r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1])return false;labels.push(r);ctx.fillStyle=color;ctx.textAlign=align||'left';ctx.fillText(txt,x,y);return true}
function bodyById(id){return F.sky&&F.sky.bodies.find(b=>b.id===id)}
function prepFrame(){F.lst=lstOf(S.t,S.lon);F.M=horMatrix(F.lst,S.lat);F.sky=computeBodies(S.t,S.lat,S.lon)}
function render(){
  if(!S.loaded||S.tab!=='cielo')return;
  sizeCanvas();ctx.setTransform(DPR,0,0,DPR,0,0);
  const red=S.red,col=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  prepFrame();
  const sunAlt=F.sky.sunAlt,M=F.M,ar=S.mode==='ar',date=S.t;
  const st=D.stars;let nStars=0;{let lo=0,hi=st.n;while(lo<hi){const m=(lo+hi)>>1;if(st.mag[m]<=S.lim)lo=m+1;else hi=m}nStars=lo}
  const limEff=sunAlt>0?-3:Math.min(S.lim,S.lim+1.0-7*clamp((sunAlt+18)/18,0,1)); // el cielo claro oculta lo débil
  // proyección
  let cx=W/2,cy=H/2,R=Math.min(W,H)/2-22,fpx=1,A=null,cam=null;
  const o=[0,0];let proj;
  if(ar){cam=getCam();fpx=(H/2)/Math.tan(S.fov*D2R/2);
    const rows=[cam.r,cam.u,cam.f];A=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)A.push(rows[i][0]*M[j]+rows[i][1]*M[3+j]+rows[i][2]*M[6+j]);
    proj=(x,y,z,out)=>{const zs=A[6]*x+A[7]*y+A[8]*z;if(zs<=0.02)return false;const k=fpx/zs,X=cx+k*(A[0]*x+A[1]*y+A[2]*z),Y=cy-k*(A[3]*x+A[4]*y+A[5]*z);if(X<-60||X>W+60||Y<-60||Y>H+60)return false;out[0]=X;out[1]=Y;return true}}
  else proj=(x,y,z,out)=>{const e=M[0]*x+M[1]*y+M[2]*z,n=M[3]*x+M[4]*y+M[5]*z,u=M[6]*x+M[7]*y+M[8]*z;if(u<-0.02)return false;const alt=Math.asin(u>1?1:u),r=(1-alt/(Math.PI/2))*R,hh=Math.hypot(e,n)||1;out[0]=cx-r*e/hh;out[1]=cy-r*n/hh;return true};
  F.proj=proj;F.cam=cam;F.A=A;F.R=R;F.cx=cx;F.cy=cy;F.fpx=fpx;
  // fondo
  const tw=clamp((sunAlt+18)/18,0,1);let bg=red?'#080000':mixHex('#03060f','#26466f',tw);if(!red&&sunAlt>0)bg=mixHex('#26466f','#4f86c2',clamp(sunAlt/12,0,1));
  ctx.clearRect(0,0,W,H);
  if(ar){if(!S.cam){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)}}else{ctx.fillStyle=col('--bg');ctx.fillRect(0,0,W,H);ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.fillStyle=bg;ctx.fill();ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.clip()}
  labels=[];hits=[];
  const mutC=col('--mut'),lineC=col('--line'),fgC=col('--fg'),accC=col('--acc');
  // Vía Láctea
  if(S.layers.mw&&sunAlt<-8&&D.mw){const sw=Math.max(80,Math.round(W/4)),sh=Math.max(80,Math.round(H/4));if(mwc.width!==sw||mwc.height!==sh){mwc.width=sw;mwc.height=sh}
    mwx.clearRect(0,0,sw,sh);const sc=sw/W,rad=ar?Math.max(4,2.6*fpx*D2R*1.2):Math.max(3,R*(2.4/90)*1.4)*1;const base=red?'255,90,70':'150,175,235';
    const alphaK=clamp((-sunAlt-8)/10,0,1);
    for(const c of D.mw){if(!proj(c.v[0],c.v[1],c.v[2],o))continue;mwx.fillStyle='rgba('+base+','+(0.03*c.l*alphaK).toFixed(3)+')';mwx.beginPath();mwx.arc(o[0]*sc,o[1]*sc,rad*sc,0,7);mwx.fill()}
    ctx.imageSmoothingEnabled=true;try{ctx.filter='blur('+(ar?10:4)+'px)'}catch(e){}ctx.drawImage(mwc,0,0,W,H);try{ctx.filter='none'}catch(e){}}
  // cuadrícula horizontal
  if(S.layers.grid){ctx.strokeStyle=lineC;ctx.lineWidth=.8;ctx.globalAlpha=.8;
    const tp=(alt,az,out)=>{const v=altAzToEnu(alt,az);// ENU → ecuatorial (transpuesta de M)
      const x=M[0]*v[0]+M[3]*v[1]+M[6]*v[2],y=M[1]*v[0]+M[4]*v[1]+M[7]*v[2],z=M[2]*v[0]+M[5]*v[1]+M[8]*v[2];return proj(x,y,z,out)};
    const line=(pts)=>{ctx.beginPath();let pen=false;for(const[a,z]of pts){if(tp(a,z,o)){if(pen)ctx.lineTo(o[0],o[1]);else{ctx.moveTo(o[0],o[1]);pen=true}}else pen=false}ctx.stroke()};
    for(const a of(ar?[0,15,30,45,60,75]:[30,60])){const pts=[];for(let az=0;az<=360;az+=4)pts.push([a,az]);line(pts)}
    for(let az=0;az<360;az+=(ar?30:45)){const pts=[];for(let a=0;a<=90;a+=3)pts.push([a,az]);line(pts)}
    ctx.globalAlpha=1;
    if(ar){ctx.strokeStyle=mutC;ctx.lineWidth=2;const pts=[];for(let az=0;az<=360;az+=2)pts.push([0,az]);line(pts);ctx.font='700 14px system-ui';
      [['N',0],['NE',45],['E',90],['SE',135],['S',180],['SO',225],['O',270],['NO',315]].forEach(([t,az])=>{if(tp(2,az,o)){ctx.fillStyle=fgC;ctx.textAlign='center';ctx.fillText(t,o[0],o[1]-6)}});
      if(tp(90,0,o)){ctx.fillStyle=mutC;ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillText('cenit',o[0],o[1]-6);ctx.beginPath();ctx.arc(o[0],o[1],3,0,7);ctx.stroke()}}}
  // constelaciones
  if(S.layers.cons){ctx.strokeStyle=red?'#7a2a20':'#3f6199';ctx.lineWidth=1.1;ctx.globalAlpha=sunAlt>-6?(sunAlt>0?.2:.5):.9;
    for(const c of D.cons){ctx.beginPath();for(const seg of c.lines){let pen=false;for(const v of seg){if(proj(v[0],v[1],v[2],o)){if(pen)ctx.lineTo(o[0],o[1]);else{ctx.moveTo(o[0],o[1]);pen=true}}else pen=false}}ctx.stroke()}
    ctx.globalAlpha=1}
  // estrellas
  const starScreen=[];
  for(let i=0;i<nStars;i++){const mg=st.mag[i];if(mg>limEff)continue;const x=st.x[i],y=st.y[i],z=st.z[i];if(!proj(x,y,z,o))continue;
    const rr=clamp((3.6-.62*mg)*(ar?clamp(Math.sqrt(55/S.fov),.8,2.2):1),.6,ar?9:5);
    const fade=clamp(.5+(limEff-mg)*.25,.5,1);ctx.globalAlpha=fade;ctx.fillStyle=bvCss(st.bv[i],red);
    if(rr<1.5)ctx.fillRect(o[0]-rr/2,o[1]-rr/2,rr,rr);else{ctx.beginPath();ctx.arc(o[0],o[1],rr,0,7);ctx.fill()}
    ctx.globalAlpha=1;
    if(mg<3.2)hits.push({x:o[0],y:o[1],k:'star',i,pri:mg<2?2:3});
    if(mg<2.6)starScreen.push([i,o[0],o[1],rr])}
  // etiquetas de estrellas
  if(S.layers.names&&sunAlt<-6){ctx.textBaseline='alphabetic';const maxMag=ar?clamp(1.2+(55/S.fov)*0.9,1.2,5.5):1.9;
    for(const[i,x,y,rr]of starScreen){if(st.mag[i]>maxMag)continue;const nm=D.stars.names[i];if(!nm||!nm[0]&&st.mag[i]>3.2)continue;const inf=starInfo(i);
      placeLabel(inf.name,x+rr+4,y+4,'12px system-ui',mutC)}}
  // objetos de cielo profundo
  if(S.layers.dso&&sunAlt<-6){const ds=D.dso;const zf=ar?55/S.fov:1;
    for(let i=0;i<ds.length;i++){const d=ds[i];if(d.mag>S.dsoLim&&d.type!=='dn'&&d.mag!==99)continue;if(d.type==='dn'&&(ar&&S.fov>30))continue;if(!ar&&d.mag>8.5&&d.a<20)continue;
      if(!proj(d.v[0],d.v[1],d.v[2],o))continue;
      const szpx=ar?Math.max(5,d.a/60*fpx*D2R):Math.max(4,d.a/60/90*R);const r=Math.min(Math.max(4,szpx/2),ar?160:14);
      ctx.strokeStyle=red?'#ff9a5a':({g:'#d8a7ff',gc:'#ffd27a',oc:'#9be0ff',pn:'#7affc8',snr:'#ff8fa8',neb:'#ff9fd6',dn:'#8a93a8',ast:'#cfd6ff'}[d.type]||'#cfd6ff');ctx.lineWidth=1.3;ctx.beginPath();
      if(d.type==='g'){ctx.ellipse(o[0],o[1],r,Math.max(2,r*(d.b&&d.a?Math.max(.35,d.b/d.a):.6)),-0.5,0,7)}
      else if(d.type==='gc'){ctx.arc(o[0],o[1],r,0,7);ctx.moveTo(o[0]-r,o[1]);ctx.lineTo(o[0]+r,o[1]);ctx.moveTo(o[0],o[1]-r);ctx.lineTo(o[0],o[1]+r)}
      else if(d.type==='oc'){ctx.setLineDash([3,3]);ctx.arc(o[0],o[1],r,0,7)}
      else if(d.type==='pn'){ctx.arc(o[0],o[1],r*.7,0,7);ctx.moveTo(o[0]-r*1.2,o[1]);ctx.lineTo(o[0]-r*.7,o[1]);ctx.moveTo(o[0]+r*.7,o[1]);ctx.lineTo(o[0]+r*1.2,o[1])}
      else if(d.type==='dn'){ctx.setLineDash([2,4]);ctx.rect(o[0]-r,o[1]-r*.7,r*2,r*1.4)}
      else{ctx.rect(o[0]-r,o[1]-r,r*2,r*2)}
      ctx.stroke();ctx.setLineDash([]);
      hits.push({x:o[0],y:o[1],k:'dso',i,pri:1,rad:r});
      if(S.layers.names&&(d.mag<(ar?(S.fov>35?8:9.5):5.2)&&d.mag!==99||ar&&(d.mag===99||S.fov<25)&&S.fov<45)){const code=/^M \d/.test(d.id)?d.id.replace(' ',''):d.id;placeLabel(d.name?code+' · '+d.name:code,o[0]+r+4,o[1]+4,'11px system-ui',accC)}}}
  // Sol, Luna, planetas
  for(const b of F.sky.bodies){if(b.alt<-1&&!ar)continue;if(b.alt<-1)continue;const v=eqVec(b.ra,b.dec);if(!proj(v[0],v[1],v[2],o))continue;const x=o[0],y=o[1];
    if(b.type==='sol'){const g=ctx.createRadialGradient(x,y,2,x,y,22);g.addColorStop(0,'rgba(255,230,150,.9)');g.addColorStop(1,'rgba(255,200,80,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,22,0,7);ctx.fill();ctx.beginPath();ctx.arc(x,y,8,0,7);ctx.fillStyle=red?'#ff9a5a':'#ffe08a';ctx.fill()}
    else if(b.type==='luna'){const rm=ar?Math.max(8,0.26*fpx*D2R):9;ctx.beginPath();ctx.arc(x,y,rm,0,7);ctx.fillStyle=red?'#3a0d0d':'#2a3350';ctx.fill();
      const k=b.illum,wax=b.phaseAng<180,rx=Math.max(.01,rm*Math.abs(1-2*k)),PI=Math.PI;ctx.fillStyle=red?'#ff9a8a':'#f4f1e2';ctx.beginPath();
      if(wax){ctx.arc(x,y,rm,-PI/2,PI/2,false);ctx.ellipse(x,y,rx,rm,0,PI/2,-PI/2,k<.5)}else{ctx.arc(x,y,rm,PI/2,3*PI/2,false);ctx.ellipse(x,y,rx,rm,0,3*PI/2,PI/2,k<.5)}
      ctx.closePath();ctx.fill()}
    else{const r=clamp(3.6-.4*b.mag,2.8,6);ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=red?'#ff9a5a':PCOL[b.name];ctx.fill();ctx.beginPath();ctx.arc(x,y,r+3,0,7);ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=1;ctx.stroke()}
    if(S.layers.names)placeLabel(b.name,x+12,y-8,'600 12px system-ui',fgC);
    hits.push({x,y,k:'body',id:b.id,pri:0})}
  // satélites
  if(S.layers.sats){for(const sat of S.sats){const s=sat.st;if(!s||s.el<0)continue;const v=altAzToEnu(s.el,s.az);const x=M[0]*v[0]+M[3]*v[1]+M[6]*v[2],y=M[1]*v[0]+M[4]*v[1]+M[7]*v[2],z=M[2]*v[0]+M[5]*v[1]+M[8]*v[2];if(!proj(x,y,z,o))continue;
      ctx.fillStyle=s.sunlit?col('--warm'):mutC;ctx.fillRect(o[0]-3,o[1]-3,6,6);
      if(S.layers.names&&(S.sats.length<=10||(S.sel&&S.sel.k==='sat'&&S.sel.id===sat.id)||s.sunlit&&sunAlt<-6))placeLabel(sat.name,o[0]+7,o[1]+4,'11px system-ui',accC);
      hits.push({x:o[0],y:o[1],k:'sat',id:sat.id,pri:1})}}
  // trayectoria del satélite elegido o guiado
  {const ref=(S.target&&S.target.k==='sat'?S.target:(S.sel&&S.sel.k==='sat'?S.sel:null));const sat=ref&&S.sats.find(q=>q.id===ref.id);
   if(sat&&S.layers.sats){const key=sat.id+'_'+Math.floor(S.t.getTime()/20000);if(!F.trk||F.trk.key!==key){const pts=[];for(let k=-9;k<=45;k++){const d=new Date(S.t.getTime()+k*20000),st=satState(sat,d,S.lat,S.lon,S.elev/1000);pts.push(st?{az:st.az,el:st.el,k,lit:st.sunlit}:null)}F.trk={key,pts}}
    ctx.save();ctx.lineWidth=2;ctx.strokeStyle=accC;ctx.globalAlpha=.8;let pen=false;ctx.beginPath();const P=F.trk.pts;let last=null;
    for(const p of P){if(!p||p.el<0){pen=false;continue}const v=altAzToEnu(p.el,p.az),x=M[0]*v[0]+M[3]*v[1]+M[6]*v[2],y=M[1]*v[0]+M[4]*v[1]+M[7]*v[2],z=M[2]*v[0]+M[5]*v[1]+M[8]*v[2];
      if(!proj(x,y,z,o)){pen=false;continue}if(!pen){ctx.moveTo(o[0],o[1]);pen=true}else ctx.lineTo(o[0],o[1]);last=[o[0],o[1],p.k]}
    ctx.setLineDash([6,5]);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle=accC;for(const p of P){if(!p||p.el<0||p.k<=0||p.k%9!==0)continue;const v=altAzToEnu(p.el,p.az),x=M[0]*v[0]+M[3]*v[1]+M[6]*v[2],y=M[1]*v[0]+M[4]*v[1]+M[7]*v[2],z=M[2]*v[0]+M[5]*v[1]+M[8]*v[2];if(proj(x,y,z,o)){ctx.beginPath();ctx.arc(o[0],o[1],2.5,0,7);ctx.fill();ctx.font='10px system-ui';ctx.fillText('+'+Math.round(p.k/3)+' min',o[0]+5,o[1]-4)}}
    ctx.restore()}}
  // selección y objetivo
  const hs=S.sel&&findHit(S.sel);if(hs){ctx.beginPath();ctx.arc(hs.x,hs.y,15,0,7);ctx.strokeStyle=accC;ctx.lineWidth=2;ctx.stroke()}
  if(S.target)drawTarget(ctx,proj,o,accC,fgC,ar);
  if(!ar)ctx.restore();
  // marcas cardinales en el mapa
  if(!ar){ctx.fillStyle=mutC;ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';[['N',0],['E',90],['S',180],['O',270]].forEach(([t,az])=>{const r=R+12,a=az*D2R;ctx.fillText(t,cx-r*Math.sin(a),cy-r*Math.cos(a))});ctx.textBaseline='alphabetic';
    ctx.strokeStyle=lineC;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.stroke()}
  else{ // mira central
    ctx.strokeStyle=red?'#ff7b69':'rgba(160,255,200,.85)';ctx.lineWidth=1.4;const L=12;ctx.beginPath();ctx.arc(cx,cy,22,0,7);ctx.moveTo(cx-L-22,cy);ctx.lineTo(cx-8,cy);ctx.moveTo(cx+8,cy);ctx.lineTo(cx+L+22,cy);ctx.moveTo(cx,cy-L-22);ctx.lineTo(cx,cy-8);ctx.moveTo(cx,cy+8);ctx.lineTo(cx,cy+L+22);ctx.stroke()}
  // HUD
  const hud=$('hud');
  if(ar){const f=cam.f,pa=enuToAltAz(f[0],f[1],f[2]);F.point=pa;const ck=Math.round(pa.az/1.5)+'_'+Math.round(pa.alt/1.5);if(F.ck!==ck){F.ck=ck;F.cc=conOfEnu(f)}const cc=F.cc;hud.textContent=card(pa.az)+' '+Math.round(pa.az)+'° · alt '+Math.round(pa.alt)+'° · '+(cc?cc.es:'')+(S.sens.on?'':' · sin sensor')}
  else hud.textContent=sunAlt>0?'Es de día: no se ven estrellas':sunAlt>-18?'Crepúsculo: solo lo más brillante':'Noche cerrada';
  F.limEff=limEff;
  // identificación automática en el centro
  if(ar){const ff=cam.f;const cands=identify(ff,clamp(S.fov*0.07,1,6));S.auto=cands[0]||null;F.cands=cands;updateIdent()}
}
function conOfEnu(v){// ENU → ecuatorial
  const M=F.M;const x=M[0]*v[0]+M[3]*v[1]+M[6]*v[2],y=M[1]*v[0]+M[4]*v[1]+M[7]*v[2],z=M[2]*v[0]+M[5]*v[1]+M[8]*v[2];return conOfVec(x,y,z)}
function findHit(sel){return hits.find(q=>q.k===sel.k&&(sel.k==='star'||sel.k==='dso'?q.i===sel.i:q.id===sel.id))}
function drawTarget(ctx,proj,o,accC,fgC,ar){
  const t=S.target;const v=objVec(t);if(!v)return;const M=F.M;
  const vis=proj(v[0],v[1],v[2],o);
  if(vis){ctx.beginPath();ctx.arc(o[0],o[1],19,0,7);ctx.strokeStyle='#7affc8';ctx.lineWidth=2;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([])}
  else if(ar){const e=M[0]*v[0]+M[1]*v[1]+M[2]*v[2],n=M[3]*v[0]+M[4]*v[1]+M[5]*v[2],u=M[6]*v[0]+M[7]*v[1]+M[8]*v[2];const cam=F.cam;
    const xs=dot(cam.r,[e,n,u]),ys=dot(cam.u,[e,n,u]);const ang=Math.atan2(-ys,xs),R2=Math.min(W,H)/2-34;const ax=W/2+R2*Math.cos(ang),ay=H/2+R2*Math.sin(ang);
    ctx.save();ctx.translate(ax,ay);ctx.rotate(ang);ctx.fillStyle='#7affc8';ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,-10);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();ctx.restore()}
}
/* vector ecuatorial (de la fecha) de un objeto referenciado {k,i|id} */
function objVec(r){
  if(!r)return null;
  if(r.k==='star')return[D.stars.x[r.i],D.stars.y[r.i],D.stars.z[r.i]];
  if(r.k==='dso'){const d=D.dso[r.i];return d.v}
  if(r.k==='body'){const b=bodyById(r.id);return b?eqVec(b.ra,b.dec):null}
  if(r.k==='sat'){const s=S.sats.find(q=>q.id===r.id);if(!s||!s.st)return null;const v=altAzToEnu(s.st.el,s.st.az),M=F.M;return[M[0]*v[0]+M[3]*v[1]+M[6]*v[2],M[1]*v[0]+M[4]*v[1]+M[7]*v[2],M[2]*v[0]+M[5]*v[1]+M[8]*v[2]]}
  return null}
const objEnu=r=>{const v=objVec(r);if(!v)return null;const M=F.M;return[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[3]*v[0]+M[4]*v[1]+M[5]*v[2],M[6]*v[0]+M[7]*v[1]+M[8]*v[2]]};

/* ===== Identificación: ¿qué es esto? ===== */
function identify(enu,radiusDeg){
  const M=F.M,t=[M[0]*enu[0]+M[3]*enu[1]+M[6]*enu[2],M[1]*enu[0]+M[4]*enu[1]+M[7]*enu[2],M[2]*enu[0]+M[5]*enu[1]+M[8]*enu[2]]; // ecuatorial
  const cr=Math.cos(radiusDeg*D2R),out=[],st=D.stars;
  const sepOf=(v)=>Math.acos(clamp(v[0]*t[0]+v[1]*t[1]+v[2]*t[2],-1,1))*R2D;
  const limM=Math.min(F.limEff!=null?F.limEff:S.lim,S.lim);
  for(let i=0;i<st.n;i++){if(st.mag[i]>limM)break;const d=st.x[i]*t[0]+st.y[i]*t[1]+st.z[i]*t[2];if(d<cr)continue;const sep=Math.acos(Math.min(1,d))*R2D;
    out.push({k:'star',i,sep,score:sep/radiusDeg+(st.mag[i]+1.5)*0.09})}
  if(S.layers.dso)for(let i=0;i<D.dso.length;i++){const d=D.dso[i];if(d.mag>S.dsoLim&&d.type!=='dn')continue;const sep=sepOf(d.v);const half=d.a/120;if(sep>radiusDeg+half)continue;out.push({k:'dso',i,sep,score:Math.max(0,sep-half)/radiusDeg-0.15+0.025*(Math.min(d.mag,12)-3)})}
  for(const b of F.sky.bodies){if(b.alt<-1)continue;const sep=sepOf(eqVec(b.ra,b.dec));const ex=b.type==='sol'||b.type==='luna'?0.35:0;if(sep>radiusDeg+ex)continue;out.push({k:'body',id:b.id,sep,score:sep/radiusDeg*0.7-1})}
  for(const sat of S.sats){if(!sat.st||sat.st.el<0)continue;const v=altAzToEnu(sat.st.el,sat.st.az);const sep=Math.acos(clamp(dot(v,enu),-1,1))*R2D;if(sep>radiusDeg)continue;out.push({k:'sat',id:sat.id,sep,score:sep/radiusDeg*0.8-0.6})}
  out.sort((a,b)=>a.score-b.score);return out.slice(0,6)}
function altAzOf(r){const v=objEnu(r);return v?enuToAltAz(v[0],v[1],v[2]):null}
/* descripción de un objeto */
function describe(r){
  const info={rows:[],title:'',sub:'',tags:[],aa:altAzOf(r),r};
  const R=(a,b)=>info.rows.push([a,b]);const hintFor=(mag,type,a)=>mag<=5.6&&type!=='g'||mag<=5&&type==='g'?'A simple vista':mag<=9.5?'Con prismáticos':'Con telescopio';
  if(r.k==='star'){const s=starInfo(r.i);info.title=s.name;info.sub='Estrella'+(s.desig?' · '+s.desig:'');info.con=s.con;info.mag=s.mag;R('Brillo',s.mag.toFixed(2)+' mag');R('Visibilidad',hintFor(s.mag,'s'));
    const b=D.stars.bv[r.i];R('Color',b<0.1?'Blanco azulada (caliente)':b<0.5?'Blanca':b<0.9?'Amarilla':b<1.3?'Anaranjada':'Rojiza (fría)')}
  else if(r.k==='dso'){const d=D.dso[r.i];info.title=d.name||d.id;info.sub=TYPES[d.type]+' · '+d.id;info.con=D.consById[d.con];info.mag=d.mag===99?null:d.mag;
    if(d.mag!==99){R('Brillo total',d.mag.toFixed(1)+' mag');R('Visibilidad',hintFor(d.mag,d.type,d.a))}
    if(d.a)R('Tamaño',d.a>=60?(d.a/60).toFixed(1)+'° × '+(d.b/60).toFixed(1)+'°':Math.round(d.a)+"′ × "+Math.round(d.b)+"′");
    if(d.type==='g'||d.type==='dn')info.tags.push('Mejor con cielo muy oscuro')}
  else if(r.k==='body'){const b=bodyById(r.id);if(!b)return null;info.title=b.name;info.sub=b.type==='sol'?'Estrella (nuestro Sol)':b.type==='luna'?'Satélite natural de la Tierra':'Planeta';info.con=conOf(b.ra,b.dec);info.mag=b.mag;
    if(b.type==='luna'){R('Fase',moonName(b.phaseAng));R('Iluminada',Math.round(b.illum*100)+' %');R('Distancia',Math.round(b.dist*149597870.7).toLocaleString('es')+' km')}
    else if(b.type==='planeta'){R('Brillo',b.mag.toFixed(1)+' mag');R('Distancia',b.dist.toFixed(2)+' UA');R('Iluminado',Math.round(b.illum*100)+' %')}
    else R('Peligro','Nunca lo mires sin filtro solar certificado')}
  else if(r.k==='sat'){const s=S.sats.find(q=>q.id===r.id);if(!s||!s.st)return null;const st=s.st;info.title=s.name;info.sub='Satélite artificial · NORAD '+s.id;R('Distancia',Math.round(st.range).toLocaleString('es')+' km');R('Altitud orbital',Math.round(st.height)+' km');R('Velocidad',st.speed.toFixed(2)+' km/s');R('Con luz del Sol',st.sunlit?'Sí':'No (en sombra)')}
  if(r.k!=='sat'){const v=objVec(r);if(v){const ra=rev(Math.atan2(v[1],v[0])*R2D),dec=Math.asin(clamp(v[2],-1,1))*R2D;R('Coordenadas',hms(ra)+' · '+dms(dec))}}
  if(info.con)R('Constelación',info.con.es);
  if(info.aa){R('Altura ahora',deg(info.aa.alt,1)+(info.aa.alt<0?' (bajo el horizonte)':''));R('Rumbo',deg(info.aa.az)+' '+card(info.aa.az))}
  return info}
/* salida / puesta de un objeto */
const rsCache={};
function riseSet(r){
  const d0=new Date(S.t);d0.setHours(0,0,0,0);const key=JSON.stringify(r)+d0.getTime()+S.lat+S.lon;if(rsCache[key])return rsCache[key];
  let fn,thr=0;
  if(r.k==='body'){const b=bodyById(r.id);thr=b.type==='planeta'?-0.57:-0.83;fn=date=>computeBodies(date,S.lat,S.lon).bodies.find(q=>q.id===r.id).alt}
  else{const v=objVec(r);if(!v)return null;fn=date=>{const L=lstOf(date,S.lon)*D2R,f=S.lat*D2R;return Math.asin(clamp(Math.cos(f)*(v[0]*Math.cos(L)+v[1]*Math.sin(L))+v[2]*Math.sin(f),-1,1))*R2D}}
  const res=crossings(fn,d0.getTime(),24,thr);rsCache[key]=res;return res}

/* ===== Tarjeta de identificación ===== */
let identKey='';
function updateIdent(){
  const sel=S.sel||S.auto;const box=$('ident');if(!sel){box.hidden=true;identKey='';return}
  const key=JSON.stringify(sel)+(S.sel?'s':'a')+Math.round((F.point?F.point.az:0)/2);if(key===identKey&&!S.sel)return;identKey=key;
  const inf=describe(sel);if(!inf){box.hidden=true;return}
  box.hidden=false;$('idTitle').textContent=inf.title;$('idSub').textContent=inf.sub+(inf.con?' · '+inf.con.es:'')+(inf.aa?' · '+Math.round(inf.aa.alt)+'° de altura':'');
  $('idMore').textContent=(S.mode==='ar'&&!S.sel&&F.cands&&F.cands.length>1)?'+'+(F.cands.length-1)+' cerca':'';
  if(!$('sheet').hidden&&$('sheet').dataset.for!==key.slice(0,200))fillSheet(inf)}
function fillSheet(inf){
  const sh=$('sheet');$('shTitle').textContent=inf.title;$('shSub').textContent=inf.sub;const kv=$('shBody');kv.textContent='';
  inf.rows.forEach(([a,b])=>kv.append(h('div',{},h('span',{class:'mut'},a),h('b',{},b))));
  const rs=riseSet(inf.r);if(rs&&inf.r.k!=='sat'){const add=(a,b)=>kv.append(h('div',{},h('span',{class:'mut'},a),h('b',{},b)));add('Sale (próxima vez)',rs.rise?fmtT(rs.rise):(rs.start?'Ya está arriba a medianoche':'No sale'));add('Se pone (próxima vez)',rs.set?fmtT(rs.set):(rs.start&&!rs.rise?'No se pone':'—'))}
  const tags=$('shTags');tags.textContent='';inf.tags.forEach(t=>tags.append(h('span',{class:'badge'},t)));
  sh.dataset.sel=JSON.stringify(inf.r)}
function openSheet(){const sel=S.sel||S.auto;if(!sel)return;const inf=describe(sel);if(!inf)return;$('sheet').hidden=false;fillSheet(inf)}

/* ===== Interacción con el lienzo ===== */
let ptrs=new Map(),dragStart=null,pinch0=null;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t0:performance.now()});
  if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch0={d:Math.hypot(a.x-b.x,a.y-b.y),fov:S.fov}}else dragStart={az:S.view.az,alt:S.view.alt}});
cv.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;const px=p.x,py=p.y;p.x=e.clientX;p.y=e.clientY;
  if(S.mode!=='ar')return;
  if(ptrs.size===2&&pinch0){const[a,b]=[...ptrs.values()];S.fov=clamp(pinch0.fov*pinch0.d/Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),3,100);$('fov').value=S.fov;return}
  if(!(S.sens.on&&S.sens.raw)&&ptrs.size===1){const k=S.fov/H;S.view.az=rev(S.view.az-(p.x-px)*k);S.view.alt=clamp(S.view.alt+(p.y-py)*k,-89,89);scheduleRender()}});
cv.addEventListener('pointerup',e=>{const p=ptrs.get(e.pointerId);ptrs.delete(e.pointerId);if(ptrs.size<2)pinch0=null;if(!p)return;
  if(Math.hypot(p.x-p.x0,p.y-p.y0)<8&&performance.now()-p.t0<500)tapAt(e.clientX,e.clientY)});
cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);pinch0=null});
cv.addEventListener('wheel',e=>{if(S.mode==='ar'){e.preventDefault();S.fov=clamp(S.fov*(e.deltaY>0?1.1:0.9),3,100);$('fov').value=S.fov;scheduleRender()}},{passive:false});
function tapAt(cx0,cy0){
  const r=cv.getBoundingClientRect(),x=cx0-r.left,y=cy0-r.top;let enu,radius;
  if(S.mode==='ar'){const cam=F.cam,xs=(x-W/2)/F.fpx,ys=-(y-H/2)/F.fpx;enu=norm3([cam.r[0]*xs+cam.u[0]*ys+cam.f[0],cam.r[1]*xs+cam.u[1]*ys+cam.f[1],cam.r[2]*xs+cam.u[2]*ys+cam.f[2]]);radius=Math.atan(26/F.fpx)*R2D}
  else{const dx=F.cx-x,dy=F.cy-y,rr=Math.hypot(dx,dy);if(rr>F.R+10){S.sel=null;$('sheet').hidden=true;$('ident').hidden=true;render();return}const alt=90-rr/F.R*90,az=rev(Math.atan2(dx,dy)*R2D);enu=altAzToEnu(alt,az);radius=26/F.R*90}
  const c=identify(enu,Math.max(radius,0.3));
  if(c.length){S.sel=c[0];identKey='';updateIdent();render()}else{S.sel=null;$('sheet').hidden=true;identKey='';updateIdent();render()}}
let rq=false;function scheduleRender(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;render()})}

/* ===== Ciclo de actualización ===== */
function refresh(skipRender){
  S.t=nowT();
  if(S.loaded&&typeof satellite!=='undefined')S.sats.forEach(s=>{s.st=satState(s,S.t,S.lat,S.lon,S.elev/1000)});
  $('clock').textContent=fmtDT(S.t)+(S.live?'':' · simulado');
  $('tLabel').textContent=S.live?'Ahora':'Hora simulada';$('tSub').textContent=fmtDT(S.t);
  if($('tdt')!==document.activeElement)$('tdt').value=S.t.getFullYear()+'-'+pad(S.t.getMonth()+1)+'-'+pad(S.t.getDate())+'T'+pad(S.t.getHours())+':'+pad(S.t.getMinutes());
  if(S.tab==='cielo'&&!skipRender){render();if(S.mode!=='ar')identKey='';updateIdent()}
  if(typeof onRefresh==='function')onRefresh();
}
let lastT=0,lastR=0;
function loop(ts){requestAnimationFrame(loop);
  const ar=S.mode==='ar'&&S.tab==='cielo'&&S.loaded;
  if(ar&&ts-lastR>=33){lastR=ts;S.t=nowT();render()}
  if(ts-lastT>=1000){lastT=ts;if(S.live||ar)refresh(ar)}}
requestAnimationFrame(loop);
function setPlay(on){S.play=on;$('tPlay').setAttribute('aria-pressed',on);$('tPlay').textContent=on?'⏸ Detener':'▶ Acelerar';clearInterval(setPlay.timer);if(on){if(S.live){S.live=false;S.manual=new Date()}setPlay.timer=setInterval(()=>{S.manual=new Date(S.manual.getTime()+5*60000);refresh()},120)}}
function shift(min){if(S.live){S.live=false;S.manual=new Date()}S.manual=new Date(S.manual.getTime()+min*60000);refresh()}
function setLoc(lat,lon,place,elev){S.lat=lat;S.lon=lon;S.place=place;if(elev!=null)S.elev=elev;saveSettings();Object.keys(rsCache).forEach(k=>delete rsCache[k]);if(typeof syncSettingsUI==='function')syncSettingsUI();refresh()}
