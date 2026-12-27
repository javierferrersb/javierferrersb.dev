import type { Context } from '../src/scripts/drawing/tools';

type Call = (...values: any[]) => unknown;
interface Options {
  /** The size in dots. */
  cols?: number;
  rows?: number;
  /** What to do for some methods of the canvas. */
  calls?: Record<string, Call>;
  /** Hears about every other method that a picture calls. */
  other?: (name: string, values: unknown[]) => void;
  /** Hears about every property that a picture sets. */
  set?: (name: string, value: any) => void;
}

/** The space for one dot, in pixels. */
export const DOT = 6;

/** A canvas that draws nothing, and tells a test what a picture does with it. */
export const fakeCanvas = ({ cols = 66, rows = 35, calls = {}, other, set }: Options = {}) => {
  const canvas = { width: cols * DOT, height: rows * DOT };
  const known: Record<string, unknown> = { canvas, getTransform: () => ({ a: DOT, e: 0, f: 0 }), ...calls };
  return new Proxy({} as Record<string, unknown>, {
    get: (_, name: string) => known[name] ?? ((...values: unknown[]) => other?.(name, values)),
    set: (_, name: string, value) => {
      set?.(name, value);
      return true;
    },
  }) as unknown as Context;
};
