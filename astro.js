"use strict";
/* ===== Matemática astronómica (precisión de uso personal: ~1 arcmin Sol, ~0.3° Luna y planetas) ===== */
const D2R=Math.PI/180,R2D=180/Math.PI;
const rev=x=>{x%=360;return x<0?x+360:x};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dayNum=date=>date.getTime()/86400000+2440587.5-2451543.5;
const jdOf=date=>date.getTime()/86400000+2440587.5;
function kepler(M,e){let E=M+R2D*e*Math.sin(M*D2R)*(1+e*Math.cos(M*D2R));for(let k=0;k<12;k++){const dE=(E-R2D*e*Math.sin(E*D2R)-M)/(1-e*Math.cos(E*D2R));E-=dE;if(Math.abs(dE)<1e-7)break}return E}
const EL={
 Mercurio:{N:[48.3313,3.24587e-5],i:[7.0047,5e-8],w:[29.1241,1.01444e-5],a:[0.387098,0],e:[0.205635,5.59e-10],M:[168.6562,4.0923344368]},
 Venus:{N:[76.6799,2.4659e-5],i:[3.3946,2.75e-8],w:[54.891,1.38374e-5],a:[0.72333,0],e:[0.006773,-1.302e-9],M:[48.0052,1.6021302244]},
 Marte:{N:[49.5574,2.11081e-5],i:[1.8497,-1.78e-8],w:[286.5016,2.92961e-5],a:[1.523688,0],e:[0.093405,2.516e-9],M:[18.6021,0.5240207766]},
 'Júpiter':{N:[100.4542,2.76854e-5],i:[1.303,-1.557e-7],w:[273.8777,1.64505e-5],a:[5.20256,0],e:[0.048498,4.469e-9],M:[19.895,0.0830853001]},
 Saturno:{N:[113.6634,2.3898e-5],i:[2.4886,-1.081e-7],w:[339.3939,2.97661e-5],a:[9.55475,0],e:[0.055546,-9.499e-9],M:[316.967,0.0334442282]},
 Urano:{N:[74.0005,1.3978e-5],i:[0.7733,1.9e-8],w:[96.6612,3.0565e-5],a:[19.18171,-1.55e-8],e:[0.047318,7.45e-9],M:[142.5905,0.011725806]},
 Neptuno:{N:[131.7806,3.0173e-5],i:[1.77,-2.55e-7],w:[272.8461,-6.027e-6],a:[30.05826,3.313e-8],e:[0.008606,2.15e-9],M:[260.2471,0.005995147]}
};
const PCOL={Mercurio:'#c9c2b8',Venus:'#fff2c4',Marte:'#ff7a57','Júpiter':'#ffd9a0',Saturno:'#e8d28a',Urano:'#9fe3f0',Neptuno:'#7aa2ff'};
function sunPos(d){const w=282.9404+4.70935e-5*d,e=0.016709-1.151e-9*d,M=rev(356.047+0.9856002585*d);const E=kepler(M,e);const xv=Math.cos(E*D2R)-e,yv=Math.sin(E*D2R)*Math.sqrt(1-e*e);const v=Math.atan2(yv,xv)*R2D,r=Math.hypot(xv,yv);const lon=rev(v+w);return{lon,r,xs:r*Math.cos(lon*D2R),ys:r*Math.sin(lon*D2R),M,w}}
function toEq(xg,yg,zg,d){const ec=(23.4393-3.563e-7*d)*D2R;const ye=yg*Math.cos(ec)-zg*Math.sin(ec),ze=yg*Math.sin(ec)+zg*Math.cos(ec);return{ra:rev(Math.atan2(ye,xg)*R2D),dec:Math.atan2(ze,Math.hypot(xg,ye))*R2D,dist:Math.sqrt(xg*xg+ye*ye+ze*ze)}}
function helio(p,d){const g=k=>p[k][0]+p[k][1]*d;const N=g('N')*D2R,i=g('i')*D2R,w=g('w'),a=g('a'),e=g('e'),M=rev(g('M'));const E=kepler(M,e);const xv=a*(Math.cos(E*D2R)-e),yv=a*Math.sqrt(1-e*e)*Math.sin(E*D2R);const v=Math.atan2(yv,xv)*R2D,r=Math.hypot(xv,yv);const vw=(v+w)*D2R;return{x:r*(Math.cos(N)*Math.cos(vw)-Math.sin(N)*Math.sin(vw)*Math.cos(i)),y:r*(Math.sin(N)*Math.cos(vw)+Math.cos(N)*Math.sin(vw)*Math.cos(i)),z:r*Math.sin(vw)*Math.sin(i),r}}
function planetEq(name,d,sun){
  const hp=helio(EL[name],d);const xg=hp.x+sun.xs,yg=hp.y+sun.ys,zg=hp.z;const q=toEq(xg,yg,zg,d);
  const R=sun.r,r=hp.r,dd=q.dist;const FV=Math.acos(clamp((r*r+dd*dd-R*R)/(2*r*dd),-1,1))*R2D;const l=5*Math.log10(r*dd);let mag;
  switch(name){
    case'Mercurio':mag=-0.36+l+0.027*FV+2.2e-13*FV**6;break;
    case'Venus':mag=-4.34+l+0.013*FV+4.2e-7*FV**3;break;
    case'Marte':mag=-1.51+l+0.016*FV;break;
    case'Júpiter':mag=-9.25+l+0.014*FV;break;
    case'Saturno':{const ir=28.06*D2R,Nr=(169.51+3.82e-5*d)*D2R,los=Math.atan2(yg,xg),las=Math.atan2(zg,Math.hypot(xg,yg));const B=Math.asin(Math.sin(las)*Math.cos(ir)-Math.cos(las)*Math.sin(ir)*Math.sin(los-Nr));mag=-9+l+0.044*FV+(-2.6*Math.abs(Math.sin(B))+1.2*Math.sin(B)**2);break}
    case'Urano':mag=-7.15+l+0.001*FV;break;
    default:mag=-6.9+l+0.001*FV;
  }
  return{...q,mag,phase:(1+Math.cos(FV*D2R))/2,r};
}
function moonEq(d,sun){
  const N=rev(125.1228-0.0529538083*d),i=5.1454*D2R,w=rev(318.0634+0.1643573223*d),a=60.2666,e=0.0549,M=rev(115.3654+13.0649929509*d);
  const E=kepler(M,e);const xv=a*(Math.cos(E*D2R)-e),yv=a*Math.sqrt(1-e*e)*Math.sin(E*D2R);const v=Math.atan2(yv,xv)*R2D;let r=Math.hypot(xv,yv);
  const vw=(v+w)*D2R,Nr=N*D2R;
  const xh=r*(Math.cos(Nr)*Math.cos(vw)-Math.sin(Nr)*Math.sin(vw)*Math.cos(i)),yh=r*(Math.sin(Nr)*Math.cos(vw)+Math.cos(Nr)*Math.sin(vw)*Math.cos(i)),zh=r*Math.sin(vw)*Math.sin(i);
  let lon=rev(Math.atan2(yh,xh)*R2D),lat=Math.atan2(zh,Math.hypot(xh,yh))*R2D;
  const Ms=sun.M,Lm=M+w+N,Ls=sun.M+sun.w,D=Lm-Ls,F=Lm-N;const s=x=>Math.sin(x*D2R),c=x=>Math.cos(x*D2R);
  lon+=-1.274*s(M-2*D)+0.658*s(2*D)-0.186*s(Ms)-0.059*s(2*M-2*D)-0.057*s(M-2*D+Ms)+0.053*s(M+2*D)+0.046*s(2*D-Ms)+0.041*s(M-Ms)-0.035*s(D)-0.031*s(M+Ms)-0.015*s(2*F-2*D)+0.011*s(M-4*D);
  lat+=-0.173*s(F-2*D)-0.055*s(M+F-2*D)-0.046*s(M-F-2*D)+0.033*s(F+2*D)+0.017*s(2*M+F);
  r+=-0.58*c(M-2*D)-0.46*c(2*D);
  const xg=r*Math.cos(lat*D2R)*Math.cos(lon*D2R),yg=r*Math.cos(lat*D2R)*Math.sin(lon*D2R),zg=r*Math.sin(lat*D2R);
  const q=toEq(xg,yg,zg,d);const elong=Math.acos(clamp(Math.cos(lat*D2R)*Math.cos((lon-sun.lon)*D2R),-1,1))*R2D;
  return{...q,r,lon,lat,elong,phaseAng:rev(lon-sun.lon),illum:(1-Math.cos(elong*D2R))/2};
}
function moonName(a){const n=['Luna nueva','Creciente','Cuarto creciente','Gibosa creciente','Luna llena','Gibosa menguante','Cuarto menguante','Menguante'];return n[Math.round(a/45)%8]}
const lstOf=(date,lon)=>rev(280.46061837+360.98564736629*(jdOf(date)-2451545)+lon);
function toHor(ra,dec,lst,lat){const H=(lst-ra)*D2R,p=dec*D2R,f=lat*D2R;const sa=Math.sin(p)*Math.sin(f)+Math.cos(p)*Math.cos(f)*Math.cos(H);const alt=Math.asin(clamp(sa,-1,1));const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(f)-Math.tan(p)*Math.cos(f));return{alt:alt*R2D,az:rev(az*R2D+180)}}
/* matriz ecuatorial → horizontal local (E,N,U) para un vector unitario (x,y,z) ecuatorial */
function horMatrix(lst,lat){const L=lst*D2R,f=lat*D2R,sL=Math.sin(L),cL=Math.cos(L),sf=Math.sin(f),cf=Math.cos(f);return[-sL,cL,0,-sf*cL,-sf*sL,cf,cf*cL,cf*sL,sf]}
const eqVec=(ra,dec)=>{const a=ra*D2R,d=dec*D2R;return[Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d)]};
const enuToAltAz=(e,n,u)=>({alt:Math.asin(clamp(u,-1,1))*R2D,az:rev(Math.atan2(e,n)*R2D)});
const altAzToEnu=(alt,az)=>{const a=alt*D2R,z=az*D2R;return[Math.cos(a)*Math.sin(z),Math.cos(a)*Math.cos(z),Math.sin(a)]};
/* precesión J2000 → fecha */
function precessionMatrix(date){const T=(jdOf(date)-2451545)/36525,as=Math.PI/(180*3600);
  const zeta=(2306.2181*T+0.30188*T*T)*as,z=(2306.2181*T+1.09468*T*T)*as,th=(2004.3109*T-0.42665*T*T)*as;
  const cz=Math.cos(zeta),sz=Math.sin(zeta),cZ=Math.cos(z),sZ=Math.sin(z),ct=Math.cos(th),st=Math.sin(th);
  return[cZ*ct*cz-sZ*sz,-cZ*ct*sz-sZ*cz,-cZ*st,sZ*ct*cz+cZ*sz,-sZ*ct*sz+cZ*cz,-sZ*st,st*cz,-st*sz,ct]}

function computeBodies(date,lat,lon){
  const d=dayNum(date),lst=lstOf(date,lon),sun=sunPos(d);const out=[];
  const se=toEq(sun.xs,sun.ys,0,d);let hz=toHor(se.ra,se.dec,lst,lat);
  out.push({id:'Sol',name:'Sol',type:'sol',ra:se.ra,dec:se.dec,mag:-26.7,dist:sun.r,...hz});
  const me=moonEq(d,sun);hz=toHor(me.ra,me.dec,lst,lat);
  const par=Math.asin(1/me.r)*R2D*Math.cos(hz.alt*D2R);hz.alt-=par;
  out.push({id:'Luna',name:'Luna',type:'luna',ra:me.ra,dec:me.dec,mag:-12.7+0.04*Math.abs(180-me.phaseAng),dist:me.r*6378.137/149597870.7,illum:me.illum,phaseAng:me.phaseAng,...hz});
  for(const n in EL){const p=planetEq(n,d,sun);hz=toHor(p.ra,p.dec,lst,lat);out.push({id:n,name:n,type:'planeta',ra:p.ra,dec:p.dec,mag:p.mag,dist:p.dist,illum:p.phase,...hz})}
  return{bodies:out,lst,sunAlt:out[0].alt,d};
}
function sunAltAt(date,lat,lon){const d=dayNum(date),s=sunPos(d),q=toEq(s.xs,s.ys,0,d);return toHor(q.ra,q.dec,lstOf(date,lon),lat).alt}
/* cruces del horizonte para una función de altura */
function crossings(altFn,start,hours,thr){
  const step=5*60000,n=hours*12;let prev=altFn(new Date(start)),rise=null,set=null;
  for(let k=1;k<=n;k++){const t=start+k*step,a=altFn(new Date(t));
    if(prev<thr&&a>=thr&&!rise)rise=new Date(t-step+step*(thr-prev)/(a-prev));
    if(prev>=thr&&a<thr&&!set)set=new Date(t-step+step*(prev-thr)/(prev-a));
    prev=a}
  return{rise,set,start:altFn(new Date(start))>=thr}
}
/* ventana de noche: puesta del Sol → salida y oscuridad astronómica */
function nightWindow(from,lat,lon){
  const step=5*60000;let t=from.getTime(),a=sunAltAt(new Date(t),lat,lon),lim=t+40*3600000;
  if(a>-0.83){while(t<lim&&sunAltAt(new Date(t),lat,lon)>-0.83)t+=step;if(t>=lim)return null}
  const start=t;let dS=null,dE=null,end=null;
  while(t<lim){const s=sunAltAt(new Date(t),lat,lon);if(s<-18){if(!dS)dS=t;dE=t}if(s>-0.83&&t>start+step){end=t;break}t+=step}
  return{start:new Date(start),end:new Date(end||t),darkStart:dS?new Date(dS):null,darkEnd:dE?new Date(dE):null};
}
/* ===== satélites ===== */
function satState(sat,date,lat,lon,elevKm){
  const pv=satellite.propagate(sat.rec,date);if(!pv||!pv.position||pv.position===true)return null;
  const gmst=satellite.gstime(date),ecf=satellite.eciToEcf(pv.position,gmst);
  const la=satellite.ecfToLookAngles({longitude:lon*D2R,latitude:lat*D2R,height:elevKm||0},ecf);
  const gd=satellite.eciToGeodetic(pv.position,gmst),v=pv.velocity;
  const d=dayNum(date),sn=sunPos(d),q=toEq(sn.xs,sn.ys,0,d),ra=q.ra*D2R,de=q.dec*D2R;
  const su=[Math.cos(de)*Math.cos(ra),Math.cos(de)*Math.sin(ra),Math.sin(de)],r=[pv.position.x,pv.position.y,pv.position.z];
  const dot=r[0]*su[0]+r[1]*su[1]+r[2]*su[2],perp=Math.hypot(r[0]-dot*su[0],r[1]-dot*su[1],r[2]-dot*su[2]);
  return{az:rev(la.azimuth*R2D),el:la.elevation*R2D,range:la.rangeSat,height:gd.height,speed:Math.hypot(v.x,v.y,v.z),sunlit:!(dot<0&&perp<6371)};
}
function computePasses(sat,from,hours,minEl,lat,lon,elevKm,maxN){
  const out=[];let cur=null;const step=20000,end=from.getTime()+hours*3600000;
  for(let t=from.getTime();t<end;t+=step){
    const dt=new Date(t),st=satState(sat,dt,lat,lon,elevKm);if(!st)continue;
    if(st.el>=minEl){
      if(!cur)cur={start:dt,startAz:st.az,max:st.el,maxT:dt,maxAz:st.az,vis:false,end:dt,endAz:st.az};
      if(st.el>cur.max){cur.max=st.el;cur.maxT=dt;cur.maxAz=st.az}
      cur.end=dt;cur.endAz=st.az;
      if(st.sunlit&&sunAltAt(dt,lat,lon)<-6)cur.vis=true;
    }else if(cur){out.push(cur);cur=null;if(out.length>=(maxN||12))break}
  }
  if(cur&&out.length<(maxN||12))out.push(cur);return out;
}
function parseTLE(text){
  const L=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),out=[];
  for(let i=0;i<L.length;i++){
    if(L[i].startsWith('1 ')&&L[i+1]&&L[i+1].startsWith('2 ')){
      const prev=i>0&&!/^[12] /.test(L[i-1])?L[i-1].replace(/^0 /,''):'';
      out.push({name:prev||('Sat '+L[i].slice(2,7).trim()),l1:L[i].slice(0,69),l2:L[i+1].slice(0,69),norad:L[i].slice(2,7).trim()});i++;
    }
  }
  return out;
}
function makeSat(o){try{const rec=satellite.twoline2satrec(o.l1,o.l2);if(rec.error)return null;return{...o,id:o.norad,rec}}catch(e){return null}}
