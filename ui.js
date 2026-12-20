"use strict";
/* ===== Pestañas, hojas y paneles ===== */
const PANELS=['cielo','obs','sats','log','set'];
function setTab(t){
  S.tab=t;PANELS.forEach(n=>{$('p-'+n).hidden=n!==t});document.querySelectorAll('.tabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));
  closeSheets();
  if(t==='cielo'){identKey='';render();updateIdent()}
  if(t==='obs')renderObs();if(t==='sats')renderSats();if(t==='log')renderLog();if(t==='set')syncSettingsUI();
  keepAwake(t==='cielo'&&S.mode==='ar');
}
document.querySelectorAll('.tabs [data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
const SHEETS=['sheet','timeSheet','layersSheet','calSheet'];
function openSheetEl(id){SHEETS.forEach(s=>$(s).hidden=s!==id);$('scrim').hidden=false}
function closeSheets(){SHEETS.forEach(s=>$(s).hidden=true);$('scrim').hidden=true}
$('scrim').onclick=closeSheets;document.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeSheets);
$('ident').onclick=()=>{const sel=S.sel||S.auto;if(!sel)return;const inf=describe(sel);if(!inf)return;fillSheet(inf);openSheetEl('sheet')};
$('shGuide').onclick=()=>{const r=JSON.parse($('sheet').dataset.sel);S.target={k:r.k,i:r.i,id:r.id};closeSheets();updateTarget();render()};
$('shLog').onclick=()=>{const r=JSON.parse($('sheet').dataset.sel);const inf=describe(r);$('logObj').value=inf?inf.title:'';closeSheets();setTab('log')};
function updateTarget(){const t=S.target;$('tgt').hidden=!t;if(t){const inf=describe(t);$('tgtTxt').textContent='Guiando a '+(inf?inf.title:'…')}}
$('tgtX').onclick=()=>{S.target=null;updateTarget();render()};

/* ---- botones del cielo ---- */
$('modeBtn').onclick=async()=>{
  S.mode=S.mode==='ar'?'map':'ar';$('arbar').hidden=S.mode!=='ar';$('camBtn').hidden=S.mode!=='ar';if(S.mode!=='ar')stopCam();
  $('modeBtn').textContent=S.mode==='ar'?'🗺 Mapa':'📱 Apuntar';$('fov').value=S.fov;
  if(S.mode==='ar'){
    if(!(S.sens.on&&S.sens.raw)){// punto de partida del modo manual: lo que hay hacia el sur a media altura
      if(!S.sens.on){await enableSensors()}}
    keepAwake(true)}
  else keepAwake(false);
  identKey='';render();updateIdent();
};
$('fov').oninput=e=>{S.fov=+e.target.value;scheduleRender()};
$('timeBtn').onclick=()=>openSheetEl('timeSheet');
$('layersBtn').onclick=()=>{buildLayers();openSheetEl('layersSheet')};
function buildLayers(){
  const L=[['cons','Constelaciones'],['names','Nombres'],['grid','Cuadrícula horizontal'],['mw','Vía Láctea'],['dso','Galaxias, cúmulos y nebulosas'],['sats','Satélites']];
  const box=$('layerList');box.textContent='';
  L.forEach(([k,t])=>{const cb=h('input',{type:'checkbox'});cb.checked=!!S.layers[k];cb.onchange=()=>{S.layers[k]=cb.checked;saveSettings();render()};box.append(h('div',{},h('label',{style:'display:flex;gap:10px;align-items:center;width:100%'},cb,t)))});
}
$('calBtn').onclick=()=>openCal();$('calOpen').onclick=()=>openCal();
function openCal(){
  const sel=$('calRef');sel.textContent='';const opts=[];
  F.sky.bodies.filter(b=>b.alt>8&&b.type!=='sol').forEach(b=>opts.push({k:'body',id:b.id,t:b.name+' ('+Math.round(b.alt)+'°)'}));
  const st=D.stars;for(let i=0;i<st.n&&st.mag[i]<1.6;i++){const aa=altAzOf({k:'star',i});if(aa&&aa.alt>12)opts.push({k:'star',i,t:starInfo(i).name+' ('+Math.round(aa.alt)+'°)'})}
  if(!opts.length)opts.push({k:'none',t:'No hay astros brillantes sobre el horizonte'});
  opts.forEach((o,j)=>sel.append(h('option',{value:j},o.t)));sel._o=opts;$('calMsg').textContent='';openSheetEl('calSheet');
}
$('calGo').onclick=()=>{const o=$('calRef')._o[+$('calRef').value];if(!o||o.k==='none')return;if(!(S.sens.on&&S.sens.raw)){$('calMsg').textContent='Activa primero los sensores (modo Apuntar).';return}
  prepFrame();const cam=getCam(),pa=enuToAltAz(cam.f[0],cam.f[1],cam.f[2]),aa=altAzOf(o);let d=aa.az-pa.az;d=((d+540)%360)-180;
  if(Math.abs(aa.alt-pa.alt)>12){$('calMsg').textContent='La mira no está cerca del astro (altura distinta). Apunta mejor y repite.';return}
  S.azOff=Math.round(((S.azOff+d+540)%360-180)*10)/10;saveSettings();syncSettingsUI();$('calMsg').textContent='Corrección: '+S.azOff+'°';render()};
$('azReset').onclick=()=>{S.azOff=0;saveSettings();syncSettingsUI();render()};
$('sensTest').onclick=async()=>{const ok=await enableSensors();if(ok)setTimeout(()=>{$('sensMsg').textContent=S.sens.raw?'Sensores activos.':'Aún no llegan lecturas. Revisa que el navegador tenga permiso de movimiento.'},1800)};
$('redBtn').onclick=()=>{S.red=!S.red;applyRed();saveSettings();render()};
function applyRed(){document.documentElement.classList.toggle('red',S.red);$('redBtn').setAttribute('aria-pressed',S.red);document.querySelector('meta[name=theme-color]').content=S.red?'#0a0000':'#050914'}
/* hora */
document.querySelectorAll('[data-dt]').forEach(b=>b.onclick=()=>shift(+b.dataset.dt));
$('tNow').onclick=()=>{setPlay(false);S.live=true;refresh()};$('tPlay').onclick=()=>setPlay(!S.play);
$('tdt').addEventListener('change',e=>{if(!e.target.value)return;setPlay(false);S.live=false;S.manual=new Date(e.target.value);refresh()});

/* ===== Ajustes ===== */
function syncSettingsUI(){
  $('lat').value=S.lat;$('lon').value=S.lon;$('elev').value=S.elev;$('place').value=S.place;
  $('lim').value=S.lim;$('limV').textContent=S.lim.toFixed(1);$('dsoLim').value=S.dsoLim;$('dsoLimV').textContent=S.dsoLim.toFixed(1);
  $('azOffV').textContent=(S.azOff>0?'+':'')+S.azOff+'°';applyRed();
}
document.querySelectorAll('[data-loc]').forEach(b=>b.onclick=()=>{const[n,la,lo,el]=b.dataset.loc.split('|');setLoc(+la,+lo,n,+el);$('locMsg').textContent='Listo'});
$('locSave').onclick=()=>{const la=parseFloat($('lat').value.replace(',','.')),lo=parseFloat($('lon').value.replace(',','.')),el=parseFloat($('elev').value)||0;
  if(!(la>=-90&&la<=90&&lo>=-180&&lo<=180)){$('locMsg').textContent='Revisa los números.';return}setLoc(la,lo,$('place').value.trim()||'Mi lugar',el);$('locMsg').textContent='Guardado'};
$('gpsBtn').onclick=()=>{
  if(!navigator.geolocation){$('locMsg').textContent='Este navegador no tiene GPS disponible.';return}
  $('locMsg').textContent='Buscando señal…';
  navigator.geolocation.getCurrentPosition(p=>{const c=p.coords;setLoc(+c.latitude.toFixed(4),+c.longitude.toFixed(4),'Mi ubicación (GPS)',c.altitude!=null?Math.round(c.altitude):S.elev);$('locMsg').textContent='Ubicación fijada (±'+Math.round(c.accuracy)+' m)'},
    e=>{$('locMsg').textContent=e.code===1?'Permiso de ubicación denegado.':'No se pudo obtener la ubicación.'},{enableHighAccuracy:true,timeout:20000,maximumAge:60000})};
$('lim').oninput=e=>{S.lim=+e.target.value;$('limV').textContent=S.lim.toFixed(1);saveSettings();scheduleRender()};
$('dsoLim').oninput=e=>{S.dsoLim=+e.target.value;$('dsoLimV').textContent=S.dsoLim.toFixed(1);saveSettings();scheduleRender()};
$('bkSave').onclick=()=>{const data={v:2,settings:store.get('cielo2.settings',{}),log:store.get('cielo2.log',[]),tle:store.get('cielo2.tle',{})};
  const a=h('a',{href:URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),download:'cielo-respaldo-'+new Date().toISOString().slice(0,10)+'.json'});document.body.append(a);a.click();a.remove();$('bkMsg').textContent='Descargado'};
$('bkLoad').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(d.settings)store.set('cielo2.settings',d.settings);if(d.log)store.set('cielo2.log',d.log);if(d.tle)store.set('cielo2.tle',d.tle);$('bkMsg').textContent='Restaurado. Recargando…';setTimeout(()=>location.reload(),700)}catch(err){$('bkMsg').textContent='El archivo no es válido.'}};

/* ===== Observar esta noche ===== */
const OBS={inst:'bino',type:'all'};Object.assign(OBS,store.get('cielo2.obs',{}));
document.querySelectorAll('#instSeg button').forEach(b=>b.onclick=()=>{OBS.inst=b.dataset.v;store.set('cielo2.obs',OBS);renderObs()});
document.querySelectorAll('#typeChips button').forEach(b=>b.onclick=()=>{OBS.type=b.dataset.v;store.set('cielo2.obs',OBS);renderObs()});
let obsKey='';
function renderObs(){
  document.querySelectorAll('#instSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===OBS.inst));
  document.querySelectorAll('#typeChips button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===OBS.type));
  if(!S.loaded)return;prepFrame();
  const nw=nightWindow(S.t,S.lat,S.lon),sum=$('obsSummary');sum.textContent='';
  if(!nw){sum.append(h('p',{class:'mut'},'No se pudo calcular la noche para esta ubicación y fecha.'));return}
  const t0=nw.start.getTime(),t1=nw.end.getTime(),dt=20*60000,samples=[];for(let t=t0;t<=t1;t+=dt)samples.push(new Date(t));
  const ser=samples.map(d=>{const bs=computeBodies(d,S.lat,S.lon);return{d,lst:lstOf(d,S.lon),sun:bs.sunAlt,bodies:bs.bodies}});
  const dark=ser.filter(s=>s.sun<-12);const use=dark.length?dark:ser;
  const moon0=ser[Math.floor(ser.length/2)].bodies[1];
  sum.append(h('h2',{},'Esta noche en '+S.place),
    h('div',{class:'kv'},
      h('div',{},h('span',{class:'mut'},'Sale la noche'),h('b',{},fmtD(nw.start)+' '+fmtT(nw.start)+' → '+fmtT(nw.end))),
      nw.darkStart?h('div',{},h('span',{class:'mut'},'Oscuridad total'),h('b',{},fmtT(nw.darkStart)+' → '+fmtT(nw.darkEnd))):null,
      h('div',{},h('span',{class:'mut'},'Luna'),h('b',{},moonName(moon0.phaseAng)+' · '+Math.round(moon0.illum*100)+' %')),
      (()=>{const up=ser.filter(s=>s.bodies[1].alt>0);const free=ser.filter(s=>s.bodies[1].alt<0&&s.sun<-12);const txt=moon0.illum<0.05?'Luna casi nueva: noche oscura':!free.length?'La Luna está sobre el horizonte toda la noche':'Sin Luna de '+fmtT(free[0].d)+' a '+fmtT(free[free.length-1].d);return h('div',{},h('span',{class:'mut'},'Cielo sin Luna'),h('b',{},txt))})()));
  // planetas
  const pl=$('obsPlanets');pl.textContent='';const names=['Luna','Mercurio','Venus','Marte','Júpiter','Saturno','Urano','Neptuno'];const prow=[];
  names.forEach(n=>{let best=null;for(const s of ser){if(s.sun>-4)continue;const b=s.bodies.find(q=>q.id===n);if(!best||b.alt>best.alt)best={alt:b.alt,az:b.az,d:s.d,mag:b.mag}}if(best&&best.alt>10)prow.push({n,best})});
  if(prow.length){const box=h('div',{class:'card'},h('h2',{},'Planetas y Luna'));prow.forEach(p=>{box.append(h('div',{class:'row',style:'justify-content:space-between;padding:5px 0;border-bottom:1px dashed var(--line)'},
    h('div',{},h('b',{},p.n),h('span',{class:'mut',style:'font-size:13px'},'  mag '+p.best.mag.toFixed(1)+' · mejor a las '+fmtT(p.best.d)+', '+Math.round(p.best.alt)+'° al '+card(p.best.az))),
    h('div',{class:'row'},h('button',{class:'btn',onclick:()=>goTo({k:'body',id:p.n},false)},'Ver'),h('button',{class:'btn',onclick:()=>goTo({k:'body',id:p.n},true)},'Guiar'))))});pl.append(box)}
  else pl.append(h('div',{class:'card mut',style:'font-size:13px'},'Ningún planeta queda bien ubicado en esta noche.'));
  // DSO
  const limMag={ojo:6.0,bino:9.5,tel:12.5}[OBS.inst];const items=[];
  const sinf=Math.sin(S.lat*D2R),cinf=Math.cos(S.lat*D2R);const moonVec=s=>{const m=s.bodies[1];return eqVec(m.ra,m.dec)};
  D.dso.forEach((d,i)=>{if(d.mag>limMag||d.mag===99)return;if(OBS.type!=='all'&&d.type!==OBS.type)return;if(d.type==='dn')return;if(OBS.inst==='bino'&&d.mag>9.5)return;
    let peak=-90,ps=null;for(const s of use){const L=s.lst*D2R,u=cinf*(d.v[0]*Math.cos(L)+d.v[1]*Math.sin(L))+d.v[2]*sinf;const alt=Math.asin(clamp(u,-1,1))*R2D;if(alt>peak){peak=alt;ps=s}}
    if(peak<22)return;
    const hz=toHor(d.ra,d.dec,ps.lst,S.lat);const mv=moonVec(ps),dm=Math.acos(clamp(d.v[0]*mv[0]+d.v[1]*mv[1]+d.v[2]*mv[2],-1,1))*R2D;const moon=ps.bodies[1];
    const moonBad=moon.alt>5&&moon.illum>0.35&&dm<45&&d.mag>5;
    const score=Math.min(peak,75)/75*40+(limMag-d.mag)*7+(d.a>=10?3:0)-(moonBad?14:0)+(['M'].includes(d.id[0])?4:0);
    items.push({i,d,peak,ps,az:hz.az,score,moonBad})});
  items.sort((a,b)=>b.score-a.score);const list=$('obsList');list.textContent='';
  const shown=items.slice(0,60);
  list.append(h('div',{class:'mut',style:'font-size:12px;margin:2px 2px 8px'},items.length+' objetos bien ubicados · mostrando los '+shown.length+' mejores'));
  shown.forEach(it=>{const d=it.d;const code=/^M \d/.test(d.id)?d.id.replace(' ',''):d.id;
    const con=D.consById[d.con];
    list.append(h('div',{class:'card',style:'padding:10px 12px'},
      h('div',{class:'row',style:'justify-content:space-between;align-items:flex-start'},
        h('div',{},h('b',{},d.name?d.name:code),h('div',{class:'mut',style:'font-size:12px'},(d.name?code+' · ':'')+TYPES[d.type]+(con?' · '+con.es:'')+' · mag '+d.mag.toFixed(1)+(d.a?' · '+(d.a>=60?(d.a/60).toFixed(1)+'°':Math.round(d.a)+'′'):''))),
        h('div',{class:'row'},h('button',{class:'btn',onclick:()=>goTo({k:'dso',i:it.i},false)},'Ver'),h('button',{class:'btn',onclick:()=>goTo({k:'dso',i:it.i},true)},'Guiar'))),
      h('div',{style:'font-size:13px;margin-top:4px'},'Mejor a las ',h('b',{},fmtT(it.ps.d)),' · ',Math.round(it.peak)+'° al '+card(it.az),it.moonBad?h('span',{class:'badge warn',style:'margin-left:6px'},'Luna cerca'):null)))});
}
function goTo(ref,guide){
  setTab('cielo');S.sel={...ref};if(guide){S.target={...ref};updateTarget();if(S.mode!=='ar')$('modeBtn').click()}
  identKey='';
  // en el mapa, centrar el modo manual hacia el objeto para cuando se use sin sensor
  prepFrame();const aa=altAzOf(ref);if(aa&&aa.alt>-85){S.view.az=aa.az;S.view.alt=clamp(aa.alt,-80,85)}
  render();updateIdent();
}

/* ===== Satélites ===== */
const GROUPS={stations:'Estaciones',visual:'Los más brillantes',science:'Ciencia'};
function loadSatsFromStore(){
  const tle=store.get('cielo2.tle',{}),seen={};const out=[];
  Object.values(tle).forEach(g=>parseTLE(g.text).forEach(o=>{if(seen[o.norad])return;const s=makeSat(o);if(s){seen[o.norad]=1;out.push(s)}}));
  const manual=store.get('cielo2.tlemanual',[]);manual.forEach(o=>{if(seen[o.norad])return;const s=makeSat(o);if(s){seen[o.norad]=1;out.push(s)}});
  S.sats=out;S.sats.forEach(s=>{s.st=satState(s,S.t,S.lat,S.lon,S.elev/1000)});
}
async function fetchGroup(g){
  const urls=['api/tle?group='+g,'https://celestrak.org/NORAD/elements/gp.php?GROUP='+g+'&FORMAT=tle'];let text=null,err='';
  for(const u of urls){try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw new Error(r.status);const t=await r.text();if(parseTLE(t).length){text=t;break}}catch(e){err=String(e)}}
  return text}
document.querySelectorAll('[data-grp]').forEach(b=>b.onclick=async()=>{
  const g=b.dataset.grp;$('tleStatus').textContent='Descargando “'+GROUPS[g]+'”…';
  const text=await fetchGroup(g);
  if(!text){$('tleStatus').textContent='No se pudo descargar (¿sin internet?). Puedes pegar los datos a mano abajo.';return}
  const tle=store.get('cielo2.tle',{});tle[g]={t:Date.now(),text};store.set('cielo2.tle',tle);loadSatsFromStore();renderSats();tleStatus()});
$('tleAdd').onclick=()=>{const found=parseTLE($('tleBox').value);let n=0;const man=store.get('cielo2.tlemanual',[]);
  found.forEach(o=>{if(makeSat(o)){const k=man.findIndex(m=>m.norad===o.norad);if(k>=0)man[k]=o;else man.push(o);n++}});
  if(!n){$('tleMsg').textContent='No encontré datos válidos (dos líneas que empiezan con 1 y 2).';return}
  store.set('cielo2.tlemanual',man);loadSatsFromStore();$('tleBox').value='';$('tleMsg').textContent='Agregados: '+n;renderSats();tleStatus()};
function tleStatus(){
  const tle=store.get('cielo2.tle',{}),parts=Object.entries(tle).map(([g,v])=>GROUPS[g]+' · hace '+(Date.now()-v.t<3600e3?'minutos':Math.round((Date.now()-v.t)/86400e3*10)/10+' d'));
  $('tleStatus').textContent=S.sats.length?(S.sats.length+' satélites guardados. '+(parts.length?parts.join(' · ')+'.':'')+' Renueva cada 1–2 semanas.'):'Sin datos todavía. Toca un botón para descargar.'}
let satOpen=null;
function renderSats(){
  tleStatus();const box=$('satList');box.textContent='';
  if(typeof satellite==='undefined'){box.append(h('p',{class:'mut'},'No se pudo cargar el cálculo de órbitas.'));return}
  const sunAlt=F.sky?F.sky.sunAlt:0;
  const rows=S.sats.map(s=>({s,st:s.st})).filter(x=>x.st);
  const vis=rows.filter(x=>x.st.el>0&&x.st.sunlit&&sunAlt<-6),up=rows.filter(x=>x.st.el>0&&!vis.includes(x)),rest=rows.filter(x=>x.st.el<=0);
  const section=(title,arr,open)=>{if(!arr.length)return;box.append(h('div',{class:'mut',style:'font-size:12px;margin:10px 2px 6px;text-transform:uppercase;letter-spacing:.5px'},title+' ('+arr.length+')'));arr.slice(0,open?40:25).forEach(x=>box.append(satCard(x.s)))};
  section('Visibles ahora',vis.sort((a,b)=>b.st.el-a.st.el),true);section('Sobre el horizonte',up.sort((a,b)=>b.st.el-a.st.el));section('Bajo el horizonte',rest.sort((a,b)=>a.s.name.localeCompare(b.s.name)));
  if(!rows.length)box.append(h('p',{class:'mut',style:'font-size:13px'},'Descarga un grupo para ver los satélites.'));
}
function satCard(sat){
  const st=sat.st,age=jdOf(S.t)-sat.rec.jdsatepoch,old=age>14;
  const el=h('div',{class:'card',style:'padding:10px 12px',id:'sat-'+sat.id});
  el.append(h('div',{class:'row',style:'justify-content:space-between'},h('b',{},sat.name),h('span',{class:'badge '+(old?'warn':'ok')},'datos '+(age<1?'de hoy':'de hace '+Math.round(age)+' d'))));
  el.append(h('div',{class:'mut',style:'font-size:13px',id:'satl-'+sat.id},satLine(st)));
  el.append(h('div',{class:'row',style:'margin-top:6px'},
    h('button',{class:'btn',onclick:()=>showPasses(sat)},'Pasos'),
    h('button',{class:'btn',onclick:()=>goTo({k:'sat',id:sat.id},false)},'Ver'),
    h('button',{class:'btn',onclick:()=>goTo({k:'sat',id:sat.id},true)},'Guiar')));
  el.append(h('div',{id:'pas-'+sat.id}));return el}
const satLine=st=>st.el>0?('Sobre el horizonte: '+Math.round(st.el)+'° al '+card(st.az)+' · '+Math.round(st.range)+' km · '+(st.sunlit?'con luz del Sol':'en sombra')):'Bajo el horizonte ('+Math.round(st.el)+'°)';
function showPasses(sat){
  const box=$('pas-'+sat.id);if(box.childNodes.length){box.textContent='';return}box.textContent='Calculando…';
  setTimeout(()=>{const ps=computePasses(sat,S.t,48,10,S.lat,S.lon,S.elev/1000,12);box.textContent='';
    if(jdOf(S.t)-sat.rec.jdsatepoch>14)box.append(h('p',{class:'mut',style:'font-size:12px;margin:6px 0 0'},'Con datos tan viejos, estas horas son solo orientativas.'));
    if(!ps.length){box.append(h('p',{class:'mut',style:'font-size:13px'},'No pasa por encima de 10° en las próximas 48 horas.'));return}
    const t=h('table',{style:'width:100%;border-collapse:collapse;font-size:13px;margin-top:6px'},h('tr',{},...['Día y hora','Máx.','Rumbo','Visible'].map(x=>h('th',{style:'text-align:left;color:var(--mut);font-weight:500;padding:3px 2px;border-bottom:1px solid var(--line)'},x))));
    ps.forEach(p=>t.append(h('tr',{},h('td',{style:'padding:4px 2px;border-bottom:1px dashed var(--line)'},fmtD(p.start)+' '+fmtT(p.start)),h('td',{style:'border-bottom:1px dashed var(--line)'},deg(p.max)),h('td',{style:'border-bottom:1px dashed var(--line)'},card(p.startAz)+' → '+card(p.endAz)),h('td',{style:'border-bottom:1px dashed var(--line)'},p.vis?'Sí':'No'))));
    box.append(t,h('div',{class:'mut',style:'font-size:12px;margin-top:4px'},'Pasos por encima de 10°. “Visible”: el satélite recibe luz del Sol y para ti ya oscureció.'))},30)}
$('allPasses').onclick=()=>{
  const out=$('allPassOut'),sats=S.sats.filter(s=>jdOf(S.t)-s.rec.jdsatepoch<25);if(!sats.length){out.textContent='Primero descarga satélites con datos recientes.';return}
  out.textContent='Calculando… 0 %';const all=[];let k=0;
  (function step(){const t0=performance.now();while(k<sats.length&&performance.now()-t0<40){const s=sats[k++];
      const ps=computePasses(s,S.t,24,15,S.lat,S.lon,S.elev/1000,4).filter(p=>p.vis);ps.forEach(p=>all.push({s,p}))}
    if(k<sats.length){out.textContent='Calculando… '+Math.round(k/sats.length*100)+' %';setTimeout(step,0);return}
    all.sort((a,b)=>a.p.start-b.p.start);out.textContent='';
    if(!all.length){out.textContent='Ningún satélite se verá a simple vista en las próximas 24 horas (con más de 15° de altura).';return}
    all.slice(0,25).forEach(({s,p})=>out.append(h('div',{class:'row',style:'justify-content:space-between;padding:5px 0;border-bottom:1px dashed var(--line);color:var(--fg)'},h('div',{},h('b',{},s.name),h('div',{class:'mut',style:'font-size:12px'},fmtD(p.start)+' '+fmtT(p.start)+' · máx '+Math.round(p.max)+'° · '+card(p.startAz)+' → '+card(p.endAz))),h('button',{class:'btn',onclick:()=>goTo({k:'sat',id:s.id},true)},'Guiar'))))})()};

/* ===== Registro ===== */
const getLog=()=>store.get('cielo2.log',[]);
function renderLog(){
  const logs=getLog().slice().sort((a,b)=>b.t.localeCompare(a.t)),list=$('logList');list.textContent='';
  $('logEmpty').hidden=logs.length>0;$('logCount').textContent=logs.length?'('+logs.length+')':'';
  logs.forEach(v=>{const t=new Date(v.t);list.append(h('div',{class:'card',style:'padding:10px 12px'},
    h('div',{class:'row',style:'justify-content:space-between;font-size:13px;color:var(--mut)'},h('span',{},fmtDT(t)),h('span',{},v.place||'')),
    h('div',{style:'margin-top:3px'},h('b',{},v.obj||'Sin nombre'),v.alt!=null?h('span',{class:'mut'},'  ·  '+v.alt+'° de altura, '+card(v.az)):null,v.sky?h('span',{style:'color:var(--warm);letter-spacing:2px'},'  '+'★'.repeat(v.sky)+'☆'.repeat(5-v.sky)):null),
    v.inst?h('div',{class:'mut',style:'font-size:12px'},v.inst):null,v.notes?h('p',{style:'margin:6px 0 0;white-space:pre-wrap'},v.notes):null,
    h('div',{class:'row',style:'margin-top:6px'},h('button',{class:'ghost',onclick:e=>{const b=e.currentTarget;if(b.dataset.arm){store.set('cielo2.log',getLog().filter(x=>x.id!==v.id));renderLog()}else{b.dataset.arm=1;b.textContent='¿Seguro? Toca otra vez';setTimeout(()=>{delete b.dataset.arm;b.textContent='Borrar'},3000)}}},'Borrar'))))});
}
$('logSave').onclick=()=>{
  const obj=$('logObj').value.trim(),notes=$('logNotes').value.trim();if(!obj&&!notes){$('logMsg').textContent='Escribe qué viste o una nota.';return}
  const when=new Date();prepFrame();const rec={id:when.getTime().toString(36)+Math.random().toString(36).slice(2,5),t:when.toISOString(),obj,notes,sky:+$('logSky').value||0,inst:$('logInst').value,place:S.place,lat:S.lat,lon:S.lon};
  const b=computeBodies(when,S.lat,S.lon).bodies.find(x=>x.name.toLowerCase()===obj.toLowerCase());
  if(b&&b.alt>0){rec.alt=Math.round(b.alt);rec.az=Math.round(b.az)}
  else{const sat=S.sats.find(x=>x.name.toLowerCase()===obj.toLowerCase());if(sat&&sat.st&&sat.st.el>0){rec.alt=Math.round(sat.st.el);rec.az=Math.round(sat.st.az)}
    else{const d=D.dso.findIndex(x=>x.id.replace(' ','').toLowerCase()===obj.replace(' ','').toLowerCase()||x.name&&x.name.toLowerCase()===obj.toLowerCase());if(d>=0){const aa=altAzOf({k:'dso',i:d});if(aa&&aa.alt>0){rec.alt=Math.round(aa.alt);rec.az=Math.round(aa.az)}}}}
  const log=getLog();log.push(rec);if(!store.set('cielo2.log',log)){$('logMsg').textContent='Este navegador no deja guardar.';return}
  $('logObj').value='';$('logNotes').value='';$('logSky').value='0';$('logMsg').textContent='Guardado';renderLog()};
$('logCopy').onclick=async()=>{const logs=getLog().sort((a,b)=>b.t.localeCompare(a.t));
  const txt=logs.map(v=>fmtDT(new Date(v.t))+' · '+(v.place||'')+' · '+(v.obj||'')+(v.alt!=null?' ('+v.alt+'°, '+card(v.az)+')':'')+(v.inst?' · '+v.inst:'')+(v.sky?' · cielo '+v.sky+'/5':'')+(v.notes?'\n  '+v.notes:'')).join('\n');
  const ex=$('logExport');ex.value=txt||'(vacío)';try{await navigator.clipboard.writeText(ex.value);ex.hidden=true;$('logMsg').textContent='Historial copiado'}catch(e){ex.hidden=false;ex.select()}};

/* ===== Refresco periódico de paneles ===== */
function onRefresh(){
  if(S.tab==='sats'){S.sats.forEach(s=>{const el=$('satl-'+s.id);if(el&&s.st)el.textContent=satLine(s.st)})}
  if(S.tab==='set'){const sr=S.sens.raw;$('sensSrc').textContent=S.sens.on?(S.sens.src||'esperando…'):'—';
    if(sr){const cam=getCam(),pa=enuToAltAz(cam.f[0],cam.f[1],cam.f[2]);$('sensNow').textContent=card(pa.az)+' '+Math.round(pa.az)+'° · '+Math.round(pa.alt)+'°'}}
  if(S.target&&S.tab==='cielo'){const aa=altAzOf(S.target);if(aa&&F.point&&S.mode==='ar'){let da=aa.az-F.point.az;da=((da+540)%360)-180;const dalt=aa.alt-F.point.alt;const txt=(Math.abs(da)<2&&Math.abs(dalt)<2)?'¡Ahí está!':'gira '+Math.abs(Math.round(da))+'° a la '+(da>0?'derecha':'izquierda')+' y '+(dalt>0?'sube ':'baja ')+Math.abs(Math.round(dalt))+'°';const inf=describe(S.target);$('tgtTxt').textContent=(inf?inf.title:'')+': '+txt}else if(aa&&S.mode!=='ar'){const inf=describe(S.target);$('tgtTxt').textContent='Guiando a '+(inf?inf.title:'')+' · '+Math.round(aa.alt)+'° al '+card(aa.az)}}
}

/* ===== Arranque ===== */
(async function init(){
  syncSettingsUI();
  try{await loadData()}catch(e){$('loadMsg').textContent='No se pudieron cargar los catálogos. Revisa la conexión y recarga.';return}
  loadSatsFromStore();$('loading').hidden=true;refresh();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  // si no hay datos de satélites o están viejos, sugerirlo sin bloquear
  window.__ready=true;
})();

/* ===== Cámara de fondo ===== */
let camStream=null;
async function startCam(){
  try{camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    const v=$('camv');v.srcObject=camStream;v.hidden=false;await v.play().catch(()=>{});S.cam=true;$('camBtn').setAttribute('aria-pressed',true);
    S.fov=70;$('fov').value=70;render()}
  catch(e){S.cam=false;$('sensMsg').textContent='No se pudo abrir la cámara: revisa el permiso del navegador.';alert('No se pudo abrir la cámara. Revisa el permiso en Chrome (candado junto a la dirección).')}
}
function stopCam(){if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}const v=$('camv');if(v){v.srcObject=null;v.hidden=true}S.cam=false;const b=$('camBtn');if(b)b.setAttribute('aria-pressed',false);render()}
$('camBtn').onclick=()=>{S.cam?stopCam():startCam()};

/* ===== Próximo paso visible y aviso ===== */
let nextP=null,alertT=null,alertOn=store.get('cielo2.alert',false);
function computeNext(){
  const el=$('nextPass');const sats=S.sats.filter(s=>jdOf(new Date())-s.rec.jdsatepoch<25);
  if(!sats.length){nextP=null;el.textContent='Descarga satélites para calcularlo.';return}
  let best=null;for(const s of sats){const ps=computePasses(s,new Date(),24,10,S.lat,S.lon,S.elev/1000,6).filter(p=>p.vis);if(ps.length&&(!best||ps[0].start<best.p.start))best={s,p:ps[0]}}
  nextP=best;paintNext();scheduleAlert()}
function paintNext(){const el=$('nextPass');if(!nextP){if(S.sats.length)el.textContent='Ninguno visible en las próximas 24 horas.';return}
  const {s,p}=nextP,mins=Math.round((p.start-new Date())/60000);el.textContent='';
  el.append(h('b',{style:'color:var(--fg)'},s.name),h('div',{},(mins>0?'En '+(mins>=90?Math.round(mins/60)+' h':mins+' min'):'¡Ahora!')+' · '+fmtD(p.start)+' '+fmtT(p.start)),h('div',{},'Sale por el '+card(p.startAz)+', sube a '+Math.round(p.max)+'° y se va por el '+card(p.endAz)),h('div',{class:'row',style:'margin-top:6px'},h('button',{class:'btn',onclick:()=>goTo({k:'sat',id:s.id},true)},'Guiar')))}
function scheduleAlert(){clearTimeout(alertT);if(!alertOn||!nextP)return;const ms=nextP.p.start-new Date()-5*60000;if(ms<0||ms>2147e6)return;
  alertT=setTimeout(()=>{try{new Notification('Cielo: pasa '+nextP.s.name,{body:'En 5 minutos, sale por el '+card(nextP.p.startAz)+' y sube a '+Math.round(nextP.p.max)+'°.',icon:'icon-192.png'})}catch(e){}setTimeout(computeNext,6*60000)},ms)}
function syncAlertBtn(){$('alertBtn').setAttribute('aria-pressed',alertOn)}
$('alertBtn').onclick=async()=>{
  if(alertOn){alertOn=false;store.set('cielo2.alert',false);clearTimeout(alertT);syncAlertBtn();$('alertMsg').textContent='Aviso apagado.';return}
  if(!('Notification' in window)){$('alertMsg').textContent='Este navegador no permite avisos.';return}
  const r=await Notification.requestPermission();if(r!=='granted'){$('alertMsg').textContent='Permiso denegado.';return}
  alertOn=true;store.set('cielo2.alert',true);syncAlertBtn();scheduleAlert();$('alertMsg').textContent='Activo. Funciona solo con la app abierta.'};
syncAlertBtn();
let lastNext=0;const _sats0=renderSats;renderSats=function(){_sats0();if(Date.now()-lastNext>300000){lastNext=Date.now();computeNext()}};
setInterval(()=>{if(S.tab==='sats')paintNext()},30000);
setTimeout(()=>{if(S.sats.length)computeNext()},1500);
