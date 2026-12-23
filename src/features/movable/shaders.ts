/** 所有姿态写在同一个顶点着色器里。方块数量不变，章节只改变它们的位置、朝向和所携带的画面。 */
export const BLOCK_VERT = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec2 a_cell;
layout(location=3) in vec4 a_rand;
layout(location=4) in vec4 a_sort;
uniform mat4 u_vp;
uniform vec2 u_grid;
uniform float u_aspect,u_t,u_lag,u_arc,u_flip,u_cut,u_focus,u_read,u_index,u_towerX,u_sortMix,u_rim;
uniform vec2 u_flipAxis;
uniform vec3 u_ptr;
uniform vec4 u_hole;
uniform vec4 u_fit[6];
uniform ivec2 u_pose;
uniform sampler2D u_field;
out vec2 v_uv;
out vec2 v_face;
out vec3 v_world;
out vec3 v_nrm;
out float v_depth;
flat out vec4 v_mat; // source, gain, shade, emit
flat out float v_front;
flat out float v_gap;
const float PI=3.14159265359;
struct Pose{vec3 p;vec3 s;vec4 q;vec2 uv;vec2 du;vec3 n;float src;float gain;float shade;float emit;float gap;};
vec4 axis(vec3 a,float r){return vec4(a*sin(r*.5),cos(r*.5));}
vec4 mul(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float hash(float n){return fract(sin(n*91.7)*47453.5);}
vec4 field(ivec2 c){return texelFetch(u_field,clamp(c,ivec2(0),ivec2(u_grid)-1),0);}
float relief(ivec2 c){vec4 f=field(c);return f.g*(.1+f.b);}
void photo(inout Pose o,int slot,vec2 wall){
  vec4 f=u_fit[slot];
  vec2 cell=vec2(float(slot%2),float(slot/2));
  o.uv=(cell+clamp(wall*f.xy+f.zw,.002,.998))/vec2(2.,3.);
  o.du=f.xy/u_grid/vec2(2.,3.);
  o.src=1.;
}
Pose pose(int id){
  Pose o;
  vec2 cell=vec2(2.*u_aspect,2.)/u_grid;
  vec2 wall=(a_cell+.5)/u_grid;
  vec2 xy=vec2((wall.x*2.-1.)*u_aspect,1.-wall.y*2.);
  float d=cell.y*1.1;
  o.p=vec3(xy,-d*.5);o.s=vec3(cell,d);o.q=vec4(0.,0.,0.,1.);o.n=vec3(0.,0.,1.);
  o.uv=wall;o.du=1./u_grid;o.src=0.;o.gain=1.;o.shade=0.;o.emit=0.;o.gap=0.;
  ivec2 c=ivec2(a_cell);
  float near=u_ptr.z*exp(-dot(xy-u_ptr.xy,xy-u_ptr.xy)*16.);
  // 墙一离开正面，边缘就沉进黑场，看不出它的尽头。
  vec2 rim=smoothstep(vec2(0.),vec2(.34,.2),vec2(u_aspect,1.)-abs(xy));
  if(id<=1)o.gain=mix(1.,rim.x*rim.y,u_rim);
  if(id==1){
    float h=relief(c);
    float dx=relief(c+ivec2(1,0))-relief(c-ivec2(1,0)),dy=relief(c+ivec2(0,1))-relief(c-ivec2(0,1));
    o.n=normalize(vec3(-dx*4.2,dy*4.2,1.));
    float z=h*.4+near*.03;
    o.s.z=d+z;o.p.z=(z-d)*.5;
    o.shade=1.;o.gap=1.;
  }else if(id==2){
    float bend=xy.x*.42;
    float e=clamp((u_cut*u_aspect-xy.x+(a_rand.x-.5)*.2+sin(xy.y*2.6)*.05)/.34+.5,0.,1.);
    e=e*e*(3.-2.*e);
    o.p=vec3(sin(bend)/.42,xy.y,(1.-cos(bend))/.42+sin(e*PI)*(.2+.16*a_rand.y)-d*.5);
    o.q=mul(axis(vec3(0.,1.,0.),-bend),axis(vec3(0.,1.,0.),PI*(e<.5?e:e-1.)));
    photo(o,e<.5?0:1,wall);
    o.shade=.3;o.gap=.55;
  }else if(id==3){
    float h=field(c).r;
    float z=h*.44+near*.07*(1.-h);
    o.s.z=d+z;o.p.z=(z-d)*.5;
    o.src=3.;o.gain=mix(.045,.9,h)+near*.03;o.shade=.75-.45*h;o.gap=1.;
    o.s.xy*=mix(.94,.985,h);
  }else if(id==4||id==5){
    if(id==5){
      vec2 to=mix(a_sort.xy,a_sort.zw,u_sortMix);
      vec2 w=(to+.5)/u_grid;
      o.p.xy=vec2((w.x*2.-1.)*u_aspect,1.-w.y*2.);
      o.p.z+=sin(u_sortMix*PI)*(.15+a_rand.z*.7);
    }
    photo(o,2,wall);
    float n2=u_ptr.z*exp(-dot(o.p.xy-u_ptr.xy,o.p.xy-u_ptr.xy)*16.);
    o.p.z+=n2*.16*(.4+a_rand.x);
    o.src=1.2;o.gain=1.02;o.shade=.32;o.gap=.42;
  }else if(id==6){
    float span=u_grid.x/7.;
    // 从格子中心取样：部分显卡的除法会略小于整数，边界列会落到相邻的碑上。
    float work=floor((a_cell.x+.5)/span),column=a_cell.x-work*span;
    float W=.86,H=W*5.125;
    vec2 size=vec2(W/span,H/u_grid.y);
    float r=work-u_focus,far=abs(r);
    float read=work<u_index?1.:(work>u_index?0.:u_read);
    float top=mix(.80,H-.80,read);
    vec3 local=vec3((column+.5)*size.x-W*.5,top-(a_cell.y+.5)*size.y,0.);
    float yaw=clamp(-r*.62,-1.15,1.15);
    float cs=cos(yaw),sn=sin(yaw);
    vec3 at=r>=0.?vec3(u_towerX+r*1.16+min(r,1.)*.12,hash(work+3.)*.5*min(far,1.),-r*1.18):vec3(u_towerX+r*2.5,0.,-r*.95);
    o.p=vec3(local.x*cs,local.y,-local.x*sn)+at;
    o.q=axis(vec3(0.,1.,0.),yaw);
    float press=u_ptr.z*exp(-dot(o.p.xy-u_ptr.xy,o.p.xy-u_ptr.xy)*26.)*step(far,.5);
    o.p+=vec3(sn,0.,cs)*(-press*.07);
    o.s=vec3(size,.12);
    float seg=floor((a_cell.y+.5)*4./u_grid.y),line=a_cell.y-seg*u_grid.y*.25;
    o.uv=vec2((work+(column+.5)/span)/7.,(seg+(line+.5)/(u_grid.y*.25))/4.);
    o.du=vec2(1./span/7.,1./u_grid.y);
    o.src=2.;o.gain=mix(1.,.34,smoothstep(0.,1.2,far))*exp(-max(r-1.,0.)*.28);o.shade=.14;o.gap=mix(.06,.4,min(far,1.));
  }else if(id==7){
    vec2 q=abs(xy-u_hole.xy)-u_hole.zw;
    float inside=step(max(q.x,q.y),0.);
    float away=length(max(q,0.));
    float ring=exp(-away*away*9.)*(1.-inside);
    float wave=sin(xy.x*2.3+xy.y*1.4)*sin(xy.y*2.9-xy.x*.8);
    float z=mix(.05+.05*wave+ring*.2+near*.16,0.,inside);
    o.s.z=d+z+.1;o.p.z=z-o.s.z*.5;
    if(inside<.5)o.s.xy*=.95;
    o.src=3.;o.gain=mix(.085+ring*.12,.93,inside);o.shade=1.-inside;o.emit=inside;o.gap=1.-inside;
    o.n=normalize(vec3(-cos(xy.x*2.3+xy.y*1.4)*.16,-cos(xy.y*2.9-xy.x*.8)*.16,1.));
  }
  return o;
}
void main(){
  Pose A=pose(u_pose.x),B=pose(u_pose.y);
  float edge=mix(a_rand.x,length((a_cell/u_grid-.5)*2.)*.72,.45);
  float k=clamp(u_t*(1.+u_lag)-edge*u_lag,0.,1.);
  k=k*k*k*(k*(k*6.-15.)+10.);
  float air=sin(k*PI);
  vec3 p=mix(A.p,B.p,k)+air*u_arc*vec3((a_rand.y-.5)*1.3,(a_rand.z-.5)*1.1,.25+a_rand.w*1.15);
  vec3 s=mix(A.s,B.s,k);
  if(dot(A.q,B.q)<0.)B.q=-B.q;
  vec4 q=normalize(mix(A.q,B.q,k));
  if(u_flip>.5)q=mul(q,axis(vec3(u_flipAxis,0.),PI*(k<.5?k:k-1.)));
  q=mul(q,axis(normalize(a_rand.yzx-.5+vec3(.001)),air*u_arc*1.5*(a_rand.w-.3)));
  Pose C=A;
  if(k>=.5)C=B;
  vec3 at=a_pos*s;
  vec3 world=p+turn(q,at);
  bool front=a_nrm.z>.5;
  v_front=front?1.:0.;
  v_nrm=turn(q,front?normalize(mix(A.n,B.n,k)):a_nrm);
  v_face=a_pos.xy+.5;
  v_uv=C.uv+vec2(a_pos.x,-a_pos.y)*C.du;
  if(!front)v_uv=C.uv+vec2(a_pos.x,-a_pos.y)*C.du*.9;
  v_depth=.5-a_pos.z;
  v_world=world;
  v_gap=mix(A.gap,B.gap,k);
  v_mat=vec4(C.src,mix(A.gain,B.gain,C.src==A.src&&C.src==B.src?k:step(.5,k)),mix(A.shade,B.shade,k),mix(A.emit,B.emit,k));
  gl_Position=u_vp*vec4(world,1.);
}`;

export const BLOCK_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
in vec2 v_face;
in vec3 v_world;
in vec3 v_nrm;
in float v_depth;
flat in vec4 v_mat;
flat in float v_front;
flat in float v_gap;
uniform sampler2D u_hero,u_lit,u_photos,u_works;
uniform float u_relight,u_fade,u_ready;
uniform vec3 u_light,u_eye,u_tone;
out vec4 color;
void main(){
  vec2 gx=dFdx(v_uv),gy=dFdy(v_uv);
  vec2 fw=fwidth(v_face);
  vec3 c;
  if(v_mat.x<.5)c=mix(textureGrad(u_hero,v_uv,gx,gy).rgb,textureGrad(u_lit,v_uv,gx,gy).rgb,u_relight);
  else if(v_mat.x<1.5){
    c=textureGrad(u_photos,v_uv,gx,gy).rgb;
    if(v_mat.x>1.1)c=pow(c,vec3(1.62)); // 走廊与重排共用一条更硬的曲线
  }
  else if(v_mat.x<2.5)c=mix(vec3(.07),textureGrad(u_works,v_uv,gx,gy).rgb,u_ready);
  else c=vec3(.955,.95,.93);
  c*=v_mat.y;
  vec3 n=normalize(v_nrm),l=u_light-v_world,e=normalize(u_eye-v_world);
  float d2=dot(l,l);l/=sqrt(d2);
  float fall=1./(1.+d2*.55),lamb=max(dot(n,l),0.);
  vec3 h=normalize(l+e);
  float spec=pow(max(dot(n,h),0.),42.);
  if(v_front>.5){
    c=c*mix(1.,.16+2.1*lamb*fall,v_mat.z)+vec3(.34,.335,.32)*spec*fall*v_mat.z*v_gap;
    vec2 m=min(v_face,1.-v_face);
    vec2 line=smoothstep(fw*.2,fw*1.25,m);
    c*=mix(1.,line.x*line.y,.62*v_gap);
  }else{
    float down=exp(-v_depth*2.6);
    c=c*(.10+.46*down*(.35+lamb*fall*1.6))+vec3(.16)*spec*fall;
  }
  c=mix(c,vec3(.955,.95,.93),v_mat.w*v_front);
  color=vec4(max(c,vec3(.0157)),1.)*u_fade;
}`;

export const FIELD_VERT = `#version 300 es
out vec2 v_at;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));v_at=p*2.-1.;gl_Position=vec4(p*2.-1.,.9999,1.);}`;
/** 背景只有光，没有固定底图。颜色取自当前画面，抖动避免暗部断层。 */
export const FIELD_FRAG = `#version 300 es
precision highp float;
in vec2 v_at;
uniform vec3 u_tone;
uniform vec4 u_glow; // x, y, radius, strength
uniform float u_aspect,u_fade;
out vec4 color;
void main(){
  vec2 d=(v_at-u_glow.xy)*vec2(u_aspect,1.)/u_glow.z;
  float g=exp(-dot(d,d));
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  vec3 c=vec3(.0157)+u_tone*g*u_glow.w+grain*.008;
  color=vec4(c,1.)*u_fade;
}`;
