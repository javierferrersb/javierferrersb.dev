import { getCollection } from 'astro:content';

/** All projects, in the order of the home page. */
export const allProjects = async () => (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
