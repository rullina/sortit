# Lantern apartment export

Research only. Source commit 2155444f6d7597b64202627a297b8b1f1c65eeb1. No product edits, service, package install, private data or live app storage. Use Node 24 and Git from this checkout. Choose a dedicated output directory outside the repository. The first command replaces the three generated files.

    node research/11r/export/export.mjs ../fixture
    node research/11r/export/export.mjs ../fixture --check
    node research/11r/export/verify.mjs ../fixture

The export runs scene/viewer.js, scene/layouts/demo.json and the projected web/demo.js inventory in memory at a fixed synthetic seed time. Scene rendering, PMREM, canvas painting and DOM are stubbed. The source's camera, geometry, transforms, generated item layout and light updates run in Three.js 0.160.1. Keep scene/vendor/THREE-LICENSE.txt with Three distributions. Generated maps.js contains the source's original procedural painters, pool gradient and replayable contact shading commands. Both engines can consume identical canvases. The fixture includes environment plane settings for reproducing reflections, without a precomputed reflection texture.

Verify compares decoded geometry, visibility, source camera poses and light states, checks G01 and cabinet ray hits, and compares canvas commands with simulated pixel buffers. It prints SHA-256 checksums. Rendering, color conversions, live interactions, item moves, selection effects, shadow quality and browser support remain separate tests. A coarse pose only represents the synthetic observation known to cabinet. It must hide the head model and clear any exact selection point. Neither camera movement nor light level confirms an inventory fact.

# 11R common scene v1
fixture/scene.json, scene.bin (ArrayBuffer), maps.js (classic script exports window.buildMaps() returning canvas[]). Right handed metres Y up. Arrays indexed from zero. RGB linear, positions XYZ, quaternion XYZW, angles degrees for FOV. JSON root fields

- version 1, source full SHA, rooms [{id,rects,tag,power}], furniture [{id,type,place?,at,rot?,shelves?}], items [{id,place,look,point,foot}] (world arrays or null). head = G01, s03. Coarse removes head point and all meshes tagged item head.
- nodes in preorder [{parent, type, position, quaternion, scale, visible, matrix, world, renderOrder, castShadow, receiveShadow, item?, place?, furniture?, room?, geometry?, material?}]. parent -1 for root. matrix local, world absolute, both column major. visible effective incl ancestors for overview. Mesh and Sprite type use numeric material index. Mesh uses numeric geometry index. Sprite has no geometry. Other nodes hold transforms only.
- geometries [{position,normal,uv,index}] each field [byteOffset,elementCount] into scene.bin. Float32Array for position normal uv, Uint32Array for index. Always indexed. Mesh per material.
- materials [{type,name,color,emissive,emissiveIntensity,roughness,metalness,opacity,transparent,depthTest,depthWrite,side,blending,envMapIntensity,map?,bumpMap?,bumpScale?}] source Three names/enums. map and bumpMap optional numeric indices into maps [{colorSpace,repeat,offset,wrapS,wrapT,flipY,generateMipmaps}] and buildMaps() canvases. Base fields for zero. For one apply materials[i].one partial override if present (opacity or emissiveIntensity).
- lights [{type,color,groundColor?,position,target?,distance?,decay?,intensity,one,room?,castShadow}] where intensity numeric zero state, one numeric one state. levels {one:{studio:1.15,...},zero:{studio:0.16,...}}. background linear RGB.
- cameras {overview,exact,coarse,studio} each {position,target,quaternion,fov,aspect,near,far,projection}. 1:1 viewport, no inset, vertical FOV. Preserve vertical FOV at other aspects, adapt to fit if desired. exact and coarse from real viewer head focus at shelf vs cabinet. Use overview visibility plus the pose overrides. cabinet world AABB in cabinet {min,max}.

## Final export details
- Additional fields include places [{id,type,parent?,point}], item.room, room.point, material.emissiveMap (skyline and display), maps[].name and dimensions, lights[].shadow {mapSize,bias,normalBias,radius,camera}, environment {background,sigma,planes}. Point light shadow.camera.far is the initial Three value. The light distance limits the runtime shadow projection.
- cameras[pose].overrides is a dictionary of node index to partial node overrides. Only cameras.coarse.overrides is nonempty. Hide nodes 406–411, exactly item=head. Neither cutaway nor other items move. Cabinet bounds world min/max. Exact G01 hit aim halfway between point and foot. Current coarse state must use place=cab, no item mesh, no point, no shelf.
- Static 1:1 poses, desktop shadow settings, original no-jitter lights, no active selection beam or selection spotlight. 341 visible meshes + 4 glows, 144510 mesh triangles + 8 glow triangles. 44 furnishings, 41 visible. 38 of 41 items have models. c04, screws and aa inside k07 have no precise point.
