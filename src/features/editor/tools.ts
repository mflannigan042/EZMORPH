/** The tools in the editor workspace. Crop lives inside Resize. Export is a tool on phones only; computers keep its button in view. */
export const TOOL_IDS = ['resize', 'compress', 'upscale', 'ai', 'background', 'border', 'filter', 'text', 'stickers', 'export'] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export const isToolId = (v: unknown): v is ToolId => typeof v === 'string' && (TOOL_IDS as readonly string[]).includes(v);

/** Tools that need a paid plan. Their buttons carry a star everywhere and are locked on Free. The server checks the plan too. */
const PREMIUM_TOOLS: readonly ToolId[] = ['upscale', 'ai'];

export const isPremiumTool = (id: string): boolean => (PREMIUM_TOOLS as readonly string[]).includes(id);

/** True when this person can't open the tool: it is a paid one and they are on Free. */
export const isLocked = (id: string, isPaid: boolean): boolean => !isPaid && isPremiumTool(id);

/** What the paid-only tools do, by the names on their buttons, for the plan step in onboarding. */
export const PREMIUM_FEATURES = 'AI Expand, Swap background, Remove background, Remove object and Upscale';
