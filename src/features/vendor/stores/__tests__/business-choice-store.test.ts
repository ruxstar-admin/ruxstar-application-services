import { isGone, useBusinessChoiceStore } from '../business-choice-store';

jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }));

const state = () => useBusinessChoiceStore.getState();

describe('business choice', () => {
  beforeEach(() => useBusinessChoiceStore.setState({ byUser: {} }));

  it('remembers one business per person, and all businesses clears it', () => {
    state().choose('asha', 'stay');
    state().choose('ravi', 'print');
    expect(state().byUser).toEqual({ asha: 'stay', ravi: 'print' });
    state().choose('asha', undefined);
    expect(state().byUser).toEqual({ ravi: 'print' });
  });

  it('drops a business that is no longer theirs, but only once the list has loaded', () => {
    expect(isGone('stay', undefined)).toBe(false);
    expect(isGone('stay', [{ id: 'stay' }])).toBe(false);
    expect(isGone('stay', [{ id: 'print' }])).toBe(true);
    expect(isGone(undefined, [{ id: 'print' }])).toBe(false);
  });
});
