# Apartment at dusk

Open [index.html](index.html) in a desktop browser with JavaScript, WebGL 2 and float color targets. Keep this folder together. The comparison runs from local files. It needs no server, account, installation or network. Allow both engines to finish preparing their shaders.

**Try the same three checks in both panes.**

1. Press **1** for Apartment. Toggle **L** between One and None. Look for warmth in the studio, then use **2** to inspect it. One sets the studio to 1.15 and the other five rooms to 0.16. None sets all six to 0.16. The footer reports relative room levels. Going from None to One leaves the five other lamps unchanged but raises the source sky and moon intensities by 2.27% each (0.38192 → 0.39060 and 0.8008 → 0.8190). Expect a small global change as well as local light spill. A pale surface in another room can still look brighter.
2. Press **3** for G01 on shelf. Tab to either canvas and press **Enter** at the marker. Both panes should identify the detachable head as `head`, on Shelf 03 (`s03`). Press **4** for Cabinet only. Check that the pin and previous hit disappear. The current location is Cabinet 01 (`cab`) with no point or shelf. The old head must remain hidden even after **1**, **2** or **L**.
3. Click either pane to compare both engines at that pixel. The first physical surface wins, including glass. A wall can give “Surface” without an ID. With a canvas focused, move the crosshair with arrow keys, hold **Shift** for a single pixel and press **Enter** or **Space** to inspect. **Esc** clears it. **3** restores the shelf observation. **R** or Reset restores the apartment, one task, the precise observation and no active pick.

If either renderer fails, both views become unavailable. Check the extracted files and graphics support, then use Reload viewer. Location and task controls remain usable after graphics failure if the scene loaded. Reload starts fresh. If opening a Markdown link downloads it, read the file in a text editor.

## What is being compared

A synthetic six-room Lantern snapshot drives two independent WebGL renderers. Both rebuild the same indexed surfaces from shared geometry. The original screenshots below are separate references. The host changes the camera, lighting and simulated G01 observation. Nothing is saved or checked off. This experiment omits free navigation, furniture editing, the trip log, packing, the product's flat plan and recovery of drafts. It cannot establish engine speed, application parity or a product engine decision.

| Feature | Three.js 0.160.1 | Babylon.js 9.40.0 |
|---|---|---|
| Geometry | Source hierarchy, transforms and material groups. Four additive sprites. | Same visible indexed geometry and transforms. Hidden geometry uses transform placeholders. Four camera-facing planes replace the sprites. |
| Materials and maps | Source standard, unlit and shadow materials. Canvas textures include the cloth height map. | Native PBR and unlit materials, plus a custom ground shadow catcher. Same 20 canvas inputs. Cloth height becomes a tangent normal map. |
| Environment and color | Prefiltered reflections from three panels. Linear half-float blending, Lantern ACES fit, exposure 1.21, saturation 1.06, sRGB and dither. Up to four supported samples. | Uniform ambient estimate from the same panels, without prefiltered reflections. Per-material ACES at 1.21 / 0.8 before blending. The clear background goes straight to sRGB without tone mapping. Native antialiasing requested. |
| Room light | Point falloff exponent 2.25. The selection light and dome stay off. | glTF inverse-square falloff, hemisphere intensity divided by π. Inactive lights omitted. |
| Shadows | PCFSoft on the moon and six point lights. | Medium PCF on the moon, Poisson sampling on six point-light cubes. Ground catcher uses the moon alone. |
| Perspective | PerspectiveCamera uses the recorded quaternion. | FreeCamera uses the recorded position and target. |
| Picking | Raycaster with adjusted near and far distances. | Native picking ray with face filtering and strict triangle bounds (ray epsilon 0). |

**What a pick means.** Each pane reports one primary ID. A cabinet hit identifies the furniture (`cabinet`). Lantern also returns the room and nearest place for a furniture hit. That extra place describes the clicked geometry. It cannot establish G01's shelf when only the cabinet (`cab`) is known. The paired viewer omits this extra metadata.

Aim inside a surface for a stable comparison. In CPU tests the engines agreed on the primary result for 10,006 probes excluding exact projected vertices, though five ordered hit lists differed. At exact vertices they disagreed on 142 of 3,580 probes. Tiny rounding differences can put a ray on opposite sides of an edge. These selected probes include repeated states and cannot predict a user error rate.

The host gives both cameras four fixed views, square buffers at one pixel per CSS pixel, the same vertical field of view and clip limits. It draws the labels and crosshairs. Both adapters reuse shadow maps until visibility changes. The moon uses 2048 pixels and each cube face uses 512, reduced to 1024 and 256 on detected software renderers. There is no temporal accumulation. Compare reflections, dark corners, overlapping glass, glow, edges and cloth with these differences in mind. A missing map, mismatched ID at a stable target, stale G01 point or projected landmark drift over two CSS pixels invalidates that comparison.

## Source and checks

- [Source pins](provenance.json) trace the local branches and original captures. The synthetic export comes from Lantern `2155444`. It includes 44 furniture records, 41 item records, 567 nodes and 383 geometry records. Before camera culling, the precise overview has 341 enabled meshes including 11 transparent meshes, 144,510 mesh triangles and eight glow triangles. Some records have no visible model. Visibility includes inherited cutaways fixed at export, so changing a parent alone cannot reproduce a live cutaway.
- [Original Three room-light test](reference.png) comes from the earlier Lantern `fe28fcb`, before the stale-pin correction. The injected levels were 1.15 and 0.16. The product UI retained its own task indicators. [Original shelf](reference-exact.png) and [original cabinet](reference-coarse.png) show the corrected transition at `2155444`. All three are archived product captures on SwiftShader, 1440 × 900, DPR 1 and n=0. Their UI, viewport and framing differ from these square panes. They cannot establish pixel parity.
- [Scene hashes](fixture/manifest.json) cover the exported JSON, binary and procedural maps. [Engine manifest](vendor/manifest.json) records package origins, versions, changes and hashes. Three's ES exports use a classic namespace. The Babylon wrapper isolates storage in memory and omits the source map directive. See the [Three license](vendor/licenses/THREE-LICENSE.txt), [Babylon license](vendor/licenses/babylon-license.md) and [notice](vendor/licenses/babylon-NOTICE.md).
- For an optional integrity check, run `node verify.mjs` from this folder with Node 24. It checks [SHA256SUMS](SHA256SUMS), file links, script syntax, vendor and fixture hashes, decoded geometry, room levels and hidden head nodes. Checksums detect copying errors. They cannot authenticate a replacement folder. Graphics and interaction require separate browser checks. If an evidence folder is included, its README identifies the tested build, screenshots, reviewers and limits.
