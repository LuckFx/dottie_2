# Last Light Courier

A small, original 3D glider game: carry the archipelago’s last lanterns through a rising storm. Built with Canvas 2D and a perspective camera over genuine three-dimensional geometry and movement. No external assets, analytics, dependencies, or CDN.

## Play

Download [`play.html`](https://raw.githubusercontent.com/LuckFx/dottie_2/main/play.html) (on GitHub, open the file and use **Download raw file**). Open the downloaded file in your browser and choose **Take flight**. No internet connection, web server, or install is required after download.

- **← / →** or **A / D** steer. **↑ / ↓** or **W / S** climb or dive.
- Fly through the **gold ring** for each named island, in order. The gold arrow points to the active ring, with an up/down cue if it is above/below you.
- Diving builds airspeed. Climbing costs it. Green ribbons give lift and speed. Optional wind sparks buy another three seconds.
- Skimming the water or hitting an island costs five seconds and bumps you back into the air.
- **Esc / P** pauses. The touch buttons can steer and pitch at the same time. A hidden tab pauses instead of spending the clock.
- Your best score on each route and audio preference stay in that browser. No sign-in.

Start with **Harbor Letter**. **Glasswater** adds crosswind and a tighter course. **The Black Post** asks you to cut a clean line and carry speed into the smaller rings. Each delivery buys a few seconds. Route medals reward deliveries, speed at the ring, side sparks, and spare storm time. A safe center line should clear a route; chase sparks and faster entries for gold.

## Source and verification

To run the modular source instead, serve this directory:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). On Windows, use `py -m http.server 8000 --bind 127.0.0.1` if `python3` is unavailable. Use `play.html`, not `index.html`, when opening directly from disk.


- `flight.mjs`: deterministic frame-by-frame movement and route rules.
- `render.mjs`: clipped perspective scenery, sail-glider mesh, flying ribbons and ring markers.
- `game.mjs`: controls, menus, preferences and synthesized audio.
- `tests/flight.test.mjs`: simulation checks, including completed runs across all routes.
- `tools/standalone.py`: dependency-free generator for `play.html`. Run it after editing the source.

```sh
node --test tests/*.test.mjs
python3 tools/standalone.py --check
```
