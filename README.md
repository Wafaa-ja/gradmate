# GradMate · رحلة الخريج

A mobile-first 3D campus journey for KFUPM graduates (Batch 57 hackathon data). The graduate walks
across a schematic campus and into the stadium, station by station, from gown pickup to the stage
and the exit. Arabic (RTL) is the default; English (LTR) is one tap away.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (exposed on the LAN for phone testing)
npm test           # 26 unit tests: routing, motion, saves, today-station, destinations
npm run build      # typecheck + production build in dist/
npm run preview    # serve dist/
```

Node 20+ is required. On this machine Node lives in `/opt/anaconda3/envs/media/bin`.
Add `?nogl` to the URL to force the no-3D (list-only) fallback.
The first screen is the landing page: sign in with any `student_id` from `src/data/graduates.json` (e.g. `s202077581`) or create an account with the onboarding questions. The landing background is `public/img/landing-ceremony.webp` (JPEG fallback beside it), a render of the ceremony; after sign-in it covers the map until the 3D scene has drawn, then fades into it.

## Working together

First time (each teammate):
1. Accept the GitHub invite (email, or https://github.com/Wafaa-ja/gradmate/invitations).
2. Install Node 20+ and git, then:
   ```bash
   git clone https://github.com/Wafaa-ja/gradmate.git
   cd gradmate
   npm install
   npm run dev
   ```
3. To work with Claude: open the Claude desktop app → **Code** tab → start a session in the `gradmate` folder.

Every time:
- `git pull` before starting, so you have each other's latest changes.
- Work on your own branch (`git switch -c your-name/feature`), push it, and merge through a pull request on GitHub.
- Run `npm test` and `npm run build` before opening a pull request.
- Never commit secrets: `.mcp.json`, `.env*` and `.claude/` are git-ignored on purpose.

## How it works

| Area | Files | Notes |
|---|---|---|
| Map data | `src/data/campus.ts` | Walkable graph (nodes and edges), destinations, buildings, lots and roads. Every place not on a supplied map is marked `approx: true`. |
| Routing | `src/nav/graph.ts` | A* over an undirected graph with one-way edges (graduate exits are out-only). Reroutes start by projecting the current position onto the nearest edge. |
| Path smoothing | `src/nav/path.ts` | Corners are rounded with fillets that never cut the walkway corner (2.2 m radius in the stadium, 7 m outside). Paths are parameterised by arc length, and ground height is interpolated (the stage steps reach 1.3 m). |
| Motion | `src/nav/motion.ts` | Frame-rate-independent acceleration, braking and turning. dt is clamped to 1/20 s. Speed eases for corners and reversals, and arrival is exact. |
| Movement owner | `src/nav/navigator.ts` | One `walker` singleton holds per-frame state and is never stored in React or localStorage. It talks to the store only on events (start, stop, arrive, unreachable, stadium entry/exit). |
| State | `src/state/store.ts` | Zustand with a versioned save (v2). Every field is validated on load, and corrupted or old saves are repaired or reset. Only a graph-node checkpoint is saved, never a raw position. |
| Scene | `src/scene/*` | R3F canvas: the stadium GLB plus instanced chairs and stage dressing, the KFUPM building module, the procedural graduate, the route line and a single camera controller. |
| Markers | `src/scene/anchors.tsx`, `Markers.tsx` | Real DOM buttons in one overlay layer, positioned from 3D each frame. They are keyboard-focusable and labelled, with targets of 48 px or more. A drag or pinch never selects one (`src/logic/gesture.ts`). |
| UI | `src/ui/*` | HUD, bottom sheet (what to do now, what to bring, when, details for you, next action), 3-phase station list, menu, onboarding. |

Interaction rules:
- Tapping a station either walks there or, for an online step, opens the sheet.
- Tapping a new station while walking reroutes from the current position. Tapping the current destination again does nothing.
- Stop brakes along the same curve.
- On arrival the sheet opens. The station is never auto-completed; the graduate marks it done.
- While walking, the camera works like GPS navigation: it rides behind the graduate, turns smoothly with the walking direction and looks a little ahead. Pinch or the zoom buttons set how close it rides. When idle it follows gently from where it is. A manual pan of more than 6 m suspends follow and shows "Follow my character". With reduced motion on, the camera does not rotate; it only follows.
- The skip button in the travel bar jumps straight to the destination. Arrival works as usual (checkpoint saved, stadium toast, sheet opens).
- Entering the stadium happens only through a gate (Gate 3) or an exit, as a continuous walk. Buildings without modelled interiors (B54, B68) stop at the entrance and say so.

## My locker

A movie-style 3D scene (`src/locker/`): one open blue school locker (#57) in a sunlit hallway, with the camera dollying in as the door swings open. Items the graduate collects appear inside:
- **Gown:** marking *gown pickup* done hangs the bisht (male: black with copper shoulders and gold trim, plus a folded ghutra and igal on the shelf) or the gown with the college sash (female, plus the mortarboard). Until then the hanger is empty and the gown is a faint outline.
- **Certificate:** the rolled diploma appears on the shelf.
- **Invitations:** on invitations day (or from the Invitations station), the envelopes in the door basket open. There are two, plus a third for attending the rehearsal. Tapping one opens a letter form: guest name, mobile number (Saudi or international, checked), relationship, guest type (which sets the stadium gate from the data), the under-8 rule, and a personal note, with a live message preview. **Send via WhatsApp** seals the envelope in 3D (name written on it, gold wax seal) and opens WhatsApp with the message ready for the graduate to send. Nothing is sent automatically. Drafts are saved too.

Completing a station that gives an item plays the celebration, then cuts to the locker as the item drops in. Every 3D action has a DOM button, so it works by keyboard and screen reader. Reduced motion skips the dolly, door swing, grain and drops. The map pauses while the locker is open. Guests are saved locally and validated on load.

## Replacing approximate data

Everything you may need to correct is in `src/data/campus.ts`:

1. **Positions**: edit `x`/`z` (metres; x is east, z is south, origin at the stadium centre, the same frame as the GLB) of the destination nodes `b68_door`, `p71`, `p1`, `bus303`, `school_pk`, and of `BUILDINGS` / `LOTS`. Keep `approx: true` until a position comes from an official map; the UI then shows the "approx." badge.
2. **Walkways**: add nodes to `nodeList` and connect them in `EDGES`. Use `oneway(...)` for exit-only paths. Run `npm test` afterwards: it checks that every node is reachable both ways, that no edge crosses a building, and that the stadium rim is crossed only at portals.
3. **Station → place**: change `STATION_DESTINATION` (per gender). Set `null` for online steps.
4. **Station text and dates**: `src/data/stations.json` (Arabic, unchanged from the package) and `src/data/stations.en.json` (English overlay keyed by station id).
5. **Stadium**: replace `public/models/kfupm_stadium_web.glb`. Seat zones are read from nodes named `zone_*` with `extras.kind = seat_zone` and `seats`. If the GLB fails to load, a simplified stadium is shown with a notice.

## What was tested

Automated (`npm test`, 26 passing):
- Graph connectivity in both directions, one-way exits, and every GLB seat zone mapped to a node.
- No edge crosses a building or the rim without a portal.
- Rerouting from mid-edge, procession order and unreachable goals.
- Fillet bounds and stage height.
- Exact arrival at 30/60/144 fps, travel time within 3% across frame rates, smooth acceleration, a 5 s frame gap clamped, and braking before a reversal.
- Save sanitising, unknown-id filtering, v1 migration, the today-station rule in Riyadh time, and destinations by gender.

Manual, in the Claude desktop browser pane, at desktop size, 375×812 portrait and 812×375 landscape:
- Onboarding.
- Walking to Gate 3, through the gate tunnel into the stadium (the entry toast fires once), to the seat zone, and the procession to the stage.
- Stop.
- Reroute while walking, and a repeated tap that does not restart the route.
- A drag starting on a marker does not select it; manual pan shows "Follow"; Follow re-centres.
- Arrival opens the sheet without auto-completing; marking done plays the celebration and updates progress.
- Refresh resumes at the saved checkpoint.
- Corrupted JSON resets cleanly; a v1 save migrates and invalid fields are dropped.
- Arabic RTL and English LTR.
- Keyboard: Tab to a marker, Enter starts walking, and the screen-reader live region announces it.
- `?nogl` list-only fallback.
- No console errors on load or while walking.

**Performance (honest):** the browser pane renders at about 30 fps in both Auto and Light quality. The identical figures show this is the pane's own refresh cap, so it says nothing about real phones. **No physical phone was tested.** The scene is built to be cheap:
- 1,832-triangle stadium GLB.
- One instanced draw call for ~3,400 chairs; palms, fins and road markings are instanced too.
- One shadow-casting light with its frustum following the graduate.
- DPR capped at 2 (1.25 in Light quality).
- Auto quality drops to Light on low-core devices or when `PerformanceMonitor` sees sustained frame drops.

## Limitations

- **Framework:** the official brief asks for Next.js or Django; this build uses Vite + React (a static single-page app). All of the 3D and UI code is plain React, so it could later be moved into a Next.js client component with little change.

- **Map accuracy:** the campus outside the stadium is schematic. B54, B60 and parkings 54/59/60 follow the "not to scale" gates map. B68, P71, P1, Bus 303, the schools parking, the hill buildings and the tower are approximate and labelled so. Walkways are a plausible network, not surveyed routes.
- **Character:** procedural and unrigged (no character model was supplied, and none was invented). The walk is a simple procedural cycle. The figure is drawn at ×3.4 scale for readability from the camera. Dress follows the official dress code in the data: males wear a white thobe, white ghutra, black igal and bisht with no cap; females wear a gown, cap and sash with a black hijab.
- **Interiors:** only the stadium interior is modelled. Building stations stop at the entrance.
- **Walking through the stands:** the GLB stands are solid, so the gate passage is shown with dark tunnel mouths plus a silhouette of the graduate visible through the stands.
- **Font:** KFUPM Display is not publicly available; IBM Plex Sans Arabic (bundled) is used.
- **Content:** dates are hypothetical hackathon content. Seat row and number come from the sample graduates file.
- **Speed:** walking is 24 m/s (game pace, so a 400 m route takes under 20 s), and the skip button arrives instantly. Fast walk ×1.5 is available. Reduced motion makes walking ×2 and removes camera easing and rotation.
