import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('MineAgain ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error) {
          displayMsg = `Database request error (${parsed.operationType || 'operation'}): ${parsed.error}`;
        }
      } catch {
        // Use raw message
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="max-w-lg w-full candy-card rounded-[28px] p-8">
            <h1 className="font-display text-xl font-bold text-[#29243D] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#6E6882] mb-6 leading-relaxed">
              {displayMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="candy-gradient-btn px-6 py-2.5 text-sm font-semibold rounded-full"
            >
              Reload MineAgain
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
