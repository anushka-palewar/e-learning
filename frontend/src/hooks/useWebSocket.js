import { useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

export function useWebSocket(onMessage) {
  const { user } = useAuth();
  const wsRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    const WS_URL = process.env.REACT_APP_WS_URL || 'ws://localhost:5000/ws';
    const ws = new WebSocket(`${WS_URL}?userId=${user.user_id}`);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      try { onMessage?.(JSON.parse(e.data)); } catch {}
    };
    ws.onerror = () => {};

    return () => ws.close();
  }, [user]);

  const send = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN)
      wsRef.current.send(JSON.stringify(data));
  }, []);

  return { send };
}
