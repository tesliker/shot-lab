# Verify a local copy

From the root folder run `node --test tests/*.mjs` on Node 24 or newer. The checks cover contacts and bag sides, the generic rig, both hands, visible timing windows, replay, synthetic controller motion, all 110 ordered matchups and repeated throw protection. The loader tests use the actual skinned model and a browser image stub. View textures in the browser.

1. Open the court, choose two different players and check that both stand at the board. Switch the seats and start a match. Play four throws each. Check cancellation scoring, turn order and the next round.
2. In practice try a quick press, a second press to set distance and a third at release. Also try holding and lifting for distance. Check that a replay leaves the score unchanged and a new rack restores four bags.
3. In Quest practice choose **Test throw**. The simulated input gives a repeatable result. Actual headset tracking needs a headset and controllers.
4. In Ideas filter by status and open the featured replay proposal. Check Contribute and its prompt. Public forms and voting belong to the live site. Leave them untouched while testing.
