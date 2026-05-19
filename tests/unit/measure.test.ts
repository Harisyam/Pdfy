import { describe, it, expect } from 'vitest';
import { polylineLength, polygonArea, pointsToUnits } from '@/pillars/8-production/measure/MeasureCalibration';

describe('MeasureCalibration', () => {
  it('polylineLength returns straight-line length', () => {
    const len = polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }]);
    expect(len).toBeCloseTo(5);
  });

  it('polygonArea returns triangle area', () => {
    const a = polygonArea([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }]);
    expect(a).toBeCloseTo(6);
  });

  it('pointsToUnits converts via calibration', () => {
    const u = pointsToUnits(144, { pageUnitsPerRealUnit: 72, unit: 'in' });
    expect(u).toBeCloseTo(2);
  });
});
