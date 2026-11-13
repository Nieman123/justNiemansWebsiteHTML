# justNiemansWebsiteHTML

## Afterhours Run

Control the stickman and bump the ASCII **AFTERHOURS** deck in either page’s footer to start Gold Hunt. Clicking the deck places the stickman next to it. Jump onto real page elements to find all seven gold records, then reach the finish. Use left/right or A/D, Space or Up to jump twice, and Down or S to drop through a ledge. On touchscreens, use the floating controls.

Each record is worth 1,000 points and faster clears earn a larger time bonus. Enter three arcade initials after a verified finish or optionally use Google for a personal best under a DJ alias. The top ten board is shared between both pages. If the server is unavailable, the hunt can still be played as practice.

To run the ranked service locally with no production resources:

    npm ci --prefix functions
    node tools/stage-afterhours.cjs
    firebase emulators:start --project demo-afterhours --only hosting,functions,firestore,auth

Use the Hosting emulator for the arcade API. The deployed page uses the existing Firebase Google provider; testing ranked sign-in locally requires an Auth emulator Google credential. The GitHub deploy job updates the function before Hosting. Firebase needs the Blaze plan, and the deployment service account needs permission to deploy a second-generation function.

Keep js/afterhours-engine.js as the single rules implementation. The deploy hook stages it into the function package, which Hosting does not expose. For incompatible gameplay changes, increment the engine version and the script version in index.html and links.html; leaderboard records are scoped to that version.

The function accepts time-bounded batches of control inputs, replays them, and computes scores itself. Only a verified clear can update a player's best score. The Firestore rules deny all client access to the run and score collections. This prevents direct score injection and replaying a completed session as another submission; it does not identify automation that produces a legal run.
