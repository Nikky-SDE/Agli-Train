// The night railway behind the page. Fog thickens as the chance falls and the signals show the state.
// Decoration only: the page says everything in words too, and works without WebGL.
import * as THREE from "./vendor/three.module.js";

const canvas = document.getElementById("scene");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SIGNAL = { go: 0x2bff88, care: 0xffb020, stop: 0xff3b3b, none: 0x9fb4cc };
const LOOP = 160; // the world repeats after this many metres
const want = { fog: .012, speed: 24, signal: "go", board: ["अगली ट्रेन", "AGLI TRAIN"] };
const now = { fog: .05, speed: 24 };

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
const world = new THREE.Scene();
const haze = new THREE.Color(0x1b2838);
world.background = haze;
world.fog = new THREE.FogExp2(haze, now.fog);
const camera = new THREE.PerspectiveCamera(38, 1, .1, 400);

world.add(new THREE.HemisphereLight(0x8fb2dd, 0x1a1c22, 1.5));
const moon = new THREE.DirectionalLight(0xbcd4ff, 1.8);
moon.position.set(-12, 16, 14);
world.add(moon);

const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...more });
const box = (w, h, d, material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
};

function picture(width, height, paint) {
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  paint(c.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const glowMap = picture(128, 128, (g, w) => {
  const fade = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(.18, "rgba(255,255,255,.45)");
  fade.addColorStop(.5, "rgba(255,255,255,.1)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, w, w);
});
function glow(color, size, opacity = 1) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowMap, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sprite.scale.setScalar(size);
  return sprite;
}

// ---------- ground, rails and sleepers
world.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat(0x10151b, { roughness: 1 })), { name: "ground" }));
world.getObjectByName("ground").rotation.x = -Math.PI / 2;
const TRACKS = [0, 5.2];
for (const x of TRACKS) {
  world.add(box(3.6, .22, 400, mat(0x2b2f35, { roughness: 1 }), x, .1));
  for (const side of [-.84, .84]) world.add(box(.09, .18, 400, mat(0xa9b6c4, { roughness: .3, metalness: .35 }), x + side, .42));
}
const moving = new THREE.Group(); // everything that slides past the train
world.add(moving);
const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, .14, .28), mat(0x6b6f75, { roughness: 1 }), 2 * LOOP * 2 / .8 | 0);
const spot = new THREE.Matrix4();
for (let i = 0; i < sleepers.count; i++) sleepers.setMatrixAt(i, spot.makeTranslation(TRACKS[i % 2], .27, (i >> 1) * .8 - LOOP));
moving.add(sleepers);

// ---------- things beside the track, placed twice so the loop has no seam
const lamps = [];
function beside(z, build) {
  for (const copy of [0, -LOOP]) {
    const group = build();
    group.position.z = z + copy;
    moving.add(group);
  }
}
const steel = mat(0x4a5563), dark = mat(0x161b22);
for (let z = 0; z < LOOP; z += 40) {
  beside(z, () => {
    const mast = new THREE.Group();
    mast.add(box(.2, 8.2, .2, steel, 8.2, 4.1), box(.2, 8.2, .2, steel, -2.9, 4.1), box(11.4, .16, .16, steel, 2.6, 7.6));
    for (const x of TRACKS) mast.add(box(.06, 1.2, .06, steel, x, 7));
    return mast;
  });
  beside(z + 20, () => {
    const lamp = new THREE.Group(), light = glow(0xffc37a, 5, .85);
    light.position.set(-5.6, 6.3, 0);
    lamp.add(box(.12, 6.3, .12, dark, -6.6, 3.1), box(1.2, .1, .16, dark, -6, 6.35), light);
    return lamp;
  });
}
for (const x of TRACKS) world.add(box(.025, .025, 400, dark, x, 6.4), box(.025, .025, 400, dark, x, 7.5));
for (let i = 0; i < 18; i++) {
  const z = i * LOOP / 18 + Math.sin(i * 7) * 3, x = 17 + (i * 37 % 19), tall = 3 + (i * 13 % 5);
  beside(z, () => {
    const tree = new THREE.Group(), crown = new THREE.Mesh(new THREE.IcosahedronGeometry(tall * .5, 1), mat(0x14221f, { roughness: 1, flatShading: true }));
    crown.position.set(x, tall, 0);
    tree.add(crown, box(.3, tall, .3, dark, x, tall / 2));
    return tree;
  });
}
const aspects = [];
beside(70, () => {
  const signal = new THREE.Group(), lens = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false }));
  const halo = glow(0xffffff, 5, .8);
  halo.material.toneMapped = false;
  lens.position.set(-3.4, 5.1, .3); halo.position.set(-3.4, 5.1, 1.2);
  signal.add(box(.16, 5, .16, steel, -3.4, 2.5), box(.62, 1.5, .3, dark, -3.4, 5.1), lens, halo);
  aspects.push(lens.material, halo.material);
  return signal;
});

// ---------- station nameboard
const board = document.createElement("canvas");
board.width = 1024; board.height = 400;
const boardMap = new THREE.CanvasTexture(board);
boardMap.colorSpace = THREE.SRGBColorSpace;
function paintBoard([top, bottom]) {
  const g = board.getContext("2d");
  g.fillStyle = "#ffd21f"; g.fillRect(0, 0, 1024, 400);
  g.strokeStyle = g.fillStyle = "#141414"; g.lineWidth = 12; g.strokeRect(18, 18, 988, 364);
  g.textAlign = "center"; g.textBaseline = "middle";
  const fit = (text, y, size) => {
    do g.font = `800 ${size}px Archivo, "Noto Sans Devanagari", sans-serif`; while (g.measureText(text).width > 920 && (size -= 6) > 20);
    g.fillText(text, 512, y);
  };
  if (top) { fit(top, 130, 120); fit(bottom, 275, 130); } else fit(bottom, 205, 190);
  boardMap.needsUpdate = true;
}
beside(112, () => {
  const sign = new THREE.Group(), plate = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.1), new THREE.MeshBasicMaterial({ map: boardMap }));
  plate.position.set(-5.4, 3, .1); plate.rotation.y = .35;
  sign.add(plate, box(.14, 3.6, .14, dark, -7.4, 1.8, .4), box(.14, 3.6, .14, dark, -3.4, 1.8, -.9));
  return sign;
});

// ---------- the train: one skin stretched over cross-sections, so the nose is a real curve
const around = 200, OUTLINE = []; // a rounded square, with points spread evenly so painted edges stay sharp
{
  const fine = Array.from({ length: 4001 }, (_, i) => {
    const a = i / 4000 * Math.PI * 2, soft = v => Math.sign(v) * Math.abs(v) ** .42;
    return [soft(Math.sin(a)), soft(Math.cos(a))];
  });
  const sum = [0];
  for (let i = 1; i < fine.length; i++) sum.push(sum[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  for (let i = 0, j = 0; i <= around; i++) {
    while (j < 4000 && sum[j] < sum[4000] * i / around) j++;
    OUTLINE.push(fine[j]);
  }
}
function skin(length, nose) {
  const along = nose ? 90 : 2, at = [], tint = [], index = [], c = new THREE.Color();
  for (let j = 0; j <= along; j++) {
    const v = j / along, z = -length * v, t = nose ? Math.min(1, length * v / 6.5) : 1;
    const high = .62 + 2.55 * Math.pow(t, .62), wide = 1.02 + .5 * Math.pow(t, .5), low = .62 + .12 * (1 - t);
    for (let i = 0; i <= around; i++) {
      const x = OUTLINE[i][0] * wide, y = low + high * (.5 + .5 * OUTLINE[i][1]);
      at.push(x, y, z);
      const up = (y - low) / high, glass = nose && t > .2 && t < .72 && up > .55 && Math.abs(x) < wide * .93;
      c.set(glass ? 0x070b11 : up < .13 ? 0x2a323c : up > .24 && up < .36 ? 0x0c50c4 : up > .97 ? 0xaab4c0 : 0xf2f5f9);
      tint.push(c.r, c.g, c.b);
      if (i < around && j < along) {
        const p = j * (around + 1) + i, q = p + around + 1;
        index.push(p, p + 1, q, q, p + 1, q + 1);
      }
    }
  }
  if (nose) { // close the front
    const middle = at.length / 3;
    at.push(0, 1.2, .22); c.set(0xf2f5f9); tint.push(c.r, c.g, c.b);
    for (let i = 0; i < around; i++) index.push(middle, i + 1, i);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .08, side: THREE.DoubleSide }));
}
const windows = Object.assign(picture(1024, 64, (g, w, h) => {
  g.fillStyle = "#05080d"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 5 === 3 ? "#6d5a3a" : "#ffd9a0";
    g.beginPath(); g.roundRect(i * w / 12 + 12, 9, w / 12 - 24, h - 18, 8); g.fill();
  }
}), { anisotropy: 8 });
const train = new THREE.Group();
function coach(length, z, nose) {
  const car = new THREE.Group();
  car.add(skin(length, nose));
  const from = nose ? 7.5 : 1, span = length - from - 1;
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(span, .82), new THREE.MeshBasicMaterial({ map: windows }));
    strip.position.set(side * 1.535, 2.55, -from - span / 2);
    strip.rotation.y = side * Math.PI / 2;
    car.add(strip);
  }
  for (const b of [nose ? 5 : 3, length - 3]) car.add(box(2.2, .5, 3, dark, 0, .62, -b));
  car.position.z = z;
  train.add(car);
}
coach(21, 0, true);
for (let i = 1; i < 6; i++) coach(20, -21.5 - (i - 1) * 20.5, false);
for (const side of [-.74, .74]) {
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
  lamp.position.set(side, 1.32, -.02); lamp.scale.set(1.5, .7, 1);
  const halo = glow(0xdfeaff, 4.6, .95);
  halo.position.set(side, 1.32, .3);
  train.add(lamp, halo);
}
// A cone that fades at its outline and along its length, so the light has no hard edge.
const beam = new THREE.Mesh(new THREE.ConeGeometry(4.6, 30, 64, 1, true), new THREE.ShaderMaterial({
  uniforms: { strength: { value: .2 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 n, eye; varying float along;
    void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; eye = -p.xyz; along = uv.y; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float strength; varying vec3 n, eye; varying float along;
    void main() { float edge = abs(dot(normalize(n), normalize(eye))); gl_FragColor = vec4(.8, .88, 1., strength * pow(edge, 3.) * pow(along, 2.) * smoothstep(1., .9, along)); }` }));
beam.rotation.x = -Math.PI / 2 + .02;
beam.position.set(0, 1.3, 15);
const head = new THREE.SpotLight(0xdfeaff, 500, 70, .4, .7, 1.6);
head.position.set(0, 1.6, .5); head.target.position.set(0, 0, 26);
train.add(beam, head, head.target);
world.add(train);

// ---------- drifting mist
const mistMap = picture(256, 256, (g, w) => {
  for (let i = 0; i < 26; i++) {
    const x = w / 2 + Math.sin(i * 12.9) * 62, y = w / 2 + Math.sin(i * 78.2) * 40, r = 26 + (i * 29 % 34);
    const fade = g.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, "rgba(255,255,255,.1)"); fade.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = fade; g.fillRect(0, 0, w, w);
  }
});
const mist = Array.from({ length: 26 }, (_, i) => {
  const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistMap, color: 0x9db4d0, transparent: true, depthWrite: false, fog: false }));
  puff.scale.set(22 + i * 7 % 14, 8 + i * 5 % 6, 1);
  puff.position.set(-14 + i * 11 % 34, 1.4 + i * 3 % 4, -60 + i * 37 % 76);
  world.add(puff);
  return puff;
});

// ---------- camera and loop
const look = new THREE.Vector3(), pointer = { x: 0, y: 0, sx: 0, sy: 0 };
let wideView = true, dirty = true, travelled = 70, last = 0, asleep = false;
function resize() {
  const w = innerWidth, h = innerHeight;
  wideView = w >= 900;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = wideView ? 36 : 50;
  // Keep the train clear of the words: to the right on wide screens, at the top on phones.
  camera.setViewOffset(w, h, wideView ? -w * .2 : 0, wideView ? -h * .02 : h * .2, w, h);
  dirty = true;
}
function frame(ms) {
  requestAnimationFrame(frame);
  if (asleep || (still.matches && !dirty)) return;
  const dt = Math.min(.05, (ms - last) / 1000) || 0, t = still.matches ? 0 : ms / 1000;
  last = ms;
  const ease = still.matches ? 1 : 1 - Math.exp(-dt * 1.3);
  now.fog += (want.fog - now.fog) * ease;
  now.speed += (want.speed - now.speed) * ease;
  if (!still.matches) travelled += now.speed * dt;
  moving.position.z = travelled % LOOP;
  const thick = Math.min(1, now.fog / .05);
  world.fog.density = now.fog;
  haze.setRGB(.012 + .085 * thick, .022 + .105 * thick, .042 + .13 * thick);
  beam.material.uniforms.strength.value = .15 + .5 * thick;
  mist.forEach((puff, i) => {
    puff.material.opacity = (.08 + .62 * thick) * (.75 + .25 * Math.sin(t * .4 + i));
    if (still.matches) return;
    puff.position.z += dt * (1.2 + now.speed * .22);
    if (puff.position.z > 16) puff.position.z -= 76;
  });
  train.position.y = Math.sin(t * 9) * .006 * now.speed / 24;
  pointer.sx += (pointer.x - pointer.sx) * ease; pointer.sy += (pointer.y - pointer.sy) * ease;
  const drift = Math.sin(t * .16);
  camera.position.set(-6.2 + drift * .9 + pointer.sx * 1.1, 2.5 + Math.cos(t * .13) * .3 - pointer.sy * .5, 13.5 + drift * 1.4);
  camera.lookAt(look.set(.4, 1.9, -5));
  renderer.render(world, camera);
  dirty = false;
}

function apply() {
  const s = window.sceneState || {};
  want.fog = .008 + .054 * Math.min(1, Math.max(0, s.risk ?? .18));
  want.speed = s.speed ?? 24;
  for (const m of aspects) m.color.set(SIGNAL[s.signal || "go"]);
  paintBoard(s.board || want.board);
  dirty = true;
}
addEventListener("resize", resize);
addEventListener("scene", apply);
addEventListener("pointermove", e => { if (e.pointerType === "mouse") { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; } });
document.addEventListener("visibilitychange", () => { asleep = document.hidden; });
resize();
apply();
document.fonts.load("800 100px Archivo").then(apply, () => {});
requestAnimationFrame(frame);
canvas.classList.add("ready");
