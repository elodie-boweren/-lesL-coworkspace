import { createBrowserRouter } from 'react-router-dom';
import { routes } from './routes.jsx';

export const router = createBrowserRouter(routes);

// Route modules can HMR without recreating this singleton — force a full reload
// so new public paths (password reset, etc.) are registered.
if (import.meta.hot) {
  import.meta.hot.accept('./routes.jsx', () => {
    import.meta.hot.invalidate();
  });
}
