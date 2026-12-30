import { pickOf, trainerDraftFor, trainingTimes } from '../trainer';

const hours = [
  { day: 1, open: '06:00', close: '08:00' },
  { day: 3, open: '07:00', close: '09:00' },
];
const trainers = [{ id: 't1', name: 'Vikram', speciality: null, about: null }];

describe('picking a trainer', () => {
  it('offers only times the gym is open on every picked weekday', () => {
    expect(trainingTimes(hours, 'week', [1, 3])).toEqual(['07:00', '07:30']);
    expect(trainingTimes(hours, 'week', [2])).toEqual([]);
    expect(trainingTimes(hours, 'day', [])).toEqual(['06:00', '06:30', '07:00', '07:30', '08:00', '08:30']);
  });

  it('is ready only once the trainer, days and time are picked', () => {
    const draft = { ...trainerDraftFor(null, 't1'), time: '07:00' };
    expect(pickOf(draft, trainers, hours)).toBeNull();
    expect(pickOf({ ...draft, weekdays: [1, 3] }, trainers, hours)).toEqual({ trainerId: 't1', every: 'week', days: [1, 3], time: '07:00' });
    expect(pickOf({ ...draft, every: 'month', date: 5 }, trainers, hours)).toEqual({ trainerId: 't1', every: 'month', days: [5], time: '07:00' });
    expect(pickOf({ ...draft, every: 'day', time: '12:00' }, trainers, hours)).toBeNull();
    // A trainer who has left the gym has to be picked again.
    expect(pickOf({ ...draft, every: 'day', trainerId: 'gone' }, trainers, hours)).toBeNull();
  });
});
