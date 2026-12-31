/* Buscar canciones en YouTube por nombre con el Buscador programable de Google, limitado a youtube.com.
   No se carga nada de Google hasta la primera búsqueda. CX identifica al buscador; es un dato público, no una clave. */
(function(){
'use strict';
const CX='';
let listo=null,avisa=null;
function cargar(caja){
  return listo??=new Promise((ok,no)=>{
    const tope=setTimeout(()=>no(Error('tarda')),12000);
    window.__gcse={parsetags:'explicit',
      initializationCallback(){
        clearTimeout(tope);const e=google.search.cse.element;
        e.render({div:caja,tag:'searchresults-only',gname:'karaoke',attributes:{autoSearchOnLoad:false,enableHistory:false,enableOrderBy:false,disableWebSearch:false,linkTarget:'_blank',noResultsString:' '}});
        ok(e.getElement('karaoke'));
      },
      // los resultados se dibujan con el diseño de la página; el bloque de Google queda debajo con sus avisos
      searchCallbacks:{web:{ready:(n,q,promos,xs)=>{avisa?.(xs||[]);return true}}}};
    const s=document.createElement('script');s.async=true;s.src='https://cse.google.com/cse.js?cx='+encodeURIComponent(CX);
    s.onerror=()=>{clearTimeout(tope);s.remove();no(Error('bloqueado'))};document.head.append(s);
  }).catch(e=>{listo=null;throw e});
}
const aSeg=d=>{const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d||'');return m?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):0};
const uno=x=>Array.isArray(x)?x[0]:x;
async function pedir(q,caja,idVideo){
  const motor=await cargar(caja);
  const xs=await new Promise((ok,no)=>{const t=setTimeout(()=>{avisa=null;no(Error('tarda'))},10000);avisa=r=>{clearTimeout(t);avisa=null;ok(r)};motor.execute(q)});
  const vistos=new Set();
  return xs.map(r=>{
    const s=r.richSnippet||{},v=uno(s.videoobject)||{},id=idVideo(r.unescapedUrl||r.url||'');
    return{id,titulo:(r.titleNoFormatting||r.title||'').replace(/<[^>]*>/g,'').replace(/\s+-\s+YouTube(?: Music)?\s*$/,'').trim(),canal:uno(s.person)?.name||'',dur:aSeg(v.duration)};
  }).filter(x=>x.id&&!vistos.has(x.id)&&vistos.add(x.id));
}
window.Buscar={hay:!!CX,pedir};
})();
