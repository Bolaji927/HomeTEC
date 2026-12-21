# Habitat DIY Center — Home TEC 3D Walkthrough

Interactive first-floor 3D walkthrough for the **Habitat for Humanity of Metro Louisville — Home TEC DIY Center** (Sheet A101 & Sheet A130).

## Files

- [`index.html`](index.html): the **standalone offline bundle**, built from `src/`. Double-click it to open in any modern browser, or host it with GitHub Pages. Don't edit it by hand.
- [`src/DIY-Center-Walkthrough.html`](src/DIY-Center-Walkthrough.html): page shell and styles. It opens directly from disk too, no server needed.
- [`src/js/`](src/js): the source.
  - `plan.js`, `logo.js`: floor-plan data and the Home TEC sign artwork
  - `kit.js`: modelling kit (rounded boxes, lathes, swept tubes, cushions, shells), procedural surfaces and the material palette
  - `render.js`: renderer, daylight, reflections, ambient occlusion, bloom and tone mapping
  - `shell.js`: site, facade, walls, doors, stairs, lift, ceilings and signs
  - `furniture.js`: shared furniture, tools and plants
  - `public.js`, `offices.js`, `kitchen.js`, `workshop.js`, `storage.js`, `room102.js`, `room104.js`, `room105.js`: the rooms
  - `steam.js`: Steam Controller support (direct WebHID link, and button order for the Linux driver)
  - `app.js`: collision, controls, HUD, minimap, guided tour and the frame loop
- [`build.mjs`](build.mjs): run `node build.mjs` after changing anything in `src/` to rebuild `index.html`. No packages to install.

Add `?post=0` to the address to turn off ambient occlusion and bloom on a slow computer. Touch devices skip them automatically.

## Features

- **Transparent Title Screen**: Layered over the live 3D front entrance and exterior **Habitat for Humanity | Home TEC** sign, letting visitors choose **Guided Tour** or **Free Roam**.
- **16-Stop Guided Tour**: Zero-backtrack clockwise walkthrough covering the Lobby, Collaborative Room 101, Coffee Bar & original overhead skylight, Storage 107, IT/AV 107A, Restrooms 109–112, Warming Kitchen 113, Offices 115–120, Open Office 121, Classrooms 102–105, and Corridor 106 (8 s single-angle stops, 5 s multi-angle views, enlarged Pause/Resume control).
- **Sheet A130 Skylights & Realistic Lighting**: Three original roof skylights with daylight pools, soft shadows, and warm interior architectural lighting.
- **Desktop, Mobile & Game Controller Support**:
  - **Desktop**: `W A S D` / arrow keys to walk, `Shift` to run, mouse drag or click-to-lock to look, click or `E` to open/close doors, `M` for 3D overview.
  - **Mobile**: Landscape orientation prompt with on-screen thumbstick, look-drag, Door, Run, Level, and collapsible floor-plan minimap.
  - **Gamepad**: Left stick / D-pad to walk, right stick to look, `A` to select / open doors / advance tour, `B` to pause or level view, `Start` to toggle Guided Tour.
  - **Steam Controller** (2026, wired, Bluetooth or puck): works without Steam. Press **Connect Steam Controller** on the title screen in Chrome or Edge and pick it from the list. On Linux with kernel 7.3 or newer you can instead hold the controller's Menu button (≡) for one second, which takes it out of mouse mode. Left stick walks, right stick or right trackpad looks, `A` or a right trackpad click opens doors, `B` levels the view, `Y` toggles the overview, grips, bumper or triggers run, Menu toggles the tour.
