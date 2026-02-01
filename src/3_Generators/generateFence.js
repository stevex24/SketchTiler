import WFCModel from "../2_WFC/1_Model/wfcModel.js";
import IMAGES from "../2_WFC/2_Input/images.js";
import TILEMAP from "../4_Phaser/3_Utils/tilemap.js";

const model = new WFCModel().learn(IMAGES.FENCES, 2);
const tinytown = TILEMAP["tiny_town"];

/**
 * @param {import("../6_Types/regionGeometryTypes.js").Region|import("../6_Types/regionGeometryTypes.js").BoundingBox} regionOrBox
 * @returns {TilemapImage}
 */
export default function generateFence(regionOrBox) {
  const boundingBox = regionOrBox && regionOrBox.boundingBox ? regionOrBox.boundingBox : regionOrBox;
  const geometry = regionOrBox?.geometry;

  model.clearSetTiles();

  const { width, height } = boundingBox;
  model.setTile(0, 0, tinytown.FENCE_TOP_LEFT);
  model.setTile(width-1, 0, tinytown.FENCE_TOP_RIGHT);
  model.setTile(0, height-1, tinytown.FENCE_BOTTOM_LEFT);
  model.setTile(width-1, height-1, tinytown.FENCE_BOTTOM_RIGHT);

  // generate fence
  const fence = model.generate(boundingBox.width, boundingBox.height, 10, false, false);

  if (!fence){ 
    console.error("Contradiction created");
    return false;
  }

  // Stage 4A: optional geometry mask clipping (no-op unless mask exists)
  if (geometry?.local?.mask) {
    const mask = geometry.local.mask;
    for (let y = 0; y < boundingBox.height; y++) {
      for (let x = 0; x < boundingBox.width; x++) {
        if (!mask[y]?.[x]) {
          fence[y][x] = 0;
        }
      }
    }
  }

  // Stage 4A: optional geometry mask clipping (no-op unless mask exists)
  if (geometry?.local?.mask) {
    const mask = geometry.local.mask;
    for (let y = 0; y < boundingBox.height; y++) {
      for (let x = 0; x < boundingBox.width; x++) {
        if (!mask[y]?.[x]) {
          fence[y][x] = 0;
        }
      }
    }
  }

  return fence;
}
