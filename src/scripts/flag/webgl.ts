import { palette } from '../motion';
import type { Grid, Painter } from '.';

/**
 * Runs once per dot, on the graphics chip. The dots stay on a fixed grid, and the flag shows only in
 * their size and colour: slow silk folds, with a burst of light that runs along each stripe.
 */
const VERTEX = `#version 300 es
precision highp float;
const float TURN = 6.283185307;
in vec3 dot; // x, y, and how strong the flag is there
uniform vec2 size;
uniform float time, front, cell, wave, zoom, scale;
uniform vec3 low, high, glint;
out vec3 color;
out float radius;

// Every stripe has its own speed.
float burstAt(float stripe, float along) {
  float own = mod(stripe, 12.0);
  float behind = fract(time * (0.25 + 0.05 * mod(own * 5.0, 4.0)) - along * 0.8 + own * 0.37);
  return smoothstep(0.0, 0.05, behind) * exp(-behind * 4.6);
}

void main() {
  float x = dot.x * zoom, y = dot.y * zoom;
  float bend = 0.9 * sin((y / 540.0 + x / (wave * 2.1) - time * 0.12) * TURN);
  float big = (x / wave + y / 1400.0 - time * 0.21) * TURN + bend;
  float across = (y / 480.0 + x / (wave * 1.6) - time * 0.17) * TURN;
  float phase = (y - sin(big) * wave * 0.1 - sin(across) * 28.6) / 110.0;
  float burst = burstAt(floor(phase + 0.25), dot.x / size.x);
  // Some graphics chips round the cosine to just below -1. A negative fold breaks pow(), and the dot flashes.
  float fold = max(0.0, 0.5 + 0.5 * cos(big + 0.6 * sin(across)));
  // A stripe gets wider where its burst is.
  float stripe = smoothstep(-0.65 - burst * 0.5, 0.8 - burst * 0.5, sin(phase * TURN));
  float light = min(1.0, stripe * (0.14 + 0.42 * pow(fold, 1.4) + 0.75 * burst) + 0.06 * fold);

  // While the flag unrolls, there is nothing past its front edge.
  float gap = front - dot.x - dot.y * 0.25;
  light *= dot.z * smoothstep(0.0, 160.0, gap);

  radius = gap < 0.0 ? 0.0 : cell * (0.06 + 0.36 * light) * scale;
  color = mix(mix(low, high, light), glint, smoothstep(0.66, 0.86, light));
  gl_PointSize = 2.0 * radius + 2.0;
  gl_Position = vec4(dot.x / size.x * 2.0 - 1.0, 1.0 - dot.y / size.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec3 color;
in float radius;
out vec4 pixel;
void main() {
  float away = length(gl_PointCoord - 0.5) * (2.0 * radius + 2.0);
  float cover = clamp(radius + 0.5 - away, 0.0, 1.0) * step(0.01, radius);
  pixel = vec4(color * cover, cover);
}`;

const UNIFORMS = ['size', 'time', 'front', 'cell', 'wave', 'zoom', 'scale', 'low', 'high', 'glint'] as const;

/** Draws the flag on the graphics chip. Gives nothing if the browser has no WebGL 2. */
export function webgl(canvas: HTMLCanvasElement, restored: () => void): Painter | undefined {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;
  let at = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  let count = 0;

  const start = () => {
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
    gl.bindAttribLocation(program, 0, 'dot');
    gl.linkProgram(program);
    gl.useProgram(program);
    at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as typeof at;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  };

  start();
  // The system can take the graphics context away, for example when a phone sleeps.
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    start();
    restored();
  });

  return {
    place({ dots, width, height, cell, wave, zoom, scale }: Grid) {
      count = dots.length / 3;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dots), gl.STATIC_DRAW);
      gl.uniform2f(at.size, width, height);
      gl.uniform1f(at.cell, cell);
      gl.uniform1f(at.wave, wave);
      gl.uniform1f(at.zoom, zoom);
      gl.uniform1f(at.scale, scale);
    },
    color() {
      const colors = palette();
      for (const name of ['low', 'high', 'glint'] as const) gl.uniform3fv(at[name], colors[name].map((part) => part / 255));
    },
    draw(time, front) {
      gl.uniform1f(at.time, time);
      gl.uniform1f(at.front, front);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, count);
    },
  };
}
