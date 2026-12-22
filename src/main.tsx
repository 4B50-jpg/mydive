import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.',
    };
  }

  handleReset = () => {
    try {
      localStorage.removeItem('vvchat_chats_v1');
      localStorage.removeItem('mydive_assistant_chats_v1');
    } catch {
      // Ignore storage access errors
    }
    this.setState({hasError: false, errorMessage: ''});
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#07090f] px-6 text-center text-slate-100">
          <div className="max-w-md space-y-4 rounded-2xl border border-white/15 bg-black/60 p-6 backdrop-blur-xl">
            <h1 className="text-lg font-semibold text-white">UV hit a display issue</h1>
            <p className="text-sm text-slate-300">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="uv-btn uv-btn-accent inline-flex min-h-[42px] items-center justify-center rounded-xl px-5 py-2 text-sm font-semibold"
            >
              Reset & Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
