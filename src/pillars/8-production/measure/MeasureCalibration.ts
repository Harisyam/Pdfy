// Convert page-unit distance to a real-world unit using calibration.
export type Unit = 'pt' | 'in' | 'mm' | 'cm';

export interface Calibration {
  pageUnitsPerRealUnit: number; // e.g., 144 page units = 1 inch
  unit: Unit;
}

export function pointsToUnits(distancePts: number, calib: Calibration): number {
  return distancePts / calib.pageUnitsPerRealUnit;
}

export function polylineLength(points: Array<{ x: number; y: number }>): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i]!.x - points[i - 1]!.x;
    const dy = points[i]!.y - points[i - 1]!.y;
    total += Math.hypot(dx, dy);
  }
  return total;
}

export function polygonArea(points: Array<{ x: number; y: number }>): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    a += points[i]!.x * points[j]!.y;
    a -= points[j]!.x * points[i]!.y;
  }
  return Math.abs(a / 2);
}
