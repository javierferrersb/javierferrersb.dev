/**
 * The game of Slack to Spotify: a loop of eight steps, where each tap puts a note in or takes it out. It is silent until
 * someone presses the speaker. The notes come only while the picture moves, so nothing plays on after it closes.
 */
import { type Context, stamp } from '../drawing/tools';
import { Game } from './playable';

const STEPS = 8;
/** The notes from the top to the bottom, in hertz. All of them sound well together. */
const NOTES = [659.3, 523.3, 440, 329.6, 220];
const LEFT = -30;
const TOP = -15;
const PITCH = 6;
/** Seconds for one step. */
const STEP = 0.21;
const SPEAKER = ['...#...', '..##...', '####...', '####...', '####...', '..##...', '...#...'];
const WAVES = ['......', '....#.', '..#..#', '..#..#', '..#..#', '....#.', '......'];
const MUTE = ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'];

let sound: AudioContext | undefined;
const sing = (note: number) => {
  if (!sound) return;
  const [tone, volume] = [sound.createOscillator(), sound.createGain()];
  tone.type = 'triangle';
  tone.frequency.value = NOTES[note];
  const at = sound.currentTime;
  volume.gain.setValueAtTime(0.0001, at);
  volume.gain.exponentialRampToValueAtTime(0.16, at + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
  tone.connect(volume).connect(sound.destination);
  tone.start(at);
  tone.stop(at + 0.34);
};

export class Beats extends Game {
  private notes = new Set(['0,4', '2,2', '3,1', '4,4', '6,2']);
  private loud = false;
  private step = -1;
  private time = 0;

  private at(x: number, y: number) {
    if (x > 19) return 'speaker';
    const [col, row] = [Math.floor((x - LEFT + 1) / PITCH), Math.floor((y - TOP + 1) / PITCH)];
    return col >= 0 && col < STEPS && row >= 0 && row < NOTES.length ? `${col},${row}` : undefined;
  }
  over(x: number, y: number) {
    return this.at(x, y) ? ('tap' as const) : undefined;
  }
  tap(x: number, y: number) {
    const what = this.at(x, y);
    if (!what) return;
    if (what !== 'speaker') return void (this.notes.delete(what) || this.notes.add(what));
    this.loud = !this.loud;
    // A browser only lets a page make a sound after a press.
    if (this.loud) (sound ??= new AudioContext()).resume();
  }

  protected play(c: Context, passed: number) {
    this.time += passed;
    const step = Math.floor(this.time / STEP) % STEPS;
    const since = this.time % STEP;
    if (step !== this.step) {
      this.step = step;
      if (this.loud) NOTES.forEach((_, row) => this.notes.has(`${step},${row}`) && sing(row));
    }
    for (let col = 0; col < STEPS; col++)
      for (let row = 0; row < NOTES.length; row++) {
        const [x, y] = [LEFT + col * PITCH, TOP + row * PITCH];
        const now = col === step;
        if (this.notes.has(`${col},${row}`)) {
          const more = now && since < 0.14 ? 1 : 0;
          c.fillRect(x - more, y - more, 4 + 2 * more, 4 + 2 * more);
        } else {
          c.globalAlpha = now ? 1 : 0.45;
          c.fillRect(x + 1, y + 1, 2, 2);
          c.globalAlpha = 1;
        }
      }
    stamp(c, SPEAKER, 20, -4);
    stamp(c, this.loud ? WAVES : MUTE, this.loud ? 24 : 26, -4);
  }
}
