import { useLayoutEffect, useSyncExternalStore, type RefObject } from 'react';
import { prefersReducedMotion } from '../components/reducedMotion';

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener?.('change', onChange);
  return () => query.removeEventListener?.('change', onChange);
}

export const useReducedMotion = () => useSyncExternalStore(subscribe, prefersReducedMotion);

/**
 * Marca con `data-deal` los elementos `[data-deal-item]` para que entren al verse.
 * Sin JavaScript o sin `IntersectionObserver` no se marca nada y todo queda a la vista.
 */
export function useDealIn(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) return;
    const items = [...(root.current?.querySelectorAll<HTMLElement>('[data-deal-item]') ?? [])];
    const observer = new IntersectionObserver(
      (entries) => {
        let order = 0;
        for (const { isIntersecting, target } of entries) {
          const item = target as HTMLElement;
          if (!isIntersecting || item.dataset.deal !== 'waiting') continue;
          item.style.setProperty('--order', String(order++));
          item.dataset.deal = 'in';
          observer.unobserve(item);
        }
      },
      // El margen superior enorme cuenta como visto lo que se pasó de largo.
      { rootMargin: '100000px 0px -40px 0px' },
    );
    /** Sin la marca el elemento queda a la vista y su entrada no puede repetirse. */
    const settle = (item: HTMLElement) => {
      observer.unobserve(item);
      delete item.dataset.deal;
    };
    const onFocus = (event: Event) => settle(event.currentTarget as HTMLElement);
    const onEnd = (event: Event) => {
      // Las animaciones de los hijos también suben hasta aquí.
      if (event.target === event.currentTarget) settle(event.target as HTMLElement);
    };
    for (const item of items) {
      item.dataset.deal = 'waiting';
      item.addEventListener('focusin', onFocus);
      item.addEventListener('animationend', onEnd);
      observer.observe(item);
    }
    return () => {
      observer.disconnect();
      for (const item of items) {
        item.removeEventListener('focusin', onFocus);
        item.removeEventListener('animationend', onEnd);
        delete item.dataset.deal;
      }
    };
  }, [root, enabled]);
}
