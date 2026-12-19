const ALLOWED=new Set(['stations','visual','science','weather','active']);
module.exports=async(req,res)=>{
  const g=String((req.query&&req.query.group)||'stations');
  if(!ALLOWED.has(g)){res.statusCode=400;res.end('grupo no permitido');return}
  try{
    const r=await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP='+g+'&FORMAT=tle',{headers:{'User-Agent':'cielo-personal/2'}});
    if(!r.ok)throw new Error('celestrak '+r.status);
    const t=await r.text();
    res.setHeader('Content-Type','text/plain; charset=utf-8');
    res.setHeader('Cache-Control','s-maxage=7200, stale-while-revalidate=86400');
    res.statusCode=200;res.end(t);
  }catch(e){res.statusCode=502;res.setHeader('Content-Type','text/plain');res.end('error: '+e.message)}
};
