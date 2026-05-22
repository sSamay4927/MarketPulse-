import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

/**
 * Health check
 */
export const getHealth = () => api.get('/health');

/**
 * Prices
 */
export const ingestPrices = (params) => api.post('/prices/ingest', params);
export const getPrices = (params) => api.get('/prices', { params });

/**
 * Sentiment
 */
export const ingestSentiment = (params) => api.post('/sentiment/ingest', params);
export const analyzeSentiment = () => api.post('/sentiment/analyze');
export const getSentiment = (params) => api.get('/sentiment', { params });

/**
 * Backtest
 */
export const getBacktest = (symbol) => api.get('/backtest', { params: { symbol } });

export default api;
