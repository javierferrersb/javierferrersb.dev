import type { RGB } from '../data/colors';

/**
 * A wave that starts at one point and goes over the whole screen. In its front, a soft band of colour and a
 * grid of dots, as in the pictures. The page below shows its new colours behind the front.
 *
 * The colours are soft, so they are drawn small and then enlarged. That is much less work for a slow phone.
 */
const SHARED = `#version 300 es
precision highp float;
uniform vec2 size, origin; // in CSS pixels, from the top left
uniform float time, front, strength, border, cell, soft, veil, scale;
uniform vec3 colors[4], bars;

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
float turnAt(vec2 p) {
  vec2 away = p - origin;
  return atan(away.y, away.x) / 6.2831853;
}
// How far a place is behind the front. The front is not a perfect circle.
float behindAt(vec2 p) {
  return front - distance(p, origin) + (noise(p * 0.009 + time) - 0.5) * 36.0;
}
// The bars of a phone are at the top and the bottom, and nothing can go behind them. So the wave ends softly there.
float endingAt(vec2 p) {
  return soft * (1.0 - smoothstep(0.0, 30.0, min(p.y, size.y - p.y)));
}`;

/** One triangle over everything. */
const EVERYWHERE = `${SHARED}
out vec2 place; // from 0 to 1, from the top left
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  place = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The soft colours, in the small picture. */
const GLOW = `${SHARED}
in vec2 place;
out vec4 pixel;

// The colour that stays at the border of the screen after the front went by. It moves, and its width is not even.
float borderAt(vec2 p, float behind) {
  vec2 inside = min(p, size - p);
  float width = mix(5.0, min(84.0, size.x * 0.1), smoothstep(0.3, 0.8, noise(p * 0.005 + vec2(time * 0.7, -time * 0.5))));
  // Both sides count in a corner, so that it is round.
  vec2 near = exp(-pow(max(inside, 0.0) / width, vec2(2.0)));
  return (1.0 - (1.0 - near.x) * (1.0 - near.y)) * smoothstep(0.0, 90.0, behind) * border;
}

void main() {
  vec2 p = place * size;
  pixel = vec4(0);
  float behind = behindAt(p);
  if (behind < -150.0) return;
  float rim = borderAt(p, behind);
  if (behind > 760.0 && rim < 0.004) return;

  vec3 color = hue(turnAt(p) * 2.0 + noise(p * 0.004 + time * 0.5) * 0.7 + behind * 0.0011);
  // All colours meet at the origin, so there is only one of them near it.
  color = mix(colors[0], color, smoothstep(10.0, 130.0, distance(p, origin)));

  // The band has a bright ring in it, and a long tail that ends softly.
  float ends = 1.0 - smoothstep(440.0, 760.0, behind);
  float band = behind < 0.0 ? exp(-pow(behind / 52.0, 2.0)) * smoothstep(-150.0, -40.0, behind) : exp(-behind / 170.0);
  float ring = exp(-pow((behind - 16.0) / 20.0, 2.0));
  float cover = (0.78 * band + 0.2 * ring) * strength * ends;
  color = mix(color, vec3(1), 0.62 * ring);

  vec2 middle = p - size * 0.5;
  vec3 rimColor = hue(atan(middle.x, -middle.y) / 3.1415927 + noise(p * 0.006 + time * 0.4) * 0.4 - time * 0.16);
  float both = cover + rim * 0.86 * (1.0 - cover);
  pixel = vec4(mix(rimColor, color, cover / max(both, 0.001)) * both, both);
}`;

/** The small picture on the screen. On a phone, the veil hides the end of the page below it at the bars. */
const ENLARGE = `${SHARED}
uniform sampler2D glow;
in vec2 place;
out vec4 pixel;
void main() {
  float ending = endingAt(place * size);
  pixel = mix(texture(glow, vec2(place.x, 1.0 - place.y)) * (1.0 - ending), vec4(bars, 1), veil * ending);
}`;

/** The small dots of the site, in the tail of the wave. Each one is a point, so its size and colour are calculated one time. */
const DOTS = `${SHARED}
out vec4 color;
out float radius;
void main() {
  int across = int(ceil(size.x / cell));
  vec2 center = (vec2(gl_VertexID % across, gl_VertexID / across) + 0.5) * cell;
  float behind = behindAt(center);
  float light = smoothstep(20.0, 110.0, behind) * exp(-behind / 260.0) * (1.0 - smoothstep(440.0, 760.0, behind)) * strength;
  float cover = smoothstep(0.05, 0.3, light) * 0.6 * (1.0 - endingAt(center));
  color = vec4(hue(turnAt(center) * 2.0 + 0.3 + behind * 0.0016), 1) * cover;
  radius = cell * 0.4 * light * scale;
  gl_PointSize = 2.0 * radius + 2.0;
  // A dot with no colour goes outside the screen.
  gl_Position = cover < 0.004 ? vec4(2, 2, 2, 1) : vec4(center.x / size.x * 2.0 - 1.0, 1.0 - center.y / size.y * 2.0, 0.0, 1.0);
}`;
const DOT = `#version 300 es
precision mediump float;
in vec4 color;
in float radius;
out vec4 pixel;
void main() {
  float away = length(gl_PointCoord - 0.5) * (2.0 * radius + 2.0);
  pixel = color * clamp(radius + 0.5 - away, 0.0, 1.0);
}`;

/** Pixels of the small picture for each CSS pixel. */
const SMALL = 0.5;

export interface Wave {
  canvas: HTMLCanvasElement;
  /** False after the browser took the drawing away, for example to save memory. */
  works(): boolean;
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

  // All programs are sent before the first answer is read, so the browser can prepare them at the same time.
  const programs = [
    [EVERYWHERE, GLOW],
    [EVERYWHERE, ENLARGE],
    [DOTS, DOT],
  ].map((sources) => {
    const program = gl.createProgram();
    sources.forEach((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    return program;
  });
  const picture = gl.createTexture();
  const small = gl.createFramebuffer();
  let ready: { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }[] | undefined;
  let [width, dots, fresh] = [0, 0, true];
  let part = [0, 0];

  /** Gives every program the same values. */
  const set = (values: Record<string, number | number[]>) => {
    ready ??= programs.map((program) => {
      const known = new Map<string, WebGLUniformLocation | null>();
      const at = (name: string) => {
        if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
        return known.get(name)!;
      };
      return { program, at };
    });
    for (const { program, at } of ready) {
      gl.useProgram(program);
      for (const [name, value] of Object.entries(values)) {
        if (typeof value === 'number') gl.uniform1f(at(name), value);
        else if (value.length === 2) gl.uniform2fv(at(name), value);
        else gl.uniform3fv(at(name), value);
      }
    }
  };
  const shares = (color: number[]) => color.map((part) => part / 255);

  return {
    canvas,
    works: () => !gl.isContextLost(),
    start([x, y], colors) {
      const { clientWidth, clientHeight: height } = document.documentElement;
      width = clientWidth;
      const scale = Math.min(devicePixelRatio || 1, 2);
      const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
      if (canvas.width !== w || canvas.height !== h || fresh) {
        [canvas.width, canvas.height, fresh] = [w, h, false];
        part = [Math.ceil(width * SMALL), Math.ceil(height * SMALL)];
        gl.bindTexture(gl.TEXTURE_2D, picture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, part[0], part[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [name, value] of [
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
          gl.texParameteri(gl.TEXTURE_2D, name, value);
        gl.bindFramebuffer(gl.FRAMEBUFFER, small);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
      }
      const cell = width > 760 ? 11 : 8;
      dots = Math.ceil(width / cell) * Math.ceil(height / cell);
      set({
        origin: [x, y],
        scale,
        cell,
        soft: matchMedia('(pointer: coarse)').matches ? 1 : 0,
        colors: shares(colors.flat()),
      });
    },
    draw({ time, front, strength, border, veil, bars }) {
      // The height of the screen changes a little while the bar of a phone opens.
      const height = canvas.clientHeight || document.documentElement.clientHeight;
      set({ size: [width, height], time, front, strength, border, veil, bars: shares(bars) });
      const [glow, enlarge, points] = ready!;
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, small);
      gl.viewport(0, 0, part[0], part[1]);
      gl.useProgram(glow.program);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(enlarge.program);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (strength < 0.01) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(points.program);
      gl.drawArrays(gl.POINTS, 0, dots);
    },
  };
}
