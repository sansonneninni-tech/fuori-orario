import { gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import * as T from "three";
import { MeshBVH } from "three-mesh-bvh";
T.TextureLoader.prototype.load = () => new T.Texture();
global.document = {
  createElement: () => ({
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect() {},
    }),
  }),
};
const { baked } = await import("./world.js");
let geo = new T.BufferGeometry(),
  count = baked.reduce((n, g) => n + g.attributes.position.count, 0);
console.log(count);
let arr = new Float32Array(count * 3),
  offset = 0;
for (let g of baked) {
  arr.set(g.attributes.position.array, offset);
  offset += g.attributes.position.array.length;
}
geo.setAttribute("position", new T.BufferAttribute(arr, 3));
const tree = new MeshBVH(geo);
const ray = new T.Ray(),
  n = new T.Vector3(),
  q = new T.Quaternion(),
  up = new T.Vector3(0, 1, 0),
  dirs = [],
  cache = new Map();
for (let i = 0; i < 24; i++) {
  let a = i * 2.39996,
    r = Math.sqrt((i + 0.5) / 24);
  dirs.push(
    new T.Vector3(r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)),
  );
}
let out = "";
for (let g of baked) {
  let { position, normal } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    let v = ray.origin.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    let key = [v.x, v.y, v.z, n.x, n.y, n.z]
      .map((x) => Math.round(x * 200))
      .join(",");
    let val = cache.get(key);
    if (val == null) {
      v.addScaledVector(n, 0.006);
      q.setFromUnitVectors(up, n);
      let blocked = 0;
      for (let d of dirs) {
        ray.direction.copy(d).applyQuaternion(q);
        let hit = tree.raycastFirst(ray, T.DoubleSide, 0, 0.91);
        if (hit) blocked += Math.pow(1 - hit.distance / 0.91, 2);
      }
      val = Math.round((255 * blocked) / dirs.length);
      cache.set(key, val);
    }
    out += String.fromCharCode(val);
  }
}
console.log(cache.size);
writeFileSync(
  "public/ombre.bin",
  gzipSync(Buffer.from(out, "latin1"), { level: 9 }),
);
