import { priceLines } from '@/features/pod/lib/order';
import { designLine, designUrl, pagesOf, printLines, rangeOf } from '@/features/pod/lib/print-design';
import type { OrderPrice, PrintFile } from '@/types/order';

const inside: PrintFile = { id: 'a', name: 'Project - inside pages.pdf', contentType: 'application/pdf', bytes: 1, pages: 6, colourPages: '2-3, 5' };
const cover: PrintFile = {
  id: 'b',
  name: 'Project - cover.pdf',
  contentType: 'application/pdf',
  bytes: 1,
  pages: 1,
  cover: { colour: 'color', binding: 'Soft cover', doubleSided: false, first: 'pdf', spine: null },
};

describe('print design', () => {
  it('reads and writes page ranges', () => {
    expect(pagesOf('5, 1-3', 6)).toEqual([1, 2, 3, 5]);
    expect(rangeOf([1, 2, 3, 5])).toBe('1-3, 5');
    expect(pagesOf('', 6)).toEqual([]);
  });

  it('tells the shop which pages are colour and how to make the cover', () => {
    expect(printLines(inside)).toEqual(['Colour (3): 2-3, 5', 'Black & white (3): 1, 4, 6']);
    expect(printLines({ ...inside, colourPages: '' })).toEqual(['Black & white (6): 1-6']);
    expect(printLines({ ...inside, colourPages: undefined })).toEqual([]);
    expect(printLines(cover)).toContain('Spine: leave it blank');
    const spine = { text: 'Solar Tracker • 2026', direction: 'down' as const, widthMm: 6 };
    expect(printLines({ ...cover, cover: { ...cover.cover!, spine } })).toContain('Spine text: "Solar Tracker • 2026", reading top to bottom, about 6 mm wide');
  });

  it('sums up a design for the customer', () => {
    expect(designLine({ files: [inside, cover] })).toBe('3 in colour, 3 in black & white, with a cover');
    expect(designLine({ files: [{ ...inside, colourPages: '' }] })).toBe('6 in black & white');
  });

  it('opens the page with the choices already made', () => {
    expect(designUrl('https://ruxstar.com/print-design/a?exp=1&t=x', { shopId: 's', options: { paperSize: 'A4', binding: 'Soft cover' }, copies: 2, pageRange: '1-3, 5' })).toBe(
      'https://ruxstar.com/print-design/a?exp=1&t=x&shop=s&paper=A4&binding=Soft%20cover&sides=1&copies=2&pages=1-3%2C%205',
    );
  });

  it('prices each kind of page on its own line', () => {
    const price: OrderPrice = {
      units: 6,
      unitPrice: 200,
      extrasPerUnit: 0,
      parts: [
        { what: 'bw', units: 3, unitPrice: 200 },
        { what: 'color', units: 3, unitPrice: 1000 },
        { what: 'cover', units: 1, unitPrice: 1000 },
      ],
      items: 4600,
      discount: 0,
      coupon: null,
      platformFee: 0,
      delivery: 0,
      deliveryKm: null,
      total: 4600,
    };
    const lines = priceLines(price, 'per_page');
    expect(lines.map((l) => l.label)).toEqual(['3 black & white pages × ₹2', '3 colour pages × ₹10', '1 cover × ₹10']);
    expect(lines.reduce((sum, l) => sum + l.amount, 0)).toBe(price.items);
  });
});
