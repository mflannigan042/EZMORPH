import { Colors } from '@/constants/theme';

// Page-wide web rules, injected once as soon as the bundle runs:
// - a visible cream ring for keyboard focus, and no motion for people who ask for none;
// - a dark page and dark scrollbars (the HTML shell is plain, so the page would otherwise be white and
//   every scroller light);
// - the look of the web slider (SliderRow.web.tsx): ember fill, cream thumb, a track that reads on a card.
// shortcut: with web.output "single" the HTML shell is Expo's template and +html.tsx is not used, so the
// first paint before this bundle loads is still white. A public/index.html with the same background would fix that.
if (typeof document !== 'undefined' && !document.getElementById('ezmorph-a11y')) {
  const style = document.createElement('style');
  style.id = 'ezmorph-a11y';
  const track = `height: 4px; border-radius: 2px;`;
  const thumb = `width: 22px; height: 22px; border-radius: 50%; background: ${Colors.cream}; border: 2px solid ${Colors.ink}; box-sizing: border-box;`;
  style.textContent = `
    html { color-scheme: dark; scrollbar-color: ${Colors.control} ${Colors.panel}; }
    html, body { background-color: ${Colors.ink}; }
    [role="button"]:focus-visible, [role="tab"]:focus-visible, [role="link"]:focus-visible,
    [tabindex]:focus-visible, input:focus-visible, textarea:focus-visible {
      outline: 2px solid ${Colors.cream}; outline-offset: 2px;
    }
    input.ezm-range {
      -webkit-appearance: none; appearance: none; width: 100%; height: 44px; margin: 0;
      background: transparent; cursor: pointer; accent-color: ${Colors.emberHot}; border-radius: 6px;
    }
    input.ezm-range::-webkit-slider-runnable-track {
      ${track} background: linear-gradient(to right, ${Colors.emberHot} var(--ezm-fill, 0%), ${Colors.control} var(--ezm-fill, 0%));
    }
    input.ezm-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; margin-top: -9px; ${thumb} }
    input.ezm-range::-moz-range-track { ${track} background: ${Colors.control}; }
    input.ezm-range::-moz-range-progress { ${track} background: ${Colors.emberHot}; }
    input.ezm-range::-moz-range-thumb { ${thumb} }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important; animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important; scroll-behavior: auto !important;
      }
    }
  `;
  document.head.appendChild(style);
}
