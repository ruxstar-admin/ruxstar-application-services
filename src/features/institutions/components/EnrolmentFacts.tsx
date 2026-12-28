import { StyleSheet, View } from 'react-native';
import { DetailLine } from '@/components/ui/DetailLine';
import { Spacing } from '@/constants/theme';
import { periodText } from '@/features/passport/lib/passport';
import type { Enrolment } from '@/types/institution';
import { accessText, endText } from '../lib/enrolment';
import { dayText, studentLine } from '../lib/institution';

/** Someone's time at a college and what it can see, for the student and for the college. */
export function EnrolmentFacts({ enrolment: e, mine = false }: { enrolment: Enrolment; mine?: boolean }) {
  const details = studentLine(e);
  const studied = periodText({ startDate: e.enrollmentStart, endDate: e.enrollmentEnd, ongoing: false });
  const ended = endText(e);
  return (
    <View style={styles.facts}>
      {details ? <DetailLine label="Studies" value={details} /> : null}
      {studied ? <DetailLine label={mine ? 'Dates you gave' : 'Dates they gave'} value={studied} /> : null}
      {e.startAt ? <DetailLine label="Linked since" value={dayText(e.startAt)} /> : <DetailLine label="Asked on" value={dayText(e.requestedAt)} />}
      {e.courseEndAt ? <DetailLine label="Course end date" value={dayText(e.courseEndAt)} /> : null}
      {ended ? <DetailLine label="Ended" value={ended} /> : null}
      <DetailLine label={mine ? 'What the college can see' : 'What you can see'} value={accessText(e)} />
      {e.status === 'active' || e.status === 'ended' ? (
        <DetailLine
          label="Revenue share"
          value={e.revenueEligible ? `The college earns a share from ${mine ? 'your' : 'their'} new purchases` : `None from ${mine ? 'your' : 'their'} new purchases`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ facts: { gap: Spacing.three, padding: Spacing.one } });
