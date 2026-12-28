import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLayoutMode } from '@/components/layout/useLayoutMode';
import { ownsTouch } from '@/components/touch';
import { Colors } from '@/constants/theme';

import { boxOf, dragBox, gripAt, type CropBox, type Grip } from './cropBox';
import { CROPS } from './doc';
import { EditorCanvas, type EditState } from './EditorCanvas';
import { useEditor } from './EditorContext';
import { croppedSize } from './fit';

/** Room around the photo, so a finger can take hold of a box that reaches its edge. */
const MARGIN = { phone: 14, desktop: 24 };
const ARM = 24;
const THICK = 4;

/** The whole photo with the crop box on it. Drag a corner or an edge to size the box, or its middle to move it. */
export function CropStage({ box: area, onTouching }: { box: { w: number; h: number }; onTouching: (on: boolean) => void }) {
  const { doc, edit, image, preview, state, fonts } = useEditor();
  const margin = MARGIN[useLayoutMode()];
  const drag = useRef<{ grip: Grip; from: CropBox; x: number; y: number; shape: number | null; key: string } | null>(null);
  // If the preview goes away mid-touch, the panel must not stay locked.
  useEffect(() => () => onTouching(false), [onTouching]);
  if (!image) return null;

  const { w: ow, h: oh } = croppedSize(image.width(), image.height(), doc.rotation, null);
  const scale = Math.min((area.w - 2 * margin) / ow, (area.h - 2 * margin) / oh);
  if (scale <= 0) return null;
  const [w, h] = [ow * scale, oh * scale];
  const box = boxOf(ow, oh, state.crop, state.cropX, state.cropY);
  const px = { left: box.x * w, top: box.y * h, width: box.w * w, height: box.h * h };

  // The photo alone: turned, flipped and filtered, with no crop, frame, text or background.
  const whole: EditState = {
    ...state, crop: null, cropX: 0, cropY: 0, fit: 'contain', zoom: 1, panX: 0, panY: 0, padding: 0, radius: 0, shadow: false,
    frame: 'none', layers: [], slides: 1, background: 'transparent', bgShape: 'full',
  };

  const start = (x: number, y: number) => {
    const grip = gripAt(x, y, box, w, h);
    if (!grip) return false;
    const fixed = doc.crop === 'output' ? (typeof state.crop === 'number' ? state.crop : null) : (CROPS.find((c) => c.id === doc.crop)?.ratio ?? null);
    drag.current = { grip, from: box, x, y, shape: fixed ? (fixed * oh) / ow : null, key: `crop-box-${Date.now()}` };
    return true;
  };
  const move = (x: number, y: number) => {
    const d = drag.current;
    if (!d) return;
    const cropBox = dragBox(d.from, d.grip, (x - d.x) / w, (y - d.y) / h, d.shape);
    // The whole photo and Match size stop being what they say once the box is changed by hand.
    edit({ cropBox, crop: doc.crop === 'original' || doc.crop === 'output' ? 'free' : doc.crop }, d.key);
  };
  const end = () => {
    drag.current = null;
  };

  return (
    <View
      style={[styles.stage, ownsTouch]}
      onTouchStart={() => onTouching(true)}
      onTouchEnd={(e) => onTouching(e.nativeEvent.touches.length > 0)}
      onTouchCancel={() => onTouching(false)}>
      <View style={{ width: w, height: h }}>
        <EditorCanvas image={preview} width={w} height={h} state={whole} fonts={fonts} selected={null} />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.dim, { left: 0, right: 0, top: 0, height: px.top }]} />
          <View style={[styles.dim, { left: 0, right: 0, top: px.top + px.height, bottom: 0 }]} />
          <View style={[styles.dim, { left: 0, width: px.left, top: px.top, height: px.height }]} />
          <View style={[styles.dim, { left: px.left + px.width, right: 0, top: px.top, height: px.height }]} />
          <View style={[styles.box, px]}>
            {[1, 2].map((i) => (
              <View key={`v${i}`} style={[styles.line, { left: `${(i * 100) / 3}%`, top: 0, bottom: 0, width: 1 }]} />
            ))}
            {[1, 2].map((i) => (
              <View key={`h${i}`} style={[styles.line, { top: `${(i * 100) / 3}%`, left: 0, right: 0, height: 1 }]} />
            ))}
            <View style={[styles.corner, { top: -THICK, left: -THICK, borderTopWidth: THICK, borderLeftWidth: THICK }]} />
            <View style={[styles.corner, { top: -THICK, right: -THICK, borderTopWidth: THICK, borderRightWidth: THICK }]} />
            <View style={[styles.corner, { bottom: -THICK, left: -THICK, borderBottomWidth: THICK, borderLeftWidth: THICK }]} />
            <View style={[styles.corner, { bottom: -THICK, right: -THICK, borderBottomWidth: THICK, borderRightWidth: THICK }]} />
            <View style={[styles.bar, { left: '50%', marginLeft: -ARM / 2, top: -THICK, width: ARM, height: THICK }]} />
            <View style={[styles.bar, { left: '50%', marginLeft: -ARM / 2, bottom: -THICK, width: ARM, height: THICK }]} />
            <View style={[styles.bar, { top: '50%', marginTop: -ARM / 2, left: -THICK, height: ARM, width: THICK }]} />
            <View style={[styles.bar, { top: '50%', marginTop: -ARM / 2, right: -THICK, height: ARM, width: THICK }]} />
          </View>
        </View>
        {/* Reaches past the photo, so its edge can be grabbed from just outside. */}
        <View
          style={{ position: 'absolute', left: -margin, right: -margin, top: -margin, bottom: -margin }}
          accessible
          accessibilityLabel="Crop box"
          accessibilityHint="Drag a corner or side to size it, or the middle to move it. The sliders below do the same."
          onStartShouldSetResponder={(e) => start(e.nativeEvent.locationX - margin, e.nativeEvent.locationY - margin)}
          onResponderTerminationRequest={() => false}
          onResponderMove={(e) => move(e.nativeEvent.locationX - margin, e.nativeEvent.locationY - margin)}
          onResponderRelease={end}
          onResponderTerminate={end}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dim: { position: 'absolute', backgroundColor: Colors.scrim },
  box: { position: 'absolute', borderWidth: 1, borderColor: Colors.cream },
  line: { position: 'absolute', backgroundColor: Colors.cream, opacity: 0.55 },
  corner: { position: 'absolute', width: ARM, height: ARM, borderColor: Colors.glow },
  bar: { position: 'absolute', backgroundColor: Colors.glow },
});
