import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Last-resort boundary so a rendering bug never leaves a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper p-8 text-center">
        <p className="text-4xl">😕</p>
        <p className="font-bold">Something went wrong · Xatolik yuz berdi</p>
        <button
          type="button"
          className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white"
          onClick={() => window.location.reload()}
        >
          Reload
        </button>
      </div>
    );
  }
}
