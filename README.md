# Repline

[Open the prototype](https://banupam.github.io/Repline/) · [Design system](https://banupam.github.io/Repline/design/) · [Gallery](https://banupam.github.io/Repline/gallery.html) · [Original prototype](https://banupam.github.io/Repline/original/)

Repline is a mobile journal for training, meals and recovery. Today combines a shared 3D level with the original illustrated personas. The sample journal resets on refresh. Account connections, coaching and estimates are simulations.

Choose **Profile → Appearance** to change light or dark mode and accent. These preferences persist on this device using the original site's keys. Try [onboarding](https://banupam.github.io/Repline/#welcome) to begin with an empty demo.

## Build

Use a current Node.js LTS release. Run `npm ci`, `npm run build`, then `npm start`. Visit http://127.0.0.1:4257/. The root index.html also works offline. Pages serves the committed root of main.

## Design and source

Read [DESIGN.md](design/DESIGN.md) and [tokens.json](design/tokens.json) first. The [logo files](design/brand/) include SVGs and PNGs. Edit ui.js and ui.css for screens, level.js for leveling, quests.js for optional gear, studio/ for WebGL, and design/ for branding, appearance and documentation. Keep original/ as the previous demo. The static fallback and bundled pages are generated during the build.

DM Sans, Lucide and Three.js license notices are embedded in the generated app.
