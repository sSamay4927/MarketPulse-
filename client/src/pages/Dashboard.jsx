import { useEffect, useState } from 'react';
import { getBacktest, getHealth } from '../services/api';
import StatsPanel from '../components/StatsPanel';
import PriceChart from '../components/PriceChart';
import SentimentChart from '../components/SentimentChart';
import './Dashboard.css';

function createDemoBacktest() {
  const baseDate = new Date('2026-01-01T00:00:00Z');
  const series = Array.from({ length: 24 }, (_, index) => {
    const close = 93000 + index * 320 + Math.sin(index / 2) * 900;
    const ma50 = 92500 + index * 280;
    const sentimentScore = [0.62, 0.28, -0.34, 0.11, 0.73, -0.22][index % 6];
    const signal = index === 4 ? 'BUY' : index === 15 ? 'SELL' : null;

    return {
      time: new Date(baseDate.getTime() + index * 24 * 60 * 60 * 1000).toISOString(),
      close: Number(close.toFixed(2)),
      ma50: Number(ma50.toFixed(2)),
      sentimentScore,
      sentimentLabel:
        sentimentScore > 0.15 ? 'positive' : sentimentScore < -0.15 ? 'negative' : 'neutral',
      signal,
      equity: Number((10000 + index * 180 + sentimentScore * 250).toFixed(2)),
    };
  });

  return {
    symbol: 'BTCUSDT',
    series,
    trades: [
      {
        type: 'SELL',
        entryTime: series[4].time,
        entryPrice: series[4].close,
        exitTime: series[15].time,
        exitPrice: series[15].close,
        pnl: 742.18,
        pnlPercent: 7.42,
        closeReason: 'ma_trend_down',
      },
    ],
    stats: {
      roi: 7.42,
      winRate: 100,
      maxDrawdown: 3.18,
      tradeCount: 1,
      finalEquity: 10742.18,
    },
  };
}

function Dashboard() {
  const [serverStatus, setServerStatus] = useState('checking');
  const [stats, setStats] = useState(null);
  const [seriesData, setSeriesData] = useState([]);
  const [tradeData, setTradeData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dataMode, setDataMode] = useState('live');

  useEffect(() => {
    getHealth()
      .then((res) => {
        setServerStatus(res.data.db === 'connected' ? 'connected' : 'error');
      })
      .catch(() => setServerStatus('offline'));

    getBacktest('BTCUSDT')
      .then((res) => {
        const payload = res.data;
        setSeriesData(payload.series || []);
        setTradeData(payload.trades || []);
        setStats(payload.stats || null);
        setDataMode('live');
      })
      .catch(() => {
        const demo = createDemoBacktest();
        setSeriesData(demo.series);
        setTradeData(demo.trades);
        setStats(demo.stats);
        setDataMode('demo');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard">
      <div className={`status-banner status-${serverStatus}`}>
        {serverStatus === 'connected' && 'Backend and database connected'}
        {serverStatus === 'checking' && 'Connecting to server...'}
        {serverStatus === 'offline' && 'Backend offline - start the server on port 5000'}
        {serverStatus === 'error' && 'Server running but database connection failed'}
      </div>

      {dataMode === 'demo' && !loading ? (
        <div className="status-banner status-demo">
          Showing demo chart data while live backtest data is unavailable
        </div>
      ) : null}

      <StatsPanel stats={stats} />

      <div className="charts-grid">
        <PriceChart data={seriesData} trades={tradeData} loading={loading} />
        <SentimentChart data={seriesData} loading={loading} />
      </div>

      <div className="phase-progress">
        <h3 className="progress-title">Build Progress</h3>
        <div className="progress-phases">
          {[
            { name: 'Scaffold', done: true },
            { name: 'DB Schema', done: true },
            { name: 'Binance ETL', done: true },
            { name: 'Reddit ETL', done: true },
            { name: 'Cron Jobs', done: false },
            { name: 'FinBERT ML', done: true },
            { name: 'Backtest', done: false },
            { name: 'Charts', done: true },
          ].map((phase, i) => (
            <div key={phase.name} className={`progress-item ${phase.done ? 'done' : ''}`}>
              <div className="progress-number">{i}</div>
              <span className="progress-name">{phase.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
