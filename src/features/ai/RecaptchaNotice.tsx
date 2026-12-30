import { Linking, StyleSheet, Text } from 'react-native';

import { Colors } from '@/constants/theme';
import { styles } from '@/features/editor/panels/shared';
import { USES_RECAPTCHA } from '@/lib/appCheck';

/** The line Google asks for from sites that hide the reCAPTCHA badge. Nothing on phones, or while App Check is off. */
export function RecaptchaNotice() {
  if (!USES_RECAPTCHA) return null;
  return (
    <Text style={styles.hint}>
      Protected by reCAPTCHA. Google’s{' '}
      <Text accessibilityRole="link" style={local.link} onPress={() => Linking.openURL('https://policies.google.com/privacy')}>
        Privacy Policy
      </Text>{' '}
      and{' '}
      <Text accessibilityRole="link" style={local.link} onPress={() => Linking.openURL('https://policies.google.com/terms')}>
        Terms of Service
      </Text>{' '}
      apply.
    </Text>
  );
}

const local = StyleSheet.create({ link: { color: Colors.cream, textDecorationLine: 'underline' } });
