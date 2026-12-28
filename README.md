# Habitat DIY Center — Home TEC 3D Walkthrough

Interactive first-floor 3D walkthrough for the **Habitat for Humanity of Metro Louisville — Home TEC DIY Center** (Sheet A101 & Sheet A130).

## Files

- [`index.html`](index.html): the **standalone offline bundle**. Double-click it to open in Chrome, Edge, Firefox or Safari (2024 or newer), or host it with GitHub Pages. Don't edit it by hand.
- [`film/`](film): the 76-second film of the building in two sizes, and a short clip of its first 3 seconds for the corner of the home screen. Keep this folder next to `index.html`; without it the film leaves the home screen and everything else still works.
- `Dockerfile`, `Caddyfile`: a small web server for hosting the page, used by Railway. It sends the page in parts (`node build.mjs web`), so it opens after about 12 MB instead of 60; the sharper pictures follow while people look around.
- [`src/`](src): the web page.
  - `DIY-Center-Walkthrough.html`: page shell and styles
  - `js/plan.js`: floor-plan data
  - `js/world.js`: unpacks the building that Blender made and puts it on the stage
  - `js/radiance.js`: applies the baked light and reflections for the chosen time of day, one reflection probe per room, soft sun shadows
  - `js/render.js`: renderer, sky, mirrored floors, light shafts, contact shading, bloom, exposure and film response (AgX, the same as Blender)
  - `js/steam.js`: Steam Controller support (direct WebHID link, and button order for the Linux driver)
  - `js/bar.js`: the toolbar across the top and its menus
  - `js/units.js`: draws the folding tables and chairs, and folds them
  - `js/people.js`: draws the people in their poses
  - `js/props.js`: everything that can be moved: planning crates, furniture and people, table snapping, chair nesting and who sits where
  - `js/layouts.js`: saved layouts and their codes
  - `js/present.js`: the presentation. Its steps, words and views are the list at the top
  - `js/sponsors.js`: the sponsor signs. Their sample names and places are the list at the top
  - `js/boot.js`: keeps the home screen usable while the building loads
  - `js/film.js`: the film in the corner of the home screen, which fills the screen when it is clicked
  - `js/show.js`: the rotating pictures behind the title screen
  - `js/app.js`: collision, controls, HUD, minimap, guided tour and the frame loop
  - `data/hometec.bin`: the finished building (shapes, surfaces and light), written by Blender
  - `data/small.bin`: half-size copies of the building's pictures for a quick start, written by `blender/small.py`
  - `data/people.bin`: the finished people (shapes, poses, pictures), written by `blender/people_pack.py`
  - `data/home/`: the title screen pictures, rendered in Blender
- [`build.mjs`](build.mjs): run `node build.mjs` after changing the web page to rebuild `index.html`. No packages to install.
- [`blender/`](blender): how the building is made. `blender/make.sh` runs every step in order:
  1. `polyhaven.mjs` downloads the scanned models and materials, `1_export.mjs` reads the layout from `blueprint/`
  2. `0_models.py` makes the furniture, plants and tools, `2_textures.py` the surfaces. `folding.py` holds the folding table and the nesting chair
  3. `3_build.py` puts the building together as `blender/work/hometec.blend`, which you can open and look around in Blender. `replace.py` says which model stands where
  4. `4_light.py` and `4_volume.py` work out the light in every room with Cycles, Blender's renderer, and a small light tracer
  5. `5_finish_light.py` and `6_export.py` clean it and pack it for the web
  6. `home.py` renders the title screen pictures. Camera positions are at the top of the file; `blender/make.sh 7` renders them again
  - `still.py` renders single high-quality pictures
  - The people are made apart from the building: `people_list.py` says who they are and what they wear, `people.py` makes them in every pose, `people_scene.py` takes their portraits and `people_pack.py` packs them. This needs the MPFB add-on for Blender and [MakeHuman's asset packs](https://static.makehumancommunity.org/assets/assetpacks.html); the first lines of `people.py` say how to run it. Only needed to change someone
- [`blueprint/`](blueprint): the layout. Every wall, counter, shelf and piece of furniture is placed here in code, so this is where to move things. Run `blender/make.sh 1` afterwards. If only a few rooms changed, set `ONLY` to their rectangle in feet to light just those again; `make.sh` shows an example.


`make.sh` needs Linux, Blender 5.3, node, g++, ffmpeg and Chromium, and takes two to three hours on a desktop graphics card. It is only needed after changing the building itself.

Add `?post=0` to the address to turn off the screen effects on a slow computer. Touch devices skip them automatically, and a computer that cannot keep up drops mirrored floors, light shafts and contact shading by itself.

Scanned models and materials are from [Poly Haven](https://polyhaven.com) (CC0, free for any use). The people were made with the MPFB add-on for Blender from MakeHuman bodies, clothes and hair. Some of the clothes and hair are under a Creative Commons Attribution licence; [`blender/PEOPLE-CREDITS.md`](blender/PEOPLE-CREDITS.md) names who made them.

## Features

- **Title Screen**: nineteen path-traced pictures of the building and the people in it, inside and out, on a sunny day and at night with the lights on, change every few seconds while visitors choose **Guided Tour** or **Free Roam**. The dots, the pause button, the left and right arrow keys, and L1 and R1 on a controller control them.
- **18-Stop Guided Tour**: Zero-backtrack clockwise walkthrough covering the Lobby, Collaborative Room 101, Coffee Bar & original overhead skylight, Storage 107, IT/AV 107A, Restrooms 109–112, Warming Kitchen 113, Offices 115–120, Open Office 121, Classrooms 102–105, and Corridor 106 (8 s single-angle stops, 5 s multi-angle views, enlarged Pause/Resume control).
- **Presentation**: **Presentation** on the title screen, **Present** in the toolbar or `P` steps through the plan for a meeting: classes in 104 and 105, the big bench, the Collaborative Room full and cleared, everything put away in Storage 107, the offices, sponsors and what to agree on. `→`, `Space`, a click or a slide clicker goes on and `←` goes back; on a controller `A` and `B`. Move, drag or press `P` to look around from any step, and `P` again to return. `Esc` ends it and puts your own layout back. On a Steam Controller the lower left back button (L5) starts it, steps out and returns.
- **Sponsor Preview**: `G`, the **Sponsors** menu or the lower right back button of a Steam Controller (R5) shows sample sponsor names on classrooms 102 to 105, the siding wall, the electrical wall crate, beside the main TV and under the slogan in the lobby. Type other names in the menu to try them; they stay in that browser.
- **Toolbar**: a bar across the top holds every setting: Start menu, Guided tour, Rooms, Furniture, People, Props, Layouts, Light, View and Overview. `B` or the small arrow at its right end hides it and brings it back. `Start` on a controller opens it; the d-pad moves, `A` chooses, `B` closes.
- **Folding Tables and Nesting Chairs**: every table is 54 x 27 in., 29 1/2 in. high, on locking wheels, with two rolling chairs. Two depths make one length, so tables line up in any direction. Click a table or chair (or press `A`) and choose **Move**, **Fold** or **Hide**. `X` folds or opens the table in front of you, also while you carry it. With **Snapping** on (Furniture menu), tables link edge to edge, a short side links to either half of a long side, folded tables nest, and chairs flip up their seats and nest into a stack. Click any chair in a stack to take it out. Tables and chairs each have their own switch. Classroom 105 uses four of the same tables pushed together.
- **People**: fifteen visitors aged 18 to 72, four teachers in blue Habitat shirts and the Program Director. One teacher stands in the Collaborative Room from the start; everyone else comes when you ask:
  - Click an empty chair and choose **Seat someone**, or point at it and press `X`. Point at a person and press `X` to change the pose: standing, pointing or hands on the table; sitting, pointing or hands on the table. That is `X` on a controller too.
  - Click a person and choose **Move** to carry them. Near a free chair they sit down; anywhere else they stand. **Swap** (`N`, `L1` on a controller) puts someone else in the same place. When a chair moves, whoever sits in it comes along.
  - Click the chair behind the desk in office 115 and the Program Director sits down to work, with a pose of her own.
  - The **People** menu has everyone's portrait: click one to bring that person here or send them away. **Seat a class in this room** fills the chairs and puts a teacher in front. Saved layouts and share codes remember who is where.
- **Layouts**: arrange the space, then save it under a name in the Layouts menu, for the whole building or only the room you are in. Each layout gets a short code (`TEC-4K7P`) that opens it again in the same browser, and **Share** copies a long code that opens it on any computer. *Class setup* puts everything back and *Stored away* folds and nests everything into Storage 107.
- **Ready-made layouts**: *Lecture in 104*, *Lecture in 105*, *Workbench in Collab* and *Big bench in 103* are always in the Layouts menu. The list is `HT.LAYOUTS` at the top of `src/js/layouts.js`; add a line with a name and a share code to put another one there.
- **Selecting Several**: hold `Ctrl` and click tables, chairs or crates one by one, or hold `Ctrl` and drag a box around them. Then drag any one of them in the overview, or click one while walking, and they all move together. `R` turns them, `X` folds the tables, seats people in the chairs or changes their pose, `H` hides them, `Z` undoes, `Esc` clears. On a touch screen choose **Select** in the small question and tap the others; on a controller press `R1` there, then `A` to add, `Y` to move, `B` to clear.
- **Planning Crates**: the **Props** menu turns on wooden crates the size of each prop (Electrical Wall, Toilets, Vanities, Furnace, Outside A/C Unit, Water Heater) and two extra workbenches, one kind at a time or all at once. They appear packed along the north wall of Storage 107, starting in its northwest corner. Click one to carry it while you walk, or drag it across the floor, also in Overview. `R` or Turn turns it 45 degrees, the scroll wheel 15. Red means it does not fit. They are off each time the page opens, but keep their places in that browser. Names, sizes and counts are at the top of `src/js/props.js`; run `node build.mjs` after changing them.
- **Moving Furniture**: the lounge and waiting-area furniture, the two benches and the table saw can be moved or hidden the same way. `Z`, or `Y` on a controller, undoes the last step. Furniture goes back to its place when the page is loaded again, unless you save a layout. In the blueprint, `piece(id, info, make)` marks what belongs to one piece.
- **Offices**: 115 Program Director, 116 Operations Manager, 117 Senior Project Manager, 118 and 119 Project Managers, 120 Intake & Admin Coordinator, plus volunteer desks in 121. Each has its own layout, whiteboard, wall sign and door plate. To put real names on the door plates, edit the `STAFF` list at the top of `blueprint/js/offices.js`.
- **Built in Blender**: furniture, plants and tools are detailed or scanned models with scanned wood, fabric, brick, concrete and leather.
- **Realistic Lighting**: the light in every room is rendered ahead of time in Blender, so it bounces between walls, floor and furniture the way real light does. On top of that come live sun shadows that soften with distance, sunbeams from the windows and the three Sheet A130 skylights, mirror-like polished floors, a reflection probe in every room, and exposure that settles like an eye when you walk from a dark room to a bright one.
- **Day, Golden Hour and Night**: the **Light** menu (or `T`) changes the time of day and switches the building's lamps off and on (or `L`). **Empty rooms** and hidden tables have their own baked light.
- **Desktop, Mobile & Game Controller Support**:
  - **Desktop**: `W A S D` / arrow keys to walk, `Shift` to run, mouse drag or click-to-lock to look, click or `E` to open/close doors, `M` for the overview, `X` or `F` to fold a table, seat someone in a chair or change a person's pose, `H` to hide the piece you clicked, `Z` to undo, `B` for the toolbar.
  - **Overview**: a free-flying camera, like creative mode in a building game. `W A S D` flies, `Space` rises, `Shift` sinks, a quick double tap on `W` goes twice as fast. Click to look with the mouse and `Esc` to let go, or just drag. The scroll wheel glides toward the pointer, right-drag slides sideways, and **See the whole building** in the View menu returns to the starting view. It passes through walls. On a phone use the thumbstick with Up and Down; on a controller the triggers go up and down.
  - **Mobile**: Landscape orientation prompt with on-screen thumbstick, look-drag, Door, Run, Level, and collapsible floor-plan minimap.
  - **Gamepad**: Left stick / D-pad to walk, right stick to look, `A` to select / open doors / advance tour, `X` to fold a table, seat someone or change a pose, `B` to pause, level the view or turn what you carry, `Y` to undo the last piece of furniture hidden or moved, `Select` for the overview, `Start` for the toolbar, `RB` to change the time of day, right stick click for the lights.
  - **Steam Controller** (2026, wired, Bluetooth or puck): works without Steam. Press **Connect Steam Controller** on the title screen in Chrome or Edge and pick it from the list. On Linux with kernel 7.3 or newer you can instead hold the controller's Menu button (≡) for one second, which takes it out of mouse mode. Left stick walks, right stick or right trackpad looks, `A` or a right trackpad click opens doors, `X` folds a table, seats someone or changes a pose, `B` levels the view, `Y` undoes the last piece of furniture hidden or moved, View toggles the overview, grips, left bumper or triggers run, right bumper changes the time of day, right stick click switches the lights, Menu opens the toolbar.
