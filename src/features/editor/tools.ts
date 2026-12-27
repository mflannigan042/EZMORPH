/** The tools in the editor workspace. Crop lives inside Resize. */
export const TOOL_IDS = ['resize', 'compress', 'upscale', 'ai', 'background', 'border', 'filter', 'text', 'stickers'] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export const isToolId = (v: unknown): v is ToolId => typeof v === 'string' && (TOOL_IDS as readonly string[]).includes(v);
