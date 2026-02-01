import {
  strokeToConvexPartsAndBoxes,
  Point,
} from "./geometry";

const stroke: Point[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 50 },
  { x: 50, y: 50 },
  { x: 50, y: 100 },
  { x: 0, y: 100 },
  { x: 0, y: 0 },  // closing back
];

const result = strokeToConvexPartsAndBoxes(stroke);

console.log("Polygon:", result.polygon);
console.log("Concave flags:", result.concaveFlags);
console.log("Convex parts:", result.convexParts.length);
console.log("Boxes:", result.boxes);

