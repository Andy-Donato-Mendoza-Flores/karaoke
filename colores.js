/* Colores de la página. Los originales salen de una paleta fija; al sonar una canción
   se toman de la portada y de los cuadros del video, cuidando que todo se lea. */
(function(raiz){
'use strict';
const entre=(x,a,b)=>Math.max(a,Math.min(b,x)),lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4},gam=c=>c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055;
function aOk(r,g,b){r=lin(r);g=lin(g);b=lin(b);const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]}
function deOk(L,a,b){const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
  return[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]}
// claridad, viveza y tono -> #rrggbb, bajando la viveza hasta que el color exista en pantalla
function lch(L,C,h){const x=Math.cos(h*Math.PI/180),y=Math.sin(h*Math.PI/180);let c=C,v;for(let i=0;i<24;i++){v=deOk(L,c*x,c*y);if(v.every(k=>k>=-.0005&&k<=1.0005))break;c*=.92}return'#'+v.map(k=>Math.round(entre(gam(entre(k,0,1)),0,1)*255).toString(16).padStart(2,'0')).join('')}
const partes=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const brillo=h=>{const[r,g,b]=partes(h).map(lin);return .2126*r+.7152*g+.0722*b};
const contraste=(a,b)=>{const x=brillo(a),y=brillo(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const lejos=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
// de los píxeles (RGBA) al tono que manda, el segundo tono y el tono de las sombras
function extraer(d){
  const N=36,peso=new Float64Array(N),sx=new Float64Array(N),sy=new Float64Array(N),sc=new Float64Array(N);let fx=0,fy=0,fp=0,viveza=0,n=0;
  for(let i=0;i<d.length;i+=4){
    const[L,a,b]=aOk(d[i],d[i+1],d[i+2]),C=Math.hypot(a,b);let h=Math.atan2(b,a)*180/Math.PI;if(h<0)h+=360;n++;viveza+=C;
    const os=entre(1.15-L*1.5,0,1)*entre(L*12,0,1);fx+=a*os;fy+=b*os;fp+=os;
    if(C<.03||L<.16||L>.97)continue;
    let w=C**1.5*entre((L-.16)*4,0,1)*entre((1-L)*6,0,1);if(h>32&&h<78&&C<.115)w*=.38; // la piel no manda
    const k=Math.floor(h/360*N)%N;peso[k]+=w;sx[k]+=a*w;sy[k]+=b*w;sc[k]+=C*w;
  }
  const suma=k=>peso[(k+N-1)%N]*.6+peso[k]+peso[(k+1)%N]*.6;let m=0;for(let k=1;k<N;k++)if(suma(k)>suma(m))m=k;
  const tono=k=>{let x=0,y=0,c=0,p=0;for(const j of[(k+N-1)%N,k,(k+1)%N]){x+=sx[j];y+=sy[j];c+=sc[j];p+=peso[j]}let h=Math.atan2(y,x)*180/Math.PI;if(h<0)h+=360;return{h,c:p?c/p:0,p}};
  viveza/=n||1;const A=tono(m),T=[...peso].reduce((a,b)=>a+b,0);let s=-1;for(let k=0;k<N;k++)if(lejos((k+.5)*360/N,A.h)>=42&&(s<0||suma(k)>suma(s)))s=k;
  const B=s>=0?tono(s):null;let hf=Math.atan2(fy,fx)*180/Math.PI;if(hf<0)hf+=360;const cf=fp?Math.hypot(fx,fy)/fp:0;
  const gris=!T||viveza<.018||T/n<.0006;
  return{gris,h:A.h,c:A.c,h2:B&&B.p>A.p*.06?B.h:null,c2:B?B.c:0,hf:cf>.008?hf:A.h,cf,viveza};
}
// paleta completa a partir de esos tonos
function tema(p){
  const g=p.gris,h=p.h,hf=g?260:p.hf,cf=g?.004:entre(p.cf*.9,.010,.034),h2=p.h2??(h+48)%360;
  const C=g?.006:entre(.095+p.c*1.05,.135,.21),amarillo=!g&&h>75&&h<125,La=g?.80:amarillo?.80:h>125&&h<215?.68:h>250&&h<320?.60:.61;
  let acento=lch(La,C,h),tinta='#0d0d10';
  if(La<=.62){let L=La;while(contraste('#ffffff',acento)<4.6&&L>.45){L-=.01;acento=lch(L,C,h)}tinta='#ffffff'}
  if(tinta!=='#ffffff'&&contraste(tinta,acento)<4.6){let L=La;while(contraste(tinta,acento)<4.6&&L<.9){L+=.02;acento=lch(L,C,h)}}
  const c={fondo:lch(.185,cf,hf),fondo2:lch(.30,cf*1.6,hf),panel:lch(.205,cf*.8,hf),panel2:lch(.262,cf*.95,hf),metal1:lch(.50,cf*.6,hf),metal2:lch(.285,cf*.6,hf),
    acento,acentoTinta:tinta,claro:lch(.83,g?.004:Math.min(C*.72,.12),h),dos:lch(.79,g?.006:entre(p.c2||.09,.07,.13),h2),luz:lch(.972,g?.002:.018,h),tinta:'#f8f6f5',suave:lch(.79,cf*.55,hf),espera:lch(.685,g?.006:entre(cf*1.5,.02,.05),hf)};
  return{css:c,escena:{cFondo:lch(.245,cf*1.3,hf),cMetal:lch(.545,cf*.55,hf),cAcento:lch(g?.72:entre(La-.03,.55,.78),g?.004:C*1.05,h),cDos:c.dos,cLuz:c.luz}};
}
/* Colores originales, sacados de una foto: el negro cálido de una casaca, el azul mezclilla de una cortina,
   el rojo de un cuello de lana y el dorado de una insignia. */
const ORIGINAL={css:{fondo:'#161c29',fondo2:'#3d4d6b',panel:'#1c1c1f',panel2:'#28292e',metal1:'#646870',metal2:'#2c2e33',acento:'#c02d27',acentoTinta:'#ffffff',claro:'#ffa196',dos:'#d3b06d',luz:'#fff3ec',tinta:'#f8f4f1',suave:'#bcbcc4',espera:'#939cae'},
  escena:{cFondo:'#26334f',cMetal:'#70747c',cAcento:'#c5302a',cDos:'#c8a462',cLuz:'#fff1ea'}};
const NOMBRES={fondo:'--fondo',fondo2:'--fondo2',panel:'--panel',panel2:'--panel2',metal1:'--metal1',metal2:'--metal2',acento:'--acento',acentoTinta:'--acento-tinta',claro:'--claro',dos:'--dos',luz:'--luz',tinta:'--tinta',suave:'--suave',espera:'--espera'};
const api={extraer,tema,lch,aOk,contraste,ORIGINAL,NOMBRES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else raiz.Colores=api;
})(typeof window!=='undefined'?window:globalThis);
