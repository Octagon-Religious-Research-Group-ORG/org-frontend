import { CEILING, PAPER } from './arc'
import type { Force } from './arc'
import type { HandLook } from './hand'

/**
 * The field: ORG's octagon as light, eight-fold everywhere, in the eight tones of its sectors. Nested octagons
 * travel slowly outward; as `fold` rises, each sector becomes a mirror and the figure inside it a kaleidoscope.
 *
 * It is drawn new from the octagon's geometry. ORG's mark itself is never turned, bent or recoloured.
 *
 * Every point passes the ceiling at the end of the shader, so whatever is added above it, no point can be
 * brighter than CEILING says.
 */
const VERTEX =
  '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, lean;
uniform vec2 wake[4];    // the hand, and three points that follow it
uniform float touch;     // how much of the hand is there
uniform vec4 force;      // lit, breath, fold, wild
uniform vec4 words;      // the column of words: left, right, how soft its edge is, 1 if there is one
uniform float time, travel, room, ink;
uniform vec3 ground;     // the page's own ground, as linear light
out vec4 colour;
const float PI = 3.14159265;
const float WEDGE = PI / 8.;

vec3 tone(float h) {     // the eight sectors, from the top round to the right, as linear light
  h = fract(h) * 8.;
  vec3 c[8] = vec3[8](
    vec3(.10, .05, 1.), vec3(.32, .05, 1.), vec3(.85, .04, .95), vec3(1., .04, .42),
    vec3(1., .22, .03), vec3(1., .66, .04), vec3(.12, .90, .10), vec3(.03, .62, .95));
  int i = int(h);
  return mix(c[i], c[(i + 1) % 8], smoothstep(0., 1., fract(h)));
}
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec2 mirror(vec2 p) {    // into one half of one sector: sixteen mirrors, eight-fold
  float a = atan(p.y, p.x);
  a = abs(mod(a + WEDGE, 2. * WEDGE) - WEDGE);
  return length(p) * vec2(cos(a), sin(a));
}
float line(float d, float px, float wide) {   // d and px in the same units
  float x = abs(d) / px;
  return exp(-x * x / (2. * wide * wide)) + .15 * exp(-x / (wide * 6.));
}

// The hand in the field: what is near is drawn along with it, stirred a little, and opens under it. It moves the
// figure only; how bright a point may be is decided at the end, as everywhere.
vec2 swim(vec2 q) {
  for (int i = 0; i < 3; i++) {
    vec2 pull = wake[i] - wake[i + 1];
    vec2 d = q - wake[i + 1];
    float w = touch * exp(-dot(d, d) * 3.2);
    q -= pull * w * .5;
    q = wake[i + 1] + turn(1.4 * w * (pull.x * d.y - pull.y * d.x)) * (q - wake[i + 1]);
  }
  vec2 d = q - wake[0];
  return q - d * .34 * touch * exp(-dot(d, d) * 2.6);
}

void main() {
  float unit = 2. / min(size.x, size.y);
  vec2 q = (gl_FragCoord.xy - .5 * size) * unit;
  vec2 hand = q - wake[0];
  float near = touch * exp(-dot(hand, hand) * 4.);
  q = swim(q) - lean * .20;
  float lit = force.x, fold = force.z, wild = force.w;
  float far = length(q);
  vec3 light = vec3(0.);

  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float depth = fract(k / 4. + travel);             // 0 far away, 1 passing the reader
    float shown = pow(sin(PI * depth), 2.);
    float scale = exp(mix(1.5, -1.1, depth));
    float spin = fold * (time * .012 * (mod(k, 2.) * 2. - 1.));
    float bend = wild * .5 * sin(time * .10 - far * 1.5 + k * 1.6);
    vec2 p = turn(spin + bend) * (q - lean * .24 * depth) * scale;
    p *= 1. + .05 * force.y * sin(time * .55 - far * 1.4 + k);
    float px = unit * scale;
    float wide = 1. + 1.8 * depth;
    float angle = atan(p.x, p.y) / (2. * PI);         // 0 at the top
    vec2 m = mirror(p);
    float rim = m.x;                                  // how far out, counted in octagons
    float sum = 0.;

    // the plain octagons, and the spokes to their corners
    float ring = abs(mod(rim, .34) - .17) - .17;
    sum += (.75 - .35 * fold) * line(ring, px, wide * .8);
    float spoke = abs(m.y * cos(WEDGE) - m.x * sin(WEDGE));
    sum += .28 * line(spoke, px, wide * .7);

    // the kaleidoscope: the sector folded into itself five times
    float hueShift = 0.;
    if (fold > .001) {
      vec2 v = m; float s = 1.; float glow = 0.;
      for (int n = 0; n < 5; n++) {
        v = abs(v) - vec2(.36 + .05 * sin(time * .07 + k), .13 + .05 * sin(time * .05 + float(n)));
        v = turn(.7854 + .22 * sin(time * .043 + float(n) * 1.3) + .3 * wild * sin(time * .06 + k)) * v * 1.42;
        s *= 1.42;
        float edge = max(abs(v.x), abs(v.y));
        edge = max(edge, (abs(v.x) + abs(v.y)) * .7071) - .42;   // an octagon again, at every size
        glow += line(edge / s, px, wide * .75) * (.75 - .08 * float(n));
        hueShift += .035 * sin(v.x * 1.7);
      }
      sum += fold * glow * .8;
      sum += fold * .06 * smoothstep(.0, 1., .5 + .5 * sin(length(v) * 1.6 - time * .2));
    }
    vec3 hue = tone(angle - time * .004 * fold + rim * .10 * fold + hueShift * (1. + wild) + k * .125 * fold + near * .10);
    light += shown * hue * sum * (1. + .5 * near);
  }
  // the light at the middle, and a breath of each sector's own tone behind everything
  light += tone(atan(q.x, q.y) / (2. * PI)) * (.03 + .05 * lit) * exp(-far * .7);
  light += vec3(.35, .55, 1.) * .22 * fold * exp(-far * far * 18.);

  float inside = smoothstep(words.x - words.z, words.x + words.z * .2, gl_FragCoord.x)
               * (1. - smoothstep(words.y - words.z * .2, words.y + words.z, gl_FragCoord.x)) * words.w;
  float top = mix(mix(${CEILING.page.toFixed(3)}, ${CEILING.words.toFixed(3)}, inside), ${CEILING.room.toFixed(3)}, room) * .97;
  light *= .8 * pow(top / ${CEILING.room.toFixed(3)}, .7);                     // dark stays between the lines, whatever the ceiling
  float bright = dot(light, vec3(.2126, .7152, .0722));
  light *= pow(1. + pow(bright / top, 4.), -.25);
  bright = dot(light, vec3(.2126, .7152, .0722));
  // a colour that would leave the screen's range is let go toward grey of the same brightness, never clipped
  float most = max(light.r, max(light.g, light.b));
  if (most > 1.) light = mix(vec3(bright), light, (1. - bright) / (most - bright));
  vec3 dark = light * lit + ground * (1. - bright * lit);
  // on a light page: the same figure as ink, and never darker than the floor
  float paper = dot(ground, vec3(.2126, .7152, .0722));
  float least = mix(${PAPER.page.toFixed(2)}, ${PAPER.words.toFixed(2)}, inside);
  vec3 dye = ground * mix(vec3(1.), light / max(max(light.r, max(light.g, light.b)), 1e-4), min(1., 1.15 * bright / top));
  float deep = dot(dye, vec3(.2126, .7152, .0722));
  dye = mix(dye, ground, clamp((least - deep) / max(paper - deep, 1e-4), 0., 1.));
  light = mix(dark, mix(ground, dye, lit), ink);
  vec3 s = mix(12.92 * light, 1.055 * pow(max(light, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, light));
  // half a step of noise, so that a slow glow has no bands
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  colour = vec4(s + grain / 255., 1.);
}`

export type Words = { left: number; right: number }

export type Look = {
  force: Force
  time: number
  travel: number
  room: number
  hand: HandLook
  /** The page's own ground, red, green and blue from 0 to 255. */
  ground: [number, number, number]
  /** Where the words stand across the window, in CSS pixels; null where there are none. */
  words: Words | null
}

const NAMES = [
  'size',
  'lean',
  'wake',
  'touch',
  'force',
  'words',
  'time',
  'travel',
  'room',
  'ink',
  'ground',
] as const

const linear = (v: number) =>
  v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4

export function isLight([r, g, b]: Look['ground']): boolean {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) > 0.5
}

export type Field = {
  canvas: HTMLCanvasElement
  /** `scale` is the part of the screen's own pixels that is drawn. */
  fit: (scale: number) => void
  draw: (look: Look) => void
  dispose: () => void
}

/** However large the screen, never more points than this. */
const MOST_POINTS = 1_100_000

/** The field on a fresh canvas, or null where the browser cannot draw it. */
export function createField(onLost: () => void): Field | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'org-mode-field'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  })
  if (!gl) return null

  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  )
  const a = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(a)
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  const at = Object.fromEntries(
    NAMES.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof NAMES)[number], WebGLUniformLocation | null>

  const lost = (event: Event) => {
    event.preventDefault()
    onLost()
  }
  canvas.addEventListener('webglcontextlost', lost)

  return {
    canvas,
    fit(scale) {
      const box = { w: window.innerWidth, h: window.innerHeight }
      const ratio = scale * Math.min(window.devicePixelRatio || 1, 1.5)
      const kept = Math.min(
        1,
        Math.sqrt(MOST_POINTS / (box.w * box.h * ratio ** 2)),
      )
      canvas.width = Math.max(1, Math.round(box.w * ratio * kept))
      canvas.height = Math.max(1, Math.round(box.h * ratio * kept))
      gl.viewport(0, 0, canvas.width, canvas.height)
    },
    draw({ force, time, travel, room, hand, words, ground }) {
      const px = canvas.width / Math.max(1, window.innerWidth)
      gl.uniform2f(at.size, canvas.width, canvas.height)
      gl.uniform2f(at.lean, hand.lean.x, hand.lean.y)
      gl.uniform2fv(
        at.wake,
        hand.wake.flatMap((p) => [p.x, p.y]),
      )
      gl.uniform1f(at.touch, hand.touch)
      gl.uniform4f(at.force, force.lit, force.breath, force.fold, force.wild)
      gl.uniform4f(
        at.words,
        (words?.left ?? 0) * px,
        (words?.right ?? 0) * px,
        90 * px,
        words ? 1 : 0,
      )
      gl.uniform1f(at.time, time)
      gl.uniform1f(at.travel, travel)
      gl.uniform1f(at.room, room)
      const [r, g, b] = ground.map(linear)
      gl.uniform3f(at.ground, r, g, b)
      gl.uniform1f(at.ink, isLight(ground) ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    },
  }
}
