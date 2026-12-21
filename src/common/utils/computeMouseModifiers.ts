export function computeMouseModifiers(e: Pick<MouseEvent, 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>) {
  return `${e.shiftKey ? 's' : ''}${e.ctrlKey ? 'c' : ''}${e.altKey ? 'a' : ''}${e.metaKey ? 'm' : ''}`;
}

export function computeActivation(modifiers: string[]) {
  return `${modifiers.includes('shiftKey') ? 's' : ''}${modifiers.includes('ctrlKey') ? 'c' : ''}${modifiers.includes('altKey') ? 'a' : ''}${modifiers.includes('metaKey') ? 'm' : ''}`;
}
