import './StatsPanel.css';

function StatsPanel({ stats }) {
  const defaultStats = {
    roi: '--',
    winRate: '--',
    maxDrawdown: '--',
    tradeCount: '--',
    ...stats,
  };

  const cards = [
    {
      label: 'Total ROI',
      value: typeof defaultStats.roi === 'number' ? `${defaultStats.roi.toFixed(2)}%` : defaultStats.roi,
      icon: '📈',
      color: '#00e676',
    },
    {
      label: 'Win Rate',
      value: typeof defaultStats.winRate === 'number' ? `${defaultStats.winRate.toFixed(1)}%` : defaultStats.winRate,
      icon: '🏆',
      color: '#00d4ff',
    },
    {
      label: 'Max Drawdown',
      value: typeof defaultStats.maxDrawdown === 'number' ? `${defaultStats.maxDrawdown.toFixed(2)}%` : defaultStats.maxDrawdown,
      icon: '📉',
      color: '#ff5252',
    },
    {
      label: 'Trade Count',
      value: defaultStats.tradeCount,
      icon: '🔄',
      color: '#7b61ff',
    },
  ];

  return (
    <div className="stats-panel">
      {cards.map((card) => (
        <div key={card.label} className="stat-card" style={{ '--accent': card.color }}>
          <div className="stat-icon">{card.icon}</div>
          <div className="stat-info">
            <span className="stat-value">{card.value}</span>
            <span className="stat-label">{card.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default StatsPanel;
