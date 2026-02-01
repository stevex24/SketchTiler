// geometry.ts

// ===== Types =====

export type Point = { x: number; y: number };

export type Polygon = {
  id?: string;
  vertices: Point[]; // assumed in order, implicitly closed
};

export type ConvexPart = {
  id?: string;
  parentPolygonId?: string;
  vertices: Point[];
};

export type Box = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

// ===== Basic Geometry Utils =====

function sqr(x: number): number {
  return x * x;
}

function dist2(a: Point, b: Point): number {
  return sqr(a.x - b.x) + sqr(a.y - b.y);
}

function signedArea(vertices: Point[]): number {
  let area = 0;
  const n = vertices.length;
  for (let i = 0; i < n; i++) {
    const p = vertices[i];
    const q = vertices[(i + 1) % n];
    area += p.x * q.y - q.x * p.y;
  }
  return 0.5 * area;
}

function isClockwise(vertices: Point[]): boolean {
  return signedArea(vertices) < 0;
}

function cross(a: Point, b: Point, c: Point): number {
  // cross product of (b - a) x (c - b)
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  return abx * bcy - aby * bcx;
}

// Point in triangle test using barycentric technique
function pointInTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const v0x = c.x - a.x;
  const v0y = c.y - a.y;
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = p.x - a.x;
  const v2y = p.y - a.y;

  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;

  const denom = dot00 * dot11 - dot01 * dot01;
  if (denom === 0) return false; // degenerate triangle

  const invDenom = 1 / denom;
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;

  return u >= 0 && v >= 0 && u + v <= 1;
}

// ===== Stroke Simplification & Polygonization =====

/**
 * Simplify a freehand stroke by dropping points that are too close
 * to the last kept point. This is a cheap alternative to RDP.
 *
 * @param points Raw stroke points
 * @param minDist Minimum distance between successive kept points
 */
export function simplifyStroke(points: Point[], minDist = 3): Point[] {
  if (points.length <= 2) return points.slice();
  const minDist2 = minDist * minDist;
  const simplified: Point[] = [];
  let last = points[0];
  simplified.push(last);

  for (let i = 1; i < points.length; i++) {
    if (dist2(points[i], last) >= minDist2) {
      simplified.push(points[i]);
      last = points[i];
    }
  }

  // Ensure at least 2 points
  if (simplified.length < 2) {
    simplified.push(points[points.length - 1]);
  }

  return simplified;
}

/**
 * Convert a stroke to a closed polygon.
 * - Simplifies the stroke
 * - Closes if first and last are not close
 * - Ensures CCW orientation (for algorithms that assume it)
 */
export function polygonFromStroke(
  stroke: Point[],
  options?: { minDist?: number; closeThreshold?: number }
): Polygon | null {
  const minDist = options?.minDist ?? 3;
  const closeThreshold = options?.closeThreshold ?? 10;

  if (stroke.length < 3) return null;

  const simplified = simplifyStroke(stroke, minDist);
  if (simplified.length < 3) return null;

  const vertices = simplified.slice();

  // Close polygon if needed
  const first = vertices[0];
  const last = vertices[vertices.length - 1];
  if (Math.sqrt(dist2(first, last)) > closeThreshold) {
    vertices.push({ ...first });
  }

  if (vertices.length < 3) return null;

  // Ensure CCW orientation for consistency
  if (isClockwise(vertices)) {
    vertices.reverse();
  }

  return { vertices };
}

// ===== Concavity Detection =====

/**
 * Returns an array of booleans where each entry is true if the
 * vertex is concave, false if convex or flat.
 *
 * Assumes polygon vertices are in CCW order.
 */
export function findConcaveVertices(poly: Polygon): boolean[] {
  const vs = poly.vertices;
  const n = vs.length;
  const concave: boolean[] = new Array(n).fill(false);

  if (n < 3) return concave;

  const area = signedArea(vs);
  if (area === 0) return concave; // degenerate; treat as all non-concave

  const ccw = area > 0; // true if CCW

  for (let i = 0; i < n; i++) {
    const prev = vs[(i - 1 + n) % n];
    const curr = vs[i];
    const next = vs[(i + 1) % n];
    const z = cross(prev, curr, next);

    // For CCW polygon, z < 0 means concave; for CW, z > 0 means concave
    if ((ccw && z < 0) || (!ccw && z > 0)) {
      concave[i] = true;
    }
  }

  return concave;
}

/**
 * Returns true if polygon has no concave vertices (i.e., is convex).
 */
export function isConvexPolygon(poly: Polygon): boolean {
  const concaveFlags = findConcaveVertices(poly);
  return !concaveFlags.some((c) => c);
}

// ===== Convex Decomposition via Ear Clipping (Triangulation) =====

/**
 * Triangulate a simple polygon using ear clipping.
 *
 * Returns an array of triangles (each triangle is a Polygon with 3 vertices).
 * Assumes no self-intersections.
 */
export function triangulateEarClipping(poly: Polygon): Polygon[] {
  const vs = poly.vertices.slice();
  const n = vs.length;
  if (n < 3) return [];

  // Work on indices
  const indices: number[] = [];
  for (let i = 0; i < n; i++) indices.push(i);

  // Ensure CCW
  if (isClockwise(vs)) {
    vs.reverse();
  }

  const triangles: Polygon[] = [];

  const isConvexAt = (iIdx: number): boolean => {
    const len = indices.length;
    const i = indices[iIdx];
    const prev = vs[indices[(iIdx - 1 + len) % len]];
    const curr = vs[i];
    const next = vs[indices[(iIdx + 1) % len]];
    const z = cross(prev, curr, next);
    // For CCW polygon, z > 0 means convex
    return z > 0;
  };

  const isEar = (iIdx: number): boolean => {
    const len = indices.length;
    const i = indices[iIdx];
    const prevIdx = indices[(iIdx - 1 + len) % len];
    const nextIdx = indices[(iIdx + 1) % len];

    const a = vs[prevIdx];
    const b = vs[i];
    const c = vs[nextIdx];

    if (!isConvexAt(iIdx)) return false;

    // Check that no other vertex lies inside triangle (a, b, c)
    for (let j = 0; j < len; j++) {
      const k = indices[j];
      if (k === prevIdx || k === i || k === nextIdx) continue;
      const p = vs[k];
      if (pointInTriangle(p, a, b, c)) {
        return false;
      }
    }

    return true;
  };

  while (indices.length > 3) {
    let earFound = false;
    const len = indices.length;

    for (let i = 0; i < len; i++) {
      if (isEar(i)) {
        const prevIdx = indices[(i - 1 + len) % len];
        const currIdx = indices[i];
        const nextIdx = indices[(i + 1) % len];

        const tri: Polygon = {
          vertices: [vs[prevIdx], vs[currIdx], vs[nextIdx]],
        };
        triangles.push(tri);

        // Remove ear vertex
        indices.splice(i, 1);
        earFound = true;
        break;
      }
    }

    if (!earFound) {
      // Fallback: polygon is likely degenerate; stop to avoid infinite loop
      break;
    }
  }

  if (indices.length === 3) {
    const [i0, i1, i2] = indices;
    triangles.push({ vertices: [vs[i0], vs[i1], vs[i2]] });
  }

  return triangles;
}

/**
 * Decompose a polygon into convex parts. For the POC,
 * each triangle from triangulation is treated as a convex part.
 *
 * More advanced merging of adjacent triangles into larger convex
 * polygons can be added later if needed.
 */
export function decomposeToConvexParts(poly: Polygon): ConvexPart[] {
  if (poly.vertices.length < 3) return [];

  if (isConvexPolygon(poly)) {
    return [{ vertices: poly.vertices.slice(), parentPolygonId: poly.id }];
  }

  const triangles = triangulateEarClipping(poly);
  return triangles.map((t, idx) => ({
    id: `${poly.id ?? "poly"}-part-${idx}`,
    parentPolygonId: poly.id,
    vertices: t.vertices,
  }));
}

// ===== Bounding Boxes =====

export function boundingBox(poly: Polygon): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of poly.vertices) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  return { minX, maxX, minY, maxY };
}

// ===== Convenience Wrapper for the UI Layer =====

/**
 * Given a stroke (raw freehand points), produce:
 * - a polygon
 * - its convex parts
 * - bounding boxes for each part
 *
 * This is exactly what the UI will want to call when a stroke finishes.
 */
export function strokeToConvexPartsAndBoxes(stroke: Point[]) {
  const poly = polygonFromStroke(stroke);
  if (!poly) {
    return {
      polygon: null as Polygon | null,
      convexParts: [] as ConvexPart[],
      boxes: [] as Box[],
      concaveFlags: [] as boolean[],
    };
  }

  const concaveFlags = findConcaveVertices(poly);
  const convexParts = decomposeToConvexParts(poly);
  const boxes = convexParts.map((cp) => boundingBox({ vertices: cp.vertices }));

  return {
    polygon: poly,
    convexParts,
    boxes,
    concaveFlags,
  };
}

