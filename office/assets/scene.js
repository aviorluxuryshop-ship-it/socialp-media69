// Socialp Media Web Design Office: the 3D world.
// One renderer, two scenes: a night city with the Socialp tower (arrival), and the
// office floor drawn like an architect's maquette (work). Office light follows the
// real Istanbul clock: day, evening, night.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { AGENTS, DEPARTMENTS, DEPT_BY_ID } from '/lib/roster.js';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CRIMSON = new THREE.Color('#c2151f');
// Camera moves keep to wall-clock time even when frames drop, so the arrival
// never drags on a slow device.
gsap.ticker.lagSmoothing(0);

// ---------------------------------------------------------------- utilities

function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

const PERSON_MATS = new Map();
function personMat(color, roughness) {
  const k = color + roughness;
  if (!PERSON_MATS.has(k)) PERSON_MATS.set(k, new THREE.MeshStandardMaterial({ color, roughness }));
  return PERSON_MATS.get(k);
}

function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// ---------------------------------------------------------------- the city

function buildCity(markImg, renderer) {
  const scene = new THREE.Scene();
  const pmremCity = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremCity.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  scene.background = new THREE.Color('#06070a');
  scene.fog = new THREE.FogExp2('#0d0d12', 0.0034);

  // Sky: deep ink overhead, a low warm haze where the city meets it.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: new THREE.Color('#040508') }, horizon: { value: new THREE.Color('#1d1a1f') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float k = smoothstep(-0.02, 0.35, vP.y); gl_FragColor = vec4(mix(horizon, top, k), 1.0); }',
    }),
  );
  scene.add(sky);

  scene.add(new THREE.HemisphereLight('#3a4258', '#050506', 0.55));
  const moon = new THREE.DirectionalLight('#9fb0d0', 0.6);
  moon.position.set(-120, 160, 80);
  scene.add(moon);

  // Streets: a dark ground with faint lane lines.
  const groundTex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#0a0b0e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke();
      g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke();
    }
  }, { repeat: [60, 60] });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Buildings: one instanced box; windows are drawn in the shader from world position,
  // so every tower gets crisp, correctly sized windows whatever its scale.
  const uniforms = { uWindow: { value: 1.0 }, uTime: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: '#14161b', roughness: 0.55, metalness: 0.35 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCityWP;\nvarying vec3 vCityN;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 cwp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cwp = instanceMatrix * cwp;
        #endif
        cwp = modelMatrix * cwp;
        vCityWP = cwp.xyz;
        vCityN = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCityWP;
        varying vec3 vCityN;
        uniform float uWindow;
        uniform float uTime;
        float cityHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (abs(vCityN.y) < 0.5 && vCityWP.y > 3.0) {
          vec2 p = abs(vCityN.x) > 0.5 ? vec2(vCityWP.z, vCityWP.y) : vec2(vCityWP.x, vCityWP.y);
          vec2 sz = vec2(1.7, 2.6);
          vec2 cell = floor(p / sz);
          vec2 f = fract(p / sz);
          float win = step(0.16, f.x) * step(f.x, 0.84) * step(0.2, f.y) * step(f.y, 0.8);
          float h = cityHash(cell + floor(vCityWP.xz * 0.07) * 17.3);
          float lit = step(0.58, h);
          float flick = step(0.995, cityHash(cell + floor(uTime * 0.2)));
          lit = abs(lit - flick);
          vec3 warm = vec3(1.0, 0.8, 0.56);
          vec3 cool = vec3(0.72, 0.82, 1.0);
          vec3 wc = mix(warm, cool, step(0.86, h));
          totalEmissiveRadiance += wc * win * lit * uWindow * (0.45 + 0.55 * cityHash(cell + 3.7));
          diffuseColor.rgb += win * 0.02;
        }`,
      );
  };

  const r = rand(7);
  const boxes = [];
  const BLOCK = 22;
  const N = 11;
  for (let i = -N; i <= N; i++) {
    for (let j = -N; j <= N; j++) {
      if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue; // plaza around the tower
      const cx = i * BLOCK;
      const cz = j * BLOCK;
      const dist = Math.hypot(i, j);
      const lots = 1 + Math.floor(r() * 3);
      for (let k = 0; k < lots; k++) {
        const w = 5 + r() * 8;
        const d = 5 + r() * 8;
        // Low streets around the tower, a ring of tall towers further out as a skyline.
        const ring = Math.max(0, 1 - Math.abs(dist - 8) / 3);
        const low = dist < 5 ? 0.55 : 1;
        const hgt = (8 + r() * 22) * low + ring * r() * 52;
        const ox = (r() - 0.5) * (BLOCK - w - 6);
        const oz = (r() - 0.5) * (BLOCK - d - 6);
        boxes.push([cx + ox, cz + oz, w, hgt, d]);
      }
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(geo, mat, boxes.length);
  const m4 = new THREE.Matrix4();
  boxes.forEach(([x, z, w, h, d], idx) => {
    m4.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d));
    inst.setMatrixAt(idx, m4);
  });
  scene.add(inst);

  // The Socialp tower. Dark glass curtain wall (ambientCG Facade001, CC0) on a
  // white banded podium (ambientCG Facade006, CC0), a setback crown with a spire,
  // crimson light lines on the corners, a canopy over the entrance and the
  // wordmark on all four faces.
  const loader = new THREE.TextureLoader();
  const tex = (url, repeat, srgb = true) => {
    const t = loader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = 16;
    return t;
  };
  const tower = new THREE.Group();

  // Lit windows glow: the facade photo already holds warm windows, so the emissive
  // channel reads the same map and lights only its bright warm pixels.
  const windowGlow = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_MAP
          vec3 fc = texture2D(map, vMapUv).rgb;
          float fl = dot(fc, vec3(0.3, 0.55, 0.15));
          totalEmissiveRadiance += fc * (0.14 + smoothstep(0.32, 0.62, fl) * 0.85);
        #endif`);
  };

  // One facade tile is 14 m wide and 12 floors (about 44 m) tall.
  const glass = (w, h) => new THREE.MeshStandardMaterial({
    map: tex('/assets/tex/facade.jpg', [w / 14, h / 44]),
    color: '#ffffff', metalness: 0.35, roughness: 0.32,
    emissive: '#000000',
  });
  const shaftMat = glass(14, 92);
  shaftMat.onBeforeCompile = windowGlow;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(14, 92, 14).translate(0, 46, 0), shaftMat);
  tower.add(shaft);

  const podiumMat = new THREE.MeshStandardMaterial({
    map: tex('/assets/tex/podium-color.jpg', [26 / 18, 12 / 18]),
    color: '#d9dcdc', roughness: 0.5, metalness: 0.2,
    emissive: '#ffe7c4', emissiveIntensity: 0.12,
  });
  podiumMat.emissiveMap = podiumMat.map;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(26, 12, 26).translate(0, 6, 0), podiumMat);
  tower.add(podium);
  const podiumCap = new THREE.Mesh(new THREE.BoxGeometry(27, 0.6, 27), new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.4, metalness: 0.7 }));
  podiumCap.position.y = 12.3;
  tower.add(podiumCap);

  const upperMat = glass(11, 10);
  upperMat.onBeforeCompile = windowGlow;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(11, 10, 11).translate(0, 97, 0), upperMat);
  tower.add(upper);
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#0d0e11', roughness: 0.3, metalness: 0.8 });
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(15, 0.8, 15), darkMetal);
  ledge.position.y = 92.4;
  tower.add(ledge);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 12), darkMetal);
  crown.position.y = 102.8;
  tower.add(crown);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 16, 8), darkMetal);
  spire.position.y = 111.6;
  tower.add(spire);

  // Corner light lines in the brand crimson, kept dim so they read as detail.
  const ledMat = new THREE.MeshBasicMaterial({ color: '#7a0d14', toneMapped: false });
  for (const [x, z] of [[7.05, 7.05], [-7.05, 7.05], [7.05, -7.05], [-7.05, -7.05]]) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.22, 80, 0.22), ledMat);
    led.position.set(x, 52.5, z);
    tower.add(led);
  }

  // Entrance: canopy, warm lobby glow, a small wordmark over the doors (all four sides).
  const lobbyGlow = new THREE.MeshBasicMaterial({ color: '#f6dcb2', transparent: true, opacity: 0.55, toneMapped: false });
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2;
    const g = new THREE.Group();
    g.rotation.y = a;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(10, 0.35, 4), darkMetal);
    canopy.position.set(0, 4.6, 14.6);
    g.add(canopy);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.2), lobbyGlow);
    door.position.set(0, 2.1, 13.02);
    g.add(door);
    tower.add(g);
  }

  const signTex = canvasTexture(1024, 400, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const ratio = markImg.width / markImg.height;
    const mh = h * 0.78;
    const mw = mh * ratio;
    g.drawImage(markImg, (w - mw) / 2, (h - mh) / 2, mw, mh);
  });
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, fog: false });
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.7), signMat);
    sign.position.set(Math.sin(a) * 7.06, 86, Math.cos(a) * 7.06);
    sign.rotation.y = a;
    tower.add(sign);
    const small = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.3), signMat);
    small.position.set(Math.sin(a) * 13.2, 9, Math.cos(a) * 13.2);
    small.rotation.y = a;
    tower.add(small);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 16), new THREE.MeshBasicMaterial({ color: CRIMSON, toneMapped: false }));
  beacon.position.y = 119.8;
  tower.add(beacon);
  scene.add(tower);

  // Plaza paving around the tower.
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.6, metalness: 0.2 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  scene.add(plaza);

  // Street lights: a warm dot at every corner and mid-block.
  const lamps = [];
  for (let i = -N; i <= N + 1; i++) {
    for (let j = -N; j <= N + 1; j++) {
      const x = i * BLOCK - BLOCK / 2;
      const z = j * BLOCK - BLOCK / 2;
      lamps.push(x, 4, z, x + BLOCK / 2, 4, z, x, 4, z + BLOCK / 2);
    }
  }
  const lampGeo = new THREE.BufferGeometry();
  lampGeo.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
  scene.add(new THREE.Points(lampGeo, new THREE.PointsMaterial({ color: '#ffcf96', size: 0.9, transparent: true, opacity: 0.75, toneMapped: false })));

  // Traffic: points that run along the avenues, warm one way, red the other.
  const CARS = 260;
  const carPos = new Float32Array(CARS * 3);
  const carCol = new Float32Array(CARS * 3);
  const cars = [];
  const rc = rand(11);
  for (let c = 0; c < CARS; c++) {
    const alongX = rc() > 0.5;
    const lane = (Math.floor(rc() * (2 * N + 1)) - N) * BLOCK - BLOCK / 2;
    const dir = rc() > 0.5 ? 1 : -1;
    const side = dir * 1.1;
    cars.push({ alongX, lane: lane + side, dir, t: (rc() - 0.5) * 2 * N * BLOCK, v: 9 + rc() * 10 });
    const col = dir > 0 ? [1.0, 0.86, 0.62] : [0.85, 0.12, 0.14];
    carCol.set(col, c * 3);
  }
  const carGeo = new THREE.BufferGeometry();
  carGeo.setAttribute('position', new THREE.BufferAttribute(carPos, 3));
  carGeo.setAttribute('color', new THREE.BufferAttribute(carCol, 3));
  const carPts = new THREE.Points(carGeo, new THREE.PointsMaterial({ size: 1.1, vertexColors: true, transparent: true, opacity: 0.9, toneMapped: false }));
  scene.add(carPts);

  const span = N * BLOCK;
  function tick(dt, t) {
    uniforms.uTime.value = t;
    for (let c = 0; c < CARS; c++) {
      const car = cars[c];
      car.t += car.dir * car.v * dt;
      if (car.t > span) car.t = -span;
      if (car.t < -span) car.t = span;
      if (car.alongX) carPos.set([car.t, 0.6, car.lane], c * 3);
      else carPos.set([car.lane, 0.6, car.t], c * 3);
    }
    carGeo.attributes.position.needsUpdate = true;
    beacon.material.color.copy(CRIMSON).multiplyScalar(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.6)));
  }

  return { scene, tick, tower };
}

// ---------------------------------------------------------------- the office

// Floor plan in world units. Two rows of rooms either side of a corridor.
const ROOM_W = 17;
const ROOM_D = 10;
const GAP = 1;
const CORRIDOR = 4;
const PLAN = [
  ['yonetim', 'icerik'],
  ['sosyal', 'kurgu'],
  ['satis', 'tasarim'],
  ['gece', 'web'],
];

function roomRect(row, col) {
  const x0 = col === 0 ? -CORRIDOR / 2 - ROOM_W : CORRIDOR / 2;
  const z0 = -((PLAN.length * (ROOM_D + GAP)) / 2) + row * (ROOM_D + GAP);
  return { x0, z0, x1: x0 + ROOM_W, z1: z0 + ROOM_D, cx: x0 + ROOM_W / 2, cz: z0 + ROOM_D / 2 };
}

const PALETTE = {
  day: {
    bg: '#e7e4df', hemiSky: '#ffffff', hemiGround: '#bfb6a8', hemi: 0.75, sun: 1.9, sunColor: '#fff3e2',
    slab: '#d6d1c9', floor: '#d2b894', corridor: '#e9e6e0', wall: '#f1eee9', lamp: 0, env: 0.4, exposure: 0.95,
  },
  evening: {
    bg: '#2a2622', hemiSky: '#ffd8b0', hemiGround: '#3a3029', hemi: 0.5, sun: 1.0, sunColor: '#ffad66',
    slab: '#bdb5aa', floor: '#b8996f', corridor: '#d6d0c7', wall: '#e9e4dc', lamp: 0.8, env: 0.3, exposure: 1.0,
  },
  night: {
    bg: '#0b0c10', hemiSky: '#5a6684', hemiGround: '#0a0a0c', hemi: 0.45, sun: 0.3, sunColor: '#8aa0c8',
    slab: '#4a4845', floor: '#6a5844', corridor: '#6a6762', wall: '#8b8984', lamp: 1.6, env: 0.2, exposure: 1.05,
  },
};

function buildOffice(markImg, renderer) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const hemi = new THREE.HemisphereLight('#ffffff', '#cfc8bd', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff6ea', 2.4);
  sun.position.set(30, 48, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.blurSamples = 16;
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 120;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);

  const M = {
    slab: new THREE.MeshStandardMaterial({ color: '#d9d5ce', roughness: 0.92 }),
    corridor: new THREE.MeshStandardMaterial({ color: '#ebe8e3', roughness: 0.6 }),
    wall: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ color: '#dbe8ee', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.26, depthWrite: false }),
    frost: new THREE.MeshStandardMaterial({ color: '#f4f7f8', roughness: 0.85, transparent: true, opacity: 0.72, depthWrite: false }),
    brassDoor: new THREE.MeshStandardMaterial({ color: '#c49a5a', roughness: 0.3, metalness: 0.85, emissive: '#6b4a1c', emissiveIntensity: 0.5 }),
    frame: new THREE.MeshStandardMaterial({ color: '#25272b', roughness: 0.45, metalness: 0.3 }),
    desk: new THREE.MeshStandardMaterial({ color: '#2a211b', roughness: 0.45, metalness: 0.05 }),
    black: new THREE.MeshStandardMaterial({ color: '#26272a', roughness: 0.55, metalness: 0.12 }),
    leather: new THREE.MeshStandardMaterial({ color: '#1d1d20', roughness: 0.7 }),
    figure: new THREE.MeshStandardMaterial({ color: '#ebe8e3', roughness: 0.75 }),
    founder: new THREE.MeshStandardMaterial({ color: '#121214', roughness: 0.6 }),
    stone: new THREE.MeshStandardMaterial({ color: '#efece7', roughness: 0.25, metalness: 0.05 }),
    foliage: new THREE.MeshStandardMaterial({ color: '#7f8a78', roughness: 0.9, flatShading: true }),
    pot: new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.8 }),
    trim: new THREE.MeshStandardMaterial({ color: '#4a3a2e', roughness: 0.55 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: '#ffe2b8', toneMapped: false }),
  };

  const woodTex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#8c7058';
    g.fillRect(0, 0, w, h);
    const rr = rand(3);
    const plank = 32;
    for (let y = 0; y < h; y += plank) {
      let x = -rr() * 200;
      while (x < w) {
        const len = 140 + rr() * 220;
        const tone = 0.88 + rr() * 0.2;
        g.fillStyle = `rgba(${Math.round(178 * tone)},${Math.round(148 * tone)},${Math.round(116 * tone)},1)`;
        g.fillRect(x, y, len - 2, plank - 2);
        g.strokeStyle = 'rgba(80,55,30,0.06)';
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          const yy = y + 4 + rr() * (plank - 8);
          g.moveTo(x, yy);
          g.bezierCurveTo(x + len * 0.3, yy + 2, x + len * 0.6, yy - 2, x + len - 2, yy);
          g.stroke();
        }
        x += len;
      }
    }
  }, { repeat: [3, 2] });
  M.floor = new THREE.MeshStandardMaterial({ color: '#ffffff', map: woodTex, roughness: 0.42 });
  // Photographic materials (generated, made seamless); the painted textures above stay
  // as the fallback until the images arrive.
  const photoTex = (url, repeat) => new THREE.TextureLoader().load(url, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = 16;
    t.needsUpdate = true;
    for (const m of [M.floor, M.desk, M.wall]) m.needsUpdate = true;
  });
  const apply = (mat, url, repeat) => {
    const t = photoTex(url, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = 16;
    mat.map = t;
    mat.needsUpdate = true;
  };
  apply(M.floor, '/assets/tex/floor-wood.jpg', [ROOM_W / 2.6, ROOM_D / 2.6]);
  M.desk.color.set('#ffffff');
  apply(M.desk, '/assets/tex/walnut.jpg', [1, 1]);
  apply(M.wall, '/assets/tex/plaster.jpg', [3, 1]);

  // Corridor: large porcelain slabs (1.2 m), fine joints, soft veining.
  const stoneTex = canvasTexture(1024, 1024, (g, w, h) => {
    const rr = rand(21);
    const n = 4;
    const sz = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const t = 236 + Math.round(rr() * 14);
        g.fillStyle = `rgb(${t},${t - 1},${t - 4})`;
        g.fillRect(i * sz, j * sz, sz, sz);
        g.save();
        g.beginPath();
        g.rect(i * sz, j * sz, sz, sz);
        g.clip();
        for (let v = 0; v < 5; v++) {
          g.strokeStyle = `rgba(150,146,140,${0.05 + rr() * 0.08})`;
          g.lineWidth = 0.6 + rr() * 1.4;
          g.beginPath();
          const x0 = i * sz + rr() * sz;
          const y0 = j * sz + rr() * sz;
          g.moveTo(x0, y0);
          g.bezierCurveTo(x0 + (rr() - 0.5) * 220, y0 + 60, x0 + (rr() - 0.5) * 220, y0 + 150, x0 + (rr() - 0.5) * 300, y0 + 250);
          g.stroke();
        }
        g.restore();
      }
    }
    for (let k = 0; k < 6000; k++) {
      g.fillStyle = `rgba(120,116,110,${rr() * 0.05})`;
      g.fillRect(rr() * w, rr() * h, 1.5, 1.5);
    }
    g.strokeStyle = 'rgba(120,116,110,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo(i * sz, 0); g.lineTo(i * sz, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * sz); g.lineTo(w, i * sz); g.stroke();
    }
  }, { repeat: [CORRIDOR / 4.8, (PLAN.length * (ROOM_D + GAP) + 5) / 4.8] });
  M.corridor.map = stoneTex;
  M.corridor.roughness = 0.3;
  M.corridor.metalness = 0.04;
  M.corridor.needsUpdate = true;

  const root = new THREE.Group();
  scene.add(root);
  const add = (mesh, { cast = true, receive = true } = {}) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    root.add(mesh);
    return mesh;
  };

  const totalD = PLAN.length * (ROOM_D + GAP) - GAP;
  const totalW = 2 * ROOM_W + CORRIDOR;
  const slab = add(new THREE.Mesh(new THREE.BoxGeometry(totalW + 6, 1.2, totalD + 10), M.slab), { cast: false });
  slab.position.y = -0.6;
  slab.position.z = 2;
  const corridor = add(new THREE.Mesh(new THREE.BoxGeometry(CORRIDOR, 0.04, totalD + 6), M.corridor), { cast: false });
  corridor.position.set(0, 0.02, 2);

  // Reception at the open end: a stone desk and the wordmark on a black wall.
  const recZ = totalD / 2 + 4;
  const recDesk = add(new THREE.Mesh(new THREE.BoxGeometry(6, 1.05, 1.1), M.stone));
  recDesk.position.set(0, 0.525, recZ);
  const brandWall = add(new THREE.Mesh(new THREE.BoxGeometry(9, 2.8, 0.25), M.black));
  brandWall.position.set(-ROOM_W + 2.5, 1.4, recZ + 1.5);
  const markTex = canvasTexture(1024, 400, (g, w, h) => {
    const ratio = markImg.width / markImg.height;
    const mh = h * 0.8;
    g.drawImage(markImg, (w - mh * ratio) / 2, (h - mh) / 2, mh * ratio, mh);
  });
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.6), new THREE.MeshBasicMaterial({ map: markTex, transparent: true, toneMapped: false }));
  mark.position.set(-ROOM_W + 2.5, 1.45, recZ + 1.37);
  mark.rotation.y = Math.PI;
  root.add(mark);
  const markFront = mark.clone();
  markFront.position.z = recZ + 1.64;
  markFront.rotation.y = 0;
  root.add(markFront);

  const rooms = {};
  const agentNodes = {};
  const pickables = [];
  const lamps = [];
  const screens = [];

  // Real-looking indoor plants: a ceramic pot with soil, thin stems and many leaf cards
  // (a painted leaf with veins, alpha-cut), so the crown reads as foliage, not a blob.
  const leafTex = (dark) => canvasTexture(128, 192, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, dark ? '#243d22' : '#2f4f2a');
    gr.addColorStop(1, dark ? '#4a7a3a' : '#6c9a4c');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(w / 2, 2);
    g.bezierCurveTo(w * 1.02, h * 0.28, w * 0.98, h * 0.78, w / 2, h - 3);
    g.bezierCurveTo(w * 0.02, h * 0.78, -w * 0.02, h * 0.28, w / 2, 2);
    g.fill();
    g.strokeStyle = 'rgba(210,230,170,0.55)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(w / 2, h - 3);
    g.lineTo(w / 2, 10);
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(210,230,170,0.25)';
    for (let y = 30; y < h - 20; y += 20) {
      g.beginPath(); g.moveTo(w / 2, y + 12); g.lineTo(w * 0.88, y - 8); g.stroke();
      g.beginPath(); g.moveTo(w / 2, y + 12); g.lineTo(w * 0.12, y - 8); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.beginPath(); g.ellipse(w * 0.36, h * 0.35, w * 0.1, h * 0.2, 0.2, 0, 7); g.fill();
  });
  const leafMats = [false, true].map((d) => new THREE.MeshStandardMaterial({
    map: leafTex(d), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55, metalness: 0,
  }));
  const leafGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const potCeramic = new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.32, metalness: 0.02 });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 1 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#5a4a38', roughness: 0.8 });
  const potProfile = [[0.0, 0], [0.24, 0], [0.3, 0.04], [0.38, 0.5], [0.4, 0.62], [0.36, 0.62], [0.0, 0.58]].map(([r, y]) => new THREE.Vector2(r, y));
  const potGeo = new THREE.LatheGeometry(potProfile, 28);
  function plant(x, z, s = 1) {
    const pot = add(new THREE.Mesh(potGeo, potCeramic));
    pot.scale.setScalar(s);
    pot.position.set(x, 0.06, z);
    const soil = add(new THREE.Mesh(new THREE.CylinderGeometry(0.34 * s, 0.34 * s, 0.03, 20), soilMat), { cast: false });
    soil.position.set(x, 0.06 + 0.58 * s, z);
    const rr = rand(Math.round((x + 50) * 31 + (z + 50) * 7));
    const stems = 3;
    for (let k = 0; k < stems; k++) {
      const lean = 0.08 + rr() * 0.12;
      const ang = (k / stems) * Math.PI * 2 + rr();
      const hgt = (1.35 + rr() * 0.55) * s;
      const stem = add(new THREE.Mesh(new THREE.CylinderGeometry(0.014 * s, 0.026 * s, hgt, 6), stemMat), { cast: false });
      stem.position.set(x + Math.cos(ang) * lean * hgt * 0.5, 0.64 * s + hgt / 2, z + Math.sin(ang) * lean * hgt * 0.5);
      stem.rotation.set(Math.sin(ang) * lean, 0, -Math.cos(ang) * lean);
      const top = { x: x + Math.cos(ang) * lean * hgt, y: 0.64 * s + hgt, z: z + Math.sin(ang) * lean * hgt };
      const n = 34;
      for (let i = 0; i < n; i++) {
        const t = 0.34 + (i / n) * 0.66;
        const la = i * 2.4 + rr() * 0.8 + k;
        const len = (0.36 + rr() * 0.16) * s * (1.2 - t * 0.4);
        const leaf = add(new THREE.Mesh(leafGeo, leafMats[(i + k) % 2]), { cast: false });
        leaf.scale.set(len * 0.72, len, 1);
        const reach = (0.05 + (1 - Math.abs(t - 0.7)) * 0.1) * s;
        leaf.position.set(
          x + (top.x - x) * t + Math.cos(la) * reach,
          0.64 * s + (top.y - 0.64 * s) * t,
          z + (top.z - z) * t + Math.sin(la) * reach,
        );
        leaf.rotation.set(0.5 + rr() * 0.8 + (1 - t) * 0.5, -la + Math.PI / 2, 0, 'YXZ');
      }
    }
  }

  function wallScreen(x, z, w, h, rotY, drawFn) {
    const tex = canvasTexture(512, Math.round((512 * h) / w), drawFn);
    const frame = add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.08), M.black));
    frame.position.set(x, 1.45, z);
    frame.rotation.y = rotY;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    panel.position.copy(frame.position);
    panel.rotation.y = rotY;
    panel.translateZ(0.045);
    root.add(panel);
    screens.push(panel);
  }

  function desk(x, z, faceZ, agent) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = faceZ > 0 ? 0 : Math.PI;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.9), M.desk);
    top.position.y = 0.76;
    g.add(top);
    for (const sx of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.8), M.trim);
      leg.position.set(sx, 0.37, 0);
      g.add(leg);
    }
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.46, 0.035), M.black);
    mon.position.set(0, 1.12, -0.22);
    g.add(mon);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), M.black);
    stand.position.set(0, 0.92, -0.24);
    g.add(stand);
    const tone = new THREE.Color(DEPT_BY_ID[agent.dept].tone);
    const scrMat = new THREE.MeshBasicMaterial({ color: tone.clone().lerp(new THREE.Color('#dfe6ee'), 0.55), toneMapped: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.4), scrMat);
    scr.position.set(0, 1.12, -0.2);
    g.add(scr);
    screens.push(scr);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.16), M.black);
    kb.position.set(0, 0.8, 0.08);
    g.add(kb);
    // what lives on a desk: a cup, a notebook, sometimes a small plant
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 12), M.stone);
    cup.position.set(0.6, 0.84, 0.05);
    g.add(cup);
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.3), agent.human ? M.leather : M.figure);
    book.position.set(-0.6, 0.8, 0.1);
    book.rotation.y = 0.2;
    g.add(book);
    if (agent.id.length % 3 === 0) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 12), M.pot);
      pot.position.set(0.75, 0.85, -0.25);
      g.add(pot);
      const rl = rand(agent.id.length * 977 + agent.id.charCodeAt(0));
      for (let i = 0; i < 9; i++) {
        const lf = new THREE.Mesh(leafGeo, leafMats[i % 2]);
        const sc = 0.11 + rl() * 0.05;
        lf.scale.set(sc * 0.72, sc, 1);
        const a = i * 2.4;
        lf.position.set(0.75 + Math.cos(a) * 0.02, 0.92 + (i / 9) * 0.1, -0.25 + Math.sin(a) * 0.02);
        lf.rotation.set(0.6 + rl() * 0.7, -a + Math.PI / 2, 0, 'YXZ');
        g.add(lf);
      }
    }
    // Chair and seated figure, facing the screen.
    const chair = new THREE.Group();
    chair.position.set(0, 0, 0.75);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.54), M.leather);
    seat.position.y = 0.5;
    chair.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.07), M.leather);
    back.position.set(0, 0.86, 0.26);
    chair.add(back);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 8), M.frame);
    post.position.y = 0.24;
    chair.add(post);
    g.add(chair);
    // A person, not a mannequin: skin, hair, shirt and trousers picked from the
    // agent's id, a neck, face details, seated legs and hands. The static parts fuse
    // into one mesh per material; one arm stays separate so it can wave.
    const figure = new THREE.Group();
    figure.position.set(0, 0, 0.72);
    const seed = [...agent.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const rnd = rand(seed);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const mat = (c, r = 0.7) => personMat(c, r);
    const skinC = pick(['#f1c7a5', '#e0ac85', '#c98f66', '#a56f4a', '#7a4d32', '#f5d5bb']);
    const hairC = agent.human ? '#1b1a19' : pick(['#1b1a19', '#2d2118', '#4a3322', '#7b5b3a', '#b0804a', '#8a8a8a', '#0f0f10']);
    const shirtC = agent.human ? '#1a1b1f' : pick(['#31445c', '#6b7280', '#8a2c34', '#e5e1d8', '#3e5a4b', '#b9a88c', '#2b2f36', '#566a8a', '#a65e4a']);
    const pantsC = pick(['#1d2127', '#2c3138', '#3a3f47', '#4b4137']);
    const skin = mat(skinC, 0.55);
    const shirt = mat(shirtC, 0.85);
    const hairM = mat(hairC, 0.5);
    const pants = mat(pantsC, 0.9);
    const dark = mat('#0e0e10', 0.6);
    const parts = [];
    const part = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.scale.set(sx, sy, sz);
      parts.push(m);
      return m;
    };
    part(new THREE.CapsuleGeometry(0.19, 0.4, 6, 16), shirt, 0, 0.98, 0.0, 0, 0, 0, 1, 1, 0.72);
    part(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 16), pants, 0, 0.66, 0.0, 0, 0, 0, 1, 1, 0.8);
    part(new THREE.CylinderGeometry(0.052, 0.06, 0.12, 12), skin, 0, 1.36, -0.01);
    part(new THREE.SphereGeometry(0.135, 24, 18), skin, 0, 1.52, -0.01, 0, 0, 0, 0.9, 1.12, 1);
    const style = agent.human ? 0 : Math.floor(rnd() * 4);
    if (style !== 3) {
      part(new THREE.SphereGeometry(0.142, 24, 14, 0, Math.PI * 2, 0, Math.PI * (style === 2 ? 0.62 : 0.5)), hairM, 0, 1.545, 0.008, -0.18, 0, 0, 0.92, 1.1, 1.02);
      if (style === 2) part(new THREE.CapsuleGeometry(0.1, 0.16, 4, 10), hairM, 0, 1.42, 0.085, 0, 0, 0, 1.15, 1, 0.55);
    }
    for (const sx of [-0.05, 0.05]) {
      part(new THREE.SphereGeometry(0.014, 8, 6), dark, sx, 1.535, -0.122);
      part(new THREE.BoxGeometry(0.06, 0.008, 0.01), hairM, sx, 1.565, -0.122);
    }
    part(new THREE.SphereGeometry(0.02, 8, 6), skin, 0, 1.505, -0.135);
    for (const sx of [-0.1, 0.1]) {
      part(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), pants, sx, 0.6, -0.2, Math.PI / 2, 0, 0);
      part(new THREE.CapsuleGeometry(0.06, 0.3, 4, 10), pants, sx, 0.3, -0.42);
      part(new THREE.BoxGeometry(0.1, 0.06, 0.2), dark, sx, 0.05, -0.47);
    }
    const arm = part(new THREE.CapsuleGeometry(0.055, 0.34, 4, 10), shirt, -0.25, 0.98, -0.18, Math.PI / 2.4, 0, 0);
    parts.splice(parts.indexOf(arm), 1);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), skin);
    hand.position.set(0, -0.26, 0);
    // fuse the still parts by material
    const byM = new Map();
    for (const m of parts) (byM.get(m.material) || byM.set(m.material, []).get(m.material)).push(m);
    for (const [material, list] of byM) {
      const geos = list.map((m) => { m.updateMatrix(); const gg = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); gg.applyMatrix4(m.matrix); return gg; });
      const fusedGeo = mergeGeometries(geos, false);
      geos.forEach((x) => x.dispose());
      list.forEach((m) => m.geometry.dispose());
      figure.add(new THREE.Mesh(fusedGeo, material));
    }
    const armL = new THREE.Group();
    armL.add(arm);
    const handL = hand.clone();
    armL.add(handL);
    armL.position.copy(arm.position);
    arm.position.set(0, 0, 0);
    armL.rotation.copy(arm.rotation);
    arm.rotation.set(0, 0, 0);
    figure.add(armL);
    const arm2 = armL.clone();
    arm2.position.x = 0.25;
    figure.add(arm2);
    g.add(figure);
    // Status ring on the floor: crimson while working.
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.62, 48),
      new THREE.MeshBasicMaterial({ color: '#9a978f', transparent: true, opacity: 0.0, side: THREE.DoubleSide, toneMapped: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.03, 0.72);
    g.add(ring);
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = o !== scr && o !== ring;
        o.receiveShadow = true;
        o.userData.agentId = agent.id;
        pickables.push(o);
      }
    });
    root.add(g);
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'tag tag-agent' + (agent.human ? ' tag-founder' : '');
    label.dataset.agent = agent.id;
    label.innerHTML = `<span class="tag-dot" aria-hidden="true"></span><span class="tag-text">${agent.name}</span>`;
    const lobj = new CSS2DObject(label);
    lobj.position.set(0, 2.05, 0.72);
    g.add(lobj);
    agentNodes[agent.id] = { group: g, figure, ring, screen: scr, label, labelObj: lobj, tone, phase: Math.random() * 6, arm: arm2, armRot: arm2.rotation.clone(), armPos: arm2.position.clone(), yaw: 0, human: !!agent.human };
  }

  PLAN.forEach((pair, row) => {
    pair.forEach((deptId, col) => {
      const R = roomRect(row, col);
      rooms[deptId] = R;
      const floor = add(new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.06, ROOM_D), M.floor), { cast: false });
      floor.position.set(R.cx, 0.03, R.cz);
      // Back wall (solid, full height) on the outer edge, glass on the corridor side.
      const outerX = col === 0 ? R.x0 : R.x1;
      const backWall = add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.8, ROOM_D + GAP), M.wall));
      backWall.position.set(outerX, 1.4, R.cz);
      const baseboard = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, ROOM_D + GAP), M.trim), { cast: false });
      baseboard.position.set(outerX + (col === 0 ? 0.12 : -0.12), 0.12, R.cz);
      // Glass partitions between rooms (along x), with thin black mullions.
      const pz = R.z1 + GAP / 2;
      if (row < PLAN.length - 1) {
        const pane = add(new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 2.3, 0.05), M.glass), { cast: false, receive: false });
        pane.position.set(R.cx, 1.15, pz);
        const band = add(new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.3, 0.06), M.frost), { cast: false, receive: false });
        band.position.set(R.cx, 1.2, pz);
        for (let k = 0; k <= 4; k++) {
          const mul = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.3, 0.07), M.frame), { receive: false });
          mul.position.set(R.x0 + (k * ROOM_W) / 4, 1.15, pz);
        }
        const rail = add(new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.05, 0.08), M.frame), { receive: false });
        rail.position.set(R.cx, 2.3, pz);
      }
      if (row === 0) {
        const top = add(new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 2.8, 0.2), M.wall));
        top.position.set(R.cx, 1.4, R.z0 - 0.1);
      }
      // Corridor-side glass with a door gap.
      const cx = col === 0 ? R.x1 : R.x0;
      const doorW = 2.2;
      const segD = (ROOM_D - doorW) / 2;
      for (const s of [-1, 1]) {
        const seg = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.3, segD), M.glass), { cast: false, receive: false });
        seg.position.set(cx, 1.15, R.cz + s * (doorW / 2 + segD / 2));
        const band = add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, segD), M.frost), { cast: false, receive: false });
        band.position.set(cx, 1.2, R.cz + s * (doorW / 2 + segD / 2));
        const jamb = add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.12), M.brassDoor), { receive: false });
        jamb.position.set(cx, 1.2, R.cz + s * (doorW / 2));
      }
      // The doorway: brass frame, a header and a threshold strip, so it reads as the way in.
      const header = add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, doorW + 0.12), M.brassDoor), { receive: false });
      header.position.set(cx, 2.38, R.cz);
      const sill = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, doorW), M.brassDoor), { cast: false });
      sill.position.set(cx, 0.075, R.cz);
      const rail = add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, ROOM_D), M.frame), { receive: false });
      rail.position.set(cx, 2.3, R.cz);

      // Desks: two rows facing each other, people facing the corridor-side window.
      const people = AGENTS.filter((a) => a.dept === deptId);
      const slots = deskSlots(R, col, people.length);
      people.forEach((a, k) => desk(slots[k].x, slots[k].z, slots[k].face, a));

      // Room-specific pieces that say what the room is for.
      const nearWall = col === 0 ? R.x0 + 0.18 : R.x1 - 0.18;
      const wallRot = col === 0 ? Math.PI / 2 : -Math.PI / 2;
      if (deptId === 'kurgu') wallScreen(nearWall, R.cz, 4.2, 1.6, wallRot, drawTimeline);
      if (deptId === 'sosyal') wallScreen(nearWall, R.cz, 3.6, 1.6, wallRot, drawChart);
      if (deptId === 'web') wallScreen(nearWall, R.cz, 3.6, 1.6, wallRot, drawSite);
      if (deptId === 'icerik') wallScreen(nearWall, R.cz, 3.6, 1.6, wallRot, drawStoryboard);
      if (deptId === 'gece') {
        for (let k = 0; k < 2; k++) {
          const rack = add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.1, 0.9), M.black));
          rack.position.set(nearWall + (col === 0 ? 0.45 : -0.45), 1.05, R.cz - 1 + k * 1.1);
          const leds = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.6), new THREE.MeshBasicMaterial({ map: ledTexture(), transparent: true, toneMapped: false }));
          leds.position.copy(rack.position);
          leds.rotation.y = col === 0 ? Math.PI / 2 : -Math.PI / 2;
          leds.translateZ(0.351);
          root.add(leds);
          screens.push(leds);
        }
      }
      if (deptId === 'yonetim') {
        const rug = add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.02, 3.6), new THREE.MeshStandardMaterial({ color: '#2a2a2b', roughness: 1 })), { cast: false });
        rug.position.set(R.cx + 3.6, 0.07, R.cz + 1.2);
        const sofa = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 1), M.leather));
        sofa.position.set(R.cx + 3.6, 0.3, R.cz + 2.6);
        const sofaBack = add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 0.22), M.leather));
        sofaBack.position.set(R.cx + 3.6, 0.72, R.cz + 3.05);
        const table = add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 40), M.stone));
        table.position.set(R.cx + 3.6, 0.42, R.cz + 1.0);
        const tleg = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 8), M.frame));
        tleg.position.set(R.cx + 3.6, 0.19, R.cz + 1.0);
        plant(R.x1 - 0.8, R.z0 + 0.8, 1.15);
      }
      if (deptId === 'satis') {
        const mt = add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 1.2), M.stone));
        mt.position.set(R.cx + (col === 0 ? 4 : -4), 0.74, R.cz + 1.8);
        const mleg = add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.8), M.frame));
        mleg.position.set(R.cx + (col === 0 ? 4 : -4), 0.36, R.cz + 1.8);
      }
      // Room light, on in the evening and at night (the fitting itself is left out:
      // seen from above it would only hide the desks).
      // (Per-room point lights were dropped for speed: eight lights on every pixel
      // made the floor expensive. The warm evening light comes from the hemisphere.)

      // Department label.
      const dept = DEPT_BY_ID[deptId];
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tag tag-dept';
      el.dataset.dept = deptId;
      el.style.setProperty('--tone', dept.tone);
      el.innerHTML = `<span class="tag-text">${dept.name}</span><span class="tag-count">${people.length}</span>`;
      // Sits on the floor in the empty corner by the outer wall, nearest the viewer.
      const lo = new CSS2DObject(el);
      lo.position.set(col === 0 ? R.x0 + 2.2 : R.x1 - 2.2, 0.2, R.z1 - 0.9);
      root.add(lo);
    });
  });

  plant(-CORRIDOR / 2 + 0.6, -totalD / 2 - 1.2 + 0.2, 1);
  plant(CORRIDOR / 2 + 3, recZ + 0.6, 1.2);
  plant(-CORRIDOR / 2 - 6, recZ - 0.4, 0.9);

  // ---------------------------------------------------------------- decor
  // Furniture and objects that say what each room does, in a quiet palette:
  // walnut, black metal, bone fabric, stone, the brand's own photographs on the walls.
  const fabric = new THREE.MeshStandardMaterial({ color: '#d6cfc3', roughness: 0.95 });
  // Wool-pile look for rugs: fine speckle + weave lines, tinted by the material colour.
  const fibreTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const rr = rand(11);
    for (let i = 0; i < 9000; i++) {
      const v = 200 + Math.round(rr() * 55);
      g.fillStyle = `rgba(${v - 40},${v - 40},${v - 40},0.18)`;
      g.fillRect(rr() * w, rr() * h, 1 + rr() * 2, 1);
    }
    g.strokeStyle = 'rgba(0,0,0,0.05)';
    for (let y = 0; y < h; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }, { repeat: [3, 3] });
  const rugMat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1, map: fibreTex, bumpMap: fibreTex, bumpScale: 0.6 });
  const charcoal = rugMat('#3a3a3e');
  const brass = new THREE.MeshStandardMaterial({ color: '#b08a55', roughness: 0.35, metalness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.4 });
  const photoLoader = new THREE.TextureLoader();
  const photos = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
    const t = photoLoader.load(`/assets/gallery/g${n}.jpg`);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const box = (w, h, d, mat, x, y, z, ry = 0, opts) => {
    const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), opts);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    return m;
  };
  const cyl = (rt, rb, h, mat, x, y, z, seg = 20) => {
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat));
    m.position.set(x, y, z);
    return m;
  };
  function rug(x, z, w, d, mat = charcoal) {
    return box(w, 0.015, d, mat, x, 0.068, z, 0, { cast: false });
  }
  // A framed photograph hung on a wall; rotY turns the picture to face the room.
  function art(x, y, z, w, h, rotY, n) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), M.black);
    frame.castShadow = true;
    g.add(frame);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: photos[n % photos.length], roughness: 0.6 }));
    pic.position.z = 0.03;
    g.add(pic);
    root.add(g);
  }
  function credenza(x, z, len, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, 0.7, 0.45), M.desk);
    body.position.y = 0.42;
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    for (const sx of [-len / 2 + 0.1, len / 2 - 0.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.4), M.black);
      leg.position.set(sx, 0.04, 0);
      g.add(leg);
    }
    // books and objects on top
    const rr = rand(Math.round(x * 13 + z * 7 + 99));
    let bx = -len / 2 + 0.25;
    const tones = ['#1d1d20', '#e9e5de', '#8c7b66', '#3c4466', '#a8473f', '#cfc8bd'];
    while (bx < len / 2 - 0.6) {
      const n = 3 + Math.floor(rr() * 5);
      for (let k = 0; k < n; k++) {
        const bw = 0.04 + rr() * 0.03;
        const bh = 0.22 + rr() * 0.12;
        const book = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.2), new THREE.MeshStandardMaterial({ color: tones[Math.floor(rr() * tones.length)], roughness: 0.8 }));
        book.position.set(bx, 0.77 + bh / 2, 0);
        book.castShadow = true;
        g.add(book);
        bx += bw + 0.005;
      }
      bx += 0.35 + rr() * 0.4;
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.3, 16), rr() > 0.5 ? white : brass);
      vase.position.set(bx, 0.92, 0);
      vase.castShadow = true;
      g.add(vase);
      bx += 0.4;
    }
    root.add(g);
  }
  function loungeChair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.75), fabric);
    seat.position.y = 0.38;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.16), fabric);
    back.position.set(0, 0.68, -0.3);
    back.rotation.x = -0.18;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.62), M.black);
    base.position.y = 0.16;
    for (const m of [seat, back, base]) { m.castShadow = m.receiveShadow = true; g.add(m); }
    for (const [lx, lz] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), M.black);
      leg.position.set(lx, 0.08, lz);
      g.add(leg);
    }
    root.add(g);
  }
  function sofa(x, z, len, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.9), fabric);
    seat.position.y = 0.32;
    const back = new THREE.Mesh(new THREE.BoxGeometry(len, 0.45, 0.2), fabric);
    back.position.set(0, 0.62, -0.36);
    const arms = [-1, 1].map((sx) => { const a = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.9), fabric); a.position.set(sx * (len / 2 - 0.09), 0.45, 0); return a; });
    for (const m of [seat, back, ...arms]) { m.castShadow = m.receiveShadow = true; g.add(m); }
    root.add(g);
  }
  function coffeeTable(x, z, r = 0.5) {
    cyl(r, r, 0.05, M.stone, x, 0.42, z, 32);
    cyl(0.04, 0.04, 0.4, M.black, x, 0.2, z, 8);
    cyl(0.07, 0.06, 0.09, white, x + r * 0.35, 0.5, z - r * 0.2, 12);
  }
  function floorLamp(x, z) {
    cyl(0.18, 0.18, 0.03, M.black, x, 0.02, z, 16);
    cyl(0.015, 0.015, 1.55, M.black, x, 0.8, z, 6);
    const shade = cyl(0.2, 0.26, 0.28, M.lampGlow, x, 1.6, z, 20);
    shade.castShadow = false;
  }
  function softbox(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    for (let k = 0; k < 3; k++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), M.black);
      const a = (k / 3) * Math.PI * 2;
      leg.position.set(Math.cos(a) * 0.22, 0.45, Math.sin(a) * 0.22);
      leg.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      g.add(leg);
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 6), M.black);
    pole.position.y = 1.4;
    g.add(pole);
    const box8 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.1, 0.45, 8), M.black);
    box8.rotation.x = Math.PI / 2;
    box8.position.set(0, 2.0, 0.15);
    g.add(box8);
    const diff = new THREE.Mesh(new THREE.CircleGeometry(0.42, 8), M.lampGlow);
    diff.position.set(0, 2.0, 0.38);
    g.add(diff);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(g);
  }
  function cameraRig(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    for (let k = 0; k < 3; k++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 6), M.black);
      const a = (k / 3) * Math.PI * 2;
      leg.position.set(Math.cos(a) * 0.25, 0.6, Math.sin(a) * 0.25);
      leg.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
      g.add(leg);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.14), M.black);
    body.position.y = 1.32;
    g.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.2, 16), M.frame);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 1.32, 0.16);
    g.add(lens);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(g);
  }
  function ringLight(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 6), M.black);
    pole.position.y = 0.75;
    g.add(pole);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 40), M.lampGlow);
    ring.position.y = 1.6;
    g.add(ring);
    root.add(g);
  }
  function stool(x, z) {
    cyl(0.18, 0.18, 0.06, fabric, x, 0.72, z, 16);
    cyl(0.02, 0.02, 0.7, M.black, x, 0.36, z, 6);
  }
  function chair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), M.leather);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.05), M.leather);
    back.position.set(0, 0.7, -0.21);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6), M.frame);
    post.position.y = 0.22;
    for (const m of [seat, back, post]) { m.castShadow = true; g.add(m); }
    root.add(g);
  }

  // Per-room dressing. Outer wall faces: col 0 at x0 facing +x, col 1 at x1 facing -x.
  PLAN.forEach((pair, row) => pair.forEach((deptId, col) => {
    const R = rooms[deptId];
    const wallX = col === 0 ? R.x0 + 0.13 : R.x1 - 0.13;
    const face = col === 0 ? Math.PI / 2 : -Math.PI / 2;
    const inX = col === 0 ? R.x1 - 3.2 : R.x0 + 3.2; // the free strip by the corridor glass
    const n = row * 2 + col;
    // a rug under the desk cluster
    const deskX = col === 0 ? R.x0 + 6.8 : R.x1 - 6.8;
    const crowd = AGENTS.filter((x) => x.dept === deptId).length > 4;
    rug(deskX + (crowd ? (col === 0 ? 1.6 : -1.6) : 0), R.cz - 0.3, crowd ? 9.6 : 6.4, 6.6, n % 2 ? charcoal : rugMat('#d9d0c2'));
    // photographs either side of the wall screen
    art(wallX, 1.55, R.cz - 3.3, 1.1, 1.4, face, n);
    art(wallX, 1.55, R.cz + 3.3, 1.1, 1.4, face, n + 3);
    if (deptId === 'yonetim') {
      credenza(R.cx - 1.5, R.z0 + 0.4, 4.2, 0);
      floorLamp(R.x1 - 0.8, R.z1 - 0.8);
      art(R.cx - 1.5, 1.7, R.z0 + 0.12, 1.6, 1.1, 0, 7);
      // a sculpture: three stacked spheres in stone, brass and black
      cyl(0.18, 0.22, 0.6, M.black, inX - 0.4, 0.3, R.z1 - 1.2, 16);
      [[0.16, M.stone], [0.12, brass], [0.09, M.black]].reduce((y, [r, mat]) => {
        const s = add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat));
        s.position.set(inX - 0.4, y + r, R.z1 - 1.2);
        return y + r * 2;
      }, 0.6);
    }
    if (deptId === 'icerik') {
      credenza(inX, R.z0 + 0.4, 3.2, 0);
      loungeChair(inX, R.cz + 2.2, Math.PI);
      loungeChair(inX + (col === 0 ? -1.2 : 1.2), R.cz + 2.2, Math.PI);
      coffeeTable(inX - (col === 0 ? 0.6 : -0.6), R.cz + 1.1, 0.4);
      plant(inX + (col === 0 ? 1.4 : -1.4), R.z0 + 0.9, 0.9);
    }
    if (deptId === 'kurgu') {
      softbox(inX, R.cz - 2.4, col === 0 ? -Math.PI / 2 : Math.PI / 2);
      cameraRig(inX - (col === 0 ? 0.3 : -0.3), R.cz + 0.2, col === 0 ? -Math.PI / 2 : Math.PI / 2);
      sofa(inX, R.z1 - 0.9, 2.4, Math.PI);
      floorLamp(inX + (col === 0 ? 1.5 : -1.5), R.z1 - 0.8);
    }
    if (deptId === 'tasarim') {
      // mood board: a grid of photographs on the corridor-side wall area
      for (let r2 = 0; r2 < 2; r2++) for (let c2 = 0; c2 < 3; c2++) {
        art(R.cx + (c2 - 1) * 0.9, 1.25 + r2 * 0.75, R.z0 + 0.12, 0.7, 0.6, 0, r2 * 3 + c2);
      }
      box(2.2, 0.06, 1.1, M.stone, inX, 0.92, R.cz + 1.6);
      box(0.08, 0.9, 0.9, M.black, inX - 1, 0.45, R.cz + 1.6);
      box(0.08, 0.9, 0.9, M.black, inX + 1, 0.45, R.cz + 1.6);
      stool(inX - 0.5, R.cz + 2.5);
      stool(inX + 0.5, R.cz + 2.5);
      plant(inX, R.z0 + 0.9, 0.8);
    }
    if (deptId === 'sosyal') {
      ringLight(inX, R.cz - 2.2, col === 0 ? -Math.PI / 2 : Math.PI / 2);
      loungeChair(inX, R.cz + 1.8, Math.PI);
      coffeeTable(inX, R.cz + 0.8, 0.35);
      plant(inX + (col === 0 ? 1.2 : -1.2), R.z1 - 0.8, 1.0);
      credenza(R.cx, R.z0 + 0.4, 3.0, 0);
    }
    if (deptId === 'web') {
      credenza(inX, R.z0 + 0.4, 3.4, 0);
      box(2.4, 1.3, 0.05, white, inX, 1.45, R.z1 - 0.12);
      box(2.5, 0.04, 0.12, M.frame, inX, 0.78, R.z1 - 0.18);
      plant(inX + (col === 0 ? 1.6 : -1.6), R.z1 - 0.8, 0.9);
      floorLamp(inX - (col === 0 ? 1.6 : -1.6), R.z0 + 0.9);
    }
    if (deptId === 'satis') {
      const tx = R.cx + (col === 0 ? 4 : -4);
      for (const [dx, dz, ry] of [[-0.75, -0.8, 0], [0.75, -0.8, 0], [-0.75, 0.8, Math.PI], [0.75, 0.8, Math.PI]]) chair(tx + dx, R.cz + 1.8 + dz, ry);
      credenza(R.cx, R.z0 + 0.4, 3.2, 0);
      plant(tx + 1.8, R.z1 - 0.8, 0.9);
    }
    if (deptId === 'gece') {
      sofa(inX, R.cz + 1.4, 2.6, Math.PI);
      coffeeTable(inX, R.cz + 0.2, 0.45);
      floorLamp(inX + (col === 0 ? 1.6 : -1.6), R.cz + 2.2);
      art(R.cx, 1.7, R.z0 + 0.12, 1.8, 1.0, 0, 4);
    }
  }));

  // Corridor: a long runner, planters at each room break, a coffee bar at the far end.
  rug(0, 2, 2.2, totalD + 2, rugMat('#2f2f32'));
  for (let row = 0; row < PLAN.length - 1; row++) {
    const z = roomRect(row, 0).z1 + GAP / 2;
    for (const x of [-CORRIDOR / 2 + 0.45, CORRIDOR / 2 - 0.45]) {
      plant(x, z, 0.95);
    }
  }
  const barZ = 2 - (totalD + 10) / 2 + 1.1;
  box(5.2, 1.0, 0.7, M.stone, 0, 0.5, barZ);
  box(5.4, 0.05, 0.8, M.black, 0, 1.03, barZ);
  box(0.4, 0.45, 0.35, M.black, -1.6, 1.28, barZ);
  cyl(0.05, 0.05, 0.12, white, -1.1, 1.12, barZ, 12);
  cyl(0.05, 0.05, 0.12, white, -0.9, 1.12, barZ + 0.1, 12);
  for (const x of [-1.4, -0.2, 1.0, 2.2]) stool(x, barZ + 0.75);

  // Reception lounge.
  loungeChair(8, recZ - 0.6, Math.PI * 0.85);
  loungeChair(10, recZ - 0.6, -Math.PI * 0.85);
  coffeeTable(9, recZ - 1.6, 0.45);
  rug(9, recZ - 1.2, 4, 3, rugMat('#d9d0c2'));
  floorLamp(11.6, recZ + 0.6);
  plant(6.3, recZ + 0.8, 1.1);

  // Curtain wall: full-height glass on the two far sides, a low glass rail on the
  // two near sides so the maquette stays open to the viewer. Columns at the corners.
  const sx0 = -(totalW + 6) / 2;
  const sx1 = (totalW + 6) / 2;
  const sz0 = 2 - (totalD + 10) / 2;
  const sz1 = 2 + (totalD + 10) / 2;
  const curtain = (len, h, x, z, along) => {
    const pane = add(new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? len : 0.05, h, along === 'x' ? 0.05 : len), M.glass), { cast: false, receive: false });
    pane.position.set(x, h / 2, z);
    const step = 3;
    for (let k = 0; k <= Math.floor(len / step); k++) {
      const o = -len / 2 + k * step;
      const mul = add(new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), M.frame), { receive: false });
      if (along === 'x') mul.position.set(x + o, h / 2, z); else mul.position.set(x, h / 2, z + o);
    }
    const cap = add(new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? len : 0.08, 0.06, along === 'x' ? 0.08 : len), M.frame), { receive: false });
    cap.position.set(x, h, z);
  };
  curtain(sx1 - sx0, 3.0, 0, sz0, 'x');
  curtain(sz1 - sz0, 3.0, sx0, 2, 'z');
  curtain(sx1 - sx0, 1.1, 0, sz1, 'x');
  curtain(sz1 - sz0, 1.1, sx1, 2, 'z');
  for (const [x, z] of [[sx0, sz0], [sx1, sz0], [sx0, sz1], [sx1, sz1]]) box(0.5, 3.0, 0.5, M.wall, x, 1.5, z);

  function deskSlots(R, col, n) {
    // Up to four desks in a 2 x 2 cluster, people facing the corridor glass.
    const baseX = col === 0 ? R.x0 + 5.2 : R.x1 - 5.2;
    const dirX = col === 0 ? 1 : -1;
    const xs = [baseX, baseX + dirX * 3.2, baseX + dirX * 6.4];
    const zs = [R.cz - 2.2, R.cz + 1.6];
    const all = [
      { x: xs[0], z: zs[0], face: -1 }, { x: xs[1], z: zs[0], face: -1 },
      { x: xs[0], z: zs[1], face: 1 }, { x: xs[1], z: zs[1], face: 1 },
      { x: xs[2], z: zs[0], face: -1 }, { x: xs[2], z: zs[1], face: 1 },
    ];
    if (n <= 2) return [all[0], all[1]];
    return all.slice(0, n);
  }

  function ledTexture() {
    return canvasTexture(64, 200, (g, w, h) => {
      const rr = rand(Math.floor(Math.random() * 1e6));
      for (let y = 8; y < h; y += 10) {
        for (let x = 8; x < w; x += 12) {
          const on = rr() > 0.45;
          g.fillStyle = on ? (rr() > 0.85 ? '#c2151f' : '#7fe0c0') : 'rgba(255,255,255,0.08)';
          g.fillRect(x, y, 5, 3);
        }
      }
    });
  }

  function drawTimeline(g, w, h) {
    g.fillStyle = '#121316'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1e2026'; g.fillRect(0, h * 0.12, w * 0.62, h * 0.5);
    const rr = rand(21);
    for (let t = 0; t < 4; t++) {
      let x = 10;
      const y = h * 0.68 + t * 14;
      while (x < w - 10) {
        const len = 20 + rr() * 70;
        g.fillStyle = ['#5b6b8a', '#8a5b5b', '#6b7a5b', '#c2151f'][t];
        g.globalAlpha = 0.85;
        g.fillRect(x, y, len, 10);
        x += len + 3;
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#e8e6e2'; g.fillRect(w * 0.42, h * 0.64, 2, h * 0.36);
  }
  function drawChart(g, w, h) {
    g.fillStyle = '#f6f4f0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a1a1c'; g.lineWidth = 4; g.beginPath();
    const rr = rand(5);
    let y = h * 0.75;
    for (let x = 20; x < w - 20; x += 24) { y = Math.max(h * 0.2, Math.min(h * 0.85, y - (rr() - 0.35) * 26)); g.lineTo(x, y); }
    g.stroke();
    g.fillStyle = '#c2151f'; g.beginPath(); g.arc(w - 44, y, 7, 0, Math.PI * 2); g.fill();
  }
  function drawSite(g, w, h) {
    g.fillStyle = '#0f1012'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f1ef'; g.fillRect(24, 22, w * 0.5, 22); g.fillRect(24, 56, w * 0.36, 12);
    g.fillStyle = '#2a2c31'; g.fillRect(24, 90, w - 48, h - 120);
    g.fillStyle = '#c2151f'; g.fillRect(24, h - 22, 70, 10);
  }
  function drawStoryboard(g, w, h) {
    g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h);
    const cw = (w - 50) / 4;
    for (let k = 0; k < 4; k++) {
      g.fillStyle = '#222326'; g.fillRect(10 + k * (cw + 10), 20, cw, h * 0.55);
      g.fillStyle = '#9a978f'; g.fillRect(10 + k * (cw + 10), h * 0.55 + 34, cw * 0.8, 8);
      g.fillRect(10 + k * (cw + 10), h * 0.55 + 50, cw * 0.55, 8);
    }
  }

  function setMode(name) {
    const p = PALETTE[name] || PALETTE.day;
    scene.background = new THREE.Color(p.bg);
    if (scene.fog) scene.fog.color.copy(scene.background);
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemi;
    sun.intensity = p.sun;
    sun.color.set(p.sunColor);
    M.slab.color.set(p.slab);
    M.corridor.color.set(p.corridor);
    M.wall.color.set(p.wall);
    M.floor.color.set(p.floor);
    drawSky(name);
    ceilingMat.color.set(CEIL[name] || CEIL.day);
    scene.environmentIntensity = p.env;
    hemi.intensity = p.hemi + p.lamp * 0.35;
    hemi.color.set(p.lamp > 0.2 ? '#ffe6c8' : '#ffffff');
    renderer.shadowMap.needsUpdate = true;
    return p;
  }

  // Greeting: everyone turns to the founder's desk and waves; some say something.
  let clockT = 0;
  let greetUntil = 0;
  const founderPoint = new THREE.Vector3();
  function greet(replies = [], point = null) {
    const f = agentNodes.kurucu;
    if (point) founderPoint.copy(point);
    else if (f) f.group.localToWorld(founderPoint.set(0, 1.4, 0.72));
    else return;
    greetUntil = clockT + (REDUCED ? 0.1 : 5.5);
    for (const id in agentNodes) {
      const n = agentNodes[id];
      if (n.human) continue;
      const local = n.group.worldToLocal(founderPoint.clone());
      const dx = local.x;
      const dz = local.z - 0.72;
      n.yaw = Math.atan2(-dx, -dz);
      n.waveDelay = Math.random() * 0.6;
    }
    replies.forEach((r, i) => setTimeout(() => say(r.agent, r.text), REDUCED ? 0 : 500 + i * 650));
  }
  // Turn one agent toward another for a while (small talk between desks).
  function turnTo(id, otherId, seconds) {
    const n = agentNodes[id];
    const o = agentNodes[otherId];
    if (!n || !o) return;
    const p = new THREE.Vector3();
    o.group.localToWorld(p.set(0, 1.4, 0.72));
    const local = n.group.worldToLocal(p);
    n.lookYaw = Math.atan2(-local.x, -(local.z - 0.72));
    n.lookUntil = clockT + seconds;
  }
  // Turn one agent toward a point in the world (the visitor walking by).
  function faceTo(id, point, seconds) {
    const n = agentNodes[id];
    if (!n || n.human) return;
    const local = n.group.worldToLocal(point.clone());
    n.lookYaw = Math.atan2(-local.x, -(local.z - 0.72));
    n.lookUntil = clockT + seconds;
  }
  const isGreeting = () => clockT < greetUntil;

  function say(agentId, text, ms = 4800) {
    const n = agentNodes[agentId];
    if (!n) return;
    if (!n.bubble) {
      const el = document.createElement('div');
      el.className = 'bubble';
      el.setAttribute('role', 'status');
      n.bubble = new CSS2DObject(el);
      n.bubble.position.set(0, 2.7, 0.72);
      n.group.add(n.bubble);
    }
    const el = n.bubble.element;
    el.textContent = text;
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');
    clearTimeout(n.bubbleTimer);
    n.bubbleTimer = setTimeout(() => el.classList.remove('is-on'), ms);
  }

  function tick(dt, t, statuses) {
    clockT = t;
    const greeting = t < greetUntil;
    for (const id in agentNodes) {
      const n = agentNodes[id];
      const st = statuses[id] || 'idle';
      const working = st === 'working';
      const blocked = st === 'blocked';
      const target = working ? 0.85 : blocked ? 0.85 : st === 'done' ? 0.35 : 0.0;
      n.ring.material.opacity += (target - n.ring.material.opacity) * Math.min(1, dt * 4);
      if (working) n.ring.material.color.copy(CRIMSON).multiplyScalar(0.7 + 0.3 * Math.sin(t * 3 + n.phase));
      else if (blocked) n.ring.material.color.set('#e0a030');
      else n.ring.material.color.set('#8f8c85');
      // Typing: a small lean while working, still otherwise.
      const lean = working && !REDUCED ? Math.sin(t * 7 + n.phase) * 0.025 : 0;
      n.figure.rotation.x = -0.06 + lean;
      if (n.human) continue;
      // turn toward the founder while greeting, back to the screen afterwards
      const talking = n.lookUntil && t < n.lookUntil;
      const targetYaw = greeting ? n.yaw : talking ? n.lookYaw : 0;
      n.figure.rotation.y += (targetYaw - n.figure.rotation.y) * Math.min(1, dt * 5);
      const waving = greeting && t > greetUntil - 5.5 + (n.waveDelay || 0) && t < greetUntil - 1.2;
      if (waving) {
        n.arm.position.set(n.armPos.x + 0.06, 1.32, -0.02);
        n.arm.rotation.set(0.15 + Math.PI, 0, -0.35 + Math.sin(t * 11 + n.phase) * 0.45);
      } else {
        n.arm.position.copy(n.armPos);
        n.arm.rotation.copy(n.armRot);
      }
    }
  }

  const center = new THREE.Vector3(0, 0, 2);
  // Speed: the furniture, walls and glass never move, so each room's static
  // meshes are fused by material into a few big meshes (hundreds of draw calls
  // become a few dozen). Cells keep culling local: a cell outside the view is skipped.
  // Ceiling with light panels: only while walking (from above it would hide the floor).
  const ceilingMat = new THREE.MeshBasicMaterial({ color: '#d9d6cf' });
  const CEIL = { day: '#d9d6cf', evening: '#bfae9a', night: '#55524e' };
  const ceiling = new THREE.Group();
  ceiling.visible = false;
  scene.add(ceiling);
  {
    const cw = totalW + 3;
    const cd = totalD + 9;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(cw, cd).rotateX(Math.PI / 2), ceilingMat);
    plate.position.set(0, 3.08, 2);
    ceiling.add(plate);
    const stepX = 3.4;
    const stepZ = 3.6;
    const nx = Math.floor(cw / stepX);
    const nz = Math.floor(cd / stepZ);
    const panel = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.04, 0.55), new THREE.MeshBasicMaterial({ color: '#f3e7cf', toneMapped: false }), nx * nz);
    const mtx = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        mtx.makeTranslation(-cw / 2 + stepX * (i + 0.5) + (cw - nx * stepX) / 2, 3.06, 2 - cd / 2 + stepZ * (j + 0.5) + (cd - nz * stepZ) / 2);
        panel.setMatrixAt(k++, mtx);
      }
    }
    ceiling.add(panel);
  }

  const cull = [];
  // Walk-only shell: full-height glass on the two near sides, and the world outside
  // the glass (a skyline wrapped around the floor, a field of city lights below), so the
  // windows at the corridor ends show a real city and not a blank wall.
  {
    const full = (len, x, z, along) => {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? len : 0.05, 3.0, along === 'x' ? 0.05 : len), M.glass);
      pane.position.set(x, 1.5, z);
      ceiling.add(pane);
      for (let k = 0; k <= Math.floor(len / 3); k++) {
        const o = -len / 2 + k * 3;
        const mul = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.0, 0.06), M.frame);
        if (along === 'x') mul.position.set(x + o, 1.5, z); else mul.position.set(x, 1.5, z + o);
        ceiling.add(mul);
      }
    };
    full(sx1 - sx0, 0, sz1, 'x');
    full(sz1 - sz0, sx1, 2, 'z');
  }
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 2048;
  skyCanvas.height = 512;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.RepeatWrapping;
  const gndCanvas = document.createElement('canvas');
  gndCanvas.width = gndCanvas.height = 1024;
  const gndTex = new THREE.CanvasTexture(gndCanvas);
  gndTex.colorSpace = THREE.SRGBColorSpace;
  gndTex.wrapS = gndTex.wrapT = THREE.RepeatWrapping;
  gndTex.repeat.set(5, 5);
  const skyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(150, 150, 108, 48, 1, true).translate(0, 6, 2),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false }),
  );
  ceiling.add(skyMesh);
  const gndMesh = new THREE.Mesh(
    new THREE.CircleGeometry(160, 40).rotateX(-Math.PI / 2).translate(0, -47.9, 2),
    new THREE.MeshBasicMaterial({ map: gndTex, fog: false, toneMapped: false }),
  );
  ceiling.add(gndMesh);
  const SKY = {
    day: { top: '#8fb0d6', mid: '#cfdcea', hor: '#f1f3f1', far: '#b9c7d6', near: '#97a8ba', win: 'rgba(255,255,255,0.35)', lit: 0.05, gnd: '#8b929a', dot: 'rgba(255,255,255,0.25)' },
    evening: { top: '#2b3a5e', mid: '#c7745a', hor: '#f6b269', far: '#6a4f5a', near: '#2f2a35', win: 'rgba(255,214,150,0.9)', lit: 0.35, gnd: '#2a2530', dot: 'rgba(255,200,120,0.8)' },
    night: { top: '#04060c', mid: '#0d1426', hor: '#26304a', far: '#141a2a', near: '#080a12', win: 'rgba(255,224,160,0.9)', lit: 0.5, gnd: '#06070b', dot: 'rgba(255,220,150,0.85)' },
  };
  function drawSky(name) {
    const P = SKY[name] || SKY.day;
    const g = skyCanvas.getContext('2d');
    const W = skyCanvas.width;
    const H = skyCanvas.height;
    const gr = g.createLinearGradient(0, 0, 0, H * 0.56);
    gr.addColorStop(0, P.top);
    gr.addColorStop(0.62, P.mid);
    gr.addColorStop(1, P.hor);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    g.fillStyle = P.hor;
    g.fillRect(0, H * 0.56, W, H);
    const layers = [[P.far, 0.82, 34, 130], [P.near, 1.0, 22, 190]];
    layers.forEach(([col, a, wMin, hMax], li) => {
      const r = rand(11 + li * 7);
      let x = -40;
      while (x < W + 40) {
        const bw = wMin + r() * 70;
        const bh = 40 + r() * hMax;
        const y = H * 0.56 - bh - 8;
        g.globalAlpha = a;
        g.fillStyle = col;
        for (const dx of [0, W, -W]) g.fillRect(x + dx, y, bw, H - y);
        g.globalAlpha = 1;
        if (li === 1) {
          for (let wy = y + 8; wy < H * 0.56 - 6; wy += 9) {
            for (let wx = x + 5; wx < x + bw - 6; wx += 8) {
              if (r() < P.lit) {
                g.fillStyle = P.win;
                for (const dx of [0, W, -W]) g.fillRect(wx + dx, wy, 3, 4);
              }
            }
          }
        }
        x += bw + r() * 12;
      }
    });
    const hz = g.createLinearGradient(0, H * 0.56 - 150, 0, H * 0.56);
    hz.addColorStop(0, 'rgba(255,255,255,0)');
    hz.addColorStop(1, P.hor);
    g.globalAlpha = name === 'night' ? 0.35 : 0.6;
    g.fillStyle = hz;
    g.fillRect(0, H * 0.56 - 150, W, 150);
    g.globalAlpha = 1;
    skyTex.needsUpdate = true;
    const q = gndCanvas.getContext('2d');
    q.fillStyle = P.gnd;
    q.fillRect(0, 0, 1024, 1024);
    q.strokeStyle = P.dot;
    q.globalAlpha = 0.5;
    q.lineWidth = 2;
    for (let i = 0; i < 1024; i += 128) {
      q.beginPath(); q.moveTo(i, 0); q.lineTo(i, 1024); q.stroke();
      q.beginPath(); q.moveTo(0, i); q.lineTo(1024, i); q.stroke();
    }
    q.globalAlpha = 1;
    const r2 = rand(5);
    q.fillStyle = P.dot;
    for (let i = 0; i < 900; i++) q.fillRect(r2() * 1024, r2() * 1024, 2 + r2() * 2, 2 + r2() * 2);
    gndTex.needsUpdate = true;
  }
  drawSky('day');

  // Soft contact shadow under every piece of furniture: a dark, feathered patch on the
  // floor. It grounds the objects the way ambient occlusion would, for the price of
  // one mesh.
  function contactShadows() {
    const figures = new Set();
    for (const id in agentNodes) figures.add(agentNodes[id].figure);
    const tex = canvasTexture(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(20,16,12,0.55)');
      gr.addColorStop(0.55, 'rgba(20,16,12,0.28)');
      gr.addColorStop(1, 'rgba(20,16,12,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
    const bb = new THREE.Box3();
    const seen = new Set();
    const geos = [];
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || Array.isArray(o.material) || o.material.transparent || screens.includes(o)) return;
      for (let a = o.parent; a; a = a.parent) if (figures.has(a)) return;
      bb.setFromObject(o);
      const sx = bb.max.x - bb.min.x;
      const sz = bb.max.z - bb.min.z;
      if (!(bb.min.y < 0.9 && bb.max.y > 0.45 && bb.max.y < 1.7 && sx * sz > 0.2 && sx < 9 && sz < 9)) return;
      const cx = (bb.max.x + bb.min.x) / 2;
      const cz = (bb.max.z + bb.min.z) / 2;
      const key = `${Math.round(cx * 3)}|${Math.round(cz * 3)}|${Math.round(sx * 3)}|${Math.round(sz * 3)}`;
      if (seen.has(key)) return;
      seen.add(key);
      geos.push(new THREE.PlaneGeometry(sx + 0.5, sz + 0.5).rotateX(-Math.PI / 2).translate(cx, 0.083, cz));
    });
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false);
    geos.forEach((x) => x.dispose());
    const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.renderOrder = 1;
    mesh.userData.keep = true;
    scene.add(mesh);
  }

  function fuseStatic() {
    scene.updateMatrixWorld(true);
    contactShadows();
    // Each desk: everything that stays put (desk, chair, props) fuses by material
    // inside the agent's group; the figure and the screen stay separate (they move).
    for (const id in agentNodes) {
      const n = agentNodes[id];
      const g = n.group;
      const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
      const byMat = new Map();
      g.traverse((o) => {
        if (!o.isMesh || o === n.screen || o === n.ring || screens.includes(o)) return;
        let a = o.parent;
        while (a && a !== g) { if (a === n.figure) return; a = a.parent; }
        if (Array.isArray(o.material)) return;
        const k = o.material.uuid + (o.castShadow ? 'c' : '');
        (byMat.get(k) || byMat.set(k, []).get(k)).push(o);
      });
      for (const list of byMat.values()) {
        if (list.length < 2) continue;
        const geos = list.map((m) => {
          const gg = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          for (const name of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(name)) gg.deleteAttribute(name);
          if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2));
          gg.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
          return gg;
        });
        const merged = mergeGeometries(geos, false);
        geos.forEach((x) => x.dispose());
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, list[0].material);
        mesh.castShadow = list[0].castShadow;
        mesh.receiveShadow = true;
        mesh.userData.agentId = id;
        g.add(mesh);
        for (const m of list) {
          m.parent.remove(m);
          m.geometry.dispose();
          const i = pickables.indexOf(m);
          if (i >= 0) pickables.splice(i, 1);
        }
        pickables.push(mesh);
      }
    }
    // The founder is the one looking: his own figure stays out, the chair stays free.
    for (const id in agentNodes) if (agentNodes[id].human) agentNodes[id].figure.visible = false;
    for (const id in agentNodes) { agentNodes[id].group.userData.cull = true; cull.push(agentNodes[id].group); }
    const skip = new Set([...pickables, ...screens]);
    const groups = new Map();
    const CELL = 12;
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skip.has(o)) return;
      if (Array.isArray(o.material) || !o.geometry || !o.geometry.attributes.position) return;
      const c = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
      const key = [o.material.uuid, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, Math.floor(c.x / CELL), Math.floor(c.z / CELL), o.renderOrder].join('|');
      let g = groups.get(key);
      if (!g) groups.set(key, (g = []));
      g.push(o);
    });
    let before = 0;
    let after = 0;
    for (const list of groups.values()) {
      before += list.length;
      if (list.length < 2) { after += list.length; continue; }
      const geos = [];
      for (const m of list) {
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        g.applyMatrix4(m.matrixWorld);
        geos.push(g);
      }
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) { after += list.length; continue; }
      const first = list[0];
      const mesh = new THREE.Mesh(merged, first.material);
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      mesh.renderOrder = first.renderOrder;
      mesh.userData.cull = true;
      cull.push(mesh);
      mesh.geometry.computeBoundingSphere();
      scene.add(mesh);
      for (const m of list) { m.parent && m.parent.remove(m); m.geometry.dispose(); }
      after++;
    }
    return { before, after };
  }
  const fused = fuseStatic();

  return { scene, tick, setMode, agentNodes, fused, cull, ceiling, pickables, rooms, center, sun, totalD, totalW, greet, say, turnTo, faceTo, isGreeting };
}

// ---------------------------------------------------------------- world

export async function createWorld(host, { onAgent, onDept, onSit } = {}) {
  const markImg = await loadImage('/assets/socialp-mark.png');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  // Adaptive resolution: start at up to 1.5x, step down when frames run slow.
  const MAX_DPR = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2);
  let dpr = MAX_DPR;
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // The office barely moves: shadows are redrawn a few times a second, not every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  host.appendChild(renderer.domElement);
  renderer.domElement.className = 'world-canvas';

  const labels = new CSS2DRenderer();
  labels.domElement.className = 'world-labels';
  host.appendChild(labels.domElement);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 2000);
  const city = buildCity(markImg, renderer);
  const office = buildOffice(markImg, renderer);
  let active = 'city';
  let walking = false;
  let statuses = {};
  let mode = 'day';

  const controls = new OrbitControls(camera, labels.domElement);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.12;
  controls.minDistance = 10;
  controls.maxDistance = 260;
  controls.screenSpacePanning = false;
  controls.addEventListener('change', () => {
    // Keep the target over the floor so the office never drifts off screen.
    const t = controls.target;
    t.x = THREE.MathUtils.clamp(t.x, -22, 22);
    t.z = THREE.MathUtils.clamp(t.z, -26, 30);
    t.y = 0;
  });

  // The interface covers part of the screen (the panel on the right, the sheet at
  // the bottom on phones). A view offset moves the optical centre into the part
  // that stays visible, so the office is framed there and not behind the panel.
  let inset = { left: 0, right: 0, bottom: 0 };
  function applyView() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    const on = active === 'office' && !walking;
    // Positive dx: more is covered on the right, so the centre moves left.
    const dx = on ? inset.right - inset.left : 0;
    const B = on ? inset.bottom : 0;
    const fullW = w + Math.abs(dx);
    camera.aspect = fullW / (h + B);
    if (dx || B) camera.setViewOffset(fullW, h + B, dx > 0 ? dx : 0, B, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    labels.setSize(host.clientWidth, host.clientHeight);
    if (walking) camera.fov = walkFov();
    applyView();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // Idle city orbit: low over the streets, looking up at the Socialp crown.
  let orbit = 0.6;
  const CITY_R = 95;
  const CITY_Y = 48;
  const cityTarget = new THREE.Vector3(0, 66, 0);
  function cityCam(dt) {
    orbit += dt * (REDUCED ? 0 : 0.03);
    camera.position.set(Math.cos(orbit) * CITY_R, CITY_Y, Math.sin(orbit) * CITY_R);
    camera.lookAt(cityTarget);
  }

  function officeHome(portrait) {
    // A shallow three-quarter view: the floor's width runs across the screen, so
    // both columns of rooms fit beside the panel.
    const d = portrait ? 2.1 : 1;
    return {
      pos: new THREE.Vector3(26 * d, 70 * d, 66 * d),
      target: new THREE.Vector3(0, 0, 4),
    };
  }

  // Picking: a click (not a drag) on a figure or desk opens that agent.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  // OrbitControls captures the pointer, so the tag under the finger is read on
  // pointerdown; pointerup only confirms it was a tap, not a drag.
  let down = null;
  labels.domElement.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, tag: e.target.closest ? e.target.closest('.tag') : null };
  });
  labels.domElement.addEventListener('pointerup', (e) => {
    if (active !== 'office' || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const tag = down.tag;
    down = null;
    if (moved > 6) return;
    if (tag) {
      if (tag.dataset.agent) onAgent && onAgent(tag.dataset.agent);
      else if (tag.dataset.dept) onDept && onDept(tag.dataset.dept);
      return;
    }
    const rect = labels.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(office.pickables, false)[0];
    if (hit && hit.object.userData.agentId) onAgent && onAgent(hit.object.userData.agentId);
  });
  // Keyboard users reach the same agents through the tags (they are buttons).
  labels.domElement.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const tag = e.target.closest && e.target.closest('.tag');
    if (!tag) return;
    e.preventDefault();
    if (tag.dataset.agent) onAgent && onAgent(tag.dataset.agent);
    else if (tag.dataset.dept) onDept && onDept(tag.dataset.dept);
  });

  let running = true;
  let flying = false;
  let last = performance.now();
  let t = 0;
  let far = null;
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    last = performance.now();
  });

  // Idle throttle: when nobody touches the view, the office renders at ~30 fps.
  let lastInput = performance.now();
  const poke = () => { lastInput = performance.now(); };
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'touchstart']) labels.domElement.addEventListener(ev, poke, { passive: true });
  controls.addEventListener('change', poke);
  let skip = false;
  let shadowT = 0;
  let slow = 0;
  let fast = 0;

  function adapt(dtMs) {
    if (dtMs > 26) { slow += dtMs; fast = 0; } else if (dtMs < 13) { fast += dtMs; slow = 0; }
    if (slow > 1500 && dpr > 1) {
      dpr = Math.max(1, +(dpr - 0.25).toFixed(2));
      renderer.setPixelRatio(dpr);
      resize();
      slow = 0;
    } else if (fast > 6000 && dpr < MAX_DPR) {
      dpr = Math.min(MAX_DPR, +(dpr + 0.25).toFixed(2));
      renderer.setPixelRatio(dpr);
      resize();
      fast = 0;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!running) return;
    now = now || performance.now();
    const idle = !flying && now - lastInput > 2500 && !(active === 'office' && office.isGreeting());
    if (idle && (skip = !skip)) return;
    const rawMs = now - last;
    const dt = Math.min(rawMs / 1000, 0.05);
    last = now;
    t += dt;
    if (!idle) adapt(rawMs);
    shadowT += dt;
    if (shadowT > (walking ? 0.6 : 0.15)) { shadowT = 0; renderer.shadowMap.needsUpdate = true; }
    if (active === 'city') {
      if (!flying) cityCam(dt);
      city.tick(dt, t);
      renderer.render(city.scene, camera);
    } else {
      if (walking) walkTick(dt); else controls.update();
      const isFar = camera.position.distanceTo(controls.target) > 72;
      if (isFar !== far) {
        far = isFar;
        labels.domElement.classList.toggle('is-far', far);
      }
      office.tick(dt, t, statuses);
      renderer.render(office.scene, camera);
      labels.render(office.scene, camera);
    }
  }
  frame();

  function enterOffice(instant) {
    active = 'office';
    applyView();
    office.setMode(mode);
    renderer.toneMappingExposure = PALETTE[mode].exposure;
    host.classList.add('is-office');
    const home = officeHome(host.clientHeight > host.clientWidth);
    controls.target.copy(home.target);
    if (instant || REDUCED) {
      camera.position.copy(home.pos);
      camera.lookAt(home.target);
    } else {
      camera.position.copy(home.pos).multiplyScalar(0.42).add(new THREE.Vector3(0, 6, 0));
      camera.lookAt(home.target);
      gsap.to(camera.position, { x: home.pos.x, y: home.pos.y, z: home.pos.z, duration: 2.2, ease: 'power3.out' });
    }
    controls.enabled = true;
  }

  // The arrival: from the idle orbit, sweep to the tower, rise to the crown, push
  // through the facade; the caller fades a veil while we swap scenes.
  function goToOffice({ onVeil } = {}) {
    if (REDUCED) {
      enterOffice(true);
      return Promise.resolve();
    }
    flying = true;
    const look = cityTarget.clone();
    const start = camera.position.clone();
    const a = Math.atan2(start.z, start.x);
    // End square-on to the nearest wordmark face, a little ahead of where we are.
    const face = Math.ceil((a + 0.35) / (Math.PI / 2)) * (Math.PI / 2);
    const tl = gsap.timeline();
    return new Promise((resolve) => {
      const p = { k: 0 };
      tl.to(p, {
        k: 1,
        duration: 2.8,
        ease: 'power2.inOut',
        onUpdate: () => {
          const ang = a + (face - a) * p.k;
          const rad = CITY_R - p.k * 52;
          camera.position.set(Math.cos(ang) * rad, CITY_Y + p.k * 38, Math.sin(ang) * rad);
          look.set(0, 66 + p.k * 20, 0);
          camera.lookAt(look);
        },
      });
      tl.to(p, {
        k: 2,
        duration: 1.4,
        ease: 'power3.in',
        onUpdate: () => {
          const q = p.k - 1;
          const rad = 43 - q * 35;
          camera.position.set(Math.cos(face) * rad, 86, Math.sin(face) * rad);
          look.set(0, 86, 0);
          camera.lookAt(look);
        },
      });
      tl.call(() => onVeil && onVeil(), [], '-=0.55');
      tl.call(() => {
        flying = false;
        enterOffice(false);
        resolve();
      });
    });
  }

  // ---------------------------------------------------------------- walking
  // First person: the visitor stands in the corridor, looks around by dragging
  // (or the mouse), walks with WASD / arrows or the on-screen stick, and taps
  // a person to talk. Walls and glass stop the walk; doors let you into rooms.
  const pos = new THREE.Vector3();
  let yaw = 0;
  let pitch = 0;
  let bobT = 0;
  const EYE = 1.65;
  const keys = new Set();
  const joy = { x: 0, y: 0 };
  const rowsCz = PLAN.map((_, r) => roomRect(r, 0).cz);
  const DOOR_HALF = 1.1 - 0.3;
  const zMin = roomRect(0, 0).z0 - 1.6;
  const zMax = office.totalD / 2 + 5;
  function canStand(x, z) {
    const ax = Math.abs(x);
    if (ax <= CORRIDOR / 2 - 0.3) return z > zMin && z < zMax;
    if (ax < CORRIDOR / 2 + 0.3) return rowsCz.some((c) => Math.abs(z - c) < DOOR_HALF);
    if (ax > CORRIDOR / 2 + ROOM_W - 0.45) return false;
    for (let r = 0; r < PLAN.length; r++) {
      const R = roomRect(r, 0);
      if (z > R.z0 + 0.4 && z < R.z1 - 0.4) return true;
    }
    return false;
  }
  const bodies = [];
  function collectBodies() {
    bodies.length = 0;
    const v = new THREE.Vector3();
    office.scene.updateMatrixWorld(true);
    for (const id in office.agentNodes) {
      const n = office.agentNodes[id];
      n.group.localToWorld(v.set(0, 0, 0));
      bodies.push({ x: v.x, z: v.z, r: 1.05 });
      if (n.human) continue;
      n.group.localToWorld(v.set(0, 0, 0.72));
      bodies.push({ x: v.x, z: v.z, r: 0.5 });
    }
  }
  function free(x, z) {
    if (!canStand(x, z)) return false;
    for (const b of bodies) if (Math.hypot(x - b.x, z - b.z) < b.r) return false;
    return true;
  }
  const hint = document.createElement('div');
  hint.className = 'walk-hint';
  hint.hidden = true;
  hint.textContent = window.matchMedia('(pointer: coarse)').matches ? 'Sürükle: etrafa bak · Çubuk: yürü · Birine yaklaş: konuşur' : 'Sürükle: etrafa bak · W A S D: yürü · Birine yaklaş: konuşur';
  host.appendChild(hint);
  const sitBtn = document.createElement('button');
  sitBtn.type = 'button';
  sitBtn.className = 'walk-sit';
  sitBtn.hidden = true;
  sitBtn.textContent = 'Koltuğuna otur';
  host.appendChild(sitBtn);
  const seat = new THREE.Vector3();
  function sitDown() {
    sitBtn.hidden = true;
    stopWalk();
    onSit && onSit();
  }
  sitBtn.addEventListener('click', sitDown);
  const pad = document.createElement('div');
  pad.className = 'walk-pad';
  pad.hidden = true;
  pad.innerHTML = '<div class="walk-knob"></div>';
  host.appendChild(pad);
  const knob = pad.firstChild;
  let padId = null;
  function padMove(e) {
    const r = pad.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2);
    let dy = (e.clientY - cy) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    joy.x = dx;
    joy.y = dy;
    knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
  }
  pad.addEventListener('pointerdown', (e) => { e.stopPropagation(); padId = e.pointerId; pad.setPointerCapture(e.pointerId); padMove(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padMove(e); });
  const padEnd = (e) => { if (e.pointerId !== padId) return; padId = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', padEnd);
  pad.addEventListener('pointercancel', padEnd);

  let look = null;
  labels.domElement.addEventListener('pointerdown', (e) => {
    if (walking) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', (e) => {
    if (!walking || !look || e.pointerId !== look.id) return;
    yaw -= (e.clientX - look.x) * 0.0055;
    pitch = THREE.MathUtils.clamp(pitch - (e.clientY - look.y) * 0.004, -1.1, 1.1);
    look.x = e.clientX;
    look.y = e.clientY;
  });
  const lookEnd = (e) => { if (look && e.pointerId === look.id) look = null; };
  window.addEventListener('pointerup', lookEnd);
  window.addEventListener('pointercancel', lookEnd);
  window.addEventListener('keydown', (e) => {
    if (!walking || /^(input|textarea|select)$/i.test((e.target.tagName || ''))) return;
    const k = e.key.toLowerCase();
    if (k === 'f' && !sitBtn.hidden) { sitDown(); return; }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'q', 'e'].includes(k)) { keys.add(k); poke(); if (k.startsWith('arrow')) e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  const GREET = ['Merhaba!', 'Hoş geldin!', 'Selam, bir işin mi var?', 'Günaydın!', 'Buyur, dinliyorum.', 'Hoş geldin, bir şey lazım mı?'];
  const greeted = {};
  let near = null;
  let labelT = 0;
  let cullT = 0;
  const CULL_D = 34;
  const tmp = new THREE.Vector3();
  function walkTick(dt) {
    const turn = ((keys.has('arrowleft') || keys.has('q')) ? 1 : 0) - ((keys.has('arrowright') || keys.has('e')) ? 1 : 0);
    yaw += turn * dt * 1.8;
    let f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - joy.y;
    let r = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + joy.x;
    const m = Math.hypot(f, r);
    if (m > 1) { f /= m; r /= m; }
    if (m > 0.05) {
      const sp = 2.7 * dt;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const dx = (fx * f + Math.cos(yaw) * r) * sp;
      const dz = (fz * f - Math.sin(yaw) * r) * sp;
      if (free(pos.x + dx, pos.z + dz)) { pos.x += dx; pos.z += dz; }
      else if (free(pos.x + dx, pos.z)) pos.x += dx;
      else if (free(pos.x, pos.z + dz)) pos.z += dz;
      bobT += dt * 8;
    }
    const bob = m > 0.05 && !REDUCED ? Math.sin(bobT) * 0.025 : 0;
    camera.position.set(pos.x, EYE + bob, pos.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    // People notice you: the nearest one turns, says hello once in a while.
    let best = null;
    let bd = 3.4;
    for (const id in office.agentNodes) {
      const n = office.agentNodes[id];
      n.group.localToWorld(tmp.set(0, 0, 0.72));
      const d = Math.hypot(tmp.x - pos.x, tmp.z - pos.z);
      if (d < bd) { bd = d; best = id; }
    }
    // Out of sight, out of the scene: far rooms and desks are skipped (fog hides the edge);
    // what is behind the camera is already skipped by the frustum test.
    cullT -= dt;
    if (cullT <= 0) {
      cullT = 0.3;
      for (const o of office.cull) {
        let d;
        if (o.isMesh) {
          const bs = o.geometry.boundingSphere;
          d = Math.hypot(bs.center.x - pos.x, bs.center.z - pos.z) - bs.radius;
        } else d = Math.hypot(o.position.x - pos.x, o.position.z - pos.z) - 2;
        o.visible = d < CULL_D;
      }
    }
    // Far name tags would crowd the view: only people within reach show a tag.
    labelT -= dt;
    if (labelT <= 0) {
      labelT = 0.25;
      for (const id in office.agentNodes) {
        const n = office.agentNodes[id];
        n.group.localToWorld(tmp.set(0, 0, 0.72));
        n.label.style.visibility = Math.hypot(tmp.x - pos.x, tmp.z - pos.z) < 13 ? '' : 'hidden';
      }
    }
    const fn = office.agentNodes.kurucu;
    if (fn) {
      fn.group.localToWorld(seat.set(0, 0, 0.72));
      sitBtn.hidden = Math.hypot(seat.x - pos.x, seat.z - pos.z) > 2.3;
    }
    if (best !== near) {
      if (near && office.agentNodes[near]) office.agentNodes[near].label.classList.remove('is-near');
      near = best;
      if (near) {
        office.agentNodes[near].label.classList.add('is-near');
        const nowMs = performance.now();
        if (!office.agentNodes[near].human && nowMs - (greeted[near] || -1e9) > 90000) {
          greeted[near] = nowMs;
          office.faceTo(near, camera.position, 6);
          office.say(near, GREET[Math.floor(Math.random() * GREET.length)], 3200);
        }
      }
    }
    poke();
  }
  const walkFov = () => (host.clientHeight > host.clientWidth ? 80 : 62);
  function startWalk() {
    if (active !== 'office') return;
    gsap.killTweensOf(camera.position);
    collectBodies();
    walking = true;
    controls.enabled = false;
    pos.set(0, 0, office.totalD / 2 + 2.2);
    yaw = 0;
    pitch = 0;
    camera.near = 0.1;
    camera.fov = walkFov();
    camera.clearViewOffset();
    applyView();
    camera.position.set(pos.x, EYE, pos.z);
    camera.rotation.set(0, 0, 0, 'YXZ');
    office.ceiling.visible = true;
    office.scene.fog = new THREE.Fog(office.scene.background, 22, CULL_D + 4);
    host.classList.add('is-walking');
    pad.hidden = !window.matchMedia('(pointer: coarse)').matches;
    hint.hidden = false;
    hint.classList.remove('is-off');
    clearTimeout(startWalk.t);
    startWalk.t = setTimeout(() => hint.classList.add('is-off'), 9000);
  }
  function stopWalk() {
    if (!walking) return;
    walking = false;
    keys.clear();
    joy.x = joy.y = 0;
    camera.near = 0.5;
    camera.fov = 34;
    camera.rotation.order = 'XYZ';
    camera.updateProjectionMatrix();
    office.ceiling.visible = false;
    office.scene.fog = null;
    for (const o of office.cull) o.visible = true;
    host.classList.remove('is-walking');
    pad.hidden = true;
    sitBtn.hidden = true;
    hint.hidden = true;
    if (near && office.agentNodes[near]) office.agentNodes[near].label.classList.remove('is-near');
    near = null;
    for (const id in office.agentNodes) office.agentNodes[id].label.style.visibility = '';
    applyView();
    const h = officeHome(host.clientHeight > host.clientWidth);
    controls.target.copy(h.target);
    camera.position.copy(h.pos);
    camera.lookAt(h.target);
    controls.enabled = true;
  }

  function walkTo(x, z, y = 0, p = 0) {
    pos.set(x, 0, z);
    yaw = y;
    pitch = p;
  }

  function setStatuses(map) {
    statuses = map || {};
  }

  function setInsets(next) {
    inset = { left: Math.max(0, next.left || 0), right: Math.max(0, next.right || 0), bottom: Math.max(0, next.bottom || 0) };
    applyView();
  }

  function setMode(next) {
    mode = next;
    if (active === 'office') {
      office.setMode(mode);
      renderer.toneMappingExposure = PALETTE[mode].exposure;
    }
  }

  function screenOf(agentId) {
    const n = office.agentNodes[agentId];
    if (!n) return null;
    const v = new THREE.Vector3(0, 1.6, 0.72);
    n.group.localToWorld(v);
    v.project(camera);
    const rect = host.getBoundingClientRect();
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }

  function focusAgent(agentId) {
    if (walking) return;
    const n = office.agentNodes[agentId];
    if (!n) return;
    const p = new THREE.Vector3();
    n.group.getWorldPosition(p);
    const off = camera.position.clone().sub(controls.target).normalize().multiplyScalar(30);
    const dur = REDUCED ? 0 : 1.1;
    gsap.to(controls.target, { x: p.x, y: 0, z: p.z, duration: dur, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: p.x + off.x, y: off.y, z: p.z + off.z, duration: dur, ease: 'power3.inOut' });
  }

  function focusDept(deptId) {
    if (walking) return;
    const R = office.rooms[deptId];
    if (!R) return;
    const off = camera.position.clone().sub(controls.target).normalize().multiplyScalar(40);
    const dur = REDUCED ? 0 : 1.1;
    gsap.to(controls.target, { x: R.cx, y: 0, z: R.cz, duration: dur, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: R.cx + off.x, y: off.y, z: R.cz + off.z, duration: dur, ease: 'power3.inOut' });
  }

  function resetView() {
    if (walking) { stopWalk(); return; }
    const home = officeHome(host.clientHeight > host.clientWidth);
    const dur = REDUCED ? 0 : 1.2;
    gsap.to(controls.target, { x: home.target.x, y: 0, z: home.target.z, duration: dur, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: home.pos.x, y: home.pos.y, z: home.pos.z, duration: dur, ease: 'power3.inOut' });
  }

  function highlight(agentId) {
    for (const id in office.agentNodes) office.agentNodes[id].label.classList.toggle('is-selected', id === agentId);
  }

  const perf = (opt) => { if (opt && opt.noShadow) { renderer.shadowMap.enabled = false; office.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } return ({ fused: office.fused, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures }); };
  const debug = () => ({ pos: camera.position.toArray().map((v) => +v.toFixed(1)), target: controls.target.toArray().map((v) => +v.toFixed(1)) });

  // A greeting brings the camera in close to the floor, then back where it was.
  let greetReturn = null;
  function greet(replies) {
    if (walking) { office.greet(replies, camera.position); return; }
    office.greet(replies);
    if (REDUCED || active !== 'office') return;
    const saved = greetReturn ? greetReturn.saved : { pos: camera.position.clone(), target: controls.target.clone() };
    clearTimeout(greetReturn && greetReturn.timer);
    const dir = saved.pos.clone().sub(saved.target);
    dir.setLength(Math.min(dir.length(), 44));
    const tgt = new THREE.Vector3(0, 0, 0);
    gsap.to(controls.target, { x: tgt.x, y: 0, z: tgt.z, duration: 1.3, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: tgt.x + dir.x, y: dir.y, z: tgt.z + dir.z, duration: 1.3, ease: 'power3.inOut' });
    const timer = setTimeout(() => {
      gsap.to(controls.target, { x: saved.target.x, y: 0, z: saved.target.z, duration: 1.4, ease: 'power3.inOut' });
      gsap.to(camera.position, { x: saved.pos.x, y: saved.pos.y, z: saved.pos.z, duration: 1.4, ease: 'power3.inOut' });
      greetReturn = null;
    }, 6000);
    greetReturn = { saved, timer };
  }

  // Office small talk: now and then two colleagues in the same room turn to
  // each other and exchange a line or two. Only on screen, never saved.
  const SMALL_TALK = {
    icerik: [['Bu kancayı ilk saniyeye mi alalım?', 'Evet, ilk karede okunsun.'], ['Referans videonun ritmi çok iyi.', 'Aynı geçişi bizim çekime uyarlarım.'], ['Caption kısa mı olsun?', 'İki satır yeter, soru ile bitsin.']],
    kurgu: [['Bu geçişi bir kare kısaltalım mı?', 'Olur, müzikle de oturur.'], ['Renk biraz soğuk kaldı.', 'Ten tonunu ısıtıyorum.'], ['Whoosh buraya gelsin mi?', 'Kesmeden yarım saniye önce.']],
    tasarim: [['Kapakta yazı fazla mı?', 'Üç kelimeye indirelim.'], ['Karusel 7 slayt olsun mu?', '5 yeter, son slayt çağrı.'], ['Bu görseli marka tonuna çekelim.', 'Siyah beyaz, tek kırmızı vurgu.']],
    sosyal: [['Bu hafta en iyi saat 21:00 çıktı.', 'Reels’i o saate alıyorum.'], ['Yorumlara cevap taslakları hazır.', 'Ben bir göz atayım.'], ['Yeni bir trend ses var.', 'Konuşmasız reels’e çok uyar.']],
    web: [['Mobil menü biraz sıkışık.', 'Boşluğu 8 piksel açıyorum.'], ['Siteler ayakta mı?', 'Hepsi 200 dönüyor, biri hariç.'], ['Şablon galerisinden referans buldum.', 'Hero bölümüne uyarlayalım.']],
    satis: [['Teklif PDF’i hazır.', 'Fiyat tablosunu ben kontrol ederim.'], ['Reklam bütçesi bu hafta yetti mi?', 'Yarısı kaldı, iyi gidiyor.'], ['Müşteri revize istedi.', 'Not aldım, ekibe iletiyorum.']],
    gece: [['Sabah özetini hazırlıyorum.', 'Arşivi de toparladım.'], ['Kuyrukta iki iş kaldı.', 'Sabaha biter.']],
    yonetim: [['Bugünün brifingi panelde.', 'Teşekkürler.']],
  };
  let chatterTimer = null;
  function chatter() {
    chatterTimer = setTimeout(chatter, 18000 + Math.random() * 27000);
    if (active !== 'office' || document.hidden || office.isGreeting() || REDUCED) return;
    const byDept = {};
    for (const a of AGENTS) if (!a.human) (byDept[a.dept] = byDept[a.dept] || []).push(a.id);
    const depts = Object.keys(SMALL_TALK).filter((d) => (byDept[d] || []).length >= 2);
    const dept = depts[Math.floor(Math.random() * depts.length)];
    const people = byDept[dept];
    const a = people[Math.floor(Math.random() * people.length)];
    let b = a;
    while (b === a) b = people[Math.floor(Math.random() * people.length)];
    const lines = SMALL_TALK[dept][Math.floor(Math.random() * SMALL_TALK[dept].length)];
    office.turnTo(a, b, 7);
    office.turnTo(b, a, 7);
    office.say(a, lines[0], 3800);
    setTimeout(() => office.say(b, lines[1], 3800), 2200);
  }
  chatterTimer = setTimeout(chatter, 9000);
  const say = (id, text) => office.say(id, text);

  return { debug, perf, greet, say, startWalk, stopWalk, walkTo, get walking() { return walking; }, goToOffice, enterOffice, setStatuses, setInsets, setMode, screenOf, focusAgent, focusDept, resetView, highlight, get active() { return active; } };
}
