import React from 'react';

export default class AppErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('Guide rendering error', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return (
      <main className="app-recovery" role="alert">
        <h1>Murales di Riparbella</h1>
        <p>La guida non si è caricata correttamente. / The guide could not load.</p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          Riprova / Retry
        </button>
      </main>
    );
  }
}
