const NON_NAVIGATION_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'];

export function keyInterrupts(e: { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): boolean {
  return !(e.altKey || e.ctrlKey || e.metaKey || NON_NAVIGATION_KEYS.includes(e.key));
}
