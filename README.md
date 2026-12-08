# Strata Smash

An original idle / incremental mining game for the browser (built for iPhone home-screen play).

Smash through the planet's strata: tap rock, hit glowing weak spots, hire a mining crew, forge pick heads from each layer's ore, beat the Warden every 10th depth, collect relic sets, then Resurface for Echoes and eventually Core Collapse for Singularities.

- `core.js` – game logic (no DOM; `node tools/sim.js` runs a pacing bot)
- `ui.js` – canvas rendering, WebAudio synth sounds, panels, saves
- `tools/build.sh` – stamps a build id for cache-busting and writes `site/`
- All art is drawn in code and all sounds are synthesized at runtime. No third-party assets.

Play: https://jevo-oss.github.io/strata-smash/
