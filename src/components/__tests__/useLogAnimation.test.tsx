import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLogAnimation } from '../useLogAnimation';

let reduced = false;

beforeEach(() => {
  vi.useFakeTimers();
  reduced = false;
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** Cada entrada es un paso que dura lo que ella dice. */
const framesFor = vi.fn((events: readonly number[]) => events.map((ms) => ({ ms })));

function mount(log: number[], strict = false) {
  framesFor.mockClear();
  return renderHook((current: number[]) => useLogAnimation(current, framesFor), {
    initialProps: log,
    ...(strict && { wrapper: StrictMode }),
  });
}

describe.each([false, true])('useLogAnimation (StrictMode: %s)', (strict) => {
  it('no anima el historial que hay al montar', () => {
    const { result } = mount([100, 200], strict);
    expect(result.current).toBeNull();
    expect(framesFor).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('recorre los pasos de las entradas nuevas, cada uno con su duración, y termina en null', () => {
    const { result, rerender } = mount([100], strict);
    rerender([100, 200, 300]);
    expect(framesFor).toHaveBeenLastCalledWith([200, 300]);
    expect(result.current).toEqual({ ms: 200 });
    tick(199);
    expect(result.current).toEqual({ ms: 200 });
    tick(1);
    expect(result.current).toEqual({ ms: 300 });
    tick(300);
    expect(result.current).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('una jugada nueva reemplaza la animación en curso', () => {
    const { result, rerender } = mount([], strict);
    rerender([200, 300]);
    tick(100);
    rerender([200, 300, 50]);
    expect(result.current).toEqual({ ms: 50 });
    tick(50);
    expect(result.current).toBeNull();
    tick(1000);
    expect(result.current).toBeNull();
  });

  it('volver a dibujar sin entradas nuevas no reinicia nada', () => {
    const { result, rerender } = mount([], strict);
    rerender([200]);
    tick(150);
    rerender([200]);
    tick(50);
    expect(result.current).toBeNull();
  });

  it('con movimiento reducido no hay pasos', () => {
    reduced = true;
    const { result, rerender } = mount([], strict);
    rerender([200]);
    expect(result.current).toBeNull();
    expect(framesFor).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('al desmontar no queda el temporizador', () => {
    const { rerender, unmount } = mount([], strict);
    rerender([200]);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
