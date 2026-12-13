# Cosmodyn inspection models

![The generational ship above Proxima b](PRX-01-drive.jpg)

These are WebGL captures of the production app in Chrome. Each image crops the inspection area to keep the HUD out of the frame. The transport and shuttle each have their own light map and appear in their host assembly. Zoomed views show the [rotating habitat](PRX-01-detail.jpg), [transport frame](STN-03-detail.jpg) and [expedition base airlock](JOV-01-detail.jpg).

| Asset | Inspection view | Near triangles | Meshes | Added hardware |
| --- | --- | ---: | ---: | --- |
| PRX-01 | [Generational ship](PRX-01.jpg) | 129,508 | 3 | Drum skins, window frames, radiator plumbing, engine ribs |
| STN-01 | [Axios lab](STN-01.jpg) | 50,800 | 2 | Pressure locks, covers, service lines, canopy rails |
| STN-02 | [Arikona resort](STN-02.jpg) | 47,492 | 2 | Mullions, bridge conduits, tower equipment |
| STN-03 | [Cosmodyn yard](STN-03.jpg) | 36,296 | 1 | Hydraulic cylinders, torch heads, cable loops |
| STN-03A | [Transport in drydock](STN-03.jpg) | 27,600 | 1 | Cargo bays, stringers, temporary skins and rib fasteners |
| LNA-01 | [Orion relay](LNA-01.jpg) | 19,628 | 3 | Dish tension rings, coaxial lines, wing hinges |
| LNA-02 | [Tianmen hub](LNA-02.jpg) | 36,804 | 1 | Berth locks, external panels, concourse lighting |
| LNA-02A | [Docked shuttle](LNA-02.jpg) | 16,140 | 1 | Window shades, door hardware and heat return pipes |
| LNA-03 | [Radken mines](LNA-03.jpg) | 26,316 | 1 | Hoists, processing vents, transfer pipes and walkways |
| JOV-01 | [Aristotle base](JOV-01.jpg) | 23,548 | 2 | Hydraulic legs, pressure door, sample drill carriage |
| JOV-02 | [Juno probe](JOV-02.jpg) | 19,292 | 2 | Wrapped instrument packs, telescope baffles and boom harness |

The 433,424 triangles and 19 meshes cover one copy of each near glTF. The app draws the selected assembly in isolation. Runtime fittings, particles, shadows and postprocessing add separate work. Both LODs share the base colour, normal, ORM and emission maps. The eleven near assets and their individual light maps total 17.54 MiB on disk, excluding shared maps. Desktop preloading trades initial load time for smoother transitions.

All 22 web glTF files passed glTF Validator with zero errors and warnings. Both LODs use the same station IDs, attachment axes and docking transforms. Sculta checked 12,999 closed components before the near meshes were batched. The existing 65,440 distant triangles and their buffers are unchanged.

## Lighting

The primary UV set uses the existing 4 × 4 material atlas. The second UV set addresses an individual linear-data texture per model. Red stores contact visibility sampled with 48 hemisphere rays. Green and blue store square-root encoded work light and cabin illumination. The top-left strip carries the registration stencil. A neutral region lets small fasteners use their vertex occlusion. The sun and rotating shadows stay dynamic. The renderer reuses a shadow map during camera motion when the visible casters, their transforms and the light projection stay fixed.

The hull shader samples the reflected parent planet from its existing colour map, filtered by surface roughness. This approximates reflections of the planetary disc. It does not trace other ships, the station itself or clouds. The shipyard arc shares its position and power with the light on the transport hull. Occupied docking collars omit approach lights.

## Frame timing

The app prepares the full HDR and lens passes during loading. It keeps the final output at up to 2× device density and budgets the HDR scene separately at up to 3,317,760 pixels. Sustained missed refreshes on a high-refresh display step down the scene resolution. Several seconds of stable frames allow it to recover. The DOM stays at display resolution.

The [benchmark](../../../scripts/benchmark-fleet.py) samples consecutive foreground `requestAnimationFrame` timestamps. It includes launch effects, sector changes and the camera controls at every site. Network transfer, asset decoding and loading-screen preparation precede the first displayed frame. This measures browser animation cadence on the tested machine. It cannot certify physical display scanout or guarantee performance on other hardware.

### Recorded results on Apple M5

Chrome 158 running the production build. The original display runs used a 120 Hz display. The benchmark now runs headlessly by default.

- [1440 × 900 at 2×](retina.txt) produced 8,475 intervals with a maximum of 9.40 ms. The HDR buffer started at 2304 × 1440.
- [1920 × 1080 at 1×](1080p.txt) produced 8,482 intervals. One reached 16.40 ms on first selection of PRX-01. The other 8,481 met the target.
- [Headless Chrome at 1080p](headless.txt) ran at the virtual display's 60 Hz cadence. The [uncapped run](uncapped.txt) measured browser throughput, with three over-budget intervals in 50,890, including a 213.60 ms startup interval. Uncapped callbacks do not represent physical display refreshes.

The strict 90 FPS requirement remains unverified across all conditions.

## Rebuilding the near assets

The app uses the checked-in web assets. For an optional rebuild, use a fresh checkout with the root dependencies installed, Sculta 0.4.6, Node 22 and Python 3.13 with NumPy, SciPy, Pillow and embreex. The stencil uses Menlo or DejaVu Sans Mono. The commands below replace the generated near assets, standalone models, source exports and metrics in that checkout. They reuse the existing material atlas and leave the distant assets unchanged.

```sh
cd space_object_assets
mkdir -p source models review
npm ci --prefix tools
cache="$(mktemp -d)"
python3 tools/build.py --lod high --cache "$cache"
node tools/pack.mjs "$cache"
node tools/verify.mjs
```
