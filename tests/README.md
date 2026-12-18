# Shot Lab checks

Run `node tests/practice-roll.mjs` and `node tests/player-release.mjs` from the checkout.

The roll test places a real blocker via a first Open Practice throw, not a drill fixture.
It checks a second shot crosses and stays in play, compares both bag faces, rejects misses,
and rechecks the five original drills. The broad test envelopes are repeatable, not calibrated ACL
success probabilities. The release test loads the game rig and uses its real left-hand
release coordinates in the same two-throw scenario.

Run `node tests/timing.mjs` for Sliker’s release windows and power control.
For a browser check, compare Open practice and Push three. Lift in green, then tap in green as the swing comes forward.
Check separate timing and power feedback. Omit the second tap for a late drop.
Replay must keep the same score. Rerack during the swing should restore all four bags.
