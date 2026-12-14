export const STATION_FADE_CLASS = 'station-fade';

export function restartStationFade(canvas: HTMLElement): void {
  canvas.classList.remove(STATION_FADE_CLASS);
  void canvas.offsetWidth;
  canvas.classList.add(STATION_FADE_CLASS);
}
