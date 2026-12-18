import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { setAuthToken, setUnauthorizedHandler } from '../lib/apiClient.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  setAuthToken(null);
  setUnauthorizedHandler(null);
});
