/** How far things are drawn, against the full distance, and whether small parts such as wheels and window frames cast shadows. Weak devices get less of both. */
export const VIEW = { reach: 1, fineShadows: true, /** Metres within which people's feet find the ground and they lean into turns. */ feet: 32, /** Metres within which cars rock on their springs. */ springs: 110, /** Strands of hair that move. */ hair: true };
/** A shorter distance for something shown by the square it stands in: never so short that the square he stands in goes missing. */
export const seen = (range: number, square: number): number => Math.max(Math.min(range, square), range * VIEW.reach);
