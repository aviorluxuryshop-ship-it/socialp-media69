// Socialp Media Web Design Office: the 3D world.
// One renderer, two scenes: a night city with the Socialp tower (arrival), and the
// office floor drawn like an architect's maquette (work). Office light follows the
// real Istanbul clock: day, evening, night.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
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
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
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

function buildCity(markImg) {
  const scene = new THREE.Scene();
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

  // The Socialp tower: slimmer, taller, lighter stone, vertical fins, the wordmark on top.
  const tower = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({ color: '#1c1f25', roughness: 0.35, metalness: 0.6 });
  towerMat.onBeforeCompile = mat.onBeforeCompile;
  const body = new THREE.Mesh(new THREE.BoxGeometry(14, 92, 14).translate(0, 46, 0), towerMat);
  tower.add(body);
  const finMat = new THREE.MeshStandardMaterial({ color: '#2b2f37', roughness: 0.4, metalness: 0.7 });
  for (let s = 0; s < 4; s++) {
    for (let f = -3; f <= 3; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 92, 0.6), finMat);
      const a = (s * Math.PI) / 2;
      const off = f * 2;
      fin.position.set(Math.cos(a) * 7.2 + Math.sin(a) * off, 46, Math.sin(a) * 7.2 - Math.cos(a) * off);
      fin.rotation.y = -a;
      tower.add(fin);
    }
  }
  const crown = new THREE.Mesh(new THREE.BoxGeometry(15, 3, 15), new THREE.MeshStandardMaterial({ color: '#0d0e11', roughness: 0.3, metalness: 0.8 }));
  crown.position.y = 93.5;
  tower.add(crown);

  const signTex = canvasTexture(1024, 400, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const ratio = markImg.width / markImg.height;
    const mh = h * 0.78;
    const mw = mh * ratio;
    g.drawImage(markImg, (w - mw) / 2, (h - mh) / 2, mw, mh);
  });
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, fog: false });
  for (let s = 0; s < 4; s++) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.7), signMat);
    const a = (s * Math.PI) / 2;
    sign.position.set(Math.sin(a) * 7.62, 86, Math.cos(a) * 7.62);
    sign.rotation.y = a;
    tower.add(sign);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 16), new THREE.MeshBasicMaterial({ color: CRIMSON, toneMapped: false }));
  beacon.position.y = 96.5;
  tower.add(beacon);
  // A lit lobby so the arrival has somewhere to go.
  const lobby = new THREE.Mesh(
    new THREE.BoxGeometry(14.2, 5, 14.2).translate(0, 2.5, 0),
    new THREE.MeshBasicMaterial({ color: '#f3e6d0', transparent: true, opacity: 0.18 }),
  );
  tower.add(lobby);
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
    slab: '#d6d1c9', floor: '#ffffff', corridor: '#e9e6e0', wall: '#f1eee9', lamp: 0, env: 0.4, exposure: 0.95,
  },
  evening: {
    bg: '#2a2622', hemiSky: '#ffd8b0', hemiGround: '#3a3029', hemi: 0.5, sun: 1.0, sunColor: '#ffad66',
    slab: '#bdb5aa', floor: '#d8c3a6', corridor: '#d6d0c7', wall: '#e9e4dc', lamp: 0.8, env: 0.3, exposure: 1.0,
  },
  night: {
    bg: '#0b0c10', hemiSky: '#5a6684', hemiGround: '#0a0a0c', hemi: 0.45, sun: 0.3, sunColor: '#8aa0c8',
    slab: '#4a4845', floor: '#8a7864', corridor: '#6a6762', wall: '#8b8984', lamp: 1.6, env: 0.2, exposure: 1.05,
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
    glass: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }),
    frame: new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.4, metalness: 0.8 }),
    desk: new THREE.MeshStandardMaterial({ color: '#2a211b', roughness: 0.45, metalness: 0.05 }),
    black: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.5, metalness: 0.4 }),
    leather: new THREE.MeshStandardMaterial({ color: '#1d1d20', roughness: 0.7 }),
    figure: new THREE.MeshStandardMaterial({ color: '#ebe8e3', roughness: 0.75 }),
    founder: new THREE.MeshStandardMaterial({ color: '#121214', roughness: 0.6 }),
    stone: new THREE.MeshStandardMaterial({ color: '#efece7', roughness: 0.25, metalness: 0.05 }),
    foliage: new THREE.MeshStandardMaterial({ color: '#7f8a78', roughness: 0.9, flatShading: true }),
    pot: new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.8 }),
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
  M.floor = new THREE.MeshStandardMaterial({ color: '#ffffff', map: woodTex, roughness: 0.55 });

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

  function plant(x, z, s = 1) {
    const pot = add(new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.26 * s, 0.6 * s, 20), M.pot));
    pot.position.set(x, 0.3 * s, z);
    const trunk = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.05 * s, 1.3 * s, 6), M.black));
    trunk.position.set(x, 1.1 * s, z);
    const rr = rand(Math.round((x + 50) * 31 + (z + 50) * 7));
    for (let k = 0; k < 5; k++) {
      const leaf = add(new THREE.Mesh(new THREE.IcosahedronGeometry((0.32 + rr() * 0.18) * s, 0), M.foliage));
      leaf.position.set(x + (rr() - 0.5) * 0.7 * s, (1.55 + rr() * 0.6) * s, z + (rr() - 0.5) * 0.7 * s);
      leaf.rotation.set(rr() * 3, rr() * 3, rr() * 3);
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
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.8), M.black);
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
    const figMat = agent.human ? M.founder : M.figure;
    const figure = new THREE.Group();
    figure.position.set(0, 0, 0.72);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 14), figMat);
    torso.position.y = 0.98;
    figure.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), figMat);
    head.position.y = 1.5;
    figure.add(head);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 4, 8), figMat);
    arm.rotation.x = Math.PI / 2.4;
    arm.position.set(-0.24, 0.98, -0.18);
    figure.add(arm);
    const arm2 = arm.clone();
    arm2.position.x = 0.24;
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
    agentNodes[agent.id] = { group: g, figure, ring, screen: scr, label, labelObj: lobj, tone, phase: Math.random() * 6 };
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
      // Glass partitions between rooms (along x), with thin black mullions.
      const pz = R.z1 + GAP / 2;
      if (row < PLAN.length - 1) {
        const pane = add(new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 2.3, 0.05), M.glass), { cast: false, receive: false });
        pane.position.set(R.cx, 1.15, pz);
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
        const mul = add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.05), M.frame), { receive: false });
        mul.position.set(cx, 1.15, R.cz + s * (doorW / 2));
      }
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
      const pl = new THREE.PointLight('#ffd7a8', 0, 14, 1.6);
      pl.position.set(R.cx, 2.4, R.cz);
      root.add(pl);
      lamps.push({ light: pl });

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

  function deskSlots(R, col, n) {
    // Up to four desks in a 2 x 2 cluster, people facing the corridor glass.
    const baseX = col === 0 ? R.x0 + 5.2 : R.x1 - 5.2;
    const dirX = col === 0 ? 1 : -1;
    const xs = [baseX, baseX + dirX * 3.2];
    const zs = [R.cz - 2.2, R.cz + 1.6];
    const all = [
      { x: xs[0], z: zs[0], face: -1 }, { x: xs[1], z: zs[0], face: -1 },
      { x: xs[0], z: zs[1], face: 1 }, { x: xs[1], z: zs[1], face: 1 },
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
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemi;
    sun.intensity = p.sun;
    sun.color.set(p.sunColor);
    M.slab.color.set(p.slab);
    M.corridor.color.set(p.corridor);
    M.wall.color.set(p.wall);
    M.floor.color.set(p.floor);
    scene.environmentIntensity = p.env;
    for (const l of lamps) l.light.intensity = p.lamp * 6;
    return p;
  }

  function tick(dt, t, statuses) {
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
    }
  }

  const center = new THREE.Vector3(0, 0, 2);
  return { scene, tick, setMode, agentNodes, pickables, rooms, center, sun, totalD, totalW };
}

// ---------------------------------------------------------------- world

export async function createWorld(host, { onAgent, onDept } = {}) {
  const markImg = await loadImage('/assets/socialp-mark.png');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.className = 'world-canvas';

  const labels = new CSS2DRenderer();
  labels.domElement.className = 'world-labels';
  host.appendChild(labels.domElement);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 2000);
  const city = buildCity(markImg);
  const office = buildOffice(markImg, renderer);
  let active = 'city';
  let statuses = {};
  let mode = 'day';

  const controls = new OrbitControls(camera, labels.domElement);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.12;
  controls.minDistance = 18;
  controls.maxDistance = 140;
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
    const on = active === 'office';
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
    const d = portrait ? 1.6 : 1;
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

  function frame(now) {
    requestAnimationFrame(frame);
    if (!running) return;
    const dt = Math.min(((now || performance.now()) - last) / 1000, 0.05);
    last = now || performance.now();
    t += dt;
    if (active === 'city') {
      if (!flying) cityCam(dt);
      city.tick(dt, t);
      renderer.render(city.scene, camera);
    } else {
      controls.update();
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
    const R = office.rooms[deptId];
    if (!R) return;
    const off = camera.position.clone().sub(controls.target).normalize().multiplyScalar(40);
    const dur = REDUCED ? 0 : 1.1;
    gsap.to(controls.target, { x: R.cx, y: 0, z: R.cz, duration: dur, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: R.cx + off.x, y: off.y, z: R.cz + off.z, duration: dur, ease: 'power3.inOut' });
  }

  function resetView() {
    const home = officeHome(host.clientHeight > host.clientWidth);
    const dur = REDUCED ? 0 : 1.2;
    gsap.to(controls.target, { x: home.target.x, y: 0, z: home.target.z, duration: dur, ease: 'power3.inOut' });
    gsap.to(camera.position, { x: home.pos.x, y: home.pos.y, z: home.pos.z, duration: dur, ease: 'power3.inOut' });
  }

  function highlight(agentId) {
    for (const id in office.agentNodes) office.agentNodes[id].label.classList.toggle('is-selected', id === agentId);
  }

  const debug = () => ({ pos: camera.position.toArray().map((v) => +v.toFixed(1)), target: controls.target.toArray().map((v) => +v.toFixed(1)) });

  return { debug, goToOffice, enterOffice, setStatuses, setInsets, setMode, screenOf, focusAgent, focusDept, resetView, highlight, get active() { return active; } };
}
