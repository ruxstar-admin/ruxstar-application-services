import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { timeAgo } from '@/lib/time';
import type { AppNotification, NotificationKind } from '@/types/social';

const ICONS: Record<NotificationKind, keyof typeof Ionicons.glyphMap> = {
  employment: 'briefcase-outline',
  order: 'cube-outline',
  class: 'alarm-outline',
  social: 'heart-outline',
  account: 'shield-checkmark-outline',
};

/** Types whose icon says more than their kind's. */
const TYPE_ICONS: Partial<Record<string, keyof typeof Ionicons.glyphMap>> = {
  'user.followed': 'person-add-outline',
  'post.like': 'heart-outline',
  'post.comment': 'chatbubble-outline',
  'post.mention': 'at-outline',
  'post.removed': 'flag-outline',
  'report.resolved': 'shield-outline',
  'order.placed': 'cube-outline',
  'order.updated': 'cube-outline',
  'order.design': 'image-outline',
  'payout.updated': 'wallet-outline',
  'review.posted': 'star-outline',
  'review.replied': 'chatbox-outline',
  'review.removed': 'flag-outline',
  'team.invited': 'people-outline',
  'team.joined': 'people-outline',
  'team.ended': 'people-outline',
  'business.suspended': 'alert-circle-outline',
  'business.restored': 'storefront-outline',
  'business.updated': 'storefront-outline',
  'console.late': 'alarm-outline',
  'delivery.offer': 'bicycle-outline',
  'delivery.updated': 'bicycle-outline',
  'support.replied': 'help-buoy-outline',
  'support.resolved': 'checkmark-circle-outline',
  'kyc.reopened': 'shield-outline',
  'event.ticket': 'ticket-outline',
  'event.updated': 'calendar-outline',
  'coaching.enrolled': 'school-outline',
  'coaching.updated': 'school-outline',
  'turf.booked': 'football-outline',
  'turf.updated': 'football-outline',
  'stays.reserved': 'bed-outline',
  'stays.updated': 'bed-outline',
  'shop.ordered': 'bag-handle-outline',
  'shop.updated': 'bag-handle-outline',
  'grocery.ordered': 'basket-outline',
  'grocery.updated': 'basket-outline',
  'appointment.booked': 'calendar-number-outline',
  'appointment.updated': 'calendar-number-outline',
  'hall.booked': 'business-outline',
  'hall.updated': 'business-outline',
  'hall.visit': 'walk-outline',
  'gym.joined': 'barbell-outline',
  'gym.reminder': 'alarm-outline',
  'gym.updated': 'barbell-outline',
  'institution.verified': 'school-outline',
  'institution.rejected': 'school-outline',
  'institution.rep_verified': 'shield-checkmark-outline',
  'institution.rep_rejected': 'shield-outline',
  'institution.student_request': 'person-add-outline',
  'institution.student_approved': 'school-outline',
  'institution.student_rejected': 'school-outline',
  'institution.suspended': 'pause-circle-outline',
  'institution.restored': 'play-circle-outline',
  'institution.rep_revoked': 'shield-outline',
  'institution.paid_out': 'cash-outline',
  'institution.ambassador_applied': 'star-outline',
  'institution.ambassador_approved': 'star',
  'institution.ambassador_rejected': 'star-outline',
  'institution.ambassador_removed': 'star-half-outline',
  'institution.welcome_kit_ready': 'gift-outline',
  'institution.certificate_issued': 'ribbon-outline',
  'community.announcement': 'megaphone-outline',
  'community.club_proposal': 'bulb-outline',
  'community.club_approved': 'checkmark-circle-outline',
  'community.club_rejected': 'close-circle-outline',
  'community.club_head': 'ribbon-outline',
};

export const notificationIcon = (n: Pick<AppNotification, 'kind' | 'type'>) => (n.type && TYPE_ICONS[n.type]) || ICONS[n.kind];

interface NotificationRowProps {
  notification: AppNotification;
  onOpen?: (notification: AppNotification) => void;
}

/** One notification: icon, text, time and an unread dot. */
export function NotificationRow({ notification, onOpen }: NotificationRowProps) {
  return (
    <Pressable
      accessibilityRole={onOpen ? 'button' : undefined}
      disabled={!onOpen}
      onPress={onOpen ? () => onOpen(notification) : undefined}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <Ionicons name={notificationIcon(notification)} size={20} color={Brand.primarySoft} />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{notification.title}</Text>
          <Text style={styles.time}>{timeAgo(notification.createdAt)}</Text>
        </View>
        <Text style={styles.text}>{notification.body}</Text>
      </View>
      {!notification.read ? <View style={styles.dot} accessibilityLabel="Unread" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.three, paddingVertical: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Brand.border },
  pressed: { opacity: 0.7 },
  icon: { width: 40, height: 40, borderRadius: Radius.pill, backgroundColor: 'rgba(180,92,242,0.14)', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: Spacing.one },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  title: { ...Typography.bodyStrong, color: Brand.text },
  time: { ...Typography.caption, color: Brand.textFaint },
  text: { ...Typography.body, color: Brand.textMuted },
  dot: { width: 8, height: 8, borderRadius: Radius.pill, backgroundColor: Brand.primary, marginTop: Spacing.two },
});
