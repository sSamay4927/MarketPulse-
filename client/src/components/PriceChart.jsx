import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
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

function PriceTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0]?.payload;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{formatDateLabel(label)}</div>
      <div className="chart-tooltip-row">Close: ${point.close}</div>
      <div className="chart-tooltip-row">MA50: {point.ma50 ? `$${point.ma50}` : 'N/A'}</div>
      <div className="chart-tooltip-row">Sentiment: {point.sentimentLabel}</div>
      {point.signal ? <div className="chart-tooltip-row">Signal: {point.signal}</div> : null}
    </div>
  );
}

function PriceChart({ data, trades, loading }) {
  const buySignals = data.filter((item) => item.signal === 'BUY');
  const sellSignals = data.filter((item) => item.signal === 'SELL');

  return (
    <div className="chart-card">
      <div className="chart-header">
        <h3 className="chart-title">Price and Moving Average</h3>
        <span className="chart-subtitle">
          BTCUSDT · MA50 · {trades.length} trade{trades.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="chart-body chart-body-graph">
        {loading ? (
          <p className="chart-placeholder-text">Loading chart data...</p>
        ) : data && data.length > 0 ? (
          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={data} syncId="market-view">
              <defs>
                <linearGradient id="closeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#00d4ff" stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="time"
                tickFormatter={formatDateLabel}
                tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={['dataMin - 500', 'dataMax + 500']}
                tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                tickFormatter={(value) => `$${Math.round(value / 1000)}k`}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<PriceTooltip />} />
              <Area
                type="monotone"
                dataKey="close"
                stroke="#00d4ff"
                fill="url(#closeFill)"
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="ma50"
                stroke="#ffb000"
                strokeWidth={2}
                dot={false}
              />
              {buySignals.map((point) => (
                <ReferenceDot
                  key={`buy-${point.time}`}
                  x={point.time}
                  y={point.close}
                  r={6}
                  fill="#00e676"
                  stroke="rgba(6,18,12,0.8)"
                  ifOverflow="extendDomain"
                />
              ))}
              {sellSignals.map((point) => (
                <ReferenceDot
                  key={`sell-${point.time}`}
                  x={point.time}
                  y={point.close}
                  r={6}
                  fill="#ff5252"
                  stroke="rgba(28,8,8,0.8)"
                  ifOverflow="extendDomain"
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-empty">
            <span className="empty-icon">🕐</span>
            <p>Awaiting price data ingestion</p>
            <span className="empty-hint">Run price ingestion to populate this chart</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default PriceChart;
