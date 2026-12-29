import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom dice estar en inglés; las pruebas leen la web en español salvo que indiquen otra cosa.
Object.defineProperty(navigator, 'language', { configurable: true, get: () => 'es' });

afterEach(() => {
  cleanup();
  localStorage.clear();
});
