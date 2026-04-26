import { useEffect, useRef } from "react";
import { ReliableWebSocketClient } from "../api/wsClient";

export function useWebSocket(
  url: string | null,
  onMessage: (payload: unknown) => void,
  onStatus?: (status: string) => void
) {
  const onMessageRef = useRef(onMessage);
  const onStatusRef = useRef(onStatus);

  onMessageRef.current = onMessage;
  onStatusRef.current = onStatus;

  useEffect(() => {
    if (!url) return;

    const client = new ReliableWebSocketClient(url, {
      heartbeatInterval: 12000,
      heartbeatPayload: () => ({ type: "ping", ts: Date.now() })
    });

    const offMessage = client.onMessage((payload) => onMessageRef.current(payload));
    const offStatus = client.onStatus((status) => onStatusRef.current?.(status));

    client.connect();

    return () => {
      offMessage();
      offStatus();
      client.close();
    };
  }, [url]);
}
