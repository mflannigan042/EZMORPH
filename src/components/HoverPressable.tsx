import { useState } from 'react';
import { Platform, Pressable, type PressableProps, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';

import { GlowOverlay } from './GlowOverlay';

type HoverPressableProps = Omit<PressableProps, 'children' | 'onHoverIn' | 'onHoverOut' | 'style'> & {
  children: PressableProps['children'];
  style?: PressableProps['style'];
  hoverGlowRadius?: number;
  hoverStyle?: StyleProp<ViewStyle>;
};

export function HoverPressable({
  children,
  disabled,
  style,
  hoverGlowRadius,
  hoverStyle,
  ...props
}: HoverPressableProps) {
  const [hovered, setHovered] = useState(false);
  const hoverEnabled = Platform.OS === 'web' && !disabled;
  const isHovered = hoverEnabled && hovered;

  const pressableStyle = (state: PressableStateCallbackType) => [
    typeof style === 'function' ? style(state) : style,
    isHovered && hoverStyle,
  ];

  return (
    <Pressable
      {...props}
      disabled={disabled}
      onHoverIn={hoverEnabled ? () => setHovered(true) : undefined}
      onHoverOut={Platform.OS === 'web' ? () => setHovered(false) : undefined}
      style={pressableStyle}>
      {(state) => (
        <>
          {isHovered && !state.pressed && hoverGlowRadius !== undefined ? <GlowOverlay radius={hoverGlowRadius} /> : null}
          {typeof children === 'function' ? children(state) : children}
        </>
      )}
    </Pressable>
  );
}
