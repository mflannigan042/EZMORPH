import { StyleSheet, Text, View } from 'react-native';

import { PERIODS, PLAN_IDS, TIERS, priceOf, unitOf, yearlyPerMonth, yearlySaving, type PlanChoice } from '@/constants/plans';
import { Colors, Radius, Spacing } from '@/constants/theme';

import { selectionGlow } from './gradient';
import { HoverPressable } from './HoverPressable';
import { Icon } from './Icon';

/** Monthly or yearly, then the two paid plans with that price. Used by the plans screen and onboarding. */
export function PlanPicker({ value, onChange, disabled }: { value: PlanChoice; onChange: (choice: PlanChoice) => void; disabled?: boolean }) {
  const yearly = value.period === 'yearly';
  return (
    <View style={styles.wrap}>
      <View style={styles.periods} accessibilityRole="radiogroup" aria-label="How often you pay">
        {PERIODS.map((period) => {
          const on = period === value.period;
          return (
            <HoverPressable
              key={period}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              disabled={disabled}
              hoverGlowRadius={!on ? Radius.pill : undefined}
              onPress={() => onChange({ ...value, period })}
              style={[styles.period, on && styles.planOn]}>
              <Text style={styles.periodName}>{period === 'yearly' ? 'Yearly' : 'Monthly'}</Text>
              {period === 'yearly' ? <Text style={styles.note}>Save {yearlySaving(value.plan)}%</Text> : null}
            </HoverPressable>
          );
        })}
      </View>
      <View style={styles.plans} accessibilityRole="radiogroup" aria-label="Paid plans">
      {PLAN_IDS.map((id) => {
        const t = TIERS[id];
        const on = id === value.plan;
        return (
          <HoverPressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            disabled={disabled}
            hoverGlowRadius={!on ? Radius.tile : undefined}
            onPress={() => onChange({ ...value, plan: id })}
            style={[styles.plan, on && styles.planOn]}>
            <View style={[styles.radio, on && styles.radioOn]}>
              {on ? <Icon name="check" size={16} color={Colors.onChipOn} /> : null}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>{t.name}</Text>
              <Text style={[styles.note, on && { color: Colors.cream }]}>{t.tagline}</Text>
            </View>
            <View style={styles.cost}>
              <Text style={styles.price}>
                {priceOf(id, value.period)} / {unitOf(value.period)}
              </Text>
              {yearly ? <Text style={[styles.note, on && { color: Colors.cream }]}>{yearlyPerMonth(id)} a month</Text> : null}
              {yearly ? <Text style={[styles.note, on && { color: Colors.cream }]}>Save {yearlySaving(id)}%</Text> : null}
            </View>
          </HoverPressable>
        );
      })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md, marginTop: Spacing.sm, alignSelf: 'stretch' },
  periods: { flexDirection: 'row', gap: Spacing.sm },
  period: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  periodName: { color: Colors.cream, fontSize: 16, fontWeight: '700' },
  plans: { gap: Spacing.md },
  cost: { alignItems: 'flex-end', gap: 2 },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    minHeight: 72,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  planOn: { ...selectionGlow, borderColor: Colors.chipOn, backgroundColor: Colors.raised },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: Colors.chipOn, backgroundColor: Colors.chipOn },
  name: { color: Colors.cream, fontSize: 18, fontWeight: '700' },
  note: { color: Colors.muted, fontSize: 15 },
  price: { color: Colors.cream, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
