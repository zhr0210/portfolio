/**
 * 坐标约定：z = 0 平面上，画面半高为 1，半宽为画幅比。
 * 颜色全程按 sRGB 原值计算和输出，保证与页面里的 DOM 图片一致。输出为预乘 alpha。
 */
const COMMON = /* glsl */ `
precision highp float;
#define PI 3.14159265359
#define TAU 6.28318530718
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
const vec3 MOON = vec3(.985, .984, .972);
`;
/** 以圆心为中心的方片，vP 的 1 就是圆的半径。 */
const PATCH = /* glsl */ `
uniform vec3 uDisc; uniform float uReach;
varying vec2 vP;
void main(){ vP = position.xy * uReach; gl_Position = projectionMatrix * viewMatrix * vec4(uDisc.xy + vP * uDisc.z, 0., 1.); }`;

/** 光：英雄页里是一团柔光，滚动后收成一个清晰的圆。 */
export const orb = {
  vertex: PATCH,
  fragment: /* glsl */ `${COMMON}
uniform vec3 uDisc; uniform float uReach, uCrisp, uHalo, uPower, uPixel;
varying vec2 vP;
float hero(float d){
  float a = d < .11 ? mix(1., .9, d / .11) : d < .25 ? mix(.9, .65, (d - .11) / .14)
    : d < .42 ? mix(.65, .36, (d - .25) / .17) : d < .59 ? mix(.36, .15, (d - .42) / .17)
    : d < .75 ? mix(.15, .04, (d - .59) / .16) : d < .9 ? mix(.04, .004, (d - .75) / .15)
    : mix(.004, 0., clamp((d - .9) / .1, 0., 1.));
  float o = d / 1.27;
  float b = o < .46 ? mix(.06, .017, o / .46) : mix(.017, 0., clamp((o - .46) / .39, 0., 1.));
  return a * .66 + b;
}
void main(){
  float d = length(vP);
  float aa = 1.4 * uPixel / uDisc.z;
  float disc = 1. - smoothstep(1. - aa, 1. + aa, d);
  float far = max(0., d - 1.);
  float halo = uHalo * (.3 * exp(-far * 3.6) + .1 * exp(-far * 1.1)) * (1. - disc);
  halo *= 1. - smoothstep(.62, 1., d / uReach);
  float dither = (hash(gl_FragCoord.xy) - .5) / 190.;
  float soft = max(0., hero(d) + dither);
  float light = mix(soft, disc + halo + dither * step(.002, halo), uCrisp) * uPower;
  float cover = mix(soft, disc, uCrisp) * min(1., uPower);
  gl_FragColor = vec4(MOON * light, cover);
}`,
};

/**
 * 雕塑：两张底稿一正一侧相交。正面只看见第一个字，侧面只看见第二个字。
 * 坐标：物体在原点，半个字高为 1；人绕着 y 轴走。
 */
export const form = {
  vertex: PATCH,
  fragment: /* glsl */ `${COMMON}
uniform vec3 uDisc; uniform sampler2D uSpell, uNext;
uniform float uMorph, uFade, uPixel, uGrow, uSpan; uniform vec2 uView; uniform vec3 uLamp;
varying vec2 vP;
const vec3 RED = vec3(1., .29, .11);
vec2 plate(vec2 a, vec2 b){
  vec2 ua = vec2(a.x, -a.y) / (2. * uSpan) + .5, ub = vec2(b.x, -b.y) / (2. * uSpan) + .5;
  float p = texture2D(uSpell, ua).r, q = texture2D(uSpell, ub).g;
  if (uMorph > .001) { p = mix(p, texture2D(uNext, ua).r, uMorph); q = mix(q, texture2D(uNext, ub).g, uMorph); }
  return vec2(p, q);
}
float map(vec3 p){
  vec2 d = plate(p.xy, vec2(-p.z, p.y));
  float cut = max(d.x, d.y);
  /* 出场：从一个球里慢慢凿出来 */
  return uGrow < .999 ? max(cut - (1. - uGrow) * .5, length(p) - mix(.12, 1.8, uGrow)) : cut;
}
vec2 box(vec3 ro, vec3 rd, float r){
  vec3 m = 1. / rd, n = m * ro, k = abs(m) * r, a = -n - k, b = -n + k;
  return vec2(max(max(a.x, a.y), a.z), min(min(b.x, b.y), b.z));
}
/** 墙上的光圈：一个圆，中间是影子。 */
float pool(vec2 q, float d){
  float r = length(q);
  float round = 1. - smoothstep(1.3, 1.325, r);
  float soft = smoothstep(-.012, .028, d);
  return round * mix(.035, 1., soft) * (1. - .34 * r);
}
void main(){
  float cy = cos(uView.x), sy = sin(uView.x), cx = cos(uView.y), sx = sin(uView.y);
  vec3 eye = vec3(sy * cx, sx, cy * cx);
  vec3 right = vec3(cy, 0., -sy), up = cross(eye, right);
  float far = 24.;
  vec3 ro = eye * far, rd = normalize(-eye * far + right * vP.x + up * vP.y);
  vec4 o = vec4(0.);
  /* 只有站在墙角，才同时看得见两面影子 */
  float near45 = smoothstep(.7, .96, 2. * abs(sy * cy));
  float onA = near45 * step(0., cy), onB = near45 * step(0., sy);
  const float WALLS = 2.35;
  float ta = (-WALLS - ro.z) / rd.z, tb = (-WALLS - ro.x) / rd.x;
  if (onA > .002 && ta > 0.) {
    vec3 q = ro + rd * ta;
    if (q.x > -WALLS) o.rgb += vec3(.93, .925, .9) * pool(q.xy, plate(clamp(q.xy, -uSpan, uSpan), vec2(0.)).x) * onA * .86;
  }
  if (onB > .002 && tb > 0.) {
    vec3 q = ro + rd * tb;
    if (q.z > -WALLS) o.rgb += RED * pool(q.zy, plate(vec2(0.), clamp(vec2(-q.z, q.y), -uSpan, uSpan)).y) * onB * .95;
  }
  o.rgb *= uGrow * uGrow;
  o.a = clamp(max(o.r, max(o.g, o.b)), 0., 1.);
  vec2 hit = box(ro, rd, 1.06);
  if (hit.y > hit.x) {
    float t = hit.x + .002, d = 1.; float near = 1.;
    for (int i = 0; i < 72; i++) {
      d = map(ro + rd * t);
      near = min(near, d);
      if (d < .0022 || t > hit.y) break;
      t += max(d * .88, .011);
    }
    if (d < .01 && t <= hit.y) {
      vec3 p = ro + rd * t; vec2 e = vec2(.02, 0.);
      vec3 n = normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
      vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z;
      /* 朝着第一面的漆白，朝着第二面的漆红，横着的面留黑 */
      vec3 paint = vec3(.96, .955, .935) * w.z + RED * w.x + vec3(.13, .125, .12) * w.y;
      vec3 l = uLamp - p; float reach = length(l); l /= reach;
      float lit = max(0., dot(n, l)), shade = 1.;
      if (lit > 0.) {
        float s = .03;
        for (int i = 0; i < 22; i++) {
          vec3 q = p + n * .012 + l * s; float k = map(q);
          shade = min(shade, 11. * k / s); s += clamp(k, .025, .16);
          if (shade < .01 || s > 2.2) break;
        }
      }
      shade = clamp(shade, 0., 1.);
      float hollow = clamp(.35 + map(p + n * .16) * 4.2, .25, 1.);
      vec3 c = paint * (.42 * hollow + .78 * lit * shade);
      /* 正对时把明暗收平，读起来就是一个印在黑纸上的字 */
      float flatten = max(smoothstep(.96, .9995, abs(cy)), smoothstep(.96, .9995, abs(sy))) * smoothstep(.9, .99, cx);
      c = mix(c, abs(cy) > abs(sy) ? vec3(.96, .955, .935) : RED, flatten * .9);
      c += vec3(1.) * pow(max(0., dot(n, normalize(l - rd))), 40.) * .22 * shade;
      o = vec4(min(c, vec3(1.)), 1.);
    } else {
      /* 边缘抗锯齿 */
      float edge = 1. - smoothstep(0., uPixel / uDisc.z * 1.4, near);
      o = mix(o, vec4(vec3(.8), 1.), edge * .35);
    }
  }
  gl_FragColor = o * uFade;
}`,
};

/** 脾气：同一个圆，换五种材质。每种的形状、皮肤和反应都不一样。 */
export const matter = {
  vertex: PATCH,
  fragment: /* glsl */ `${COMMON}
uniform vec3 uDisc; uniform float uKind, uFade, uPixel, uFlow, uWave, uBorn; uniform vec4 uDent[10]; uniform vec4 uHand;
varying vec2 vP;
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return noise(p) * .54 + noise(p * 2.03 + 7.) * .27 + noise(p * 4.1 + 3.) * .13 + noise(p * 8.3) * .06; }
/* 按下去的坑，边上挤出一圈 */
float press(vec3 n){
  float d = 0.;
  for (int i = 0; i < 10; i++) {
    float a = 1. - dot(n, uDent[i].xyz);
    d -= uDent[i].w * (exp(-a * 17.) - .32 * exp(-pow((a - .16) * 13., 2.)));
  }
  return d;
}
float crater(vec3 n, vec3 at, float size){
  float a = acos(clamp(dot(n, normalize(at)), -1., 1.)) / size;
  return (smoothstep(.0, 1., a) - 1.) * .75 * size * .3 + exp(-pow((a - 1.05) * 4., 2.)) * size * .07;
}
float skin(int k, vec3 n){
  if (k == 0) return press(n) + uWave * (sin(n.y * 5. + uFlow * 3.) * .5 + sin(n.x * 4. - uFlow * 2.3) * .5);
  if (k == 2) {
    float flow = noise(n * 1.7 + vec3(0., uFlow * .35, uFlow * .2)) - .5;
    float pull = exp(-(1. - dot(n, normalize(uHand.xyz))) * 9.) * uHand.w * .3;
    return flow * .16 + sin(n.y * 7. + n.x * 3. + uFlow) * .012 + pull;
  }
  if (k == 3) return press(n) + (fbm(n * 2.1 + 4.) - .5) * .09 + sin(n.y * 34. + noise(n * 2.6) * 9.) * .0022;
  if (k == 4) {
    float r = (fbm(n * 2.3 + 9.) - .5) * .05 + (fbm(n * 9.) - .5) * .02;
    r += crater(n, vec3(-.35, .3, 1.), .42) + crater(n, vec3(.6, -.2, .9), .26) + crater(n, vec3(.1, .75, .7), .2)
      + crater(n, vec3(-.65, -.5, .6), .3) + crater(n, vec3(.2, -.6, .85), .16) + crater(n, vec3(.75, .45, .5), .15);
    return r;
  }
  return 0.;
}
/* 摄影棚：头顶一块柔光，右边一条灯带，地平线以下是暗的 */
vec3 studio(vec3 d){
  float top = smoothstep(.62, .72, d.y) * smoothstep(.7, .55, abs(d.x));
  float strip = smoothstep(.1, .06, abs(d.x - .78)) * smoothstep(.62, .5, abs(d.y - .05)) * step(-.3, d.z);
  float left = smoothstep(.3, .0, abs(d.x + .85)) * smoothstep(.7, .1, abs(d.y)) * .32;
  vec3 c = vec3(.035) + vec3(.09, .1, .12) * smoothstep(-.2, .9, d.y);
  c += vec3(1.05, 1.03, .98) * top + vec3(1.) * strip + vec3(.5, .62, .95) * left;
  c += vec3(.95, .34, .16) * smoothstep(-.35, -.95, d.y) * .4;
  return c;
}
float limb(int k, vec3 p){ float r = length(p); return (r - 1. - skin(k, p / r)) * .72; }
vec4 fur(vec2 q, float aa){
  float r2 = dot(q, q); const float OUT = 1.1;
  if (r2 > OUT * OUT) return vec4(0.);
  float z = sqrt(OUT * OUT - r2); vec3 p = vec3(q, z); vec4 o = vec4(0.);
  float stepz = .0125; vec3 hand = normalize(uHand.xyz);
  float jitter = hash(gl_FragCoord.xy) * stepz;
  p.z -= jitter;
  for (int i = 0; i < 44; i++) {
    float r = length(p); if (r < .8) break;
    float h = clamp((r - .8) / .3, 0., 1.); vec3 n = p / r;
    /* 毛怕生：手靠近时往外倒 */
    float close = exp(-(1. - dot(n, hand)) * 7.) * uHand.w;
    vec3 lean = vec3(sin(n.y * 3. + 1.) * .1, -.2, 0.) + (n - hand * dot(n, hand)) * close * 1.7 + vec3(sin(uFlow * 2.), 0., 0.) * uWave * 2.;
    vec3 root = normalize(n - lean * h * h * .5);
    float lock = noise(root * 9.) * .3;
    float strand = noise(root * 58.) * .75 + noise(root * 31. + 5.) * .25;
    float dense = smoothstep(.0, .13, strand - mix(.2, .74, h) + lock * .55 - close * h * .5);
    if (dense > .01) {
      float light = .5 + .5 * dot(n, normalize(vec3(-.45, .75, .6)));
      vec3 c = mix(vec3(.62, .22, .0), vec3(1., .84, .1), h) * mix(.1, 1., pow(h, .75)) * mix(.38, 1.12, light);
      c += vec3(1., .95, .7) * pow(h, 5.) * light * .3;
      float a = dense * .55; o += vec4(c * a, a) * (1. - o.a);
      if (o.a > .97) break;
    }
    p.z -= stepz * mix(1., 1.7, 1. - h);
  }
  return o;
}
vec4 solid(int k, vec2 q, float aa){
  float r2 = dot(q, q); const float OUT = 1.34;
  if (r2 > OUT * OUT) return vec4(0.);
  vec3 p = vec3(q, sqrt(OUT * OUT - r2)); float d = 1., near = 1.;
  for (int i = 0; i < 40; i++) {
    d = limb(k, p); near = min(near, d); if (d < .0015 || p.z < -.2) break; p.z -= d;
  }
  if (d > .006) return vec4(0.);
  vec2 e = vec2(k == 2 || k == 0 ? .012 : .006, 0.);
  vec3 n = normalize(vec3(limb(k, p + e.xyy) - limb(k, p - e.xyy), limb(k, p + e.yxy) - limb(k, p - e.yxy), limb(k, p + e.yyx) - limb(k, p - e.yyx)));
  vec3 rd = normalize(vec3(q * .22, -1.)), rf = reflect(rd, n);
  float rim = pow(1. - max(0., dot(n, -rd)), 3.);
  vec3 key = normalize(vec3(-.55, .72, .62)); float lit = max(0., dot(n, key));
  vec3 c;
  if (k == 0) {
    /* 果冻：光从背后透过来，边缘最亮，芯子里带一点深 */
    float thick = clamp(n.z, 0., 1.);
    vec3 through = refract(rd, n, .74);
    vec3 body = mix(vec3(1., .42, .34), vec3(.78, .02, .1), pow(thick, 1.3));
    body += vec3(1., .45, .2) * pow(max(0., dot(through, -key)), 2.) * .75;
    body += vec3(1., .6, .35) * smoothstep(.1, -.9, p.y) * .35 * (1. - thick);
    c = body * .86 + studio(rf) * (.07 + .6 * rim);
    c += vec3(1.) * smoothstep(.965, .985, dot(rf, normalize(vec3(-.5, .75, .5)))) * .8;
  } else if (k == 2) {
    c = studio(rf) * vec3(.96, .97, 1.) + studio(normalize(rf + vec3(.05, .02, 0.))) * .12;
    c = mix(c, vec3(.75, .8, .9), rim * .28);
  } else if (k == 3) {
    float grain = fbm(p * 11.);
    c = mix(vec3(.62, .25, .14), vec3(.86, .42, .26), grain) * (.16 + .98 * lit + .14 * max(0., n.y));
    c += vec3(1., .75, .6) * rim * .1;
  } else {
    float dust = fbm(p * 5.);
    c = mix(vec3(.34, .335, .32), vec3(.72, .7, .66), dust) * (.05 + 1.15 * pow(lit, .85));
  }
  float edge = smoothstep(0., aa * 2.2, n.z);
  return vec4(min(c, vec3(1.)), 1.) * mix(.0, 1., edge);
}
vec4 pick(int k, vec2 q, float aa){ return k == 1 ? fur(q, aa) : solid(k, q, aa); }
void main(){
  float aa = 1.5 * uPixel / uDisc.z; vec4 o;
  float base = floor(uKind + .0001), f = clamp(uKind - base, 0., 1.);
  /* 换材质时，一道边从下往上推过去 */
  float front = vP.y * .42 + .5 + (noise(vec3(vP * 3.2, base)) - .5) * .26;
  int k = int(base);
  if (f > .001 && front < f * 1.5 - .25) k += 1;
  o = pick(k, vP, aa);
  float seam = f > .001 && f < .999 ? exp(-abs(front - (f * 1.5 - .25)) * 90.) : 0.;
  o.rgb += vec3(1.) * seam * .55 * o.a;
  /* 出场与离场：和一个纯白的圆互换 */
  if (uBorn < .999) {
    float d = length(vP), disc = 1. - smoothstep(1. - aa, 1. + aa, d);
    float gate = smoothstep(0., .22, uBorn * 1.25 - (vP.y * .5 + .5) + (noise(vec3(vP * 5., 3.)) - .5) * .1);
    o = mix(vec4(MOON, 1.) * disc, o, gate);
  }
  gl_FragColor = o * uFade;
}`,
};

/** 联想图：每张图里的圆都压在同一个位置，图框却各不相同。 */
export const card = {
  vertex: /* glsl */ `
uniform vec3 uDisc; uniform vec2 uHalf; uniform float uAngle;
varying vec2 vUv; varying vec2 vP;
void main(){
  vUv = vec2(position.x, -position.y) * .5 + .5; vP = position.xy * uHalf;
  float s = sin(uAngle), c = cos(uAngle);
  vec2 q = mat2(c, s, -s, c) * vP;
  gl_Position = projectionMatrix * viewMatrix * vec4(uDisc.xy + q * uDisc.z, 0., 1.);
}`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uMap; uniform vec3 uDisc; uniform vec2 uHalf;
uniform float uGrow, uRound, uDim, uFade, uPixel;
varying vec2 vUv; varying vec2 vP;
void main(){
  float d = length(vP), aa = 1.5 * uPixel / uDisc.z;
  vec2 e = uHalf - abs(vP);
  float box = smoothstep(0., aa * 2., min(e.x, e.y));
  /* 新的一张从圆里长出来：圆先对上，世界再铺开 */
  float far = length(uHalf);
  float edge = mix(1., far * 1.02, uGrow);
  float open = 1. - smoothstep(edge - max(aa, .3 * uGrow * (1. - uGrow)), edge + aa, d);
  float only = 1. - smoothstep(1. - aa, 1. + aa, d);
  float k = mix(box * open, only, uRound) * uFade;
  if (k < .002) discard;
  vec3 c = texture2D(uMap, vUv).rgb * uDim;
  gl_FragColor = vec4(c * k, k);
}`,
};

/** 拼好的画面：指针经过的地方化回像素，按住就整张散开。 */
export const print = {
  vertex: /* glsl */ `
uniform vec4 uRect;
varying vec2 vUv; varying vec2 vWorld;
void main(){ vUv = vec2(position.x, -position.y) * .5 + .5; vWorld = uRect.xy + position.xy * uRect.zw; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 0., 1.); }`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uMap; uniform float uFade, uBrush, uPixel, uWide; uniform vec4 uRect; uniform vec3 uPointer;
varying vec2 vUv; varying vec2 vWorld;
void main(){
  vec2 e = (.5 - abs(vUv - .5)) * uRect.zw * 2.;
  float k = smoothstep(0., uPixel * 1.6, min(e.x, e.y)) * uFade;
  float near = length(vWorld - uPointer.xy);
  float cell = hash(floor(vWorld * 90.));
  near -= uWide * 1.9;
  k *= mix(1., smoothstep(.13, .3, near + (cell - .5) * .11), max(uPointer.z * uBrush, step(.004, uWide)));
  if (k < .002) discard;
  gl_FragColor = vec4(texture2D(uMap, vUv).rgb * k, k);
}`,
};

/** 像素：同一批点，在两张画面之间换位。 */
export const points = {
  vertex: /* glsl */ `
attribute vec3 aFrom, aTo; attribute vec3 cFrom, cTo; attribute float aSeed;
uniform float uT, uSizeFrom, uSizeTo, uScreen, uBrush, uFlat, uWide;
uniform vec4 uPlaceFrom, uPlaceTo; uniform mat3 uSpinFrom, uSpinTo; uniform vec3 uPointer;
varying vec3 vColor; varying float vRound; varying float vShade;
float ease(float t){ return t * t * t * (t * (t * 6. - 15.) + 10.); }
void main(){
  vec3 a = uSpinFrom * aFrom, b = uSpinTo * aTo;
  float ballA = step(4., uPlaceFrom.w), ballB = step(4., uPlaceTo.w);
  /* w 是画面的宽高比，球记作 9 */
  vec3 pa = vec3(uPlaceFrom.xy, 0.) + a * uPlaceFrom.z * vec3(ballA > .5 ? 1. : uPlaceFrom.w, 1., 1.);
  vec3 pb = vec3(uPlaceTo.xy, 0.) + b * uPlaceTo.z * vec3(ballB > .5 ? 1. : uPlaceTo.w, 1., 1.);
  float wait = aSeed * .3 + .16 * (a.x * .5 + .5);
  float t = ease(clamp((uT * 1.46 - wait), 0., 1.));
  float lift = sin(t * 3.14159265);
  vec3 p = mix(pa, pb, t);
  /* 途中卷起来，像被风带了一下 */
  vec3 q = p * 1.7 + aSeed * .6;
  vec3 swirl = vec3(sin(q.y * 2.3 + uT * 2.) + cos(q.z * 3.1 + 1.7), sin(q.x * 2.1 + 4.) + cos(q.y * 1.9 + uT * 1.6), sin(q.x * 2.7 + q.y * 1.3));
  p += swirl * lift * vec3(.13, .15, .34) * uFlat;
  p.z += lift * (aSeed - .3) * .8 * uFlat;
  vec2 away = p.xy - uPointer.xy; float near = length(away);
  float push = uPointer.z * uBrush * smoothstep(.34, 0., near);
  p.xy += normalize(away + 1e-4) * push * (.05 + .13 * aSeed);
  p.z += push * aSeed * .42;
  /* 按住：从指尖炸开，越近越远 */
  float blast = smoothstep(0., .5, uWide * 1.9 - near + .1) * smoothstep(0., .25, uWide);
  p.xy += normalize(away + 1e-4) * blast * (.12 + aSeed * .62) + swirl.xy * blast * .16;
  p.z += blast * (aSeed - .35) * 1.3;
  push = max(push, blast);
  vColor = mix(cFrom, cTo, smoothstep(.25, .8, t));
  vec4 v = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * v;
  float size = mix(uSizeFrom, uSizeTo, t) * mix(1., .62 + aSeed * .7, max(lift, push));
  gl_PointSize = max(1., size * uScreen / -v.z);
  float round = mix(ballA, ballB, t); vRound = max(max(round, lift), min(1., push * 2.));
  /* 球背面的点暗下去，才看得出体积 */
  float depthA = ballA > .5 ? smoothstep(-1.1, .8, a.z) : 1., depthB = ballB > .5 ? smoothstep(-1.1, .8, b.z) : 1.;
  vShade = mix(depthA, depthB, t);
}`,
  fragment: /* glsl */ `
precision highp float;
uniform float uFade; varying vec3 vColor; varying float vRound, vShade;
void main(){
  float d = length(gl_PointCoord - .5) * 2.;
  float k = mix(1., 1. - smoothstep(.72, 1., d), step(.3, vRound));
  if (k < .02) discard;
  k *= uFade;
  gl_FragColor = vec4(vColor * mix(.16, 1., vShade) * k, k);
}`,
};
