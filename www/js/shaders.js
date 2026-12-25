// Everything the graphics chip runs.
(function (K) {
  const noise = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*vn(p);p=p*2.03+vec3(17.1,9.2,5.7);a*=.5;}return s;}
`;
  const quat = `vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}\n`;
  const full = `out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,.99999,1.);}`;
  K.SHADERS = {
    // The painted sky, drawn once into a cube.
    sky: [full, `in vec2 vUv;out vec4 o;uniform vec3 uX,uY,uZ,uC0,uC1,uC2,uC3,uSun,uSunC,uAxis;uniform float uSeed,uDust;${noise}
void main(){vec2 u=vUv*2.-1.;vec3 d=normalize(uZ+uX*u.x+uY*u.y),s=vec3(uSeed*7.3,uSeed*3.1,uSeed*5.9);
float q=fbm(d*1.3+s,5),w=fbm(d*2.4+s+q*1.9,6),r=fbm(d*5.5-s+w*1.3,6);
float band=exp(-pow(abs(dot(d,uAxis))*1.75+(q-.5)*1.5,2.)*2.6);
vec3 c=mix(uC0,uC1,smoothstep(.25,.72,q));c=mix(c,uC2,smoothstep(.42,.8,w)*band);c+=uC3*pow(smoothstep(.38,.86,w*.6+r*.4),2.2)*band*1.7;
float lane=smoothstep(.46,.62,fbm(d*3.1+s*1.7+r*.55,6));c*=1.-lane*uDust*(.35+.65*band);
float a=max(dot(d,uSun),0.);c+=uSunC*(pow(a,7.)*.10+pow(a,60.)*.26)*(1.-lane*.5*uDust);
float fine=fbm(d*11.+w*2.4-s,5);c*=.45+1.15*smoothstep(.22,.78,fine)*mix(.8,1.25,r);c=pow(max(c,0.),vec3(1.18))*1.35;c+=(h21(gl_FragCoord.xy+u)-.5)/420.;o=vec4(sqrt(max(c,0.)),1.);}`],
    back: [`uniform mat4 uInv;out vec3 vD;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(p,.99999,1.);vec4 a=uInv*vec4(p,1.,1.);vD=a.xyz/a.w;}`,
      `in vec3 vD;out vec4 o;uniform samplerCube uSky;uniform vec3 uSun,uSunC;uniform float uSunR;void main(){vec3 d=normalize(vD),c=textureLod(uSky,d,0.).rgb;c*=c;float a=acos(clamp(dot(d,uSun),-1.,1.))/uSunR;c+=uSunC*(smoothstep(1.05,.93,a)*22.+.55/(1.+a*a*.5)+.05/(1.+a*.12));o=vec4(c,1.);}`],
    star: [`layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;uniform float uPx;out vec4 vC;void main(){gl_Position=(uVP*vec4(aP.xyz,0.)).xyww*vec4(1,1,.9999,1);gl_PointSize=max(1.5,aP.w*uPx);vC=aC;}`,
      `in vec4 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float d=length(p);float s=exp(-d*d*9.)+max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))*.25*vC.a+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x))*.25*vC.a;o=vec4(vC.rgb*s,0.);}`],
    // Specks that drift past, so that open space has a sense of speed.
    dust: [`layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec3 uEye;uniform float uBox,uPx;out float vA;void main(){vec3 p=mod(aP*uBox-uEye,vec3(uBox))-uBox*.5;float l=length(p);gl_Position=uVP*vec4(p+uEye,1.);vA=smoothstep(uBox*.5,uBox*.2,l)*smoothstep(uBox*.02,uBox*.1,l);gl_PointSize=clamp(uPx*uBox*.0016/l*400.,1.,3.5);}`,
      `in float vA;out vec4 o;uniform vec3 uCol;void main(){float d=length(gl_PointCoord*2.-1.);o=vec4(uCol*vA*max(0.,1.-d)*.8,0.);}`],
    planet: [`layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec3 uAt;uniform float uR;out vec3 vN;out vec3 vW;void main(){vN=normalize(aP);vW=uAt+vN*uR;gl_Position=(uVP*vec4(vW,1.)).xyww*vec4(1,1,.9998,1);}`,
      `in vec3 vN,vW;out vec4 o;uniform vec3 uEye,uSun,uSunC,uP0,uP1,uP2,uAir;uniform float uSeed,uGas,uTime;${noise}
void main(){vec3 n=normalize(vN),v=normalize(uEye-vW),s=vec3(uSeed*3.7);vec3 q=n*vec3(1.6,mix(1.6,7.,uGas),1.6)+s;float a=fbm(q+fbm(q*1.7,4)*mix(1.4,.6,uGas),6),b=fbm(n*vec3(9.,mix(9.,34.,uGas),9.)+s+a*2.,5);
vec3 c=mix(uP0,uP1,smoothstep(.36,.62,a));c=mix(c,uP2,smoothstep(.5,.75,b)*.55);float cl=(1.-uGas)*smoothstep(.52,.72,fbm(n*3.4+s*2.+vec3(uTime*.002,0,0)+a,6));c=mix(c,vec3(.86),cl*.8);
float l=dot(n,uSun),day=smoothstep(-.12,.35,l);float f=pow(1.-max(dot(n,v),0.),3.);vec3 e=c*day*uSunC*1.5*max(l+.1,0.);e+=uAir*(f*1.6+.08)*smoothstep(-.35,.45,l)*uSunC;e+=(1.-uGas)*vec3(1.,.62,.28)*smoothstep(.62,.7,b)*smoothstep(.12,-.1,l)*.35*smoothstep(.5,.6,a);o=vec4(e,1.);}`],
    air: [`layout(location=0)in vec3 aP;uniform mat4 uVP;uniform vec3 uAt;uniform float uR;out vec3 vN;out vec3 vW;void main(){vN=normalize(aP);vW=uAt+vN*uR*1.07;gl_Position=(uVP*vec4(vW,1.)).xyww*vec4(1,1,.99985,1);}`,
      `in vec3 vN,vW;out vec4 o;uniform vec3 uEye,uSun,uSunC,uAir;void main(){vec3 n=normalize(vN),v=normalize(uEye-vW);float f=pow(max(-dot(n,v),0.)*2.6,3.2);o=vec4(uAir*uSunC*f*.55*smoothstep(-.4,.5,dot(n,uSun)),0.);}`],
    // Ships, stations and rocks.
    hull: [`layout(location=0)in vec3 aP;layout(location=1)in float aM;layout(location=2)in vec4 aN;layout(location=3)in vec4 iP;layout(location=4)in vec4 iQ;layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;
uniform mat4 uVP;uniform float uFar;out vec3 vO;out vec3 vW;out vec3 vN;out vec3 vNo;out float vAo;flat out int vM;flat out vec4 vA;flat out vec4 vB;${quat}
void main(){vO=aP*uFar;vNo=aN.xyz;vAo=aN.w;vec3 w=turn(iQ,vO*iP.w)+iP.xyz;vW=w;vN=turn(iQ,aN.xyz);vM=int(aM+.5);vA=iA;vB=iB;gl_Position=uVP*vec4(w,1.);}`,
      `in vec3 vO,vW,vN,vNo;in float vAo;flat in int vM;flat in vec4 vA,vB;out vec4 o;
uniform vec3 uEye,uSun,uSunC,uFill,uFillC;uniform float uFar,uTime,uShadeR,uAmb;uniform samplerCube uSky;uniform sampler2DShadow uShade;uniform mat4 uShadeM;uniform vec3 uPal[15];uniform vec4 uLit[4];uniform vec3 uLitC[4];${noise}
// Plates: returns the gap between them, and a number for each.
// Long panels in strakes: some strakes are split in two, some panels run on past the next seam, and seams differ in depth.
vec2 plates(vec2 p,float s){p/=s;float R=floor(p.y),y=fract(p.y),two=step(.55,h11(R+17.));float r=R*2.+two*step(.38,y);float cut=mix(y,y<.38?y/.38:(y-.38)/.62,two);p.x=p.x*(.16+.42*h11(r+3.)*h11(r+3.))+h11(r)*9.;float c=floor(p.x),fx=fract(p.x),j=step(.62,h21(vec2(floor(c*.5),r+5.)));if(j>.5){fx=fract(p.x*.5);c=floor(p.x*.5)+.5;}vec2 f=vec2(fx,cut),w=fwidth(p)*vec2(1.2-.6*j,1.2+two)+vec2(.006,.02),e=smoothstep(vec2(0),w,f)*smoothstep(vec2(0),w,1.-f);float a=clamp(1.6-max(w.x,w.y)*3.5,0.,1.),h=h21(vec2(c,r));e=mix(vec2(1),e,vec2(.45+.55*h11(r+9.),.35+.65*h11(R+2.)));return vec2(mix(1.,min(e.x,e.y),a),mix(.5,h,clamp(a*1.4,0.,1.)));}
float shade(vec3 n){if(uShadeR<=0.)return 1.;vec4 q=uShadeM*vec4(vW+n*uShadeR*.0035,1.);vec3 p=q.xyz*.5+.5;if(p.x<=.0||p.y<=.0||p.x>=1.||p.y>=1.||p.z>=1.)return 1.;vec2 t=1./vec2(textureSize(uShade,0));p.z-=.0012;float s=0.;for(int i=0;i<4;i++)s+=texture(uShade,vec3(p.xy+(vec2(i&1,i>>1)*1.6-.8)*t,p.z));vec2 f=abs(p.xy-.5)*2.;return mix(s*.25,1.,smoothstep(.85,1.,max(f.x,f.y)));}
void main(){
 float z=vO.z/uFar;if(vA.y<1.5&&z>vA.y)discard;
 vec3 n=normalize(vN),v=normalize(uEye-vW),an=abs(vNo);float dist=length(uEye-vW);int f=int(vA.x+.5)*5;
 vec2 uv=an.x>an.y&&an.x>an.z?vO.zy:an.y>an.z?vO.zx:vO.xy;
 vec3 c,e=vec3(0);float rough=.5,metal=.15,ao=vAo*vAo,live=step(-.5,vB.y);
 if(vM==7){ // rock
  vec3 p=vO*.42+vA.w*31.;float d=clamp(40./dist*vB.w*.1+.35,.0,1.);float a=fbm(p,5),b=fbm(p*4.3,4);vec3 g=vec3(fbm(p*2.2+vec3(.12,0,0),4),fbm(p*2.2+vec3(0,.12,0),4),fbm(p*2.2+vec3(0,0,.12),4))-fbm(p*2.2,4);n=normalize(n-g*3.4);
  c=mix(uPal[f],uPal[f+1],smoothstep(.3,.65,a))*(.55+.75*b);rough=.92;metal=0.;float vein=smoothstep(.035,.0,abs(fbm(p*.8+4.,4)-.47))*smoothstep(.45,.6,a);vec3 ore=uPal[f+3];c=mix(c,ore*.5,vein*vA.z);e+=ore*vein*vA.z*vA.z*(.32+.22*sin(uTime*1.3+vA.w*9.));
 }else{
  float s=clamp(uFar*.085,.9,13.);vec2 a=plates(uv,s),b=plates(uv*vec2(1.,1.4)+7.,s*.31);float far=smoothstep(uFar*22.,uFar*6.,dist);float gap=mix(1.,(.5+.5*a.x)*(.72+.28*b.x),far);
  float grime=fbm(vec3(uv*vec2(.35,2.)/s,vA.w*7.),4),tone=(.82+.3*a.y)*(.92+.16*b.y);c=uPal[f]*tone*mix(1.,.66+.6*grime,.75);rough=.42+.3*b.y;
  if(vM==1||vM==5){vec3 k=vM==1?uPal[f+1]:uPal[f+2];float worn=smoothstep(.34,.4,grime+.12*a.y);c=mix(uPal[f]*.55,k*tone,worn);rough=vM==1?.36:.45;if(int(vA.x+.5)==1){metal=vM==1?.95:.6;rough=.3+.2*b.y;}}
  if(vM==2){c=uPal[f]*.16+vec3(.018);rough=.38;metal=.6;}
  c*=gap;
  if(vM==3){float g=max(vB.y,0.)*live;e+=live*mix(uPal[f+3],vec3(1),.12)*(.2+g*3.);c=vec3(0);}
  if(vM==4){vec2 w=fract(uv/vec2(uFar>60.?2.6:1.3,8.));e+=uPal[f+4]*(uFar>25.?step(.18,w.x)*step(w.x,.82):1.)*(uFar>25.?2.2:.75)*(.8+.3*b.y);c*=.1;}
  if(vM==6){float bar=smoothstep(.0,.12,abs(fract(uv.x/(s*1.7))-.5))*.7+.3;float slab=step(.5,h21(floor(uv/vec2(s*.5,s*.22))));e+=mix(uPal[f+3],uPal[f+4],.35)*(.18+.5*b.y*slab+.25*slab)*bar;c*=.35;}
  if(vM==0&&uFar>30.){vec2 g=uv/vec2(1.15,1.5),q=floor(g);float row=step(.86,h21(vec2(q.y,floor(uv.x/s/1.7)+vA.w)))*step(an.y,.8);vec2 w=fract(g);float on=step(.42,h21(q+vA.w*3.))*row*step(.25,w.x)*step(w.x,.8)*step(.3,w.y)*step(w.y,.68);float k=max(fwidth(g.x),fwidth(g.y));e+=uPal[f+4]*mix(on*1.8,row*.22,smoothstep(.3,.8,k))*step(k,3.);}
  if(vA.z>.02){float t=fbm(vO*6./s*.35+vA.w*5.,4),d=vA.z;float burn=smoothstep(1.02-d*.75,.9-d*.75,1.-t);c*=1.-burn*.88;float hot=smoothstep(.06,.0,abs(1.-t-(1.-d*.72)))*smoothstep(.45,.9,d);e+=vec3(1.,.32,.06)*hot*(1.6+sin(uTime*7.+t*40.));}
 }
 if(vM!=7)e*=mix(vA.z>.5?.0:1.,1.,live);
 vec3 h=normalize(uSun+v);float nl=max(dot(n,uSun),0.),nv=max(dot(n,v),.001),nh=max(dot(n,h),0.),al=rough*rough,d2=nh*nh*(al*al-1.)+1.,D=al*al/(3.1416*d2*d2),k=al*.5+.0001,G=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));vec3 F0=mix(vec3(.04),c,metal),F=F0+(1.-F0)*pow(1.-max(dot(h,v),0.),5.);
 float s=nl>0.?shade(n):0.;s*=smoothstep(0.,.45,vAo);vec3 L=(c*(1.-metal)*.32+min(D*G,14.)*F)*nl*s*uSunC*4.2;
 vec3 am=textureLod(uSky,n,6.).rgb;am*=am;vec3 rf=textureLod(uSky,reflect(-v,n),1.5+rough*6.).rgb;rf*=rf;
 L+=c*(am*2.2+uAmb)*ao*.62;L+=rf*(F0+(1.-F0)*pow(1.-nv,5.)*(1.-rough*.6))*ao*2.2;
 float fl=max(dot(n,uFill)*.6+.4,0.);L+=c*uFillC*fl*fl*ao;L+=uFillC*pow(1.-nv,4.)*fl*.35*ao;
 for(int i=0;i<4;i++){if(uLit[i].w<=0.)continue;vec3 q=uLit[i].xyz-vW;float r=length(q);L+=(c+.04)*uLitC[i]*max(dot(n,q/r)*.75+.25,0.)*pow(max(0.,1.-r/uLit[i].w),2.);}
 L+=e;L=mix(L,vec3(1.,.95,.9)*1.6,vB.x*.35);
 if(vA.y<1.5){float g=smoothstep(.07,.0,vA.y-z);L+=vec3(.35,.7,1.)*g*g*9.;}
 o=vec4(L,1.);}`],
    shadow: [`layout(location=0)in vec3 aP;layout(location=3)in vec4 iP;layout(location=4)in vec4 iQ;layout(location=5)in vec4 iA;uniform mat4 uVP;uniform float uFar;${quat}void main(){gl_Position=uVP*vec4(turn(iQ,aP*uFar*iP.w)+iP.xyz,1.);if(iA.y<1.5)gl_Position=vec4(2.,2.,2.,1.);}`, `void main(){}`],
    // The bubble of a shield, seen only round the place that was hit.
    shield: [`layout(location=0)in vec3 aP;layout(location=3)in vec4 iP;layout(location=4)in vec4 iQ;layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;uniform mat4 uVP;out vec3 vO,vN,vW;flat out vec4 vA,vB;${quat}void main(){vO=aP;vA=iA;vB=iB;vN=turn(iQ,normalize(aP/iB.xyz));vW=turn(iQ,aP*iB.xyz)+iP.xyz;gl_Position=uVP*vec4(vW,1.);}`,
      `in vec3 vO,vN,vW;flat in vec4 vA,vB;out vec4 o;uniform vec3 uEye,uPal[15];uniform float uTime;${noise}void main(){vec3 v=normalize(uEye-vW);float d=1.-dot(normalize(vO),vA.xyz),a=vA.w;float ring=exp(-pow((d-(1.-a)*.9)*7.,2.));float hex=abs(sin(vO.x*24.)+sin(vO.y*24.+vO.x*9.)+sin(vO.z*24.))*.4;float s=(ring*.9+exp(-d*7.)*1.6*a)*(.35+hex)*a;s*=.5+pow(1.-abs(dot(normalize(vN),v)),1.5);o=vec4(uPal[int(vB.w+.5)*5+3]*s*1.5,0.);}`],
    // Lines with width: shots, beams and trails. Each is a strip that turns to face the eye.
    line: [`layout(location=0)in vec4 iA;layout(location=1)in vec4 iB;layout(location=2)in vec4 iC;uniform mat4 uVP;uniform vec3 uEye;uniform float uPx;out vec2 vU;out float vL;flat out vec4 vC;flat out float vK;void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vec3 p=mix(iA.xyz,iB.xyz,c.y),d=iB.xyz-iA.xyz;vL=length(d);vec3 e=uEye-p;vec3 s=normalize(cross(d,e)+1e-5);float w=max(iA.w,length(e)*uPx);gl_Position=uVP*vec4(p+s*(c.x*2.-1.)*w,1.);vU=vec2(c.x*2.-1.,c.y);vC=vec4(iC.rgb,iC.a*min(1.,iA.w/w*1.6));vK=iB.w;}`,
      `in vec2 vU;in float vL;flat in vec4 vC;flat in float vK;out vec4 o;uniform float uTime;${noise}void main(){float a=abs(vU.x),g;vec3 c=vC.rgb;
if(vK<.5){g=exp(-a*a*7.)*smoothstep(0.,.25,vU.y)*smoothstep(1.,.86,vU.y);c=mix(c,vec3(1),exp(-a*a*30.)*.8);g*=3.;}
else if(vK<1.5){float n=vn(vec3(vU.y*vL*.06-uTime*22.,a*3.,uTime*9.));g=exp(-a*a*5.)*(.5+.6*n)+exp(-a*a*60.)*3.2;c=mix(c,vec3(1),exp(-a*a*50.)*.85);g*=1.6;}
else if(vK<2.5){g=exp(-a*a*6.)*(.4+.6*step(.4,fract(vU.y*vL*.03-uTime*2.)));}
else{g=exp(-a*a*20.);}
o=vec4(c*g*vC.a,0.);}`],
    trail: [`layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;out vec4 vC;out float vS;void main(){gl_Position=uVP*vec4(aP.xyz,1.);vS=aP.w;vC=aC;}`, `in vec4 vC;in float vS;out vec4 o;void main(){float a=1.-abs(vS);float g=a*a*(.55+a*1.2);o=vec4(mix(vC.rgb,vec3(1),pow(a,5.)*vC.a*.7)*g*vC.a*1.7,0.);}`],
    // Puffs, sparks, fireballs and rings.
    puff: [`layout(location=0)in vec4 iP;layout(location=1)in vec4 iC;layout(location=2)in vec4 iK;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vU;flat out vec4 vC,vK;void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;float s=sin(iK.y),k=cos(iK.y);vec2 r=vec2(c.x*k-c.y*s,c.x*s+c.y*k);gl_Position=uVP*vec4(iP.xyz+(uR*r.x+uU*r.y)*iP.w,1.);vU=c;vC=iC;vK=iK;}`,
      `in vec2 vU;flat in vec4 vC,vK;out vec4 o;uniform float uTime;${noise}void main(){float d=length(vU);if(d>1.)discard;float t=vK.z;
if(vK.x<.5){float g=exp(-d*d*5.)-.0067;o=vec4(vC.rgb*g*vC.a,0.);} // glow
else if(vK.x<1.5){vec3 p=vec3(vU*1.9,vK.w*17.+t*1.4);float n=fbm(p+fbm(p*1.8,3)*1.4,5);float e=smoothstep(0.,.5,n+.62-d*.95-t*.72);float hot=clamp((n*1.7-t*1.15)+.42,0.,1.);vec3 c=mix(vec3(.05,.035,.03),vC.rgb,smoothstep(.1,.55,hot));c=mix(c,vec3(1.,.93,.75)*3.4,smoothstep(.55,1.,hot));float a=e*(1.-smoothstep(.6,1.,t));o=vec4(c*a*(.4+hot*2.4)*vC.a,a*mix(.75,.2,hot)*vC.a);} // fire
else if(vK.x<2.5){float w=.05+.1*(1.-t);float r=exp(-pow((d-.86)/w,2.));o=vec4(vC.rgb*r*(1.-t)*(1.-t)*vC.a,0.);} // ring
else if(vK.x<3.5){float n=fbm(vec3(vU*1.5,vK.w*9.),5);float a=smoothstep(1.,.15,d+(n-.5)*.9)*vC.a;o=vec4(vC.rgb*a*(.5+n),a*.55);} // cloud
else{float g=max(0.,1.-abs(vU.y)*14.)*pow(1.-abs(vU.x),2.)+exp(-d*d*22.)*1.4;o=vec4(vC.rgb*g*vC.a,0.);} // flare
}`],
    // The movement disc and the plane of the sensors view.
    disc: [`uniform mat4 uVP;uniform vec3 uAt;uniform float uR;out vec2 vU;void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;vU=c;gl_Position=uVP*vec4(uAt+vec3(c.x,0,c.y)*uR,1.);}`,
      `in vec2 vU;out vec4 o;uniform vec3 uCol;uniform float uA,uStep,uTime;void main(){float d=length(vU);if(d>1.)discard;float w=fwidth(d),g=d/uStep,r=abs(fract(g-.5)-.5)/fwidth(g);float a=(1.-min(r,1.))*.4*step(d,.95)+(1.-smoothstep(0.,w*1.6,abs(1.-d-w*2.)))*.62;float an=atan(vU.y,vU.x)/6.28318*24.,k=abs(fract(an-.5)-.5)/fwidth(an);a+=(1.-min(k,1.))*.16*smoothstep(.04,.12,d);a+=.035+.05*pow(d,6.);o=vec4(uCol*a*uA,0.);}`],
    // The skin of light inside a jump gate, and the hole at Charybdis.
    pool: [`uniform mat4 uVP;uniform vec3 uAt,uX,uY;uniform float uR;out vec2 vU;void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;vU=c;gl_Position=uVP*vec4(uAt+(uX*c.x+uY*c.y)*uR,1.);}`,
      `in vec2 vU;out vec4 o;uniform float uTime,uA,uKind;uniform vec3 uCol;${noise}void main(){float d=length(vU);if(d>1.)discard;float a=atan(vU.y,vU.x);
if(uKind<.5){float n=fbm(vec3(vU*3.+vec2(cos(a+d*5.-uTime),sin(a+d*5.-uTime))*.5,uTime*.35),5);float g=pow(n,2.2)*2.4*smoothstep(1.,.86,d)+exp(-pow((d-.96)/.03,2.))*1.6;o=vec4(uCol*g*uA,.25*uA*smoothstep(1.,.9,d));}
else{float r=d*6.;float hole=smoothstep(1.02,.96,r);float y=vU.y*4.2+vU.x*.7,q=length(vec2(vU.x,y));float n=fbm(vec3(cos(atan(y,vU.x)+uTime*.35/max(q,.15)+8./max(q,.2)*.12)*q*7.,sin(atan(y,vU.x)+uTime*.35/max(q,.15)+8./max(q,.2)*.12)*q*7.,1.),5);
float disc=smoothstep(.2,.27,q)*smoothstep(1.,.3,q)*pow(n*1.7,2.2);float front=vU.y*4.2+vU.x*.7<0.?1.:0.;float ring=exp(-pow((r-1.12)/.075,2.))*3.+exp(-pow((r-1.35)/.22,2.))*.7;vec3 hot=mix(uCol,vec3(1.,.92,.8),smoothstep(.55,.2,q));vec3 c=hot*disc*2.6*(1.+.6*vU.x);c*=mix(1.-hole,1.,front);c+=hot*ring*(1.-hole*.7);o=vec4(c*uA,max(hole*(1.-front*min(1.,disc*3.)),min(1.,disc)*.5)*uA);}}`],
    // After the picture: bright parts bleed, then colour and grain.
    down: [full, `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform float uCut;void main(){vec2 t=1./vec2(textureSize(uT,0));vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 s=min(texture(uT,vUv+vec2(x,y)*t*1.2).rgb,vec3(40.));c+=s/(1.+dot(s,vec3(.3))*step(.001,uCut));}c/=9.;if(uCut>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uCut*.35,uCut,l);c=c/max(.12,1.-dot(c,vec3(.3))*.92);}o=vec4(c,1.);}`],
    up: [full, `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){vec2 t=1./vec2(textureSize(uT,0));vec3 c=texture(uT,vUv).rgb*4.;c+=(texture(uT,vUv+vec2(t.x,0)).rgb+texture(uT,vUv-vec2(t.x,0)).rgb+texture(uT,vUv+vec2(0,t.y)).rgb+texture(uT,vUv-vec2(0,t.y)).rgb)*2.;c+=texture(uT,vUv+t).rgb+texture(uT,vUv-t).rgb+texture(uT,vUv+vec2(t.x,-t.y)).rgb+texture(uT,vUv+vec2(-t.x,t.y)).rgb;o=vec4(c/16.*uK,1.);}`],
    grade: [full, `in vec2 vUv;out vec4 o;uniform sampler2D uT,uB;uniform float uTime,uDim,uAlpha;uniform vec3 uTint;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=texture(uT,vUv).rgb+texture(uB,vUv).rgb*.16;float l0=dot(c,vec3(.3,.6,.1));c=mix(c,c*uTint,.5);vec2 q=vUv-.5;c*=1.-dot(q,q)*.75;c*=uDim*1.12;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.1);c+=(h(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022*(1.-uAlpha);o=vec4(c,mix(1.,texture(uT,vUv).a,uAlpha));}`],
  };
})(globalThis.K);
