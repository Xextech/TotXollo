import { useState, useEffect, useCallback, useRef } from 'react';
import { getMetrics, getProcesses } from '../services/systemInfo.js';

const POLL_INTERVAL = 2000; // 2 seconds
const HISTORY_LENGTH = 60; // 60 data points

/**
 * Custom hook for polling system metrics
 * Returns live CPU, RAM, network, disk data
 */
export function useSystemMetrics({ autoStart = true, pollInterval = POLL_INTERVAL } = {}) {
  const [metrics, setMetrics] = useState({
    cpu: 0,
    ram: { total: 0, used: 0, percent: 0 },
    network: { rx: 0, tx: 0 },
    disk: { total: 0, used: 0, percent: 0 },
    os: 'Windows',
    timestamp: Date.now(),
  });

  const [cpuHistory, setCpuHistory] = useState(() => Array(HISTORY_LENGTH).fill(0));
  const [networkHistory, setNetworkHistory] = useState(() => ({
    rx: Array(HISTORY_LENGTH).fill(0),
    tx: Array(HISTORY_LENGTH).fill(0),
  }));
  const [processes, setProcesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPolling, setIsPolling] = useState(autoStart);

  const intervalRef = useRef(null);
  const processIntervalRef = useRef(null);
  const mountedRef = useRef(true);

  const fetchMetrics = useCallback(async () => {
    try {
      const data = await getMetrics();
      if (!mountedRef.current) return;

      setMetrics(data);
      setError(null);
      setLoading(false);

      // Update CPU history
      setCpuHistory(prev => {
        const next = [...prev.slice(1), data.cpu ?? 0];
        return next;
      });

      // Update network history
      setNetworkHistory(prev => ({
        rx: [...prev.rx.slice(1), data.network?.rx ?? 0],
        tx: [...prev.tx.slice(1), data.network?.tx ?? 0],
      }));
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err.message);
      setLoading(false);
    }
  }, []);

  const fetchProcesses = useCallback(async () => {
    try {
      const data = await getProcesses();
      if (!mountedRef.current) return;
      setProcesses(data.slice(0, 20));
    } catch {
      // Silent fail for processes
    }
  }, []);

  const startPolling = useCallback(() => {
    if (intervalRef.current) return;
    setIsPolling(true);
    fetchMetrics();
    fetchProcesses();
    intervalRef.current = setInterval(fetchMetrics, pollInterval);
    processIntervalRef.current = setInterval(fetchProcesses, pollInterval * 2.5);
  }, [fetchMetrics, fetchProcesses, pollInterval]);

  const stopPolling = useCallback(() => {
    setIsPolling(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (processIntervalRef.current) {
      clearInterval(processIntervalRef.current);
      processIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (autoStart) startPolling();
    return () => {
      mountedRef.current = false;
      stopPolling();
    };
  }, [autoStart, startPolling, stopPolling]);

  // Format helpers
  const formatBytes = useCallback((bytes, decimals = 1) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
  }, []);

  const formatSpeed = useCallback((kbps) => {
    if (kbps < 1024) return `${kbps} KB/s`;
    return `${(kbps / 1024).toFixed(1)} MB/s`;
  }, []);

  return {
    metrics,
    cpuHistory,
    networkHistory,
    processes,
    loading,
    error,
    isPolling,
    startPolling,
    stopPolling,
    refresh: fetchMetrics,
    formatBytes,
    formatSpeed,
    // Convenience getters
    cpu: metrics.cpu,
    ram: metrics.ram,
    network: metrics.network,
    disk: metrics.disk,
  };
}
