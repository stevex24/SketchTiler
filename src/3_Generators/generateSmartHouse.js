// ===============================================================
// SMART HOUSE GENERATOR
// - Detects L-shapes from stroke tiles
// - Falls back to rectangular houses when needed
// ===============================================================

import generateHouse from "./generateHouse.js";

// ----- geometry helpers adapted from sketchtiler-geometry-demo -----
function sqr(x) { return x * x; }
function dist2(a, b) { return sqr(a.x - b.x) + sqr(a.y - b.y); }

function signedArea(vertices) {
  let A = 0;
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const p = vertices[i];
    const q = vertices[(i + 1) % n];
    A += p.x * q.y - q.x * p.y;
  }
  return 0.5 * A;
}

function isClockwise(vertices) {
  return signedArea(vertices) < 0;
}

function cross(a, b, c) {
  return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
}

function simplifyStroke(points, minDist = 3) {
  if (points.length <= 2) return points.slice();
  const out = [points[0]];
  let last = points[0];
  const minDist2 = minDist * minDist;
  for (const p of points) {
    if (dist2(p, last) >= minDist2) {
      out.push(p);
      last = p;
    }
  }
  if (out.length < 2) out.push(points[points.length - 1]);
  return out;
}

function polygonFromStroke(stroke, closeThreshold = 1.5) {
  if (stroke.length < 3) return null;
  const simp = simplifyStroke(stroke, 1);
  if (simp.length < 3) return null;

  const v = simp.slice();
  const first = v[0];
  const last = v[v.length - 1];

  if (Math.sqrt(dist2(first, last)) > closeThreshold) {
    v.push({ ...first });
  }

  if (v.length < 3) return null;
  if (isClockwise(v)) v.reverse();
  return { vertices: v };
}

function snapPolygonAxisAligned(poly, grid = 1) {
  const raw = poly.vertices;
  if (raw.length < 2) return poly;
  const snapped = [];
  let prev = {
    x: Math.round(raw[0].x / grid) * grid,
    y: Math.round(raw[0].y / grid) * grid
  };
  snapped.push(prev);

  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    let nx, ny;
    if (Math.abs(dx) >= Math.abs(dy)) {
      nx = Math.round(b.x / grid) * grid;
      ny = prev.y;
    } else {
      nx = prev.x;
      ny = Math.round(b.y / grid) * grid;
    }
    if (nx !== prev.x || ny !== prev.y) {
      prev = { x: nx, y: ny };
      snapped.push(prev);
    }
  }

  const first = snapped[0], last = snapped[snapped.length - 1];
  if (dist2(first, last) > 1) snapped.push({ x: first.x, y: first.y });
  return { vertices: snapped };
}
function findConcaveVertices(poly) {
  const v = poly.vertices;
  const n = v.length;
  const out = new Array(n).fill(false);
  const area = signedArea(v);
  if (area === 0) return out;
  const ccw = area > 0;

  for (let i = 0; i < n; i++) {
    const prev = v[(i - 1 + n) % n];
    const curr = v[i];
    const next = v[(i + 1) % n];
    const z = cross(prev, curr, next);
    if ((ccw && z < 0) || (!ccw && z > 0)) out[i] = true;
  }
  return out;
}

function boundingBoxVertices(vertices) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of vertices) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function computeLDecompositionRects(snappedPoly) {
  const v = snappedPoly.vertices;
  const concave = findConcaveVertices(snappedPoly);
  const ci = concave.findIndex(f => f);
  if (ci === -1) return [];

  const C = v[ci];
  const box = boundingBoxVertices(v);

  const midX = (box.minX + box.maxX) / 2;
  const midY = (box.minY + box.maxY) / 2;

  const left = C.x <= midX;
  const top = C.y <= midY;

  // concave corner in upper-left quadrant
  if (left && top) {
    return [
      {
        minX: box.minX,
        maxX: C.x,
        minY: box.minY,
        maxY: box.maxY
      },
      {
        minX: box.minX,
        maxX: box.maxX,
        minY: C.y,
        maxY: box.maxY
      }
    ];
  }

  // concave corner in upper-right quadrant
  if (!left && top) {
    return [
      {
        minX: C.x,
        maxX: box.maxX,
        minY: box.minY,
        maxY: box.maxY
      },
      {
        minX: box.minX,
        maxX: box.maxX,
        minY: C.y,
        maxY: box.maxY
      }
    ];
  }

  // concave corner in lower-left quadrant
  if (left && !top) {
    return [
      {
        minX: box.minX,
        maxX: C.x,
        minY: box.minY,
        maxY: box.maxY
      },
      {
        minX: box.minX,
        maxX: box.maxX,
        minY: box.minY,
        maxY: C.y
      }
    ];
  }

  // concave corner in lower-right quadrant
  return [
    {
      minX: C.x,
      maxX: box.maxX,
      minY: box.minY,
      maxY: box.maxY
    },
    {
      minX: box.minX,
      maxX: box.maxX,
      minY: box.minY,
      maxY: C.y
    }
  ];
}

// ----- helper: merge two rectangular house tilemaps into one local image -----
function generateLShapeHouse(rectA, rectB) {
  const widthA = rectA.maxX - rectA.minX + 1;
  const heightA = rectA.maxY - rectA.minY + 1;
  const widthB = rectB.maxX - rectB.minX + 1;
  const heightB = rectB.maxY - rectB.minY + 1;
    console.log("L-shape arm sizes", {
    rectA, widthA, heightA,
    rectB, widthB, heightB
  });

    const houseA = generateHouse({ width: widthA, height: heightA });
  const houseB = generateHouse({ width: widthB, height: heightB });

  if (!houseA || !houseB) {
    console.error("Failed to generate sub-houses for L-shape.");
    return null;
  }

  const minX = Math.min(rectA.minX, rectB.minX);
  const minY = Math.min(rectA.minY, rectB.minY);
  const maxX = Math.max(rectA.maxX, rectB.maxX);
  const maxY = Math.max(rectA.maxY, rectB.maxY);

  const mergedWidth = maxX - minX + 1;function computeLDecompositionRects(snappedPoly) {
  const v = snappedPoly.vertices;
  const concave = findConcaveVertices(snappedPoly);
  const box = boundingBoxVertices(v);
  const targetArea = Math.abs(signedArea(v));

  function rectArea(r) {
    return (r.maxX - r.minX + 1) * (r.maxY - r.minY + 1);
  }

  function intersectionArea(a, b) {
    const minX = Math.max(a.minX, b.minX);
    const maxX = Math.min(a.maxX, b.maxX);
    const minY = Math.max(a.minY, b.minY);
    const maxY = Math.min(a.maxY, b.maxY);
    if (maxX < minX || maxY < minY) return 0;
    return (maxX - minX + 1) * (maxY - minY + 1);
  }

  function dimsOK(r) {
    return (r.maxX - r.minX + 1) >= 3 && (r.maxY - r.minY + 1) >= 3;
  }

  const candidates = [];

  for (let i = 0; i < v.length; i++) {
    if (!concave[i]) continue;

    const C = v[i];

    const options = [
      // missing upper-right: left full + bottom full
      [
        { minX: box.minX, maxX: C.x, minY: box.minY, maxY: box.maxY },
        { minX: box.minX, maxX: box.maxX, minY: C.y, maxY: box.maxY }
      ],

      // missing upper-left: right full + bottom full
      [
        { minX: C.x, maxX: box.maxX, minY: box.minY, maxY: box.maxY },
        { minX: box.minX, maxX: box.maxX, minY: C.y, maxY: box.maxY }
      ],

      // missing lower-right: left full + top full
      [
        { minX: box.minX, maxX: C.x, minY: box.minY, maxY: box.maxY },
        { minX: box.minX, maxX: box.maxX, minY: box.minY, maxY: C.y }
      ],

      // missing lower-left: right full + top full
      [
        { minX: C.x, maxX: box.maxX, minY: box.minY, maxY: box.maxY },
        { minX: box.minX, maxX: box.maxX, minY: box.minY, maxY: C.y }
      ]
    ];

    for (const rects of options) {
      const [a, b] = rects;
      if (!dimsOK(a) || !dimsOK(b)) continue;

      const unionArea = rectArea(a) + rectArea(b) - intersectionArea(a, b);
      const score = Math.abs(unionArea - targetArea);

      candidates.push({ rects, score, C });
    }
  }

  if (!candidates.length) return [];

  candidates.sort((a, b) => a.score - b.score);
  console.log("Chosen L candidate:", candidates[0]);

  return candidates[0].rects;
}
  const mergedHeight = maxY - minY + 1;

  const merged = Array.from({ length: mergedHeight }, () =>
    Array.from({ length: mergedWidth }, () => 0)
  );

  const offsetAX = rectA.minX - minX;
  const offsetAY = rectA.minY - minY;
  const offsetBX = rectB.minX - minX;
  const offsetBY = rectB.minY - minY;

  for (let y = 0; y < heightA; y++) {
    for (let x = 0; x < widthA; x++) {
      merged[offsetAY + y][offsetAX + x] = houseA[y][x];
    }
  }

  for (let y = 0; y < heightB; y++) {
    for (let x = 0; x < widthB; x++) {
      merged[offsetBY + y][offsetBX + x] = houseB[y][x];
    }
  }

  return merged;
}

// ===============================================================
// MAIN SMART HOUSE DISPATCHER
// ===============================================================
export default function generateSmartHouse(region) {
  console.log("=== SMART HOUSE CALLED ===");
  console.log("Incoming region:", region);

  const worldTiles = region.tiles;

  if (!worldTiles || worldTiles.length === 0) {
    console.log("No tiles → rectangular fallback");
    return generateHouse(region);
  }

  // Convert to local tile coords relative to bounding-box top-left
  const originX = region.topLeft?.x ?? 0;
  const originY = region.topLeft?.y ?? 0;

  const localStroke = worldTiles.map((p) => ({
    x: p.x - originX,
    y: p.y - originY,
  }));

    const poly = polygonFromStroke(localStroke);
    console.log("Local polygon:", JSON.stringify(poly, null, 2));

  if (!poly) {
    console.log("No polygon → rectangular fallback");
    return generateHouse(region);
  }

  const snapped = snapPolygonAxisAligned(poly, 1);
    console.log("Snapped polygon:", JSON.stringify(snapped, null, 2));

 // Generate ONE house over full bounding box
const fullHouse = generateHouse({
  width: region.width,
  height: region.height
});

if (!fullHouse) {
  console.log("Full house generation failed → fallback");
  return generateHouse(region);
}

// Point-in-polygon test
function pointInPoly(x, y, poly) {
  let inside = false;
  const v = poly.vertices;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const xi = v[i].x, yi = v[i].y;
    const xj = v[j].x, yj = v[j].y;

    const intersect =
      ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi);

    if (intersect) inside = !inside;
  }
  return inside;
}

// Build masked result
const result = Array.from({ length: region.height }, () =>
  Array.from({ length: region.width }, () => 0)
);

for (let y = 0; y < region.height; y++) {
  for (let x = 0; x < region.width; x++) {
    if (pointInPoly(x + 0.5, y + 0.5, snapped)) {
      result[y][x] = fullHouse[y][x];
    }
  }
}

console.log("POLYGON MASK PATH");

return result;
}