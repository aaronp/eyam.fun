import { describe, expect, it } from 'vitest';
import { createBook } from '../src/book';
import { alongPath, mechanismPose, pullFromDrag, pullFromKey } from '../src/core/mechanism';
import { fixtureManifest } from './fixture';

const slide = { kind: 'slide' as const, label: 'Ride', tabX: 70, travel: 200, carry: 720 };
const lever = { kind: 'lever' as const, label: 'Wave', tabX: 820, travel: -60 };

describe('pull tabs', () => {
  it('moves the tab along its slot and gears the slide up by carry', () => {
    expect(mechanismPose(slide, 0)).toEqual({ tabLeft: 70, tabOut: 0, shiftX: 0, shiftY: 0, pull: 0 });
    expect(mechanismPose(slide, 0.5)).toEqual({ tabLeft: 170, tabOut: 0, shiftX: 360, shiftY: 0, pull: 0.5 });
    expect(mechanismPose(lever, 1)).toEqual({ tabLeft: 760, tabOut: 0, shiftX: 0, shiftY: 0, pull: 1 });
  });

  it('follows a path at a steady speed: along, then up the steps', () => {
    const path = [[0, 0], [30, 0], [70, 30]] as [number, number][]; // 30 along, then 50 up the slope
    expect(alongPath(path, 0)).toEqual([0, 0]);
    expect(alongPath(path, 0.375)).toEqual([30, 0]);
    expect(alongPath(path, 1)).toEqual([70, 30]);
    const climber = { kind: 'slide' as const, label: 'Climb', tabX: 0, travel: 40, path };
    expect(mechanismPose(climber, 0.6875)).toMatchObject({ shiftX: 50, shiftY: 15 });
  });

  it('draws a pull tab straight out of the page without moving it sideways', () => {
    const pull = { kind: 'pull' as const, label: 'Swing', tabX: 330, travel: 50 };
    expect(mechanismPose(pull, 0.4)).toEqual({ tabLeft: 330, tabOut: 20, shiftX: 0, shiftY: 0, pull: 0.4 });
    expect(pullFromDrag(pull, 0, 100)).toBe(1);
  });

  it('stops at either end of the slot, whichever way the slot runs', () => {
    expect(pullFromDrag(slide, 0.5, 1000)).toBe(1);
    expect(pullFromDrag(slide, 0.5, -1000)).toBe(0);
    expect(pullFromDrag(lever, 0, -30)).toBeCloseTo(0.5);
  });

  it('answers the slider keys and ignores the rest', () => {
    expect(pullFromKey(0.5, 'ArrowRight')).toBeCloseTo(0.6);
    expect(pullFromKey(0.05, 'ArrowLeft')).toBe(0);
    expect(pullFromKey(0.3, 'End')).toBe(1);
    expect(pullFromKey(0.3, 'a')).toBeNull();
  });

  it('refuses tabs and slides that would leave the spread', () => {
    const m = fixtureManifest() as { scenes: { village: { pieces: Record<string, unknown>[] } } };
    m.scenes.village.pieces[1]!.mechanism = { kind: 'slide', label: 'Go', tabX: 1000, travel: 200, carry: 900 };
    expect(() => createBook(m)).toThrowError(/runs off the spread[\s\S]*takes the piece off the spread/);
    m.scenes.village.pieces[1]!.mechanism = { kind: 'slide', label: 'Go', tabX: 10, travel: 40, carry: 10, path: [[0, 0], [10, 0]] };
    expect(() => createBook(m)).toThrowError(/"carry" or "path", not both/);
    m.scenes.village.pieces[1]!.mechanism = { kind: 'slide', label: 'Down', tabX: 10, travel: 40, path: [[0, 0], [20, -54]] };
    expect(() => createBook(m)).toThrowError(/54 px below the page/);
    m.scenes.village.pieces[1]!.mechanism = { kind: 'pull', label: 'Out', tabX: 10, travel: -20, carry: 5 };
    expect(() => createBook(m)).toThrowError(/must be positive[\s\S]*a pull moves nothing by itself/);
  });
});
