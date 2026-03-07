import generateHouse from "../../3_Generators/generateHouse.js";
import generateSmartHouse from "../../3_Generators/generateSmartHouse.js";
import Phaser from "../../../lib/phaserModule.js";
import { Regions } from "../../1_Sketchpad/1_Classes/regions.js";

export default class Sketch extends Phaser.Scene {
  constructor() {
    super("SketchDemo");
  }

  cellSize = 16; // TODO: this will need correspond to cell size in tilemap/phaser

  // TODO: replace function calls with actual generators

  generator = {
  house: (region, geom) => {
    // Build a boolean mask from geom (local coords)
    const mask = Array.from({ length: region.height }, () =>
      Array.from({ length: region.width }, () => false)
    );

    for (const p of geom || []) {
      if (p.y >= 0 && p.y < region.height && p.x >= 0 && p.x < region.width) {
        mask[p.y][p.x] = true;
      }
    }

    // generateHouse supports mask clipping via geometry.local.mask
    return generateHouse({
      boundingBox: { width: region.width, height: region.height },
      geometry: { local: { mask } },
    });
  },

  path: (region, geom) => console.log("TODO: link path generator", region, geom),
  fence: (region, geom) => console.log("TODO: link fence generator", region, geom),
  forest: (region, geom) => console.log("TODO: link forest generator", region, geom),
};

  create() {
    this.gridLines_gfx = this.add.graphics();
    this.fillTiles_gfx = this.add.graphics();

    this.drawGridLines();
    this.sketch;
    this.structures;
    this.regions;

    // receives sketches from sketch tool
    window.addEventListener("generate", (e) => {
      this.structures = e.detail.structures;
      this.sketch = e.detail.sketch;              // <-- ADD THIS LINE
      this.regions = new Regions(this.sketch, this.structures, this.cellSize).get();
      this.generate(this.regions);
    });

    window.addEventListener("clearSketch", (e) => {
      this.sketch = [];
      this.structures = {};
      this.fillTiles_gfx.clear();
    });

    window.addEventListener("undoSketch", (e) => {
      this.sketch = e.detail.sketch;
      this.structures = e.detail.structures;
      this.fillTiles_gfx.clear();
      this.regions = new Regions(this.sketch, this.structures, this.cellSize).get();
      this.generate(this.regions);
    });

    window.addEventListener("redoSketch", (e) => {
      this.sketch = e.detail.sketch;
      this.structures = e.detail.structures;
      this.fillTiles_gfx.clear();
      this.regions = new Regions(this.sketch, this.structures, this.cellSize).get();
      this.generate(this.regions);
    });
  }



  // calls generators
  generate(regions) {
    for (let structType in regions) {
      let color = this.structures[structType].color;

      for (let region of regions[structType]) {
        // DEBUG: color generation regions (placeholder visualization -- this will
        //    eventually call structure generators instead!)
        const geom = this.fillTiles(region, this.structures[structType]);

        // NOTE: this is where we will call generators
        // `structType` is "House" or "Path" or "Forest" or "Fence"
        // `regionType` is either "box" or trace, and the associated
        //    `region` is either a min/max pair (for box) or
        //    an array of points (for trace)
        console.log("GEN", structType, "region=", region, "geomLen=", geom?.length, "geomSample=", geom?.slice?.(0, 10));
        const key = String(structType).toLowerCase();

        const fn = this.generator[key];
        if (!fn) {
          console.warn("No generator for", key, "available keys:", Object.keys(this.generator));
          continue;
        }
        fn(region, geom);

      }
    }
  }

  /** VIZUALIZERS **/
  // draw a grid
  drawGridLines() {
    this.gridLines_gfx.lineStyle(0.5, 0xffffff, 1);

    let w = window.game.config.width;
    let h = window.game.config.height;

    // vertical lines
    for (let i = this.cellSize; i < w; i += this.cellSize) {
      this.gridLines_gfx.lineBetween(i, 0, i, h);
    }

    // horizontal lines
    for (let j = this.cellSize; j < h; j += this.cellSize) {
      this.gridLines_gfx.lineBetween(0, j, w, j);
    }
  }

  // fill colors
fillTiles(data, config) {
  const color = config.color.replace(/\#/g, "0x"); // make hex-formatted color readable for phaser
  this.fillTiles_gfx.fillStyle(color);
  const sz = this.cellSize;

  // data should have all coords to be filled
  if (config.regionType === "trace") {
    for (let i = 0; i < data.length; i++) {
      let { x, y } = data[i];
      this.fillTiles_gfx.fillRect(sz * x, sz * y, sz, sz);
    }
    return data; // <-- CRITICAL: pass trace geometry forward
  }

  // data should have {topLeft: {x, y}, width, height}
  if (config.regionType === "box") {
    this.fillTiles_gfx.fillRect(
      data.topLeft.x * sz,
      data.topLeft.y * sz,
      data.width  * sz,
      data.height * sz
    );

    // <-- CRITICAL: expand box into explicit cell coords
    const cells = [];
    const x0 = data.topLeft.x;
    const y0 = data.topLeft.y;
    for (let x = x0; x < x0 + data.width; x++) {
      for (let y = y0; y < y0 + data.height; y++) {
        cells.push({ x, y });
      }
    }
    return cells;
  }

  return []; // fallback
}

}
