/* Quién canta, la historia y el disco de cada canción, según Wikipedia, Wikidata y MusicBrainz.
   Aquí no se toca la página: entran nombres y salen datos. Lo que las fuentes no dicen, no se inventa. */
(function(raiz){
'use strict';
const nodo=typeof module!=='undefined'&&module.exports,R=nodo?require('./reconocer.js'):raiz.Reconocer;
const{plano,simil,contiene,base,cajaDe,artistasDe,albumDe,miembrosDe}=R,esperar=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- pedir ---------- */
let pedir=async(u,o={})=>{
  const c=new AbortController(),k=setTimeout(()=>c.abort(),o.espera||12000);
  try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Object.assign(Error('http '+r.status),{estado:r.status});return await r.json()}finally{clearTimeout(k)}
};
// una falla pasajera (mucha demanda, red lenta) se reintenta: "no respondió" no es lo mismo que "no existe"
async function firme(u,o={}){for(let i=0;;i++)try{return await pedir(u,o)}catch(e){if(i>=(o.veces??2)||e.estado>=400&&e.estado<500&&e.estado!==429)throw e;await esperar((o.pausa||900)*(i+1)*(i+1))}}
const guarda=(m,k,f)=>{if(!m.has(k))m.set(k,f().catch(e=>{m.delete(k);throw e}));return m.get(k)};

const CAMPOS={prop:'extracts|description|pageimages|pageprops|info',exintro:'1',explaintext:'1',exlimit:'max',piprop:'thumbnail',pithumbsize:'640',pilimit:'max',ppprop:'wikibase_item|disambiguation',inprop:'url'};
const api=(l,p)=>firme(`https://${l}.wikipedia.org/w/api.php?`+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',redirects:'1',...p})).then(j=>j.query||{});
const wiki=async(l,p)=>((await api(l,{...CAMPOS,...p})).pages||[]).sort((a,b)=>(a.index||0)-(b.index||0));
const buscar=(l,t,n='6')=>wiki(l,{generator:'search',gsrsearch:t,gsrlimit:n});
const textos=new Map(),codigo=(l,id,entero)=>guarda(textos,[l,id,!!entero].join(),()=>api(l,{prop:'revisions',rvprop:'content',rvslots:'main',pageids:id,...(entero?{}:{rvsection:'0'})}).then(q=>q.pages?.[0]?.revisions?.[0]?.slots?.main?.content||''));
const wd=async(ids,props)=>ids.length?(await firme('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:ids.join('|'),props,languages:'es|en',languagefallback:'1',sitefilter:'eswiki|enwiki',format:'json',origin:'*'}),{espera:15000})).entities||{}:{};

/* ---------- qué es cada artículo ---------- */
const CANTA=/\b(cancion|sencillo|tema|single|balada|bolero|vals|salsa|cumbia|huayno|villancico|himno|song|track)\b/,OBRA=/\b(album|pelicula|film|serie|novela|libro|disco)\b/;
const OFICIO=/\b(cantantes?|cantautora?|music[oa]s?|banda|grupo|agrupacion|duo|trio|orquesta|conjunto|raper[oa]|compositora?|interprete|dj|vocalista|guitarrista|productor musical|singer|band|musician|rapper|songwriter|group|orchestra)\b/;
const FARANDULA=/\b(actor|actriz|artista|model[oa]|presentadora?|comediante|humorista|youtuber|personalidad|bailarina?|actress|performer|entertainer)\b/;
const VOZ=/\b(voz|voces|cantantes?|cantautora?|vocalista|raper[oa]|vocals?|singer|vocalist|rapper)\b/;
const cabeza=(p,n)=>plano((p.description||'')+' '+(p.extract||'').slice(0,n));
const oracion=t=>t.charAt(0).toUpperCase()+t.slice(1).toLowerCase(),titular=t=>t.toLowerCase().replace(/(^|\s)\p{L}/gu,m=>m.toUpperCase());
// un disco, una canción o una gira no es quien canta, aunque el título se parezca
const esObra=p=>/^(?:\d{4} )?(?:\p{L}+ ){0,2}?(?:album|sencillo|cancion|song|single|pelicula|film|novela|gira|tour|ep|programa|videojuego)\b/u.test(plano(p.description))||/\b(?:es|fue|is|was) (?:un|una|el|la|a|an|the) (?:\p{L}+ ){0,3}?(?:album|sencillo|cancion|song|single|pelicula|film|ep|gira)\b/u.test(plano((p.extract||'').slice(0,240)));
const junto=/[,;&•|]|\s(?:y|x|and|con|ft|feat)\b\.?\s/i;
function esDe(p,n){ // ¿el artículo es de la persona o grupo "n"?
  if(p.missing||!p.extract||p.pageprops?.disambiguation!=null||esObra(p))return false;const t=base(p.title);
  return simil(t,n)>=(junto.test(n)?.95:.8)||!junto.test(n)&&plano(t).includes(' ')&&contiene(t,n)===1&&contiene(n,t)>=.6;
}

/* ---------- artista ---------- */
const PRIMERO=/\s*(?:;|,|&|\/|•|\s[xX]\s|\bfeat\b|\bft\b)\.?\s*/i,primero=a=>(a||'').split(PRIMERO)[0].trim()||a||'';
const hechos=new Map();
const artista=(n,c='')=>guarda(hechos,plano(n)+'|'+plano(c),()=>buscarArtista(n,c));
async function buscarArtista(n,c){
  let falla=null;const suave=p=>p.catch(e=>{falla=e;return[]}),musico=p=>esDe(p,n)&&OFICIO.test(cabeza(p,320));
  for(const l of['es','en']){
    // entre homónimos vale el artículo que además nombra esta canción
    const p=(c&&(await suave(buscar(l,`"${n}" "${c}"`))).find(p=>esDe(p,n)&&(OFICIO.test(cabeza(p,320))||FARANDULA.test(cabeza(p,320)))))
      ||(await suave(wiki(l,{titles:n}))).find(musico)||(await suave(buscar(l,`${n} ${l==='es'?'cantante músico banda':'singer band'}`))).find(musico);
    if(p)return{...p,l};if(falla)break;
  }
  if(falla)throw falla;return null;
}
const porTitulo=(l,t)=>guarda(hechos,l+'>'+t,async()=>{const p=(await wiki(l,{titles:t}))[0];return p&&!p.missing&&p.extract&&p.pageprops?.disambiguation==null?{...p,l}:null});

/* ---------- canción ---------- */
async function seccion(l,titulo,sub){ // el texto de una sección, para versiones contadas dentro de la canción original
  const t=(await api(l,{prop:'extracts',explaintext:'1',exsectionformat:'wiki',titles:titulo})).pages?.[0]?.extract||'',k=plano(sub);let hay=false,niv=0;const v=[];
  for(const f of t.split('\n')){const m=f.match(/^(=+)\s*(.+?)\s*\1$/);if(m){if(hay&&m[1].length<=niv)break;if(!hay&&plano(m[2])===k){hay=true;niv=m[1].length}continue}if(hay&&f.trim())v.push(f.trim())}
  return v.join('\n');
}
async function historia(c,a){
  const quien=primero(a),b=base(c);if(!b||!quien)return null;let falla=null;
  for(const l of['es','en']){
    const es=l==='es',nombres=[...new Set([oracion(b),b,titular(b)])],sufijos=es?['',' (canción)',` (canción de ${quien})`]:['',' (song)',` (${quien} song)`];
    const j=await api(l,{...CAMPOS,titles:nombres.flatMap(n=>sufijos.map(s=>n+s)).slice(0,20).join('|')}).catch(e=>{falla=e;return{}});
    const ps=(j.pages||[]).filter(p=>!p.missing&&p.extract&&p.pageprops?.disambiguation==null),red=j.redirects||[];
    const suena=p=>{const d=plano(p.description),t=cabeza(p,420);return CANTA.test(t)&&!(OBRA.test(d)&&!CANTA.test(d))};
    // 1) la página de la canción  2) una versión, contada dentro de la canción original  3) buscarla
    const propia=ps.find(p=>suena(p)&&contiene(quien,cabeza(p,1500))>=.6);if(propia)return{...propia,l};
    for(const r of red){const p=ps.find(p=>p.title===r.to);if(!p||!suena(p))continue;const s=r.tofragment?await seccion(l,p.title,r.tofragment).catch(()=>''):'';
      if(s&&contiene(quien,s.slice(0,1500))>=.6)return{...p,l,version:true,title:`${r.from}, versión de ${base(p.title)}`,extract:s+'\n'+p.extract,fullurl:p.fullurl+'#'+encodeURIComponent(r.tofragment.replace(/ /g,'_'))}}
    const hallada=(await buscar(l,`${b} ${quien} ${es?'canción':'song'}`,'8').catch(e=>{falla=e;return[]})).find(p=>p.extract&&p.pageprops?.disambiguation==null&&simil(base(p.title),b)>=.8&&suena(p)&&contiene(quien,cabeza(p,420))>=.6);
    if(hallada)return{...hallada,l};if(falla)break;
  }
  if(falla)throw falla;return null;
}

/* ---------- Wikidata ---------- */
const valores=(e,p)=>(e?.claims?.[p]||[]).filter(c=>c.rank!=='deprecated'&&c.mainsnak?.datavalue).map(c=>({v:c.mainsnak.datavalue.value,c}));
const ids=(e,p)=>valores(e,p).map(x=>x.v.id),anio=q=>{const t=q?.[0]?.datavalue?.value?.time;return t?+t.slice(1,5)||null:null};
const deCommons=f=>f?`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=250`:'';
const lapso=c=>({desde:anio(c?.qualifiers?.P580),fin:anio(c?.qualifiers?.P582),ex:!!c?.qualifiers?.P582});
const enGrupo=x=>x.fin?x.desde===x.fin?`En el grupo en ${x.fin}`:x.desde?`En el grupo de ${x.desde} a ${x.fin}`:`En el grupo hasta ${x.fin}`:x.desde&&!x.ex?`En el grupo desde ${x.desde}`:'';
const mayus=s=>s?s[0].toUpperCase()+s.slice(1):'',unir=(...xs)=>xs.map(x=>(x||'').trim().replace(/\.+$/,'')).filter(Boolean).join('. ');

/* integrantes de un grupo. Manda la ficha de Wikipedia, que separa a los actuales de los anteriores;
   si no los lista, se usa Wikidata, y de quien no tiene fechas no se afirma que siga en el grupo */
async function integrantes(g){
  const q=g.pageprops?.wikibase_item,[E,w]=await Promise.all([q?wd([q],'claims').catch(()=>({})):{},codigo(g.l,g.pageid).catch(()=>'')]),e=E[q],foto=deCommons(valores(e,'P18')[0]?.v);
  if(ids(e,'P31').includes('Q5'))return{foto,gente:[]};
  const m=miembrosDe(w);
  if(m.hoy.length){
    const xs=[...m.hoy.slice(0,12).map(x=>({...x,ex:false})),...m.antes.slice(0,8).map(x=>({...x,ex:true}))],ts=[...new Set(xs.map(x=>x.t).filter(Boolean))].slice(0,20);
    const r=ts.length?await api(g.l,{...CAMPOS,titles:ts.join('|')}).catch(()=>({})):{},norma=new Map((r.normalized||[]).map(n=>[n.from,n.to])),va=new Map((r.redirects||[]).map(n=>[n.from,n.to])),lap=new Map(valores(e,'P527').map(({v,c})=>[v.id,lapso(c)]));
    const gente=xs.map(x=>{
      const t=norma.get(x.t)||x.t,p=(r.pages||[]).find(p=>!p.missing&&p.title===(va.get(t)||t)&&p.extract&&p.pageprops?.disambiguation==null&&p.pageid!==g.pageid),l=lap.get(p?.pageprops?.wikibase_item)||{};
      return{n:x.n,ex:x.ex,foto:p?.thumbnail?.source||'',u:p?.fullurl||'',voz:VOZ.test(plano(x.rol))||!x.rol&&VOZ.test(plano(p?.description)),d:unir(mayus(x.rol),mayus(p?.description),enGrupo({...l,ex:x.ex}))}});
    return{foto,gente:[...gente.filter(x=>!x.ex).sort((a,b)=>b.voz-a.voz),...gente.filter(x=>x.ex)]};
  }
  let v=valores(e,'P527').map(({v,c})=>({q:v.id,...lapso(c)}));
  if(!v.length&&q){const j=await firme('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'query',list:'search',srsearch:'haswbstatement:P463='+q,srlimit:'14',format:'json',origin:'*'})).catch(()=>null);v=(j?.query?.search||[]).map(s=>({q:s.title}))}
  v=v.filter((x,i,a)=>x.q&&a.findIndex(y=>y.q===x.q)===i).slice(0,14);if(!v.length)return{foto,gente:[]};
  const P=await wd(v.map(x=>x.q),'labels|descriptions|claims|sitelinks').catch(()=>({}));
  return{foto,gente:v.map(x=>{
    const e=P[x.q],suyo=lapso(valores(e,'P463').find(y=>y.v.id===q)?.c),l={desde:x.desde||suyo.desde,fin:x.fin||suyo.fin,ex:x.ex||suyo.ex},s=e?.sitelinks,t=s?.eswiki||s?.enwiki,d=e?.descriptions?.es?.value||e?.descriptions?.en?.value||'';
    return{n:e?.labels?.es?.value||e?.labels?.en?.value,humano:ids(e,'P31').includes('Q5'),ex:l.ex||!l.desde,fin:l.fin,foto:deCommons(valores(e,'P18')[0]?.v),u:t?`https://${s.eswiki?'es':'en'}.wikipedia.org/wiki/${encodeURIComponent(t.title.replace(/ /g,'_'))}`:'',voz:VOZ.test(plano(d))||ids(e,'P106').some(i=>/^Q(177220|2643890|488205|2252262)$/.test(i)),d:unir(mayus(d),enGrupo(l))}})
    .filter(x=>x.humano&&x.n).sort((a,b)=>a.ex-b.ex||b.voz-a.voz||(b.fin||0)-(a.fin||0)).slice(0,10)};
}

/* ---------- textos ---------- */
// la descripción corta de Wikipedia; si no menciona la música y la primera oración sí («es un actor y cantante…»), se usa esa
const frase=(p,n=110)=>{const d=p.description||'',m=(p.extract||'').slice(0,400).match(/\)?\s(?:es|fue)\s+(?:un|una)\s+([^.\n]{8,120})\./);if(m&&!OFICIO.test(plano(d))&&OFICIO.test(plano(m[1])))return mayus(m[1]);return d?mayus(d).replace(/\.+$/,''):(p.extract||'').split('. ')[0].slice(0,n)};
const parrafos=(p,max=2200)=>{let q=0;return(p.extract||'').split(/\n+/).map(s=>s.trim()).filter(s=>s&&(q+=s.length)<max+s.length)};

/* ---------- disco: el campo «álbum» de la ficha y, si no lo trae, «parte de» en Wikidata ----------
   El año es siempre el del disco que se nombra; sin disco, el de la canción. La carátula sale de su identificador en MusicBrainz. */
const anioDe=e=>valores(e,'P577').map(x=>+x.v.time.slice(1,5)).filter(Boolean).sort((a,b)=>a-b)[0]||'';
const frente=id=>`https://coverartarchive.org/release-group/${id}/front-500`,tapaDe=e=>{const id=valores(e,'P436')[0]?.v;return id?frente(id):''};
const esDisco=x=>!!x&&(/\b(album|disco|ep|banda sonora|soundtrack|recopilatorio)\b/.test(plano((x.descriptions?.es?.value||'')+' '+(x.descriptions?.en?.value||'')))||ids(x,'P31').some(t=>/^Q(482994|208569|169930|209939|222910|4176708)$/.test(t)));
async function discoDe(p,a,w){
  const q=p.version?'':p.pageprops?.wikibase_item||'',e=q?(await wd([q],'claims').catch(()=>({})))[q]:null;
  const x=albumDe(w,primero(a),p.version),d=x?.t?(await api(p.l,{prop:'pageprops',ppprop:'wikibase_item',titles:x.t}).catch(()=>({}))).pages?.[0]?.pageprops?.wikibase_item:x?'':ids(e,'P361')[0];
  const i=d?(await wd([d],'labels|descriptions|claims').catch(()=>({})))[d]:null,ok=esDisco(i),n=x?.n||(ok?i.labels?.es?.value||i.labels?.en?.value||'':'');
  return n?{n,a:ok?anioDe(i):'',u:(ok&&tapaDe(i))||tapaDe(e)}:e?{n:'',a:anioDe(e),u:tapaDe(e)}:null;
}

/* ---------- quiénes cantan ---------- */
const FUERTE=/\s*(?:;|,|\/|•|\||\(|\)|\[|\]|\bfeat(?:uring)?\b\.?|\bft\b\.?)\s*/i,DEBIL=/\s*(?:&|\+|\s[xX]\s|\sy\s|\se\s|\sand\s|\scon\s)\s*/i;
const mismo=(m,n)=>simil(m,n)>=.8||contiene(m,n)===1&&contiene(n,m)>=.5||contiene(n,m)===1&&contiene(m,n)>=.5;
const bonito=n=>/\s/.test(n)&&(n===n.toUpperCase()||n===n.toLowerCase())?titular(n):n;
/* nombres en orden: el artista principal, los invitados del título, los que nombra la ficha de Wikipedia
   y los que acreditan otros registros de la misma grabación (esos, solo si coinciden dos o están en el título) */
async function nombres(c,a,o,oficiales){
  const xs=[],limpio=n=>n.replace(/^[\s"'.\-–]+|[\s"'.\-–]+$/g,''),pon=n=>{n=limpio(n);if(n.length>1&&n.length<50&&/\p{L}/u.test(n)&&!xs.some(m=>mismo(m,n)))xs.push(n)};
  const enlace=n=>oficiales.find(x=>mismo(x.n,n)||mismo(base(x.t),n));
  const parte=async s=>{const v=[];for(const t of s.split(FUERTE).map(limpio).filter(t=>t.length>1)){
    // «Jesse & Joy» es un solo artista; «Zambo Cavero y Óscar Avilés», dos
    if(!DEBIL.test(t)||oficiales.some(x=>simil(x.n,t)>=.95)||(oficiales.filter(x=>contiene(x.n,t)===1).length<2&&await artista(t,c).catch(()=>null)))v.push(t);else v.push(...t.split(DEBIL).filter(Boolean))}return v};
  const entero=junto.test(a)&&(oficiales.some(x=>simil(x.n,a)>=.95)||(oficiales.length<2&&await artista(a,c).catch(()=>null)));
  for(const n of entero?[a]:await parte(a))pon(n);const propios=xs.length;
  for(const s of o.inv||[])for(const n of await parte(s))pon(n);
  for(const x of oficiales)pon(x.n);
  const cuenta=new Map();for(const s of o.creditos||[]){const v=new Set();for(const n of await parte(s))v.add([...cuenta.keys()].find(m=>mismo(m,n))||n);for(const n of v)cuenta.set(n,(cuenta.get(n)||0)+1)}
  for(const[n,k]of cuenta)if((k>1||contiene(n,o.titulo||'')===1)&&!(o.albumes||[]).some(d=>d&&contiene(n,d)>=.6))pon(n);
  return xs.slice(0,6).map((n,i)=>({n,principal:i<propios,t:enlace(n)?.t||'',visto:enlace(n)?.n||bonito(n)}));
}
async function ficha(c,a,o={}){
  const r={hist:[],voces:[],fotos:[],con:[],sin:[]};let falla=false;const ojo=p=>p.catch(()=>{falla=true;return null});
  const cancion=await ojo(historia(c,a)),w=cancion?await ojo(codigo(cancion.l,cancion.pageid,cancion.version))||'':'';
  if(cancion)r.hist.push({k:'La canción',t:cancion.title,p:parrafos(cancion),u:cancion.fullurl,l:cancion.l});
  const dato=cancion?ojo(discoDe(cancion,a,w)):null,oficiales=cancion?artistasDe(cajaDe(w,primero(a),cancion.version)):[];
  const quienes=await nombres(c,a,o,oficiales),gente=await Promise.all(quienes.map(x=>ojo((async()=>(x.t&&await porTitulo(cancion.l,x.t))||artista(x.n,c))())));
  const vistos=new Set();let cuantos=0,faltan=0;
  for(let i=0;i<quienes.length;i++){
    const{n,principal}=quienes[i],g=gente[i],k=g&&g.l+g.pageid;if(g?vistos.has(k):principal&&o.seguro===false)continue;
    vistos.add(k);cuantos++;const visto=g&&simil(base(g.title),n)>=.8?base(g.title):quienes[i].visto;if(!principal)r.con.push(visto);
    if(!g){faltan++;r.sin.push(visto);r.voces.push({n:visto,d:principal?'Artista de esta canción':'Participa en esta canción',foto:'',u:''});continue}
    const m=await integrantes(g).catch(()=>null),foto=g.thumbnail?.source||m?.foto||'';
    r.voces.push({n:visto,d:frase(g),foto,u:g.fullurl});foto?r.fotos.push(foto):faltan++;
    const hoy=(m?.gente||[]).filter(x=>!x.ex),antes=(m?.gente||[]).filter(x=>x.ex);
    r.voces.push(...hoy.map((x,i)=>({...x,rotulo:i?'':'Integrantes de '+visto})),...antes.map((x,i)=>({...x,rotulo:i?'':(hoy.length?'También fueron parte de ':'Han sido parte de ')+visto})));
    r.hist.push({k:visto,persona:true,t:g.title,p:parrafos(g),u:g.fullurl,l:g.l});
  }
  if(cuantos===1)for(const h of r.hist)if(h.persona)h.k='El artista';
  // en un dueto, si falta la foto de alguien, el holograma usa la imagen del video, donde suelen salir todos
  if(cuantos>1&&faltan)r.fotos=[];if(!r.hist.length||falla)r.sin=[];
  r.dato=await dato;if(falla)r.falla=true;return r;
}

/* ---------- último recurso para la carátula: MusicBrainz, que a veces está saturado y pide esperar ---------- */
const enMB=(que,query,limit)=>firme(`https://musicbrainz.org/ws/2/${que}?`+new URLSearchParams({fmt:'json',limit,query}),{veces:3,pausa:1000});
async function tapa(c,a,album){
  const t=s=>s.replace(/["\\]/g,' '),yo=primero(a),art=`AND artist:"${t(yo)}"`,otros=g=>(g['secondary-types']||[]).length,clase=g=>g['primary-type']==='Album'?0:g['primary-type']==='Single'?.4:.8;
  const suyo=x=>{const v=(x['artist-credit']||[]).map(y=>y.name).join(' ');return!v||contiene(yo,v)>=.8},da=(n,f,id)=>({n,a:/^\d{4}/.test(f)&&f<'9999'?f.slice(0,4):'',u:frente(id)});
  if(album){
    const g=((await enMB('release-group',`releasegroup:"${t(album)}" ${art}`,'10'))['release-groups']||[]).filter(g=>simil(g.title,album)>=.8&&suyo(g)).sort((x,y)=>otros(x)-otros(y)||clase(x)-clase(y))[0];
    return g?da(album,g['first-release-date']||'',g.id):null;
  }
  const xs=((await enMB('recording',`recording:"${t(base(c))}" ${art}`,'100')).recordings||[]).filter(r=>simil(base(r.title),base(c))>=.8).flatMap(r=>(r.releases||[]).map(x=>{const g=x['release-group']||{},n=g.title||x.title||'';
    return{id:g.id,n,f:x.date||'9999',m:(x.status==='Official'?0:2)+(otros(g)?3:0)+(suyo(x)?0:3)+(/\b(mashup|dj|mix|pack|hits|promo|karaoke|tribute|tributo|greatest|exitos|best of|lo mejor)\b/.test(plano(n))?2:0)+clase(g)}})).filter(x=>x.id);
  const m=xs.sort((a,b)=>a.m-b.m||a.f.localeCompare(b.f))[0];return m&&m.m<2?da(m.n,m.f,m.id):null;
}
const pub={ficha,caratula:tapa,primero,conPedir(f){pedir=f;hechos.clear();textos.clear()}};
if(nodo)module.exports=pub;else raiz.Datos=pub;
})(typeof window!=='undefined'?window:globalThis);
