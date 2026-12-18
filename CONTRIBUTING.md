# Make one Shot Lab change

Start at [Contribute](https://shotlab.tommynolove.com/contribute) for the official pinned ZIP and prompt. A short report about what happened, what you expected and how to check the fix is useful too.

## Identify your starting point

For this snapshot, use the exact tag `shotlab-community-v33.0.0`. With Git, run `git rev-parse HEAD` before editing and verify it matches `git rev-list -n 1 shotlab-community-v33.0.0`. For a ZIP, get the full original commit from the [GitHub tag](https://github.com/tesliker/shot-lab/tree/shotlab-community-v33.0.0) and verify the archive comment if present. Keep an untouched copy. The Sites revision in RELEASE.json identifies the hosted source. Use the separate GitHub commit for your patch.

## Ask an AI for help

> I want to change one thing in this Shot Lab copy. Ask what happened, what should happen and how we can tell it works. Verify the original tag and full GitHub commit before editing. Work in an isolated copy without credentials or production access. Keep the change small. Follow README.md and tests/README.md. Show me a local preview. Give me a plain text patch, the changed paths, tests you ran, results and remaining limitations. Do not send anything, alter accounts, add tracking, include other people's assets or publish anything.

## Review before submitting

Use `git status --short` and inspect each changed path. In your working copy, stage just the reviewed text changes, including new files, with `git add -- path/to/file`. Run `git diff --cached --check` and export `git diff --cached --no-color --no-ext-diff --no-textconv --full-index --binary > ../changes.patch.txt`. Reject binary changes, omitted files or sensitive details. Preserve the final newline.

Run `git apply --check ../changes.patch.txt` from a pristine sibling checkout of the same GitHub commit. Review the entire diff before deciding whether to [submit it yourself](https://shotlab.tommynolove.com/contribute#patch). State the tag, commit, changed files, reason and tests. If the form asks for a different base, keep the patch and report the mismatch. A human reviews submissions. No submission is merged or deployed automatically.
