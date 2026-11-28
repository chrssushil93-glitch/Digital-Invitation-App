"""Exports source-assets/models/PoojaDoor.blend to a raw GLB. See README.md next to this file.

Usage (Blender 5.3, or `pip install bpy==5.3.0` on Python 3.13):
    python -I export.py -- PoojaDoor.blend PoojaDoor_raw.glb
"""
import bpy, sys
args = sys.argv[sys.argv.index("--")+1:]
blend, out = args[0], args[1]
bpy.ops.wm.open_mainfile(filepath=blend)
bpy.ops.object.select_all(action="DESELECT")
# Every mesh: the door, frame, walls, floor, the room behind and the diya. Cameras and lights stay out;
# the site sets up its own.
keep = [o for o in bpy.data.objects if o.type in ("MESH", "EMPTY")]
for o in keep:
    o.hide_set(False)
    o.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects["PoojaDoor"]
bpy.context.scene.frame_set(0)
# The floor's marble is mapped by object coordinates x 0.6 in the file, which glTF cannot express:
# bake that mapping into a UV map and drop the mapping nodes.
fl = bpy.data.objects["Floor"]
me = fl.data
uv = me.uv_layers.new(name="Marble")
for poly in me.polygons:
    for li in poly.loop_indices:
        co = me.vertices[me.loops[li].vertex_index].co
        uv.data[li].uv = (co.x * 0.6, co.y * 0.6)
for other in [u for u in me.uv_layers if u.name != "Marble"]:
    me.uv_layers.remove(other)
mat = bpy.data.materials["Floor_Marble"]
nt = mat.node_tree
for n in [n for n in nt.nodes if n.type in ("MAPPING", "TEX_COORD")]:
    nt.nodes.remove(n)
res = bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    use_selection=True,
    export_cameras=False,
    export_lights=False,
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_tangents=False,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_force_sampling=True,
    export_frame_step=2,
    export_extras=False,
)
print("export:", res, "objects:", len(keep))
