import type { ToolId } from '../../features/editor/tools.ts';
import type { IconName } from '../Icon.tsx';

export type NavId = 'home' | 'projects' | 'settings' | 'batch' | 'collage' | ToolId;

export const TOOLS: { id: ToolId; label: string; icon: IconName; group: 'tools' | 'style' }[] = [
  { id: 'resize', label: 'Resize & crop', icon: 'resize', group: 'tools' },
  { id: 'compress', label: 'Compress', icon: 'compress', group: 'tools' },
  { id: 'upscale', label: 'Upscale', icon: 'upscale', group: 'tools' },
  { id: 'ai', label: 'AI edits', icon: 'sparkles', group: 'tools' },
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
};

export function routeFor(id: NavId, project?: string | null): { pathname: string; params?: Record<string, string> } {
  const page = PAGES[id];
  if (page) return { pathname: page };
  return { pathname: '/editor', params: { ...(project ? { project } : {}), tool: id } };
}
