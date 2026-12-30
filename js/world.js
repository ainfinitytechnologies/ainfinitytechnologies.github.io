// The logo as a 3D scene: an infinity ribbon that breaks into pixels,
// settles into the dotted wave, and is rebuilt at the end of the page.
import * as T from '../vendor/three.slim.js';

const TAU = Math.PI * 2;

const DISSOLVE = /* glsl */`
  float ringDist(float u) { float d = abs(u - .115); return min(d, 1. - d) * 2.; }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;
const WAVE = /* glsl */`
  float waveY(vec2 p, float t) {
    return -2.75 + sin(p.x * .55 + t * .5) * .42 + sin(p.y * .7 - t * .35 + p.x * .25) * .34 + sin((p.x + p.y) * .22 + t * .22) * .3;
  }
`;

// Point, tangent and width direction of the ribbon at u in [0, 1)
function frame(u) {
  const at = (v) => {
    const t = v * TAU, s = Math.sin(t), c = Math.cos(t), k = 1 + s * s, g = 1 - 0.1 * c;
    return [3.25 * c / k * g, 4.3 * s * c / k * g, -0.62 * s];
  };
  const p = at(u), a = at(u - 1e-3), b = at(u + 1e-3);
  let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
  const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l;
  let nx = ty, ny = -tx; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  const bx = -tz * ny, by = tz * nx, bz = tx * ny - ty * nx;
  const th = 0.28 + 0.34 * Math.sin(u * TAU + 0.9), ct = Math.cos(th), st = Math.sin(th);
  const w = [nx * ct + bx * st, ny * ct + by * st, bz * st];
  const cross = (a) => { const q = [ty * a[2] - tz * a[1], tz * a[0] - tx * a[2], tx * a[1] - ty * a[0]], m = Math.hypot(...q); return q.map((x) => x / m); };
  // Second face: folds back from the inner edge of each loop to give the band its depth
  const side = -Math.cos(u * TAU), fold = p.map((x, i) => x + w[i] * HALF * side);
  let w2 = [nx * side * 0.62, ny * side * 0.62, -1]; const m2 = Math.hypot(...w2); w2 = w2.map((x) => x / m2 * 0.86);
  return { p, w, n: cross(w), fold, w2, n2: cross(w2) };
}
const HALF = 0.46;

function ribbon(uniforms) {
  const N = 420, M = 10, pos = [], nor = [], uv = [], face = [], idx = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i <= N; i++) {
    const f = frame(i / N), o = s ? f.fold : f.p, w = s ? f.w2 : f.w;
    for (let j = 0; j <= M; j++) {
      const v = s ? j / M : (j / M - 0.5) * 2 * HALF, a = s * (N + 1) * (M + 1) + i * (M + 1) + j, b = a + M + 1;
      pos.push(o[0] + w[0] * v, o[1] + w[1] * v, o[2] + w[2] * v);
      nor.push(...(s ? f.n2 : f.n)); uv.push(i / N, j / M); face.push(s);
      if (i < N && j < M) idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aFace', new T.BufferAttribute(new Float32Array(face), 1));
  g.setIndex(idx);
  return new T.Mesh(g, new T.ShaderMaterial({
    side: T.DoubleSide, uniforms,
    vertexShader: /* glsl */`
      attribute float aFace; varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vF;
      void main() { vUv = uv; vF = aFace; vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.); vP = m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: /* glsl */`
      uniform float uD, uT; varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying float vF;
      ${DISSOLVE}
      vec3 ramp(float u) {
        vec3 c = vec3(.86, .36, 1.);
        c = mix(c, vec3(.98, .56, 1.), smoothstep(.0, .12, u));
        c = mix(c, vec3(.40, .06, .92), smoothstep(.14, .25, u));
        c = mix(c, vec3(.90, .42, 1.), smoothstep(.27, .36, u));
        c = mix(c, vec3(.08, .56, 1.), smoothstep(.37, .45, u));
        c = mix(c, vec3(.05, .90, 1.), smoothstep(.45, .54, u));
        c = mix(c, vec3(.02, .34, 1.), smoothstep(.60, .73, u));
        c = mix(c, vec3(.05, .22, .95), smoothstep(.75, .87, u));
        return mix(c, vec3(.86, .36, 1.), smoothstep(.90, 1., u));
      }
      void main() {
        vec2 cell = floor(vec2(vUv.x * 120., vUv.y * 7.));
        float th = hash(cell) * .16 + ringDist((cell.x + .5) / 120.) * 1.1;
        if (th < uD * 1.45) discard;
        vec3 n = normalize(vN); vec3 v = normalize(-vP);
        float side = gl_FrontFacing ? 1. : -1.; n *= side;
        float dif = dot(n, normalize(vec3(-.4, .7, .6))) * .5 + .5;
        float fre = pow(1. - abs(dot(n, v)), 2.5);
        vec3 h = normalize(normalize(vec3(-.5, .8, .7)) + v);
        float spec = pow(max(dot(n, h), 0.), 38.);
        vec3 c = ramp(vUv.x);
        // Front band is lit across its width; the inner face falls into shadow
        float across = vUv.y;
        vec3 lit = c * mix(.72, 1.25, dif) + vec3(.55, .8, 1.) * pow(1. - abs(across - .5) * 2., 2.) * .16;
        vec3 deep = mix(c, vec3(.10, .08, .75), .45) * mix(.95, .16, smoothstep(0., .9, across)) * mix(.7, 1.1, dif);
        c = mix(lit, deep, vF);
        c += (fre * ramp(vUv.x) * .45 + spec * .45) * (1. - vF * .6);
        float edge = smoothstep(.06, 0., min(vUv.y, 1. - vUv.y));
        c += edge * mix(.3, .12, vF);
        c += smoothstep(.05, 0., th - uD * 1.45) * vec3(.9, .5, 1.) * step(.001, uD) * .6;
        float glint = smoothstep(.03, 0., abs(fract(vUv.x - uT * .05) - .5));
        c += glint * .18;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
}

function pixels(uniforms, count) {
  const box = new T.BoxGeometry(1, 1, 1), g = new T.InstancedBufferGeometry();
  g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal);
  const from = new Float32Array(count * 3), to = new Float32Array(count * 2), seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // A tenth of the pixels gather at the breaking edge, as in the logo
    const near = i < count * 0.1, u = near ? 0.085 + Math.random() * 0.06 : Math.random(), f = frame(u), v = (Math.random() - 0.5) * 2 * HALF;
    for (let k = 0; k < 3; k++) from[i * 3 + k] = f.p[k] + f.w[k] * v;
    to[i * 2] = (Math.random() - 0.5) * 22; to[i * 2 + 1] = -8 + Math.random() * 12;
    seed.set([Math.random(), Math.random(), u, near ? 1 : 0], i * 4);
  }
  g.setAttribute('aFrom', new T.InstancedBufferAttribute(from, 3));
  g.setAttribute('aTo', new T.InstancedBufferAttribute(to, 2));
  g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4));
  const m = new T.Mesh(g, new T.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      uniform float uD, uT; uniform mat4 uRibbon; attribute vec3 aFrom; attribute vec2 aTo; attribute vec4 aSeed; varying vec3 vC; varying float vL;
      ${DISSOLVE} ${WAVE}
      mat3 rot(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.y*c.z, c.y*s.z, -s.y, s.x*s.y*c.z-c.x*s.z, s.x*s.y*s.z+c.x*c.z, s.x*c.y, c.x*s.y*c.z+s.x*s.z, c.x*s.y*s.z-s.x*c.z, c.x*c.y); }
      void main() {
        float th = aSeed.x * .16 + ringDist(aSeed.z) * 1.1;
        float p = smoothstep(th, th + .34, uD * 1.45);
        vec3 a = (uRibbon * vec4(aFrom, 1.)).xyz;
        vec3 b = vec3(aTo.x, waveY(aTo, uT) + .06, aTo.y);
        float life = fract(uT * .055 + aSeed.y);
        float loop = aSeed.w * (1. - smoothstep(.02, .3, uD));
        a += loop * vec3(.35 + aSeed.x * 1.1, .5 + aSeed.y * .9, .3 * (aSeed.x - .5)) * life * 1.5;
        float arc = sin(p * 3.14159);
        vec3 c = mix(a, b, p) + arc * vec3((aSeed.x - .5) * 5., 1.4 + aSeed.y * 2.6, (aSeed.y - .6) * 3.);
        float size = mix(.05, .15, aSeed.y * aSeed.y);
        float s = size * max(smoothstep(0., .08, p) * mix(1., .42, smoothstep(.75, 1., p)), loop * sin(life * 3.14159) * 1.15);
        mat3 r = rot(arc * 7. * (aSeed.xyx - .4) + loop * life * .5);
        vL = dot(r * normal, normalize(vec3(-.3, .7, .65))) * .5 + .5;
        vec3 col = mix(vec3(.08, .82, 1.), vec3(.93, .45, 1.), clamp(aFrom.x / 6. + .5, 0., 1.));
        col = mix(col, vec3(.22, .48, 1.), step(.72, aSeed.x) * .8);
        vC = col;
        gl_Position = projectionMatrix * viewMatrix * vec4(r * position * s + c, 1.);
      }`,
    fragmentShader: `varying vec3 vC; varying float vL; void main() { gl_FragColor = vec4(vC * mix(.45, 1.2, vL), 1.); }`,
  }));
  m.frustumCulled = false;
  return m;
}

function wave(uniforms, nx, nz) {
  const p = new Float32Array(nx * nz * 3);
  for (let i = 0, k = 0; i < nx; i++) for (let j = 0; j < nz; j++) { p[k++] = (i / (nx - 1) - 0.5) * 26; p[k++] = 0; p[k++] = -10 + (j / (nz - 1)) * 15; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
  const m = new T.Points(g, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uT, uPx; varying vec4 vC; ${WAVE}
      void main() {
        vec3 q = position; q.y = waveY(q.xz, uT);
        vec4 m = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m;
        gl_PointSize = uPx * 20. / -m.z;
        float crest = smoothstep(-3.4, -2.1, q.y);
        float fade = smoothstep(-10., -3., q.z) * smoothstep(13., 6., abs(q.x));
        vC = vec4(mix(vec3(.05, .5, 1.), vec3(.75, .3, 1.), smoothstep(-6., 7., q.x)), fade * mix(.18, .95, crest));
      }`,
    fragmentShader: `varying vec4 vC; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(.5, .2, d)); }`,
  }));
  m.frustumCulled = false;
  return m;
}

function ring(uniforms) {
  return new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
      uniform float uRing; varying vec2 vP;
      void main() {
        float d = abs(length(vP) - 4.05);
        vec3 c = mix(vec3(.04, .62, 1.), vec3(.86, .30, 1.), smoothstep(-3.5, 3.5, vP.x + vP.y * .25));
        float a = smoothstep(.06, .035, d) + exp(-d * 4.5) * .34;
        a *= smoothstep(7., 5.2, length(vP));
        gl_FragColor = vec4(c, a * uRing);
      }`,
  }));
}

export function createWorld(canvas, { reduced }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x01031c, 1);
  const small = innerWidth < 900;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 0.1, 60), logo = new T.Group();
  const U = { uD: { value: 0.035 }, uT: { value: 4 }, uRibbon: { value: logo.matrixWorld }, uPx: { value: 1 }, uRing: { value: 1 } };
  const band = ribbon(U), halo = ring(U);
  halo.position.z = -1.6;
  logo.add(band, halo);
  scene.add(logo, pixels(U, small ? 1100 : 2600), wave(U, small ? 110 : 190, small ? 44 : 70));

  const state = { dissolve: 0, end: 0, mode: 'start', visible: true, paused: false };
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  let wide = 1, last = 0, raf = 0, width = 0, fit = { s: 1, y: 1, es: 1, ey: 0 };
  const touch = !matchMedia('(hover:hover)').matches;

  function resize() {
    // Mobile address bars change only the height; ignoring that avoids a visible jump
    if (touch && innerWidth === width) return;
    width = innerWidth;
    const w = innerWidth, h = canvas.clientHeight || innerHeight, pr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    cam.aspect = w / h; wide = cam.aspect; cam.updateProjectionMatrix(); U.uPx.value = pr * Math.min(1.25, Math.max(0.7, h / 800));
    // Fit the logo into the free space between the navigation and the hero text
    const unit = 2 * Math.tan(19 * Math.PI / 180) * 12 / h, land = wide > 1.1, halfW = unit * w / 2;
    const hero = document.querySelector('.hero'), block = hero.querySelector(land ? '.hero-side' : '.hero-tx');
    const text = hero.offsetHeight - parseFloat(getComputedStyle(hero).paddingBottom) - block.offsetHeight, free = Math.max(110, text - 60);
    fit.s = Math.min(land ? 0.82 : 1.1, halfW / (land ? 9 : 4.5), free * unit / 2 / 4.05 * (land ? 1.06 : 1));
    fit.y = (h / 2 - (60 + free / 2)) * unit + 0.12;
    // Closing scene: size the ring so it holds both the ribbon and the wordmark
    const end = document.querySelector('#end').getBoundingClientRect(), word = document.querySelector('.end-word').getBoundingClientRect();
    const base = innerHeight - (end.bottom - word.bottom), r = Math.min(w * 0.46, (base - 82) / 1.72);
    fit.es = r * unit / 5.35;
    fit.ey = (h / 2 - (base - r * 0.72)) * unit + 0.95 * fit.es;
    draw(0);
  }
  function draw(dt) {
    if (!state.paused && !reduced) U.uT.value += dt;
    const t = U.uT.value, k = 1 - Math.exp(-dt * 4);
    ptr.sx += (ptr.x - ptr.sx) * k; ptr.sy += (ptr.y - ptr.sy) * k;
    const land = wide > 1.1, d = state.dissolve, halfW = Math.tan(19 * Math.PI / 180) * 12 * wide;
    if (state.mode === 'start') {
      U.uD.value = 0.035 + d * 0.965;
      logo.scale.setScalar(fit.s);
      logo.position.set(land ? halfW * 0.36 : 0, fit.y, 0);
      logo.rotation.set(-0.08 + ptr.sy * 0.16 + d * 0.5, -0.18 + ptr.sx * 0.3 + Math.sin(t * 0.35) * 0.08 - d * 0.9, 0);
      halo.position.y = 0; halo.scale.setScalar(1 + d * 2.4); U.uRing.value = Math.max(0, 1 - d * 1.7);
      cam.position.set(ptr.sx * 0.35, 0.2 + d * 0.9, 12 - d * 3.6);
    } else {
      const e = state.end;
      U.uD.value = 1 - e * 0.965;
      logo.scale.setScalar(fit.es);
      logo.position.set(0, fit.ey, 0);
      logo.rotation.set(ptr.sy * 0.14, (1 - e) * 1.1 + ptr.sx * 0.26 + Math.sin(t * 0.35) * 0.06, 0);
      halo.scale.setScalar(1.32 + (1 - e)); halo.position.y = -0.95; U.uRing.value = e;
      cam.position.set(ptr.sx * 0.3, 0.2 + (1 - e) * 0.8, 12);
    }
    cam.lookAt(0, 0, 0);
    logo.updateMatrixWorld();
    renderer.render(scene, cam);
  }
  function loop(now) {
    raf = 0;
    draw(Math.min(0.05, (now - last) / 1000)); last = now;
    if (state.visible && !document.hidden && !reduced) raf = requestAnimationFrame(loop);
  }
  function wake() { if (!raf && state.visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', wake);
  if (!reduced) addEventListener('pointermove', (e) => { if (!state.paused) { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  resize(); wake();
  document.fonts.ready.then(() => { width = 0; resize(); });
  return { state, wake };
}
