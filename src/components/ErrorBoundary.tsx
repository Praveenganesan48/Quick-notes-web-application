import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  scope?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected display error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.scope ?? 'app'}]`, error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="paper-sheet rounded-lg p-8 text-center space-y-4 my-4 max-w-lg mx-auto">
          <AlertCircle className="w-8 h-8 text-[#991B1B] mx-auto" />
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#243653]">
              Something went wrong displaying this section
            </h2>
            <p className="text-sm text-[#77736B] mt-1">
              {this.state.message || 'Please try reloading this section.'}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="btn-amber px-4 py-2 rounded-md text-sm font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reload Section</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
