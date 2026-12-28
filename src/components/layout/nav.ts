import type { ToolId } from '../../features/editor/tools.ts';
import type { IconName } from '../Icon.tsx';

export type NavId = 'home' | 'projects' | 'settings' | 'batch' | 'collage' | 'video' | ToolId;

export const TOOLS: { id: ToolId; label: string; icon: IconName; group: 'tools' | 'style' | 'phone' }[] = [
  // Only in the phone's tool strip, and first so it is in sight when a photo opens.
  { id: 'export', label: 'Export', icon: 'download', group: 'phone' },
  { id: 'resize', label: 'Resize & crop', icon: 'resize', group: 'tools' },
  { id: 'compress', label: 'Compress', icon: 'compress', group: 'tools' },
  { id: 'upscale', label: 'Upscale', icon: 'upscale', group: 'tools' },
  { id: 'ai', label: 'AI edits', icon: 'sparkles', group: 'tools' },
  { id: 'background', label: 'Background', icon: 'background', group: 'style' },
  { id: 'border', label: 'Border', icon: 'border', group: 'style' },
  { id: 'filter', label: 'Filters', icon: 'filter', group: 'style' },
  { id: 'text', label: 'Text', icon: 'text', group: 'style' },
  { id: 'stickers', label: 'Stickers', icon: 'sticker', group: 'style' },
];

const PAGES: Partial<Record<NavId, string>> = {
  home: '/home',
  projects: '/projects',
  settings: '/settings',
  batch: '/batch',
  collage: '/collage',
  video: '/video',
};

export function routeFor(id: NavId, project?: string | null): { pathname: string; params?: Record<string, string> } {
  const page = PAGES[id];
  if (page) return { pathname: page };
  return { pathname: '/editor', params: { ...(project ? { project } : {}), tool: id } };
}

/**
 * What a rail click does. On the editor, for its own project, picking a tool only changes the tool on that
 * screen, so undo history and the tool's settings survive. A tool with no photo open goes to Home, which asks
 * for a photo and then opens that tool. A page target (Home, Batch, ...) navigates, which returns to that page if it is already open instead of stacking a copy. Only an editor target is a push.
 */
export function railAction(
  pathname: string,
  currentProject: string | null | undefined,
  id: NavId,
  project?: string | null,
): 'setParams' | 'push' | 'start' | 'navigate' {
  if (PAGES[id]) return 'navigate';
  if (pathname !== '/editor') return project ? 'push' : 'start';
  return !project || project === currentProject ? 'setParams' : 'push';
}
