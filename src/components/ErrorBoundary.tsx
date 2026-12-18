import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Kiddsup ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading this view.';
      if (this.state.message.includes('insufficient permissions')) {
        friendly = 'You do not have permission to access this resource.';
      } else if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Daily database quota reached. Please try again tomorrow after midnight Pacific.';
      }

      return (
        <div className="min-h-screen kidds-canvas flex items-center justify-center p-6">
          <div className="liquid-glass rounded-3xl p-8 max-w-md w-full text-center space-y-5">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Connection hiccup
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl kidds-brand-gradient text-white text-sm font-semibold shadow-lg shadow-cyan-500/20 active:scale-95 transition-transform"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Kiddsup
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
