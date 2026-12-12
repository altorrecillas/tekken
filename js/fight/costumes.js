// Costumes: the fighters' clothes in other colours (js/materials.js applyCostume). The first is the main one (the outfit
// of the photo, unless it says otherwise: Alejandro's is recoloured); the second is chosen at the select screen (and given to the second player of a mirror match, so the two
// can be told apart); the third, the champion's, is unlocked by winning the arcade with that fighter.
// Garments by name (the meshes of the built fighter): hue = degrees round the colour wheel (sat / val scale the
// saturation and the value), dye = a new colour (sRGB) keeping the fabric's shading, base = the luminance (linear) of
// the garment's original colour.
// A themed costume has garments of its own (outfit: the folder assets/chars/<id>/<outfit>/, built by
// tools/pipeline/costumepart.py; js/charloader.js loadOutfitData): it comes after the others, so that the indices
// already sent online or saved with an arcade run keep meaning the same costume.
export const COSTUMES = {
  // (his main one the navy blue polo, the user's choice; the yellow one of the photo second)
  alejandro: [
    { name: 'POLO AZUL', parts: { shirt: { hue: 182, sat: 0.9, val: 0.55 }, collar: { hue: 182, sat: 0.9, val: 0.55 }, shorts: { dye: [0.78, 0.72, 0.6], base: 0.13 } } },
    { name: 'POLO AMARILLO' },
    { name: 'CAMPEÓN', champ: true, parts: { shirt: { dye: [0.08, 0.08, 0.09], base: 0.56 }, collar: { dye: [0.08, 0.08, 0.09], base: 0.56 }, shorts: { dye: [0.86, 0.66, 0.2], base: 0.13 } } },
    // (his running kit: the orange technical tee with his race bib, RECORDS ON across the back)
    { name: 'RUNNER', outfit: 'run' },
  ],
  // (his navy polo of most of his photos; the black one with grey tipping of the others)
  aleix: [
    { name: 'POLO AZUL' },
    { name: 'POLO NEGRO', parts: { shirt: { dye: [0.06, 0.06, 0.065], base: 0.012 }, collar: { dye: [0.06, 0.06, 0.065], base: 0.012 }, pants: { dye: [0.2, 0.2, 0.22], base: 0.009 } } },
    { name: 'CAMPEÓN', champ: true, parts: { shirt: { dye: [0.86, 0.66, 0.2], base: 0.012 }, collar: { dye: [0.86, 0.66, 0.2], base: 0.012 }, pants: { dye: [0.08, 0.08, 0.09], base: 0.009 } } },
    // (El Gamer: a charcoal hoodie with a generic neon game controller printed on the chest, the hood down his back)
    { name: 'GAMER', outfit: 'gamer' },
  ],
  camilo: [
    { name: 'ORIGINAL' },
    { name: 'VERDE', parts: { shirt: { hue: 140, sat: 0.95, val: 0.9 }, shorts: { dye: [0.12, 0.16, 0.34], base: 0.0012 } } },
    { name: 'CAMPEÓN', champ: true, parts: { shirt: { dye: [0.86, 0.66, 0.2], base: 0.13 }, shorts: { dye: [0.06, 0.06, 0.07], base: 0.0012 } } },
    // (the gym's tank top: DOMINADAS POWA across the chest)
    { name: 'GIMNASIO', outfit: 'gym' },
  ],
  rafa: [
    { name: 'ORIGINAL' },
    { name: 'NARANJA', parts: { shirt: { hue: -62, sat: 1.0, val: 0.95 }, shorts: { dye: [0.32, 0.33, 0.36], base: 0.0012 } } },
    { name: 'CAMPEÓN', champ: true, parts: { shirt: { dye: [0.86, 0.66, 0.2], base: 0.7 }, shorts: { dye: [0.06, 0.06, 0.07], base: 0.0012 } } },
    // (his running club's white singlet with the red sash, the crest and his race bib, C.A. VISTA ALEGRE across the back)
    { name: 'CLUB DE ATLETISMO', outfit: 'club' },
  ],
  zapponi: [
    { name: 'ORIGINAL' },
    { name: 'BURDEOS', parts: { shirt: { hue: 128, sat: 0.9, val: 1.0 } } },
    { name: 'CAMPEÓN', champ: true, parts: { shirt: { dye: [0.86, 0.66, 0.2], base: 0.019 }, shorts: { dye: [0.86, 0.66, 0.2], base: 0.0012 } } },
    // (the road cyclist: a close-fitting yellow and black jersey with its full zip, black bib shorts; no running vest)
    { name: 'CICLISTA', outfit: 'bici' },
  ],
  dani: [
    { name: 'ORIGINAL' },
    { name: 'ROJO', parts: { shirt: { hue: 128, sat: 0.9, val: 1.1 }, shorts: { val: 0.4, sat: 0.6 } } },
    { name: 'CAMPEÓN', champ: true, parts: { shirt: { dye: [0.86, 0.66, 0.2], base: 0.02 }, shorts: { dye: [0.08, 0.08, 0.09], base: 0.2 } } },
    // (the tennis player: white piqué polo, white shorts, towelling wristbands and headband, tools/pipeline/headband.py)
    { name: 'TENISTA', outfit: 'tenis' },
  ],
  noemi: [
    { name: 'ORIGINAL' },
    { name: 'AZUL', parts: { jacket: { dye: [0.58, 0.76, 0.94], base: 0.85 }, top: { dye: [0.16, 0.24, 0.5], base: 0.34 }, pants: { dye: [0.2, 0.3, 0.62], base: 0.0072 } } },
    { name: 'CAMPEÓN', champ: true, parts: { jacket: { dye: [0.86, 0.66, 0.2], base: 0.85 }, top: { dye: [0.08, 0.08, 0.09], base: 0.34 }, pants: { dye: [0.08, 0.08, 0.09], base: 0.0072 } } },
    // (the alarm centre's polo she works in: CENTRAL DE ALARMAS on the chest, OPERADORA across the back)
    { name: 'CENTRAL DE ALARMAS', outfit: 'cra' },
    // (the Policía Nacional's patrol work uniform, Orden INT/430/2014 anexo I: navy polo tucked into the navy trousers
    // with leg pockets, the emblem and her number, the 2021 legend on the chest and back, the arm badge, black boots)
    { name: 'POLICÍA NACIONAL', outfit: 'policia' },
  ],
  // (his plates and his chrome head: blued black, or gold)
  orion: [
    { name: 'ORIGINAL' },
    { name: 'PAVONADO', parts: { armor: { dye: [0.13, 0.13, 0.15], base: 0.38 }, skull: { dye: [0.13, 0.13, 0.15], base: 0.4 }, head: { dye: [0.16, 0.16, 0.18], base: 0.42 } } },
    { name: 'CAMPEÓN', champ: true, parts: { armor: { dye: [0.86, 0.66, 0.2], base: 0.38 }, skull: { dye: [0.86, 0.66, 0.2], base: 0.4 }, head: { dye: [0.9, 0.72, 0.28], base: 0.42 } } },
    // (the alarm technician: grey and safety-yellow plates, hazard stripes, TAMPER labels, amber lights;
    // tools/pipeline/robotgen.py ROBOT_THEME=tecnico)
    { name: 'TÉCNICO DE ALARMAS', outfit: 'tecnico' },
  ],
  // (her black sweatshirt and charcoal jeans; a grey sweatshirt with blue jeans; the champion's gold. The tee's hem
  // under the sweatshirt dyed with it, a shade darker. base: the median luminance (linear) of her shirt.jpg,
  // tee.jpg and pants.jpg)
  olsi: [
    { name: 'ORIGINAL' },
    { name: 'SUDADERA GRIS', parts: { shirt: { dye: [0.5, 0.5, 0.52], base: 0.0021 }, tee: { dye: [0.44, 0.44, 0.46], base: 0.0015 }, pants: { dye: [0.12, 0.17, 0.32], base: 0.021 } } },
    { name: 'CAMPEÓN', champ: true, parts: { shirt: { dye: [0.86, 0.66, 0.2], base: 0.0021 }, tee: { dye: [0.72, 0.54, 0.15], base: 0.0015 }, pants: { dye: [0.08, 0.08, 0.09], base: 0.021 } } },
  ],
};

export const costumesOf = (id) => COSTUMES[id] || [{ name: 'ORIGINAL' }];
// the costumes this player may wear (the champion's only once unlocked)
export function costumeChoices(id, unlocked = () => false) {
  return costumesOf(id).map((c, i) => i).filter((i) => !costumesOf(id)[i].champ || unlocked(id));
}
// the costume of the second player: another one than the first player's if both picked the same fighter
export function mirrorCostume(id1, c1, id2, c2, choices) {
  if (id1 !== id2 || c1 !== c2) return c2;
  const list = choices || costumesOf(id2).map((c, i) => i);
  return list.find((i) => i !== c1) ?? c2;
}
