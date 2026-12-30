import { memo, useLayoutEffect, useState, type ComponentType } from 'react';

import { handlerKeeper, sameProps } from './steadyProps';

type Any = Record<string, unknown>;

/**
 * A control that is drawn again only when something about it changes. A slider being moved redraws its page many times
 * a second; without this every button, chip and slider on the page was redrawn with it, which a phone can't keep up with.
 * The handlers it is given are always the newest ones. Use it for small controls whose other props are plain values.
 */
export function steady<P extends object>(Control: ComponentType<P>): (props: P) => React.JSX.Element {
  const Quiet = memo(Control as unknown as ComponentType<Any>, sameProps);
  return function Steady(props: P) {
    const [keeper] = useState(() => handlerKeeper(props as Any));
    useLayoutEffect(() => keeper.keep(props as Any));
    return <Quiet {...keeper.steady(props as Any)} />;
  };
}
