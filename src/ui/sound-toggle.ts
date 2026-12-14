import type { SoundEngine } from '../sound/engine';

export const SOUND_KEY = 'orchurate.sound';

export function storedSoundOn(storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  try {
    return storage.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}

export function initSoundToggle(engine: SoundEngine, doc: Document = document, win: Window = window): void {
  const button = doc.getElementById('sound-toggle');
  if (!button) return;
  const render = (on: boolean): void => {
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'Sound on' : 'Sound off';
  };
  const save = (on: boolean): void => {
    try {
      win.localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch (err) {
      console.warn('orchurate: could not remember the sound choice', err);
    }
  };

  let on = storedSoundOn(win.localStorage);
  render(on);

  const startEngine = (): void => {
    engine.start().catch((err: unknown) => console.warn('orchurate: could not start the sound', err));
  };

  button.addEventListener('click', () => {
    on = !on;
    render(on);
    save(on);
    if (on) startEngine();
    else engine.stop();
  });

  if (on) {
    const gestures = ['click', 'keydown', 'touchend'];
    const disarm = (): void => gestures.forEach((name) => doc.removeEventListener(name, resume, true));
    const resume = (e: Event): void => {
      if (!on) return disarm();
      if (button.contains(e.target as Node | null)) return;
      engine
        .start()
        .then(() => {
          if (engine.isRunning()) disarm();
        })
        .catch((err: unknown) => console.warn('orchurate: could not start the sound', err));
    };
    gestures.forEach((name) => doc.addEventListener(name, resume, true));
  }
}
