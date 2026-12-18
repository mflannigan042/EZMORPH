import type { ProjectMeta } from './types';

/** How many exports the Recent exports row shows. */
export const RECENT_LIMIT = 12;

/** A project that has been exported at least once. */
export type ExportedProject = ProjectMeta & { exportedAt: number };

/** The projects that have been exported, newest export first, capped at `limit`. Nothing is deleted. */
export function recentExports(projects: ProjectMeta[], limit = RECENT_LIMIT): ExportedProject[] {
  return projects
    .filter((p): p is ExportedProject => typeof p.exportedAt === 'number')
    .sort((a, b) => b.exportedAt - a.exportedAt)
    .slice(0, limit);
}
