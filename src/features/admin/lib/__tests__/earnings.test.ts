import { earningLines, rateBps, ratePercent } from '../earnings';

const none = { paid: 0, refunded: 0, vendor: 0, rider: 0, courier: 0, deposit: 0, ruxstar: 0, college: 0, gatewayFee: null, contribution: 0 };

describe('earnings', () => {
  it('reads a rate typed with or without the percent sign, and refuses the rest', () => {
    expect(rateBps('2.36')).toBe(236);
    expect(rateBps(' 2% ')).toBe(200);
    expect(rateBps('0')).toBe(0);
    for (const bad of ['', 'abc', '-1', '10.01', '2.365', '1e1']) expect(rateBps(bad)).toBeNull();
    expect(ratePercent(236)).toBe('2.36%');
  });

  it('shows where the money went, leaving out what is nothing', () => {
    const lines = earningLines({ ...none, paid: 56000, vendor: 45000, courier: 6000, ruxstar: 5000, gatewayFee: 1000, contribution: 4000 });
    expect(lines.map((l) => [l.label, l.amount])).toEqual([
      ['Customer paid', 56000],
      ["Vendor's share", -45000],
      ['Courier', -6000],
      ["Ruxstar's commission and fees", 5000],
      ['Cashfree fee (estimated)', -1000],
      ['Ruxstar earns', 4000],
    ]);
  });
});
