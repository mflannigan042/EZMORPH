import type { ProjectMeta } from './types.ts';

const MAX_NAME = 60;
/** What a pasted picture is called by the browser: it says nothing about the photo. */
const GENERIC = /^(image|blob|photo|untitled)$/i;
/** Long random names a phone gives a picked photo's copy. */
const RANDOM = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A project's name from the photo's file name: no folder and no extension. Undefined when it would tell a person nothing. */
export function nameFromFile(fileName: string | null | undefined): string | undefined {
  const base = (fileName ?? '').split(/[\\/]/).pop() ?? '';
  const name = base.replace(/\.[a-z0-9]{2,5}$/i, '').trim().slice(0, MAX_NAME).trim();
  return !name || GENERIC.test(name) || RANDOM.test(name) ? undefined : name;
}

/** The name of a photo made from another one ("Beach, AI edit"). A second one is not named twice. */
export function madeFrom(name: string | undefined, how: string): string | undefined {
  if (!name) return undefined;
  return name.endsWith(`, ${how}`) ? name : `${name}, ${how}`;
}

/** What a saved photo is called: its file name, or the day it was added when it has none (and for projects saved before names). */
export function projectTitle(p: Pick<ProjectMeta, 'name' | 'createdAt'>): string {
  return p.name || `Photo, ${new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
