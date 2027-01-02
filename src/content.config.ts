import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    /** One line for the project list. */
    summary: z.string(),
    /** For the list on a phone, if the summary does not fit on one line there. */
    short: z.string().optional(),
    /** Short date for the project list. */
    year: z.string(),
    period: z.string(),
    /** Where it was made, when it was not a personal project. */
    context: z.string().optional(),
    /** Shown after the place when it was made in a group. */
    label: z.string().optional(),
    group: z.enum(['personal', 'playground', 'university']),
    order: z.number(),
    /** The name of its dot picture in src/scripts/pictures. */
    figure: z.string(),
    built: z.array(z.string()).default([]),
    /** The technical part, in short pieces. Facts from the code or the paper of the project. The playground has none. */
    details: z.array(z.object({ name: z.string(), text: z.string() })).default([]),
    links: z.array(z.object({ label: z.string(), href: z.url() })).default([]),
    /** Screenshots, with an optional version for dark mode. A `whole` one is not cropped in the large row of the playground. */
    shots: z.array(z.object({ src: image(), dark: image().optional(), alt: z.string(), whole: z.boolean().default(false) })).default([]),
    /** An upright phone recording in public/projects. */
    video: z.object({ src: z.string(), poster: image(), alt: z.string() }).optional(),
  }).refine(({ group, built, details }) => group === 'playground' || (built.length > 0 && details.length >= 3), 'Only a project of the playground can do without its technical details.'),
});

export const collections = { projects };
