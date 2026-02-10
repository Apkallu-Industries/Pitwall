import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary] Caught error:', error);
    console.error('[ErrorBoundary] Error info:', errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-red-950 text-white p-8 overflow-auto">
          <h1 className="text-3xl font-bold text-red-400 mb-4">⚠️ React Render Error</h1>
          <div className="bg-black/50 rounded p-4 mb-4">
            <h2 className="text-xl font-semibold text-red-300 mb-2">Error Message:</h2>
            <pre className="text-red-200 whitespace-pre-wrap break-words text-sm">
              {this.state.error?.message || 'Unknown error'}
            </pre>
          </div>
          <div className="bg-black/50 rounded p-4 mb-4">
            <h2 className="text-xl font-semibold text-red-300 mb-2">Stack Trace:</h2>
            <pre className="text-red-200 whitespace-pre-wrap break-words text-xs">
              {this.state.error?.stack || 'No stack trace available'}
            </pre>
          </div>
          {this.state.errorInfo && (
            <div className="bg-black/50 rounded p-4">
              <h2 className="text-xl font-semibold text-red-300 mb-2">Component Stack:</h2>
              <pre className="text-red-200 whitespace-pre-wrap break-words text-xs">
                {this.state.errorInfo.componentStack}
              </pre>
            </div>
          )}
          <button 
            onClick={() => window.location.reload()} 
            className="mt-6 px-6 py-3 bg-red-600 hover:bg-red-500 rounded font-bold"
          >
            Reload Application
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
