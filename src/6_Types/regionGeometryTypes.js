/**
 * Region geometry contract (additive / optional).
 *
 * Coordinate convention:
 * - boundingBox coordinates are in WORLD TILE coordinates.
 * - geometry.local coordinates are in LOCAL TILE coordinates, where (0,0) is boundingBox.topLeft.
 */

/**
 * @typedef {{x:number, y:number}} Point
 */

/**
 * @typedef {Object} BoundingBox
 * @property {Point} topLeft
 * @property {Point} bottomRight
 * @property {number} width
 * @property {number} height
 */

/**
 * @typedef {Object} RegionGeometryLocal
 * @property {Point[]=} outer            - Optional outer boundary polygon in local coords
 * @property {Point[][]=} holes          - Optional hole polygons in local coords
 * @property {Point[][]=} convexParts    - Optional convex decomposition (polygons)
 * @property {{minX:number,maxX:number,minY:number,maxY:number}[]=} rectParts - Optional rectangle decomposition
 * @property {boolean[][]=} mask         - Optional occupancy mask inside boundingBox (true = inside region)
 */

/**
 * @typedef {Object} RegionGeometry
 * @property {1} version
 * @property {RegionGeometryLocal} local
 * @property {{from:("sketch"|"layout"), notes?:string}=} source
 */

/**
 * @typedef {Object} Region
 * @property {string} type
 * @property {BoundingBox} boundingBox
 * @property {number|string=} color
 * @property {Point[]=} trace
 * @property {RegionGeometry=} geometry
 */

export {};
