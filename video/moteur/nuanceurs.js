// Les nuanceurs (GLSL) : le bassin vu de sous l'eau, la matière des appareils, les textes, les transitions, l'étalonnage.
export const COMMUN = /* glsl */ `
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*bruit(p);p=p*2.03+7.1;a*=.5;}return s;}
/* la lumière de l'eau : un réseau de lignes claires qui ondule */
float caus(vec2 uv,float t){
  vec2 p=mod(uv*6.28318,6.28318)-250.,i=p;float c=1.;
  for(int n=0;n<4;n++){float q=t*(1.-3.5/float(n+1));
    i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005)));}
  c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
`;
export const PLEIN_VS = /* glsl */ `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,1.,1.);}`;

/** Le studio de la vidéo : un vrai bassin, filmé de sous l'eau, avec la même caméra que les appareils. */
export const BASSIN_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv;out vec4 o;
uniform vec3 uOeil,uX,uY,uZ,uBas,uMil,uHaut;uniform vec2 uChamp;uniform float uT,uNuit,uRayons,uFond,uSol;
${COMMUN}
void main(){
  vec2 q=(uv*2.-1.)*uChamp;vec3 d=normalize(uX*q.x+uY*q.y-uZ);
  float haut=d.y;
  vec3 brume=mix(uMil,uBas,smoothstep(.05,-.75,haut));brume=mix(brume,uHaut,smoothstep(-.05,.75,haut));
  vec3 c=brume;
  /* le fond carrelé, la ligne noire, la lumière qui danse */
  if(d.y<-.002){
    float k=(-uSol-uOeil.y)/d.y;vec3 p=uOeil+d*k;
    if(k>0.){
      float loin=exp(-k*.0052);
      vec2 g=p.xz/7.;vec2 fw=fwidth(g)+1e-4;vec2 j=abs(fract(g)-.5);
      float joint=max(smoothstep(.5-.022-fw.x,.5-.012,j.x)*clamp(.25/fw.x,0.,1.),smoothstep(.5-.022-fw.y,.5-.012,j.y)*clamp(.25/fw.y,0.,1.));
      vec3 sol=mix(uMil*1.55+.02,uHaut*.55,.35)*(.86+.14*h2(floor(g)));
      sol*=1.-.42*joint;
      float l=abs(mod(p.x+90.,180.)-90.);float ligne=smoothstep(9.+fw.x*7.,9.,l);
      sol=mix(sol,uBas*.35,ligne*.92);
      float cs=caus(p.xz*.0085+vec2(uT*.006,0.),uT*.9)*(1.-uNuit*.75);
      sol+=uHaut*cs*.85*(1.-ligne*.6);
      if(uNuit>0.){for(int i=-2;i<=2;i++){vec2 s=vec2(float(i)*180.+90.,-260.);float f=exp(-pow(length((p.xz-s)*vec2(.018,.006)),1.6));vec3 t=i==0||i==2||i==-2?vec3(.05,.75,.62):vec3(.75,.12,.3);sol+=t*f*uNuit*.55;}}
      c=mix(brume,sol,loin*uFond);
    }
  } else if(d.y>.002){
    /* la surface, vue de dessous */
    float k=(150.-uOeil.y)/d.y;vec3 p=uOeil+d*k;
    vec2 w=p.xz*.012;float n=fbm(w*1.3+vec2(uT*.12,uT*.07))-.5,m=fbm(w*2.9-vec2(uT*.1,-uT*.16))-.5;
    float cs=caus(p.xz*.0032+vec2(n,m)*.12,uT*.7);
    float soleil=exp(-pow(length((p.xz-vec2(30.,-90.))*.0055+vec2(n,m)*.7),1.5));
    vec3 s=mix(uMil,uHaut,.55+n*1.1)+uHaut*(cs*.7+soleil*2.6)*(1.-uNuit*.85);
    c=mix(brume,s,exp(-k*.0034)*uFond);
  }
  /* les rayons de lumière qui descendent */
  if(uRayons>0.){float r=0.;vec3 l=normalize(vec3(.22,1.,-.32));
    float dep=h2(gl_FragCoord.xy)*.9;
    for(int i=0;i<7;i++){vec3 p=uOeil+d*(18.+(float(i)+dep)*26.);vec2 s=(p-l*p.y/l.y).xz*.016;
      float f=fbm(s*2.3+vec2(uT*.05,-uT*.04));r+=smoothstep(.52,.86,f)*exp(-float(i)*.16)*smoothstep(-90.,70.,p.y);}
    c+=uHaut*r*.11*uRayons;}
  o=vec4(c,1.);}`;

export const OBJET_VS = /* glsl */ `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aI;
uniform mat4 uM,uVP;uniform float uInst;out vec3 vP,vN,vL;out vec2 vU;flat out float vI;
void main(){vec3 l=aP;if(uInst>0.)l=aP+aI.xyz;vec4 p=uM*vec4(l,1.);vP=p.xyz;vL=l;vN=mat3(uM)*aN;vU=aU;vI=aI.w;gl_Position=uVP*p;}`;
export const OBJET_FS = /* glsl */ `#version 300 es
precision highp float;in vec3 vP,vN,vL;in vec2 vU;flat in float vI;out vec4 o;
uniform vec3 uOeil,uBase,uBas,uMil,uHaut;uniform float uMetal,uRug,uT,uCaus,uNuit,uEclat,uOpacite,uInst;uniform int uMotif;
uniform sampler2D uEcran,uCurseur;uniform vec4 uZone;uniform float uCoin,uLum;uniform vec4 uPointeur;uniform vec3 uOnde;uniform vec2 uPixels;uniform float uDoigt,uMontant;
${COMMUN}
/* une boîte à lumière de studio : d'autant plus floue que la matière est mate */
float boite(vec3 d,vec3 n,vec3 u,vec2 t,float r){float k=dot(d,n);if(k<=.02)return 0.;vec3 v=cross(n,u);vec2 p=vec2(dot(d,u),dot(d,v))/k;float f=.03+r*1.1;vec2 a=smoothstep(t+f,t-f,abs(p));return a.x*a.y*(1.-.55*r);}
vec3 env(vec3 d,float r){
  float y=d.y;vec3 c=mix(uMil*.75,uBas*.5,smoothstep(.15+r*.5,-.8,y));c=mix(c,uHaut*.95,smoothstep(-.1-r*.6,.95,y));
  c+=vec3(1.,.985,.95)*2.6*boite(d,normalize(vec3(.25,.95,.35)),vec3(1.,0.,0.),vec2(.95,.42),r);
  c+=vec3(.75,.95,1.)*2.1*boite(d,normalize(vec3(-.93,.18,.42)),vec3(0.,1.,0.),vec2(.95,.2),r);
  c+=vec3(1.,.9,.72)*1.25*boite(d,normalize(vec3(.96,-.05,.3)),vec3(0.,1.,0.),vec2(.8,.12),r);
  return mix(c,c*vec3(.45,.6,.85),uNuit*.6)*uEclat;}
float rrect(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
void main(){
  vec3 N=normalize(vN),V=normalize(uOeil-vP);vec3 base=uBase;float rug=uRug,met=uMetal;vec3 emis=vec3(0.);
  if(uMotif==1||uMotif==2){ /* un écran sous son verre */
    if(vN.z*vN.z+vN.x*vN.x+vN.y*vN.y>0.&&abs(vU.x-.5)<=.5){
      vec2 p=vL.xy-uZone.xy;float sd=uMotif==1?rrect(p,uZone.zw,uCoin):length(p)-uZone.z;
      vec2 u=p/uZone.zw*.5+.5;u.y=1.-u.y;float fw=fwidth(sd);
      float dans=smoothstep(fw*.7,-fw*.7,sd);
      if(dans>0.){
        vec2 g=u;float barre=uMontant; /* sur le téléphone, la barre d'état est au-dessus de la page */
        vec3 c;
        if(barre>0.){ if(u.y<barre)c=texture(uCurseur,vec2(u.x,u.y/barre)).rgb;else{g.y=(u.y-barre)/(1.-barre);c=texture(uEcran,g).rgb;} }
        else c=texture(uEcran,g).rgb;
        if(uPointeur.w>0.){
          vec2 e=(g-uPointeur.xy)*uPixels;
          if(uDoigt>0.){float r=length(e);float R=uDoigt*(1.-.16*uPointeur.z);
            c=mix(c,vec3(1.),(smoothstep(R,R-3.,r)*.36+smoothstep(4.,0.,abs(r-R+2.))*.55)*uPointeur.w);
            c=mix(c,vec3(.02,.12,.2),smoothstep(9.,0.,abs(r-R-3.))*.25*uPointeur.w);}
          if(uOnde.z>0.){float r=length((g-uOnde.xy)*uPixels);float k=uOnde.z;c=mix(c,vec3(.49,.86,.93),smoothstep(7.,0.,abs(r-k*95.))*(1.-k)*.9);}
          if(uDoigt<=0.){vec2 s=e/(74.*(1.-.13*uPointeur.z));if(s.x>=-.08&&s.x<1.&&s.y>=-.08&&s.y<1.){vec4 k=texture(uCurseur,s/1.08+.074);c=mix(c,k.rgb/max(k.a,.001),k.a*uPointeur.w);}}
        }
        emis=lin(c)*uLum*dans;
      }
      base=vec3(.004,.006,.009);rug=.045;met=0.;
    }
  } else if(uMotif==3){ /* bracelet de sport : rainures dans la longueur, grain mat */
    float r=abs(fract((vU.x-.5)*7.)-.5);float dedans=smoothstep(.46,.4,abs(vU.x-.5));
    base*=mix(1.,.62+.38*smoothstep(.02,.16,r),dedans);rug+=.08*h2(floor(vL.xy*90.));
    N=normalize(N+vec3((fract((vU.x-.5)*7.)-.5>0.?1.:-1.)*smoothstep(.16,.03,r)*.35*dedans,0.,0.));
  } else if(uMotif==4){ /* acier brossé en rond */
    float a=atan(vL.y,vL.x);rug+=.07*bruit(vec2(a*220.,length(vL.xy)*60.));
  } else if(uMotif==5){ /* flotteurs de ligne d'eau */
    base=vI<.5?vec3(.74,.035,.05):vI<1.5?vec3(.012,.11,.62):vec3(.86,.9,.92);
  } else if(uMotif==6){ /* touches et pavé : plus sombres vers les bords */
    base*=.9+.1*vU.y;
  }
  float nv=max(dot(N,V),.001);vec3 R=reflect(-V,N);
  vec3 F0=mix(vec3(.04),base,met);vec3 F=F0+(max(vec3(1.-rug),F0)-F0)*pow(1.-nv,5.);
  vec3 spec=env(R,rug)*F;vec3 dif=base*(1.-met)*(env(N,1.)*.85+uMil*.12);
  /* le soleil à travers l'eau */
  vec3 L=normalize(vec3(.35,.9,.45)),H=normalize(L+V);float nl=max(dot(N,L),0.),a=max(rug*rug,.002),nh=max(dot(N,H),0.);
  float D=a*a/(3.14159*pow(nh*nh*(a*a-1.)+1.,2.));vec3 sol=vec3(1.25,1.2,1.08)*(1.-uNuit*.8);
  float cs=caus(vP.xz*.035+vP.y*.012,uT*1.05)*uCaus;
  vec3 c=dif+spec+(base*(1.-met)/3.14159*nl+min(D*.25,6.)*F*nl)*sol*(1.+cs*2.5);
  c+=uHaut*cs*(.1+.5*max(N.y,0.))*(uMotif==1||uMotif==2?.05:1.)*mix(base+.06,vec3(.8),met);
  o=vec4(c+emis,1.)*uOpacite;}`;

/** Une image ou des lettres, posées à plat (en 2D) ou dans l'espace. */
export const CARTE_VS = /* glsl */ `#version 300 es
uniform mat4 uMVP;uniform vec4 uRect,uSrc;out vec2 uv,vQ;
void main(){vec2 p=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vQ=p;uv=mix(uSrc.xy,uSrc.zw,vec2(p.x,1.-p.y));gl_Position=uMVP*vec4(mix(uRect.xy,uRect.zw,p),0.,1.);}`;
export const CARTE_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv,vQ;out vec4 o;uniform sampler2D uTex;uniform vec4 uCouleur,uClip;uniform float uMode,uLum;
void main(){vec2 f=gl_FragCoord.xy;if(f.x<uClip.x||f.y<uClip.y||f.x>uClip.z||f.y>uClip.w)discard;
  vec4 c=texture(uTex,uv);
  if(uMode<.5)o=vec4(uCouleur.rgb*uLum,1.)*c.a*uCouleur.a; /* lettres : la couleur vient d'ici */
  else o=vec4(pow(c.rgb/max(c.a,.001),vec3(2.2))*c.a*uLum,c.a)*uCouleur.a;}`;
/** Un aplat à coins ronds. */
export const APLAT_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv,vQ;out vec4 o;uniform vec4 uCouleur,uClip;uniform vec2 uDim;uniform float uCoin,uLum;
void main(){vec2 f=gl_FragCoord.xy;if(f.x<uClip.x||f.y<uClip.y||f.x>uClip.z||f.y>uClip.w)discard;
  vec2 q=abs((vQ-.5)*uDim)-uDim*.5+uCoin;float d=min(max(q.x,q.y),0.)+length(max(q,0.))-uCoin;float w=fwidth(d);o=vec4(uCouleur.rgb*uLum,1.)*uCouleur.a*smoothstep(w,-w,d);}`;
/** Une prise plein cadre, avec zoom, inclinaison et une lentille d'eau. */
export const PRISE_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec4 uCadre;uniform float uTour,uAspect,uForme,uLum,uT,uOndule;uniform vec3 uRond;
${COMMUN}
void main(){vec2 p=(uv-.5)*vec2(uAspect,1.);float s=sin(uTour),c=cos(uTour);p=mat2(c,-s,s,c)*p/uCadre.z;
  if(uOndule>0.)p+=vec2(sin(p.y*21.+uT*5.)+sin(p.x*13.-uT*3.7),cos(p.x*19.+uT*4.4))*.0035*uOndule;
  if(uRond.z>0.){vec2 e=(uv-uRond.xy)*vec2(uAspect,1.);float r=length(e),k=uRond.z,w=exp(-pow((r-k*1.5)*9.,2.))*(1.-k);p-=normalize(e+1e-5)*w*.07;}
  vec2 g=p/(uForme<uAspect?vec2(uAspect,uAspect/uForme):vec2(uForme,1.))+uCadre.xy;g.y=1.-g.y;vec3 k=lin(texture(uTex,g).rgb);o=vec4(k*uLum,1.);}`;
/** Les bulles : un anneau clair, un éclat, presque rien au milieu. */
export const BULLE_VS = /* glsl */ `#version 300 es
layout(location=3) in vec4 aI;uniform mat4 uVP;uniform vec3 uX,uY;out vec2 q;out float vA;
void main(){q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;vec4 p=uVP*vec4(aI.xyz+(uX*q.x+uY*q.y)*aI.w,1.);vA=clamp(p.w*.05-.25,0.,1.)*exp(-p.w*.004);gl_Position=p;}`;
export const BULLE_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 q;in float vA;out vec4 o;uniform vec3 uHaut;uniform float uForce;
void main(){float r=length(q);if(r>1.)discard;float b=smoothstep(.62,.97,r)*smoothstep(1.,.95,r);float e=exp(-pow(length(q-vec2(-.35,.42))*4.2,2.))+.45*exp(-pow(length(q-vec2(.4,-.45))*5.,2.));
  o=vec4(mix(uHaut,vec3(1.),.55)*(b*.85+e*1.5+.03),0.)*vA*uForce;}`;

/** Les passages d'une scène à l'autre. uX va de 0 (scène d'avant) à 1 (scène d'après). */
export const PASSAGE_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA,uB;uniform float uX,uT,uAspect;uniform int uGenre;
${COMMUN}
float dents(float x,float n,float p){float k=abs(fract(x*n+p)-.5)*2.;return pow(k,.82);}
void main(){vec2 p=uv;vec3 c;
  if(uGenre==1){ /* une vague traverse l'écran ; dans un film debout, elle monte */
    vec2 w=uAspect<1.?p.yx:p;
    float av=uX*1.5-.25;float bord=av+.055*sin(w.y*7.+uT*9.)+.03*sin(w.y*17.-uT*13.)+.05*(fbm(vec2(w.y*5.,uT*2.5))-.5)*2.;
    float d=bord-(w.x*.86+w.y*.14);float pres=exp(-abs(d)*13.);
    vec2 r=vec2(pres*.055*sin(p.y*36.+uT*16.),pres*.045*cos(p.x*32.-uT*13.));
    vec3 a=texture(uA,p+r).rgb,b=texture(uB,p-r+vec2(pres*.03,0.)).rgb;
    c=mix(a,b,smoothstep(-.004,.004,d));
    float ec=smoothstep(.05,.0,abs(d-.012))*smoothstep(.36,.62,fbm(vec2(p.x*46.,p.y*46.*.6)+uT*3.))+smoothstep(.009,0.,abs(d));
    c=mix(c,mix(c,vec3(.12,.7,.82),.55),exp(-max(d,0.)*20.)*step(0.,d));c+=vec3(.85,1.,1.)*clamp(ec,0.,1.);
  } else if(uGenre==2||uGenre==4){ /* un coup de caméra, de côté ou vers le haut */
    float k=uX<.5?4.*uX*uX*uX:1.-pow(-2.*uX+2.,3.)/2.;float v=sin(uX*3.14159);v*=v;c=vec3(0.);
    vec2 dir=uGenre==2?vec2(1.,0.):vec2(0.,-1.);float dep=h2(gl_FragCoord.xy+uT);
    for(int i=0;i<14;i++){float s=(float(i)+dep)/14.-.5;vec2 q=p+dir*(k+s*v*.42);float l=dot(q,dir);if(uGenre==4)l=dot(q,vec2(0.,-1.))+1.;
      vec2 f=fract(q);c+=(l<1.?texture(uA,f).rgb:texture(uB,f).rgb);}
    c/=14.;
  } else if(uGenre==3){ /* éclair : on fonce dedans */
    float a=smoothstep(0.,.5,uX),b=smoothstep(.5,1.,uX);vec2 m=p-.5;c=vec3(0.);float dep=h2(gl_FragCoord.xy+uT);
    for(int i=0;i<12;i++){float s=(float(i)+dep)/12.;if(uX<.5)c+=texture(uA,.5+m*(1.-a*a*(.45+.4*s))).rgb;else c+=texture(uB,.5+m*(1.+pow(1.-b,3.)*(.5*s))).rgb;}
    c/=12.;c+=vec3(.75,.97,1.)*pow(1.-abs(uX*2.-1.),2.4)*2.2;
  } else if(uGenre==5){ /* la mâchoire du requin se referme, puis se rouvre */
    float f=uX<.42?pow(uX/.42,2.6):uX<.56?1.:1.-pow((uX-.56)/.44,.55);float fin=uAspect<1.?.62:1.;float x=(p.x-.5)*(uAspect<1.?1.1:uAspect); /* debout : quatre dents de large, moins longues */
    float courbe=.07*(1.-x*x*.6);float h=.27*fin;
    float hautB=1.02+h-(f*(.52+h*.5))-courbe*f+.0;float basB=-.02-h+(f*(.52+h*.5))+courbe*f;
    float dh=hautB-h*dents(x,3.6,0.);float db=basB+h*dents(x,3.6,.5);
    vec3 dessous=uX<.49?texture(uA,p).rgb:texture(uB,p).rgb;c=dessous;
    float gh=hautB+.055,gb=basB-.055;
    float mh=smoothstep(-.0015,.0015,p.y-dh),mb=smoothstep(-.0015,.0015,db-p.y);
    vec3 dentH=mix(vec3(.93,.97,1.),vec3(.55,.68,.8),smoothstep(dh,gh,p.y)),dentB=mix(vec3(.93,.97,1.),vec3(.55,.68,.8),smoothstep(db,gb,p.y));
    c=mix(c,dentH,mh);c=mix(c,dentB,mb);
    float bh=smoothstep(.012,.008,abs(p.y-dh))*(1.-mh)+0.,bb=smoothstep(.012,.008,abs(p.y-db))*(1.-mb);
    c=mix(c,vec3(.006,.03,.09),clamp(bh+bb,0.,1.));
    vec3 peau=vec3(.008,.035,.1);c=mix(c,peau,smoothstep(-.002,.002,p.y-gh-.03*sin(x*7.)*.5));c=mix(c,peau,smoothstep(-.002,.002,gb-p.y+.03*sin(x*7.+1.)*.5));
    float lis=smoothstep(.008,.004,abs(p.y-gh-.03*sin(x*7.)*.5-.004))+smoothstep(.008,.004,abs(gb-p.y+.03*sin(x*7.+1.)*.5-.004));c=mix(c,vec3(.01,.12,.62),clamp(lis,0.,1.));
  } else c=mix(texture(uA,p).rgb,texture(uB,p).rgb,smoothstep(0.,1.,uX));
  o=vec4(c,1.);}`;

export const COPIE_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform float uK;void main(){o=vec4(texture(uTex,uv).rgb*uK,uK);}`;
export const SEUIL_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPas;uniform float uSeuil;
void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(uTex,uv+vec2(x,y)*uPas).rgb*(x==0?2.:1.)*(y==0?2.:1.);c/=16.;
  if(uSeuil>0.){float m=max(c.r,max(c.g,c.b));c*=smoothstep(uSeuil,uSeuil*1.7,m);}o=vec4(c,1.);}`;
/** L'étalonnage final : halo, liseré de couleur aux bords, vignette, grain. Le blanc des écrans reste blanc. */
export const FINAL_FS = /* glsl */ `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex,uHalo;uniform float uAberr,uHaloK,uVign,uGrain,uGraine,uFlash,uNoir,uSatur;uniform vec2 uTaille;
${COMMUN}
vec3 doux(vec3 x){return mix(x,.78+.22*(1.-exp(-(x-.78)/.22)),step(.78,x));}
void main(){vec2 m=uv-.5;float r2=dot(m,m);vec2 a=m*uAberr*r2*4.;
  vec3 c=vec3(texture(uTex,uv+a).r,texture(uTex,uv).g,texture(uTex,uv-a).b);
  c+=texture(uHalo,uv).rgb*uHaloK;
  c*=1.-uVign*smoothstep(.18,.62,r2);
  c=mix(c,vec3(.8,.97,1.)*1.4,uFlash);
  float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSatur);
  c=doux(max(c,0.))*(1.-uNoir);
  c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  float g=h2(uv*uTaille+uGraine)+h2(uv*uTaille*1.7+uGraine*3.1)-1.;c+=g*uGrain*(1.-.6*l);
  o=vec4(c,1.);}`;
/** L'image rangée comme l'encodeur la veut (NV12, BT.709) : une ligne de points = quatre valeurs. Trois fois moins lourd à relire. */
export const NV12_FS = /* glsl */ `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uTex;uniform vec2 uTaille;const vec3 K=vec3(.2126,.7152,.0722);
vec3 px(int x,int y){return texelFetch(uTex,ivec2(x,int(uTaille.y)-1-y),0).rgb;}
float lum(vec3 c){return (16.+219.*dot(c,K))/255.;}
vec2 teinte(int x,int y){vec3 c=(px(x,y)+px(x+1,y)+px(x,y+1)+px(x+1,y+1))*.25;float l=dot(c,K);return (128.+224.*vec2((c.b-l)/1.8556,(c.r-l)/1.5748))/255.;}
void main(){int x=int(gl_FragCoord.x)*4,y=int(gl_FragCoord.y),H=int(uTaille.y);
  if(y<H)o=vec4(lum(px(x,y)),lum(px(x+1,y)),lum(px(x+2,y)),lum(px(x+3,y)));
  else{y=(y-H)*2;o=vec4(teinte(x,y),teinte(x+2,y));}}`;
