import WFCModel from "../2_WFC/1_Model/wfcModel.js";
import IMAGES from "../2_WFC/2_Input/images.js";
import TILEMAP from "../4_Phaser/3_Utils/tilemap.js";

const model = new WFCModel().learn(IMAGES.FORESTS, 2);
const tinytown = TILEMAP["tiny_town"];

/**
 * @param {import("../6_Types/regionGeometryTypes.js").Region|import("../6_Types/regionGeometryTypes.js").BoundingBox} regionOrBox
 * @returns {TilemapImage}
 */
export default function generateForest(regionOrBox) {
  const boundingBox = regionOrBox && regionOrBox.boundingBox ? regionOrBox.boundingBox : regionOrBox;
  model.clearSetTiles();

  // make a void border around the bounding box
  // this will ensure our generated forest is contained within the bounding box
  for(let i = 0; i < boundingBox.width + 2; i++){
    model.setTile(i, 0, tinytown.VOID);                        // top border
    model.setTile(i, boundingBox.height + 1, tinytown.VOID);   // bottom border
  }

  for(let i = 0; i < boundingBox.height + 2; i++){
    model.setTile(0, i, tinytown.VOID);                        // left border
    model.setTile(boundingBox.width + 1, i, tinytown.VOID);    // right border
  }

  const forest = model.generate(boundingBox.width + 2, boundingBox.height + 2, 10, false, false);
  
  if (!forest){ 
    console.error("Contradiction created");
    return false;
  }

  // trim void border
  forest.pop();     // removes bottom border
  forest.shift();   // removes top border
  for(let row of forest){
    row.pop();      // removes right border
    row.shift();    // removes left border
  }

  return forest;
}