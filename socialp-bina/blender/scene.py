"""Soci Alp Media binası - hayali Dubai mahallesi, öğlen.
Çalıştır: python scene.py [cikti.png] [genislik] [ornek]
Kamera binanın tam karşısında, göz hizasında. Kare, foto modeline
1. görsel (yerleşim kilidi) olarak verilir.
"""
import bpy, math, sys, random

OUT = sys.argv[1] if len(sys.argv) > 1 else "hero_3d.png"
SHOT = sys.argv[4] if len(sys.argv) > 4 else "hero"  # hero | facade
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1600
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 64
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, rgb, rough=0.6, metal=0.0, trans=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if trans:
        b.inputs["Transmission Weight"].default_value = trans
    return m

PLASTER = mat("plaster", (0.86, 0.83, 0.78), 0.8)
BLACK = mat("black", (0.02, 0.02, 0.022), 0.45)
GLASS = mat("glass", (0.25, 0.32, 0.36), 0.05, 0.0)
BRONZE = mat("bronze", (0.30, 0.20, 0.12), 0.35, 0.8)
WOOD = mat("wood", (0.30, 0.18, 0.10), 0.5)
ROAD = mat("asphalt", (0.10, 0.10, 0.11), 0.9)
PAVE = mat("paving", (0.72, 0.68, 0.60), 0.85)
GRASS = mat("grass", (0.20, 0.38, 0.10), 0.95)
SAND = mat("sand", (0.80, 0.68, 0.50), 0.95)
TRUNK = mat("trunk", (0.35, 0.27, 0.18), 0.9)
LEAF = mat("leaf", (0.12, 0.30, 0.08), 0.8)
NEIGH = [mat("n1", (0.92, 0.90, 0.86), 0.8), mat("n2", (0.82, 0.74, 0.62), 0.8),
         mat("n3", (0.95, 0.94, 0.92), 0.8)]

def box(name, loc, size, m):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    o.data.materials.append(m)
    return o

# --- Zemin: yol, kaldırım, arsalar ---
box("ground", (0, 0, -0.05), (400, 400, 0.1), SAND)
box("road", (0, -19, 0.0), (400, 10, 0.02), ROAD)
box("walk_far", (0, -12.7, 0.08), (400, 2.6, 0.16), PAVE)
box("walk_near", (0, -25.3, 0.08), (400, 2.6, 0.16), PAVE)
box("near_side", (0, -45, 0.02), (400, 38, 0.04), PAVE)
for x in (-23, 42):            # iki boş otlak arsa
    box(f"grass_{x}", (x, 6, 0.03), (16, 22, 0.06), GRASS)
box("front_lawn", (0, -7.2, 0.03), (40, 8.4, 0.06), GRASS)
box("path", (0, -7.2, 0.05), (3, 8.4, 0.06), PAVE)

# --- Ana bina: 3 kat, 24m x 14m, kat yüksekliği 3.6m ---
BW, BD, FH = 24.0, 14.0, 3.6
by = 4.0  # bina merkezi y
for f in range(3):
    z0 = f * FH
    m = BLACK if f == 2 else PLASTER
    box(f"floor{f}", (0, by, z0 + FH / 2), (BW, BD, FH), m)
    box(f"slab{f}", (0, by - 0.25, z0 + FH), (BW + 0.6, BD + 0.5, 0.3), PLASTER if f < 2 else BLACK)
    if f < 2:
        # pencereler: cephede 4 büyük cam
        for i, x in enumerate((-8.4, -3.2, 3.2, 8.4)):
            box(f"win{f}{i}", (x, by - BD / 2 - 0.02, z0 + 1.9), (4.2, 0.1, 2.6), GLASS)
            box(f"frame{f}{i}", (x, by - BD / 2 - 0.05, z0 + 1.9), (4.3, 0.04, 0.08), BRONZE)
        # balkon + cam korkuluk
        box(f"balc{f}", (0, by - BD / 2 - 0.9, z0 + 0.15 + (FH if f else 0) * 0), (BW - 2, 1.8, 0.2), PLASTER) if f == 1 else None
        if f == 1:
            box("rail", (0, by - BD / 2 - 1.78, z0 + 0.7), (BW - 2, 0.04, 1.1), GLASS)
# üst kat: tabela bandı (boş) + koyu cam şerit
box("sign_band", (0, by - BD / 2 - 0.08, 2 * FH + 2.4), (16, 0.12, 1.4), BLACK)
box("top_glass", (0, by - BD / 2 - 0.03, 2 * FH + 1.0), (20, 0.06, 1.2), GLASS)
box("parapet", (0, by, 3 * FH + 0.5), (BW + 0.6, BD + 0.5, 0.7), BLACK)
# giriş kapısı
box("door", (0, by - BD / 2 - 0.05, 1.3), (2.2, 0.1, 2.6), WOOD)
box("canopy", (0, by - BD / 2 - 1.0, 3.0), (5, 2, 0.15), PLASTER)

# --- Komşu binalar ---
for x, w, h, d, k in [(-42, 18, 7.5, 14, 0), (-62, 14, 4.2, 12, 1), (24, 11, 7.2, 14, 2),
                      (60, 18, 4.2, 12, 0), (-82, 20, 8, 15, 2), (82, 20, 7.5, 14, 1),
                      (-8, 30, 5, 10, 1)]:
    yy = 22 if x == -8 else 6
    box(f"nb{x}", (x, yy, h / 2), (w, d, h), NEIGH[k])
    box(f"nbp{x}", (x, yy, h + 0.3), (w + 0.3, d + 0.3, 0.6), NEIGH[k])
# karşı sıra (kameranın arkası değil, uzakta sol/sağ)
for x in range(-140, 160, 28):
    if abs(x) < 110:
        continue
    box(f"far{x}", (x, 30, 4), (16, 12, 8), NEIGH[x % 3])

# --- Palmiye ve ağaçlar ---
def palm(x, y, h):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.22, depth=h, location=(x, y, h / 2))
    bpy.context.object.data.materials.append(TRUNK)
    for i in range(9):
        a = i / 9 * math.tau
        bpy.ops.mesh.primitive_cube_add(location=(x + math.cos(a) * 1.6, y + math.sin(a) * 1.6, h - 0.3))
        o = bpy.context.object
        o.scale = (1.7, 0.35, 0.04)
        o.rotation_euler = (0, -0.45, a)
        o.data.materials.append(LEAF)

def ficus(x, y):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.18, depth=2.2, location=(x, y, 1.1))
    bpy.context.object.data.materials.append(TRUNK)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1.8, location=(x, y, 3.4))
    bpy.context.object.data.materials.append(LEAF)

for x in (-15, 15):
    palm(x, -9.5, 8)
for x in (-40, -27, 30, 46, 66, -62):
    palm(x, -11.5, random.uniform(6.5, 9))
for x in (-21, 21):
    ficus(x, -11.8)

# --- Işık: öğlen güneşi, açık gök ---
bpy.ops.object.light_add(type="SUN", location=(0, 0, 50))
sun = bpy.context.object
sun.data.energy = 5.5
sun.data.angle = math.radians(0.6)
sun.rotation_euler = (math.radians(28), 0, math.radians(-22))
world = bpy.data.worlds.new("sky")
sc.world = world
world.use_nodes = True
nt = world.node_tree
sky = nt.nodes.new("ShaderNodeTexSky")
try:
    sky.sky_type = "NISHITA"
    sky.sun_elevation = math.radians(70)
    sky.sun_rotation = math.radians(160)
    sky.sun_disc = False
    sky.air_density = 1.4
    sky.dust_density = 2.0
except Exception:
    pass
nt.links.new(sky.outputs[0], nt.nodes["Background"].inputs[0])
nt.nodes["Background"].inputs[1].default_value = 0.25

# --- Kamera: karşı kaldırımdan, göz hizası, 35mm ---
bpy.ops.object.camera_add(location=(0, -26.2, 1.65), rotation=(math.radians(90), 0, 0))
cam = bpy.context.object
cam.data.lens = 15
cam.data.shift_y = 0.12
if SHOT == "facade":  # kaldırımdan, binaya yakın, 3 kat kadrajı dolduruyor
    cam.location = (0, -15.5, 1.7)
    cam.rotation_euler = (math.radians(90), 0, 0)
    cam.data.lens = 16
    cam.data.shift_y = 0.22
sc.camera = cam

sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.view_settings.view_transform = "AgX"
sc.view_settings.exposure = -0.8
sc.render.resolution_x = W
sc.render.resolution_y = int(W * 9 / 16)
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("RENDERED", OUT)
