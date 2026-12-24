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

/** 镜头：九片光圈叶子。开得越大，焦点以外化得越开。 */
export const lens = {
  vertex: PATCH,
  fragment: /* glsl */ `${COMMON}
uniform vec3 uDisc; uniform sampler2D uMap, uDepth;
uniform float uOpen, uWhite, uBlur, uFocus, uPixel, uFade, uRim, uReady;
uniform vec2 uTilt;
varying vec2 vP;
const float N = 9.;
/* 到九边形开口的有向距离，seg 是最近的那片叶子 */
float blade(vec2 p, float open, float twist, out float seg){
  float best = -9.; seg = 0.;
  for (float i = 0.; i < N; i++) {
    float a = (i / N) * TAU + twist;
    float d = dot(p, vec2(cos(a), sin(a))) - open;
    if (d > best) { best = d; seg = i; }
  }
  return best;
}
vec3 photo(vec2 uv){ return texture2D(uMap, uv).rgb; }
void main(){
  float d = length(vP);
  float aa = 1.5 * uPixel / uDisc.z;
  float body = 1. - smoothstep(1. - aa, 1. + aa, d);
  float ring = smoothstep(1. - aa, 1. + aa, d) * (1. - smoothstep(1.012 - aa, 1.012 + aa, d)) * uRim;
  if (body + ring < .002) discard;
  vec2 uv = vec2(vP.x, -vP.y) * .5 + .5;
  uv = (uv - .5) * .97 + .5;
  /* 景深：在一圈黄金角采样里，按各点自己的虚化半径决定要不要算进来 */
  float here = texture2D(uDepth, uv).r;
  float size = uBlur * .085;
  vec3 sum = photo(uv); float total = 1.;
  float mine = abs(here - uFocus);
  float spin = hash(gl_FragCoord.xy) * TAU;
  if (size > .0008) for (float i = 1.; i < 56.; i++) {
    float r = sqrt(i / 56.), a = i * 2.39996323 + spin * .16;
    vec2 q = uv + vec2(cos(a), sin(a)) * r * size;
    float z = texture2D(uDepth, q).r;
    float c = abs(z - uFocus);
    /* 焦外的亮点不能溢到清楚的物体上 */
    float reach = z > here ? min(c, max(mine, c * .55)) : min(c, mine);
    float w = smoothstep(r - .14, r + .06, clamp(reach * 1.9, 0., 1.));
    vec3 s = photo(q);
    w *= 1. + pow(luma(s), 6.) * 2.6;
    sum += s * w; total += w;
  }
  vec3 seen = mix(vec3(.02), sum / total, uReady);
  seen = mix(seen, MOON, uWhite);
  /* 叶子：每片都搭在下一片上，边缘有一线反光 */
  float seg; float open = max(.0, uOpen) * 1.02;
  float twist = -.9 * (1. - uOpen);
  float gap = blade(vP, open, twist, seg);
  float hole = 1. - smoothstep(-aa, aa, gap);
  gap = max(gap, 0.); /* 开口里面没有叶子，别让指数项溢出 */
  float mid = (seg / N) * TAU + twist;
  vec2 along = vec2(-sin(mid), cos(mid));
  float run = dot(vP, along);
  float sheen = .5 + .5 * cos((mid - .9) + run * 1.4);
  float next = blade(vP, open + .012, twist + TAU / N * .5 + .05, seg);
  float lap = smoothstep(.0, .42, gap);
  vec3 metal = vec3(.028 + .075 * sheen * sheen) * mix(1.5, .55, lap);
  metal += vec3(.34) * exp(-gap * 95.) * (.35 + .65 * sheen);
  metal += vec3(.05) * exp(-abs(next) * 60.);
  metal *= .92 + .16 * hash(floor(vec2(run * 260., mid * 9.)));
  /* 开口的光照到叶子上 */
  metal += (uWhite * MOON + (1. - uWhite) * seen) * .1 * exp(-gap * 9.) * smoothstep(.0, .2, uOpen);
  vec3 c = mix(metal, seen, hole);
  c *= 1. - .34 * smoothstep(.72, 1., d) * (1. - uWhite * hole);
  float k = body * uFade;
  gl_FragColor = vec4(c * k + vec3(.5) * ring * uFade, max(k, ring * .5 * uFade));
}`,
};

/** 片盘与调色：中间是当前这一格，外圈先是一整圈胶片，再收成色相的分量。 */
export const wheel = {
  vertex: PATCH,
  fragment: /* glsl */ `${COMMON}
uniform vec3 uDisc; uniform sampler2D uAtlas, uBars;
uniform float uTurn, uFrame, uRing, uUnroll, uBarsOn, uPixel, uFade, uReady, uCols, uRows, uCount, uSpeed;
uniform vec2 uTint;
varying vec2 vP;
vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
vec3 tone(vec3 c){
  float k = min(1., length(uTint)); if (k < .001) return c;
  vec3 h = hue(fract(atan(uTint.y, uTint.x) / TAU + 1.)); float grey = (h.r + h.g + h.b) / 3.;
  float l = luma(c); float lift = (l - .36) * .95 + sin(PI * l) * .12;
  return clamp(c + (h - grey) * lift * k, 0., 1.);
}
vec3 frame(float i, vec2 uv){
  i = mod(i + .5, uCount) - .5; i = floor(i + .5);
  vec2 cell = vec2(mod(i, uCols), floor(i / uCols));
  uv = clamp(uv, .012, .988);
  return texture2D(uAtlas, (cell + uv) / vec2(uCols, uRows)).rgb;
}
float slab(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  float d = length(vP), aa = 1.5 * uPixel / uDisc.z;
  vec4 o = vec4(0.);
  float disc = 1. - smoothstep(1. - aa, 1. + aa, d);
  if (disc > 0.) {
    vec2 uv = vec2(vP.x, -vP.y) * .5 + .5;
    vec3 c = tone(frame(uFrame, uv));
    /* 转得快时画面带一点拖影，停下就清楚 */
    if (uSpeed > .02) c = mix(c, tone(frame(uFrame - 1., uv)), min(.38, uSpeed * .4));
    c = mix(vec3(.05), c, uReady);
    o = vec4(c, 1.) * disc;
  }
  /* 从十二点方向顺时针数 */
  float a = atan(vP.x, vP.y); float turn = fract(a / TAU + 1.);
  if (uRing > .001) {
    float r1 = 1.09, r2 = r1 + .4 * uRing, edge = .075 * uRing;
    float shown = 1. - smoothstep(uUnroll - .002, uUnroll, turn);
    float film = smoothstep(r1 - aa, r1 + aa, d) * (1. - smoothstep(r2 + edge * 2. - aa, r2 + edge * 2. + aa, d)) * shown;
    if (film > 0.) {
      float pitch = uCount; float at = turn * pitch + uTurn + .5;
      float i = floor(at), u = fract(at);
      float wide = TAU * d / pitch;
      vec2 cellP = vec2((u - .5) * wide, d - (r1 + edge + (r2 - r1) * .5));
      vec2 half_ = vec2(TAU * (r1 + .2) / pitch * .5 - .016, (r2 - r1) * .5 - .012);
      float in_ = 1. - smoothstep(-aa, aa, slab(cellP, half_, .012));
      float s = max(half_.x, half_.y);
      vec3 pic = frame(i, vec2(cellP.x, -cellP.y) / (s * 2.) + .5);
      float now = 1. - smoothstep(.45, .6, abs(mod(at - uTurn - .5 + pitch * .5, pitch) - pitch * .5));
      vec3 base = vec3(.075) + .035 * sin(d * 90. + a * 2.);
      vec3 c = mix(base, pic * mix(.5, 1., now), in_);
      /* 齿孔 */
      float hu = fract(at * 3.) - .5; float hw = TAU * d / pitch / 3.;
      float h1 = slab(vec2(hu * hw, d - (r1 + edge * .5)), vec2(.017, .013) * uRing, .006);
      float h2 = slab(vec2(hu * hw, d - (r2 + edge * 1.5)), vec2(.017, .013) * uRing, .006);
      float hole = 1. - smoothstep(-aa, aa, min(h1, h2));
      float k = film * (1. - hole);
      o = o * (1. - k) + vec4(c, 1.) * k;
      o.rgb += film * vec3(.12) * exp(-abs(min(h1, h2)) * 260.);
    }
  }
  if (uBarsOn > .001) {
    /* 色相沿圆周排，长度是它在画面里的分量 */
    float h = fract(atan(vP.y, vP.x) / TAU + 1.);
    float n = 96., i = floor(h * n), u = fract(h * n) - .5;
    float v = texture2D(uBars, vec2((i + .5) / n, .5)).r;
    float r1 = 1.07, len = mix(.012, .5, v) * uBarsOn;
    float wide = TAU * d / n;
    float side = 1. - smoothstep(-aa, aa, abs(u) * wide - .0135);
    float reach = smoothstep(r1 - aa, r1 + aa, d) * (1. - smoothstep(r1 + len - aa, r1 + len + aa, d));
    vec3 c = mix(vec3(1.), hue((i + .5) / n), .86);
    float k = side * reach * uBarsOn;
    o = o * (1. - k) + vec4(c, 1.) * k;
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
  vec3 c = texture2D(uMap, vUv).rgb * mix(uDim, 1., only * .0);
  gl_FragColor = vec4(c * k, k);
}`,
};

/** 作品的图：指针经过的地方化回像素。 */
export const print = {
  vertex: /* glsl */ `
uniform vec4 uRect; uniform float uZ;
varying vec2 vUv; varying vec2 vWorld;
void main(){ vUv = vec2(position.x, -position.y) * .5 + .5; vWorld = uRect.xy + position.xy * uRect.zw; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, uZ, 1.); }`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uMap; uniform float uFade, uDim, uBrush, uPixel; uniform vec4 uRect; uniform vec3 uPointer;
varying vec2 vUv; varying vec2 vWorld;
void main(){
  vec2 e = (.5 - abs(vUv - .5)) * uRect.zw * 2.;
  float k = smoothstep(0., uPixel * 1.6, min(e.x, e.y)) * uFade;
  float near = length(vWorld - uPointer.xy);
  float cell = hash(floor(vWorld * 90.));
  k *= mix(1., smoothstep(.13, .3, near + (cell - .5) * .11), uPointer.z * uBrush);
  if (k < .002) discard;
  gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uDim * k, k);
}`,
};

/** 像素：同一批点，在两张画面之间换位。 */
export const points = {
  vertex: /* glsl */ `
attribute vec3 aFrom, aTo; attribute vec3 cFrom, cTo; attribute float aSeed;
uniform float uT, uSizeFrom, uSizeTo, uScreen, uBrush, uFlat;
uniform vec4 uPlaceFrom, uPlaceTo; uniform mat3 uSpinFrom, uSpinTo; uniform vec3 uPointer;
varying vec3 vColor; varying float vRound; varying float vShade;
float ease(float t){ return t * t * t * (t * (t * 6. - 15.) + 10.); }
void main(){
  vec3 a = uSpinFrom * aFrom, b = uSpinTo * aTo;
  float ballA = step(.5, uPlaceFrom.w), ballB = step(.5, uPlaceTo.w);
  /* w 是图的宽高比；球用整数标记 */
  vec3 pa = vec3(uPlaceFrom.xy, 0.) + a * uPlaceFrom.z * vec3(ballA > .5 ? 1. : fract(uPlaceFrom.w) * 2., 1., 1.);
  vec3 pb = vec3(uPlaceTo.xy, 0.) + b * uPlaceTo.z * vec3(ballB > .5 ? 1. : fract(uPlaceTo.w) * 2., 1., 1.);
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
