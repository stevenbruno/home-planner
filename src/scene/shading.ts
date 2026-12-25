import * as THREE from 'three';

// Changes to three.js's own shaders. Import this before anything is drawn.

function patch(chunk: 'lights_fragment_maps' | 'lights_fragment_begin', from: RegExp, to: string) {
  const before = THREE.ShaderChunk[chunk];
  THREE.ShaderChunk[chunk] = before.replace(from, to);
  if (THREE.ShaderChunk[chunk] === before) console.warn(`three.js changed: ${chunk} no longer matches ${from}`);
}

// The probes in bounce.ts already say how much light reaches a surface from all around, room by room.
// Without this the reflected picture of a room would light it a second time.
patch('lights_fragment_maps', /irradiance \+= getIBLIrradiance\( geometryNormal \);/, '');

// Skips lights that are off, out of reach or behind the surface, along with their shadows. Working them out anyway takes half
// the time of a frame. Hiding a light that is off would do too, but then every shader has to be built again, which takes seconds.
patch('lights_fragment_begin', /get(?:Point|Spot|Directional)LightInfo\([^;]*;/g,
  '$& directLight.visible = directLight.visible && directLight.color != vec3( 0.0 ) && dot( geometryNormal, directLight.direction ) > 0.0;');
patch('lights_fragment_begin', /RE_Direct\( directLight,/g, 'if ( directLight.visible ) $&');
