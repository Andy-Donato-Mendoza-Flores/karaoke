/* La cabina en 3D: un visor con aro de luz, un corredor al fondo y el disco sobre su base.
   Todo se calcula en un solo sombreador (WebGL 2), sin librerías, para que corra en gráficos básicos. */
(function(){
'use strict';
const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS=`#version 300 es
precision highp float;
out vec4 sal;
uniform vec2 uR;            // tamaño en píxeles
uniform float uT,uViaje,uGiro,uPulso,uDpr;
uniform vec2 uMouse;        // -1..1
uniform vec3 uCaja;         // centro y semiancho del disco, en píxeles
uniform vec2 uBorde;        // grosor del marco y radio de la esquina
uniform vec2 uPunta;        // punta del brazo
uniform float uTapaMez,uFotoMez,uTapaHay,uTapaHubo,uLetra;
uniform vec4 uFotoR;        // rectángulo de la foto
uniform vec2 uFotoAsp;
uniform sampler2D uTapa,uTapaV,uFoto;
uniform vec3 cFondo,cMetal,cAcento,cDos,cLuz;
const float PI=3.14159265;
float az(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float caja(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
float seg(vec2 p,vec2 a,vec2 b){vec2 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.));}
vec2 gira(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
// el estudio que se refleja en el metal: una luz grande arriba, tiras a los lados y el color de la canción abajo
vec3 estudio(vec3 r){
  r.xy+=uMouse*vec2(.22,.16);
  float arriba=smoothstep(-.15,1.,r.y);
  vec3 c=mix(cFondo*.55,vec3(.36,.375,.40),arriba*arriba);
  c+=vec3(1.25)*smoothstep(.50,.80,r.y)*smoothstep(.95,.35,abs(r.x+.12));
  c+=cLuz*.75*smoothstep(.17,.0,abs(abs(r.x)-.80))*smoothstep(-.7,.3,r.y);
  c+=cAcento*.75*smoothstep(-.05,-.95,r.y);
  return c;
}
// corredor de la nave: un túnel ovalado con costillas de luz, algo desenfocado
vec3 corredor(vec2 p,float asp){
  vec2 vp=vec2(asp*.30,.06);
  vec3 ro=vec3(uMouse*vec2(.20,.10),0.),rd=normalize(vec3(p-vp,-1.32));
  float A=asp*1.02+.75,B=1.42;
  vec2 k=vec2(1./(A*A),1./(B*B));
  float a=dot(rd.xy*rd.xy,k),b=dot(ro.xy*rd.xy,k),c=dot(ro.xy*ro.xy,k)-1.;
  float t=(-b+sqrt(max(b*b-a*c,0.)))/max(a,1e-5);t=min(t,90.);
  vec3 h=ro+rd*t;float z=h.z-uViaje,L=3.1,fr=fract(z/L),dz=abs(fr-.5)*L,th=atan(h.y/B,h.x/A);
  float bl=.035+t*.014,niebla=exp(-t*.115);
  float luzR=exp(-dz*1.9),techo=smoothstep(-.35,.9,sin(th));
  vec3 col=cMetal*(.030+.075*techo)+cFondo*.16,em=vec3(0.);
  // costillas
  float cos1=smoothstep(.34+bl,.34-bl,dz);col=mix(col,cMetal*(.055+.17*techo),cos1);
  col*=1.-.55*smoothstep(bl*.8,0.,abs(dz-.36));
  // juntas a lo largo
  float jt=abs(fract(th/PI*9.+.5)-.5)/9.*PI*1.4;col*=1.-.42*smoothstep(bl*.7,0.,jt)*(1.-cos1);
  // luz que cae de los aros
  col+=cLuz*luzR*(.04+.07*techo)*cMetal*1.3*smoothstep(.8,2.4,t);
  float aro=smoothstep(.05+bl*.9,0.,dz-.012)*smoothstep(-.95,-.45,sin(th));
  float lejos=smoothstep(2.2,5.0,t);em+=cLuz*aro*(.60+uPulso*.55)*lejos;
  // luces ovaladas del techo
  float zc=(fr<.5?fr:fr-1.)*L;
  for(int i=0;i<2;i++){float s=i==0?-1.:1.;float d=caja(vec2((th-PI*.5-s*.40)*1.55,zc),vec2(.23,.62),.23);
    em+=mix(vec3(1.),cLuz,.5)*(smoothstep(bl*1.5,-bl*1.5,d)*.72+.045*exp(-max(d,0.)*4.));}
  // pasamanos con el color de la canción
  float pm=min(abs(th-.10),min(abs(th+PI-.10),abs(th-PI+.10)))*A;
  float gu=.55+.45*smoothstep(.2,.8,.5+.5*sin(z*1.3));
  em+=cAcento*(smoothstep(.040+bl*.8,0.,pm)*.95*gu+exp(-pm*4.)*.05);
  // piso brillante
  float piso=smoothstep(-.62,-.90,sin(th));col*=1.-.55*piso;
  em+=piso*cLuz*(.055*exp(-dz*2.6)+.06*smoothstep(.75,.0,abs(zc))*smoothstep(.55,.1,abs(abs(th+PI*.5)-.34)));
  col=mix(cFondo*.34,col+em,niebla);
  float v=length((p-vp)*vec2(.8,1.));
  return col+cLuz*.075*exp(-v*6.)+cAcento*.030*exp(-v*2.2)+cFondo*.30*exp(-v*1.3);
}
vec3 portada(sampler2D s,float hay,vec2 uv){
  if(hay>.5)return pow(texture(s,vec2(uv.x,1.-uv.y)).rgb,vec3(2.2));
  // sin canción: un emblema propio con los colores de la página
  vec2 q=uv-vec2(1.,0.);float r=length(q);vec3 c=cAcento*.55;
  c=mix(c,cAcento*.95,smoothstep(.885,.88,r));c=mix(c,cDos,smoothstep(.665,.66,r));c=mix(c,cLuz*.95,smoothstep(.445,.44,r));c=mix(c,cFondo*.6,smoothstep(.225,.22,r));
  return mix(c,cLuz*.95,smoothstep(.085,.08,length(uv-vec2(.23,.77))));
}
vec3 tapa(vec2 uv){return mix(portada(uTapaV,uTapaHubo,uv),portada(uTapa,uTapaHay,uv),uTapaMez);}
// plano de la carátula que se levanta detrás del disco
const vec3 PC=vec3(-.05,.62,-.62);
vec2 enTapa(vec3 o,vec3 d,out float t){
  float g=.20-uMouse.x*.12,i=.10;vec3 n=normalize(vec3(sin(g),sin(i),cos(g)*cos(i)));
  t=dot(PC-o,n)/dot(d,n);vec3 h=o+d*t-PC,x=normalize(vec3(n.z,0.,-n.x)),y=cross(n,x);return vec2(dot(h,x),dot(h,y));
}
vec4 mezcla(vec4 b,vec3 c,float a){return vec4(mix(b.rgb,c,a),a+b.a*(1.-a));}
void tornamesa(inout vec3 col,vec2 f){
  float px=1./uCaja.z;vec2 q=(f-uCaja.xy)/uCaja.z;
  if(abs(q.x)>2.6||q.y>2.4||q.y<-1.9)return;
  vec3 E=vec3(0.,.35,6.4),D=normalize(vec3(q,0.)-E);
  float in1=.475-uMouse.y*.045,ci=cos(in1),si=sin(in1),gy=uMouse.x*.10;
  // espacio del disco: y es el eje de giro
  vec3 C=vec3(0.,-.36,0.);vec3 o=E-C,d=D;
  o=vec3(o.x,ci*o.y+si*o.z,-si*o.y+ci*o.z);d=vec3(d.x,ci*d.y+si*d.z,-si*d.y+ci*d.z);
  o.xz=gira(o.xz,gy);d.xz=gira(d.xz,gy);
  float lat=1.+uPulso*.5;
  // luz bajo la base
  float ts=(-.42-o.y)/d.y;float rs=length((o+d*ts).xz);
  col*=mix(1.,.40,smoothstep(1.8,1.15,rs)*smoothstep(-1.9,-1.4,q.y));
  float ve=smoothstep(-1.9,-1.25,q.y)*smoothstep(2.6,1.7,abs(q.x));col+=(cLuz*.030+cAcento*.085)*exp(-max(rs-1.26,0.)*4.2)*lat*ve;
  // carátula: losa con espesor
  float tt;vec2 uv=enTapa(E,D,tt);vec2 med=vec2(.86);
  float halo=caja(uv,med,.05);col+=cAcento*.035*exp(-max(halo,0.)*3.4)*smoothstep(2.4,1.6,q.y);
  for(int i=6;i>=0;i--){vec2 u2=uv+vec2(.0135,.003)*float(i)*(1.-uMouse.x*.6);float dd=caja(u2,med,.05),al=smoothstep(px*.8,-px*.8,dd);
    if(al<=0.)continue;
    if(i>0){float lz=.25+.75*smoothstep(-.9,.9,u2.y);col=mix(col,cMetal*(.20+.75*lz)*(i==6?.3:1.),al);}
    else{vec3 c=tapa(u2/med*.5/.955+.5)*.62;float bo=smoothstep(-.035-px,-.035+px,dd);
      vec3 mm=cMetal*(.35+1.1*smoothstep(-.9,.95,u2.y));c=mix(c,mm,bo);
      float br=smoothstep(.10,0.,abs(u2.x+u2.y*.55-.42))+.5*smoothstep(.04,0.,abs(u2.x+u2.y*.55-.62));
      c+=vec3(.022)*br+vec3(.012)*smoothstep(-.4,1.,u2.y);
      c*=.62+.38*smoothstep(-.95,-.1,u2.y);col=mix(col,c,al);}
  }
  // base: cilindro de metal con tira de luz
  float Rb=1.26,y0=-.42,y1=-.14;float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-Rb*Rb,ds=b*b-a*c;
  float cerca=sqrt(max(dot(o.xz,o.xz)-b*b/a,0.));
  if(cerca<Rb+px){float t=(-b-sqrt(max(ds,0.)))/a;vec3 h=o+d*t;vec3 n=vec3(h.xz/Rb,0.).xzy;
    float al=smoothstep(Rb+px*.7,Rb-px*.7,cerca)*smoothstep(y0-px*1.6,y0+px*1.6,h.y)*step(h.y,y1+.02);
    vec3 r=reflect(d,n);vec3 rv=vec3(r.x,ci*r.y-si*r.z,si*r.y+ci*r.z);
    vec3 m=cMetal*(.05+.50*estudio(rv));m*=.40+.60*smoothstep(y0,y1,h.y);
    float li=abs(h.y+.285);m*=1.-.7*smoothstep(.055,.04,li);
    m+=cLuz*(smoothstep(.030,.018,li)*1.7+.20*exp(-li*18.))*lat;col=mix(col,m,al);}
  // tapa de la base
  float t1=(y1-o.y)/d.y;vec3 h1=o+d*t1;float r1=length(h1.xz);
  if(r1<Rb+px*2.){vec3 n=vec3(0.,1.,0.);float bis=smoothstep(Rb-.055,Rb-.01,r1);n=normalize(n+vec3(h1.x,0.,h1.z)/r1*bis*1.1);
    vec3 r=reflect(d,n);vec3 rv=vec3(r.x,ci*r.y-si*r.z,si*r.y+ci*r.z);vec3 m=cMetal*(.045+.46*estudio(rv));
    m*=1.-.75*smoothstep(1.10,1.0,r1);
    float la=abs(r1-1.125);m*=1.-.8*smoothstep(.052,.040,la);m+=cLuz*(smoothstep(.026,.014,la)*1.9+.20*exp(-la*15.))*lat;
    col=mix(col,m,smoothstep(Rb+px*1.2,Rb-px*1.2,r1));}
  // canto del disco
  float t2=(-.035-o.y)/d.y;float r2=length((o+d*t2).xz);col=mix(col,vec3(.006)+cLuz*.02,smoothstep(1.+px*1.4,1.-px*1.4,r2));
  // disco
  float t3=-o.y/d.y;vec3 h=o+d*t3;float r=length(h.xz);
  if(r<1.+px*2.){
    vec3 T=vec3(-h.z,0.,h.x)/max(r,1e-3),V=-d;vec3 v=vec3(.0035,.0035,.0045);
    float su=.5+.5*sin(r*330.);float vis=smoothstep(.9,.25,px*52.);
    vec3 L1=normalize(vec3(-.55+uMouse.x*.4,1.,-.75)),L2=normalize(vec3(.95,.75,.35));
    float e1=dot(T,normalize(L1+V)),e2=dot(T,normalize(L2+V));
    float b1=pow(max(1.-e1*e1,0.),260.),b2=pow(max(1.-e2*e2,0.),150.);
    float pista=.72+.28*smoothstep(.006,.014,min(abs(r-.56),min(abs(r-.71),abs(r-.86))));
    float gr=mix(1.,.72+.56*su,vis)*pista;
    v+=(mix(vec3(1.),cLuz,.5)*b1*.24+cAcento*b2*.30)*gr;
    v+=cLuz*.0045*gr;
    // reflejo de la carátula en el vinilo
    vec3 rr=reflect(d,vec3(0.,1.,0.));rr.xz=gira(rr.xz,-gy);vec3 hw=h;hw.xz=gira(hw.xz,-gy);
    vec3 Rv=vec3(rr.x,ci*rr.y-si*rr.z,si*rr.y+ci*rr.z),Hv=vec3(hw.x,ci*hw.y-si*hw.z,si*hw.y+ci*hw.z)+C;
    float t4;vec2 u4=enTapa(Hv,Rv,t4);float d4=caja(u4,med,.05);if(t4>0.)v+=tapa(clamp(u4/med*.5+.5,0.,1.))*.10*smoothstep(.10,-.10,d4);
    // etiqueta
    float re=.355;vec2 g=gira(h.xz,uGiro);
    if(r<re+px*2.){vec3 e=tapa(vec2(g.x,-g.y)/re*.5+.5)*.70+vec3(.008);e*=.9+.1*smoothstep(re,re-.06,r);e=mix(e,vec3(.01),smoothstep(re-.022,re-.012,r)*.8);
      v=mix(v,e,smoothstep(re+px,re-px,r));v=mix(v,vec3(.01),smoothstep(.040+px,.040-px,r));v+=vec3(.9)*smoothstep(.022+px,.022-px,r)*.55;}
    v+=vec3(.05)*smoothstep(.012,.0,abs(r-.985));
    // sombra del brazo
    vec2 P=vec2(.86,-.72);float so=min(seg(h.xz,P+vec2(-.05,.07),uPunta+vec2(-.05,.07)),1.);v*=1.-.55*smoothstep(.07,.0,so);
    col=mix(col,v,smoothstep(1.+px*1.3,1.-px*1.3,r));
  }
  // brazo
  vec2 P=vec2(.86,-.72);float t5=(.10-o.y)/d.y;vec2 s=(o+d*t5).xz;
  float pv=length(s-P);col=mix(col,cMetal*(.55+1.4*smoothstep(.14,-.10,s.y-P.y)),smoothstep(.135+px,.135-px,pv));col=mix(col,cFondo*.4,smoothstep(.062+px,.062-px,pv));col+=cAcento*1.6*smoothstep(.030+px,.030-px,pv);
  float br=seg(s,P,uPunta),bg=smoothstep(.030+px,.030-px,br);col=mix(col,cMetal*(1.1+1.6*smoothstep(.02,-.02,dot(s-P,normalize(vec2(uPunta.y-P.y,P.x-uPunta.x))))),bg);
  vec2 dir=normalize(uPunta-P);float cb=seg(s,uPunta-dir*.10,uPunta+dir*.03);col=mix(col,cMetal*.9,smoothstep(.055+px,.055-px,cb));
  float pt=length(s-uPunta-dir*.015);col+=cLuz*(1.7*smoothstep(.028+px,.028-px,pt)+.35*exp(-pt*16.))*lat;
}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec2 f=gl_FragCoord.xy,c=f-uR*.5,b=uR*.5-1.;float g=uBorde.x,ra=uBorde.y,asp=uR.x/uR.y;
  float d=caja(c,b,ra),e=-d,al=smoothstep(.8,-.8,d);
  if(al<=0.){sal=vec4(0.);return;}
  vec2 q=abs(c)-b+ra,sg=sign(c),dir=(q.x>0.&&q.y>0.)?normalize(q)*sg:(q.x>q.y?vec2(sg.x,0.):vec2(0.,sg.y));
  vec3 col=vec3(0.);
  if(e>g*.96){
    vec2 p=c/uR.y*2.;
    col=corredor(p,asp);
    float zl=smoothstep(uLetra-.05,uLetra+.16,f.x/uR.x);col*=mix(1.,.36,zl);
    // foto del artista como pantalla curva de luz
    vec2 fu=(f-uFotoR.xy)/(uFotoR.zw-uFotoR.xy);
    if(uFotoMez>0.&&fu.x>0.&&fu.x<1.){
      float cx=(fu.x-.5)*1.7;float w=.5+asin(clamp(cx,-1.,1.))/2.03;vec2 u=vec2(w,fu.y+(.5-fu.y)*.05*cos((fu.x-.5)*3.));
      u=(u-vec2(.5,1.))*uFotoAsp+vec2(.5,1.);vec3 ft=pow(texture(uFoto,vec2(u.x,1.-u.y)).rgb,vec3(2.2));float l=dot(ft,vec3(.25,.6,.15));l=pow(l,.62);
      vec3 duo=mix(cFondo*.12,cAcento*.11+cFondo*.55,smoothstep(.04,.60,l));duo=mix(duo,cLuz*.24,smoothstep(.45,1.05,l));
      duo*=.90+.10*sin(f.y/uDpr*2.1);
      float m=smoothstep(.0,.58,fu.x)*smoothstep(1.02,.90,fu.x)*uFotoMez;
      col=mix(col,duo+col*.22,m*.84);
    }
    tornamesa(col,f);
    float d2=caja(c,b-g,max(ra-g,2.));
    col*=1.-.75*exp(d2/(g*.35));
    col+=cLuz*(.16+.16*uPulso)*exp(d2/(g*.26))+cLuz*(.012+.010*uPulso)*exp(d2/(g*1.5))+cAcento*.012*exp(d2/(g*3.));
    // brillo del vidrio
    float br=p.x+p.y*.62;col+=vec3(.0055)*(smoothstep(.30,.0,abs(br+asp*.30))+.6*smoothstep(.07,.0,abs(br+asp*.30-.46)));
    col*=1.-.22*smoothstep(.5,1.5,length(p*vec2(.7/asp*1.2,.9)));
  }
  if(e<g*1.04){
    float x=e/g;vec3 m;
    // perfil del marco: canto redondeado, meseta, escalón, canal de luz y junta
    float pen=0.;pen+=1.9*pow(clamp(1.-x/.20,0.,1.),1.5);pen+=.10*(.40-x);pen-=1.6*smoothstep(.585,.625,x)*smoothstep(.70,.655,x);pen+=1.2*smoothstep(.865,.90,x)*smoothstep(.95,.92,x);
    float hs=uR.x*.5-ra,hh=uR.y*.5-ra;vec2 ac=abs(c);float s=ac.x<=hs?ac.x:(ac.y<=hh?hs+ra*PI*.5+hh-ac.y:hs+atan(ac.x-hs,ac.y-hh)*ra);s/=uDpr;
    vec3 n=normalize(vec3(dir*pen,1.));n.xy+=(az(floor(vec2(s*.35,e*2.)))-.5)*.035;
    vec3 r=reflect(vec3(c/uR.y*.35,-1.),normalize(n));
    m=cMetal*(.16+.34*smoothstep(-1.,1.,c.y/uR.y*2.)+.62*estudio(r)+.55*max(n.y,0.)-.25*max(-n.y,0.));
    float junta=abs(fract(s/168.+.5)-.5)*168.;m*=1.-.62*smoothstep(1.6,.4,junta)*step(x,.60);m+=cMetal*.30*smoothstep(1.2,.2,abs(junta-2.1))*step(x,.60);
    m*=1.-.85*smoothstep(.60,.66,x);
    float li=smoothstep(.665,.690,x)*smoothstep(.885,.855,x),mu=smoothstep(.30,.14,abs(fract(s/15.)-.5)-.05)*smoothstep(.80,.83,x);
    m=mix(m,cLuz*(1.75+uPulso*.9)*(1.-.42*mu),li);
    m+=cLuz*.42*exp(-abs(x-.775)*7.)*(1.-li);
    col=mix(m,col,smoothstep(.985,1.015,x));
  }
  col=aces(col*1.15);col=pow(col,vec3(1./2.2));col+=(az(f+fract(uT))-.5)/200.;
  sal=vec4(col*al,al);
}`;
const lin=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});
function Escena(lienzo){
  const gl=lienzo.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});if(!gl)return null;
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(x));return x};
  let P,U,tex;
  function armar(){
    P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,VS));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(P));gl.useProgram(P);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const l=gl.getAttribLocation(P,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
    U=new Proxy({},{get:(o,k)=>k in o?o[k]:o[k]=gl.getUniformLocation(P,k)});
    tex=[0,1,2].map(i=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([20,20,24,255]));for(const[k,v]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t});
    gl.uniform1i(U.uTapa,0);gl.uniform1i(U.uTapaV,1);gl.uniform1i(U.uFoto,2);
  }
  armar();
  const E={suena:false,vel:1,avance:0,calidad:1,quieta:false,listo:true},col={},meta={};
  let t=0,viaje=0,giro=0,vg=0,vv=.25,pulso=0,mouse=[0,0],mm=[0,0],pm=[0,0],brazo=0,tapaM=1,tapaHay=0,tapaHubo=0,fotoM=0,fotoMeta=0,fotoAsp=.8,fotoNueva=null,orden=0,ordenF=0,caja=[0,0,1],marco=[24,60],fr=[0,0,1,1],w=0,h=0,dpr=1;
  const subir=(u,c)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,tex[u]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)};
  const traer=u=>new Promise((ok,no)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>i.naturalWidth>122?ok(i):no();i.onerror=no;i.src=u});
  const lienzoDe=(i,W,H,mx=.5,my=.5)=>{const c=document.createElement('canvas');c.width=W;c.height=H;const k=Math.max(W/i.naturalWidth,H/i.naturalHeight),a=i.naturalWidth*k,b=i.naturalHeight*k;c.getContext('2d').drawImage(i,(W-a)*mx,(H-b)*my,a,b);return c};
  let ultima=null;
  // la portada nueva se funde con la anterior
  E.tapa=async u=>{const mio=++orden;if(!u){if(ultima)subir(1,ultima);tapaHubo=tapaHay;tapaHay=0;tapaM=0;return}const i=await traer(u);if(mio!==orden)return;const c=lienzoDe(i,384,384);if(ultima)subir(1,ultima);tapaHubo=tapaHay;subir(0,c);ultima=c;tapaHay=1;tapaM=0};
  E.foto=async u=>{const mio=++ordenF;fotoMeta=0;if(!u)return;const i=await traer(u);if(mio!==ordenF)return;const H=Math.min(640,i.naturalHeight),W=Math.round(H*Math.min(1.4,i.naturalWidth/i.naturalHeight));fotoNueva=lienzoDe(i,W,H,.5,.15)};
  E.tema=(c,ya)=>{for(const k in c)meta[k]=lin(c[k]);if(ya||!col.cFondo)for(const k in meta)col[k]=meta[k].slice()};
  E.latido=f=>{pulso=Math.max(pulso,f)};
  E.mover=(x,y)=>{mm=[x,y]};
  // medidas en píxeles de la página
  E.medidas=m=>{dpr=Math.min(window.devicePixelRatio||1,1.6)*E.calidad;w=Math.max(2,Math.round(m.ancho*dpr));h=Math.max(2,Math.round(m.alto*dpr));if(lienzo.width!==w||lienzo.height!==h){lienzo.width=w;lienzo.height=h}
    marco=[m.marco*dpr,m.radio*dpr];caja=[m.disco.x*dpr,h-m.disco.y*dpr,m.disco.u*dpr];const g=m.marco*dpr;fr=[w*(m.fotoDesde??.56),g*.9,w-g*.9,h-g*.9];E.m=m};
  const brazoEn=a=>{const PX=.86,PY=-.72,p=Math.hypot(PX,PY),L=.98,ro=a<0?1.17:.93-.50*a,cg=Math.max(-1,Math.min(1,(ro*ro+p*p-L*L)/(2*ro*p))),an=Math.atan2(PY,PX)+Math.acos(cg);return[Math.cos(an)*ro,Math.sin(an)*ro]};
  E.pintar=dt=>{
    if(gl.isContextLost()||!w||!col.cFondo)return;dt=Math.min(dt,.1);t+=dt;const s=E.suena?1:0,q=E.quieta?0:1,k=1-Math.exp(-dt*2.2);
    vg+=((s*3.49*E.vel)-vg)*(1-Math.exp(-dt*1.6));giro=(giro+vg*dt*q)%6.283185;vv+=((s?.95:.28)-vv)*k;viaje=(viaje+vv*dt*q)%3.1;
    pulso*=Math.exp(-dt*6);mouse=mouse.map((v,i)=>v+(mm[i]-v)*(1-Math.exp(-dt*5)));
    brazo+=((E.suena||E.avance>0?1:0)-brazo)*k;const a=brazoEn(-1),b=brazoEn(E.avance);const pt=[a[0]+(b[0]-a[0])*brazo,a[1]+(b[1]-a[1])*brazo];
    tapaM=Math.min(1,tapaM+dt*1.6);if(fotoNueva&&fotoM<.03){subir(2,fotoNueva);fotoAsp=fotoNueva.width/fotoNueva.height;fotoNueva=null;fotoMeta=1}
    fotoM+=((fotoNueva?0:fotoMeta)-fotoM)*(1-Math.exp(-dt*3.4));
    for(const c in meta)col[c]=col[c]?col[c].map((v,i)=>v+(meta[c][i]-v)*(1-Math.exp(-dt*1.9))):meta[c].slice();
    gl.viewport(0,0,w,h);gl.useProgram(P);
    gl.uniform2f(U.uR,w,h);gl.uniform1f(U.uDpr,dpr);gl.uniform1f(U.uT,t%97);gl.uniform1f(U.uViaje,viaje);gl.uniform1f(U.uGiro,giro);gl.uniform1f(U.uPulso,pulso);gl.uniform2fv(U.uMouse,mouse);gl.uniform3fv(U.uCaja,caja);gl.uniform2fv(U.uBorde,marco);gl.uniform2fv(U.uPunta,pt);
    gl.uniform1f(U.uLetra,E.m?.letraDesde??.4);gl.uniform1f(U.uTapaMez,tapaM*tapaM*(3-2*tapaM));gl.uniform1f(U.uTapaHay,tapaHay);gl.uniform1f(U.uTapaHubo,tapaHubo);gl.uniform1f(U.uFotoMez,fotoM);gl.uniform4fv(U.uFotoR,fr);
    const ra=(fr[2]-fr[0])/(fr[3]-fr[1]);gl.uniform2f(U.uFotoAsp,ra>fotoAsp?1:ra/fotoAsp,ra>fotoAsp?fotoAsp/ra:1);
    for(const c of['cFondo','cMetal','cAcento','cDos','cLuz'])gl.uniform3fv(U[c],col[c]);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
  lienzo.addEventListener('webglcontextlost',e=>e.preventDefault());lienzo.addEventListener('webglcontextrestored',()=>{armar();if(ultima)subir(0,ultima)});
  return E;
}
window.Escena=Escena;
})();
