# Work log

Append-only, **newest first**. One entry per working session or request. Decisions that outlive the
session also get a numbered line in [DECISIONS.md](./DECISIONS.md).

```
## YYYY-MM-DD — <short title>
Prompt:    what the user asked, in their words
Decision:  what was chosen and why (DECISIONS #n)
Done:      files / screens
Blocked:   what is missing or waiting on someone
Mocks:     endpoints mocked this session (and in API_CONTRACTS.md)
Verified by user: yes / no
Next:      one line
```

---

## 2026-12-29 — SCRUM-214: compare couriers
Prompt:    Finish the courier ticket
Decision:  Prices are asked again just before booking; an old price is refused
Done:      Staff can compare couriers (recommended, cheapest, fastest) and book one
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — SCRUM-183: arrival day, failed attempts and courier charges
Prompt:    Finish the courier ticket
Decision:  Show only what the courier says; the charges list is a report and moves no money
Done:      Courier card and staff panel show the arrival day and failed attempts; staff Deliveries has a Charges tab
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Shops choose Self staff or Automatic delivery (SCRUM-183, 214, 216, 220)
Prompt:    Shop owners choose their own staff or automatic delivery; automatic gives the order to whoever is ready: own person, Ruxstar partner, then Shiprocket.
Decision:  The old 'We deliver ourselves' switch became Self staff / Automatic with the same stored value. A shop on Automatic gives the parcel's weight and size when it marks an order ready; without it no courier is booked. Groceries never go by courier. Couriers stay off until the Ruxstar team turns them on.
Done:      WhoDelivers, ParcelSheet and SendingCard in features/vendor/components/Sending.tsx, words and limits in features/pod/lib/sending.ts with tests, staff actions in the delivery panel, and the courier switch in the delivery module. Same as the website.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Shop and delivery in one grid button
Prompt:    SCRUM-10: put both profile icons inside one small grid icon
Decision:  The grid shows only with vendor or delivery access and lists only what the person has. Same on the website.
Done:      Profile: grid button opens a sheet with Shop and Delivery.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Photos on shop and grocery returns
Prompt:    SCRUM-182: damage reports with photos for shop and grocery orders
Decision:  Same as print problem photos: private, up to 3, customer adds them while the return is open. Same on the website.
Done:      ReturnPhotos on the customer's order, the shop's order and the staff order.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Courier deliveries and the staff delivery list
Prompt:    SCRUM-179, 182, 183: send orders by courier with a tracking number, and give staff a fuller delivery list
Decision:  Staff record a courier they booked themselves; nothing is booked or paid from the app. Same screens and wording as the website.
Done:      CourierCard on order screens; courier, take back and deliver steps, search, New tab, late mark and who is looking after it on Deliveries.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Delivery partner application (SCRUM-113)
Prompt:    Give the application a number and steps, and check the applicant's area.
Decision:  One application per person, as before; the number comes from it. An area without partners can still apply, and can ask to be told when they start.
Done:      AreaCheck and Progress on the Delivery partner screen, the number in the console's review, matching the website.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — New order alert in the vendor portal (SCRUM-16)
Prompt:    Ring, vibrate and flash for a new order with the time left to accept it.
Decision:  Same alert as the website's vendor portal; once per order, up to 30 seconds, while a portal tab is open. Phone notifications already cover a closed app.
Done:      NewOrders on every vendor tab, new-orders.ts with tests, new-order.wav (made for Ruxstar).
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Staff can recover stopped deliveries (SCRUM-213)
Prompt:    Show staff why a rider trip was cancelled and let them send the order again.
Decision:  Same rules as the shop's own choice, so never two riders; up to 3 Ruxstar partners an order; the customer pays nothing more.
Done:      Console > More > Deliveries, and a Delivery section on shop and grocery orders, matching the website.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — SCRUM-125 delivery areas
Prompt:    Block delivery Ruxstar can't do before payment; Hyderabad for now, admins add more.
Decision:  A shop's own people still deliver anywhere it says; that switch is on for every shop until the owner turns it off.
Done:      We deliver ourselves in store and print setup, Where Ruxstar delivers in the delivery module; backend checks the quote and the order.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — SCRUM-127 gate or landmark and a confirmed place
Prompt:    Take a gate or landmark, need a place on the map before delivery, and price again after an address edit.
Decision:  A pin from an earlier order is dropped when the address is edited; a pin set at checkout stays.
Done:      AddressFields has Gate or landmark; helpers moved to pod/lib/address.ts with tests; order screens show the gate.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — SCRUM-10 profile icons only with access
Prompt:    Show the shop and delivery icons on the profile only for people who have that access.
Decision:  Applying to deliver moved to Settings; the vendor application was already under Verification.
Done:      ProfileScreen shows each icon only with its role; Settings has a Delivery partner row; same on the website.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — SCRUM-11 PG rent reminders
Prompt:    Alert monthly tenants in the last 7 days of paid rent; owner can add a note
Decision:  Later rent still goes to the owner directly; Rent received only moves the date and no money moves.
Done:      Rent date and note on the tenant's stay; note, reminder and Rent received on the owner's stay screen; rent badges in Tenants.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — SCRUM-84 PG move-in cost and campus distance
Prompt:    Show rent, deposit, mandatory extras and total due today separately; distance from the picked college
Decision:  Extras and the deposit are paid to the owner, so payments are untouched. Distance is a straight line from the API.
Done:      Move-in cost on the property and reserve screens, owner charges and a map pin in the property form, a college picker on search and property pages.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Print catalogue groups and pickup (SCRUM-89)
Prompt:    Group print products by what the shop can do, and let customers collect from the shop
Decision:  Pickup is off until a shop turns it on, because it shows the shop's street address. A pickup order keeps the shop's address in `address`, so older app versions still open it
Done:      Products sit under headings when ordering and in the shop's settings; pickup choice with the shop's address and ready time, name and phone only, no delivery charge; shop side shows Mark collected and no rider
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Failed refunds in the console
Prompt:    A place for staff to see failed refunds and send them again (SCRUM-116)
Decision:  Same tabs and wording as the website: Failed, On the way, Unmatched payments. Sending again is safe to repeat.
Done:      `RefundsScreen`, `admin-service`, `types/admin`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Print files expire for everyone
Prompt:    Expired print files stop opening, and the upload says how long files are kept (SCRUM-88)
Decision:  The API refuses expired files to the customer too, so the order screen no longer offers to open them.
Done:      `PlaceOrderScreen`, `PodTrackingScreen`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Shops choose print positions and colours
Prompt:    Print positions (front, back, sleeves) and T-shirt colours, set up by the vendor (SCRUM-9)
Decision:  Each product price has `offered`. New positions and fabric colours show to customers once the shop ticks them, so no shop gets one it doesn't charge for.
Done:      `PodPriceScreen`, `vendor/lib/pod`, `types/business`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Print page ranges and preview
Prompt:    Preview pages and validate print ranges (SCRUM-87)
Decision:  The API cuts the PDF to the chosen pages, so the preview is what the shop gets and older vendor apps print the right pages. Locked PDFs print whole.
Done:      `pod/lib/order`, `FileRow`, `PlaceOrderScreen`, `order-service`, `types/order`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Print estimate before a file
Prompt:    Show a print estimate from a page count, with the unit on each extra and unknown delivery kept apart from free (SCRUM-86)
Decision:  `POST /pod/quote` takes `pages` and answers `deliveryKnown`. The website also gives guests an estimate; the app needs sign-in everywhere, so it has the page count only (agreed with the user).
Done:      `pod/lib/order`, `OrderPriceList`, `PlaceOrderScreen`, `types/order`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Custom print sizes
Prompt:    Ask for the width and height when the size is Custom (SCRUM-131)
Decision:  The API takes `customSize` and keeps it in the option text, like "Custom (30 × 40 cm)", so older apps show it to the shop too. Up to 10 × 20 ft for banners, A0 for the rest.
Done:      `pod/lib/order`, `PlaceOrderScreen`, `types/order`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Print extras named in the price
Prompt:    What is the extra ₹1 on a one-page order (SCRUM-5)
Decision:  The API sends `extras` (option, value, price) with a price. Older orders have none and keep the "Extras" line.
Done:      `pod/lib/order`, `types/order`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Print payment terms summary
Prompt:    Make print payment terms easier to scan before consent (SCRUM-147)
Decision:  `vendorSummary` reads the same live terms as the full list, which opens under "Read the full terms".
Done:      `pod/lib/terms`, `CreateBusinessScreen`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-29 — Business category shown once
Prompt:    Show Print on demand and Coaching once when the category and type have the same name (SCRUM-135, 150)
Decision:  One `kindLine` helper; different names still show both.
Done:      `vendor/lib/business-modules`, `BusinessScreen`, `CreateBusinessScreen`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

## 2026-12-28 — Print numbers, own-shop order, kept as typed
Prompt:    Keep 1.5 and -5 on print copies, vendor prices and coupons, and show an error. Hide Order on the owner's own print shop and clear a quote when the account changes (SCRUM-129, 130, 132, 161, 134).
Decision:  One `numberError` helper. The shop page's `yours` flag comes from GET /v1/pod/shops/{id}. A change of account drops the loaded shop, so the old quote cannot stay on screen.
Done:      `src/lib/numbers.ts`, print order, shop page, vendor price form, coupon draft checks.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      none.

---

## 2026-12-28 — Profile menu and photo QR
Prompt:    "(1) move Share profile on your own profile into a ••• overflow menu; (2) tapping the profile photo flips it to a QR of the public profile link and back" (SCRUM-195)
Decision:  DECISIONS #51.
Done:      `FlipAvatar`, `profile/lib/profile-link`, `ProfileHeader`, `ProfileScreen`. `SHEET_CLOSE_MS` moved to `constants/motion`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      Scan the profile QR from a second phone. The screen for giving a college access again waits for its server route.

## 2026-12-28 — A payment the bank is still confirming
Prompt:    "expose a pending state (hide Pay, keep checking)" (SCRUM-115)
Decision:  Orders and bookings carry `paymentPending`. While it is true, Pay and the "Pay by" line give way to one shared notice and the screen looks again every 8 seconds. The field is optional in the types, so the app also works against an API without it.
Done:      `components/ui/PendingPayment.tsx` (`PendingPayment`, `useWhilePending`), used by the turf, stay, store, gig, gym, coaching, ticket, hall, appointment and print order screens. Types in `types/{turf,stays,store,gigs,gym,coaching,events,halls,appointments,order}.ts`.
Blocked:   none.
Mocks:     none.
Verified by user: no
Next:      Pay with a slow UPI approval on a phone and watch the order move on by itself.

---

## 2026-12-28 — Student Passport parts 2 to 4: records, college access, temporary sharing
Prompt:    "Now build Parts 2-4 in the app, same rules as before" (SCRUM-190, SCRUM-195)
Decision:  DECISIONS #50. Real API at backend commits deb3984, ea7f6b2 and 6c18bd8. No new native dependency, so view-only PDFs can't be drawn in the app and screenshots can't be blocked. Bulk roster and bulk issue stay off the phone.
Done:      Records: `certificates/{lib/records,components/{RecordForm,RecordView,RevokeSheet},screens/{IssueCertificate,IssuedRecord,CorrectRecord,IssuedCertificates}Screen}`, `passport/screens/RecordScreen`. College: `institutions/lib/enrolment`, `JoinInstitutionScreen`, `OpenRequest`, `JoinRequestsScreen`, `StudentsScreen`, `StudentScreen`, `RosterScreen`, `passport/screens/MyCollegesScreen`. Sharing: `passport-share-service`, `passport/lib/share`, `PassportMenu`, `{Shares,NewShare,Share,AccessHistory,OpenShare,SharedPassport}Screen`. Shared: `lib/private-file`, `hooks/use-open-file`, `viewableImage` in `share-file`. Certificate notifications open the private record.
Blocked:   ruxstar.com has no `/passport/share/<token>` page, so a shared link or QR opens only through Open a Shared Passport in the app.
Mocks:     none. Checked in the web preview against a throwaway local stub, not on a phone.
Verified by user: no
Next:      On two phones: issue a marksheet with a PDF, share it by QR, scan it, revoke it.

---

## 2026-12-25 — Student Passport part 1: Passport and My Journey
Prompt:    "Build the Student Passport screens in the mobile app ... Scope now is Part 1 only: Passport and My Journey" (SCRUM-190, SCRUM-195)
Decision:  Profiles get Feed | Passport under the header (DECISIONS #49). Everything uses the real API at backend commit e8b6f75. New entries start hidden; the Passport tab shows on someone else's profile only when the API returns shared entries. Files open through the signed-in route, with no new native dependency.
Done:      `types/passport.ts`, `services/passport-service.ts`, `features/passport/{lib,components,screens}` (+ tests), routes `(customer)/passport/*`, `profile/lib/areas.ts`, `ProfileScreen`, `UserProfileScreen`, `apiGetBytes` in `api-client`, `shareBytes` in `share-file`, `DayField` (optional and future dates).
Blocked:   none.
Mocks:     none; API_CONTRACTS has a Student Passport section. Checked in the web preview against a throwaway local stub, not on a phone.
Verified by user: no
Next:      Add an entry with a file on a phone, show it, and open the profile from a second account.

---

## 2026-11-15 — Console dashboard from the stats route, per module
Prompt:    "Wire GET /v1/ruxstar/stats into the console dashboard: queues amber above 0, people, money with payouts as count and amount instead of 20+ page counts, by-module cards tapping through to their lists, hide null sections, as of, pull to refresh; each module screen shows its own numbers via ?module="
Decision:  The dashboard reads every count from `/v1/ruxstar/stats` (backend commit 6526b06). The overview still gives the staff count and which modules are live; the help desk summary gives overdue, unassigned and mine. Null sections and counts are hidden, and a module card with nothing visible is left out. `ModuleStats` draws one module's block for both the dashboard and the module screen. The payouts first-page counts ("20+") are gone.
Done:      `types/admin.ts` (`Stats`), `AdminService.stats`, `admin/lib/stats.ts` (+ tests), `admin/components/ModuleStats.tsx`, `admin/hooks/use-console-metrics.ts`, `DashboardScreen`, `ModuleScreen`. Notes: `Architecture/build-log/owner-ui-fixes.md` (Stats (app)).
Blocked:   none.
Mocks:     none; API_CONTRACTS has a Console stats section.
Verified by user: no
Next:      Open the console dashboard in Expo Go with a staff account that lacks some permissions and check those sections hide.

---

## 2026-11-15 — E-commerce: local shops, variants, one-shop cart, delivery or pickup, returns, owner tools, console
Prompt:    "Build the E-commerce business (local shops, module shop) in the app: discover, shop page, product with variants, one-shop cart, checkout with delivery or pickup and returns, order page with returns and product reviews, owner setup, products and stock, shop desk, console shops, products, orders, banned categories and rules"
Decision:  Every shop screen uses the real API at backend commit 98d44b7. The code says "store" so it never mixes with print-on-demand's shop. The cart is one shop at a time and kept on the phone; adding from another shop asks before clearing it. The quote throws for stock, radius and min order, so checkout shows those as a banner and keeps the last good quote's stock. The variant picker disables combinations the shop doesn't sell and strikes through sold-out ones. There's no team route to read one product, so a team member's product form edits the copy from the list. `DeliverySection` now takes any order with a `delivery`, so shop orders share it.
Done:      `types/store.ts`, `services/store-service.ts`, `features/store/{lib,hooks,components,screens}` (+ tests for variants, cart, prices and the return window), routes `(customer)/store/*`, `(customer)/store-desk/*`, `(vendor)/businesses/[id]/store.tsx`, `(admin)/{stores,store/[id],store-products,store-product/[id],store-orders,store-order/[id],banned}.tsx`; `admin/screens/{StoresScreen,StoreCaseScreen,StoreProductsScreen,StoreProductCaseScreen,StoreOrdersScreen,StoreOrderCaseScreen,BannedCategoriesScreen}.tsx`, `RulesForm` (shop rules), `ModuleScreen`, `MoreScreen`, `DiscoverScreen`, `MyOrdersScreen` (Local shops tab), `MyPaymentsScreen`, vendor `PaymentsScreen`, `BusinessScreen`, `DeliverySection`, admin labels and module icons, `BusinessType` (co-living added). Notes: `Architecture/build-log/shop-app.md`.
Blocked:   "Only N left" on the shop's product tiles (`ProductCard` has only `inStock`; the product page shows it).
Mocks:     none; API_CONTRACTS has a Local shops section.
Verified by user: no
Next:      Run the Expo Go checklist in the build log.

---

## 2026-11-15 — PG / Hostels: search, reserve with KYC, stay timeline with objection, owner bed map, console
Prompt:    "Build PG / Hostels in the app (module stays), replacing the old fake-data stays screens: tenant discover with filters, property page, reserve with KYC and Cashfree, stay timeline with objection and notice, your stays; owner setup, rooms, bed map, reservations, tenants, prices, listing edit; console properties, facilities, objections and rules"
Decision:  Every stays screen uses the real API at backend commit 0927688. Reserving checks identity KYC first; availability and offers are keyed by what they were asked for. The bed map is seven one-day boards merged on the phone and shown on `VendorBoard`. Desk actions follow the `stays.*` team permissions. The old mocks and screens are deleted. Leftovers: turf's coupon box says "Ground offer"; coaching enrolment offers are keyed so coupons don't flicker.
Done:      `types/stays.ts`, `services/stays-service.ts`, `features/stays/{lib,components,screens}`, routes `(customer)/stays/*`, `(customer)/stays-desk/*`, `(vendor)/businesses/[id]/properties/*`, `(vendor)/properties/[id]/*`, `(admin)/{properties,property/[id],facilities,objections}.tsx`; `admin/screens/{PropertiesScreen,PropertyCaseScreen,FacilitiesScreen,ObjectionsScreen}.tsx`, `RulesForm`, `ModuleScreen`, `MoreScreen`, `DiscoverScreen`, `BusinessScreen`, `WorkPlaceScreen`, `TeamScreen`, `CreateBusinessScreen`, notification links, invoice routes, review links, coupons, audit labels, `BookGroundScreen`, `BookCourseScreen` (+ tests). Notes: `Architecture/build-log/stays-app.md`.
Blocked:   stays counts on the console dashboard (no stays metrics route).
Mocks:     removed `stays.mocks.ts`; API_CONTRACTS PG / hostel section now lists the real routes.
Verified by user: no
Next:      Run the Expo Go checklist in the build log.

---

## 2026-11-15 — Reviews for events, courses and grounds; event coupons; console coupons per module
Prompt:    "Reviews for events/coaching/turf (rate, list, report, reply, console) and event coupons; console coupon form picks the modules it works on"
Decision:  One module-aware review service (`reviewsOf(module)`) replaces the turf-only one; event, course and ground pages share `ListingReviews` (the business's rating and reviews, paged, with Report). TicketOrder, the coaching order and the turf booking reuse `RateOrderCard` with a module-specific heading. Event coupons use the shared `CheckoutCoupons` box; offer results are tagged with their key so an old answer never shows for new tickets. `couponState` moved to the coupons lib with the funder's word (Organiser, Institute, Shop). Ruxstar coupons pick "Works on" when created.
Done:      `types/{review,coupon,events,coaching,turf}.ts`, `services/{review,events,turf}-service.ts`, `features/reviews/{lib/review.ts,components/{ListingReviews,RateOrderCard,ReportReviewSheet,ReviewItem}.tsx,screens/ReplyReviewsScreen.tsx}`, `features/coupons/{lib/coupons.ts,components/{CheckoutCoupons,CouponFields,CouponCard}.tsx,screens/NewCouponScreen.tsx}`, `EventDetailScreen`, `BookTicketsScreen`, `TicketOrderScreen`, `CourseDetailScreen`, `CoachingOrderScreen`, `BookCourseScreen`, `GroundScreen`, `BookGroundScreen`, `TurfBookingScreen`, `admin/components/ReviewReports.tsx`, `admin/screens/CouponsScreen.tsx`, `BusinessScreen`, `WorkPlaceScreen` (+ tests). Notes: `Architecture/build-log/reviews-coupons-app.md`.
Blocked:   stays reviews and coupons (no stays flows in the app yet).
Mocks:     none; API_CONTRACTS reviews section now covers every module, plus event offers and coupon `modules`.
Verified by user: no
Next:      Run the Expo Go checklist in the build log.

---

## 2026-11-15 — Owner UI fixes: solved button, console More tiles, one-screen metrics, modules split
Prompt:    "Change the my problem is solved button position. In the admin dashboard add a layout like this for all the more options in app. All the metrics in one place. In the modules page first just show all the module names then options to edit — too much of scrolling."
Decision:  "My problem is solved" is a full-width outline button at the top of the reply footer (same confirm sheet), shown while the ticket is open or waiting. Console More is grouped icon tiles (4 a row, sized from screen width, same permission checks as each screen). The dashboard groups every count the API has; payouts have no count route, so their queues are counted from the first page of each list ("20+"). Modules is a short list; each module has its own screen (`(admin)/modules/[module]`) and links to GST filtered to that module (`(admin)/gst?module=`).
Done:      `TicketScreen`, `features/admin/components/{tiles,ModuleForms}.tsx`, `hooks/use-console-metrics.ts`, `lib/modules.ts` (+ test), `MoreScreen`, `DashboardScreen`, `ModulesScreen`, `ModuleScreen`, `GstSettingsScreen`, routes `(admin)/modules/{index,[module]}.tsx`, `(admin)/gst.tsx`. Notes: `Architecture/build-log/owner-ui-fixes.md`.
Blocked:   per-module business, order and booking counts, money totals and "new today" need a backend stats route.
Mocks:     none.
Verified by user: no
Next:      Run the 6-step check in the build log in Expo Go.

---

## 2026-11-15 — Sports & Turf: grounds, slot booking, repeat weekly, owner board, console
Prompt:    "Build the Sports & Turf business in the app — customer, ground owner and staff, console"
Decision:  Built on the real `/v1/turf` API (backend commit f42eff5) with the shared booking pieces. Weekly bookings check each later week with one slot call per week and name the clashing dates before paying; the API's 409 is still the final word. The ground desk lives under `(customer)/ground-desk` so staff reach it from Work, and the owner from the business page. `RateOrderCard` takes any review API so turf bookings reuse it. Console rules form gained turf rules with slot-length chips.
Done:      `features/turf/*` (screens, components, libs with tests), routes under `(customer)/turf`, `(customer)/ground-desk`, `(vendor)/businesses/[id]/grounds`, `(vendor)/grounds`, `(admin)/grounds`, `(admin)/ground`, `(admin)/sports`; Discover, business tiles, Work, team wording, notifications, invoices, coupons, console More and Modules. Full notes: `Architecture/build-log/turf-app.md`.
Blocked:   nothing.
Mocks:     none; API_CONTRACTS has a new Sports & Turf section.
Verified by user: no
Next:      Run the test checklist in the build log on a phone in Expo Go.

---

## 2026-11-15 — Coaching coupons, end-date batches, event and coaching notification links
Prompt:    "Close small gaps: coupons at coaching enrolment, batches by end date, notification links for events and coaching, check the business flow once more"
Decision:  The enrol Pay step reuses `CheckoutCoupons`; the API checks each code (`/offers?code`) and the app only sends a code it found fine. Batches ask "Number of classes / End date"; edits start by number because the vendor batch view has no end date. The notification `screen → link` table moved from `social-service.ts` to `features/social/lib/notification-target.ts` so it can be tested. Vendor coupons now cover print, events and coaching businesses, as the API does.
Done:      `BookCourseScreen`, `BatchFormScreen`, `coaching/lib/{coaching,forms,schedule}.ts`, `notification-target.ts`, `NotificationRow`, `social-service.ts`, `push-notifications.ts`, coupons screens and `couponShops`, vendor dashboard Coupons row; tests. Notes: `Architecture/build-log/coaching-app.md`.
Blocked:   nothing.
Mocks:     none; API_CONTRACTS lists `GET /coaching/batches/{id}/offers`.
Verified by user: no
Next:      Run the new test steps in the coaching build log in Expo Go.

---

## 2026-11-15 — Coaching: courses, demos, enrolment, classes, coach tools, console
Prompt:    "Build the Coaching business in the app… replace the old fake-data Coaching screens"
Decision:  Built on the real `/v1/coaching` API (backend commit ad8dde4). The batch builder offers a number of classes, not an end date. Coupons aren't offered at enrolment yet. `StepBar`, `KeyedSelectField` and `ReasonSheet` moved to `components/ui`; the console event rules form became one `RulesForm` for event and coaching rules.
Done:      `features/coaching/*` (customer, teach and vendor screens, libs with tests), routes under `(customer)/coaching`, `(customer)/teach`, `(vendor)/businesses/[id]/courses`, `(vendor)/courses`, `(admin)/coaching`, `(admin)/course`; Discover, business tiles, Work, notifications, invoices. Old mock screens, `coaching.mocks.ts` and its test removed. Full notes: `Architecture/build-log/coaching-app.md`.
Blocked:   nothing.
Mocks:     none; API_CONTRACTS Coaching section now lists the real endpoints.
Verified by user: no
Next:      Run the test checklist in the build log on a phone in Expo Go.

---

## 2026-11-15 — GST invoices: customer, vendor and console
Prompt:    "build the GST invoice screens … customer invoices, vendor invoices with month/kind filters and CSV export, console invoice search and GST settings"
Decision:  PDFs open through the signed `pdfUrl` (no token in the browser), fetched fresh on each tap. The CSV comes through the API client as text (`apiGetText`), is written with `expo-file-system` and shared. The vendor month filter runs in the app because the list has no date filter. Download-and-share moved to `src/lib/share-file.ts`, and print files use it too. No new packages.
Done:      `features/invoices/*` (list, detail, body, rows, PDF hook, GSTIN check, GST settings form helpers), routes `(customer)/invoices`, `(vendor)/invoices`, `(admin)/invoices`, `(admin)/gst`; console `InvoicesScreen`, `GstSettingsScreen`, `GstModuleCard`, `GstSellerCard`; links from print order tracking, ticket order, My payments, Settings, vendor Payments, statement lines and the business page; console More rows. Full notes: `Architecture/build-log/gst-app.md`.
Blocked:   nothing. A vendor `orderId` filter on the backend would make linked credit notes exact.
Mocks:     none; API_CONTRACTS has a new GST invoices section.
Verified by user: no
Next:      Run the test checklist in the build log on a phone in Expo Go.

---

## 2026-11-15 — Shared booking pieces
Prompt:    "build the shared booking screen pieces … date strip, slot grid, legend, booking bar, refund line, people form, vendor board, roster"
Decision:  Pieces live in `src/components/booking` with pure logic in `src/lib/booking`. `istParts` / `fromIst` moved to `src/lib/dates.ts`, and `cleanPhone` / `personErrors` to `src/lib/booking/people.ts` (events re-exports them). Amounts are paise.
Done:      `DateStrip`, `SlotGrid`, `Legend`, `BookingBar`, `RefundLine`, `PeopleForm` / `PersonCard`, `VendorBoard`, `Roster`, `useStableHandler`; Book tickets uses `PeopleForm` and `RefundLine` (same behaviour); dev preview at Settings → Booking pieces (dev) and in the gallery. Full notes: `Architecture/build-log/shared-pieces-app.md`.
Blocked:   nothing.
Mocks:     none.
Verified by user: no
Next:      Coaching, Sports & Turf and PG screens build on these.

---

## 2026-11-15 — Events: ticket brightness, awake scanner with sounds, console events and rules
Prompt:    "finishing the Events business … brightness on the ticket screen, scanner stays awake, scan sounds, console Events with take down, event rules in Modules, fix real bugs"
Decision:  `expo-brightness` and `expo-keep-awake` added (approved in Architecture 11). Scan tones are three small WAVs made in-repo. Console Events sits under `businesses.view` / `businesses.manage`, like the API.
Done:      `features/events/hooks/*` (full brightness, awake while focused, scan sounds), `assets/sounds/*`, `EventSales` shared by the organiser's event and the console, console `EventsScreen`, `EventCaseScreen`, `EventRulesForm`, routes `(admin)/events` and `(admin)/event/[id]`; booking and event-create keep their idempotency key after a timeout. Full notes: `Architecture/build-log/events-app.md`.
Blocked:   nothing.
Mocks:     none; API_CONTRACTS Events section now lists the real routes.
Verified by user: no
Next:      Test on two phones in Expo Go with the checklist in the build log.

---

## 2026-11-14 — Delivery, phase 1
Prompt:    "differntiate vendor, employee and delivery partner … add a delivery icon beside edit profile … build the delivery app … vendor can assign orders to delivery partners or team members"
Decision:  Riders get a separate Ruxstar Delivery app on the same account; this app keeps verification, checkout location, "Who delivers" and the customer's rider card (DECISIONS #45, Architecture decision 57).
Done:      `DeliveryVerificationScreen`, `settings/delivery`, Profile bicycle button, `DropLocation`, `DeliverySection`, `RiderCard`, delivery charge in Products & delivery, console Verification tracks and delivery photos, Modules GSTIN switch and delivery rates; deleted `(partner)`, `features/delivery`, `delivery-service.ts`, `delivery.mocks.ts`.
Blocked:   Shadowfax and rider withdrawals are phase 2.
Mocks:     none added; the delivery mocks are gone.
Verified by user: no
Next:      Verify as a rider in Expo Go, approve in the console, then sign in to Ruxstar Delivery.

---

## 2026-10-22 — Welcome: star-portal backdrop and bottom gap
Prompt:    "add this image as the background in the first page and also bottom side it was showing some gap for the overlay of mobile number enter area below the continue button please fix that"
Decision:  Artwork (`assets/images/Futuristic Gold and Cyan Star Portal.png`) replaces the Lottie hero as the full-screen backdrop; wordmark and rotating caption stay on top. Sheet now runs to the screen edge and pads itself by the bottom safe-area inset instead of the screen reserving that strip.
Done:      `WelcomeScreen.tsx`, `AuthHero.tsx`, new `src/types/assets.d.ts` (png module typing).
Blocked:   Art is gold/cyan while the theme is purple — needs your call. `online-shopping.json` and `Gradients.authBackdrop` are now unused; left in place until you approve deleting them.
Mocks:     none.
Verified by user: no
Next:      Reload with `npx expo start -c` and check the sheet bottom and caption position.

---

## 2026-10-22 — Phase 11: Hardening & handover
Prompt:    "please start all of them one by one" (final phase).
Decision:  Without a device, hardening is what can be proven in code and tooling: accessibility audit, dependency health, docs. Anything needing a phone or a new library is listed as a known gap rather than guessed (HANDOVER §6).
Done:      Accessibility audit of every `Pressable`/`TextInput` (clean); `expo-doctor` / `expo install --check` run (only 7 patch-version lags, not upgraded without approval); `ARCHITECTURE.md` rewritten to the real structure; new `HANDOVER.md` (run, release, real-vs-mocked, mock switch-over, QA demo values, known gaps); `.env.example`; PLAN statuses; final gates: typecheck, lint and 156 tests green.
Blocked:   On-device performance/accessibility pass, offline banner (needs netinfo), QR tickets (needs a QR library), EAS preview build + smoke test, store assets — all need you or a device.
Verified by user: no
Next:      You run the app (`npx expo start -c`), work through HANDOVER §4, and tell me what to fix; then answer PLAN §7 (theme, hero illustration, delivery app host, paid-scope document).

## 2026-10-22 — Phase 10: Delivery partner
Prompt:    "please start all of them one by one" (continuing).
Decision:  Delivery is a separate app (scope review #3) and the monorepo-vs-separate-repo choice (PLAN D3) is still open, so it is built as a self-contained `features/delivery` + `(partner)` route group, role-gated and entered from Profile, so it can be lifted into its own app unchanged (DECISIONS #26).
Done:      Partner home (duty switch, earned today / drops / online time, active job, recent drops), Jobs (offers: accept / pass, one active job, online only), Active delivery (pick up → complete with the customer's 4-digit code), Earnings; print orders now create a delivery job when ready and the customer sees the delivery code while it is out for delivery; delivering completes the order; delivery role granted on verification approval; 2 new tests (156 total).
Blocked:   Partner login screen / separate app shell, navigation (Google Maps), push for new offers, Shadowfax and vendor-staff offer sources, proof of delivery (parked), delivery radius and offer timer (parked).
Mocks:     all `/delivery/*`.
Verified by user: no
Next:      Phase 11 hardening and handover.

## 2026-10-22 — Phase 9: Money
Prompt:    "please start all of them one by one" (continuing).
Decision:  Money rules are pure, tested functions (`features/money/lib/rules.ts`): commission, vendor net, coupon discount, the pending window, refund eligibility. Mock state for purchases, payments, the ledger and payouts moved to `commerce-state.ts` so every module feeds one ledger (DECISIONS #25). Coupon validation is server-side; the app only previews.
Done:      Coupon field in the shared `PaymentSheet` (Ruxstar vs vendor funded, never discounts delivery); `CancelOrder` on POD tracking, tickets, enrolments and stays (quote → confirm → refund); vendor Earnings (withdrawable / pending / withdrawn, paged ledger with commission lines), Withdraw (verified bank or UPI, min ₹100), Coupons (create / switch off); dashboard earnings now come from the ledger; 19 new tests (154 total).
Blocked:   Real Cashfree SDK and webhooks, the weekly settlement job, whole-batch cancel and admin force-refund (backend/web), vendor-initiated cancel, event waitlist promotion on cancel.
Mocks:     `/vendor/earnings`, `/vendor/ledger`, `/payouts/*`, `/coupons/validate`, `/vendor/coupons*`, `/orders/cancel*`; `/payments/start` extended.
Verified by user: no
Next:      Phase 10 Delivery partner.

## 2026-10-22 — Phase 8: Business modules (Print-on-demand, Events, Coaching, PG/hostel)
Prompt:    "please start all of them one by one" (continuing).
Decision:  Shared pieces first, then one module at a time: `PaymentSheet` + `usePaidAction` (pay → create, retry never double-charges), `Discover` tab and "Orders & bookings" over a single `Engagement` model, `StatusTimeline`, `Stepper`, `DayPicker`/`TimePicker`, `MultiChoiceChips`. Each module's pure rules live in `features/<module>/lib` with tests (DECISIONS #23–#24).
Done:      **POD** (upload → settings → pickup/delivery → live price → pay → tracking; vendor order queue), **Events** (browse, free/paid register, waitlist, ticket code, organiser create / registrations / check-in), **Coaching** (course + batches, pay screen with refund policy, enrolment with sessions, vendor create / roster / attendance), **PG** (search by location + facilities + dates, free-bed availability per night, booking; vendor property / rooms / beds / facilities). Search results now open the real detail screens. 41 new tests (135 total).
Blocked:   QR rendering/scanning (needs a QR dependency — approval needed); event waitlist 24 h claim; delivery handoff UI for modules where admin has delivery on (Phase 10); cancel/refund and the ledger (Phase 9); vendor "Book/Order" actions on feed posts.
Mocks:     `/payments/*`, `/orders/list`, `/discover/list`, `/pod/*`, `/events/*`, `/coaching/*`, `/stays/*`.
Verified by user: no
Next:      Phase 9 Money.

## 2026-10-22 — Phase 7: Vendor portal & employment
Prompt:    "please start all of them one by one" (continuing).
Decision:  Roles stack on one account (scope review #4): the auth store holds `roles[]`, everyone lands in the user app and a vendor enters the portal from Profile; `(delivery)` placeholder group removed because delivery is a separate app (DECISIONS #22). Owner-only actions are modelled as non-grantable and shown locked.
Done:      Vendor dashboard (store switch, earnings, counts, recent activity), Team (join requests, staff list, invite with permission picker, per-person permissions, revoke with open-work-returns-to-owner), Audit log (paged), role gating in AuthGuard, vendor role granted locally when vendor verification is approved, `formatRupees`; 10 new tests.
Blocked:   Per-module vendor screens (orders, events…) arrive with Phase 8; delivery-staff employment waits for Phase 10; admin view/suspend of employment is web-only.
Mocks:     all `/vendor/*`.
Verified by user: no
Next:      Phase 8 Business modules (Print-on-demand first).

## 2026-10-22 — Phase 6: Messages, groups, communities
Prompt:    "please start all of them one by one" (continuing).
Decision:  Polling transport (4 s while a thread is focused) isolated in `useThread`; sending is optimistic with a retry on failure; merge rules are pure functions with tests (DECISIONS #21).
Done:      Messages tab (Chats / Groups / Communities, unread badges, discover + join), Thread (inverted list, bubbles, composer, report by long-press, broadcast notice where posting is not allowed), New chat (direct search + group creation), tab unread badge, `useRefetchOnFocus` shared with the verification hub; 12 new tests.
Blocked:   Real-time transport, group member management/admin roles, events-from-community, and message retention need backend decisions.
Mocks:     all `/chat/*`; DMs auto-reply 1.5 s after you send so polling can be seen.
Verified by user: no
Next:      Phase 7 Vendor portal & employment.

## 2026-10-22 — Phase 5: Social (feed, posts, search, notifications)
Prompt:    "please start all of them one by one" (continuing).
Decision:  Cursor pagination through one `usePaginated` hook; optimistic like/save/edit with rollback; one `usePostMenu` hook owns the "…" menu, report, block and delete sheets so Feed and Post detail share them (DECISIONS #20). `ReportSheet` generalised to people and posts.
Done:      Feed (virtualised list, pull-to-refresh, endless scroll, skeleton/empty/error, FAB, unread bell), Post card (photos, like/comment/share/save, store tag), Create/Edit post, Post detail with paged comments and composer, Search (5 scopes, debounced), Notifications (employment Accept/Decline, unread dots); social mocks + 14 new tests.
Blocked:   "Book ₹…"/"Order ₹…" actions on business posts wait for the modules (Phase 8); module search results are not tappable until their detail screens exist; image upload needs a real endpoint.
Mocks:     all `/feed`, `/posts/*`, `/search`, `/notifications/*`.
Verified by user: no
Next:      Phase 6 Messages, groups, communities.

## 2026-10-22 — Phase 4: Identity verification
Prompt:    "please start all of them one by one" (continuing).
Decision:  One step engine drives all three flows (`features/kyc/lib/flows.ts` = data; `useKycFlow` = behaviour). Answers stay in memory only and sensitive numbers show as "ending 1234" (DECISIONS #19).
Done:      Base flow (Aadhaar → OTP → PAN photo → selfie → bank → review → submit), vendor flow (GST/licence → shop photo → review), delivery flow (licence photo → number → vehicle/RC → review); Settings → Verification hub with status badges and prerequisite gating; entry from Profile → Business tab; camera/gallery with denied-permission handling; kyc validators + mock tests.
Blocked:   Real DigiLocker redirect, multipart upload, admin approval queue, and the delivery partner app (Phase 10).
Mocks:     all `/kyc/*` endpoints; approval auto-happens 6 s after submit.
Verified by user: no
Next:      Phase 5 Social.

## 2026-10-22 — Phase 3: Profile & settings
Prompt:    "please start all of them one by one" (continuing).
Decision:  Customer routes now = Stack `(customer)` containing the `(tabs)` shell plus pushed screens (settings, edit profile, user/[id]). Name and phone stay in the auth store; the profile API supplies the rest. One `AsyncBoundary` renders every loading/error state; optimistic updates with rollback for toggles, unblock and end-session (DECISIONS #18).
Done:      Profile tab (stats, badges, Personal/Business tabs, Edit profile), Edit profile (photo picker, username check, private info), Settings → Sessions & devices, Notification preferences, Blocked users, Account & data (export/pause/delete with confirm), other user's profile with Message/Report, `ReportSheet` (reason → thanks → also block), shared `ScreenContainer`, `AsyncBoundary`, `ConfirmSheet`, `useAsyncResource`.
Blocked:   Posts grid and Business tab are empty states until Phases 5 and 7; "Visit store" waits for Phase 8.
Mocks:     profile, sessions, notification prefs, blocked, block/unblock/report, export/pause/delete (see API_CONTRACTS).
Verified by user: no
Next:      Phase 4 identity verification.

## 2026-10-22 — Phase 2: Auth
Prompt:    "please start all of them one by one".
Decision:  Work through the phases in order (PLAN.md), each ending with typecheck + lint + tests green (DECISIONS #16–#17).
Done:      Login Password/OTP tabs + Forgot?; Forgot password → OTP (reset mode) → Reset password; Register adds username (live availability) + consent checkbox; shared `PasswordFields`, `Checkbox`, `UsernameField`; mock layer first use (`auth.mocks.ts`); 45 tests.
Blocked:   Terms/Privacy links are placeholders (no pages yet); lockout and device registration need backend.
Mocks:     forgot-password ×3, username check/set, consent.
Verified by user: no
Next:      Phase 3 Profile & settings.

## 2026-10-22 — Plan approved to start; Phase 0 and Phase 1
Prompt:    "give me the whole plan with phases … don't touch the backend … mock missing endpoints … maintain a log system and agents.md" then "please start the phase one".
Decision:  Plan written as `docs/mobile/PLAN.md` from the prototype recording, the 13 Oct scope review and the commercial notes. Phase 0 (tracking, mock layer, logger) done before Phase 1 because every later phase depends on it. Theme and hero-caption defaults from PLAN §3 are used until the user says otherwise (DECISIONS #12–#14).
Done:      `AGENTS.md`, `LOG.md`, `API_CONTRACTS.md`, `DELIVERABLES.md`; `src/lib/{redact,logger}.ts`; `src/services/mock/registry.ts`; api-client routes through mocks and logs; tests for redact and the mock registry; PRD and CLAUDE.md reconciled to the 13 Oct scope.
Blocked:   Paid-scope document for Print-on-demand / Coaching / Events (needed for DELIVERABLES.md); open questions in PLAN §7.
Mocks:     none yet (first mocks arrive with Phase 2).
Verified by user: no
Phase 1 done (pending your sign-off): purple theme tokens + white primary button; UI kit (BottomSheet, ListRow, ToggleRow, SegmentedTabs, Avatar, Badge, Skeleton, EmptyState); shared TAB_SCREEN_OPTIONS and the customer tab shell (Feed/Discover/Search/Messages/Profile placeholders); dev gallery at `<scheme>://gallery`; hero captions Feed/Print/Events/Stay/Learn.
Not done:  Welcome-page polish beyond the hero/backdrop is unverified on device; no commit made (not asked).
Next:      You review the gallery + welcome on a device and answer PLAN §7; then Phase 2 (Auth).

## 2026-10-15 — Welcome hero animation
Prompt:    District-style welcome hero with a Lottie, purple theme, caption words changing (Events, Bookings …), play once, curved sheet corners.
Decision:  Lottie played once under the wordmark, recoloured to purple; full-screen purple backdrop behind the sheet so its rounded corners show; rotating caption (DECISIONS #7).
Done:      `AuthHero`, `HeroCaption`, `use-keyboard-progress`, `assets/animations/online-shopping.json`, backdrop gradient.
Blocked:   Shopping/Creators captions conflict with the scope review — fixed 2026-10-22.
Verified by user: partly (stale-bundle crash caused by mid-edit reload; reload with `npx expo start -c`).
Next:      Phase plan.
