import type { ProductDetail } from '@/types/store';
import { aboutBody, aboutChanges, aboutProblem, aboutState, addIngredients, methodFor } from '../about';
import { returnableLines } from '../grocery';

const saved = { diet: 'veg', ingredients: ['Sugar'], specs: [{ name: 'Length', value: '40 cm' }], unit: 'kg', disclaimer: null } as unknown as ProductDetail;

describe('what a product is made of', () => {
  it('starts from the saved product and sends nothing when nothing changed', () => {
    const state = aboutState(saved, false);
    expect(state).toMatchObject({ food: true, diet: 'veg', unit: 'kg', noReturns: false });
    expect(aboutChanges(saved, state)).toEqual({});
  });

  it('sends only what changed, and clears food details when it is not food', () => {
    const state = aboutState(saved, false);
    expect(aboutChanges(saved, { ...state, noReturns: true })).toEqual({ noReturns: true });
    expect(aboutChanges(saved, { ...state, food: false })).toEqual({ diet: null, ingredients: [] });
  });

  it('drops empty details and stops half-filled or repeated ones', () => {
    const state = aboutState(null, false);
    expect(aboutBody({ ...state, specs: [{ name: '', value: '' }] }).specs).toEqual([]);
    expect(aboutProblem({ ...state, specs: [{ name: 'Length', value: '' }] })).toMatch(/name and a value/);
    expect(aboutProblem({ ...state, specs: [{ name: 'Length', value: '1' }, { name: 'length ', value: '2' }] })).toMatch(/own name/);
  });

  it('adds typed ingredients once each', () => {
    expect(addIngredients(['Sugar'], 'ghee, sugar , ,Milk')).toEqual(['Sugar', 'ghee', 'Milk']);
  });
});

describe('delivery or pickup', () => {
  it('keeps the choice for its own store only', () => {
    const picked = { storeId: 'a', method: 'pickup' as const };
    expect(methodFor(picked, 'a', { delivery: true, pickup: true })).toBe('pickup');
    expect(methodFor(picked, 'b', { delivery: true, pickup: true })).toBe('delivery');
  });

  it('never gives a way the store does not offer', () => {
    expect(methodFor({ storeId: 'a', method: 'pickup' }, 'a', { delivery: true, pickup: false })).toBe('delivery');
    expect(methodFor(null, 'a', { delivery: false, pickup: true })).toBe('pickup');
  });
});

it('leaves items sold without returns out of a return', () => {
  expect(returnableLines([{ noReturn: true }, { perishable: true }, { unavailable: true }, {}])).toEqual([{}]);
});
