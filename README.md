# PixelFleet

![Engine](https://img.shields.io/badge/JavaScript-Browser-126459) · [Run from a terminal](#run-from-a-terminal) · [Animated walkthrough](#local-walkthrough)

**Parallel rendering** · Explore Mandelbrot and Julia fractals with a pool of browser workers.

![Mandelbrot set rendered across 30 tiles with four workers](./preview.png)

**[Download app ZIP](https://github.com/bini804/PixelFleet/archive/refs/heads/main.zip)** · [Full-size preview](./preview.png) · [Tests](./test.cjs)

Extract the ZIP and open `index.html` in a browser. The app runs offline.

> **Try it** — Tap the edge of the fractal to zoom in. Select **Compare with serial render** to check whether all pixels match.

## Run

Open index.html in a modern browser. For the parallel path, allow local Blob workers. A browser that disables workers falls back to rendering one tile at a time on the main thread. Run `node --test test.cjs` with Node 20+ to exercise the same worker code through worker_threads.

## Experiment

1. Choose Julia, a width of 480 pixels and four workers. Sixteen 20-row tiles form the 480 × 320 image.
2. Select Compare with serial render. The expected difference is zero across 153,600 pixels. Change the worker count and repeat.
3. Tap a point to recenter and double the zoom. Compare the palettes and increase the iteration limit to see more detail. Reset view returns to the default center for the current fractal.
4. Select Save PNG to keep the completed image. Stop cancels work. A new render starts from the current settings.

## Implementation

engine.js iterates z ← z² + c until the magnitude exceeds two or the limit is reached. For Mandelbrot, z starts at zero and c is the pixel coordinate. For Julia, z starts at the pixel coordinate and c is fixed at −0.8 + 0.156i. Color depends on a smoothed escape count.

app.js hands an idle worker its next strip. Transferable pixel buffers avoid copying results between worker and page. A generation identifier rejects stale messages after cancellation. Rendering costs at most O(width × height × iterations). The output canvas uses four bytes per pixel before display overhead.

The serial check includes comparison and event-loop yields. The parallel timing includes worker startup and screen updates. These are end-to-end observations, not a controlled speedup benchmark. Parallelism depends on hardware, browser scheduling and page policy. Iteration caps approximate the fractal boundary. Tests cover coordinates, tile boundaries, colors and byte equality for both fractals.

## Local walkthrough

![Animated walkthrough of PixelFleet showing rendered image with synthetic data](./tour.gif)

[Open the second screenshot](./example.png)

### Run from a terminal

Use Git and Python 3.10 or newer. Python serves the static files on your computer. The calculations run in your browser. On Windows you can replace `python` with `py`.

```sh
git clone https://github.com/bini804/PixelFleet.git
cd PixelFleet
python -m http.server 8180 --bind 127.0.0.1
```

Visit [localhost on port 8180](http://127.0.0.1:8180/). Stop the server with Ctrl+C. With Node.js 20 or newer, run the tests from the same folder.

```sh
node --test test.cjs
```

### Architecture

```mermaid
flowchart LR
    A["Fractal viewport"] --> B["Worker pool"]
    B --> C["Rendered image"]
```

