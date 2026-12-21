import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './app/ErrorBoundary';
import { router } from './app/router';
import { useLocaleStore } from './i18n';
import { pageScroller } from './lib/pageScroll';
import './styles/index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10_000, refetchOnWindowFocus: true, retry: 1 },
  },
});

document.documentElement.lang = useLocaleStore.getState().locale;

// A new page starts at its top; Back keeps the place.
let pathname = router.state.location.pathname;
router.subscribe(({ location, historyAction }) => {
  if (location.pathname !== pathname && historyAction !== 'POP') pageScroller().scrollTop = 0;
  pathname = location.pathname;
});

// No zooming on phones. iPhone Safari ignores user-scalable=no, so stop its pinch gesture here;
// double-tap zoom is already off through touch-action in index.css (quick taps on + still count).
const stop = (e: Event) => e.preventDefault();
document.addEventListener('gesturestart', stop, { passive: false });
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1) e.preventDefault();
  },
  { passive: false },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{ className: 'font-sans' }}
        />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
