# GradMate · رحلة الخريج

A mobile-first 3D campus journey for KFUPM graduates (Batch 57 hackathon data). The graduate walks
across a schematic campus and into the stadium, station by station, from gown pickup to the stage
and the exit. Arabic (RTL) is the default; English (LTR) is one tap away.

## What is in the app

- **Calendar:** every mission with its opening and closing dates, a warning when one is about to close,
  and an "add to my phone calendar" file. A mission cannot be marked done before it opens.
- **Map:** walk to each place on a 3D campus, with restroom and prayer icons on Building 60.
- **Ceremony day:** a six-step run-through from the bus stop to the seat, the procession and the exit.
- **Closet:** collected items, two guest invitations, and "Petroleum Letters" that stay sealed until
  ceremony day.
- **Share my seat:** a link that shows family the seat and their gate, with no sign-in.
- **Offline:** the built app is saved on the phone at the first visit.
- **First-visit tour**, replayable from the menu.

## Stack

Vite + React + TypeScript as a static single-page app, react-three-fiber for the 3D scenes, Zustand
for state, and Vitest for tests. There is no server: it can be hosted on any static host.

## Prototype scope

These are mock or local in this version, and need a backend for real use:

| Part | Now | For production |
|---|---|---|
| Sign-in | Any sample student ID, no password | University single sign-on |
| Graduate records | Sample file shipped with the app | Server API, each graduate sees only their own |
| Progress and guests | Saved on this device only | Stored per account |
| "Done" | Marked by the graduate | Confirmed by the university's systems |
| Petroleum Letters | Stored in the browser: sender and graduate must use the same one | Shared database |
| Invitations | The graduate sends a WhatsApp message themselves | Official issue by the university |
| Reminders | In-app warnings and a calendar file | Messages sent by a server |

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (exposed on the LAN for phone testing)
npm test           # unit tests: routing, motion, saves, dates, the ceremony day, letters, seat links
npm run build      # typecheck + production build in dist/
npm run preview    # serve dist/
```

Node 20+ is required. Offline mode works only in the built app (`npm run build`, then
`npm run preview` or any HTTPS host), not on the dev server. After a new build, close the app fully
and reopen it to get the update.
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
- **Invitations:** on invitations day (or from the Invitations station), the envelopes in the door basket open. There are two, one guest each. Tapping one opens a letter form: guest name, mobile number (Saudi or international, checked), relationship, guest type (which sets the stadium gate from the data), the under-8 rule, and a personal note, with a live message preview. **Send via WhatsApp** seals the envelope in 3D (name written on it, gold wax seal) and opens WhatsApp with the message ready for the graduate to send. Nothing is sent automatically. Drafts are saved too.

Completing a station that gives an item plays the celebration, then cuts to the locker as the item drops in. Every 3D action has a DOM button, so it works by keyboard and screen reader. Reduced motion skips the dolly, door swing, grain and drops. The map pauses while the locker is open. Guests are saved locally and validated on load.

## Ceremony day: the graduate's journey

**Live my ceremony day** (on the map, and in the parking, buses, gate, seating and after sheets) plays the graduate's day on the 3D map in six steps, with the chase camera following:

1. **Picked up:** from housing, or from the car park, at the graduate's bus stop.
2. **Bus:** ride the line, in its map colour, to **Building 60**, where every bus drops graduates.
3. **Gate:** walk round the outside of the stadium and enter through the **male graduates gate (west)** or the **female graduates gate (east)**.
4. **Find my seat:** the seat explorer opens on the graduate's college section, with their sample seat suggested. They choose a chair and press **Sit here**, and the graduate is shown sitting in it, facing the stage. Closing the explorer without choosing keeps the suggested seat.
5. **Procession:** when the ceremony starts (8:00 pm), the graduate stands, leaves the row at the procession start point and walks with their college around the field, as in the team's procession route image: up the east lane, west along the north lane past the procession gate, and down the west lane in front of the stage. There is no stage walk and no certificate.
6. **Exit:** east along the south lane and out through the exit gate at the south-east corner.

The route depends on two facts from the KFUPM portal record, gender and KFUPM housing (`kfupm_resident` in `graduates.json`):

| | Off campus | On campus |
|---|---|---|
| Male | Parking 71 → students' stop by Parking 64 → green line | Student housing → Station 303 → brown line |
| Female | Schools parking → schools-parking stop → pink line | Female housing (900) → 900 stop → pink line |

**How the run-through works:**
- **Text alternative:** every step is also written in a panel, with the time from `stations.json`, in the graduate's grammatical gender in Arabic. The panel is a live region, and every step can be jumped to.
- **Controls:** pause, previous and next.
- **Ending it:** Escape or ✕ ends the run-through and puts the graduate back where they were.
- **Demo accounts:** the sign-in screen lists one sample graduate per route.

**Where the data lives:**
- `src/data/ceremony-day.json` holds the places, bus lines and routes, traced in pixels on the team's transport map (`reference/transport-map.webp`).
- `src/data/ceremonyDay.ts` converts those pixels to scene metres. Within 150 m of the stadium the map is used 1:1; beyond that, distances are shortened to a quarter so the 2 km campus fits, and directions are kept.
- The final approach into Building 60 is given in metres from the gates map.

**Tests:** `src/logic/dayPlan.test.ts` checks:
- all four routes;
- that every line starts at its stop and ends at Building 60;
- that no line drives through a building, the hill or the stadium;
- that every walking leg is reachable;
- the times from the data;
- the chair approach facing the stage;
- the exit by gender.

## Replacing approximate data

Everything you may need to correct is in `src/data/campus.ts`:

1. **Positions**: edit `x`/`z` (metres; x is east, z is south, origin at the stadium centre, the same frame as the GLB) of the destination node `b68_door`, and of `BUILDINGS` / `LOTS`. Ceremony-day places (parkings, housing, bus stops, Building 60, gathering point) and bus lines are in `src/data/ceremony-day.json`, as pixels on the transport map or as metres (`m`). Keep `approx: true` until a position comes from an official map; the UI then shows the "approx." badge.
2. **Walkways**: add nodes to `nodeList` and connect them in `EDGES`. Use `oneway(...)` for exit-only paths. Run `npm test` afterwards: it checks that every node is reachable both ways, that no edge crosses a building, and that the stadium rim is crossed only at portals.
3. **Station → place**: change `STATION_DESTINATION` (per gender, or per gender and KFUPM housing with `{ resident, commuter }`). Set `null` for online steps.
4. **Station text and dates**: `src/data/stations.json` (Arabic, from the package; the parking and bus pickup text was updated with the team's transport decisions) and `src/data/stations.en.json` (English overlay keyed by station id).
5. **Stadium**: replace `public/models/kfupm_stadium_web.glb`. Seat zones are read from nodes named `zone_*` with `extras.kind = seat_zone` and `seats`. If the GLB fails to load, a simplified stadium is shown with a notice.

## What was tested

Automated (`npm test`, 75 passing; logic only, no screen tests):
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

**Performance (honest):** measured on the built app on a laptop, in a desktop browser at phone size.
**No physical phone was tested.**
- About 0.7 MB for the first screen, about 3.7 MB after sign-in, 5.6 MB saved for offline use.
- Map: about 57 draw calls and 350,000 triangles per frame, 60 fps on the laptop. The calendar draws no 3D.
- DPR is capped at 2 (1.25 in Light quality), and Auto quality drops to Light on weaker devices.

## Limitations

- **Map accuracy:** the campus outside the stadium is schematic.
  - B54, B60 and parkings 54/59/60 follow the "not to scale" gates map.
  - Ceremony-day places and bus lines follow the team's transport map, with distances beyond 150 m shortened.
  - B68, the male student housing, the gathering point, the hill buildings and the tower are approximate and labelled so.
  - Walkways are a plausible network, not surveyed routes.
- **Character:** procedural and unrigged (no character model was supplied, and none was invented). The walk is a simple procedural cycle. The figure is drawn at ×3.4 scale for readability from the camera. Dress follows the official dress code in the data: males wear a white thobe, white ghutra, black igal and bisht with no cap; females wear a gown, cap and sash with a black hijab.
- **Interiors:** only the stadium interior is modelled. Building stations stop at the entrance.
- **Walking through the stands:** the GLB stands are solid, so the gate passage is shown with dark tunnel mouths plus a silhouette of the graduate visible through the stands.
- **Font:** KFUPM Display is not publicly available; IBM Plex Sans Arabic (bundled) is used.
- **Content:** dates are hypothetical hackathon content. Seat row and number come from the sample graduates file.
- **Speed:** walking is 24 m/s (game pace, so a 400 m route takes under 20 s), and the skip button arrives instantly. Fast walk ×1.5 is available. Reduced motion makes walking ×2 and removes camera easing and rotation.
