import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ignoreRepeat, usePressLock } from '../usePressLock';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe.each([false, true])('usePressLock (StrictMode: %s)', (strict) => {
  const mount = () => renderHook(usePressLock, strict ? { wrapper: StrictMode } : {});

  it('empieza abierto; hold lo cierra 400 ms', () => {
    const { result } = mount();
    expect(result.current.locked()).toBe(false);
    result.current.hold();
    tick(399);
    expect(result.current.locked()).toBe(true);
    tick(1);
    expect(result.current.locked()).toBe(false);
  });

  it('otro hold vuelve a contar desde cero', () => {
    const { result } = mount();
    result.current.hold();
    tick(300);
    result.current.hold();
    tick(399);
    expect(result.current.locked()).toBe(true);
    tick(1);
    expect(result.current.locked()).toBe(false);
  });

  it('al desmontar no queda el temporizador', () => {
    const { result, unmount } = mount();
    result.current.hold();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('ignoreRepeat', () => {
  it.each([true, false])('cancela la tecla solo si se repite (%s)', (repeat) => {
    const preventDefault = vi.fn();
    ignoreRepeat({ repeat, preventDefault } as unknown as Parameters<typeof ignoreRepeat>[0]);
    expect(preventDefault).toHaveBeenCalledTimes(repeat ? 1 : 0);
  });
});
