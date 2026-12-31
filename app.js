/* Karaoke. Video: reproductor oficial de YouTube. Letra: lrclib.net.
   Historia, fotos y cantantes: Wikipedia, Wikidata y Wikimedia Commons. Carátula: MusicBrainz y Cover Art Archive. */
(()=>{
'use strict';
const R=window.Reconocer,K=window.Colores,{entre,plano,simil,contiene,base,albumDe}=R,$=id=>document.getElementById(id);
const mmss=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const esperar=ms=>new Promise(r=>setTimeout(r,ms));
const nodo=(tag,p={},...hijos)=>{const e=document.createElement(tag);for(const k in p)k in e&&k!=='list'?e[k]=p[k]:e.setAttribute(k,p[k]);e.append(...hijos.filter(h=>h!=null));return e};
const leer=(k,d)=>{try{return JSON.parse(localStorage.getItem('karaoke-'+k))??d}catch{return d}};
const guardar=(k,v)=>{try{v==null?localStorage.removeItem('karaoke-'+k):localStorage.setItem('karaoke-'+k,JSON.stringify(v))}catch{}};
try{for(const v of['fichas','fichas2','fichas3','fichas4','fichas5'])localStorage.removeItem('karaoke-'+v)}catch{}  // datos de versiones anteriores
async function pedir(u,o={}){
  const c=new AbortController(),k=setTimeout(()=>c.abort(),o.espera||9000);
  try{const r=await fetch(u,{signal:c.signal,headers:o.cab||{}});if(!r.ok)throw Object.assign(Error('http '+r.status),{estado:r.status});return await r.json()}finally{clearTimeout(k)}
}

/* ---------- estado ---------- */
let turno=0,lineas=[],tipo='',off=0,dur=0,act=-2,foco=-1,sonando=false,demo=true,vel=1,marcando=null,cuadroId=0;
let C={id:'',titulo:'',canal:'',cancion:'',artista:'',lid:null,cands:[]},an=null;
let cola=leer('cola',[]),hist=leer('hist',[]);const panel=$('panel');

/* ---------- mensajes ---------- */
const estado=t=>{if($('estado').textContent!==t)$('estado').textContent=t};
function avisar(t,...bs){$('aviso').hidden=!t;$('ventana').hidden=!!t;$('avisoT').textContent=t||'';$('avisoB').replaceChildren(...bs)}
const boton=(t,f,cls='b')=>nodo('button',{type:'button',className:cls,textContent:t,onclick:f});
const enlace=(t,u)=>nodo('a',{className:'b',textContent:t,href:u,target:'_blank',rel:'noopener',style:'text-decoration:none'});
const enYouTube=q=>'https://www.youtube.com/results?search_query='+encodeURIComponent(q);
function errorLink(t,u,q){const p=$('pideE');p.hidden=!t;p.replaceChildren(t||'');if(u){p.append(' ',nodo('a',{href:u,target:'_blank',rel:'noopener',textContent:q}))}}

/* ---------- escena en 3D ---------- */
let cabina=null;try{cabina=window.Escena?.($('cabina'))||null}catch(e){console.warn('Sin 3D:',e)}
document.body.classList.toggle('tresd',!!cabina);
let sucia=true;
const calma=matchMedia('(prefers-reduced-motion:reduce)');
let movimiento=leer('movimiento',null)??!calma.matches;
function ponMovimiento(v,guarda){movimiento=v;if(guarda)guardar('movimiento',v);document.documentElement.classList.toggle('calma',!v);$('mov').setAttribute('aria-pressed',v);if(cabina)cabina.quieta=!v;sucia=true;if(!v)cabina?.mover(0,0)}
function medir(){
  if(!cabina)return;const T=$('telon'),t=T.getBoundingClientRect(),p=$('pila').getBoundingClientRect();if(t.width<60||t.height<60||!p.width)return;
  const e=getComputedStyle(document.documentElement),marco=parseFloat(e.getPropertyValue('--marco'))||26,radio=Math.min(parseFloat(e.getPropertyValue('--radio'))||84,t.height*.36),u=Math.min(p.width/2.78,p.height/3.02),chica=t.width<560;
  cabina.medidas({ancho:t.width,alto:t.height,marco,radio,fotoDesde:chica?.46:.54,letraDesde:chica?2:Math.max(.2,($('verso').getBoundingClientRect().left-t.left)/t.width-.04),
    disco:{x:p.left-t.left+p.width/2,y:p.top-t.top+p.height/2-.105*u,u}});T.style.setProperty('--radio',radio+'px');sucia=true;
}
let antes3=0,lento=0,cuadros=0,hasta=0,tope=12;
// a 60 cuadros por segundo; si el equipo no alcanza, pasa a 30 y luego baja la resolución
function dibujar(ms){
  requestAnimationFrame(dibujar);if(document.hidden)return;const dt=ms-antes3;if(dt<tope)return;antes3=ms;
  // sin movimiento y en silencio solo se redibuja cuando algo cambió
  if(sucia){sucia=false;hasta=ms+3200}if(!movimiento&&!sonando&&ms>hasta)return;cabina.pintar(Math.min(dt,120)/1000);
  if(dt<200){lento+=(dt-lento)*.03;if(++cuadros>150){if(tope<20&&lento>24){tope=30;cuadros=0;lento=33}else if(tope>20&&lento>47&&cabina.calidad>.6){cabina.calidad=Math.max(.6,cabina.calidad-.2);cuadros=0;lento=33;medir()}}}
}
/* el color sigue a la canción: primero la portada del video y luego sus cuadros, según avanza */
let paletas=[],puesta=-1,pideColor=0;
function vestir(t){
  const s=document.documentElement.style;for(const k in K.NOMBRES)t===K.ORIGINAL?s.removeProperty(K.NOMBRES[k]):s.setProperty(K.NOMBRES[k],t.css[k]);
  document.querySelector('meta[name=theme-color]').content=t.css.fondo;cabina?.tema(t.escena);sucia=true;
}
async function pixeles(u){const i=new Image();i.crossOrigin='anonymous';i.src=u;await i.decode();if(i.naturalWidth<=122)throw 0;const c=document.createElement('canvas');c.width=64;c.height=36;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,64,36);return x.getImageData(0,0,64,36).data}
async function sacarColores(id){
  const mio=++pideColor;paletas=[];puesta=-1;
  const r=await Promise.all(['mqdefault','mq1','mq2','mq3'].map(n=>pixeles(`https://i.ytimg.com/vi/${id}/${n}.jpg`).then(K.extraer).catch(()=>null)));if(mio!==pideColor)return;
  // un cuadro en blanco y negro o muy apagado conserva el color de la portada
  const b=r.find(Boolean);if(!b)return;const viva=r.filter(Boolean).reduce((a,x)=>x.viveza>a.viveza&&!x.gris?x:a,b),base=r[0]&&!r[0].gris?r[0]:viva;
  paletas=r.map((x,i)=>K.tema(i&&x&&!x.gris&&x.viveza>.022?x:base));if(sonando)colorear(ahora());
}
function colorear(t){
  if(!paletas.length||!dur)return;const x=t/dur,n=x<.22?0:x<.46?1:x<.72?2:3;if(n!==puesta){puesta=n;vestir(paletas[n])}
}
function colorOriginal(){pideColor++;paletas=[];puesta=-1;vestir(K.ORIGINAL)}
if(cabina){cabina.tema(K.ORIGINAL.escena,true);requestAnimationFrame(dibujar);new ResizeObserver(medir).observe($('telon'));new ResizeObserver(medir).observe($('pila'));
  if(matchMedia('(pointer:fine)').matches)addEventListener('pointermove',e=>movimiento&&cabina.mover(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),{passive:true})}

/* ---------- YouTube ---------- */
let yt=null,cargaYT=null,quiere=false,errorVideo=false;
const cargarYT=()=>cargaYT??=new Promise((ok,no)=>{
  if(window.YT?.Player)return ok();
  const falla=()=>{cargaYT=null;no(Error('yt'))};
  window.onYouTubeIframeAPIReady=ok;
  document.head.append(nodo('script',{src:'https://www.youtube.com/iframe_api',onerror:falla}));setTimeout(falla,15000);
});
async function abrir(id){
  await cargarYT();$('ytV').hidden=true;
  if(yt){yt.cueVideoById(id);return}
  yt=await new Promise((ok,no)=>{const k=setTimeout(()=>no(Error('yt')),15000),p=new YT.Player('yt',{width:'100%',height:'100%',videoId:id,
    playerVars:{playsinline:1,rel:0,hl:'es',origin:location.origin},
    events:{onReady:()=>{clearTimeout(k);ok(p)},onStateChange:e=>cambio(e.data),onError:e=>falloVideo(e.data),onAutoplayBlocked:tocaTu,onPlaybackRateChange:e=>ponVel(e.data)}})});
}
const infoYT=id=>{const v=yt?.getVideoData?.()||{};return v.title&&(v.video_id?v.video_id===id:(yt.getVideoUrl?.()||'').includes(id))?v:null};
async function datosVideo(id){
  const delVideo=(async()=>{for(let i=0;i<30;i++){const v=infoYT(id);if(v)return{titulo:v.title,canal:v.author||''};await esperar(100)}throw Error('sin título')})();
  const de=async u=>{const j=await pedir(u,{espera:6000});if(!j.title)throw Error('sin título');return{titulo:j.title,canal:j.author_name||''}};
  const v=encodeURIComponent('https://www.youtube.com/watch?v='+id);
  return Promise.any([delVideo,de('https://noembed.com/embed?url='+v),de('https://www.youtube.com/oembed?format=json&url='+v)]).catch(()=>null);
}
async function duracion(id){for(let i=0;i<22;i++){if(infoYT(id)){const d=yt.getDuration?.()||0;if(d>0)return d}await esperar(100)}return 0}
const tocaTu=()=>{if(!sonando&&!anuncio&&C.id)estado('Toca reproducir en el video para empezar')};
const FALLOS={2:'Ese link de YouTube no es válido.',5:'YouTube no pudo reproducir este video en el navegador.',100:'Ese video ya no existe o es privado.',101:'El dueño de este video no deja reproducirlo fuera de YouTube.',153:'YouTube no reconoce esta página. Ábrela desde su link de internet, no como archivo.'};
function falloVideo(c){
  errorVideo=true;ponerSonando(false);quiere=false;const q=[C.artista||an?.hip[0]?.a,C.cancion||an?.hip[0]?.c].filter(Boolean).join(' ')||C.titulo;
  avisar((FALLOS[c===150?101:c]||'YouTube no pudo abrir este video.')+(c===101||c===150?' Suele pasar con videoclips oficiales: busca otra subida de la misma canción, por ejemplo la que dice «audio» o «letra», y pega ese link.':''),
    ...(q?[enlace('Buscar otra en YouTube',enYouTube(q+' audio'))]:[]));
}
function ponerSonando(v){
  sonando=v;panel.classList.toggle('suena',v||demo);if(cabina)cabina.suena=v||demo;$('playI').setAttribute('d',v?'M7 5h4v14H7zM13 5h4v14h-4z':'M8 5l11 7-11 7z');$('play').setAttribute('aria-label',v?'Pausar':'Reproducir');
  if(v&&!cuadroId)cuadroId=requestAnimationFrame(bucle);
}
function cambio(e){
  if(!C.id)return;
  if(e===1){if(errorVideo){errorVideo=false;avisar('')}if(!dur){dur=yt.getDuration?.()||0;alSaberDuracion()}if(anuncio){anuncio=false;ponTipo()}ponerSonando(true);act=-2;recordar();colorear(ahora())}
  else if(e===0){ponerSonando(false);if(marcando)finMarcar();else siguiente()}
  else if(e===2||e===3){ponerSonando(false);pintar(ahora())}
}
/* reloj suave: YouTube informa la hora a saltos */
const reloj={t:0,p:0};
function ahora(){
  const p=performance.now();if(demo)return(p/1000)%13.4;if(anuncio&&!sonando)return reloj.t; // en un anuncio, YouTube da la hora del anuncio
  const v=yt?.getCurrentTime?.()||0;
  if(!sonando){reloj.t=v;reloj.p=p;return v}
  const pred=reloj.t+(p-reloj.p)/1000*vel,er=v-pred;
  reloj.t=Math.abs(er)>.45?v:pred+er*(er>0?.35:.012);reloj.p=p;return reloj.t;
}
const ir=t=>{if(!yt||!C.id)return;t=entre(t,0,dur||1e5);yt.seekTo(t,true);reloj.t=t;reloj.p=performance.now();act=-2;if(!sonando)pintar(t)};
// anuncio antes del video: el reproductor sigue "sin empezar", pero su hora avanza
let anuncio=false,horaAnt=0;const AVISO_AN='YouTube está pasando un anuncio. La canción empieza cuando termine.';
setInterval(()=>{
  if(!yt||!C.id||sonando)return;const t=yt.getCurrentTime?.()||0,corre=t>horaAnt+.2;horaAnt=t;
  if(yt.getPlayerState?.()===-1&&(corre||anuncio)){anuncio=true;estado(AVISO_AN)}
},900);
const alternar=()=>{if(!yt||!C.id)return;sonando?yt.pauseVideo():yt.playVideo()};
function ponVel(v){vel=v;if(cabina)cabina.vel=v;$('vel').value=String(v);panel.style.setProperty('--vuelta',(1.8/v).toFixed(2)+'s')}

/* ---------- letra: buscar ---------- */
const LR='https://lrclib.net/api',CAB={'Lrclib-Client':'Karaoke web (https://github.com/Andy-Donato-Mendoza-Flores)'};
async function lr(ruta){
  for(let i=0;;i++)try{return await pedir(LR+ruta,{cab:CAB,espera:12000})}catch(e){if(i<2&&(e.estado===503||e.estado===429)){await esperar(1100*(i+1));continue}throw e}
}
const ficha=x=>({id:x.id,...R.limpiar(x.trackName||x.name,x.artistName),album:x.albumName||'',dur:x.duration||0,instrumental:!!x.instrumental,palabra:!!x.hasWordSync,linea:x.hasSyncedLyrics??!!x.syncedLyrics,simple:x.hasPlainLyrics??!!x.plainLyrics});
async function consultar(p){
  const q=new URLSearchParams(p);
  try{return(await lr('/v2/search?'+q)).map(ficha)}catch(e){if(e.estado!==404)throw e;return(await lr('/search?'+q)).map(ficha)}
}
async function buscarLetra(){
  let xs=[],error=null;const prueba=async p=>{try{xs.push(...await consultar(p))}catch(e){error=e}return R.ordenar(xs,an,dur)};
  let o=[];
  for(const h of an.hip.slice(0,3)){
    o=await prueba(h.a?{track_name:base(h.c),artist_name:h.a}:{track_name:base(h.c)});
    if(o[0]?.p>=.88)break;
  }
  if(!(o[0]?.p>=.74))o=await prueba({q:[an.hip[0].a,base(an.hip[0].c)].filter(Boolean).join(' ')});
  if(!(o[0]?.p>=.6))o=await prueba({q:an.texto});
  if(!o.length&&error)throw error;
  return o;
}
async function traerLetra(id){
  const j=await lr('/get/'+id);let r=null;
  if(j.hasWordSync&&j.lyricsfile&&window.jsyaml)try{r=R.leerArchivo(window.jsyaml.load(j.lyricsfile));if(!r.lineas.length)r=null}catch(e){console.warn(e)}
  if(!r&&j.syncedLyrics){r=R.leerLRC(j.syncedLyrics);if(!r.lineas.length)r=null}
  if(r)return{lineas:r.lineas,tipo:r.porPalabra?'palabra':'linea',j};
  if(j.plainLyrics)return{lineas:R.sinTiempos(j.plainLyrics,dur),tipo:'aprox',texto:j.plainLyrics,j};
  return{lineas:[],tipo:j.instrumental?'instrumental':'',j};
}
const TIPOS={palabra:'Palabra por palabra',linea:'Línea por línea',aprox:'Letra aproximada, sin tiempos',mia:'Letra con tus tiempos'};

/* ---------- cantar ---------- */
async function cantar(id,o={}){
  const mio=++turno,vale=()=>mio===turno,ya=hist.find(h=>h.id===id);
  demo=false;marcando=null;errorVideo=anuncio=false;horaAnt=reloj.t=0;$('marcar').hidden=true;$('ventana').hidden=false;if(innerWidth<720)document.querySelector('.arte').scrollIntoView({behavior:'smooth',block:'start'});quiere=o.sonar!==false;errorLink('');
  C={id,titulo:'',canal:'',cancion:ya?.cancion||'',artista:ya?.artista||'',lid:null,cands:[]};an=null;dur=0;off=o.off??ya?.off??0;ponerSonando(false);
  lineas=[];tipo='';pintarLetra();pintarDesfase();ondas();avisar('');limpiarFicha();
  $('play').disabled=$('barrido').disabled=$('compartir').disabled=false;
  nombre(C.cancion||'Abriendo el video…',C.artista);estado('Abriendo el video…');caratula(miniatura(id));sacarColores(id);
  history.replaceState(null,'','#v='+id);
  if(location.protocol==='file:'){avisar('YouTube no funciona si abres esta página como archivo. Ábrela desde su link de internet.');return}
  try{await abrir(id)}catch{if(vale())avisar('No se pudo cargar YouTube. Revisa tu conexión, o si tienes un bloqueador de anuncios, desactívalo para esta página.',boton('Reintentar',()=>cantar(id,o),'b principal'));return}
  if(!vale())return;
  const[d,s]=await Promise.all([datosVideo(id),duracion(id)]);if(!vale())return;
  if(!dur)dur=s;$('total').textContent=mmss(dur);$('barrido').max=dur||1;
  C.titulo=d?.titulo||C.cancion;C.canal=d?.canal||'';an=R.analizar(C.titulo||'canción',C.canal);
  if(!C.cancion)nombre(an.hip[0].c,an.hip[0].a||C.canal);
  estado('Buscando la letra…');
  const propia=leer('letra-'+id,null),trabajo=(async()=>{
    if(propia&&!o.lid){const r=R.leerLRC(propia);usar({lineas:r.lineas,tipo:'mia'},{cancion:ya?.cancion||an.hip[0].c,artista:ya?.artista||an.hip[0].a});return}
    const fijo=o.lid||ya?.lid;if(fijo)try{const r=await traerLetra(fijo);if(vale()&&r.lineas.length){usar(r,ficha(r.j));return}}catch{}
    let xs;try{xs=await buscarLetra()}catch{if(vale())sinLetra('No se pudo consultar la base de letras.');return}
    if(vale())await elegir(xs,vale);
  })();
  await Promise.race([trabajo,esperar(8000)]);
  if(vale()&&quiere)yt.playVideo?.();
  await trabajo;
}
async function elegir(xs,vale){
  C.cands=xs;const m=xs[0];
  if(!m||m.p<.5)return sinLetra('No encontré la letra de esta canción.');
  if(m.instrumental&&!m.linea&&!m.simple){nombre(m.cancion,m.artista);C.cancion=m.cancion;C.artista=m.artista;contar();return sinLetra('Esta canción figura como instrumental: no tiene letra.')}
  try{const r=await traerLetra(m.id);if(!vale())return;if(!r.lineas.length)return sinLetra('Encontré la canción, pero nadie ha subido su letra.',m);usar(r,m)}
  catch{if(vale())sinLetra('No se pudo descargar la letra.',m)}
}
function usar(r,x){
  lineas=r.lineas;tipo=r.tipo;C.lid=x.id||null;C.texto=r.texto||'';
  if(x.cancion){C.cancion=x.cancion;C.artista=x.artista||C.artista;C.conLetra=x.con||[]}
  nombre(C.cancion,C.artista);if(!errorVideo)avisar('');pintarLetra();ondas();act=-2;pintar(ahora());recordar();contar();
  ponTipo();
}
const ponTipo=()=>estado(anuncio&&!sonando?AVISO_AN:tipo==='aprox'?'Esta letra no trae tiempos: va aproximada. Con «Cambiar letra» puedes marcarlos.':TIPOS[tipo]||'');
function sinLetra(t,x){
  lineas=[];tipo='';pintarLetra();ondas();estado('');
  if(x){C.cancion=x.cancion;C.artista=x.artista;nombre(x.cancion,x.artista)}
  if(!errorVideo)avisar(t+' El video sigue sonando.',boton('Buscar con otro nombre',()=>abrirCambio(),'b principal'),boton('Pegar la letra',()=>abrirCambio(true)));contar();
}
function alSaberDuracion(){ // si la duración llegó tarde, se vuelve a elegir la versión
  $('total').textContent=mmss(dur);$('barrido').max=dur||1;ondas();
  if(!C.cands.length||!an)return;const o=R.ordenar(C.cands,an,dur),m=o[0],mio=turno;C.cands=o;
  if(m&&m.id!==C.lid&&m.p>(o.find(x=>x.id===C.lid)?.p||0)+.04)traerLetra(m.id).then(r=>{if(mio===turno&&r.lineas.length)usar(r,m)}).catch(()=>{});
}
function siguiente(){const s=cola.shift();if(!s){estado('Fin de la canción');colorOriginal();return}guardar('cola',cola);listas();cantar(s.id)}

/* ---------- pintar la letra ---------- */
function pintarLetra(){
  $('versos').replaceChildren(...lineas.map((l,i)=>l.li=nodo('li',{onclick:()=>ir(l.t+off)},...l.ps.flatMap(p=>[p.el=nodo('span',{textContent:p.w}),' ']))));
  $('toda').replaceChildren(...lineas.map((l,i)=>l.fila=nodo('li',{className:l.aire||i&&l.t-lineas[i-1].e>5?'aire':''},nodo('button',{type:'button',textContent:l.texto,onclick:()=>ir(l.t+off-.15)}))));
  $('letraV').hidden=!!lineas.length;foco=-1;act=-2;$('pausa').hidden=true;$('verso').classList.remove('espera');
}
let golpe=-1;const llenar=(l,v)=>l.ps.forEach(p=>{if(p.v!==v){p.v=v;p.el?.style.setProperty('--p',v)}});
function recolocar(){const l=lineas[foco],v=$('ventana');if(l?.li)$('versos').style.transform=`translateY(${Math.round(v.clientHeight*.44-l.li.offsetTop-l.li.offsetHeight/2)}px)`}
let libre=0;$('rolloLetra').addEventListener('wheel',()=>libre=Date.now(),{passive:true});$('rolloLetra').addEventListener('touchmove',()=>libre=Date.now(),{passive:true});
function enfocar(i){
  if(i===foco)return;foco=i;
  lineas.forEach((l,k)=>{l.li.className=k===i?'foco':k<i?'pasada':'';if(l.fila.classList.contains('foco')!==(k===i))l.fila.classList.toggle('foco',k===i)});
  recolocar();const f=lineas[i]?.fila,r=$('rolloLetra');if(f&&Date.now()-libre>4000&&r.scrollHeight>r.clientHeight)r.scrollTo({top:f.offsetTop-r.offsetTop-r.clientHeight*.4,behavior:'smooth'});
}
function pintar(t){
  if(!demo){$('hora').textContent=mmss(t);if(dur){$('ondas').style.setProperty('--x',entre(t/dur,0,1));if(document.activeElement!==$('barrido')||sonando)$('barrido').value=t;if(cabina)cabina.avance=entre(t/dur,0,1);if(sonando)colorear(t)}}else if(cabina)cabina.avance=t/13.4;
  if(!lineas.length)return;const x=t-off;
  let i=act>=0&&lineas[act]&&lineas[act].t<=x?act:-1;while(i+1<lineas.length&&lineas[i+1].t<=x)i++;
  if(i!==act){lineas.forEach((l,k)=>{if(k<i)llenar(l,106);else if(k>i)llenar(l,-6)});act=i;
    if(tipo&&tipo!=='aprox'&&!demo&&!marcando)estado(i<0?TIPOS[tipo]:`${TIPOS[tipo]} · ${i+1} de ${lineas.length}`)}
  const L=lineas[i],N=lineas[i+1];
  if(L&&cabina&&(sonando||demo)){let k=-1;while(k+1<L.ps.length&&L.ps[k+1].t<=x)k++;const m=i*1000+k;if(m!==golpe&&k>=0)cabina.latido(.45+.13*Math.min(4,L.ps[k].n));golpe=m}
  if(L)for(const p of L.ps){const v=x<=p.t?-6:x>=p.e?106:Math.round(R.avance(p,x)*1060-0)/10;if(p.v!==v){p.v=v;p.el.style.setProperty('--p',v)}}
  // pausas largas: se adelanta la línea que viene y se cuenta 3, 2, 1
  const desde=L?L.e:0,falta=N?N.t-x:0,larga=N&&N.t-desde>4&&(!L||x>L.e+1);
  enfocar(entre(larga?i+1:i,0,lineas.length-1));
  const ver=!!larga&&falta>0&&sonando&&!demo&&!marcando;if($('pausa').hidden===ver){$('pausa').hidden=!ver;$('verso').classList.toggle('espera',ver)}
  if(ver){const n=Math.ceil(falta/vel);$('pausaT').textContent=n>3?`${i<0?'Empieza':'Instrumental'}, entras en ${n} s`:'Prepárate';[...$('pausa').querySelectorAll('i')].forEach((e,k)=>{e.hidden=n>3;e.className=k<n?'si':''})}
}
function bucle(){cuadroId=0;pintar(ahora());if(sonando||demo)cuadroId=requestAnimationFrame(bucle)}

/* mapa: sílabas por segundo a lo largo de la canción */
function ondas(){
  const o=$('ondas');if(!lineas.length||!dur||demo){o.style.removeProperty('--m');return}
  const N=entre(Math.round(o.clientWidth/6),40,220),paso=dur/N,h=new Float64Array(N);
  for(const l of lineas)for(const p of l.ps){const a=p.t+off,b=Math.max(p.e+off,a+.05);for(let k=Math.max(0,Math.floor(a/paso));k<N&&k*paso<b;k++)h[k]+=p.n*Math.max(0,Math.min(b,(k+1)*paso)-Math.max(a,k*paso))/(b-a)/paso}
  const tope=[...h].filter(Boolean).sort((a,b)=>a-b);const M=tope[Math.floor(tope.length*.94)]||1;
  const d=[...h].map((v,k)=>{const y=v?18+82*Math.min(1,v/M):5;return`M${k+.2} ${50-y/2}h.6v${y}h-.6z`}).join('');
  o.style.setProperty('--m',`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} 100" preserveAspectRatio="none"><path d="${d}"/></svg>`)}") 0 0/100% 100% no-repeat`);
}

/* ---------- sincronía ---------- */
function pintarDesfase(){$('desfase').textContent=(off>0?'+':off<0?'−':'')+Math.abs(off).toFixed(1).replace('.',',')+' s'}
function mover(v){off=Math.round(entre(v,-60,60)*20)/20;pintarDesfase();act=-2;ondas();pintar(ahora());recordar()}
$('antes').onclick=()=>mover(off-.1);$('despues').onclick=()=>mover(off+.1);
$('entrada').onclick=()=>{
  if(!lineas.length||demo)return;const t=ahora(),x=t-off,c=[foco,foco+1,act].filter(k=>lineas[k]);
  const k=c.reduce((a,b)=>Math.abs(lineas[b].t-x)<Math.abs(lineas[a].t-x)?b:a);mover(t-.12-lineas[k].t);
};

/* ---------- marcar tiempos a mano ---------- */
function marcar(){
  const texto=C.texto||lineas.map(l=>l.texto).join('\n');if(!texto||!yt)return;
  lineas=R.sinTiempos(texto,dur);marcando={i:0,ts:[]};off=0;pintarDesfase();lineas.forEach(l=>{l.t=1e6;l.e=1e6;l.ps.forEach(p=>p.t=p.e=1e6)});
  avisar('');pintarLetra();enfocar(0);$('ventana').hidden=true;$('marcar').hidden=false;estado('Toca el botón o la barra espaciadora justo cuando empiece cada línea');rotulo();ir(0);yt.playVideo();$('toque').focus();
}
const rotulo=()=>{$('toque').textContent=lineas[marcando.i]?.texto||'Listo';$('toqueSig').textContent=lineas[marcando.i+1]?`Después: ${lineas[marcando.i+1].texto}`:'Es la última línea';$('toqueAtras').disabled=!marcando.i};
function toque(){
  if(!marcando||!lineas[marcando.i])return;const t=Math.max(ahora()-.12,(marcando.ts.at(-1)??-.06)+.06),l=lineas[marcando.i];marcando.ts.push(t);l.t=t;let q=0;const s=l.n*.3+.3;l.ps.forEach(p=>{p.t=t+s*q/l.n;q+=p.n;p.e=t+s*q/l.n});l.e=t+s;act=-2;marcando.i++;rotulo();if(marcando.i>=lineas.length)finMarcar();
}
function finMarcar(){
  const m=marcando;marcando=null;$('marcar').hidden=true;$('ventana').hidden=false;if(!m)return;if(!m.ts.length){estado('No marcaste ninguna línea');if(C.lid)traerLetra(C.lid).then(r=>usar(r,C)).catch(()=>{});return}
  const resto=lineas.length-m.ts.length,ult=m.ts.at(-1),paso=Math.min(5,Math.max(1,((dur||ult+60)-ult-2)/(resto+1)));lineas.forEach((l,i)=>l.t=m.ts[i]??ult+paso*(i-m.ts.length+1));
  const lrc=R.aLRC(lineas);guardar('letra-'+C.id,lrc);const r=R.leerLRC(lrc);usar({lineas:r.lineas,tipo:'mia'},{cancion:C.cancion,artista:C.artista});
}
$('toque').onpointerdown=e=>{e.preventDefault();toque()};$('toqueFin').onclick=finMarcar;
$('toqueAtras').onclick=()=>{if(!marcando?.i)return;marcando.i--;const t=marcando.ts.pop(),l=lineas[marcando.i];l.t=l.e=1e6;l.ps.forEach(p=>p.t=p.e=1e6);rotulo();ir(Math.max(0,t-3))};

/* ---------- disco, historia y cantantes ---------- */
const miniatura=(id,g)=>`https://i.ytimg.com/vi/${id}/${g?'hq720':'mqdefault'}.jpg`;
const imagen=u=>new Promise((ok,no)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>i.naturalWidth>122?ok(u):no();i.onerror=no;i.src=u;setTimeout(no,12000)});
let caratulaDe='';const caratula=u=>{const mio=turno;return imagen(u).then(()=>{if(mio!==turno)return;const nueva=`url("${encodeURI(decodeURI(u))}")`;for(const e of[$('funda'),$('etiqueta')])e.style.backgroundImage=caratulaDe?`${nueva},${caratulaDe}`:nueva;caratulaDe=nueva;sucia=true;return cabina?.tapa(u)})};
const retrato=u=>{const mio=turno;return imagen(u).then(()=>{if(mio===turno){sucia=true;return cabina?.foto(u)}})};
function nombre(c,a){$('titulo').textContent=c;$('artista').textContent=(a||'').replace(/\s*;\s*/g,', ');document.title=C.id&&c?`${c} · Karaoke`:'Karaoke'}
const vacio=t=>nodo('p',{className:'vacio',textContent:t});
function limpiarFicha(){
  $('album').textContent='';cabina?.foto(null)?.catch?.(()=>{});$('pestanas').replaceChildren();
  $('historia').replaceChildren(vacio('Buscando la historia…'));$('voces').replaceChildren();$('vocesV').hidden=false;$('vocesV').textContent='Buscando a los cantantes…';
}
const CAMPOS={prop:'extracts|description|pageimages|pageprops|info',exintro:'1',explaintext:'1',exlimit:'max',piprop:'thumbnail',pithumbsize:'640',pilimit:'max',ppprop:'wikibase_item|disambiguation',inprop:'url',redirects:'1'};
const wiki=async(l,p)=>{const j=await pedir(`https://${l}.wikipedia.org/w/api.php?`+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...CAMPOS,...p}));return(j.query?.pages||[]).sort((a,b)=>(a.index||0)-(b.index||0))};
const wd=async(ids,props)=>(await pedir('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:ids.join('|'),props,languages:'es|en',languagefallback:'1',sitefilter:'eswiki|enwiki',format:'json',origin:'*'}),{espera:15000})).entities||{};
const CANTA=/\b(cancion|sencillo|tema|single|balada|bolero|vals|salsa|cumbia|huayno|villancico|himno|song|track)\b/,OBRA=/\b(album|pelicula|film|serie|novela|libro|disco)\b/;
const OFICIO=/\b(cantantes?|cantautora?|music[oa]s?|banda|grupo|agrupacion|duo|trio|orquesta|conjunto|raper[oa]|compositora?|interprete|dj|vocalista|guitarrista|productor musical|singer|band|musician|rapper|songwriter|group|orchestra)\b/;
const cabeza=(p,n)=>plano((p.description||'')+' '+(p.extract||'').slice(0,n));
const oracion=t=>t.charAt(0).toUpperCase()+t.slice(1).toLowerCase(),titular=t=>t.toLowerCase().replace(/(^|\s)\p{L}/gu,m=>m.toUpperCase());
// parte de una página bajo un subtítulo ("Vivir mi vida" dentro de "C'est la vie")
async function seccion(l,titulo,sub){
  const j=await pedir(`https://${l}.wikipedia.org/w/api.php?`+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',prop:'extracts',explaintext:'1',exsectionformat:'wiki',titles:titulo}));
  const t=j.query?.pages?.[0]?.extract||'',k=plano(sub);let hay=false,niv=0;const v=[];
  for(const f of t.split('\n')){const m=f.match(/^(=+)\s*(.+?)\s*\1$/);if(m){if(hay&&m[1].length<=niv)break;if(!hay&&plano(m[2])===k){hay=true;niv=m[1].length}continue}if(hay&&f.trim())v.push(f.trim())}
  return v.join('\n');
}
async function historiaCancion(c,a){
  const quien=primero(a),b=base(c);
  for(const l of['es','en']){
    const es=l==='es',nombres=[...new Set([oracion(b),b,titular(b)])],sufijos=es?['',' (canción)',` (canción de ${quien})`]:['',' (song)',` (${quien} song)`];
    const j=await pedir(`https://${l}.wikipedia.org/w/api.php?`+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...CAMPOS,titles:nombres.flatMap(n=>sufijos.map(s=>n+s)).slice(0,20).join('|')})).catch(()=>null);
    const ps=(j?.query?.pages||[]).filter(p=>!p.missing&&p.extract&&p.pageprops?.disambiguation==null),red=j?.query?.redirects||[];
    const suena=p=>{const d=plano(p.description),t=cabeza(p,420);return CANTA.test(t)&&!(OBRA.test(d)&&!CANTA.test(d))};
    // 1) la página de la canción  2) una versión, contada dentro de la canción original
    const propia=ps.find(p=>suena(p)&&contiene(quien,cabeza(p,1500))>=.6);if(propia)return{...propia,l};
    for(const r of red){const p=ps.find(p=>p.title===r.to);if(!p||!suena(p))continue;const s=r.tofragment?await seccion(l,p.title,r.tofragment).catch(()=>''):'';
      if(s&&contiene(quien,s.slice(0,1500))>=.6)return{...p,l,version:true,title:`${r.from}, versión de ${base(p.title)}`,extract:s+'\n'+p.extract,fullurl:p.fullurl+'#'+encodeURIComponent(r.tofragment.replace(/ /g,'_'))}}
    const hallada=(await wiki(l,{generator:'search',gsrsearch:`${c} ${quien} ${es?'canción':'song'}`,gsrlimit:'8'}).catch(()=>[])).find(p=>p.extract&&p.pageprops?.disambiguation==null&&simil(base(p.title),b)>=.8&&suena(p)&&contiene(quien,cabeza(p,420))>=.6);
    if(hallada)return{...hallada,l};
  }
}
const PRIMERO=/\s*(?:;|,|&|\/|\bfeat\b|\bft\b)\.?\s*/i,primero=a=>a.split(PRIMERO)[0].trim()||a;
const paginas=new Map();
function paginaArtista(n,c=''){const k=plano(n)+'|'+plano(c);if(!paginas.has(k))paginas.set(k,buscarArtista(n,c).catch(e=>{paginas.delete(k);throw e}));return paginas.get(k)}
async function buscarArtista(n,c){
  const mismo=p=>!p.missing&&p.extract&&p.pageprops?.disambiguation==null&&simil(base(p.title),n)>=.66&&!/^(?:\w+ )?(?:album|disco|cancion|sencillo|pelicula|serie|novela|gira|song|single|film)\b/.test(plano(p.description)),vale=p=>mismo(p)&&OFICIO.test(cabeza(p,320));
  for(const l of['es','en']){
    const busca=t=>wiki(l,{generator:'search',gsrsearch:t,gsrlimit:'6'}).catch(()=>[]);
    // si hay varias personas con ese nombre, vale la del artículo que menciona esta canción
    const p=(await wiki(l,{titles:n}).catch(()=>[])).find(vale)||(c&&(await busca(`"${n}" "${c}"`)).find(mismo))||(await busca(`${n} ${l==='es'?'cantante músico banda':'singer band'}`)).find(vale);
    if(p)return{...p,l};
  }
}
const valores=(e,p)=>(e?.claims?.[p]||[]).filter(c=>c.rank!=='deprecated'&&c.mainsnak?.datavalue).map(c=>({v:c.mainsnak.datavalue.value,c}));
const ids=(e,p)=>valores(e,p).map(x=>x.v.id),anio=q=>{const t=q?.[0]?.datavalue?.value?.time;return t?+t.slice(1,5)||null:null};
const deCommons=f=>f?`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=250`:'';
const VOZ=['Q177220','Q2643890','Q488205','Q2252262'];
async function integrantes(q){
  const e=(await wd([q],'claims'))[q],foto=deCommons(valores(e,'P18')[0]?.v);if(ids(e,'P31').includes('Q5'))return{foto,gente:[]};
  const lapso=c=>({desde:anio(c?.qualifiers?.P580),fin:anio(c?.qualifiers?.P582),ex:!!c?.qualifiers?.P582});
  let m=valores(e,'P527').map(({v,c})=>({q:v.id,...lapso(c)}));const lista=m.length>0;
  if(!lista){const j=await pedir('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'query',list:'search',srsearch:'haswbstatement:P463='+q,srlimit:'14',format:'json',origin:'*'}));m=(j.query?.search||[]).map(s=>({q:s.title}))}
  m=m.filter((x,i,a)=>x.q&&a.findIndex(y=>y.q===x.q)===i).slice(0,14);if(!m.length)return{foto,gente:[]};
  const E=await wd(m.map(x=>x.q),'labels|descriptions|claims|sitelinks');
  // si el grupo no los lista, el dato está en la ficha de cada persona, con sus fechas; sin fechas no se afirma que siga en el grupo
  if(!lista)m=m.map(x=>{const l=lapso(valores(E[x.q],'P463').find(y=>y.v.id===q)?.c);return{...x,...l,ex:l.ex||!l.desde}});
  return{foto,gente:m.map(x=>{const e=E[x.q],s=e?.sitelinks,w=s?.eswiki||s?.enwiki;return{...x,humano:ids(e,'P31').includes('Q5'),n:e?.labels?.es?.value||e?.labels?.en?.value,d:e?.descriptions?.es?.value||e?.descriptions?.en?.value||'',
    foto:deCommons(valores(e,'P18')[0]?.v),voz:ids(e,'P106').some(i=>VOZ.includes(i))||ids(e,'P1303').includes('Q17172850'),u:w?`https://${s.eswiki?'es':'en'}.wikipedia.org/wiki/${encodeURIComponent(w.title.replace(/ /g,'_'))}`:''}})
    .filter(x=>x.humano&&x.n).sort((a,b)=>(a.ex-b.ex||0)||(b.voz-a.voz)||((b.fin||0)-(a.fin||0))).slice(0,8)};
}
const enGrupo=x=>x.fin?x.desde===x.fin?`En el grupo en ${x.fin}`:x.desde?`En el grupo de ${x.desde} a ${x.fin}`:`En el grupo hasta ${x.fin}`:x.desde?`En el grupo desde ${x.desde}`:'';
// la descripción corta de Wikipedia; si no menciona la música y la primera oración sí («es un actor y cantante…»), se usa esa
const frase=(p,n=110)=>{const d=p.description||'',m=(p.extract||'').slice(0,400).match(/\)?\s(?:es|fue)\s+(?:un|una)\s+([^.\n]{8,120})\./);if(m&&!OFICIO.test(plano(d))&&OFICIO.test(plano(m[1])))return m[1][0].toUpperCase()+m[1].slice(1);return d?d[0].toUpperCase()+d.slice(1):(p.extract||'').split('. ')[0].slice(0,n)};
const parrafos=(p,max=2200)=>{let q=0;return(p.extract||'').split(/\n+/).map(s=>s.trim()).filter(s=>s&&(q+=s.length)<max+s.length)};
/* disco de la canción: el campo «álbum» de su artículo en Wikipedia y, si no lo trae, «parte de» en Wikidata.
   El año es siempre el del disco que se nombra; sin disco, el de la canción. La carátula sale de su identificador en MusicBrainz. */
const anioDe=e=>valores(e,'P577').map(x=>+x.v.time.slice(1,5)).filter(Boolean).sort((a,b)=>a-b)[0]||'';
const tapaDe=e=>{const id=valores(e,'P436')[0]?.v;return id?frente(id):''},frente=id=>`https://coverartarchive.org/release-group/${id}/front-500`;
const esDisco=x=>!!x&&(/\b(album|disco|ep|banda sonora|soundtrack|recopilatorio)\b/.test(plano((x.descriptions?.es?.value||'')+' '+(x.descriptions?.en?.value||'')))||ids(x,'P31').some(t=>/^Q(482994|208569|169930|209939|222910|4176708)$/.test(t)));
async function datoDisco(p,a){
  const quien=primero(a),q=p.version?'':p.pageprops?.wikibase_item||'';
  const pide=o=>pedir(`https://${p.l}.wikipedia.org/w/api.php?`+new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',redirects:'1',...o}),{espera:12000}).then(j=>j.query?.pages?.[0]);
  const[w,e]=await Promise.all([pide({prop:'revisions',rvprop:'content',rvslots:'main',pageids:p.pageid,...(p.version?{}:{rvsection:'0'})}).then(x=>x?.revisions?.[0]?.slots?.main?.content||'').catch(()=>''),q?wd([q],'claims').then(x=>x[q]).catch(()=>null):null]);
  const x=albumDe(w,quien,p.version),d=x?.t?(await pide({prop:'pageprops',ppprop:'wikibase_item',titles:x.t}).catch(()=>null))?.pageprops?.wikibase_item:x?'':ids(e,'P361')[0];
  const i=d?(await wd([d],'labels|descriptions|claims').catch(()=>({})))[d]:null,ok=esDisco(i),n=x?.n||(ok?i.labels?.es?.value||i.labels?.en?.value||'':'');
  return n?{n,a:ok?anioDe(i):'',u:(ok&&tapaDe(i))||tapaDe(e)}:e?{n:'',a:anioDe(e),u:tapaDe(e)}:null;
}
/* quiénes cantan: el artista principal, los invitados del título y los que la base de letras acredita en la misma grabación */
const FUERTE=/\s*(?:;|,|\/|\(|\)|\[|\]|\bfeat(?:uring)?\b\.?|\bft\b\.?)\s*/i,DEBIL=/\s*(?:&|\+|\bx\b|\by\b|\be\b|\band\b|\bcon\b)\s+/i;
function acreditados(c,a){
  const yo=C.cands.find(x=>x.id===C.lid),d=yo?.dur||dur,p=primero(a);
  const xs=(C.cands.length?C.cands:C.creditos||[]).filter(x=>x.dur&&Math.abs(x.dur-d)<=4&&simil(base(x.cancion),c)>=.9&&!/\b(remix|cover|karaoke)\b/i.test(x.cancion)&&contiene(p,x.artista)>=.99);
  return[...new Set([...(C.conLetra||[]),...xs.flatMap(x=>[...x.con,x.artista])])].filter(Boolean);
}
async function nombresDe(c,a,inv,todo){
  const xs=todo?[a]:[],es=(m,n)=>simil(m,n)>=.66,pon=n=>{n=n.replace(/^[\s"'.-]+|[\s"'.-]+$/g,'');if(n.length>1&&n.length<50&&!xs.some(m=>es(m,n))&&!(todo&&contiene(n,a)>=.99))xs.push(n)};
  for(const s of[...(todo?[]:[a]),...inv,...acreditados(c,a)])for(const t of s.split(FUERTE).map(t=>t.trim()).filter(t=>t.length>1)){
    if(!DEBIL.test(t)||xs.some(m=>es(m,t))){pon(t);continue}
    // «Jesse & Joy» es un solo artista; «Zambo Cavero y Óscar Avilés», dos
    if(await paginaArtista(t).catch(()=>null))pon(t);else t.split(DEBIL).forEach(pon);
  }
  return xs.slice(0,6);
}
async function armarFicha(c,a,inv,seguro){
  const r={hist:[],voces:[],fotos:[],con:[],sin:[]};
  const[cancion,todo]=await Promise.all([historiaCancion(c,a).catch(()=>null),a?paginaArtista(a,c).catch(()=>null):null]);
  if(cancion)r.hist.push({k:'La canción',t:cancion.title,p:parrafos(cancion),u:cancion.fullurl,l:cancion.l});
  const dato=cancion?datoDisco(cancion,a).catch(()=>null):null;
  // el nombre completo puede ser una banda ("Simon & Garfunkel"); si no, se separan los artistas
  const nombres=a?await nombresDe(c,a,inv,todo):inv,gente=await Promise.all(nombres.map((n,i)=>i||!todo?paginaArtista(n,c).catch(()=>null):todo));
  const bonito=n=>n===n.toUpperCase()||n===n.toLowerCase()?titular(n):n,hechas=new Set();let cuantos=0,faltan=0;
  for(let i=0;i<nombres.length;i++){
    const n=nombres[i],g=gente[i],principal=contiene(n,a)>=.99,k=g&&g.l+g.pageid;if(g?hechas.has(k):principal&&!seguro)continue;
    hechas.add(k);cuantos++;const visto=g?base(g.title):bonito(n);if(!principal)r.con.push(visto);
    if(!g){faltan++;r.sin.push(visto);r.voces.push({n:visto,d:principal?'Artista de esta canción':'Participa en esta canción',foto:'',u:''});continue}
    const q=g.pageprops?.wikibase_item,w=q?await integrantes(q).catch(()=>null):null,foto=g.thumbnail?.source||w?.foto||'';
    r.voces.push({n:visto,d:frase(g),foto,u:g.fullurl});foto?r.fotos.push(foto):faltan++;
    if(w?.gente.length)r.voces.push(...w.gente.map((x,i,t)=>({n:x.n,d:[x.d?x.d[0].toUpperCase()+x.d.slice(1):'',enGrupo(x)].filter(Boolean).join('. '),foto:x.foto,u:x.u,voz:x.voz,rotulo:i&&t[i-1].ex===x.ex?'':(x.ex?'Han pasado por ':'Integrantes de ')+visto})));
    r.hist.push({k:visto,persona:true,t:g.title,p:parrafos(g),u:g.fullurl,l:g.l});
  }
  if(cuantos===1)for(const h of r.hist)if(h.persona)h.k='El artista';
  // en un dueto, si falta la foto de alguien, el holograma usa la imagen del video, donde suelen salir todos
  if(cuantos>1&&faltan)r.fotos=[];if(!r.hist.length)r.sin=[];
  r.dato=await dato;return r;
}
/* último recurso para la carátula: buscar en MusicBrainz, que a veces está saturado y pide esperar */
async function enMB(que,query,limit){
  for(let i=0;;i++)try{return await pedir(`https://musicbrainz.org/ws/2/${que}?`+new URLSearchParams({fmt:'json',limit,query}),{espera:12000})}catch(e){if(i>2)throw e;await esperar(1700*(i+1))}
}
async function discoDe(c,a,album){
  const t=s=>s.replace(/["\\]/g,' '),art=`AND artist:"${t(primero(a))}"`,otros=g=>(g['secondary-types']||[]).length,clase=g=>g['primary-type']==='Album'?0:g['primary-type']==='Single'?.4:.8;
  const da=(n,f,id)=>({n,a:/^\d{4}/.test(f)&&f<'9999'?f.slice(0,4):'',u:frente(id)});
  if(album){
    const g=((await enMB('release-group',`releasegroup:"${t(album)}" ${art}`,'10'))['release-groups']||[]).filter(g=>simil(g.title,album)>=.8).sort((x,y)=>otros(x)-otros(y)||clase(x)-clase(y))[0];
    return g?da(album,g['first-release-date']||'',g.id):null;
  }
  const xs=((await enMB('recording',`recording:"${t(base(c))}" ${art}`,'100')).recordings||[]).filter(r=>simil(base(r.title),base(c))>=.8).flatMap(r=>(r.releases||[]).map(x=>{const g=x['release-group']||{},v=(x['artist-credit']||[])[0]?.name;return{id:g.id,n:g.title||x.title,f:x.date||'9999',m:(x.status==='Official'?0:2)+(otros(g)?3:0)+(v==='Various Artists'?3:0)+clase(g)}})).filter(x=>x.id);
  const m=xs.sort((a,b)=>a.m-b.m||a.f.localeCompare(b.f))[0];return m&&m.m<2.9?da(m.n,m.f,m.id):null;
}
const lineaDisco=()=>{const t=$('album').textContent,m=t.match(/^(.*) · (\d{4})$/);return!t?'':m?`Esta canción está en el disco ${m[1]}, de ${m[2]}.`:/^\d{4}$/.test(t)?`Canción de ${t}.`:`Esta canción está en el disco ${t}.`};
function pintarFicha(r){
  const ver=k=>{const h=r.hist[k];[...$('pestanas').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===k));
    $('historia').replaceChildren(...(k?[]:[nodo('p',{className:'dato',id:'enDisco',textContent:lineaDisco(),hidden:!lineaDisco()})]),...h.p.map(t=>nodo('p',{textContent:t})),nodo('p',{className:'fuente'},'Texto de ',nodo('a',{href:h.u,target:'_blank',rel:'noopener',textContent:`Wikipedia: ${h.t}`}),`${h.l==='en'?' (en inglés)':''}, licencia CC BY-SA.`),...(r.sin?.length?[nodo('p',{className:'fuente',textContent:`De ${r.sin.join(' y ')} no encontré página en Wikipedia.`})]:[]));$('historia').scrollTop=0};
  $('pestanas').replaceChildren(...(r.hist.length>1||r.hist[0]&&!/^(La canción|El artista)$/.test(r.hist[0].k)?r.hist.map((h,i)=>nodo('button',{type:'button',className:'b',textContent:h.k,onclick:()=>ver(i)})):[]));
  r.hist.length?ver(0):$('historia').replaceChildren(vacio('No encontré en Wikipedia una página sobre esta canción ni sobre el artista.'));
  $('voces').replaceChildren(...r.voces.flatMap(v=>{
    const ini=()=>nodo('div',{className:'cara',textContent:(v.n.match(/\p{L}|\p{N}/u)||['?'])[0].toUpperCase()});
    const cara=v.foto?nodo('img',{className:'cara',src:v.foto,alt:'',loading:'lazy',onerror(){this.replaceWith(ini())}}):ini();
    const li=nodo('li',{},cara,nodo('div',{},nodo('div',{className:'quien'},v.u?nodo('a',{className:'n',href:v.u,target:'_blank',rel:'noopener',textContent:v.n}):nodo('span',{className:'n',textContent:v.n}),v.voz?nodo('span',{className:'sello',textContent:'Canta'}):null),nodo('p',{className:'d',textContent:v.d})));
    return v.rotulo?[nodo('li',{className:'grupo',textContent:v.rotulo}),li]:[li]}));
  $('vocesV').hidden=!!r.voces.length;$('vocesV').textContent='No encontré datos de quién la canta.';
  if(r.con?.length){C.con=r.con.join(', ');$('artista').textContent=[C.artista||an?.hip[0]?.a||'',C.con].filter(Boolean).join(' ft. ').replace(/\s*;\s*/g,', ');recordar()}
  galeria=r.fotos?.length?r.fotos:[miniatura(C.id,true)];cual=0;retrato(galeria[0]).catch(()=>{if(galeria[0]!==miniatura(C.id,true))retrato(miniatura(C.id,true)).catch(()=>{})});
}
// en los duetos el holograma se turna entre los cantantes
let galeria=[],cual=0;setInterval(()=>{if(galeria.length>1&&sonando&&movimiento&&!document.hidden)retrato(galeria[++cual%galeria.length]).catch(()=>{})},9000);
let contado='';
async function contar(){
  const c=base(C.cancion||an?.hip[0]?.c||''),a=C.artista||an?.hip[0]?.a||'',k=plano(c+'|'+a),mio=turno;if(!c||contado===mio+k)return;contado=mio+k;
  const ya=leer('fichas6',{})[k];
  const poner=r=>{if(mio!==turno||contado!==mio+k)return;pintarFicha(r);disco(r)};
  const disco=r=>{
    if(mio!==turno||contado!==mio+k)return;const w=r.dato||{},m=r.disco||{};
    $('album').textContent=(w.n?[w.n,w.a||m.a]:m.n?[m.n,m.a]:[w.a]).filter(Boolean).join(' · ');const u=w.u||m.u;if(u)caratula(u).catch(()=>{});
    const l=$('enDisco');if(l){l.textContent=lineaDisco();l.hidden=!l.textContent}
  };
  const guardarla=r=>{if(r.hist.length||r.disco)guardar('fichas6',Object.fromEntries(Object.entries({[k]:r,...leer('fichas6',{}),...{[k]:r}}).slice(0,25)))};
  // si MusicBrainz no respondió, "disco" queda sin definir y se vuelve a intentar la próxima vez
  const completa=async r=>{if(r.dato?.u||r.disco!==undefined||!a)return;r.disco=await discoDe(c,a,r.dato?.n).catch(()=>undefined);if(r.disco!==undefined){disco(r);guardarla(r)}};
  if(ya){poner(ya);return completa(ya)}
  // canción guardada o link compartido: no hubo búsqueda, así que se piden los créditos aparte
  if(a&&!C.cands.length){const x=await consultar({track_name:c,artist_name:primero(a)}).catch(()=>[]);if(mio!==turno||contado!==mio+k)return;C.creditos=x}
  const r=await armarFicha(c,a,an?.invitados||[],!!C.artista||!an?.hip[0]?.delCanal).catch(()=>({hist:[],voces:[],foto:''}));poner(r);guardarla(r);completa(r);
}

/* ---------- cola, historial y link ---------- */
function recordar(){
  if(!C.id||demo||!(C.cancion||C.titulo))return;const x={id:C.id,cancion:C.cancion||an?.hip[0]?.c||C.titulo,artista:C.artista||an?.hip[0]?.a||'',lid:C.lid,off,con:C.con||''};
  hist=[x,...hist.filter(h=>h.id!==x.id)].slice(0,30);guardar('hist',hist);listas();
  history.replaceState(null,'','#v='+C.id+(C.lid?'&l='+C.lid:'')+(off?'&o='+off:''));
}
function listas(){
  const fila=(x,abrir,quitar)=>nodo('li',{},nodo('button',{type:'button',className:'abrir',onclick:abrir},nodo('img',{src:miniatura(x.id),alt:'',loading:'lazy'}),nodo('span',{},nodo('b',{textContent:x.cancion||'Video de YouTube'}),nodo('small',{textContent:[(x.artista||'').replace(/\s*;\s*/g,', '),x.con].filter(Boolean).join(' ft. ')}))),nodo('button',{type:'button',className:'quitar',textContent:'×','aria-label':'Quitar '+(x.cancion||'video'),onclick:quitar}));
  $('cola').replaceChildren(...cola.map((x,i)=>fila(x,()=>{cola.splice(i,1);guardar('cola',cola);listas();cantar(x.id)},()=>{cola.splice(i,1);guardar('cola',cola);listas()})));$('colaV').hidden=!!cola.length;
  $('hist').replaceChildren(...hist.slice(0,12).map(x=>fila(x,()=>cantar(x.id),()=>{hist=hist.filter(h=>h.id!==x.id);guardar('hist',hist);guardar('letra-'+x.id,null);listas()})));$('histV').hidden=!!hist.length;
}
async function encolar(id){
  const x={id,cancion:hist.find(h=>h.id===id)?.cancion||'',artista:hist.find(h=>h.id===id)?.artista||''};cola.push(x);guardar('cola',cola);listas();
  if(!x.cancion)try{const j=await pedir('https://noembed.com/embed?url='+encodeURIComponent('https://www.youtube.com/watch?v='+id));if(j.title){const h=R.analizar(j.title,j.author_name).hip[0];x.cancion=h.c;x.artista=h.a;guardar('cola',cola);listas()}}catch{}
}
/* ---------- la casilla: nombre de una canción o link ---------- */
let busqueda=0;
const cerrarHallazgos=()=>{busqueda++;$('hallazgos').hidden=true;panel.classList.remove('eligiendo')};
async function porNombre(q,aCola){
  const mio=++busqueda,vale=()=>mio===busqueda,salida=(t,...b)=>{$('hEstado').textContent=t;$('hSalida').replaceChildren(...b)},fuera=enlace('Buscar en YouTube',enYouTube(q));
  $('hHallazgos').textContent=aCola?'Elige cuál añadir a la cola':'Elige el video';$('hLista').replaceChildren();$('hallazgos').hidden=false;panel.classList.add('eligiendo');salida(`Buscando «${q.slice(0,60)}»…`);
  let xs;try{xs=await Buscar.pedir(q,$('cse'),R.idVideo)}catch(e){if(vale())salida(e.message==='bloqueado'?'No se pudo abrir el buscador. Si tienes un bloqueador de anuncios, desactívalo para esta página.':'El buscador no respondió. Inténtalo otra vez.',boton('Reintentar',()=>porNombre(q,aCola),'b principal'),fuera);return}
  if(!vale())return;
  const nada=()=>salida('No encontré videos con ese nombre. Prueba agregando el artista.',fuera);if(!xs.length)return nada();
  salida('');
  const elegir=x=>{$('link').value='';if(aCola&&(C.id||cola.length))encolar(x.id);else{cerrarHallazgos();cantar(x.id);return}cerrarHallazgos()};
  $('hLista').replaceChildren(...xs.map(x=>{
    const t=nodo('b',{textContent:x.titulo||'Video de YouTube'}),c=nodo('small',{textContent:x.canal||'\u00a0'});
    const mas=nodo('button',{type:'button',className:'b mas',textContent:'+',title:'Añadir a la cola','aria-label':`Añadir a la cola: ${x.titulo}`,onclick(){encolar(x.id);this.textContent='✓';this.disabled=true}});
    const li=nodo('li',{},nodo('button',{type:'button',className:'carta',onclick:()=>elegir(x)},nodo('span',{className:'marco'},nodo('img',{src:miniatura(x.id),alt:'',loading:'lazy'}),x.dur?nodo('time',{textContent:mmss(x.dur)}):null),t,c),aCola?null:mas);
    // YouTube confirma el canal y si el video se puede ver fuera de su página; los que no, se quitan
    pedir('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+x.id)).then(j=>{if(j.title)t.textContent=x.titulo=j.title;if(j.author_name)c.textContent=j.author_name})
      .catch(e=>{if(e.estado>=400&&e.estado<500&&e.estado!==429){li.remove();if(vale()&&!$('hLista').children.length)nada()}});
    return li}));
}
function delCampo(aCola){
  const s=$('link').value.trim(),id=R.idVideo(s);errorLink('');if(id){$('link').value='';cerrarHallazgos();return id}
  if(!s)errorLink('Escribe el nombre de una canción o pega su link de YouTube.');
  else if(/list=/.test(s))errorLink('Ese link es de una lista. Abre una canción de la lista y copia su link.');
  else if(/^(?:https?:\/\/|www\.)/i.test(s))errorLink('Ese link no es de un video de YouTube. Prueba escribiendo el nombre de la canción.');
  else if(Buscar.hay){porNombre(s,aCola);return null}
  else errorLink('Eso no es un link de YouTube.',enYouTube(s),`Buscar «${s.slice(0,40)}» en YouTube`);
  $('link').focus();return null;
}
$('pide').onsubmit=e=>{e.preventDefault();const id=delCampo(false);if(id){$('link').blur();cantar(id)}};
$('encolar').onclick=()=>{const id=delCampo(true);if(!id)return;if(demo&&!C.id)cantar(id);else encolar(id)};
$('hCerrar').onclick=()=>{cerrarHallazgos();$('link').focus()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('hallazgos').hidden){cerrarHallazgos();$('link').focus()}});
$('link').addEventListener('paste',e=>{const id=R.idVideo(e.clipboardData?.getData('text')||'');if(id){e.preventDefault();$('link').value='';if(C.id&&sonando)$('link').value='https://youtu.be/'+id;else{$('link').blur();cantar(id)}}});
$('compartir').onclick=async()=>{const b=$('compartir'),u=location.href;try{await navigator.clipboard.writeText(u);b.textContent='Copiado'}catch{$('link').value=u;$('link').select();b.textContent='Cópialo de arriba'}setTimeout(()=>b.textContent='Copiar link',2200)};

/* ---------- cambiar la letra ---------- */
function abrirCambio(pegar){
  const h=an?.hip[0];$('bCancion').value=C.cancion||h?.c||'';$('bArtista').value=C.artista||h?.a||'';$('bTexto').value=C.texto||'';$('cambio').querySelector('details').open=!!pegar;
  resultados(C.cands);$('bEstado').textContent=!C.id?'Primero pega el link de una canción.':C.cands.length?'Estas son las versiones que encontré. Las que dicen «palabra por palabra» siguen mejor el ritmo.':'';$('cambio').showModal();
}
function resultados(xs){
  const f=x=>x.palabra?'Palabra por palabra':x.linea?'Línea por línea':x.simple?'Sin tiempos':'Sin letra';
  $('bLista').replaceChildren(...xs.slice(0,12).map(x=>nodo('li',{className:x.id===C.lid?'es':''},nodo('button',{type:'button',onclick:async()=>{
    if(!C.id)return;const mio=turno;$('bEstado').textContent='Descargando la letra…';try{const r=await traerLetra(x.id);if(mio!==turno)return;if(!r.lineas.length)throw 0;guardar('letra-'+C.id,null);usar(r,x);$('cambio').close()}catch{$('bEstado').textContent='Esa versión no tiene letra. Prueba otra.'}}},
    nodo('b',{textContent:x.cancion}),nodo('small',{textContent:mmss(x.dur)}),nodo('small',{textContent:[x.artista,x.album].filter(Boolean).join(' · ')}),nodo('small',{textContent:f(x)})))));
}
$('buscador').onsubmit=async e=>{
  e.preventDefault();const c=$('bCancion').value.trim(),a=$('bArtista').value.trim();if(!c)return;$('bEstado').textContent='Buscando…';
  try{const p=await consultar(a?{track_name:c,artist_name:a}:{q:c}),xs=p.length?p:await consultar({q:c+' '+a}),x=R.analizar(`${a||c} - ${c}`,a);C.cands=R.ordenar(xs,x,dur);resultados(C.cands);$('bEstado').textContent=xs.length?`${xs.length} versiones. La primera es la que mejor calza con la duración del video.`:'No encontré nada con ese nombre. Revisa cómo está escrito o pega la letra a mano.'}
  catch{$('bEstado').textContent='No se pudo consultar la base de letras. Inténtalo de nuevo.'}
};
$('bUsar').onclick=()=>{
  const t=$('bTexto').value.trim();if(!t||!C.id){$('bEstado').textContent=C.id?'Escribe o pega la letra primero.':'Primero pega el link de una canción.';return}
  const h=an?.hip[0]||{};if($('bCancion').value.trim()){C.cancion=$('bCancion').value.trim();C.artista=$('bArtista').value.trim()}else{C.cancion=C.cancion||h.c;C.artista=C.artista||h.a}
  C.texto=t;$('cambio').close();const r=R.leerLRC(t);
  if(r.lineas.length>1){guardar('letra-'+C.id,t);usar({lineas:r.lineas,tipo:'mia'},{cancion:C.cancion,artista:C.artista})}else{usar({lineas:R.sinTiempos(t,dur),tipo:'aprox',texto:t},{cancion:C.cancion,artista:C.artista});marcar()}
};
$('bMarcar').onclick=()=>{if(!lineas.length||demo){$('bEstado').textContent='Todavía no hay letra que marcar.';return}$('cambio').close();marcar()};
$('cambiar').onclick=()=>abrirCambio();$('cerrar').onclick=()=>$('cambio').close();

/* ---------- controles ---------- */
$('play').onclick=alternar;$('barrido').oninput=e=>ir(+e.target.value);$('vel').onchange=e=>{const v=+e.target.value;yt?.setPlaybackRate?.(v);ponVel(v)};
let letra=leer('tam',1);const tam=v=>{letra=entre(Math.round(v*10)/10,.6,1.8);panel.style.setProperty('--letra',letra);guardar('tam',letra);requestAnimationFrame(recolocar)};
$('menos').onclick=()=>tam(letra-.1);$('mas').onclick=()=>tam(letra+.1);
function escenario(v){document.body.classList.toggle('escena',v);requestAnimationFrame(medir);$('escena').setAttribute('aria-pressed',v);$('escena').textContent=v?'Salir':'Escenario';if(v)document.documentElement.requestFullscreen?.().catch(()=>{});else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
$('mov').onclick=()=>ponMovimiento(!movimiento,true);
$('escena').onclick=()=>escenario(!document.body.classList.contains('escena'));
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.classList.contains('escena'))escenario(false)});
addEventListener('keydown',e=>{
  if(marcando&&(e.code==='Space'||e.code==='Enter')&&!['toqueAtras','toqueFin'].includes(e.target.id)){e.preventDefault();if(!e.repeat)toque();return}
  if(e.ctrlKey||e.metaKey||e.altKey||$('cambio').open||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.id!=='barrido')return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();alternar()}else if(e.key==='ArrowLeft'&&e.target.id!=='barrido')ir(ahora()-5);else if(e.key==='ArrowRight'&&e.target.id!=='barrido')ir(ahora()+5);
  else if(e.key==='f'||e.key==='F')$('escena').click();else if(e.key==='['||e.key==='-')mover(off-.1);else if(e.key===']'||e.key==='+')mover(off+.1);
});
new ResizeObserver(()=>recolocar()).observe($('ventana'));let espera=0;new ResizeObserver(()=>{clearTimeout(espera);espera=setTimeout(ondas,150)}).observe($('ondas'));

/* ---------- inicio ---------- */
function inicio(){
  if(!Buscar.hay){$('link').placeholder='Pega aquí el link de YouTube';if(!C.id)$('artista').textContent='Solo necesitas su link de YouTube'}
  lineas=R.leerLRC((Buscar.hay?'[00:00.60]Escribe el nombre de una canción\n[00:03.60]elige su video':'[00:00.60]Pega un link de YouTube\n[00:03.60]toca Cantar')+'\n[00:06.40]y la letra aparece sola\n[00:09.00]al ritmo de la canción\n[00:12.20]').lineas;
  panel.style.setProperty('--vuelta','6s');tam(letra);pintarLetra();listas();ponerSonando(false);
  const h=new URLSearchParams(location.hash.slice(1)),id=R.idVideo(h.get('v')||'');
  if(id){ponVel(1);cantar(id,{lid:+h.get('l')||undefined,off:h.has('o')?+h.get('o')||0:undefined,sonar:false})}
  else cuadroId=requestAnimationFrame(bucle);
  ponMovimiento(movimiento);if(!id&&!movimiento&&leer('movimiento',null)===null)$('estado').replaceChildren(boton('Activar movimiento',()=>{ponMovimiento(true,true);estado('')},'b chico'));
}
document.fonts?.ready.then(()=>{recolocar();medir()});
inicio();
})();
