import React, { useState, useEffect, useCallback, useRef } from 'react';
import Dashboard from './components/Dashboard';

const RECONNECT_DELAY = 3000;
const MAX_RECONNECT_DELAY = 30000;
const WS_URL = 'ws://localhost:3001';

function App() {
  const [outlets, setOutlets] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectDelayRef = useRef(RECONNECT_DELAY);
  const mountedRef = useRef(true);

  const handleMessage = useCallback((data) => {
    if (data.type === 'sensor') {
      const { outletId, ph, heavyMetal, timestamp } = data.data;
      if (!outletId || ph === undefined || heavyMetal === undefined) return;
      setOutlets(prev => {
        const outlet = prev[outletId] || { history: [], isAlerting: false, isCritical: false };
        const history = [...outlet.history, { ph, heavyMetal, timestamp }];
        if (history.length > 120) {
          history.shift();
        }
        return {
          ...prev,
          [outletId]: {
            ...outlet,
            latestData: { ph, heavyMetal, timestamp },
            history
          }
        };
      });
    } else if (data.type === 'alert') {
      const { outletId, alertType, ph, heavyMetal, timestamp, isCritical, criticalLevel, continuousRisingMinutes, notificationId, notificationStatus } = data;
      if (!outletId) return;
      setOutlets(prev => ({
        ...prev,
        [outletId]: {
          ...(prev[outletId] || { history: [], isAlerting: false, isCritical: false }),
          isAlerting: true,
          isCritical: isCritical || false,
          criticalLevel,
          alertType,
          notificationId,
          notificationStatus,
          continuousRisingMinutes
        }
      }));
      if (timestamp) {
        setAlerts(prev => [{
          id: `${outletId}-${timestamp}`,
          outletId,
          alertType,
          ph,
          heavyMetal,
          timestamp,
          isCritical: isCritical || false,
          criticalLevel,
          continuousRisingMinutes,
          notificationId,
          notificationStatus
        }, ...prev.slice(0, 19)]);
      }
    } else if (data.type === 'alert_resolved') {
      const { outletId } = data;
      if (!outletId) return;
      setOutlets(prev => ({
        ...prev,
        [outletId]: {
          ...(prev[outletId] || { history: [], isAlerting: false, isCritical: false }),
          isAlerting: false,
          isCritical: false
        }
      }));
    } else if (data.type === 'notification') {
      setNotifications(prev => [data.data, ...prev.slice(0, 49)]);
    } else if (data.type === 'notification_queue') {
      if (Array.isArray(data.data)) {
        setNotifications(data.data.slice(0, 50));
      }
    } else if (data.type === 'initial') {
      if (!data.outlets || !Array.isArray(data.outlets)) return;
      const initialOutlets = {};
      data.outlets.forEach(o => {
        if (o.outletId && o.latestData) {
          initialOutlets[o.outletId] = {
            latestData: o.latestData,
            history: [o.latestData],
            isAlerting: false,
            isCritical: false
          };
        }
      });
      setOutlets(initialOutlets);
    }
  }, []);

  const connect = useCallback(() => {
    if (!mountedRef.current) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('Connected to gateway');
        setConnected(true);
        reconnectDelayRef.current = RECONNECT_DELAY;
        ws.send(JSON.stringify({ type: 'register', clientType: 'frontend' }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ping') {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'pong' }));
            }
            return;
          }
          handleMessage(data);
        } catch (e) {
          console.error('Parse error:', e);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        console.log('Disconnected, will reconnect...');
        scheduleReconnect();
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (e) {
      console.error('Failed to create WebSocket:', e);
      scheduleReconnect();
    }
  }, [handleMessage]);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
    }
    const delay = reconnectDelayRef.current;
    console.log(`Reconnecting in ${delay}ms...`);
    reconnectTimerRef.current = setTimeout(() => {
      reconnectDelayRef.current = Math.min(reconnectDelayRef.current * 2, MAX_RECONNECT_DELAY);
      connect();
    }, delay);
  }, [connect]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  return (
    <div style={{ minHeight: '100vh', background: '#0a1628' }}>
      <Dashboard outlets={outlets} alerts={alerts} notifications={notifications} connected={connected} />
    </div>
  );
}

export default App;
