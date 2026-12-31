/* Reconocer la canción a partir del título del video y calcular los tiempos de la letra.
   Funciones puras: no tocan la página ni la red. */
(function(raiz){
'use strict';
const entre=(x,a,b)=>Math.max(a,Math.min(b,x));

/* ---------- comparar nombres ---------- */
const plano=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'`´"]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const NEXOS=new Set(['y','and','e','the','los','las','el','la']);
const fichas=s=>{const a=plano(s).split(' ').filter(Boolean),b=a.filter(w=>!NEXOS.has(w));return b.length?b:a};
function simil(x,y){
  const a=fichas(x),b=fichas(y);if(!a.length||!b.length)return 0;
  if(a.join('')===b.join(''))return 1;
  let n=0;const r=b.slice();for(const w of a){const i=r.indexOf(w);if(i>=0){n++;r.splice(i,1)}}
  return 2*n/(a.length+b.length);
}
// qué parte de "chico" aparece dentro de "grande"
function contiene(chico,grande){
  const a=fichas(chico);if(!a.length)return 0;
  const g=' '+plano(grande)+' ',junto=plano(grande).replace(/ /g,'');
  if(a.join('').length>3&&junto.includes(a.join('')))return 1;
  return a.filter(w=>g.includes(' '+w+' ')).length/a.length;
}
// el título sin paréntesis, invitados ni coletillas de versión
function base(t){
  let s=(t||'').normalize('NFC');
  for(let i=0;i<3;i++)s=s.replace(/[([{][^()[\]{}]*[)\]}]/g,' ');
  s=s.replace(/\s+-\s+(?:\d{4}\s+)?(?:remaster\w*|remasterizad\w*|live|en vivo|en directo|single|radio|album|versi[oó]n|version|mono|stereo|bonus|ac[uú]stic\w*|acoustic|remix|edit)\b.*$/i,'')
     .replace(/\s*\b(?:ft|feat|featuring)\b\.?\s.*$/i,'').replace(/\s+/g,' ').trim();
  return s||(t||'').trim();
}

/* ---------- leer el título del video ---------- */
const FIN=new RegExp('[\\s,:|/~*-]*(?:^|\\s)(?:'+[
  '(?:the\\s+)?(?:official|oficial)(?:\\s+(?:music|lyrics?|hd|4k|hq|full))*(?:\\s+(?:v[ií]deo\\s*clip|v[ií]deo|audio|visuali[sz]er|clip|mv))?(?:\\s+(?:hd|4k|hq|remastered))*',
  '(?:music\\s+|lyrics?\\s+)?(?:v[ií]deo\\s*clip|v[ií]deo|audio|clip|lyrics?|visuali[sz]er)(?:\\s+(?:clip|v[ií]deo|lyrics?|letra|oficial|official|original|hd|4k|hq|completo))+',
  'v[ií]deoclip','visuali[sz]er','lyrics?','con\\s+(?:la\\s+)?letra','letras?','full\\s+hd','hd','hq','uhd','4k','8k','1080p','720p','mv','m/v',
  'karaoke(?:\\s+(?:version|versi[oó]n|hd|con\\s+letra))*','(?:version|versi[oó]n)\\s+karaoke','sin\\s+voz','pista(?:\\s+(?:karaoke|musical))?','instrumental',
  'en\\s+vivo(?:\\s+.*)?','en\\s+directo(?:\\s+.*)?','live\\s+(?:at|from|in|on|session)\\b.*','(?:primicia|estreno|nuevo|exclusivo)s?(?:\\s+\\d{4})?','remaster(?:ed|izad[oa])?(?:\\s+\\d{4})?',
  'sub(?:titulad[oa]s?|s)?(?:\\s+(?:en|al)?\\s*espa[ñn]ol)?'
 ].join('|')+')\\s*$','i');
const INICIO=/^(?:karaoke|letra|lyrics?|v[ií]deo\s+oficial|official\s+(?:music\s+)?video|audio\s+oficial|official\s+audio|cover|pista)\b[\s:|~*-]*(?=\S)/i;
const SOLO=/^(?:live|cover|remix|ac[uú]stic[oa]|acoustic|demo|audio|v[ií]deo|topic|tema|letra|lyrics?|\d{4}|new|nuevo|full album|album completo)$/i;
function sinRuido(s){
  s=s.replace(/\s+/g,' ').replace(/^[\s,:~*|-]+|[\s,:~*|-]+$/g,'');
  for(let i=0;i<6;i++){const f=s.replace(FIN,'').trim(),k=f.replace(INICIO,'').trim();if(!k||k===s)break;s=k}
  if(FIN.test(' '+s)&&!s.replace(FIN,'').trim()&&/oficial|official|karaoke|letra|lyric|v[ií]deo|audio|vivo|directo|hd|4k|primicia|estreno|remaster/i.test(s))return'';
  return SOLO.test(s)&&!/^\d{4}$/.test(s)?'':s;
}
function canalLimpio(c){
  c=(c||'').normalize('NFC').trim();const tema=/\s-\s(?:topic|tema)$/i.test(c);
  c=c.replace(/\s-\s(?:topic|tema)$/i,'');const vevo=/vevo$/i.test(c);
  c=c.replace(/\s*vevo$/i,'');if(vevo||!/\s/.test(c))c=c.replace(/([\p{Ll}\d])(\p{Lu})/gu,'$1 $2').replace(/(\p{L})(\d)/gu,'$1 $2');
  if(!tema)c=c.replace(/\b(?:official|oficial|music|m[uú]sica|channel|canal|tv|videos?|per[uú]|band|banda oficial)\b/gi,' ').replace(/\s+/g,' ').trim()||c;
  return{nombre:c,tema};
}
const sinInvitados=s=>s.replace(/\s*[([]?\b(?:ft|feat|featuring)\b\.?\s.*$/i,'').trim()||s;
function analizar(titulo,canal){
  const full=(titulo||'').normalize('NFC').replace(/[“”«»„]/g,'"').replace(/[–—―‐‑−]/g,'-').replace(/[｜┃│]/g,'|')
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D♪♫♬★☆✓®™]/gu,' ').replace(/\s+/g,' ').trim();
  const f=plano(full),marca={
    vivo:/\b(en vivo|en directo|live|concierto|unplugged|gira)\b/.test(f),karaoke:/\b(karaoke|instrumental|pista|sin voz)\b/.test(f),
    remix:/\bremix\b/.test(f),acustico:/\b(acustic[oa]|acoustic)\b/.test(f),cover:/\bcover\b/.test(f),ritmo:/\b(sped up|speed up|slowed|nightcore|reverb|8d)\b/.test(f)};
  const inv=[];for(const m of full.matchAll(/\b(?:ft|feat|featuring)\b\.?\s+([^()[\]|"]+?)(?=\s+-\s+|[()[\]|"]|$)/gi))inv.push(...m[1].split(/\s*(?:,|&|\by\b|\band\b|\bx\b)\s*/i));
  let t=full.replace(/^\d{1,3}\s*[.)]\s+/,'').replace(/\b(?:in the style of|al estilo de|made famous by|originally performed by|popularizad[oa] por)\b:?/gi,' - ');
  for(let i=0;i<3;i++)t=t.replace(/[([{][^()[\]{}]*[)\]}]/g,' ');
  t=t.replace(/[()[\]{}]/g,' ').replace(/\s+/g,' ').trim()||full;
  const trozos=t.split(/\s*\|+\s*|\s+\/{1,2}\s+|\s+[•·]\s+/).map(sinRuido).filter(Boolean);
  let seg=(trozos[0]||t).split(/\s+-+\s*|\s*-+\s+/).map(sinInvitados).map(sinRuido).filter(Boolean);
  if(seg.length<2){
    const c=(trozos[0]||t).match(/^(.*?)\s*"([^"]{2,})"/),d=(trozos[0]||'').match(/^([^:]{2,40}):\s+(\S.*)$/);
    if(c)seg=[c[1],c[2]].map(sinRuido).filter(Boolean);
    else if(d)seg=[d[1],d[2]].map(sinInvitados);
    else if(trozos.length>1)seg=[trozos[0],trozos[1]].map(sinInvitados);
  }
  const ch=canalLimpio(canal),hip=[],pon=(a,c,dc)=>{a=a&&a.replace(/^"|"$/g,'').trim();c=c&&c.replace(/^"|"$/g,'').trim();if(c&&!hip.some(h=>h.a===a&&h.c===c))hip.push({a:a||'',c,...(dc?{delCanal:true}:{})})};
  if(ch.tema)pon(ch.nombre,sinInvitados(sinRuido(t)||t));
  if(seg.length>1){
    const[A,B]=seg,sa=Math.max(simil(ch.nombre,A),contiene(A,ch.nombre)),sb=Math.max(simil(ch.nombre,B),contiene(B,ch.nombre));
    if(sb>sa&&sb>=.5){pon(B,A);pon(A,B)}else{pon(A,B);pon(B,A)}
  }else{pon(ch.nombre,seg[0]||t,!ch.tema);pon('',seg[0]||t)}
  return{hip,marca,invitados:[...new Set(inv.map(s=>sinRuido(s.replace(/\s*[*+~_:;=<>•｡♡].*$/u,'').trim())).filter(s=>s.length>1&&s.length<40))],texto:trozos.join(' ')||t,titulo:full,canal:ch.nombre};
}

/* ---------- elegir la letra correcta ---------- */
const VERSION=[/\b(en vivo|en directo|live|unplugged|concert|concierto)\b/,/\bremix(es)?\b/,/\b(acustic[oa]|acoustic)\b/,/\b(sped up|slowed|nightcore|reverb)\b/,/\b(karaoke|instrumental)\b/,/\bcover\b/];
const porDuracion=d=>d<=1.5?1:d<=3?.96:d<=6?.86:d<=12?.68:d<=25?.48:d<=60?.28:.08;
function puntuar(x,an,dur){
  let mejor=0;const todo=an.titulo+' '+an.canal;
  for(const h of an.hip){
    const c=simil(base(x.cancion),base(h.c));
    const a=h.a?Math.max(simil(x.artista,h.a),.97*contiene(x.artista,todo),.9*contiene(h.a,x.artista)):contiene(x.artista,todo)||.4;
    mejor=Math.max(mejor,.44*c+.24*a);
  }
  const d=dur&&x.dur?porDuracion(Math.abs(dur-x.dur)):.6;
  const cal=x.palabra?1:x.linea?.82:x.simple?.2:0;
  const v1=plano(an.titulo),v2=plano(x.cancion+' '+x.album);let castigo=0;
  VERSION.forEach((r,i)=>{if(r.test(v1)!==r.test(v2))castigo+=i===4?0:.05});
  return mejor+.24*d+.08*cal-castigo-(x.palabra||x.linea?0:.12);
}
const ordenar=(xs,an,dur)=>{const vistos=new Set();return xs.filter(x=>!vistos.has(x.id)&&vistos.add(x.id)).map(x=>({...x,p:puntuar(x,an,dur)})).sort((a,b)=>b.p-a.p)};

/* ---------- tiempos ---------- */
const silabas=w=>Math.max(1,(w.toLowerCase().replace(/qu(?=[eiéí])/g,'k').replace(/gu(?=[eiéí])/g,'g').match(/[iuüy]*[aeoáéíóú][iuüy]*|[iuü]+/g)||[]).length);
const mudo=s=>!s.replace(/[^\p{L}\p{N}]/gu,'');
const palabras=s=>s.trim().split(/\s+/).filter(Boolean).map(w=>({w,n:silabas(w)}));
const nueva=(texto,t,fin,cierra)=>{const ps=palabras(texto);return{texto:texto.trim(),t,fin,cierra,ps,n:ps.reduce((a,p)=>a+p.n,0)}};
const seg=(m,s,f)=>+m*60+ +s+(f?+('0.'+f):0);
function leerLRC(txt){
  const filas=[];let corr=0;
  for(const cruda of String(txt||'').replace(/\r/g,'').split('\n')){
    const o=cruda.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]/i);if(o){corr=+o[1]/1000;continue}
    let s=cruda.trim(),m;const ts=[];
    while((m=s.match(/^\[(\d+):(\d{1,2})(?:[.:,](\d{1,3}))?\]\s*/))){ts.push(seg(m[1],m[2],m[3]));s=s.slice(m[0].length)}
    if(!ts.length)continue;
    let marcas=null;
    if(/<\d+:\d/.test(s)){marcas=[];const r=/<(\d+):(\d{1,2})(?:[.:,](\d{1,3}))?>([^<]*)/g;while((m=r.exec(s)))marcas.push({t:seg(m[1],m[2],m[3]),s:m[4]});s=s.replace(/<[^>]*>/g,'')}
    for(const t of ts)filas.push({t:Math.max(0,t-corr),s:s.trim(),marcas});
  }
  filas.sort((a,b)=>a.t-b.t);const L=[];let porPalabra=false;
  filas.forEach((f,i)=>{
    if(mudo(f.s))return;let j=i+1;while(j<filas.length&&filas[j].t<=f.t+.05)j++;const sig=filas[j];
    const l=nueva(f.s,f.t,sig?sig.t:f.t+8,!!sig&&mudo(sig.s));
    if(f.marcas&&conMarcas(l,f.marcas.filter((x,k,a)=>x.s.trim()||k===a.length-1)))porPalabra=true;
    L.push(l);
  });
  repartir(L);return{lineas:L,porPalabra};
}
// trozos con tiempo ("des","pa","cito ") -> palabras
function conMarcas(l,tr){
  const ps=[];let cur=null;
  tr.forEach((x,k)=>{
    if(!x.s||!x.s.trim()){if(cur&&cur.fin==null)cur.fin=x.t;return}
    const sig=tr[k+1],e=x.e??sig?.t??null;
    if(!cur||cur.cerrada){cur={w:'',n:0,tz:[],cerrada:false,fin:null};ps.push(cur)}
    cur.w+=x.s.trim();cur.tz.push({t:x.t,e,c:x.s.trim().length});if(/\s$/.test(x.s))cur.cerrada=true;
  });
  if(!ps.length)return false;
  // si las marcas no separan palabras con espacios, se usa cada marca como palabra
  const junta=ps.length===1&&ps[0].tz.length>1&&/\s/.test(l.texto);if(junta)return false;
  ps.forEach((p,k)=>{const u=p.tz[p.tz.length-1],sig=ps[k+1];p.n=silabas(p.w);p.t=p.tz[0].t;
    const tope=sig?sig.tz[0].t:Math.max(u.t+.2,l.fin);let e=u.e??p.fin;
    if(e==null)e=Math.min(tope,u.t+Math.max(.35,p.n*.5));if(sig)e=Math.min(e,tope);
    p.e=Math.max(e,u.t+.05);u.e=p.e;p.tz.forEach((z,i)=>{if(i<p.tz.length-1)z.e=p.tz[i+1].t});if(p.tz.length<2)delete p.tz;delete p.cerrada;delete p.fin});
  l.ps=ps;l.n=ps.reduce((a,p)=>a+p.n,0);l.t=Math.min(l.t,ps[0].t);l.e=ps[ps.length-1].e;return true;
}
function leerArchivo(doc){
  const v=(doc?.lines||[]).filter(l=>Number.isFinite(l?.start_ms)).sort((a,b)=>a.start_ms-b.start_ms),L=[];let porPalabra=false;
  v.forEach((x,i)=>{
    const ws=(Array.isArray(x.words)?x.words:[]).filter(w=>Number.isFinite(w?.start_ms)&&w.text!=null),texto=String(ws.length?ws.map(w=>w.text).join(''):x.text||'');
    if(mudo(texto))return;const sig=v.slice(i+1).find(y=>y.start_ms>x.start_ms+50);
    const fin=Number.isFinite(x.end_ms)&&x.end_ms>x.start_ms?x.end_ms/1000:sig?sig.start_ms/1000:x.start_ms/1000+8;
    const l=nueva(texto,x.start_ms/1000,fin,Number.isFinite(x.end_ms)&&!!sig&&x.end_ms<sig.start_ms-400);
    if(ws.length&&conMarcas(l,ws.map((w,k)=>({t:w.start_ms/1000,e:Number.isFinite(w.end_ms)?w.end_ms/1000:null,s:String(w.text)+(k===ws.length-1?' ':'')}))))porPalabra=true;
    L.push(l);
  });
  repartir(L);return{lineas:L,porPalabra};
}
// reparte las palabras de cada línea según sus sílabas y la velocidad de canto de la propia canción
function repartir(L){
  const r=L.filter(l=>l.n>=3).map(l=>(l.fin-l.t)/l.n).filter(x=>x>.07&&x<1.1).sort((a,b)=>a-b),paso=entre(r.length?r[Math.floor(r.length*.42)]:.28,.11,.5);
  for(const l of L){
    if(l.ps[0]?.t!=null)continue;
    const hueco=Math.max(.3,l.fin-l.t),span=l.cierra?Math.min(hueco,l.n*paso*1.9+.6):Math.min(hueco*.96,l.n*paso*1.06+.35),u=l.ps.length-1;
    const pesos=l.ps.map((p,k)=>p.n+(k<u&&/[,;:.!?…]$/.test(p.w)?.5:0)+(k===u?.8:0)),T=pesos.reduce((a,b)=>a+b,0);let q=0;
    l.ps.forEach((p,k)=>{p.t=l.t+span*q/T;q+=pesos[k];p.e=l.t+span*q/T});l.e=l.t+span;
  }
  return L;
}
// letra sin tiempos: se reparte a lo largo de la canción
function sinTiempos(txt,dur){
  const bloques=String(txt||'').replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(s=>!/^[[(]?\s*(?:intro|verso|estrofa|pre-?coro|coro|estribillo|puente|final|outro|chorus|verse|bridge|hook)\b[\s\d.:a-z]*[\])]?\s*:?$/i.test(s));
  const L=[];let aire=true;for(const s of bloques){if(!s){aire=true;continue}const l=nueva(s,0,0,false);l.aire=aire&&L.length>0;aire=false;L.push(l)}
  if(!L.length)return L;dur=dur||L.length*4;
  const a=Math.min(18,dur*.08),b=dur*.94,W=L.map(l=>l.n+3+(l.aire?8:0)),T=W.reduce((x,y)=>x+y,0);let q=0;
  L.forEach((l,i)=>{l.t=a+(b-a)*(q+(l.aire?8:0))/T;q+=W[i]});L.forEach((l,i)=>{l.fin=L[i+1]?.t??b;l.ps.forEach(p=>{delete p.t})});return repartir(L);
}
const aLRC=L=>L.map(l=>{const c=Math.round(l.t*100);return`[${String(Math.floor(c/6000)).padStart(2,'0')}:${String(Math.floor(c/100)%60).padStart(2,'0')}.${String(c%100).padStart(2,'0')}]${l.texto}`}).join('\n');
// cuánto de la palabra ya se cantó (0 a 1)
function avance(p,t){
  if(t<=p.t)return 0;if(t>=p.e)return 1;
  if(!p.tz)return(t-p.t)/Math.max(.05,p.e-p.t);
  const T=p.tz.reduce((a,z)=>a+z.c,0);let q=0;for(const z of p.tz){if(t>=z.e){q+=z.c;continue}if(t>z.t)q+=z.c*(t-z.t)/Math.max(.03,z.e-z.t);break}return q/T;
}
function idVideo(s){
  s=(s||'').trim();const m=s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\/?\?(?:[^#\s]*?&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})(?![\w-])/i);
  return m?m[1]:/^[\w-]{11}$/.test(s)&&/[\d_A-Z-]/.test(s)?s:null;
}
/* ---------- limpiar los datos de la base de letras: la suben usuarios y a veces trae palabras sueltas como artista ---------- */
const NADIE=/^(?:v[ií]deos?(?: oficial)?|audio|m[uú]sica|music|lyrics?|letras?|karaoke|official|oficial|topic|tema|vevo|youtube|spotify|unknown(?: artist)?|(?:artista )?desconocido|various(?: artists)?|varios(?: artistas)?|va|n\/?a|null|undefined|soundtrack|cover|remix)$/i;
const CON=/\s*[([]?\s*\b(?:ft|feat|featuring)\b\.?\s+([^()[\]]+?)\s*[)\]]?\s*$/i;
function limpiar(cancion,artista){
  let con=[],c=(cancion||'').trim(),a=(artista||'').trim();
  const m=c.match(/\s*[([]\s*(?:ft|feat|featuring)\b\.?\s+([^)\]]+)[)\]]/i)||c.match(CON);if(m&&c.replace(m[0],'').trim()){con.push(m[1].trim());c=c.replace(m[0],' ').replace(/\s+/g,' ').trim()}
  const n=a.match(CON);if(n&&a.replace(n[0],'').trim()){con.push(n[1].trim());a=a.replace(n[0],'').trim()}
  const v=a.split(/\s*[;,]\s*/).filter(Boolean),b=v.filter(x=>!NADIE.test(x));if(b.length&&b.length<v.length)a=b.join(', ');
  return{cancion:c,artista:a.replace(/\s*;\s*/g,', '),con};
}
/* ---------- disco de la canción, leído del código de su artículo en Wikipedia ---------- */
const sinWiki=s=>(s||'').replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->/gi,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/\{\{[^{}]*\}\}|'{2,}|<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
// devuelve {t: artículo enlazado, n: nombre} del álbum; "ajena" es cuando el artículo es de la canción original y se busca una versión
function albumDe(w,quien,ajena){
  const enlace=s=>{const m=(s||'').match(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/);if(m)return{t:m[1].trim(),n:sinWiki(m[2]||m[1]).replace(/\s*\([^()]*\)$/,'')};s=sinWiki(s);return /[\p{L}\p{N}]/u.test(s)&&!/^(sencillos?|singles?|ningun[oa]|no|n\s*\/?\s*[ad]|none|non-album single)$/i.test(s)?{t:'',n:s}:null};
  const campo=(b,re)=>(b.match(new RegExp(`\\|\\s*(?:${re})\\s*=[ \\t]*([^\\n]*)`,'i'))||[])[1]||'';
  for(const b of(w||'').split(/\{\{\s*(?=(?:ficha de (?:sencillo|canci[oó]n)|infobox (?:song|single))\b)/i).slice(1)){
    const ar=sinWiki(campo(b,'artista|int[eé]rprete|artist'));if((ajena||ar)&&contiene(quien,ar)<.6)continue;
    const x=enlace(campo(b,'[áa]lbum'));if(x)return x;
  }
  const m=(w||'').match(/\b(?:del|su|el|al|primer|segundo|tercer)\b[^\n.[\]]{0,30}[áa]lbum[^\n.[\]]{0,24}(\[\[[^\]]+\]\])/i);
  return m&&contiene(quien,sinWiki(w.slice(Math.max(0,m.index-400),m.index+m[0].length)))>=.6?enlace(m[1]):null;
}
const api={entre,plano,simil,contiene,base,albumDe,limpiar,analizar,puntuar,ordenar,leerLRC,leerArchivo,sinTiempos,aLRC,avance,idVideo,silabas,repartir,nueva};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else raiz.Reconocer=api;
})(typeof window!=='undefined'?window:globalThis);
