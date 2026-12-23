import { FOCAL } from './ribbon';

export const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec2 edge;
layout(location=2) in vec3 crossSection;
out vec3 direction;
uniform float aspect;
out vec2 strip;
out vec3 world;
void main(){
  direction=crossSection;
  world=position;
  strip=edge;
  gl_Position=vec4(2.*position.x/aspect,-2.*position.y,-position.z*.35,1.-position.z/${FOCAL});
}`;

export const fragment = `#version 300 es
precision highp float;
in vec2 strip;
in vec3 world;
in vec3 direction;
out vec4 outColor;
uniform sampler2D stock;
uniform sampler2D typeplate;
uniform vec2 size;
uniform vec4 lens;
uniform vec4 phase;
uniform vec4 motion;
uniform float aspect;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){
 vec3 t=fract(vec3(p.xyx)*.1031);
 t+=dot(t,t.yzx+33.33);
 return fract((t.x+t.y)*t.z);
}
float word(vec2 uv,float row){
 vec2 pos=clamp(uv,vec2(.002),vec2(.998));
 return texture(typeplate,vec2(pos.x,(pos.y+row)*.25)).r;
}
float lamp(float n,float center,float width){
 return 1.-smoothstep(width*.1,width,abs(n-center));
}
float silver(vec3 normal,vec3 eye,float v,float u,float time){
 vec3 r=reflect(-eye,normal);
 float n=.74*r.y+.26*r.x+.38*r.z;
 float band=sin(n*6.2+r.x*2.1+cos(r.z*3.)+.29*cos(time*.38));
 float edge=pow(1.-sat(abs(dot(eye,normal))),2.);
 float light=.025+.24*pow(.5+band*.5,2.)+.3*lamp(n,-.33,.29);
 light+=.77*lamp(n,.35,.18)+.64*lamp(n,.45,.024);
 light+=.72*lamp(.74*r.x+.48*r.z,-.34,.26)*(.35+.65*sat(r.y+.45));
 light+=.93*lamp(n,-.62,.065)*sat(r.z+.53);
 light+=.83*lamp(n,.8,.028)+.47*lamp(r.y,.41,.035);
 light+=.19*lamp(r.z,.14,.032)+.59*edge;
 light*=.74+.26*cos(3.14*(v-.5))+.11*sin(1.4*u+time*.6);
 return light;
}
void main(){
 float p=lens.x;
 float mx=lens.y,my=lens.z,focus=lens.w;
 float back=phase.x,bend=phase.y,evap=phase.z,flow=phase.w;
 float time=motion.x,style=motion.y,shake=motion.z;
 vec2 screen=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
 // The portrait opens at eye level through eight rotating iris blades.
 float shutter=smoothstep(.025,.835,p);
 float openingRim=-1.;
 float blade=0.;
 if(shutter<1.){
   vec2 center=mix(vec2(mix(.632,.778,smoothstep(.62,1.24,aspect)),.438),vec2(.5,.5),shutter);
   vec2 ray=(screen-center)*vec2(aspect,1.);
   float cell=6.2831853/8.;
   float rotation=atan(ray.y,ray.x)+shutter*1.64;
   float angle=mod(rotation,cell)-.5*cell;
   float depth=length(ray)*cos(angle);
   float radius=(length(vec2(aspect,1.))*.594)*pow(shutter,1.2);
   openingRim=depth-radius;
   float width=.011+sin(shutter*3.14159)*.153;
   blade=openingRim/width;
   if(blade>1.) discard;
   blade+=.13*(angle/cell+.5);
 }
 float v=strip.y;
 float u=strip.x+flow;
 float crossEdge=min(v,1.-v);
 float dust=hash(floor(gl_FragCoord.xy));
 vec3 eye=normalize(vec3(0.,0.,${FOCAL})-world);
 vec3 normal=normalize(direction);
 float shine=silver(normal,eye,v,u,time);
 float value=.0;
 float intensity=smoothstep(.07,.76,bend);
 if(bend<.85){
   vec2 frame=vec2(fract(u+.5),v);
   vec2 cell=(frame-.5)/vec2(.967,.752)+.5;
   float cellNo=mod(floor(u+.5),4.);
   float side=min(cell.x,1.-cell.x);
   float top=min(cell.y,1.-cell.y);
   float offset=min(side,top);
   vec2 lampUV=vec2(mx,my)*.5+.5;
   vec2 delta=(screen-lampUV)*vec2(aspect,1.);
   float iris=focus*(1.-smoothstep(.146,.15,length(delta)));
   vec2 sampleAt=cell-delta*vec2(.39,.68)*iris;
   vec2 frameId=vec2(mod(cellNo,2.),floor(cellNo*.5));
   float opening=1.-smoothstep(.11,.76,p);
   float leaf=floor(screen.x*19.);
   float slit=opening*(.4+.6*cos(.74*leaf+1.7))*.031;
   sampleAt.y+=slit;
   vec2 uv=(frameId+clamp(sampleAt,.002,.998))*.5;
   float photo=texture(stock,uv).r;
   float dark=.018+.032*shine;
   float hole=length(max(abs(vec2(fract(u*12.)-.5,crossEdge-.057)*vec2(.083,.72))-vec2(.018,.011),vec2(0.)))-.003;
   if(hole<0. && bend<.32) discard;
   float trim=lamp(hole,0.,.0018)*.46+lamp(crossEdge,.099,.0018)*.47;
   float lettering=word(vec2(frame.x,clamp((v-.898)/.081,.0,1.)),3.);
   float border=dark+trim+lettering*.71+.12*lamp(crossEdge,.006,.0024);
   float density=smoothstep(.028,.82,photo);
   float image=mix(photo*.63,photo*.81+.09*density,back);
   float titleIn=smoothstep(.39,.9,p)*(1.-smoothstep(1.08,1.64,p));
   if(titleIn>.0){
     float width=min(aspect*.884,1.63);
     float height=clamp(width*.246,.14,.41);
     vec2 textPos=vec2((screen.x-.5)*aspect/width,(screen.y-.416+.17*(1.-titleIn)+.022*my)/height)+.5;
     float mountain=1.-smoothstep(.22,.36,photo);
     float contour=smoothstep(.29,.37,cell.y)*mountain*(1.-smoothstep(.095,.172,abs(cell.x-.505)));
     float type=word(textPos,0.)*(1.-contour)*titleIn*(1.-iris);
     image=mix(image,.964,type);
   }
   image+=.12*iris;
   image*=1.-.33*pow(2.*abs(frame.x-.5),6.);
   value=mix(border,image,smoothstep(-.001,.001,offset));
   value+=back*(.079*shine+.32*lamp(dot(eye,normal),.81,.018)*.4);
   value+=lamp(crossEdge,.0018,.002)*.69;
   float tint=mix(.26,1.,smoothstep(0.,.297,screen.y))*mix(.26,1.,1.-smoothstep(.53,.99,screen.y));
   value*=mix(tint,1.,back);
   value+=.032*(dust-.5);
 }
 if(bend>.04){
   float x=strip.x*(6./7.)+time*.052+shake*.12;
   vec2 stamp=vec2(fract(x),clamp((v-.5)/.847+.5,0.,1.));
   if(!gl_FrontFacing)stamp.x=1.-stamp.x;
   float letters=mix(word(stamp,1.),word(stamp,2.),style);
   float scratches=.008*sin(v*940.)+.011*sin(v*230.)+.034*(dust-.5);
   float body=.088+.87*shine+.17*normal.x+scratches;
   float ink=.018+pow(sat(shine*.54),3.)*.48;
   float stockColor=mix(body,ink,letters);
   if(!gl_FrontFacing)stockColor=mix(body,ink,.94-letters*.74);
   float rim=lamp(crossEdge,.009,.008)+lamp(crossEdge,.038,.003);
   stockColor+=rim*(.32+.4*shine);
   stockColor*=clamp(.82+.48*world.z,.38,1.);
   if(evap>.0){
     float lines=abs(fract(v*42.)-.5);
     float threshold=smoothstep(0.,.61,evap);
     if(lines>mix(.5,.074,threshold))discard;
     stockColor=mix(stockColor,.58+shine*.36,threshold);
   }
   value=mix(value,stockColor,intensity);
 }
 if(openingRim>0.){
   value=.041+.09*dust+lamp(blade,.13,.16)*.41+lamp(blade,.9,.031)*.43+lamp(blade,.73,.017)*.34+.43*pow(max(0.,blade-.27),3.);
   value+=.31*lamp(openingRim,.001,.002);
 }
 outColor=vec4(vec3(value),1.);
}`;
