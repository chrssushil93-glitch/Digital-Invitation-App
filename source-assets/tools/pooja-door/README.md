# Rebuilding the pooja door

`public/models/pooja-door/PoojaDoor.glb` is made from `source-assets/models/PoojaDoor.blend` in two steps.

1. **Export** with Blender 5.3 (or `pip install bpy==5.3.0` on Python 3.13):

   ```bash
   python -I export.py -- ../../models/PoojaDoor.blend /tmp/PoojaDoor_raw.glb
   ```

   Exports every mesh (door, frame, walls, floor, the room behind and the diya) and the opening clips. Cameras and lights are left out because the site sets up its own. The floor's marble mapping (object coordinates × 0.6) is baked into UVs, since glTF cannot express it.

2. **Shrink for phones** (Node 18+, after `npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp` in a scratch folder):

   ```bash
   node optimize.mjs /tmp/PoojaDoor_raw.glb ../../../public/models/pooja-door/PoojaDoor.glb 0.12 0.001 1024
   ```

   Simplifies only the dense carvings and handles (to about 12% of their triangles) and rebuilds their normals. It also turns the textures into WebP (at most 1024 px) and compresses the meshes with meshopt. 11.6 MB becomes 1.5 MB.

The site swings the nodes `Door_Left` and `Door_Right` about their own origins (`components/DoorReveal.tsx`), so keep those names and keep each origin on its hinge. The site's camera copies `Cam_Front_9x16`, and its lights follow the file's render set.
