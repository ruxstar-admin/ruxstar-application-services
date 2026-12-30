/** The @name being typed just before the caret, from its second letter on. Same as the website. */
export function typedMention(text: string, caret: number) {
  const match = /(?:^|[\s(])@([a-z0-9._]{2,30})$/i.exec(text.slice(0, caret));
  return match ? { q: match[1]!, start: caret - match[1]!.length } : null;
}

/** The text with the @name at the caret completed to `username` and a space, or null when that is longer than `max`. */
export function withMention(text: string, caret: number, username: string, max: number): string | null {
  const typed = typedMention(text, caret);
  if (!typed) return null;
  const next = `${text.slice(0, typed.start)}${username} ${text.slice(caret).replace(/^ /, '')}`;
  return next.length <= max ? next : null;
}
