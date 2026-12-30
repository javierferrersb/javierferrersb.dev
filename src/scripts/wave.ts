import type { RGB } from '../data/colors';

/**
 * A wave that starts at one point and goes over the whole screen. In its front, a soft band of colour and a
 * grid of dots, as in the pictures. The page below shows its new colours behind the front.
 */
const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, origin; // in CSS pixels, from the top left
uniform float scale, rows, time, front, strength, border, cell, soft, veil;
uniform vec3 colors[4], bars;
out vec4 pixel;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
vec3 hue(float x) {
  x = fract(x) * 4.0;
  int i = int(x);
  return mix(colors[i], colors[(i + 1) % 4], smoothstep(0.0, 1.0, fract(x)));
}
// How far a place is behind the front. The front is not a perfect circle.
float behindAt(vec2 p) {
  return front - distance(p, origin) + (noise(p * 0.009 + time) - 0.5) * 36.0;
}

// The colour that stays at the border of the screen after the front went by. It moves, and its width is not even.
float borderAt(vec2 p, float behind) {
  vec2 inside = min(p, size - p);
  float width = mix(5.0, min(84.0, size.x * 0.1), smoothstep(0.3, 0.8, noise(p * 0.005 + vec2(time * 0.7, -time * 0.5))));
  // Both sides count in a corner, so that it is round.
  vec2 near = exp(-pow(max(inside, 0.0) / width, vec2(2.0)));
  float line = exp(-max(min(inside.x, inside.y), 0.0) / 1.8);
  return max(1.0 - (1.0 - near.x) * (1.0 - near.y), line) * smoothstep(0.0, 90.0, behind) * border;
}

void main() {
  // The height of the screen changes a little while the bar of a phone opens.
  vec2 p = vec2(gl_FragCoord.x / scale, size.y * (1.0 - gl_FragCoord.y / rows));
  // The bars of a phone are at the top and the bottom, and nothing can go behind them. So the wave ends softly there,
  // and the veil hides the end of the page below it.
  float ending = soft * (1.0 - smoothstep(0.0, 30.0, min(p.y, size.y - p.y)));
  float edge = veil * ending;
  float behind = behindAt(p);
  float rim = borderAt(p, behind);
  // Nothing to draw far from the front.
  if (behind < -150.0 || (behind > 760.0 && rim < 0.004)) {
    pixel = vec4(bars * edge, edge);
    return;
  }

  vec2 away = p - origin;
  float turn = atan(away.y, away.x) / 6.2831853;
  vec3 color = hue(turn * 2.0 + noise(p * 0.004 + time * 0.5) * 0.7 + behind * 0.0011);
  // All colours meet at the origin, so there is only one of them near it.
  color = mix(colors[0], color, smoothstep(10.0, 130.0, length(away)));

  // The band has a bright ring in it, and a long tail that ends softly.
  float ends = 1.0 - smoothstep(440.0, 760.0, behind);
  float band = behind < 0.0 ? exp(-pow(behind / 52.0, 2.0)) * smoothstep(-150.0, -40.0, behind) : exp(-behind / 170.0);
  float ring = exp(-pow((behind - 16.0) / 20.0, 2.0));
  float cover = (0.78 * band + 0.2 * ring) * strength * ends;
  color = mix(color, vec3(1), 0.62 * ring);

  vec2 middle = p - size * 0.5;
  vec3 rimColor = hue(atan(middle.x, -middle.y) / 3.1415927 + noise(p * 0.006 + time * 0.4) * 0.4 - time * 0.16);
  float both = cover + rim * 0.86 * (1.0 - cover);
  color = mix(rimColor, color, cover / max(both, 0.001));
  cover = both;

  // The small dots of the site, in the tail of the wave. Each dot has one size, so it stays round.
  vec2 center = (floor(p / cell) + 0.5) * cell;
  float late = behindAt(center);
  float light = smoothstep(20.0, 110.0, late) * exp(-late / 260.0) * ends * strength;
  float dot = clamp((cell * 0.4 * light - distance(p, center)) * scale + 0.5, 0.0, 1.0) * smoothstep(0.05, 0.3, light) * 0.7;
  color = mix(color, hue(turn * 2.0 + 0.3 + late * 0.0016), dot);
  cover = max(cover, dot);

  cover *= 1.0 - ending;
  pixel = mix(vec4(color * cover, cover), vec4(bars, 1), edge);
}`;

const UNIFORMS = ['size', 'origin', 'scale', 'rows', 'time', 'front', 'strength', 'border', 'cell', 'soft', 'veil', 'bars', 'colors'] as const;

export interface Wave {
  canvas: HTMLCanvasElement;
  /** Puts the wave at a place of the screen. */
  start(origin: [number, number], colors: RGB[]): void;
  /**
   * `front` is the radius of the wave in CSS pixels. `strength` is for its colour, and `border` for what stays at the border.
   * On a phone, `veil` is how much the top and the bottom of the page have the colour `bars`.
   */
  draw(moment: { time: number; front: number; strength: number; border: number; veil: number; bars: RGB }): void;
}

/** Gives nothing if the browser has no WebGL 2. */
export function wave(): Wave | undefined {
  const canvas = document.createElement('canvas');
  canvas.className = 'wave';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  let wide = 0;
  // The first drawing of a program takes the longest, so it happens here, with nothing to see.
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  return {
    canvas,
    start([x, y], colors) {
      const { clientWidth: width, clientHeight: height } = document.documentElement;
      const scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      wide = width;
      gl.uniform1f(at.rows, canvas.height);
      gl.uniform2f(at.origin, x, y);
      gl.uniform1f(at.scale, scale);
      gl.uniform1f(at.soft, matchMedia('(pointer: coarse)').matches ? 1 : 0);
      gl.uniform1f(at.cell, width > 760 ? 11 : 8);
      gl.uniform3fv(at.colors, colors.flat().map((part) => part / 255));
    },
    draw({ time, front, strength, border, veil, bars }) {
      gl.uniform2f(at.size, wide, canvas.clientHeight || document.documentElement.clientHeight);
      gl.uniform1f(at.veil, veil);
      gl.uniform3fv(at.bars, bars.map((part) => part / 255));
      gl.uniform1f(at.time, time);
      gl.uniform1f(at.front, front);
      gl.uniform1f(at.strength, strength);
      gl.uniform1f(at.border, border);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
