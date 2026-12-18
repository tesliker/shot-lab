# Make one Shot Lab change

Copy this prompt and replace the bracketed idea.

```text
Help me make one change to No Love's Shot Lab.
Source: https://github.com/tesliker/shot-lab/releases
Idea: [What should the game do?]

Use the latest tagged release, not the live website or main. Before changing anything, record the release tag and exact commit SHA. For a ZIP, use the tag and commit shown on its GitHub release; keep a pristine copy for comparison. Do not guess the baseline.

Make the change in a separate working copy. Keep it focused. Run the documented checks where possible. Don't add dependencies, remote endpoints, credentials, analytics or deployment changes unless the requested feature needs them; disclose any that you add. Do not push, deploy, or publish.

Deliver a downloadable changes.patch.txt against the untouched release, including any added files. Also report the tag and commit SHA; each changed file and why; any new dependencies, endpoints, or data collection; tests actually run and results; and anything you didn't verify. If you can't make a patch, deliver only changed and added files, preserving paths, and list deletions. Optional: share a private playable preview.
```

## Checks

From the repo root: `node tests/timing.mjs`, `node tests/practice-roll.mjs`, `node tests/cut-friction.test.mjs`, and `node tests/player-release.mjs`. Try the change in a browser; start with four bags in Open Practice and check that rerack and replay still work.

## What happens after submission

Nothing from a submission runs or deploys automatically. The maintainer compares the patch to the stated release, inspects actual changes independently of the summary, and runs checks only in a disposable copy with no credentials or production access. Conflicts with newer releases are resolved by review, not overwritten. Official release is a separate owner decision.
