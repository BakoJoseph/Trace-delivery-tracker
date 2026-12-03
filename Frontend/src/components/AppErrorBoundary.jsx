import { Component } from 'react'

export default class AppErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    const isDark = (() => {
      try { return localStorage.getItem('trace-theme') === 'dark' } catch { return false }
    })()

    return <main className={`app-error-screen ${isDark ? 'theme-dark' : 'theme-light'}`} role="alert">
      <div className="app-error-card">
        <span className="app-error-mark">!</span>
        <h1>We hit a snag</h1>
        <p>Trace couldn’t load this page. Refresh and we’ll try again.</p>
        <button type="button" onClick={() => window.location.reload()}>Refresh Trace</button>
      </div>
    </main>
  }
}
