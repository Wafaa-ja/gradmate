# Blender v04 stadium explorer

The editable `gradmate` map now opens a detailed stadium explorer from:

- **الاستاد · أين أجلس؟ / Stadium · Find my seat** on the map;
- a tap on the existing stadium model (dragging does not select it);
- **Explore 3D seats** in the seating station sheet.

Select a college section, a model row and a chair, then choose **View from seat**. Chairs can also be selected directly in 3D. Drag the seated view to look around, switch back to the plan, or return to the campus map. Opening the explorer suspends the background map render loop and character movement. The preview never changes the graduate’s checkpoint or assignment.

## Assets and source

`public/models/stadium-v04` is exported directly from `blender/GradMate_Ceremony_v04_Reference_Layout.blend` using `blender/export_v04_interactive.py`. The original blend is not saved or modified. Assets total approximately 3.2 MB uncompressed, loaded on demand:

- architecture.glb: original stage, screens, track, concourse, terraces and gates;
- chair.glb / terrace.glb: original chair geometry, rendered with instancing;
- seats.json: exact model positions for 2,986 graduate seats, 375 floor guest seats, 5,020 terrace chairs, and 18 graduate sections.

Both the campus map and explorer now use StadiumGeometry and the same v04 architecture and chair instances. The earlier lightweight v05 stadium is no longer mounted. The v04 architectural gate positions remain inherited from the model; campus walking routes retain the existing graph.

The interaction reference is the supplied [Mestalla Stadium 3D Map video](https://www.youtube.com/watch?v=y0vIYVJwWEs): section selection and a view from a seat. This implementation renders the Blender geometry; it is not a photographic 360 panorama or a photorealistic recreation of that stadium.

## Assignment mapping

Graduate gender, degree and college resolve to the correct Blender section. The supplied mock graduate records include row/seat values, but the model lacks an official chair-ID mapping. Model rows are numbered perpendicular to the west-facing stage, and seats run north to south within each row. These numbers are explicitly labelled illustrative in Arabic and English. Previewing sample record numbers does not certify an assignment. Missing addresses return no match rather than silently selecting a different seat. Real assignment integration requires an approved zone/row/seat-to-chair mapping.

## Validation

- TypeScript and production build pass.
- 47 unit tests pass, including all 24 profile combinations, preserved seat totals, unique model addresses and missing-assignment handling.
- Browser verified: map entry, male and female section selection, selected-chair highlight, seated stage view, and return to map.
- Phone viewport checked at 390 × 844; real-device GPU and touch performance still require hardware testing.
- No browser errors observed during these interaction checks.
- Existing optional KFUPM display font URLs produce build warnings; the installed Arabic font fallback remains available.

Start with `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173`. For testing on a phone on the same LAN, the existing `npm run dev` configuration binds the LAN interface; use the displayed Network URL. Do not use localhost on the phone to reach the laptop.

## College selection and eligibility

Tap a seating section directly on the campus model to open that section. Clicking a section colors its floor and border using the supplied seating-plan palette. The graduate’s allocated section stays highlighted; other sections can be inspected but their row/seat selection is disabled. Eligibility uses college, gender and degree. No major-specific subdivisions, live availability, or reservations are invented. The model seat numbering remains illustrative.

Fetched origin/main at 729ad86 and integrated its locker/invitation source changes with the local calendar and stadium source, using a three-way file merge. Existing source files were backed up outside the repo in ../repo-integration-backup. Working changes remain uncommitted and have not been pushed; Git ancestry was not changed.
