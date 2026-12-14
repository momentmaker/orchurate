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

  button.addEventListener('click', () => {
    on = !on;
    render(on);
    save(on);
    if (on) void engine.start();
    else engine.stop();
  });

  if (on) {
    const resume = (): void => {
      doc.removeEventListener('pointerdown', resume, true);
      doc.removeEventListener('keydown', resume, true);
      if (on && !engine.isRunning()) void engine.start();
    };
    doc.addEventListener('pointerdown', resume, true);
    doc.addEventListener('keydown', resume, true);
  }
}
