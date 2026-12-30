import { memo, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { WEBSITE_URL } from '@/constants/config';
import { SHEET_CLOSE_MS } from '@/constants/motion';
import { Brand, Radius, Spacing, Typography } from '@/constants/theme';
import { SharePostSheet } from '@/features/chat/components/SharePostSheet';
import { VerifiedTick } from '@/features/kyc/components/VerifiedTick';
import { OfferLine } from '@/features/social/components/OfferLine';
import { PostImages } from '@/features/social/components/PostImages';
import { PostResults } from '@/features/social/components/PostResults';
import { PostText } from '@/features/social/components/PostText';
import { EVENT_STATUS, listingOf } from '@/features/social/lib/listing';
import { Feedback } from '@/lib/haptics';
import { compactCount, timeAgo } from '@/lib/time';
import type { Post, PostBusiness, PostEvent } from '@/types/social';

/** The business a post is for, opening its page. Order when it is a print shop taking orders now, else what its page is for. */
function BusinessLine({ business, action }: { business: PostBusiness; action: boolean }) {
  const router = useRouter();
  const listing = listingOf(business);
  return (
    <View style={styles.business}>
      <Pressable
        accessibilityRole={listing ? 'link' : undefined}
        accessibilityLabel={listing ? `Open ${business.name}` : business.name}
        disabled={!listing}
        style={styles.businessName}
        onPress={() => listing && router.push(listing.href)}
      >
        <Ionicons name="storefront-outline" size={16} color={Brand.primarySoft} />
        <Text style={styles.businessText} numberOfLines={1}>
          {business.name}
        </Text>
      </Pressable>
      {business.orderable && action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Order from ${business.name}`}
          style={styles.order}
          onPress={() => {
            Feedback.press();
            router.push({ pathname: '/(customer)/pod/new/[shopId]', params: { shopId: business.id } });
          }}
        >
          <Ionicons name="print-outline" size={16} color={Brand.onAction} />
          <Text style={styles.orderText}>Order</Text>
        </Pressable>
      ) : listing && action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${listing.action}, ${business.name}`}
          style={[styles.order, styles.plain]}
          onPress={() => {
            Feedback.press();
            router.push(listing.href);
          }}
        >
          <Text style={styles.plainText}>{listing.action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The event a post links to: Get tickets while it is on sale, else where it stands. */
function EventLine({ event }: { event: PostEvent }) {
  const router = useRouter();
  const open = () => router.push({ pathname: '/(customer)/events/[id]', params: { id: event.id } });
  return (
    <View style={styles.business}>
      <Pressable accessibilityRole="link" accessibilityLabel={`Open ${event.title}`} style={styles.businessName} onPress={open}>
        <Ionicons name="calendar-outline" size={16} color={Brand.primarySoft} />
        <Text style={styles.businessText} numberOfLines={1}>
          {event.title}
        </Text>
      </Pressable>
      {event.status === 'open' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Get tickets for ${event.title}`}
          style={styles.order}
          onPress={() => {
            Feedback.press();
            open();
          }}
        >
          <Text style={styles.orderText}>Get tickets</Text>
        </Pressable>
      ) : (
        <Badge label={EVENT_STATUS[event.status]} tone={event.status === 'cancelled' ? 'error' : 'neutral'} />
      )}
    </View>
  );
}

interface PostCardProps {
  post: Post;
  onLike: (post: Post) => void;
  onSave: (post: Post) => void;
  onOpenComments: (post: Post) => void;
  onOpenMenu: (post: Post) => void;
  onOpenAuthor: (post: Post) => void;
}

interface ActionProps {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string;
  color?: string;
  accessibilityLabel: string;
  onPress: () => void;
}

function Action({ icon, label, color = Brand.textMuted, accessibilityLabel, onPress }: ActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        Feedback.select();
        onPress();
      }}
      style={styles.action}
    >
      <Ionicons name={icon} size={22} color={color} />
      {label ? <Text style={[styles.actionLabel, { color }]}>{label}</Text> : null}
    </Pressable>
  );
}


/** One feed post: author row, text, photos, and like / comment / share / save actions. Memoised for long lists. */
export const PostCard = memo(function PostCard({ post, onLike, onSave, onOpenComments, onOpenMenu, onOpenAuthor }: PostCardProps) {
  const router = useRouter();
  const [sharing, setSharing] = useState(false);
  const share = () => {
    setSharing(false);
    const url = `${WEBSITE_URL}/p/${post.id}`;
    const excerpt = post.text.length > 80 ? `${post.text.slice(0, 79)}…` : post.text;
    const message = excerpt ? `${post.author.name} on Ruxstar: ${excerpt}\n${url}` : `${post.author.name} on Ruxstar: ${url}`;
    // iOS won't open its share sheet while the send-to sheet is still closing.
    setTimeout(() => Share.share({ message }).catch(() => undefined), SHEET_CLOSE_MS);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${post.author.name}'s profile`} style={styles.author} onPress={() => onOpenAuthor(post)}>
          <Avatar name={post.author.name} uri={post.author.avatarUrl} size={40} />
          <View style={styles.authorText}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {post.author.name}
              </Text>
              {post.author.verified ? <VerifiedTick /> : null}
              {post.author.isVendor ? <Badge label="Store" tone="accent" /> : null}
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              @{post.author.username} · {timeAgo(post.createdAt)}
              {post.editedAt ? ' · Edited' : ''}
            </Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Post options" style={styles.menu} onPress={() => onOpenMenu(post)}>
          <Ionicons name="ellipsis-horizontal" size={20} color={Brand.textMuted} />
        </Pressable>
      </View>

      {post.community ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${post.community.name}`}
          hitSlop={8}
          style={styles.community}
          onPress={() => router.push({ pathname: '/(customer)/community/[id]', params: { id: post.community!.id } })}
        >
          <Ionicons name="people-outline" size={16} color={Brand.primarySoft} />
          <Text style={styles.communityText} numberOfLines={1}>
            {post.community.name}
          </Text>
        </Pressable>
      ) : null}
      {post.announcement || post.visibility === 'members' ? (
        <View style={styles.tags}>
          {post.announcement ? <Badge label="Announcement" tone="accent" /> : null}
          {post.visibility === 'members' ? <Badge label="Members only" tone="neutral" /> : null}
        </View>
      ) : null}
      {post.text ? <PostText text={post.text} style={styles.text} /> : null}
      <PostImages photos={post.photos} onDoubleTap={() => !post.likedByMe && onLike(post)} />
      {post.business ? <BusinessLine business={post.business} action={!post.event && !post.offer} /> : null}
      {post.business && post.offer ? <OfferLine key={post.offer.id} post={post} offer={post.offer} /> : null}
      {post.business && post.mine ? <PostResults postId={post.id} /> : null}
      {post.event ? <EventLine event={post.event} /> : null}

      <View style={styles.actions}>
        <Action
          icon={post.likedByMe ? 'heart' : 'heart-outline'}
          color={post.likedByMe ? Brand.error : Brand.textMuted}
          label={compactCount(post.likes)}
          accessibilityLabel={post.likedByMe ? 'Unlike' : 'Like'}
          onPress={() => onLike(post)}
        />
        <Action icon="chatbubble-outline" label={compactCount(post.comments)} accessibilityLabel="Comments" onPress={() => onOpenComments(post)} />
        <Action icon="paper-plane-outline" accessibilityLabel="Share" onPress={() => setSharing(true)} />
        <View style={styles.spacer} />
        <Action
          icon={post.savedByMe ? 'bookmark' : 'bookmark-outline'}
          color={post.savedByMe ? Brand.primarySoft : Brand.textMuted}
          accessibilityLabel={post.savedByMe ? 'Remove from saved' : 'Save'}
          onPress={() => onSave(post)}
        />
      </View>
      <SharePostSheet postId={sharing ? post.id : null} onClose={() => setSharing(false)} onShareLink={share} />
    </View>
  );
});

const styles = StyleSheet.create({
  card: { gap: Spacing.three, paddingVertical: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Brand.border },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 2 },
  authorText: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { ...Typography.bodyStrong, color: Brand.text, flexShrink: 1 },
  meta: { ...Typography.caption, color: Brand.textMuted },
  text: { ...Typography.body, color: Brand.text },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: -Spacing.one },
  community: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, alignSelf: 'flex-start', maxWidth: '100%' },
  communityText: { ...Typography.caption, fontFamily: Typography.bodyStrong.fontFamily, color: Brand.primarySoft, flexShrink: 1 },
  plain: { backgroundColor: Brand.surfaceAlt },
  plainText: { ...Typography.bodyStrong, color: Brand.text },
  business: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    paddingLeft: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.surface,
  },
  businessName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 36 },
  businessText: { ...Typography.bodyStrong, color: Brand.text, flexShrink: 1 },
  order: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: Brand.action,
  },
  orderText: { ...Typography.bodyStrong, color: Brand.onAction },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, marginHorizontal: -Spacing.two },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one + 2,
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: Spacing.two,
  },
  actionLabel: { ...Typography.caption },
  spacer: { flex: 1 },
  menu: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -Spacing.two },
});
