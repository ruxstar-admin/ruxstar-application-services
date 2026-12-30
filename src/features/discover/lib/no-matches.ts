/** What an empty Discover list says, and its Clear filters button. The city stays: it is changed at the top. */
export function noMatches(narrowed: boolean, city: string | undefined, words: { match: string; hint: string; none: string; later: string }, onClear: () => void) {
  if (narrowed) return { title: words.match, message: words.hint, actionLabel: 'Clear filters', onAction: onClear };
  if (city) return { title: `Nothing in ${city} yet`, message: 'Change the city at the top to see more.' };
  return { title: words.none, message: words.later };
}
