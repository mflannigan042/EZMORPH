import { Colors } from '@/constants/theme';

// One page-wide rule: a visible cream ring for keyboard focus, and no motion for people who ask for none.
if (typeof document !== 'undefined' && !document.getElementById('ezmorph-a11y')) {
  const style = document.createElement('style');
  style.id = 'ezmorph-a11y';
  style.textContent = `
    [role="button"]:focus-visible, [role="tab"]:focus-visible, [role="link"]:focus-visible,
    [tabindex]:focus-visible, input:focus-visible, textarea:focus-visible {
      outline: 2px solid ${Colors.cream}; outline-offset: 2px;
    }
    @media (prefers-reduced-motion: reduce) {
      * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
    }
  `;
  document.head.appendChild(style);
}
