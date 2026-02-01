import WFCModel from "../2_WFC/1_Model/wfcModel.js";
import IMAGES from "../2_WFC/2_Input/images.js";
import TILEMAP from "../4_Phaser/3_Utils/tilemap.js";

const model = new WFCModel().learn(IMAGES.HOUSES, 2);
const tinytown = TILEMAP["tiny_town"];

/**
 * Backward-compatible generator:
 * - Accepts either a BoundingBox (legacy) OR a Region with { boundingBox, geometry? }.
 *
 * @param {import("../6_Types/regionGeometryTypes.js").Region|import("../6_Types/regionGeometryTypes.js").BoundingBox} regionOrBox
 * @returns {TilemapImage}
 */
export default function generateHouse(regionOrBox) {
  const boundingBox = regionOrBox && regionOrBox.boundingBox ? regionOrBox.boundingBox : regionOrBox;
  const { width, height } = boundingBox;
  const geometry = regionOrBox?.geometry;


  model.clearSetTiles();
  model.setTile(0, 0, tinytown.HOUSE_TOP_LEFT_TILES);
  model.setTile(width-1, 0, tinytown.HOUSE_TOP_RIGHT_TILES);
  model.setTile(0, height-1, tinytown.HOUSE_BOTTOM_LEFT_TILES);
  model.setTile(width-1, height-1, tinytown.HOUSE_BOTTOM_RIGHT_TILES);
  setDoorRandomlyAtBottom(width, height);

  const house = model.generate(width, height, 10, false, false);
  if (!house){ 
    console.error("Contradiction created");
    return false;
  }
    // Stage 4A: optional geometry mask clipping (no-op unless mask exists)
  if (geometry?.local?.mask) {
    const mask = geometry.local.mask;
    for (let y = 0; y < boundingBox.height; y++) {
      for (let x = 0; x < boundingBox.width; x++) {
        if (!mask[y]?.[x]) {
          house[y][x] = 0;
        }
      }
    }
  }

  return house;
}

function setDoorRandomlyAtBottom(width, height) {
  const x = randIntInRange(1, width-1);

  if (width === 3) {
    model.setTile(x, height-1, tinytown.HOUSE_DOOR_TILES);
  } else {
    if (x === width-2) {
      model.setTile(x, height-1, [...tinytown.HOUSE_DOOR_TILES, ...tinytown.HOUSE_DOUBLE_DOOR_RIGHT_TILES]);
    }
    else {
      model.setTile(x, height-1, [...tinytown.HOUSE_DOOR_TILES, ...tinytown.HOUSE_DOUBLE_DOOR_LEFT_TILES, ...tinytown.HOUSE_DOUBLE_DOOR_RIGHT_TILES]);
    }
  }
}

/**
 * Returns a random integer in the range [min, max). 
 * @param {number} min Must be an integer.
 * @param {number} max Must be an integer.
 * @returns {number}
*/
function randIntInRange(min, max) {
  return Math.floor(Math.random() * (max - min) + min);
}
