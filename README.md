# Three.js Mid-size Projects

This is a binder repo for me to play with three.js and create personal projects:

Currently these are the website I created with it:
- Cosmodyn: https://cosmodyn.netlify.app

## Tech Stack
Frontend: React with Typescript, three.js, Tween.js
Build: Webpack and Babel
Bootstrap for simple UI scafolding; No CSS Preprocessor

TODO: Texture Streaming Optimization
TODO: Seamless Animation
TODO: Copy Updates

## Cosmodyn fleet

The 11 textured models and their shared loader live in [space_object_assets/web](space_object_assets/web/). Webpack emits both Meshopt levels and four shared material maps into `dist/fleet`. The near models also use individual occlusion and illumination maps. The shipyard includes the transport hull and the transfer hub includes a docked shuttle. See the [inspection renders and frame measurements](docs/asset-review/inspection/README.md).

Hover over a site to reveal its orbit and status. Click a site or its label to inspect it. Drag to orbit, scroll or pinch to zoom, and use Shift-drag, right-drag or a two-finger gesture to pan while zoomed in. **Hide Info** expands the viewport. **Reset View** restores the initial camera. Press Escape to return to the map.

After `npm run build`, run `python3 scripts/benchmark-fleet.py --strict` with Python Playwright and Chrome installed. The test runs headlessly. Headless Chrome may cap its animation clock at 60 Hz even on a high-refresh display. Add `--uncapped` to measure rendering throughput without the virtual refresh limit. The script reads the build from disk and samples animation intervals from the first frame with a mounted canvas. It covers all nine sites, 5× zoom, orbit, pan, reset and travel. Strict mode fails on any interval of 1000/90 ms or longer. Use `--full-hd` for 1920 × 1080 at 1× instead of the default 1440 × 900 at 2×.

## Available Scripts

In the project directory, you can run:

### `npm run dev`

Runs the app in development mode. Use `npm start` for the same webpack configuration on port 3000.

### `npm run build`

Build using webpack and babel,
Imported Asset will automatically bundled
Support SVG Import as Component

TODO: implement base64 inline svg in CSS Files

### `npm run build:prod`

Build using netlify (need to install netlify-cli)

### `npm run deploy`

Deploy using netlify (need to install netlify-cli)

## Attribution

### Textures
- Earth: https://sketchfab.com/3d-models/earth-c9ba17582be94c6f8b610eede5f060cf
- Home Planet: https://sketchfab.com/3d-models/various-planets-73c6c24e7c40409cafc6adacd5d71ff5 by feivelyn 
- Moon: https://sketchfab.com/3d-models/moon-75c46b8b71ce4b23bb2acb7982fa652c author:AirStudios
- Jupiter: https://sketchfab.com/3d-models/jupiter-e00d35ab713a44dfb0a7450a79a6dd80
- Europa uses a 2048 × 1024 derivative of the [USGS Astrogeology Voyager–Galileo SSI global mosaic](https://astrogeology.usgs.gov/search/map/europa_voyager_galileo_ssi_global_mosaic_500m). The shader tints the grayscale data and omits the incomplete south polar strip.

### Fonts

Space Mono,
Arsenal SC
Inter
Montserrat
DM Sans

From Google fonts


