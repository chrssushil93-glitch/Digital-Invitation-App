// Usage: node optimize.mjs in.glb out.glb [ratio] [error] [maxTex]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplifyPrimitive, textureCompress, meshopt, resample, getBounds } from "@gltf-transform/functions";
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";

// After simplifying, the kept vertices still carry the normals of the dense mesh, which smear across the
// new large triangles (diagonal streaks on flat areas). Rebuild them from the simplified surface.
function recomputeNormals(prim) {
  const pos = prim.getAttribute("POSITION"), nor = prim.getAttribute("NORMAL"), idx = prim.getIndices();
  if (!pos || !nor || !idx) return;
  const n = pos.getCount(), acc = new Float32Array(n * 3), a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < idx.getCount(); i += 3) {
    const i0 = idx.getScalar(i), i1 = idx.getScalar(i + 1), i2 = idx.getScalar(i + 2);
    pos.getElement(i0, a); pos.getElement(i1, b); pos.getElement(i2, c);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; // area-weighted
    for (const v of [i0, i1, i2]) { acc[v * 3] += fx; acc[v * 3 + 1] += fy; acc[v * 3 + 2] += fz; }
  }
  const old = [0, 0, 0];
  for (let v = 0; v < n; v++) {
    let x = acc[v * 3], y = acc[v * 3 + 1], z = acc[v * 3 + 2];
    const l = Math.hypot(x, y, z);
    if (l < 1e-12) { nor.getElement(v, old); [x, y, z] = old; } else { x /= l; y /= l; z /= l; }
    nor.setElement(v, [x, y, z]);
  }
}

const [inp, out, ratio = "0.12", error = "0.001", maxTex = "1024"] = process.argv.slice(2);
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(inp);
const root = doc.getRoot();
const tris = () => root.listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((k, p) => k + (p.getIndices() ? p.getIndices().getCount() / 3 : 0), 0), 0);
console.log("nodes:", root.listNodes().map((n) => `${n.getName()}${n.getMesh() ? "[" + n.getMesh().getName() + "]" : ""}${n.listChildren().length ? "{" + n.listChildren().length + "}" : ""} t=${n.getTranslation().map((v) => +v.toFixed(3))}`).join(" | "));
console.log("animations:", root.listAnimations().map((a) => `${a.getName()} (${a.listChannels().map((c) => c.getTargetNode()?.getName() + "." + c.getTargetPath()).join(",")})`).join(" ; "));
console.log("textures:", root.listTextures().map((t) => `${t.getName()} ${t.getMimeType()} ${t.getSize()?.join("x")} ${(t.getImage().byteLength / 1024).toFixed(0)}KB`).join(" | "));
console.log("unique triangles before:", tris());
const sceneBounds = getBounds(root.listScenes()[0]);
console.log("scene bounds:", sceneBounds.min.map((v) => +v.toFixed(3)), sceneBounds.max.map((v) => +v.toFixed(3)));
// The room's back wall glows a little less than in Cycles, so the browser's tone mapping keeps it amber.
for (const m of root.listMaterials()) if (m.getName() === "Room_Glow") m.setEmissiveFactor(m.getEmissiveFactor().map((v) => v * 0.55));
await doc.transform(
  dedup(),
  weld(),
  // Only the dense carvings and handles: the door body, frame and room keep every edge.
  (d) => {
    for (const mesh of d.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const n = (prim.getIndices()?.getCount() ?? 0) / 3;
        if (n > 4000) {
          simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: Number(ratio), error: Number(error), lockBorder: true });
          recomputeNormals(prim);
        }
      }
    }
  },
  resample(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [Number(maxTex), Number(maxTex)], quality: 90, slots: /normal/ }),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [Number(maxTex), Number(maxTex)], quality: 80, slots: /^(?!normal)/ }),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
console.log("unique triangles after:", tris());
console.log("textures after:", root.listTextures().map((t) => `${t.getName()} ${t.getSize()?.join("x")} ${(t.getImage().byteLength / 1024).toFixed(0)}KB`).join(" | "));
await io.write(out, doc);
