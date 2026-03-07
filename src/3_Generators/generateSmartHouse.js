// ===============================================================
// SMART HOUSE GENERATOR
// - Detects L-shapes from stroke tiles
// - Falls back to rectangular houses when needed
// ===============================================================

import generateHouse from "./generateHouse.js";
import { Regions } from "../1_Sketchpad/1_Classes/regions.js";
function buildLocalMask(interior, bounds) {
  // bounds should be local coords: { left, top, width, height }
  const mask = Array.from({ length: bounds.height }, () =>
    Array.from({ length: bounds.width }, () => false)
  );

  for (const p of interior) {
    const x = p.x - bounds.left;
    const y = p.y - bounds.top;
    if (y >= 0 && y < bounds.height && x >= 0 && x < bounds.width) {
      mask[y][x] = true;
    }
  }
  return mask;
}


// Helper: merge two rectangular house tiles into a single L-shaped house.
function generateLShapeHouse(rectA, rectB) {
  // Generate houses for each rectangular arm
  const houseA = generateHouse({ width: rectA.width, height: rectA.height });
  const houseB = generateHouse({ width: rectB.width, height: rectB.height });

  if (!houseA || !houseB) {
    console.error("Failed to generate sub-houses for L-shape.");
    return null;
  }

  const width = Math.max(rectA.left + rectA.width, rectB.left + rectB.width);
  const height = Math.max(rectA.top + rectA.height, rectB.top + rectB.height);

  const merged = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 0)
  );

  // Copy A
  for (let y = 0; y < rectA.height; y++) {
    for (let x = 0; x < rectA.width; x++) {
      merged[rectA.top + y][rectA.left + x] = houseA[y][x];
    }
  }

  // Copy B
  for (let y = 0; y < rectB.height; y++) {
    for (let x = 0; x < rectB.width; x++) {
      merged[rectB.top + y][rectB.left + x] = houseB[y][x];
    }
  }

  return merged;
}

// ===============================================================
// MAIN SMART HOUSE DISPATCHER
//   region is a "rich" object built in Autotiler.generateTilemapFromLayout:
//   {
//     type,          // "house"
//     width,height,  // bounding box size
//     topLeft,       // {x,y} in world coords
//     bottomRight,
//     left, top,     // world coords of bounding box
//     tiles          // stroke mask in WORLD tile coords
//   }
// ===============================================================
export default function generateSmartHouse(region) {
  console.log("=== SMART HOUSE CALLED ===");
  console.log("Incoming region:", region);

  // tiles come from Regions.get() via Autotiler; they are WORLD coords.
  const worldTiles = region.tiles;

  if (!worldTiles || worldTiles.length === 0) {
    console.log("No tiles → rectangular fallback");
    return generateHouse(region);
  }

  // Convert to LOCAL coordinates relative to bounding box top-left
  const edgeCells = worldTiles.map((p) => ({
    x: p.x - region.left,
    y: p.y - region.top,
  }));

  // Helper instance just for geometry ops
  const regions = new Regions([], {}, 16); // cellSize doesn't matter for tile ops

  // 1. Fill interior inside the stroke boundary (local coords)
  const { interior, bounds } = regions.fillRegion(edgeCells);
  console.log("Interior tiles (local):", interior.length);
  console.log("Bounds (local):", bounds);

  if (!bounds || interior.length === 0) {
    console.log("No interior → rectangular fallback");
    return generateHouse(region);
  }
  // Mask-aware path: generate a rectangular house over the local bounding box,
  // then clip it to the filled interior mask (supports L-shapes + donuts).
  const mask = buildLocalMask(interior, bounds);

  console.log("SMART-HOUSE mask path", {
  bounds,
  interiorLen: interior.length,
  maskDims: [bounds.height, bounds.width],
});

  return generateHouse({
    boundingBox: { width: bounds.width, height: bounds.height },
    geometry: { local: { mask } },
  });


  // 2. Detect concave corner (L-shape)
  const corner = regions.findConcaveCorner(interior);
  console.log("Concave corner (local):", corner);

  if (!corner) {
    console.log("No concavity → rectangular fallback");
    return generateHouse(region);
  }

  // 3. Split interior into two rectangles
  const split = regions.splitLShape(interior, corner);
  if (!split) {
    console.log("Split failed → rectangular fallback");
    return generateHouse(region);
  }

  const { rectA, rectB } = split;
  console.log("rectA (local):", rectA);
  console.log("rectB (local):", rectB);

  // 4. Generate the L-shaped house from the two rectangles
  const lShape = generateLShapeHouse(rectA, rectB);
  if (!lShape) {
    console.log("L-shape generation failed → rectangular fallback");
    return generateHouse(region);
  }

  return lShape;
}

