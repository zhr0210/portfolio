/**
 * 坐标约定：z = 0 平面上，画面半高为 1，半宽为画幅比。
 * 颜色全程按 sRGB 原值计算和输出，保证与页面里的 DOM 图片一致。输出为预乘 alpha。
 */
const COMMON = /* glsl */ `
precision highp float;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/* 成图统一提亮一档，噪声不动 */
vec3 grade(vec3 c){ return c * (1.3 - .18 * c); }
float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
`;

/** 光：英雄页里是一团柔光，滚动后收成一颗清晰的球。 */
export const orb = {
  vertex: /* glsl */ `
uniform vec3 uCenter; uniform float uSize;
varying vec2 vP;
void main(){ vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(uCenter + vec3(position.xy * uSize, 0.), 1.); }`,
  fragment: /* glsl */ `${COMMON}
uniform float uSize, uRadius, uCrisp, uHalo, uPower, uPixel;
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
  float d = length(vP) * uSize / uRadius;
  float aa = 1.4 * uPixel / uRadius;
  float disc = 1. - smoothstep(1. - aa, 1. + aa, d);
  float limb = .9 + .1 * sqrt(max(0., 1. - d * d));
  float far = max(0., d - 1.);
  float halo = uHalo * (.42 * exp(-far * 3.4) + .16 * exp(-far * .95)) * (1. - disc);
  halo *= 1. - smoothstep(.62, 1., length(vP));
  float dither = (hash(gl_FragCoord.xy) - .5) / 190.;
  float soft = max(0., hero(d) + dither);
  float body = disc * limb;
  float light = mix(soft, body + halo + dither * step(.002, halo), uCrisp) * uPower;
  float cover = mix(soft, disc, uCrisp) * min(1., uPower);
  gl_FragColor = vec4(vec3(.985, .984, .972) * light, cover);
}`,
};

/** 人像：起伏来自离线推断的深度图（红绿存坡度，蓝存深度），光从球的位置照过来。 */
export const portrait = {
  vertex: /* glsl */ `
uniform vec4 uRect; varying vec2 vUv; varying vec3 vPos;
void main(){ vUv = vec2(position.x * .5 + .5, .5 - position.y * .5); vPos = vec3(uRect.xy + position.xy * uRect.zw, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uMap, uDepth; uniform vec4 uRect; uniform vec3 uLamp;
uniform float uLit, uShadow, uFade, uPhone, uOut;
varying vec2 vUv; varying vec3 vPos;
void main(){
  vec4 t = texture2D(uMap, vUv);
  float g = luma(t.rgb);
  float base = clamp((g * .43 - .5) * 1.35 + .5, 0., 1.);
  float wide = vUv.y < .57 ? 1. : vUv.y < .68 ? mix(1., .9, (vUv.y - .57) / .11) : mix(.9, 0., clamp((vUv.y - .68) / .28, 0., 1.));
  float tall = 1. - clamp((vUv.y - .45) / .5, 0., 1.);
  float mask = mix(wide, tall, uPhone);
  vec3 relief = texture2D(uDepth, vUv).rgb;
  float z = relief.b;
  vec2 e = relief.rg * 2. - 1.;
  vec2 g2 = e / max(vec2(.04), 1. - abs(e));
  vec3 n = normalize(vec3(-g2.x, g2.y, 1.));
  vec3 p = vec3(vPos.xy, (z - .35) * uRect.z * 1.15);
  vec3 to = uLamp - p; float dist = length(to); to /= dist;
  float fall = 1. / (.42 + dist * dist * .95);
  float wrap = max(0., (dot(n, to) + .18) / 1.18);
  float behind = 1. - smoothstep(-.5, .12, uLamp.z);
  float edge = pow(1. - clamp(n.z, 0., 1.), 2.2) * max(0., dot(normalize(n.xy + 1e-4), normalize(to.xy + 1e-4)));
  float skin = pow(g, .82) * 1.28 + .03;
  float lit = skin * (.035 + wrap * fall * .82) + edge * behind * .8;
  if (lit > .62) lit = .62 + .34 * (1. - exp(-(lit - .62) / .34));
  float gray = mix(base, lit, uLit);
  gray = mix(gray, .012, uShadow);
  float a = t.a * mask * uFade;
  gl_FragColor = vec4(vec3(gray) * (1. - uOut) * a, a);
}`,
};

/** 球切成 33 片，每片的切面是去噪过程留下的一张画面。 */
export const slices = {
  vertex: /* glsl */ `
attribute vec4 aShape; attribute float aIndex;
uniform float uRadius, uOpen, uClose, uAt, uGap, uRoom, uBig, uSmall, uTilt, uFinal;
uniform vec3 uCenter;
varying vec2 vFace; varying vec3 vSphere, vNormalW; varying float vCap, vIndex, vNear, vRim, vGone;
const float N = 33.;
vec3 turn(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
void main(){
  float angle = aShape.x, radial = aShape.y, side = aShape.z; vCap = aShape.w;
  float mid = -1. + 2. * (aIndex + .5) / N;
  float t = mid + (side - .5) * 2. / N;
  float d = aIndex - uAt, near = 1. - smoothstep(0., 1., abs(d));
  float order = abs(aIndex - uAt) / 32.;
  float open = smoothstep(0., 1., clamp(uOpen * 1.5 - order * .5, 0., 1.));
  float ball = sqrt(max(0., 1. - t * t)) * uRadius;
  float last = step(31.5, aIndex);
  float disc = mix(uSmall * mix(.72, 1., sqrt(max(0., 1. - mid * mid))), uBig, near);
  disc = mix(disc, mix(0., uFinal, last), uClose);
  float rho = mix(ball, disc, open) * radial;
  float h = (t - mid) * uRadius * mix(1., .16, open);
  float yaw = mix(uTilt, mix(uTilt, 0., near), open);
  vec3 local = vec3(cos(angle) * rho, sin(angle) * rho, h);
  vec3 home = turn(vec3(0., 0., mid * uRadius), uTilt);
  vec3 away = vec3(d * uGap + sign(d) * uRoom * smoothstep(0., 1., abs(d)), 0., near * .3 - .22);
  away = mix(away, vec3(away.x * 1.25, 0., mix(-.5, 0., last)), uClose);
  away.x *= mix(1., 1. - last, uClose);
  vec3 center = uCenter + mix(home, away, open);
  vec3 n = vCap == 0. ? vec3(cos(angle) * sqrt(max(0., 1. - t * t)), sin(angle) * sqrt(max(0., 1. - t * t)), t) : vec3(0., 0., vCap);
  vNormalW = turn(n, yaw);
  vSphere = turn(vec3(cos(angle) * sqrt(max(0., 1. - t * t)), sin(angle) * sqrt(max(0., 1. - t * t)), t), uTilt);
  vFace = vec2(cos(angle), sin(angle)) * radial;
  vIndex = aIndex; vNear = near * open; vRim = radial; vGone = uClose * (1. - last);
  gl_Position = projectionMatrix * viewMatrix * vec4(center + turn(local, yaw), 1.);
}`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uAtlas, uMaster; uniform float uFade, uOpen, uClose, uBoil, uReady;
varying vec2 vFace; varying vec3 vSphere, vNormalW; varying float vCap, vIndex, vNear, vRim, vGone;
vec3 frame(float i, vec2 uv){
  vec2 cell = vec2(mod(i, 6.), floor(i / 6.));
  return texture2D(uAtlas, (cell + clamp(uv, .004, .996)) / 6.).rgb;
}
void main(){
  vec3 col;
  float facing = abs(normalize(vNormalW).z);
  if (vCap == 0.) {
    vec2 uv = vSphere.xy * .46 + .5;
    vec2 jump = vec2(hash(vec2(uBoil, 1.7)), hash(vec2(uBoil, 7.1)));
    vec3 n = frame(0., fract(uv + jump));
    float lum = luma(n);
    col = mix(vec3(lum), n, .8) * (.16 + .95 * pow(facing, .8));
    col = mix(col, vec3(.92) * (.35 + .65 * facing), uOpen * .55);
  } else {
    vec2 uv = vec2(vFace.x * .5 + .5, .5 - vFace.y * .5);
    if (vCap < 0.) uv.x = 1. - uv.x;
    col = frame(vIndex, uv);
    // 第 32 片是采样器的真实输出；合拢成图时才换成重绘放大的那张。
    if (vIndex > 31.5) col = mix(col, texture2D(uMaster, uv).rgb, uReady * smoothstep(.1, .8, uClose));
    col = mix(col, grade(col), smoothstep(16., 32., vIndex));
    col *= mix(.3 + .5 * facing, 1., vNear);
    col += smoothstep(.978, .992, vRim) * mix(.38, .12, vNear) * (1. - uClose);
  }
  float a = uFade * (1. - vGone);
  gl_FragColor = vec4(col * a, a);
}`,
};

/** 图层圆片。重画时先散成噪声，再由粗到细长出新画面。 */
export const layer = {
  vertex: /* glsl */ `
varying vec2 vFace; varying float vRim;
void main(){ vFace = position.xy; vRim = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uFrom, uTo, uNoise; uniform float uGen, uFade, uRimLight, uSplit, uSeed, uChosen, uShow;
varying vec2 vFace; varying float vRim;
void main(){
  vec2 uv = vec2(vFace.x * .5 + .5, .5 - vFace.y * .5);
  vec4 a = texture2D(uFrom, uv); a.rgb = grade(a.rgb);
  vec4 col = a;
  if (uGen > 0.) {
    vec2 nuv = fract(uv * 1.25 + uSeed) / 6. * .98;
    vec3 n = texture2D(uNoise, nuv).rgb;
    float lum = luma(n);
    float turn = clamp(uGen * 1.35 - lum * .35, 0., 1.);
    vec4 b = textureLod(uTo, uv, (1. - smoothstep(.35, 1., uGen)) * 6.5); b.rgb = grade(b.rgb);
    float mask = max(a.a * (1. - smoothstep(.3, .8, uGen)), b.a);
    vec3 cloud = n * .82;
    vec3 first = mix(a.rgb, cloud, smoothstep(0., .34, turn));
    vec3 then = mix(cloud, b.rgb, smoothstep(.42, .97, turn));
    col = vec4(mix(first, then, step(.4, turn)), mask);
  }
  float edge = smoothstep(.986, .996, vRim) * uSplit;
  float glass = uSplit * (.03 + uChosen * .17 * (1. - .75 * vRim * vRim));
  float alpha = max(col.a * uShow, edge * (.35 + uChosen * .65));
  vec3 rgb = mix(col.rgb, vec3(1.), edge) ;
  alpha = max(alpha, glass);
  rgb = mix(vec3(1.), rgb, clamp(max(col.a * uShow, edge) / max(alpha, .001), 0., 1.));
  gl_FragColor = vec4(rgb * alpha, alpha) * uFade;
}`,
};

/** 全景：同一条视线公式，从平视一路退到小行星。 */
export const world = {
  vertex: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uPano, uNoise, uSky, uMid, uFront; uniform float uMixed; uniform vec2 uPicture; uniform vec2 uHalf; uniform vec3 uHole; uniform float uHoleSoft;
uniform float uFocal, uBack, uYaw, uPitch, uRoll, uGrow, uVeil, uFade, uPlanet, uSpin, uWhite, uPixel;
uniform vec2 uShift;
varying vec2 vP;
const float PI = 3.14159265;
void main(){
  vec2 s = vP * uHalf;
  float cut = 1. - smoothstep(uHole.z - uHoleSoft - uPixel, uHole.z + uPixel, length(s - uHole.xy));
  if (cut <= 0.) discard;
  vec2 q = s - uShift;
  float c = cos(uRoll), sn = sin(uRoll); q = mat2(c, sn, -sn, c) * q;
  float rho = length(q);
  float k = rho / (uFocal * (1. + uBack));
  float phi = atan(k) + asin(clamp(k * uBack / sqrt(1. + k * k), -1., 1.));
  vec2 dir = rho > 1e-5 ? q / rho : vec2(0.);
  vec3 v = vec3(dir * sin(phi), -cos(phi));
  float cp = cos(uPitch), sp = sin(uPitch);
  v = vec3(v.x, cp * v.y - sp * v.z, sp * v.y + cp * v.z);
  float cy = cos(uYaw), sy = sin(uYaw);
  v = vec3(cy * v.x - sy * v.z, v.y, sy * v.x + cy * v.z);
  vec2 uv = vec2(atan(v.x, -v.z) / (2. * PI) + .5, .5 - asin(clamp(v.y, -1., 1.)) / PI);
  vec2 gx = dFdx(uv), gy = dFdy(uv);
  gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5);
  vec3 col = textureGrad(uPano, uv, gx, gy).rgb;
  if (uMixed > 0.) {
    // 访客重画过图层：把当前的三层按原来的取景贴回正前方，边缘化进全景。
    float c0 = cos(uPicture.y), s0 = sin(uPicture.y);
    vec3 e = vec3(v.x, c0 * v.y + s0 * v.z, c0 * v.z - s0 * v.y);
    vec2 at = e.xy / max(.05, -e.z) / uPicture.x;
    float on = step(.05, -e.z) * (1. - smoothstep(.86, 1., length(at))) * uMixed;
    vec2 puv = vec2(at.x, -at.y) * .5 + .5;
    vec4 l0 = texture2D(uSky, puv), l1 = texture2D(uMid, puv), l2 = texture2D(uFront, puv);
    vec3 made = mix(mix(l0.rgb, l1.rgb, l1.a), l2.rgb, l2.a);
    col = mix(col, made, on);
  }
  if (uGrow < 1.) {
    vec2 cell = floor(uv * vec2(40., 20.));
    float jitter = hash(cell + 3.) * .55;
    float away = acos(clamp(dot(v, normalize(vec3(0., -.36, -1.))), -1., 1.));
    float local = uGrow * 4.3 - (away - .62) - jitter;
    vec3 n = texture2D(uNoise, fract(uv * vec2(8., 4.)) / 6. * .98).rgb;
    vec3 blur = textureLod(uPano, uv, 7. * (1. - clamp(local, 0., 1.))).rgb;
    vec3 made = mix(n * .55, blur, smoothstep(.05, .9, local));
    float ahead = smoothstep(-.75, 0., local);
    col = away < .55 ? col : mix(n * .12 * ahead, made, smoothstep(-.05, .1, local));
  }
  col = grade(col);
  float low = smoothstep(.25, 1., -s.y), high = smoothstep(.45, 1., s.y);
  col *= 1. - uVeil * (.16 + .62 * low + .5 * high);
  float out_ = 1. - smoothstep(1.6, 2.02, phi) * uPlanet;
  float rim = uPlanet * smoothstep(1.2, 1.57, phi) * (1. - smoothstep(1.57, 1.95, phi));
  col += rim * .1;
  float inside = 1. - smoothstep(1.5, 1.64, phi);
  col = mix(col, vec3(.97), uWhite * inside);
  col += (hash(gl_FragCoord.xy) - .5) / 150.;
  float a = cut * uFade * mix(1., out_, uPlanet);
  gl_FragColor = vec4(max(col, 0.) * a, a);
}`,
};

/** 长卷：一条图缠在球上，从正面放出，向上走片。 */
export const ribbon = {
  vertex: /* glsl */ `
attribute vec2 aStrip;
uniform float uLength, uFront, uRadius, uWidth, uLift, uTop, uTurns, uWrap, uSpin;
uniform vec3 uCenter; uniform mat3 uPose;
varying vec2 vUv; varying float vS, vFlat; varying vec3 vN; varying float vLate;
const float PI = 3.14159265;
void main(){
  float wound = uTurns * 2. * PI * uRadius * uWrap;
  float u = mix(-uTop, wound, aStrip.y);
  float s = uFront + u;
  float r = uRadius * (1. + uLift);
  float x = (aStrip.x - .5) * uWidth;
  vec3 pos, n;
  float th = max(0., u) / uRadius;
  float a = x / uRadius;
  vec3 onBall = vec3(sin(a), -sin(th) * cos(a), cos(th) * cos(a));
  float peel = 1. - smoothstep(0., .55, -u / uRadius);
  if (u >= 0.) { pos = onBall * r; n = onBall; }
  else {
    pos = vec3(mix(x, sin(a) * r, peel), -u, r * mix(1., cos(a), peel));
    n = normalize(vec3(sin(a) * peel, 0., 1.));
  }
  pos = uPose * pos; n = uPose * n;
  vN = n; vS = s / uLength; vUv = vec2(aStrip.x, vS); vFlat = step(u, 0.); vLate = th;
  gl_Position = projectionMatrix * viewMatrix * vec4(uCenter + pos, 1.);
}`,
  fragment: /* glsl */ `${COMMON}
uniform sampler2D uMap; uniform float uFade, uReady, uDim, uHover; uniform vec3 uTone;
varying vec2 vUv; varying float vS, vFlat; varying vec3 vN; varying float vLate;
void main(){
  if (vS < 0. || vS > 1.) discard;
  vec2 at = vec2(vUv.x, vS * 4.);
  vec2 gx = dFdx(at) * vec2(.25, 1.), gy = dFdy(at) * vec2(.25, 1.);
  float column = min(3., floor(at.y));
  vec2 uv = vec2((column + clamp(vUv.x, .003, .997)) / 4., clamp(at.y - column, .0005, .9995));
  vec3 col = mix(uTone, textureGrad(uMap, uv, gx, gy).rgb, uReady);
  float facing = vN.z;
  if (!gl_FrontFacing) discard;
  float shade = mix(.2 + .8 * smoothstep(-.1, .95, facing), 1., vFlat);
  col *= shade * uDim;
  gl_FragColor = vec4(col * uFade, uFade);
}`,
};
