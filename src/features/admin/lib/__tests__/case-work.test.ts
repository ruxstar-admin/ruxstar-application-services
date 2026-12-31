import { reviewerLabels } from '../case-work';

describe('who can take a case', () => {
  it('names each person apart, even with the same name and title', () => {
    const labels = reviewerLabels([
      { id: 'a', name: 'Priya', title: 'Reviewer' },
      { id: 'b', name: 'Priya', title: 'Reviewer' },
      { id: 'c', name: 'Arjun', title: 'Admin' },
    ]);
    expect(labels.map((l) => l.label)).toEqual(['Priya (Reviewer)', 'Priya (Reviewer) 2', 'Arjun (Admin)']);
    expect(labels.map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });
});
