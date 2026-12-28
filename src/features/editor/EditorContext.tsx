import type { SkImage, SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { createContext, useContext, type ReactNode } from 'react';

import type { Tier } from '@/constants/plans';
import type { SizeGroup, SizePreset } from '@/constants/presets';
import type { AiOp, AiUsage } from '@/features/ai';
import type { UpscaleFactor } from '@/features/ai/upscale';

import type { Doc } from './doc';
import type { EditState } from './EditorCanvas';
import type { ExportFormat } from './exportFormat';
import type { Layer, TextLayer } from './layers';
import type { Adjustments } from './looks';
import type { ToolId } from './tools';
import type { SizeEstimate } from './useSizeEstimate';

/** The two views of the Resize tool. */
export type ResizeSub = 'size' | 'crop';
export const isResizeSub = (v: unknown): v is ResizeSub => v === 'size' || v === 'crop';

/** Making the file or files, or saving them. */
export type ExportStep = 'making' | 'saving';

/** Sizes before and after a finished enlargement, while its result is the open photo. */
export type UpscaleDone = { beforeW: number; beforeH: number; afterW: number; afterH: number };

/** What the editor's tool panels read and change. Built by the editor screen, which keeps all the state. */
export type EditorApi = {
  doc: Doc;
  edit: (patch: Partial<Doc>, key: string) => void;
  image: SkImage | null;
  /** The photo to draw on screen: `image`, or a smaller copy of a large one. Exports and sizes use `image`. */
  preview: SkImage | null;
  preset: SizePreset;
  /** "IG Portrait", or "IG Portrait · 3 slides". */
  label: string;
  state: EditState;
  fonts: SkTypefaceFontProvider | null;
  photoW: number;
  photoH: number;
  /** The open photo's address (what the size tiles draw), or null before one is chosen. */
  photoUri: string | number | null;
  /** The photo's own output size after rotation and crop; null until it is decoded. `scaled` when capped at 17 MP. */
  original: { width: number; height: number; scaled: boolean } | null;
  tool: ToolId;
  setTool: (tool: ToolId) => void;
  sub: ResizeSub;
  setSub: (sub: ResizeSub) => void;
  setStatus: (message: string | null) => void;
  rotateBy: (delta: 90 | -90) => void;
  setAdj: (patch: Partial<Adjustments>, key: string) => void;

  // Export settings
  sizeGroup: SizeGroup;
  setSizeGroup: (g: SizeGroup) => void;
  /** False while the side panel asks which platform; true once it shows the options. */
  platformChosen: boolean;
  setPlatformChosen: (on: boolean) => void;
  /** Sets the size tab to a platform and moves on to the options. */
  choosePlatform: (g: SizeGroup) => void;
  /** Slides the other platforms in over the side panel. */
  openPlatforms: () => void;
  format: ExportFormat;
  setFormat: (f: ExportFormat) => void;
  quality: number;
  setQuality: (q: number) => void;
  maxKB: number | null;
  setMaxKB: (kb: number | null) => void;
  customOn: boolean;
  setCustomOn: (on: boolean) => void;
  customText: string;
  setCustomText: (text: string) => void;

  /** The measured size of the file the current settings would save. Only measured while Compress is open. */
  estimate: SizeEstimate;
  /** Size in bytes of the photo's own file, or null when unknown. Only read while Compress is open. */
  originalBytes: number | null;
  /** Whether the canvas shows the before/after view for the open tool. Off again when the tool changes. */
  compare: boolean;
  setCompare: (on: boolean) => void;

  // Text and stickers
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  selected: Layer | null;
  updateLayer: (id: string, patch: Partial<TextLayer>, key: string) => void;
  addLayer: (layer: Layer) => void;
  deleteLayer: (id: string) => void;
  centerLayer: (layer: Layer) => void;

  // Exporting. On a computer Export and Copy live in the workspace's action bar; on a phone they are the Export tool.
  /** Makes the file or files and saves them. */
  exportPhoto: () => void;
  /** Puts the edit on the clipboard, or null where that isn't possible. */
  copyPhoto: (() => void) | null;
  /** The words on the Export button, and what it will save, for screen readers. */
  exportLabel: string;
  exportHint: string;
  /** True while an export, a copy or a size check runs. */
  exporting: boolean;
  /** Making the file or files (can be canceled), or saving them (can't). Null when idle. */
  exportStep: ExportStep | null;
  /** Stops the export or size check that is making files. Nothing is saved. */
  cancelExport: () => void;
  /** Makes the file or files the current settings would save, reports the size, and saves nothing. Shows as `sizeCheck`. */
  checkFileSize: () => Promise<void>;
  /**
   * The sentence the last Check file size produced ("This would save a 1080 × 1350 px JPG, ... Nothing was saved."),
   * only while nothing it depends on has changed. Null otherwise.
   */
  sizeCheck: string | null;

  // Plans
  /** On a paid plan. Free sees the AI tools as "See paid plans" (see src/constants/plans.ts). */
  isPaid: boolean;
  /** The plan: Free, Pro, Ultimate or Max, with its AI allowance and concurrency. */
  tier: Tier;
  /** Opens the plans screen (route /paywall). */
  openPlans: () => void;

  // AI
  aiOp: AiOp;
  setAiOp: (op: AiOp) => void;
  aiText: string;
  setAiText: (text: string) => void;
  aiBusy: boolean;
  aiUsage: AiUsage | null;
  upscaleFactors: UpscaleFactor[];
  chosenFactor: UpscaleFactor | undefined;
  setUpscaleFactor: (f: UpscaleFactor) => void;
  runAi: () => Promise<void>;
  runUpscale: () => Promise<void>;
  /** Set once an enlargement has finished and its result is open; null otherwise. */
  upscaleDone: UpscaleDone | null;

  // Previews
  /** The look id currently hovered in the Filter tab, to show it on the main image without committing. */
  hoverLookId: string | null;
  setHoverLookId: (id: string | null) => void;
};

const EditorContext = createContext<EditorApi | null>(null);

export function EditorProvider({ value, children }: { value: EditorApi; children: ReactNode }) {
  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

export function useEditor(): EditorApi {
  const api = useContext(EditorContext);
  if (!api) throw new Error('useEditor must be used inside an EditorProvider');
  return api;
}
