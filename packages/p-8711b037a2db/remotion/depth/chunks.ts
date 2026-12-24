// What is changed in the shaders of three itself, all in one place. If a new version of three has other words there, the
// place says so at once instead of drawing something else.

import * as THREE from 'three';

/** The part of the spread light of the place's own picture that is taken: the rest comes from the walls (place.ts, `back`). */
export const REST = 0.24;

const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
const change = (name: string, was: string | RegExp, now: string) => {
  const text = chunks[name] ?? '';
  const next = text.replace(was, now);
  if (next === text) throw new Error(`the shaders of three ${THREE.REVISION} are others: "${name}"`);
  chunks[name] = next;
};

// The light that has come back more than once is taken from the picture of the place, its shine whole and its spread in part.
change('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', `iblIrradiance += ${REST.toFixed(2)} * getIBLIrradiance( geometryNormal );`);
// A lamp has a size: what is right beside it is not lit without end. The power of the distance above two is that size in metres.
change('lights_pars_begin', 'float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );', 'float ownSize = max( decayExponent - 2.0, 0.0 ); float distanceFalloff = 1.0 / ( lightDistance * lightDistance + ownSize * ownSize + 0.0001 );');
// The lamps move between the drawings of a picture, so their shadows are soft already: one look at a shadow is enough, not five.
change('shadowmap_pars_fragment', /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[\s\S]*?\) \* 0\.2;/, 'shadow = texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) );');
change('shadowmap_pars_fragment', /float texelSize = shadowRadius \/ shadowMapSize\.x;[\s\S]*?\) \* 0\.2;/, 'shadow = texture( shadowMap, vec4( bd3D, dp ) );');
// A lamp that is off, or whose cone goes past, is not reckoned at all.
change('lights_fragment_begin', /RE_Direct\( directLight,/g, 'if ( directLight.visible ) RE_Direct( directLight,');
