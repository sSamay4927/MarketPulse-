import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import './PriceChart.css';

function formatDateLabel(value) {
  return new Date(value).toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
  });
}

function scoreToColor(value) {
  if (value > 0.15) {
    return '#00e676';
  }

  if (value < -0.15) {
    return '#ff5252';
  }

  return '#9aa4bf';
}

function SentimentTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0]?.payload;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{formatDateLabel(label)}</div>
      <div className="chart-tooltip-row">Score: {point.sentimentScore}</div>
      <div className="chart-tooltip-row">Label: {point.sentimentLabel}</div>
    </div>
  );
}

function SentimentChart({ data, loading }) {
  return (
    <div className="chart-card">
      <div className="chart-header">
        <h3 className="chart-title">Sentiment Analysis</h3>
        <span className="chart-subtitle">Reddit · FinBERT</span>
      </div>
      <div className="chart-body chart-body-graph">
        {loading ? (
          <p className="chart-placeholder-text">Loading chart data...</p>
        ) : data && data.length > 0 ? (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={data} syncId="market-view">
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="time"
                tickFormatter={formatDateLabel}
                tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[-1, 1]}
                tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                tickFormatter={(value) => value.toFixed(1)}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<SentimentTooltip />} />
              <Bar dataKey="sentimentScore" radius={[6, 6, 0, 0]}>
                {data.map((entry) => (
                  <Cell key={`sentiment-${entry.time}`} fill={scoreToColor(entry.sentimentScore)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-empty">
            <span className="empty-icon">💬</span>
            <p>Awaiting sentiment data</p>
            <span className="empty-hint">Run Reddit ingestion and FinBERT analysis first</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default SentimentChart;
