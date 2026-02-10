import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import ErrorBoundary from '@/components/ErrorBoundary.jsx'
import '@/index.css'

// Global fetch patch for Electron production (file:// protocol)
// This ensures that relative /api calls are routed to the local backend on port 3001
if (typeof window !== 'undefined' && (window.location.protocol === 'file:' || window.electronAPI)) {
  const originalFetch = window.fetch;
  window.fetch = function(url, options) {
    if (typeof url === 'string' && url.startsWith('/api')) {
      const targetUrl = `http://127.0.0.1:3001${url}`;
      return originalFetch(targetUrl, options);
    }
    return originalFetch(url, options);
  };
}

// React Query setup
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient();

ReactDOM.createRoot(document.getElementById('root')).render(
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
          <App />
      </QueryClientProvider>
    </ErrorBoundary>
)