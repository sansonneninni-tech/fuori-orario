import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const scene = new T.Scene(),
  V = T.Vector3,
  pi = Math.PI,
  S = 3.3;
export const grid = [
  "#...#...#",
  "#########",
  "#... ...#",
  "#.......#",
  "#########",
  "....#....",
  "....#....",
  "....#....",
];
export const blocks = [],
  lamps = [],
  fans = [],
  targets = [],
  photos = [],
  doors = [],
  lights = [],
  special = {};
let seed = 5236;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const loader = new T.TextureLoader(),
  pending = [];
function tex(url, color = true) {
  let done;
  pending.push(new Promise((r) => (done = r)));
  let m = loader.load("./" + url, done, undefined, () => done(false));
  m.wrapS = m.wrapT = T.RepeatWrapping;
  m.anisotropy = 4;
  if (color) m.colorSpace = T.SRGBColorSpace;
  return m;
}
const std = (color, opt = {}) => new T.MeshStandardMaterial({ color, ...opt });
function fabric(name, color, n = 0.38) {
  let path = "m/" + name;
  return std(color, {
    map: tex(path + "Diffuse.webp"),
    normalMap: tex(path + "nor_gl.webp", false),
    normalScale: new T.Vector2(n, n),
    roughnessMap: tex(path + "arm.webp", false),
  });
}
const wall = fabric("white_plaster_02", 0xd6c6a2),
  wood = fabric("lacquered_cherry_wood", 0xb39378),
  floor = fabric("old_wood_floor", 0xc3a88d),
  cloth = std(0xbdb18a, {
    map: wall.map,
    normalMap: tex("m/quatrefoil_jacquard_fabricnor_gl.webp", false),
    normalScale: new T.Vector2(0.45, 0.45),
  }),
  velvet = fabric("velour_velvet", 0x955952),
  rug = std(0xe4c194, { map: tex("rug.webp"), normalMap: cloth.normalMap }),
  trim = std(0xb9a781),
  brass = std(0xb78849, { metalness: 0.42, roughness: 0.31 }),
  black = std(0x211c17),
  paper = std(0xdac7a0),
  dark = std(0x4e301d),
  glass = std(0x151919, { roughness: 0.16 }),
  white = std(0xfaf2d6);
velvet.side = T.DoubleSide;
cloth.map = wall.map;
cloth.roughnessMap = null;
const album = tex("album.webp");
for (let i = 0; i < 9; i++) {
  let t = album.clone();
  t.repeat.set(0.32, 0.32);
  t.offset.set((i % 3) / 3 + 0.007, (2 - Math.floor(i / 3)) / 3 + 0.007);
  photos.push(
    std(0xffefd7, {
      map: t,
      roughness: 0.34,
      emissiveMap: t,
      emissive: 0x564f42,
    }),
  );
}
export const loaded = Promise.all(pending).then((a) => {
  photos.forEach((p) => (p.map.needsUpdate = true));
  return !a.includes(false);
});
const group = (root, x = 0, y = 0, z = 0, a = 0) => {
  let g = new T.Group();
  root.add(g);
  g.position.set(x, y, z);
  g.rotation.y = a;
  return g;
};
function mesh(g, geo, m, x, y, z) {
  let obj = new T.Mesh(geo, m);
  g.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
function box(g, m, x, y, z, w, h, d, r = 0) {
  return mesh(
    g,
    r
      ? new RoundedBoxGeometry(w, h, d, r > 0.055 ? 3 : 1, r)
      : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
  );
}
function cyl(g, m, x, y, z, r, h, b = r, n = 24) {
  return mesh(g, new T.CylinderGeometry(r, b, h, n), m, x, y, z);
}
function oval(g, m, x, y, z, w, h, d) {
  let o = mesh(g, new T.SphereGeometry(1, 20, 14), m, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function face(g, m, x, y, z, w, h) {
  return mesh(
    g,
    new T.PlaneGeometry(w, h, w > 3 ? 32 : 1, w > 3 ? 32 : 1),
    m,
    x,
    y,
    z,
  );
}
function radial(stops) {
  let c = document.createElement("canvas");
  c.width = c.height = 128;
  let x = c.getContext("2d"),
    a = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([r, v]) => a.addColorStop(r, v));
  x.fillStyle = a;
  x.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
const shade = new T.MeshBasicMaterial({
  map: radial([
    [0, "#000f"],
    [0.52, "#000b"],
    [1, "#0000"],
  ]),
  transparent: true,
  depthWrite: false,
});
const glow = radial([
  [0, "#ffff"],
  [0.12, "#fff8"],
  [0.4, "#fff2"],
  [1, "#fff0"],
]);
function shadow(g, x, z, w, d, y = 0.022) {
  face(g, shade, x, y, z, w, d).rotation.x = -pi / 2;
}
function hit(g, x, z, w, d) {
  let v = g.localToWorld(new V(x, 0, z)),
    swap = Math.abs(g.matrixWorld.elements[0]) < 0.5;
  blocks.push([v.x, v.z, (swap ? d : w) / 2, (swap ? w : d) / 2]);
}
function light(g, x, y, z, power, color = 0xffbc76, size = 1.6) {
  let pos = g.localToWorld(new V(x, y, z));
  lamps.push({ pos, power, color });
  if (size) {
    let s = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    scene.add(s);
    s.position.copy(pos);
    s.position.y += 0.04;
    s.scale.setScalar(size);
  }
}
function frame(g, x, y, w, i, specialFrame = false) {
  let h = w * (i == 1 || i == 7 ? 0.79 : 1.09);
  face(g, shade, x, y - 0.03, 0.01, w * 1.67, h * 1.65);
  box(g, wood, x, y, 0.048, w + 0.098, h + 0.098, 0.066, 0.013);
  box(g, brass, x, y, 0.084, w + 0.046, h + 0.046, 0.012);
  box(g, paper, x, y, 0.092, w + 0.033, h + 0.033, 0.009);
  let pic = face(g, photos[i], x, y, 0.098, w, h);
  if (specialFrame) {
    pic.userData.live = true;
    special.pic = pic;
    target(g, x, y, 0.1, "La fotografia");
  }
}
function target(g, x, y, z, name) {
  targets.push({
    pos: g.localToWorld(new V(x, y, z)),
    name,
    dir: new V(0, 0, 1).transformDirection(g.matrixWorld),
  });
}
function cabinet(g, x, w = 1.3) {
  let k = group(g, x, 0, 0.37);
  shadow(k, 0, 0, w * 1.65, 1.15);
  hit(k, 0, 0, w, 0.68);
  box(k, wood, 0, 0.42, 0, w, 0.63, 0.54, 0.025);
  for (let s of [-1, 1]) {
    box(k, wood, 0, s === 1 ? 0.752 : 0.123, 0, w + 0.06, 0.055, 0.61, 0.018);
    for (let j of [-1, 1])
      oval(k, dark, s * (w / 2 - 0.07), 0.077, 0.2 * j, 0.055, 0.08, 0.055);
  }
  for (let i = 0; i < 3; i++) {
    let y = 0.234 + i * 0.19;
    box(k, dark, 0, y, 0.27, w - 0.05, 0.18, 0.04);
    box(k, wood, 0, y, 0.293, w - 0.086, 0.155, 0.029, 0.012);
    for (let s of [-1, 1])
      oval(k, brass, s * w * 0.285, y, 0.331, 0.029, 0.024, 0.024);
  }
  return k;
}
const linen = std(0xffe6bc, { emissive: 0xffbd63, emissiveIntensity: 2.1 }),
  rib = std(0xb57541, { emissive: 0xf9a648, emissiveIntensity: 1.3 });
function lamp(g, x) {
  let k = cabinet(g, x, 0.78);
  cyl(k, brass, 0, 0.809, 0, 0.112, 0.045, 0.147);
  cyl(k, brass, 0, 1.05, 0, 0.024, 0.45);
  oval(k, brass, 0, 0.961, 0, 0.091, 0.148, 0.091);
  for (let i = 0; i < 5; i++)
    cyl(k, dark, 0, 1.071 + i * 0.02, 0, 0.044, 0.009);
  cyl(k, linen, 0, 1.342, 0, 0.153, 0.329, 0.248, 56);
  for (let j = 0; j < 56; j++) {
    let t = (j * pi) / 28,
      k2 = group(k, 0, 1.342, 0, t);
    cyl(k2, rib, 0, 0, 0.201, 0.003, 0.34, 0.005, 5).rotation.x = -0.28;
  }
  for (let s of [-1, 1])
    cyl(
      k,
      brass,
      0,
      1.342 + s * 0.165,
      0,
      s == 1 ? 0.157 : 0.25,
      0.012,
      undefined,
      48,
    );
  light(k, 0, 1.34, 0.274, 5.8);
  light(k, 0, 1.11, 0, 1.45, 0xffad56, 0);
}
function sofa(g, w) {
  let k = group(g, 0, 0, 0.54),
    n = w > 1.3 ? 3 : 1;
  hit(k, 0, 0, w, 0.98);
  shadow(k, 0, 0.02, w * 1.55, 1.68);
  for (let s of [-1, 1]) {
    for (let j of [-1, 1])
      cyl(k, dark, (w / 2 - 0.13) * s, 0.11, j * 0.33, 0.064, 0.21, 0.048);
    box(k, cloth, s * (w / 2 - 0.108), 0.469, 0, 0.211, 0.506, 0.945, 0.09);
    oval(k, cloth, s * (w / 2 - 0.106), 0.667, 0, 0.136, 0.123, 0.493);
  }
  box(k, cloth, 0, 0.245, 0, w - 0.12, 0.212, 0.896, 0.055);
  box(k, cloth, 0, 0.601, -0.354, w - 0.15, 0.86, 0.27, 0.112).rotation.x =
    -0.11;
  let b = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    let x = b * (i - (n - 1) / 2);
    box(k, cloth, x, 0.415, 0.094, b - 0.008, 0.193, 0.764, 0.085);
    box(k, cloth, x, 0.766, -0.208, b - 0.008, 0.613, 0.26, 0.12).rotation.x =
      -0.16;
    for (let s of [-1, 1])
      oval(k, dark, x + s * b * 0.23, 0.77, -0.079, 0.012, 0.012, 0.007);
  }
  if (n > 1) {
    let pillow = box(
      k,
      velvet,
      -0.694,
      0.664,
      0.058,
      0.485,
      0.444,
      0.22,
      0.102,
    );
    pillow.rotation.set(-0.42, 0.51, 0.28);
  }
}
function curtain(g) {
  box(g, dark, 0, 1.51, 0.034, 1.94, 2.52, 0.066);
  let pane = std(0x6885a4, { emissive: 0x657894 });
  face(g, pane, 0, 1.51, 0.072, 1.8, 2.36);
  for (let i = 0; i < 46; i++)
    box(g, trim, 0, 0.365 + i * 0.05, 0.094, 1.83, 0.038, 0.041).rotation.x =
      -0.32;
  for (let i of [-1, 0, 1])
    box(g, wood, i * 0.914, 1.51, 0.134, 0.054, 2.44, 0.068);
  cyl(g, brass, 0, 2.816, 0.219, 0.026, 2.82).rotation.z = pi / 2;
  for (let s of [-1, 1]) {
    let geo = new T.PlaneGeometry(1.09, 2.753, 86, 20),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        f = Math.cos(37 * x + 0.83 * Math.sin(5 * x + y * 1.4));
      p.setXYZ(
        i,
        x * (1 - 0.09 * y),
        y + 0.012 * f,
        0.078 * f + 0.023 * Math.sin(x * 11 + y),
      );
    }
    geo.computeVertexNormals();
    mesh(g, geo, velvet, 0.934 * s, 1.42, 0.266);
  }
  hit(g, 0, 0.16, 2.76, 0.32);
  light(g, 0, 1.87, 0.44, 3.8, 0xaccaff, 0);
}
function fan(g) {
  let k = group(g, 0, 2.62, 0);
  cyl(k, trim, 0, 0.185, 0, 0.037, 0.39);
  oval(k, brass, 0, 0.024, 0, 0.171, 0.099, 0.171);
  cyl(k, trim, 0, 0, 0, 0.184, 0.075);
  oval(k, paper, 0, -0.076, 0, 0.111, 0.075, 0.111);
  cyl(k, brass, 0.077, -0.242, 0, 0.004, 0.364);
  oval(k, dark, 0.077, -0.433, 0, 0.012, 0.024, 0.012);
  let rot = group(k);
  rot.userData.live = true;
  fans.push(rot);
  for (let i = 0; i < 4; i++) {
    let a = group(rot, 0, 0, 0, (i * pi) / 2);
    box(a, brass, 0, 0, 0.194, 0.072, 0.022, 0.218);
    box(a, trim, 0, 0, 0.522, 0.194, 0.028, 0.534, 0.014).rotation.z = 0.15;
  }
}
function television(g) {
  let k = cabinet(g, 0, 1.53);
  box(k, wood, 0, 1.164, 0, 1.124, 0.759, 0.523, 0.056);
  box(k, black, 0, 1.164, 0.263, 1.063, 0.702, 0.069, 0.032);
  box(k, glass, -0.086, 1.17, 0.302, 0.816, 0.636, 0.07, 0.032);
  let m = photos[8].clone();
  m.emissive.set(0xa6c2d7);
  m.color.set(0x443c32);
  let screen = face(k, m, -0.086, 1.17, 0.342, 0.763, 0.561);
  screen.userData.live = true;
  special.tv = screen;
  for (let i = 0; i < 42; i++)
    box(k, black, -0.086, 0.892 + i * 0.0134, 0.344, 0.766, 0.002, 0.001);
  for (let y of [1.32, 1.456]) {
    cyl(k, brass, 0.421, y, 0.315, 0.054, 0.045).rotation.x = pi / 2;
    box(k, black, 0.421, y, 0.345, 0.015, 0.069, 0.014).rotation.z = y * 12;
  }
  for (let i = 0; i < 15; i++)
    box(k, dark, 0.415, 0.894 + i * 0.019, 0.306, 0.147, 0.008, 0.01);
  for (let s of [-1, 1])
    cyl(k, brass, s * 0.224, 1.767, 0, 0.005, 0.639).rotation.z = -s * 0.74;
  light(k, 0, 1.22, 0.56, 2, 0xa7cdff, 1.1);
  target(k, -0.086, 1.17, 0.35, "Il televisore");
}
function phone(g) {
  let k = cabinet(g, 0),
    b = group(k, 0, 0.87, 0.035);
  box(b, black, 0, 0, 0, 0.454, 0.163, 0.382, 0.043);
  let dial = group(b, 0, 0.109, 0.045);
  dial.rotation.x = 0.195;
  cyl(dial, black, 0, -0.024, 0, 0.135, 0.046, 0.143, 48);
  let canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  let ink = canvas.getContext("2d");
  if (ink.fillText) {
    ink.fillStyle = "#efe2b9";
    ink.fillRect(0, 0, 256, 256);
    ink.fillStyle = "#38281a";
    ink.textAlign = "center";
    ink.font = "bold 33px Georgia";
    ink.fillText("SIP", 128, 78);
    ink.font = "29px monospace";
    ink.fillText("0883", 128, 128);
    ink.fillText("91 08 93", 128, 163);
  }
  let label = mesh(
    dial,
    new T.CircleGeometry(0.058, 40),
    std(0xffffff, { map: new T.CanvasTexture(canvas) }),
    0,
    0.024,
    0,
  );
  label.rotation.x = -pi / 2;
  let receiver = group(b);
  receiver.userData.live = true;
  special.receiver = receiver;
  cyl(dial, brass, 0, 0, 0, 0.133, 0.029);
  cyl(dial, paper, 0, 0.016, 0, 0.066, 0.013);
  for (let i = 0; i < 10; i++)
    cyl(
      dial,
      black,
      0.099 * Math.cos(i * 0.531),
      0.016,
      0.099 * Math.sin(i * 0.531),
      0.019,
      0.011,
    );
  for (let s of [-1, 1]) {
    oval(receiver, black, s * 0.195, 0.178, -0.123, 0.082, 0.084, 0.085);
    cyl(receiver, black, s * 0.195, 0.125, -0.123, 0.061, 0.071, 0.089);
  }
  box(receiver, black, 0, 0.219, -0.123, 0.421, 0.069, 0.105, 0.032);
  let coil = [];
  for (let i = 0; i < 250; i++) {
    let t = i / 249;
    coil.push(
      new V(
        -0.223 - 0.201 * Math.sin(t * pi),
        0.191 - 0.228 * t + 0.012 * Math.cos(112 * t),
        -0.127 + 0.096 * t + 0.012 * Math.sin(112 * t),
      ),
    );
  }
  mesh(
    b,
    new T.TubeGeometry(new T.CatmullRomCurve3(coil), 260, 0.004, 6, false),
    black,
    0,
    0,
    0,
  );
  frame(g, 0, 1.944, 0.494, 2);
  target(b, 0, 0.111, 0.14, "Il telefono");
  light(k, 0, 1.74, 0.65, 2.4, 0xffdb9e, 0);
}
function door(g, exit = false) {
  let k = group(g);
  box(k, dark, 0, 1.14, 0.033, 1.22, 2.28, 0.062);
  box(k, wood, 0, 1.103, 0.072, 1.01, 2.209, 0.067);
  for (let s of [-1, 1]) {
    box(k, wood, s * 0.572, 1.146, 0.089, 0.129, 2.292, 0.124, 0.012);
    for (let y of [0.586, 1.619]) {
      box(k, dark, s * 0.222, y, 0.105, 0.386, 0.941, 0.044, 0.019);
      box(k, wood, s * 0.222, y, 0.132, 0.332, 0.889, 0.029, 0.012);
    }
  }
  box(k, wood, 0, 2.282, 0.09, 1.32, 0.154, 0.144, 0.012);
  box(k, brass, 0.409, 1.075, 0.162, 0.061, 0.222, 0.029, 0.01);
  oval(k, brass, 0.409, 1.122, 0.234, 0.053, 0.053, 0.063);
  if (exit) {
    k.userData.live = true;
    special.door = k;
    target(g, 0, 1.23, 0.25, "La porta");
    light(g, 0, 2.34, 0.631, 3.8, 0xffd692, 0);
  }
}
function books(g) {
  let k = cabinet(g, 0, 2.02);
  box(k, dark, 0, 1.477, -0.173, 2, 1.48, 0.174);
  for (let i = 0; i < 5; i++) {
    let y = 0.8 + i * 0.36;
    box(k, wood, 0, y, 0, 2.04, 0.04, 0.45);
    if (i == 4) break;
    for (let x = -0.94; x < 0.89;) {
      let w = 0.025 + 0.078 * rand(),
        h = 0.18 + 0.127 * rand();
      let m = [dark, trim, black, velvet, wood][Math.floor(rand() * 5)];
      box(
        k,
        m,
        x + w / 2,
        y + 0.021 + h / 2,
        0.048,
        w - 0.003,
        h,
        0.232 + rand() * 0.05,
      );
      box(k, brass, x + w / 2, y + 0.075, 0.19, w * 0.76, 0.007, 0.008);
      x += w;
    }
  }
  for (let s of [-1, 1]) box(k, wood, s * 1, 1.522, 0, 0.053, 1.491, 0.461);
}
const dirs = [
  [0, -1],
  [-1, 0],
  [0, 1],
  [1, 0],
];
export const open = (x, z) => grid[z]?.[x] === "#";
function cell(x, z) {
  let g = group(scene, x * S, 0, z * S);
  face(g, floor, 0, 0, 0, S, S).rotation.x = -pi / 2;
  face(g, wall, 0, 3, 0, S, S).rotation.x = pi / 2;
  let horizontal = z == 1 || z == 4;
  if (
    (horizontal && x > 0 && x < 8) ||
    (z > 4 && z < 7) ||
    (z == 2 && x != 4) ||
    (z == 0 && x === 4)
  ) {
    let mat = face(g, rug, 0, 0.013, 0, 1.78, 3.295);
    mat.rotation.order = "YXZ";
    mat.rotation.x = -pi / 2;
    mat.rotation.y = horizontal ? pi / 2 : 0;
  }
  if ((x == 4 && [1, 4, 6].includes(z)) || z == 2) fan(g);
  for (let i = 0; i < 4; i++) {
    let [dx, dz] = dirs[i];
    if (open(x + dx, z + dz)) continue;
    let a = group(g, (dx * S) / 2, 0, (dz * S) / 2, (i * pi) / 2);
    face(a, wall, 0, 1.5, 0, S, 3);
    box(a, wood, 0, 0.073, 0.028, S, 0.146, 0.056);
    for (let [y, d] of [
      [0.155, 0.059],
      [2.901, 0.046],
      [2.94, 0.085],
      [2.98, 0.129],
    ])
      box(a, trim, 0, y, d / 2, S, 0.04, d);
    if (z === 4 && x === 4 && i === 0) {
      frame(a, 0, 1.62, 0.69, 8, true);
      for (let j = 0; j < 6; j++)
        frame(
          a,
          [-1.11, -0.74, -0.83, 0.78, 1.22, 0.82][j],
          [1.68, 1.94, 1.35, 1.93, 1.55, 1.29][j],
          [0.213, 0.236, 0.361, 0.324, 0.247, 0.251][j],
          [6, 0, 2, 7, 1, 3][j],
        );
      light(a, 0, 2.44, 1, 2.89, 0xffd792, 0);
    } else if (z === 0 && i === 0) {
      if (x === 0) television(a);
      else if (x === 8) phone(a);
      else door(a, true);
    } else if (x === 4 && z === 6 && i === 1) {
      curtain(a);
    } else if (x === 4 && z === 6 && i === 3) {
      sofa(a, 2.35);
      frame(a, 0.25, 1.812, 0.68, 7);
      frame(a, -0.594, 1.649, 0.442, 2);
    } else if (x === 4 && z === 5 && i === 1) {
      lamp(a, 1.05);
      sofa(a, 1.028);
      frame(a, 0.01, 1.61, 0.39, 0);
    } else if (x === 4 && z === 5 && i === 3) door(a);
    else if (x === 4 && z === 7 && i === 2) door(a);
    else if (x === 4 && z === 7 && i === 3) lamp(a, 0);
    else if (z === 0) {
      if (i === 1) curtain(a);
      else frame(a, 0, 1.6, 0.6, 6);
    } else if (horizontal && x > 0 && x < 8) {
      if (i === 0 && x % 2 === 1) {
        lamp(a, ((x % 3) - 1) * 0.84);
        frame(a, 0.16, 2.04, 0.411, x % 4);
      } else if (i === 2 && x % 2 === 0) curtain(a);
      else if (i === 0) door(a);
      else if (x === 3 || x === 7) books(a);
      else {
        sofa(a, x == 1 ? 2.36 : 1.04);
        frame(a, 0, 1.73, 0.54, (x + z) % 8);
      }
    } else if (z == 2 && i == 1) curtain(a);
    else if (z == 3 && i == 3) lamp(a, 0.3);
    else if (z == 2) books(a);
    else if (z === 3) door(a);
    else if (z == 4 || z == 1) {
      if (i == 1 || i == 3) {
        sofa(a, 1.08);
        frame(a, 0, 1.665, 0.52, (x + z + 1) % 8);
        light(a, 0, 2.21, 0.85, 1.64, 0xffce88, 0);
      } else frame(a, 0, 1.72, 0.473, 1);
    }
  }
}
for (let z = 0; z < grid.length; z++)
  for (let x = 0; x < 9; x++) if (open(x, z)) cell(x, z);
targets.sort(
  (a, b) =>
    ["La fotografia", "Il televisore", "Il telefono", "La porta"].indexOf(
      a.name,
    ) -
    ["La fotografia", "Il televisore", "Il telefono", "La porta"].indexOf(
      b.name,
    ),
);
scene.background = new T.Color(0x100e0b);
scene.fog = new T.FogExp2(0x211c16, 0.054);
scene.add(new T.HemisphereLight(0xfff3dd, 0xd3986c, 0.91));
for (let i = 0; i < 4; i++) {
  let l = new T.PointLight(0xffbb77, 0, 7);
  lights.push(l);
  scene.add(l);
}
// Batch the static sets. Keep puzzle objects and rotors independent.
scene.updateMatrixWorld();
let batches = new Map(),
  remove = [];
scene.traverse((o) => {
  if (!o.isMesh) return;
  for (let a = o; a; a = a.parent) if (a.userData.live) return;
  let geo = o.geometry;
  geo.applyMatrix4(o.matrixWorld);
  if (geo.index) geo = geo.toNonIndexed();
  let root = o;
  while (root.parent !== scene) root = root.parent;
  let key =
    o.material.id +
    ":" +
    Math.round(root.position.x / S) +
    ":" +
    Math.round(root.position.z / S);
  if (!batches.has(key))
    batches.set(key, { gs: [], mat: o.material, center: root.position });
  batches.get(key).gs.push(geo);
  remove.push(o);
});
remove.forEach((o) => o.removeFromParent());
export let baked = [];
export let cells = [];
for (let { mat: m, gs, center } of batches.values()) {
  let geo = mergeGeometries(gs);
  if (m !== shade) baked.push(geo);
  let obj = new T.Mesh(geo, m);
  scene.add(obj);
  cells.push({ obj, center });
}
batches.clear();
remove.length = 0;
export function cull(pos, cam) {
  let f = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(
        cam.projectionMatrix,
        cam.matrixWorldInverse,
      ),
    ),
    sphere = new T.Sphere(new V(), 2.94);
  let previous, seen;
  for (let { obj, center } of cells) {
    if (previous !== center) {
      previous = center;
      sphere.center.copy(center);
      sphere.center.y = 1.5;
      seen = f.intersectsSphere(sphere);
      if (seen && pos.distanceToSquared(center) > 30) {
        seen = false;
        outer: for (let u of [-1.62, 0, 1.62])
          for (let v of [-1.62, 0, 1.62]) {
            let free = true;
            for (let j = 1; j < 30; j++) {
              let a = j / 30;
              if (
                !open(
                  Math.round((pos.x + (center.x + u - pos.x) * a) / S),
                  Math.round((pos.z + (center.z + v - pos.z) * a) / S),
                )
              ) {
                free = false;
                break;
              }
            }
            if (free) {
              seen = true;
              break outer;
            }
          }
      }
    }
    obj.visible = seen;
  }
}
export async function occlusion() {
  const stream = (await fetch("./ombre.bin")).body.pipeThrough(
    new DecompressionStream("gzip"),
  );
  const data = new Uint8Array(await new Response(stream).arrayBuffer());
  let offset = 0;
  for (let geo of baked) {
    let end = offset + geo.attributes.position.count;
    if (end > data.length) throw Error("Ombre da rigenerare");
    geo.setAttribute(
      "occ",
      new T.BufferAttribute(data.subarray(offset, end), 1, true),
    );
    offset = end;
  }
}
const ambient = new Uint8Array(512 * 512);
for (let j = 0; j < 512; j++)
  for (let i = 0; i < 512; i++) {
    let x = (i / 512) * 32 - 2,
      z = (j / 512) * 32 - 2,
      c = Math.round(x / S),
      r = Math.round(z / S),
      d = 2;
    for (let [dx, dz] of dirs)
      if (!open(c + dx, r + dz))
        d = Math.min(d, S / 2 - dx * (x - c * S) - dz * (z - r * S));
    for (let [a, b, w, h] of blocks)
      d = Math.min(
        d,
        Math.hypot(
          Math.max(0, Math.abs(x - a) - w),
          Math.max(0, Math.abs(z - b) - h),
        ) + 0.034,
      );
    ambient[i + j * 512] = Math.max(0, 255 * (1 - Math.exp(-d * 4.5)));
  }
// Clustered lamps in world space keep distant fittings illuminated at fixed cost.
let indices = new Uint8Array(128 * 128 * 4),
  bulb = new Float32Array(256 * 8);
lamps.forEach(({ pos, power, color }, i) => {
  bulb.set([...pos.toArray(), power], 8 * (i + 1));
  bulb.set(new T.Color(color).toArray(), 8 * (i + 1) + 4);
});
for (let j = 0; j < 128; j++)
  for (let i = 0; i < 128; i++) {
    let x = i * 0.25 - 1.875,
      z = j * 0.25 - 1.875;
    let list = [];
    for (let a = 0; a < lamps.length; a++) {
      let { pos, power } = lamps[a],
        dx = pos.x - x,
        dz = pos.z - z,
        d = dx * dx + dz * dz;
      if (d > 45) continue;
      let clear = true;
      for (let n = 1; n < 14; n++)
        if (
          !open(
            Math.round((x + (dx * n) / 14) / S),
            Math.round((z + (dz * n) / 14) / S),
          )
        ) {
          clear = false;
          break;
        }
      if (clear) list.push([a + 1, power / (1 + d)]);
    }
    list.sort((a, b) => b[1] - a[1]);
    indices.set(
      list.slice(0, 4).map((l) => l[0]),
      (j * 128 + i) * 4,
    );
  }
let clusters = new T.DataTexture(indices, 128, 128),
  data = new T.DataTexture(bulb, 2, 256, T.RGBAFormat, T.FloatType);
clusters.needsUpdate = data.needsUpdate = true;
let ao = new T.DataTexture(ambient, 512, 512, T.RedFormat);
ao.magFilter = ao.minFilter = T.LinearFilter;
ao.needsUpdate = true;
scene.traverse((o) => {
  if (o.material?.isMeshStandardMaterial)
    o.material.onBeforeCompile = (s) => {
      s.uniforms.clusters = { value: clusters };
      s.uniforms.bulbs = { value: data };
      s.uniforms.roomAO = { value: ao };
      s.vertexShader =
        "attribute float occ; varying float attenuation; varying vec3 roomPos;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nattenuation=occ;roomPos=(modelMatrix*vec4(transformed,1.)).xyz;",
        );
      s.fragmentShader =
        "varying float attenuation; varying vec3 roomPos; uniform sampler2D roomAO,clusters,bulbs;\n" +
        s.fragmentShader
          .replace(
            "#include <lights_fragment_begin>",
            "vec4 cellLights=texture2D(clusters,(roomPos.xz+2.)/32.); vec4 bulbPos;\n" +
              T.ShaderChunk.lights_fragment_begin.replace(
                "pointLight = pointLights[ i ];",
                `
 bulbPos=texelFetch(bulbs,ivec2(0,int(cellLights[ i ]*255.+.5)),0);
 pointLight.position=(viewMatrix*vec4(bulbPos.xyz,1.)).xyz;
 pointLight.color=texelFetch(bulbs,ivec2(1,int(cellLights[ i ]*255.+.5)),0).rgb*bulbPos.w;
 pointLight.decay=2.;pointLight.distance=6.55;
 `,
              ),
          )
          .replace(
            "#include <opaque_fragment>",
            `
 outgoingLight*=1.-attenuation*.89; float edge=texture2D(roomAO,(roomPos.xz+2.)/32.).r;
 outgoingLight*=.22+.78*mix(edge,1.,smoothstep(.0,.44,roomPos.y));
 outgoingLight*=.58+.42*smoothstep(.0,.21,abs(3.-roomPos.y)+edge*.23);
 #include <opaque_fragment>`,
          )
          .replace(
            "#include <dithering_fragment>",
            `gl_FragColor.rgb+=.034*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);`,
          );
    };
});
let figure = group(scene, 0, 0, 0, -pi / 2);
special.figure = figure;
oval(figure, black, 0, 1.64, 0, 0.118, 0.165, 0.135);
oval(figure, black, 0, 1.21, 0, 0.232, 0.382, 0.149);
cyl(figure, black, 0, 0.778, 0, 0.195, 1.14, 0.295);
for (let s of [-1, 1]) {
  oval(figure, black, s * 0.102, 0.385, 0, 0.074, 0.416, 0.086);
  oval(figure, black, s * 0.232, 1.172, 0, 0.061, 0.372, 0.076);
}
figure.visible = false;
