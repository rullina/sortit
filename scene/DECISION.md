# Engine decision · provisional

**Three.js, used directly.** Made on 27 Dec 2026 while the owner asked for uninterrupted independent work. The owner has not confirmed it. W04-01 asks for that confirmation. Work continues on Three.js by the coordinator's reversible decision, which is not the owner's consent.

Why it was enough to continue: the study and `packing/` already use Three.js, the room is generated from data and needs no editor, one vendored file keeps the site free of a build and a server, and the soft evening light is our own accumulation pass that works on plain render targets.

What we had to build ourselves: camera fitting between panels, picking, furniture drafts, routes, soft shadows, context recovery.

Alternatives not measured: Babylon.js (more built in, larger), PlayCanvas (strongest with its hosted editor). No comparison test was run, so nothing here claims Three.js is faster.

Changing later costs `scene/` and `packing/view.js`. The log, the views and the plan code hold no engine objects.

Reopen the choice if the owner's computer stays below 30 frames per second after the automatic resolution drop, if authored Blender rooms replace generated ones, or if physics becomes a daily tool.
