import './Navbar.css';

function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <span className="navbar-icon">📊</span>
        <h1 className="navbar-title">CryptoSentinel</h1>
        <span className="navbar-badge">AI Backtesting Engine</span>
      </div>
      <div className="navbar-status">
        <div className="status-dot"></div>
        <span className="status-text">System Ready</span>
      </div>
    </nav>
  );
}

export default Navbar;
