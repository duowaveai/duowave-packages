// The looks as data alone, without their pictures: what the types and the lists are made of. What each is good for is
// told to the model by the skill (skill/looks/index.json).

/** Painted flat, each in a manner of its own (remotion/scenes). */
export type FlatId = 'ink' | 'riso' | 'pixel' | 'papercut' | 'glass' | 'ascii' | 'toon';
/** Places with light and depth, taken by a camera (remotion/depth). */
export type DepthId = 'night' | 'puppet' | 'island' | 'tape' | 'station';
export type LookId = FlatId | DepthId;

export const FLAT: FlatId[] = ['ink', 'riso', 'pixel', 'papercut', 'glass', 'ascii', 'toon'];
export const DEEP: DepthId[] = ['night', 'puppet', 'island', 'tape', 'station'];
export const LOOK_IDS: LookId[] = [...FLAT, ...DEEP];
export const isDeep = (look?: string): look is DepthId => (DEEP as string[]).includes(look ?? '');
