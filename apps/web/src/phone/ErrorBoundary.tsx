import { Component, type ReactNode } from 'react';

/** Keeps one broken card or experience from blanking the whole phone. */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('[sdev-live]', err);
  }
  render() {
    if (this.state.failed) return this.props.fallback ?? <p className="muted center">⚠︎</p>;
    return this.props.children;
  }
}
