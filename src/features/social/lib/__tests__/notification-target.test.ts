import { notificationHref, notificationLink } from '../notification-target';

describe('notificationHref', () => {
  it('opens the post, profile, order or verification it is about', () => {
    expect(notificationHref({ postId: 'p1' })).toEqual({ pathname: '/(customer)/post/[id]', params: { id: 'p1' } });
    expect(notificationHref({ profileId: 'u1' })).toEqual({ pathname: '/(customer)/user/[id]', params: { id: 'u1' } });
    expect(notificationHref({ shopOrderId: 'o1' })).toEqual({ pathname: '/(vendor)/sale/[id]', params: { id: 'o1' } });
    expect(notificationHref({ verification: true })).toBe('/(customer)/settings/verification');
    expect(notificationHref({ payments: true })).toBe('/(vendor)/(tabs)/payments');
  });

  it('opens the invoice for something you paid for', () => {
    expect(notificationHref(notificationLink('invoice', 'i1'))).toEqual({ pathname: '/(customer)/invoices/[id]', params: { id: 'i1' } });
  });

  it('opens late work in the console, and an appeal for a removed post', () => {
    expect(notificationHref(notificationLink('console_ticket', 't1'))).toEqual({ pathname: '/(admin)/support/[id]', params: { id: 't1' } });
    expect(notificationHref(notificationLink('console_case', 'kyc_delivery'))).toEqual({ pathname: '/(admin)/(tabs)/kyc', params: { track: 'delivery' } });
    expect(notificationHref(notificationLink('console_case', 'person'))).toEqual({ pathname: '/(admin)/(tabs)/reports', params: { subject: 'people' } });
    expect(notificationHref(notificationLink('appeal', 'p1'))).toMatchObject({ params: { category: 'safety', contextType: 'post', contextId: 'p1' } });
  });

  it('opens Work for team invites and the team for its owner', () => {
    expect(notificationHref({ workId: 'e1' })).toEqual({ pathname: '/(customer)/work/[id]', params: { id: 'e1' } });
    expect(notificationHref({ teamBusinessId: 'b1' })).toEqual({ pathname: '/(vendor)/businesses/[id]/team', params: { id: 'b1' } });
    expect(notificationHref({ workOrderId: 'o2' })).toEqual({ pathname: '/(customer)/work/order/[id]', params: { id: 'o2' } });
  });

  it("opens a shop's reviews for its owner, and in Work for its team", () => {
    expect(notificationHref({ reviewsBusinessId: 'b2' })).toEqual({ pathname: '/(vendor)/businesses/[id]/reviews', params: { id: 'b2' } });
    expect(notificationHref({ workReviewsId: 'e2' })).toEqual({ pathname: '/(customer)/work/reviews/[id]', params: { id: 'e2' } });
  });

  it('opens Delivery verification for delivery partner decisions and delivery news', () => {
    expect(notificationHref({ deliveryVerification: true })).toBe('/(customer)/settings/delivery');
  });

  it('opens the help ticket Ruxstar replied to', () => {
    expect(notificationHref({ supportTicketId: 't1' })).toEqual({ pathname: '/(customer)/support/[id]', params: { id: 't1' } });
  });

  it('opens the course, the enrolment, the course in the vendor portal or the batch for its coaches', () => {
    expect(notificationHref({ courseId: 'c1' })).toEqual({ pathname: '/(customer)/coaching/[id]', params: { id: 'c1' } });
    expect(notificationHref({ coachingOrderId: 'o3' })).toEqual({ pathname: '/(customer)/coaching/enrolment/[id]', params: { id: 'o3' } });
    expect(notificationHref({ vendorCourseId: 'c2' })).toEqual({ pathname: '/(vendor)/courses/[id]', params: { id: 'c2' } });
    expect(notificationHref({ batchId: 'b3' })).toEqual({ pathname: '/(customer)/teach/batch/[id]', params: { id: 'b3' } });
  });

  it('opens the event, the tickets, or the event in the vendor portal', () => {
    expect(notificationHref({ eventId: 'e3' })).toEqual({ pathname: '/(customer)/events/[id]', params: { id: 'e3' } });
    expect(notificationHref({ eventOrderId: 'o4' })).toEqual({ pathname: '/(customer)/events/ticket/[id]', params: { id: 'o4' } });
    expect(notificationHref({ vendorEventId: 'e4' })).toEqual({ pathname: '/(vendor)/events/[id]', params: { id: 'e4' } });
  });

  it('opens the ground, the booking, or the ground’s board for its owner and staff', () => {
    expect(notificationHref({ groundId: 'g1' })).toEqual({ pathname: '/(customer)/turf/[id]', params: { id: 'g1' } });
    expect(notificationHref({ turfOrderId: 'o5' })).toEqual({ pathname: '/(customer)/turf/booking/[id]', params: { id: 'o5' } });
    expect(notificationHref({ deskGroundId: 'g2' })).toEqual({ pathname: '/(customer)/ground-desk/[id]', params: { id: 'g2' } });
  });

  it('opens the PG or hostel, the reservation, or the property’s bed map for its owner and wardens', () => {
    expect(notificationHref(notificationLink('stay_property', 'p1'))).toEqual({ pathname: '/(customer)/stays/[id]', params: { id: 'p1' } });
    expect(notificationHref(notificationLink('stay_order', 'r1'))).toEqual({ pathname: '/(customer)/stays/order/[id]', params: { id: 'r1' } });
    expect(notificationHref(notificationLink('vendor_property', 'p2'))).toEqual({ pathname: '/(customer)/stays-desk/[id]', params: { id: 'p2' } });
  });

  it('opens a screen for every events, coaching, turf and stays link the API sends', () => {
    const screens = [
      'event',
      'event_order',
      'vendor_event',
      'coaching_course',
      'coaching_order',
      'vendor_course',
      'coaching_batch',
      'turf_ground',
      'turf_order',
      'vendor_ground',
      'stay_property',
      'stay_order',
      'vendor_property',
    ];
    for (const screen of screens) {
      expect(notificationHref(notificationLink(screen, 'x1'))).toMatchObject({ params: { id: 'x1' } });
    }
  });

  it('opens something for every link screen the API can send', () => {
    const screens = [
      'post',
      'verification',
      'business',
      'order',
      'shop_order',
      'profile',
      'payments',
      'work',
      'team',
      'work_order',
      'reviews',
      'work_reviews',
      'delivery_job',
      'delivery_earnings',
      'support',
      'event',
      'event_order',
      'vendor_event',
      'coaching_course',
      'coaching_order',
      'vendor_course',
      'coaching_batch',
      'turf_ground',
      'turf_order',
      'vendor_ground',
      'stay_property',
      'stay_order',
      'vendor_property',
      'store',
      'store_product',
      'store_order',
      'vendor_store_order',
      'gig',
      'gig_order',
      'vendor_gig_order',
      'freelance',
      'freelance_payments',
      'salon',
      'salon_order',
      'vendor_salon',
      'clinic',
      'clinic_order',
      'vendor_clinic',
      'halls',
      'hall_order',
      'vendor_halls',
      'gym',
      'gym_order',
      'vendor_gym',
      'grocery',
      'grocery_product',
      'grocery_order',
      'vendor_grocery_order',
      'institution',
      'institution_requests',
      'community',
      'club_proposals',
      'institution_ambassadors',
      'institution_welcome_kit',
      'certificates',
    ];
    for (const screen of screens) expect(notificationHref(notificationLink(screen, 'x1'))).toBeDefined();
  });

  it('opens the salon or clinic, your appointment, or its board, with the module in the route', () => {
    expect(notificationHref(notificationLink('salon', 'p1'))).toEqual({ pathname: '/(customer)/appointments/[module]/[id]', params: { module: 'salon', id: 'p1' } });
    expect(notificationHref(notificationLink('clinic_order', 'o8'))).toEqual({
      pathname: '/(customer)/appointments/[module]/booking/[id]',
      params: { module: 'clinic', id: 'o8' },
    });
    expect(notificationHref(notificationLink('vendor_salon', 'p2'))).toEqual({
      pathname: '/(customer)/appointment-desk/[module]/[id]',
      params: { module: 'salon', id: 'p2' },
    });
  });

  it('opens the venue, your hall booking, or the venue’s calendar desk', () => {
    expect(notificationHref(notificationLink('halls', 'v1'))).toEqual({ pathname: '/(customer)/halls/[id]', params: { id: 'v1' } });
    expect(notificationHref(notificationLink('hall_order', 'o1'))).toEqual({ pathname: '/(customer)/halls/booking/[id]', params: { id: 'o1' } });
    expect(notificationHref(notificationLink('vendor_halls', 'v2'))).toEqual({ pathname: '/(customer)/hall-desk/[id]', params: { id: 'v2' } });
  });

  it('opens the gym, your membership, or the desk of a gym you run', () => {
    expect(notificationHref(notificationLink('gym', 'g1'))).toEqual({ pathname: '/(customer)/gym/[id]', params: { id: 'g1' } });
    expect(notificationHref(notificationLink('gym_order', 'm1'))).toEqual({ pathname: '/(customer)/gym/membership/[id]', params: { id: 'm1' } });
    expect(notificationHref(notificationLink('vendor_gym', 'g2'))).toEqual({ pathname: '/(customer)/gym-desk/[id]', params: { id: 'g2' } });
  });

  it('opens the institution’s page, or its join requests for its representatives', () => {
    expect(notificationHref(notificationLink('institution', 'i1'))).toEqual({ pathname: '/(customer)/institution/[id]', params: { id: 'i1' } });
    expect(notificationHref(notificationLink('institution_requests', 'i2'))).toEqual({
      pathname: '/(customer)/community/college/[id]/requests',
      params: { id: 'i2' },
    });
    expect(notificationHref(notificationLink('institution_ambassadors', 'i3'))).toEqual({
      pathname: '/(customer)/community/college/[id]/ambassadors',
      params: { id: 'i3' },
    });
    expect(notificationHref(notificationLink('institution_welcome_kit', 'i4'))).toEqual({
      pathname: '/(customer)/community/college/[id]/welcome-kit',
      params: { id: 'i4' },
    });
    expect(notificationHref(notificationLink('certificates', 'c1'))).toEqual({ pathname: '/(customer)/passport/record/[id]', params: { id: 'c1' } });
  });

  it('opens a community for a club approved or handed to you, and a college’s club proposals', () => {
    expect(notificationHref(notificationLink('community', 'c1'))).toEqual({ pathname: '/(customer)/community/[id]', params: { id: 'c1' } });
    expect(notificationHref(notificationLink('club_proposals', 'c2'))).toEqual({ pathname: '/(customer)/community/[id]/club-proposals', params: { id: 'c2' } });
  });

  it('opens Payments in Freelancing for a freelancer’s withdrawal, and the vendor portal’s Payments for a vendor’s', () => {
    expect(notificationHref(notificationLink('freelance_payments', 'p1'))).toBe('/(customer)/freelance/payments');
    expect(notificationHref(notificationLink('payments', 'p2'))).toBe('/(vendor)/(tabs)/payments');
  });

  it('opens the Freelancing home when your freelancing is held or back, and the business for any other hold', () => {
    expect(notificationHref(notificationLink('freelance', 'b1'))).toBe('/(customer)/freelance');
    expect(notificationHref(notificationLink('business', 'b2'))).toEqual({ pathname: '/(vendor)/businesses/[id]', params: { id: 'b2' } });
  });

  it('opens the local shop, its product, your order, or the order on the shop desk', () => {
    expect(notificationHref(notificationLink('store', 's1'))).toEqual({ pathname: '/(customer)/store/[id]', params: { id: 's1' } });
    expect(notificationHref(notificationLink('store_product', 'x2'))).toEqual({ pathname: '/(customer)/store/product/[id]', params: { id: 'x2' } });
    expect(notificationHref(notificationLink('store_order', 'o6'))).toEqual({ pathname: '/(customer)/store/order/[id]', params: { id: 'o6' } });
    expect(notificationHref(notificationLink('vendor_store_order', 'o7'))).toEqual({ pathname: '/(customer)/store-desk/order/[id]', params: { id: 'o7' } });
  });

  it('opens the grocery store, its product, your grocery order, or the order on the grocery desk', () => {
    expect(notificationHref(notificationLink('grocery', 's1'))).toEqual({ pathname: '/(customer)/grocery/[id]', params: { id: 's1' } });
    expect(notificationHref(notificationLink('grocery_product', 'x2'))).toEqual({ pathname: '/(customer)/grocery/product/[id]', params: { id: 'x2' } });
    expect(notificationHref(notificationLink('grocery_order', 'o6'))).toEqual({ pathname: '/(customer)/grocery/order/[id]', params: { id: 'o6' } });
    expect(notificationHref(notificationLink('vendor_grocery_order', 'o7'))).toEqual({ pathname: '/(customer)/grocery-desk/order/[id]', params: { id: 'o7' } });
  });

  it('opens nothing when it points nowhere', () => {
    expect(notificationHref({})).toBeUndefined();
    expect(notificationHref(notificationLink('gate', 'x1'))).toBeUndefined();
  });
});
