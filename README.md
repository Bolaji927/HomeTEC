# Home TEC · Cedar HD

First-floor walkthrough of Habitat for Humanity of Metro Louisville's Home TEC DIY Center, based on sheets A101 and A130.

[Open the walkthrough](index.html) in a WebGL-capable browser. The single HTML file includes Three.js r128 and all images. It can also be served over HTTPS. Append `?room=101` to the hosted URL to start behind the back row in Free Roam.

## Cedar HD

Start behind the chairs in [Collaborative Room 101](index.html?room=101) or beside the central benches in [Workshop 103](index.html?room=103). The desktop WebGL 2 walkthrough starts with HD enabled. Select **HD on** in the toolbar to disable the extra edge smoothing and highlight pass. Touch devices start with this pass disabled. WebGL 1 uses the standard rendering path.

The golden light is an artistic interpretation. It uses smooth daylight falloff near the entry and skylights with furniture shadows, simulated bounce and warm task lighting. The roof is excluded from the directional shadow pass. Do not use these views to predict daylight or select light levels for construction.

## Design

The three gallery images are concept illustrations based on views captured in the model. The interactive model retains the original plan, openings, skylights and room uses. Cedar siding, oak tables, forest green cabinetry and warmer lighting carry through the walkthrough. The guided tour covers 16 stops.

In Collaborative Room 101, the 24 rolling tables each have two chairs on the east side facing the 100-inch screen. The 55-inch repeater mounts on the existing square structural column. **Hide tables** also hides the chairs and frees up the floor while leaving the column in place.

## Controls

Connect your Xbox controller by USB or Bluetooth and press a button while the page is focused. A green dot beside Controls confirms detection. If an embedded browser restricts gamepads, open the HTTPS page in a separate Chrome or Edge tab.

| Action | Xbox | Keyboard and mouse |
| --- | --- | --- |
| Choose mode | D-pad or left stick, then A | Arrows, then Enter |
| Walk | Left stick or D-pad | WASD |
| Look | Right stick | All four arrow keys, mouse drag or click to lock the mouse |
| Run | Hold RT | Hold Shift |
| Open or close door | Aim and press A | Click or press E |
| Overview | Y | M |
| Level view | B | |
| Toggle guided tour | Menu | Guided tour button |
| Advance or pause tour | A or B | Next or Pause |
| Return home from Free Roam | X | Menu button |

On touchscreens, walk with the left thumbstick and drag on the right to look. Tap the map to jump to a clear spot.

## Editing

Edit [the source](src/DIY-Center-Walkthrough.html) and run `python3 build.py` to regenerate index.html. The build embeds the local Three.js distribution (MIT) and images. No package installation is needed to build. For local testing run `python3 -m http.server 3000` and visit http://localhost:3000/.

Run the simulated controller and Room 101 checks with `node tests/controller.cjs` when Playwright and Chromium are installed. Set `CHROMIUM_PATH` to use a system browser.
