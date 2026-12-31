import { SIGN_UP_WORDS as W, signUpText } from '@/constants/agreements';

import { Checkbox, CheckboxLink } from './Checkbox';

/** The sign-up box: 18 or older, and the Terms. Used by the sign-in screen and /agree. */
export function AgreeBox({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Checkbox checked={checked} onChange={onChange} label={signUpText}>
      {W.before}
      <CheckboxLink href="/terms">{W.terms}</CheckboxLink>
      {W.between}
      <CheckboxLink href="/privacy">{W.privacy}</CheckboxLink>
      {W.after}
    </Checkbox>
  );
}
