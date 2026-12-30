import type { DesignCheck } from '@/types/order';

/** The rule, said before payment and again beside the picture. Same words as the website. */
export const DESIGN_RULE =
  "The shop sends a picture to your notifications. You approve it or ask for changes. If you don't reply, we remind you for 3 days. After 24 more hours the order is cancelled and you don't get a refund.";

export const CUSTOMER_DESIGN: Record<DesignCheck['state'], string> = {
  wanted: 'The shop will send you a picture to approve before printing.',
  sent: '',
  changes: 'You asked for changes. The shop will send a new picture.',
  approved: 'You approved this design.',
  expired: "You didn't reply about this design.",
};
export const SHOP_DESIGN: Record<DesignCheck['state'], string> = {
  wanted: 'The customer wants to see the design before you print. Send a picture of it.',
  sent: 'Waiting for the customer to reply. You can print once they approve.',
  changes: 'The customer asked for changes. Send a new picture.',
  approved: 'The customer approved this design. You can print it.',
  expired: 'The customer never replied, so the order was cancelled.',
};
