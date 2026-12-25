# Nostos

A space strategy game in three dimensions, for a phone held sideways or a browser. You command the fleet that won the war, and you are taking it home: a mothership, her harvesters, and whatever escorts you can afford.

It is built on the same platform as Rock, Bark & Bolt: plain JavaScript, no libraries, art sculpted in code, sound synthesised as it plays, and a small Android wrapper.

## Play

```sh
python3 -m http.server 8152 --directory www
```

Then open http://localhost:8152. For Android, `./build.sh` makes `build/game.apk`, and `./build.sh install` puts it on a connected phone.

- **Voyage**: fourteen stops on branching lanes, ten jumps from Ilion to Ithaca. The fleet that leaves one stop arrives at the next. The game saves after every jump.
- **Single battle**: mothership against mothership, two fleets, four places, three opponents.

| | Touch | Mouse and keys |
|---|---|---|
| Turn, zoom, move the view | Drag, pinch, two fingers | Right drag, wheel, middle drag |
| Select | Tap, tap twice for all of a kind, Box | Click, drag a box, Ctrl 1 to 9 for groups |
| Move or attack | Tap space or an enemy | Right-click, Shift to queue |
| Change height | Drag the marker up or down | The same |
| Sweep, guard, dock, stop, special | Buttons | Q, G, C, X, V |
| Build, refit, sensors, pause | Buttons | B, R, Space, P |

## How it is made

| Where | What |
|---|---|
| `www/js/data.js` | Ships, weapons, upgrades, fleets, skies and maps |
| `www/js/sim.js` | The rules, twenty steps a second, with no screen needed. `cmd()` is the only way to give an order |
| `www/js/ai.js` | The computer admiral. It gives orders the same way a player does |
| `www/js/voyage.js` | The stops on the way home |
| `www/js/render.js`, `shaders.js`, `gl.js` | The picture, in WebGL 2 |
| `www/js/ui.js`, `main.js`, `audio.js` | Orders and overview, screens and saves, sound and music |
| `art/`, `tools/forge.js` | The models, and the tool that bakes them into `www/js/hulls.js` |

After changing a model, run `node tools/forge.js`. To look at one, open `/dev/show.html?l=i_lance,s_lance&sky=ember`.

## Tests

```sh
node test/rules.js    # the rules, one at a time
node test/match.js 8  # whole battles, computer against computer
node test/voyage.js   # a simple pilot flies every lane at every level
```
