import type { Ionicons } from '@expo/vector-icons';
import { money } from '@/features/vendor/lib/pod';
import type { ApptAmenity, ApptModule, Audience, DayTimes, Gender, Patient, ServiceView, StaffRef, StaffView } from '@/types/appointments';

type Icon = keyof typeof Ionicons.glyphMap;

export interface Words {
  /** "Salons & spas", as Discover and the console name the module. */
  label: string;
  icon: Icon;
  place: string;
  Place: string;
  places: string;
  staff: string;
  Staff: string;
  staffs: string;
  Staffs: string;
  service: string;
  Service: string;
  services: string;
  Services: string;
  /** Who the appointment is for, as the desk calls them. */
  customer: string;
  Customer: string;
}

/** What each module calls the same things, as the API's own messages do. */
export const WORDS: Record<ApptModule, Words> = {
  salon: {
    label: 'Salons & spas',
    icon: 'cut-outline',
    place: 'salon',
    Place: 'Salon',
    places: 'salons',
    staff: 'stylist',
    Staff: 'Stylist',
    staffs: 'stylists',
    Staffs: 'Stylists',
    service: 'service',
    Service: 'Service',
    services: 'services',
    Services: 'Services',
    customer: 'customer',
    Customer: 'Customer',
  },
  clinic: {
    label: 'Clinics',
    icon: 'medkit-outline',
    place: 'clinic',
    Place: 'Clinic',
    places: 'clinics',
    staff: 'doctor',
    Staff: 'Doctor',
    staffs: 'doctors',
    Staffs: 'Doctors',
    service: 'consultation',
    Service: 'Consultation',
    services: 'consultations',
    Services: 'Consultations',
    customer: 'patient',
    Customer: 'Patient',
  },
};

/** The three buttons on Discover: hospitals are clinics by module, picked out by their type of business. */
export type PlaceKind = ApptModule | 'hospital';
export const PLACE_KINDS: Record<PlaceKind, { module: ApptModule; label: string; places: string; icon: Icon; noneYet: string }> = {
  salon: {
    module: 'salon',
    label: 'Salons & spas',
    places: 'salons',
    icon: 'cut-outline',
    noneYet: 'Salons, spas and barbers on Ruxstar show up here as soon as they open for bookings.',
  },
  clinic: {
    module: 'clinic',
    label: 'Clinics',
    places: 'clinics',
    icon: 'medkit-outline',
    noneYet: 'Clinics on Ruxstar show up here as soon as they open for appointments.',
  },
  hospital: {
    module: 'clinic',
    label: 'Hospitals',
    places: 'hospitals',
    icon: 'medical-outline',
    noneYet: 'Hospitals on Ruxstar show up here as soon as they open for appointments.',
  },
};

/** The buttons to show: those whose module is open, and always the one picked. */
export const placeKinds = (picked: PlaceKind, open: (module: ApptModule) => boolean): PlaceKind[] =>
  (Object.keys(PLACE_KINDS) as PlaceKind[]).filter((k) => k === picked || open(PLACE_KINDS[k].module));

/** What the list asks for: salons have no kinds of their own. */
export const kindFilter = (kind: PlaceKind): { kind?: 'clinic' | 'hospital' } => (kind === 'salon' ? {} : { kind });

export const isApptModule = (value: unknown): value is ApptModule => value === 'salon' || value === 'clinic';

export const AMENITY: Record<ApptAmenity, { label: string; icon: Icon }> = {
  parking: { label: 'Parking', icon: 'car-outline' },
  wheelchair: { label: 'Wheelchair access', icon: 'accessibility-outline' },
  air_conditioning: { label: 'Air conditioning', icon: 'snow-outline' },
  wifi: { label: 'Wi-Fi', icon: 'wifi-outline' },
  waiting_area: { label: 'Waiting area', icon: 'people-outline' },
  washrooms: { label: 'Washrooms', icon: 'water-outline' },
  drinking_water: { label: 'Drinking water', icon: 'beaker-outline' },
  cards_upi: { label: 'Cards and UPI', icon: 'card-outline' },
  pharmacy: { label: 'Pharmacy', icon: 'medkit-outline' },
  lab: { label: 'Lab tests', icon: 'flask-outline' },
  home_visits: { label: 'Home visits', icon: 'home-outline' },
  emergency: { label: 'Emergency care', icon: 'pulse-outline' },
};

/** What an owner can tick for their place; a clinic's pharmacy and lab mean nothing at a salon. */
export const AMENITIES: Record<ApptModule, ApptAmenity[]> = {
  salon: ['parking', 'wheelchair', 'air_conditioning', 'wifi', 'waiting_area', 'washrooms', 'drinking_water', 'cards_upi', 'home_visits'],
  clinic: ['parking', 'wheelchair', 'air_conditioning', 'wifi', 'waiting_area', 'washrooms', 'drinking_water', 'cards_upi', 'pharmacy', 'lab', 'home_visits', 'emergency'],
};

export const AUDIENCE: Record<Audience, string> = { women: 'For women', men: 'For men', unisex: 'Unisex' };
export const AUDIENCES = Object.keys(AUDIENCE) as Audience[];

export const GENDER: Record<Gender, string> = { female: 'Female', male: 'Male', other: 'Other' };
export const GENDERS = Object.keys(GENDER) as Gender[];

/** "45 min", "1 hour", "1 hr 30 min". */
export function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  if (!m) return h === 1 ? '1 hour' : `${h} hours`;
  return `${h} hr ${m} min`;
}

/** "From ₹300", or why it can't be booked. */
export const priceFromText = (priceFrom: number | null) => (priceFrom === null ? 'Not taking bookings' : `From ${money(priceFrom)}`);

/** "Asha, 34, female". */
export const patientText = (p: Pick<Patient, 'name' | 'age' | 'gender'>) => `${p.name}, ${p.age}, ${GENDER[p.gender].toLowerCase()}`;

/** "Asha · Senior stylist". */
export const staffText = (s: Pick<StaffRef, 'name' | 'title'>) => (s.title ? `${s.name} · ${s.title}` : s.name);

/** Live staff who can do every one of the services; a service with no one listed is done by everyone. */
export const ableStaff = (staff: readonly StaffView[], services: readonly Pick<ServiceView, 'staffIds'>[]) =>
  staff.filter((p) => p.status === 'live' && services.every((s) => !s.staffIds.length || s.staffIds.includes(p.id)));

/** Who does a service, for the owner's list: everyone, or the names. */
export function doneByText(service: Pick<ServiceView, 'staffIds'>, staff: readonly Pick<StaffView, 'id' | 'name'>[], words: Words): string {
  if (!service.staffIds.length) return `Every ${words.staff}`;
  const names = staff.filter((p) => service.staffIds.includes(p.id)).map((p) => p.name);
  return names.length ? names.join(', ') : `No ${words.staff} yet`;
}

/** Start times the customer can pick from; none on a closed day or past how far ahead appointments go. */
export const timesOf = (day: DayTimes | null | undefined) => (day && day.open && day.bookable ? day.times : []);

/** Why a day shows no times. */
export function noTimesText(day: DayTimes | null | undefined, words: Words): string {
  if (!day) return 'No times on this day. Try another date.';
  if (!day.bookable) return 'You can’t book this far ahead yet.';
  if (!day.open) return `No ${words.staff} for what you picked works on this day. Try another date.`;
  return 'Every time on this day has gone. Try another date.';
}

/** The services' items, less the coupon, plus the platform fee; nothing at all with nothing picked. */
export function apptPrice({ items, platformFee, discount = 0 }: { items: number; platformFee: number; discount?: number }) {
  const off = Math.min(discount, items);
  const fee = items ? platformFee : 0;
  return { items, discount: off, fee, total: items - off + fee };
}

/** How an appointment stands, for the customer or the place's desk. */
export function appointmentState(b: { status: string; cancelledBy: 'customer' | 'place' | 'ruxstar' | null; arrival: 'arrived' | 'no_show' | null }, viewer: 'customer' | 'desk', words: Words): string | null {
  if (b.status === 'cancelled') {
    if (b.cancelledBy === 'customer') return viewer === 'customer' ? 'You cancelled' : `The ${words.customer} cancelled`;
    if (b.cancelledBy === 'place') return viewer === 'customer' ? `The ${words.place} cancelled` : 'You cancelled';
    if (b.cancelledBy === 'ruxstar') return 'Cancelled by Ruxstar';
    return null;
  }
  if (b.arrival === 'arrived') return viewer === 'customer' ? 'You came' : 'Arrived';
  if (b.arrival === 'no_show') return 'No-show';
  return null;
}
