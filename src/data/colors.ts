export type RGB = [red: number, green: number, blue: number];
export interface Shades {
  /** The weakest dots of the silk. */
  low: RGB;
  /** The main colour: the strongest dots, links and marks. */
  high: RGB;
  /** The light that runs along the stripes of the silk. */
  glint: RGB;
}
interface Colors {
  label: string;
  light: Shades;
  dark: Shades;
  /** The four colours of the wave that brings these colours to the page. */
  wave: [RGB, RGB, RGB, RGB];
}

/** The usual colours of the page. */
export const usual: Colors = {
  label: 'Blue',
  light: { low: [196, 201, 212], high: [31, 92, 255], glint: [31, 92, 255] },
  dark: { low: [30, 44, 92], high: [126, 166, 255], glint: [126, 166, 255] },
  wave: [[31, 92, 255], [94, 160, 255], [122, 96, 255], [70, 200, 235]],
};

/** The colours that each small flag at the end of the page gives to the site. */
export const flags = {
  valencia: {
    label: 'Valencia',
    light: { low: [226, 211, 184], high: [184, 92, 0], glint: [245, 170, 0] },
    dark: { low: [84, 56, 18], high: [255, 190, 61], glint: [255, 222, 130] },
    wave: [[247, 181, 0], [214, 40, 57], [40, 96, 214], [255, 140, 40]],
  },
  madrid: {
    label: 'Madrid',
    light: { low: [226, 200, 206], high: [200, 16, 46], glint: [238, 74, 100] },
    dark: { low: [92, 28, 42], high: [255, 112, 128], glint: [255, 226, 230] },
    wave: [[200, 16, 46], [255, 128, 146], [255, 214, 220], [226, 44, 104]],
  },
  spain: {
    label: 'Spain',
    light: { low: [232, 206, 190], high: [204, 34, 28], glint: [247, 173, 0] },
    dark: { low: [96, 32, 22], high: [255, 116, 92], glint: [255, 203, 46] },
    wave: [[214, 26, 40], [247, 181, 0], [255, 110, 40], [255, 214, 90]],
  },
  europe: {
    label: 'European Union',
    light: { low: [192, 200, 224], high: [0, 51, 153], glint: [245, 178, 0] },
    dark: { low: [30, 42, 110], high: [140, 160, 255], glint: [255, 212, 64] },
    wave: [[0, 51, 153], [50, 100, 230], [255, 204, 0], [98, 80, 220]],
  },
} satisfies Record<string, Colors>;

export type Flag = keyof typeof flags;
export const isFlag = (name?: string | null): name is Flag => !!name && Object.hasOwn(flags, name);
