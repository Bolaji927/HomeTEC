# Habitat DIY Center — Home TEC 3D Walkthrough

Interactive first-floor 3D walkthrough for the **Habitat for Humanity of Metro Louisville — Home TEC DIY Center** (Sheet A101 & Sheet A130).

## Files

- [`index.html`](index.html): the **standalone offline bundle**, built from `src/`. Double-click it to open in any modern browser, or host it with GitHub Pages. Don't edit it by hand.
- [`src/DIY-Center-Walkthrough.html`](src/DIY-Center-Walkthrough.html): page shell and styles. It opens directly from disk too, no server needed.
- [`src/js/`](src/js): the source.
  - `plan.js`, `logo.js`: floor-plan data and the Home TEC sign artwork
  - `kit.js`: modelling kit (rounded boxes, lathes, swept tubes, cushions, shells), procedural surfaces and the material palette
  - `radiance.js`: the baked light and reflections: mixes the layers in `light.js` for the chosen time of day and applies them to every surface, one reflection probe per room, soft sun shadows
  - `light.js`: the baked light itself, written by `tools/bake.mjs`. Don't edit it by hand
  - `render.js`: renderer, sky, mirrored floors, light shafts, ambient occlusion, bloom, exposure and tone mapping
  - `alley.js`: Columbia Street, the parking lot, neighbouring buildings, cars, poles and trees outside
  - `shell.js`: facade, walls, doors, stairs, lift, ceilings and signs
  - `furniture.js`: shared furniture, tools and plants
  - `public.js`, `offices.js`, `kitchen.js`, `workshop.js`, `storage.js`, `room102.js`, `room104.js`, `room105.js`: the rooms
  - `steam.js`: Steam Controller support (direct WebHID link, and button order for the Linux driver)
  - `app.js`: collision, controls, HUD, minimap, guided tour and the frame loop
- [`build.mjs`](build.mjs): run `node build.mjs` after changing anything in `src/` to rebuild `index.html`. No packages to install.

- [`tools/`](tools): `bake.mjs` and `bake.cpp`, the path tracer that computes the light in every room. Needed only after moving walls, furniture or lamps: run `node build.mjs`, then `node tools/bake.mjs`, then `node build.mjs` again. Needs Linux, g++ and Chromium, and takes about 15 minutes on a 16-thread processor.

Add `?post=0` to the address to turn off the screen effects on a slow computer. Touch devices skip them automatically, and a computer that cannot keep up drops mirrored floors, light shafts and contact shading by itself.

## Features

- **Transparent Title Screen**: Layered over the live 3D front entrance and exterior **Habitat for Humanity | Home TEC** sign, letting visitors choose **Guided Tour** or **Free Roam**.
- **16-Stop Guided Tour**: Zero-backtrack clockwise walkthrough covering the Lobby, Collaborative Room 101, Coffee Bar & original overhead skylight, Storage 107, IT/AV 107A, Restrooms 109–112, Warming Kitchen 113, Offices 115–120, Open Office 121, Classrooms 102–105, and Corridor 106 (8 s single-angle stops, 5 s multi-angle views, enlarged Pause/Resume control).
- **Realistic Lighting**: the light in every room is path-traced ahead of time, so it bounces between walls, floor and furniture the way real light does. On top of that come live sun shadows that soften with distance, sunbeams from the windows and the three Sheet A130 skylights, mirror-like polished floors, a reflection probe in every room, and exposure that settles like an eye when you walk from a dark room to a bright one.
- **Day, Golden Hour and Night**: the `Day` button (or `T`) changes the time of day, and `Lights on` (or `L`) switches the building's lamps off and on. **Empty room** and **Hide tables** have their own baked light.
- **Desktop, Mobile & Game Controller Support**:
  - **Desktop**: `W A S D` / arrow keys to walk, `Shift` to run, mouse drag or click-to-lock to look, click or `E` to open/close doors, `M` for 3D overview.
  - **Mobile**: Landscape orientation prompt with on-screen thumbstick, look-drag, Door, Run, Level, and collapsible floor-plan minimap.
  - **Gamepad**: Left stick / D-pad to walk, right stick to look, `A` to select / open doors / advance tour, `B` to pause or level view, `Start` to toggle Guided Tour, `RB` to change the time of day, right stick click for the lights.
  - **Steam Controller** (2026, wired, Bluetooth or puck): works without Steam. Press **Connect Steam Controller** on the title screen in Chrome or Edge and pick it from the list. On Linux with kernel 7.3 or newer you can instead hold the controller's Menu button (≡) for one second, which takes it out of mouse mode. Left stick walks, right stick or right trackpad looks, `A` or a right trackpad click opens doors, `B` levels the view, `Y` toggles the overview, grips, left bumper or triggers run, right bumper changes the time of day, right stick click switches the lights, Menu toggles the tour.
