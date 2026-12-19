import type { SkImage, SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { createContext, useContext, type ReactNode } from 'react';

import type { SizeGroup, SizePreset } from '@/constants/presets';
import type { AiOp, AiUsage } from '@/features/ai';
import type { UpscaleFactor } from '@/features/ai/upscale';

import type { Doc } from './doc';
import type { EditState } from './EditorCanvas';
import type { ExportFormat } from './exportFormat';
import type { Layer, TextLayer } from './layers';
import type { Adjustments } from './looks';

/** What the editor's tool panels read and change. Built by the editor screen, which keeps all the state. */
export type EditorApi = {
  doc: Doc;
  edit: (patch: Partial<Doc>, key: string) => void;
  image: SkImage | null;
  preset: SizePreset;
  /** "IG Portrait", or "IG Portrait · 3 slides". */
  label: string;
  state: EditState;
  fonts: SkTypefaceFontProvider | null;
  photoW: number;
  photoH: number;
  setStatus: (message: string | null) => void;
  rotateBy: (delta: 90 | -90) => void;
  setAdj: (patch: Partial<Adjustments>, key: string) => void;

  // Export settings
  sizeGroup: SizeGroup;
  setSizeGroup: (g: SizeGroup) => void;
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

  // Text and stickers
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  selected: Layer | null;
  updateLayer: (id: string, patch: Partial<TextLayer>, key: string) => void;
  addLayer: (layer: Layer) => void;
  deleteLayer: (id: string) => void;
  centerLayer: (layer: Layer) => void;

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
