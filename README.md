# Shot Lab · Community snapshot v33

Play a bot match, practice a shot or try the desktop controller demo in your own copy. The [official game](https://shotlab.tommynolove.com/) is maintained separately.

## Play on your computer

Run this command from the repository root. Then open [the local court](http://127.0.0.1:8000/) in a WebGL 2 browser.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

The game runs without a build, package installation or account. Choose **Players** to set both seats. Use [Practice](http://127.0.0.1:8000/?mode=practice) for solo drills or open [Quest practice](http://127.0.0.1:8000/quest.html) to test a simulated throw. An immersive session needs a compatible headset, controllers and a secure connection.

## How this snapshot relates to the game

This tag tracks the public client of release 33. The release map in [RELEASE.json](RELEASE.json) identifies the original Sites revision, the previous working revision and every file shared byte for byte. This snapshot uses fictional players and a licensed generic model. Jersey colors, clothing, court surfaces and player labels differ. The board, bag solver, bot planner, motion processing and replay logic use the released game code.

The local [Ideas](http://127.0.0.1:8000/ideas.html) page lets you browse and filter the proposals. Voting opens the official board. The [Contribute](http://127.0.0.1:8000/contribute.html) preview links to the official intake page. The snapshot has no voting backend, responses, live counters, sign-in or hosted configuration.

## Make a change

[The contribution guide](CONTRIBUTING.md) explains how to record your base. The public contribution prompt still pins the [v16 practice starter](https://github.com/tesliker/shot-lab/tree/ad4a8051da8703fe99f44440132da2dbea787ddf). If you start from this v33 snapshot, identify it with its own tag and full commit. Keep patches for the two versions separate.

For checks, use Node 24 or later and run `node --test tests/*.mjs` from this folder. See [test guidance](tests/README.md) and [asset notices](ASSETS.md). The [MIT license](LICENSE) applies to the project code. It grants no rights to personal likenesses or third-party marks.
