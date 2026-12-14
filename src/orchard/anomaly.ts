export const ANOMALY_RADIUS_PX = 10;

export function anomalyHit(
  pointer: { x: number; y: number },
  projected: { x: number; y: number; visible: boolean },
  treeIndex: number,
  cameraT: number,
): boolean {
  return (
    projected.visible &&
    Math.abs(treeIndex - cameraT) <= 1 &&
    Math.hypot(pointer.x - projected.x, pointer.y - projected.y) <= ANOMALY_RADIUS_PX
  );
}
