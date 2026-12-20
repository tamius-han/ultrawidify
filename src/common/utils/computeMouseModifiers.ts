export function computeMouseModifiers(e: Pick<MouseEvent, 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>) {
  return `${e.shiftKey ? 's' : ''}${e.ctrlKey ? 'c' : ''}${e.altKey ? 'a' : ''}${e.metaKey ? 'm' : ''}`;
}
