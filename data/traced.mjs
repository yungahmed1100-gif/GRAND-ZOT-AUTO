// Features hand-traced from satellite views, because OpenStreetMap lacks them.
// Units: metres. Origin = the house (22.9126 N, 57.6758 E), +x east, +z south.
const view = (metresPerPixel, offsetX) => (pts) =>
  pts.map(([px, py]) => [(px - 640) * metresPerPixel + offsetX, (py - 356) * metresPerPixel]);
const near = view(0.162, 0); // closest view, centred on the house
const mid = view(0.206, -92.3); // centred on the neighbouring compound
const wide = view(0.546, -92.3);

export const tracedBuildings = [
  { k: 'shed', h: 3.4, p: near([[245, 212], [262, 205], [355, 246], [342, 266]]) },
  { k: 'shed', h: 3, p: near([[368, 290], [408, 294], [408, 350], [368, 352]]) },
  { k: 'villa', h: 7.6, p: near([[785, 155], [882, 195], [838, 335], [752, 290]]) },
  { k: 'warehouse', h: 5, p: near([[1042, 122], [1092, 128], [1048, 325], [992, 316]]) },
  { k: 'villa', h: 7.4, p: mid([[580, 245], [672, 255], [662, 335], [582, 330]]) },
  { k: 'villa', h: 3.8, p: mid([[622, 398], [715, 402], [715, 436], [626, 436]]) },
  { k: 'warehouse', h: 6, p: mid([[480, 378], [594, 390], [570, 545], [478, 485]]) },
  { k: 'villa', h: 4, p: mid([[715, 565], [785, 600], [762, 650], [695, 602]]) },
  { k: 'villa', h: 7.8, p: wide([[925, 438], [966, 455], [948, 522], [904, 503]]) },
  { k: 'villa', h: 7.2, p: wide([[718, 555], [765, 578], [745, 618], [705, 592]]) },
  { k: 'warehouse', h: 8, p: wide([[232, 330], [408, 312], [414, 384], [236, 396]]) },
  { k: 'warehouse', h: 8, p: wide([[226, 272], [384, 250], [386, 308], [232, 322]]) },
];

export const tracedOrchards = [
  near([[598, 485], [690, 482], [720, 440], [850, 500], [925, 565], [905, 690], [565, 690]]),
  near([[310, 280], [345, 280], [430, 680], [385, 690]]),
  wide([[740, 100], [860, 105], [845, 260], [738, 250]]),
  wide([[875, 170], [945, 175], [935, 235], [870, 220]]),
  wide([[898, 525], [990, 465], [985, 580], [885, 535]]),
];
export const tracedPitch = wide([[1030, 540], [1165, 535], [1175, 650], [1040, 655]]);
