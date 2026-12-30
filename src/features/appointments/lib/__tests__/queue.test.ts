import type { DeskToken } from '@/types/appointments';
import { actionsOf, headText, myTokenText, nextOf, rulesProblem, waitText } from '../queue';

const token = (number: number, status: DeskToken['status'], urgent = false): DeskToken => ({ id: String(number), number, name: 'A', phone: null, online: false, urgent, status });

describe('token queue wording', () => {
  it('says the number being seen, how many wait and roughly how long', () => {
    expect(headText({ current: 4, waiting: 3, waitMinutes: 40 })).toBe('Now seeing 4 · 3 waiting · About 40 min wait');
    expect(headText({ current: null, waiting: 0, waitMinutes: 0 })).toBe('Nobody called yet · 0 waiting · No wait right now');
    expect(waitText(60)).toBe('About 1 hr wait');
    expect(waitText(95)).toBe('About 1 hr 35 min wait');
  });

  it('tells a customer where they are', () => {
    expect(myTokenText({ status: 'waiting', ahead: 1, waitMinutes: 10 })).toBe('1 person ahead of you. About 10 min wait.');
    expect(myTokenText({ status: 'waiting', ahead: 0, waitMinutes: 0 })).toBe('You’re next.');
    expect(myTokenText({ status: 'called', ahead: 0, waitMinutes: 0 })).toBe('It’s your turn now.');
    expect(myTokenText({ status: 'skipped', ahead: 0, waitMinutes: 0 })).toContain('skipped');
  });

  it('calls the first waiting token and offers only what fits each one', () => {
    expect(nextOf([token(5, 'called'), token(2, 'waiting'), token(3, 'waiting')])?.number).toBe(2);
    expect(nextOf([token(5, 'called')])).toBeNull();
    expect(actionsOf(token(2, 'waiting', true)).map((a) => a.action)).toEqual(['skip', 'cancel']);
    expect(actionsOf(token(2, 'done'))).toEqual([]);
  });

  it('keeps the settings inside the limits', () => {
    expect(rulesProblem(30, 10)).toBeNull();
    expect(rulesProblem(0, 10)).toContain('1 to 200');
    expect(rulesProblem(30, 121)).toContain('1 to 120');
  });
});
