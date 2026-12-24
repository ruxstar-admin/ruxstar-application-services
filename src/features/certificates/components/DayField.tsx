import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { FieldFrame } from '@/components/ui/FieldFrame';
import { InputField } from '@/components/ui/InputField';
import { TextLink } from '@/components/ui/TextLink';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { dateFromIso, isoFromDate } from '@/features/auth/lib/validators';
import { Feedback } from '@/lib/haptics';
import { dayOf, issuedOnOk, todayInIndia } from '../lib/certificates';

/**
 * A past day, `YYYY-MM-DD`, from the system calendar: up to today in India. Web has no calendar here, so it falls back to
 * typing the date.
 */
export function DayField({ label, value, onChange }: { label: string; value: string; onChange: (day: string) => void }) {
  const [iosOpen, setIosOpen] = useState(false);
  const latest = dateFromIso(todayInIndia());
  const shown = issuedOnOk(value) ? dateFromIso(value) : latest;

  if (Platform.OS === 'web') {
    return (
      <InputField
        label={label}
        value={value}
        onChangeText={onChange}
        placeholder="YYYY-MM-DD"
        maxLength={10}
        error={value && !issuedOnOk(value) ? 'Use a real date, today or before.' : undefined}
      />
    );
  }

  const open = () => {
    Feedback.select();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: shown, mode: 'date', maximumDate: latest, onValueChange: (_event, date) => onChange(isoFromDate(date)) });
    } else {
      setIosOpen(true);
    }
  };

  return (
    <FieldFrame label={label}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ? dayOf(value) : 'not chosen'}`}
        accessibilityHint="Opens a calendar"
        onPress={open}
        style={({ pressed }) => [styles.box, (pressed || iosOpen) && styles.boxFocused]}
      >
        <Text style={[styles.value, !value && styles.placeholder]}>{value ? dayOf(value) : 'Choose a day'}</Text>
        <Ionicons name="calendar-outline" size={20} color={Brand.textMuted} />
      </Pressable>
      {iosOpen ? (
        <View style={styles.wheel}>
          <DateTimePicker
            value={shown}
            mode="date"
            display="spinner"
            themeVariant="dark"
            textColor={Brand.text}
            maximumDate={latest}
            onValueChange={(_event, date) => onChange(isoFromDate(date))}
          />
          <View style={styles.done}>
            <TextLink
              label="Done"
              onPress={() => {
                if (!value) onChange(isoFromDate(shown));
                setIosOpen(false);
              }}
            />
          </View>
        </View>
      ) : null}
    </FieldFrame>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.bg,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  boxFocused: { borderColor: Brand.textMuted },
  value: { ...Typography.body, color: Brand.text, flex: 1 },
  placeholder: { color: Brand.textFaint },
  wheel: { marginTop: Spacing.two },
  done: { alignItems: 'flex-end' },
});
