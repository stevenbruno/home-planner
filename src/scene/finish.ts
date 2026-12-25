import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Enough for every pixel of a laptop screen. The limit keeps very large windows from using too much graphics memory. */
const MOST_PIXELS = 8_000_000;
/** While the picture moves, it is drawn as sharply as 30 frames per second allow. */
const MOVING_PIXELS = 1_800_000;
const BLOOMS = 5;

const VERTEX = `
varying vec2 at;
void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DEPTH = `
varying vec2 at;
uniform sampler2D depth;
uniform mat4 unproject;
/**
 * Where the surface seen at a point of the picture is, from the camera. The position is that of the depth pixel itself: pairing
 * its depth with a point beside it bends flat walls into stripes. Points often fall right between pixels, where rounding would
 * pick either one, so they are nudged to always pick the same.
 */
vec3 seenAt(vec2 uv) {
  ivec2 size = textureSize(depth, 0);
  ivec2 pick = clamp(ivec2(floor(uv * vec2(size) + 0.25)), ivec2(0), size - 1);
  vec2 center = (vec2(pick) + 0.5) / vec2(size);
  vec4 p = unproject * vec4(vec3(center, texelFetch(depth, pick, 0).r) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
float noise() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }`;

/** Next to the distance, how much of the light from all around reaches each spot. Creases and places where things touch get less. */
const OCCLUSION = `${DEPTH}
uniform vec2 pixel;
uniform float reach, scale;
vec3 slope(vec3 p, vec2 by) {
  vec3 a = seenAt(at + by) - p, b = p - seenAt(at - by);
  return abs(a.z) < abs(b.z) ? a : b;
}
void main() {
  if (textureLod(depth, at, 0.0).r >= 1.0) { gl_FragColor = vec4(1.0, 1e4, 0.0, 1.0); return; }
  vec3 p = seenAt(at);
  vec3 normal = normalize(cross(slope(p, vec2(pixel.x, 0.0)), slope(p, vec2(0.0, pixel.y))));
  float spin = noise() * 6.2831853, hidden = 0.0;
  float wide = min(reach * scale / -p.z, 0.22);
  for (int k = 0; k < SAMPLES; k++) {
    float share = (float(k) + 0.5) / float(SAMPLES), turn = float(k) * 2.3999632 + spin;
    vec2 uv = at + share * wide * vec2(cos(turn) * pixel.x / pixel.y, sin(turn));
    if (uv != clamp(uv, 0.0, 1.0)) continue;
    vec3 to = seenAt(uv) - p;
    float far = length(to);
    hidden += max(0.0, dot(normal, to) / (far + 0.01) - 0.1) * (1.0 - smoothstep(0.5 * reach, 1.6 * reach, far));
  }
  gl_FragColor = vec4(exp(-3.4 * hidden / float(SAMPLES)), -p.z, 0.0, 1.0);
}`;

/** Evens out the grain, without crossing from one thing to another behind it. */
const SOFTEN = `
varying vec2 at;
uniform sampler2D source;
uniform vec2 pixel;
void main() {
  float here = textureLod(source, at, 0.0).g, sum = 0.0, total = 0.0;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
    vec2 near = textureLod(source, at + vec2(x, y) * pixel, 0.0).rg;
    float w = exp(-abs(near.g - here) / (0.012 * here + 0.2));
    sum += w * near.r;
    total += w;
  }
  gl_FragColor = vec4(sum / total);
}`;

/** Halves a picture. The first time, only what is brighter than paper in full light gets through. */
const SHRINK = `
varying vec2 at;
uniform sampler2D source;
uniform vec2 pixel;
uniform float least;
void main() {
  vec3 sum = vec3(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec3 c = min(textureLod(source, at + vec2(x, y) * pixel, 0.0).rgb, 12.0);
    sum += c * float((2 - abs(x)) * (2 - abs(y))) / 16.0;
  }
  float most = max(sum.r, max(sum.g, sum.b));
  gl_FragColor = vec4(sum * max(0.0, most - least) / (most + 1e-4), 1.0);
}`;

/** Exposes the picture like a photograph. Paint keeps its hue; only highlights are compressed. */
const PRINT = `
varying vec2 at;
uniform sampler2D picture, occlusion, bloom, before;
uniform float exposure, vignette, old;
vec3 develop(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  const float start = 0.72;
  if (peak < start) return c;
  float most = 1.0 - (1.0 - start) * (1.0 - start) / (peak + 1.0 - 2.0 * start);
  c *= most / peak;
  return mix(c, vec3(most), 1.0 - 1.0 / (0.15 * (peak - most) + 1.0));
}
void main() {
  vec4 seen = texture2D(picture, at);
  vec3 c = seen.rgb / max(seen.a, 1e-3);
  float open = texture2D(occlusion, at).r;
  // Bright surfaces are lit directly or bounce light into their own creases, so they darken less.
  c *= mix(vec3(open), vec3(1.0), clamp(c * 0.3, 0.0, 0.6));
  c = develop((c + 0.05 * texture2D(bloom, at).rgb) * exposure);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.12);
  c *= 1.0 - vignette * dot(at - 0.5, at - 0.5);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(c * seen.a, seen.a);
  if (old > 0.0) gl_FragColor = mix(gl_FragColor, texture2D(before, at), old);
}`;

type Uniforms = Record<string, THREE.IUniform>;

function pass(fragmentShader: string, uniforms: Uniforms, extra: THREE.ShaderMaterialParameters = {}) {
  return new FullScreenQuad(new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra,
  }));
}

const target = (options: THREE.RenderTargetOptions = {}) =>
  new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });

/** The pictures that one frame is made of. */
class Layers {
  readonly picture = target({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) });
  readonly rough = target();
  readonly occlusion = target();
  readonly blooms = Array.from({ length: BLOOMS }, () => target());

  setSize(x: number, y: number) {
    const fit = (t: THREE.WebGLRenderTarget, by: number) => t.setSize(Math.max(1, Math.ceil(x / by)), Math.max(1, Math.ceil(y / by)));
    fit(this.picture, 1);
    fit(this.rough, 2);
    fit(this.occlusion, 2);
    this.blooms.forEach((t, k) => fit(t, 2 << k));
  }
}

/** Draws the scene with full brightness range, then finishes it: contact shadows, glow, exposure and contrast. */
export class Finish {
  exposure = 1;
  vignette = 0;

  /** One set for each level of detail, so that starting and stopping to move does not have to make them anew. */
  private readonly sharp = new Layers();
  private readonly soft = new Layers();
  /** What was on screen when a fade began, and a spare for when another begins before it ends. */
  private before = [target({ type: THREE.UnsignedByteType }), target({ type: THREE.UnsignedByteType })];
  private fadeMs = 0;
  /** When the fade began. It waits for the first new picture, which can take a while to draw. */
  private fadeFrom: number | null = null;
  private drawn = false;

  private readonly shared = {
    depth: { value: null as THREE.Texture | null }, unproject: { value: new THREE.Matrix4() }, pixel: { value: new THREE.Vector2() },
  };
  private readonly occlude = pass(OCCLUSION, { ...this.shared, reach: { value: 15 }, scale: { value: 1 } }, { defines: { SAMPLES: 10 } });
  private readonly soften = pass(SOFTEN, { pixel: this.shared.pixel, source: { value: null as THREE.Texture | null } });
  private readonly glow = { source: { value: null as THREE.Texture | null }, pixel: { value: new THREE.Vector2() }, least: { value: 0 } };
  private readonly shrink = pass(SHRINK, this.glow);
  private readonly grow = pass(SHRINK, this.glow, { blending: THREE.AdditiveBlending });
  private readonly developed = {
    picture: { value: null as THREE.Texture | null }, occlusion: { value: null as THREE.Texture | null }, bloom: { value: null as THREE.Texture | null },
    before: { value: null as THREE.Texture | null }, old: { value: 0 },
    exposure: { value: 1 }, vignette: { value: 0 },
  };
  private readonly print = pass(PRINT, this.developed);

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  setSize(width: number, height: number) {
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (width * height)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    const { x, y } = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const less = Math.max(1, Math.sqrt(x * y / MOVING_PIXELS));
    this.sharp.setSize(x, y);
    this.soft.setSize(x / less, y / less);
    for (const t of this.before) t.setSize(x, y);
    this.stopFade();
    this.drawn = false;
  }

  get fading() {
    return this.fadeMs > 0;
  }

  /** Blends from what is on screen now to whatever is drawn next. */
  fade(ms: number) {
    if (!this.drawn) return;
    this.before.reverse();
    this.show(this.before[0]);
    this.developed.before.value = this.before[0].texture;
    this.fadeMs = ms;
    this.fadeFrom = null;
    this.developed.old.value = 1;
  }

  stopFade() {
    this.fadeMs = this.developed.old.value = 0;
  }

  /** Draws the next step of a fade. The scene itself is not drawn again. */
  advanceFade() {
    this.fadeFrom ??= performance.now();
    const t = Math.min(1, (performance.now() - this.fadeFrom) / this.fadeMs);
    this.developed.old.value = 1 - t * t * (3 - 2 * t);
    if (t === 1) this.stopFade();
    this.show(null);
  }

  private show(to: THREE.WebGLRenderTarget | null) {
    this.renderer.setRenderTarget(to);
    this.print.render(this.renderer);
  }

  /** Builds the shaders of everything in the scene, also of what is hidden, so that nothing stalls when it first appears. */
  prepare(scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer.setRenderTarget(this.sharp.picture);
    this.renderer.compile(scene, camera);
    this.renderer.setRenderTarget(null);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, moving = false) {
    const { renderer, shared, glow, developed } = this;
    const { picture, rough, occlusion, blooms } = moving ? this.soft : this.sharp;
    const draw = (quad: FullScreenQuad, to: THREE.WebGLRenderTarget | null) => {
      renderer.setRenderTarget(to);
      quad.render(renderer);
    };
    renderer.setRenderTarget(picture);
    renderer.render(scene, camera);

    shared.depth.value = picture.depthTexture;
    shared.unproject.value.copy(camera.projectionMatrixInverse);
    shared.pixel.value.set(1 / rough.width, 1 / rough.height);
    (this.occlude.material as THREE.ShaderMaterial).uniforms.scale.value = camera.projectionMatrix.elements[5] / 2;
    draw(this.occlude, rough);
    (this.soften.material as THREE.ShaderMaterial).uniforms.source.value = rough.texture;
    draw(this.soften, occlusion);

    const sample = (from: THREE.WebGLRenderTarget, least: number) => {
      glow.source.value = from.texture;
      glow.pixel.value.set(1 / from.width, 1 / from.height);
      glow.least.value = least;
    };
    blooms.forEach((to, k) => {
      sample(blooms[k - 1] ?? picture, k ? 0 : 1.2 / this.exposure);
      draw(this.shrink, to);
    });
    renderer.autoClear = false;
    for (let k = BLOOMS - 1; k > 0; k--) {
      sample(blooms[k], 0);
      draw(this.grow, blooms[k - 1]);
    }
    renderer.autoClear = true;

    developed.picture.value = picture.texture;
    developed.occlusion.value = occlusion.texture;
    developed.bloom.value = blooms[0].texture;
    developed.exposure.value = this.exposure;
    developed.vignette.value = this.vignette;
    this.drawn = true;
    if (this.fading) this.advanceFade();
    else this.show(null);
  }
}
