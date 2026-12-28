# ELARION Phase 1: World Foundation

## Engine
| Option | For | Against |
|---|---|---|
| **Godot 4.8 (chosen)** | Free (MIT), small APKs, Android editor, plain-text project files, Mobile renderer | No built-in open-world streaming or terrain: we own that code |
| Unity 6 | Mature mobile tooling, terrain, Addressables | Licence terms; built-in terrain does not suit a world this size |
| Unreal 5 | World Partition, best visuals | Heavy on phones, large builds, needs a strong PC |

Terrain technology: our own procedural quadtree (no terrain plugin). Start in GDScript; move `sample()` and
mesh building to a C++ GDExtension once profiling on a phone shows the cost.

## World coordinates
- 6,000 km (X) x 4,000 km (Z) = 24,000,000 km², ocean included. 1 unit = 1 m.
- Origin at the centre. +X east, +Z south, +Y up, sea level Y = 0.
- True positions are 64-bit floats. GPU positions are relative (floating origin), so there is no jitter far out.
- A node is (level, x, z); its size is 256 m x 2^level, its corner is (-3,000,000 + x*size, -2,000,000 + z*size).
- Note: the concept map's scale bar implies a world about 14,000 km wide, which contradicts 24,000,000 km².
  The stated area was used.

## Streaming and LOD
- 24 root nodes (1,048 km). A node splits into 4 when the camera is closer than 1.5 x its size, down to 256 m.
- Every node is a 32x32 grid (8 m spacing at the finest level) with a skirt that hides LOD cracks.
- A parent stays on screen until all 4 children are ready, so there are no holes.
- Built on background workers, nearest first. Least recently used nodes are freed above the cache cap.
- Trees and rocks exist in nodes of 1 km or less and are drawn within 700 m.

## Terrain
`sample(x, z)` is a pure function of the seed and `data/world.json`, so the heightmap is computed, not stored.
It combines: coastline polygon, warped region weights, one height recipe per region, border mountain ranges
with passes, rivers and lakes carved in, beaches, and ocean floor.

## Layout
    data/world.json        coast, regions, rivers, lakes, volcano (traced from the concept map)
    godot/                 Android project: main.tscn, scripts/, shaders/
    web/                   browser prototype: worldgen.js, mesher.js, app.js, elarion.html
    tools/                 make_world.py, build_web.py, preview.js, test_web.js
    docs/                  this file, heightmap.png, biomes.png

## Status
| Item | Web prototype | Godot project |
|---|---|---|
| Terrain, biomes, coasts, rivers, lakes | Tested | Written, never run |
| Streaming, LOD, unloading | Tested | Written, never run |
| Water | Stylised shader | Simpler shader |
| Ground materials (procedural) | Tested | Not ported |
| Branched trees, rocks (instanced, 2 detail levels) | Tested | Not ported |
| Floating islands | Visual only | Not ported |
| Caves / underground | Not built | Not built |
| Collision (beyond ground following) | Not built | Not built |
| Image textures, clouds, weather, shadows | Not built | Not built |
| Android performance | Not measured | Not measured |

Known limits: thin rivers look broken or vanish at distance; water can step at coarse LOD; detail changes pop.

## Next steps
1. Run the Godot project on a real phone; fix errors, record FPS and memory.
2. Geomorphing, river ribbon meshes, terrain textures.
3. Caves as separate hand-placed meshes (a heightmap cannot make overhangs).
4. Walkable floating islands, landmarks such as the Great Tree.

## Design decision needed: travel time
Crossing 6,000 km at a fast 8 m/s takes about 208 hours of non-stop running. Options: fast travel plus very fast
mounts or flight, or a much smaller playable scale that keeps the same map layout.
