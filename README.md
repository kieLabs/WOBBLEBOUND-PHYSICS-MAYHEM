# GAMERKIE — WobbleBound: Physics Mayhem

**Wobble, jump, swing and survive!**

WobbleBound is an original browser-based 2D ragdoll platform-puzzle adventure. Guide Binko through six themed worlds, interact with physics props, avoid moving hazards, collect rewards and reach the exit.

## Included in this project

- 84 seeded, structurally distinct level layouts across six worlds.
- Six worlds: Green Hills, Scrap Yard, Clockwork Factory, Lava Core, Frozen Ruins and Deep Blue World.
- 24 underwater levels in Deep Blue, with buoyancy-style movement, oxygen and refill bubbles.
- A 12-part articulated ragdoll character connected with physics constraints.
- Six playable characters with different movement and weight profiles.
- Moving saws, crushers, spikes, rocks, lava, falling ice and other hazards.
- Pushable crates, wheeled carts, rolling barrels, slippery ice blocks, spring launchers, pressure plates, levers, swinging ropes and moving platforms.
- Coins, stars, checkpoints, respawning, level completion and unlock progression.
- Keyboard and multi-touch mobile controls.
- Original vector/Canvas art and synthesized sound effects/music.
- Local save data using `localStorage`.
- GitHub Pages and Blogger iframe support.

## Project files

```text
WobbleBound_Physics_Mayhem/
├── index.html          # Game entry page
├── style.css           # Responsive game UI and touch-control styling
├── game.js             # Canvas rendering, physics runtime, input and UI
├── game-data.js        # Six world definitions and 84 seeded level layouts
├── game-core.js        # Save data, stars, progression and unlock logic
├── package.json        # Test command; no build step or npm dependency
├── README.md           # English instructions
├── README_HI.md        # Hindi instructions
└── tests/
    ├── game-core.test.mjs
    ├── game-data.test.mjs
    └── ui-contract.test.mjs
```

## Run locally

1. Download or extract the project folder.
2. Open a terminal in the folder.
3. Start a local static server, for example:

   ```bash
   python -m http.server 8000
   ```

4. Open `http://localhost:8000` in a modern browser.

The page uses JavaScript modules, so opening `index.html` directly with a `file://` URL may be blocked by browser security rules. Use a local static server for testing.

## Physics library requirement

The game uses **Matter.js 0.20.0**, pinned in `index.html` and loaded from jsDelivr:

```html
<script defer src="https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js" crossorigin="anonymous"></script>
```

No server, database, account, build service or paid API is required. The first load does need an internet connection so the browser can fetch Matter.js. When the library is blocked or unavailable, the game shows an explanatory engine-loading screen instead of displaying a blank canvas.

## Controls

### Desktop

| Action | Keyboard |
|---|---|
| Move left / right | `A` / `D` or `←` / `→` |
| Jump / swim upward | `Space`, `W` or `↑` |
| Swim down / descend | `S` or `↓` |
| Grab / release nearby rope or crate | `F` |
| Interact with nearby lever | `E` |
| Restart current level | `R` |
| Pause / resume | `Esc` or the pause button |

### Mobile

Use the on-screen left/right buttons to move. Use the large up button to jump or swim, **GRAB** to attach/release a nearby rope or crate, and the down button to descend underwater. Keep the game area active to prevent page gestures from interrupting play. Landscape orientation is recommended.

## Progress and saves

Progress is saved locally in the browser under:

```text
gamerkie-wobblebound-progress-v1
```

The save includes unlocked levels, completed levels, best times, stars, coins, selected/unlocked characters and settings. It is specific to the browser/device. Clearing the site's storage or browser data can erase progress. Use **Settings → Reset all progress** to intentionally reset it.

## Run the automated tests

Node.js 20 or newer is recommended. No npm packages need to be installed.

```bash
npm test
```

The tests validate the six-world/84-level structure, unique generated layout signatures, underwater world count, progression, star records, save normalization and key UI/runtime contracts.

## Publish on GitHub Pages

1. Create a new GitHub repository, for example `WobbleBound-Physics-Mayhem`.
2. Upload **the contents of this folder** to the repository root. `index.html` must be at the root, not inside another nested project folder.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then save.
6. Wait for GitHub Pages to publish and open the URL shown in the Pages settings.

All project files use relative local paths, so a project-site URL such as `https://USERNAME.github.io/REPOSITORY/` is supported.

## Embed in Blogger

Add an HTML block in your Blogger post and replace the URL with your published GitHub Pages URL:

```html
<iframe
  src="https://USERNAME.github.io/REPOSITORY/"
  title="WobbleBound: Physics Mayhem"
  width="100%"
  height="720"
  style="display:block;width:100%;max-width:100%;height:720px;border:0;border-radius:14px;overflow:hidden;"
  allow="fullscreen; gamepad"
  allowfullscreen
  loading="lazy">
</iframe>
```

For small screens, consider a 600–720px iframe height and let the game itself use landscape controls. Fullscreen must be allowed by the iframe through `allow="fullscreen"` / `allowfullscreen`.

## Customization

- Edit `WORLD_CONFIGS` and `makeLevel()` in `game-data.js` to tune level generation, palettes and obstacle mixes.
- Edit `CHARACTERS` near the top of `game.js` to change character costs and movement multipliers.
- Edit `drawWorld()`, `drawHazard()`, `drawObject()` and `drawPlayer()` in `game.js` to change visual style.
- Edit `style.css` to adjust menu layout, colors and touch-button sizing.

## Notes

- All character designs, drawing routines, level layouts and synthesized audio in this project are original to this implementation.
- This project is a browser game, not a native Android APK.
- The 84 levels are deterministic seeded layouts generated from authored world rules and puzzle/object combinations; they are not 84 individually hand-scripted cinematic stages.
