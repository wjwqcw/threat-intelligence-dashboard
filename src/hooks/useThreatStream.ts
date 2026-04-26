import { useEffect, useMemo, useRef } from "react";
import type { WorkerParseResult } from "../types/security";
import { createMockBatch } from "../utils/mockData";
import { useSecurityStore } from "../stores/securityStore";
import { useWebSocket } from "./useWebSocket";

export function useThreatStream() {
  const bufferRef = useRef<unknown[]>([]);
  const worker = useMemo(
    () => new Worker(new URL("../workers/threatParser.worker.ts", import.meta.url), { type: "module" }),
    []
  );
  const ingestEvents = useSecurityStore((state) => state.ingestEvents);
  const updateNodeLoad = useSecurityStore((state) => state.updateNodeLoad);
  const setWsStatus = useSecurityStore((state) => state.setWsStatus);
  const setSnapshot = useSecurityStore((state) => state.setSnapshot);
  const wsUrl =
    (import.meta.env.VITE_THREAT_WS_URL as string | undefined) ??
    `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:8787/ws/threats`;

  useWebSocket(
    wsUrl ?? null,
    (payload) => {
      if (isEnvelope(payload)) {
        if (payload.type === "snapshot") {
          setSnapshot(payload.payload as Parameters<typeof setSnapshot>[0]);
          return;
        }

        if (payload.type === "threat.batch") {
          bufferRef.current.push(...((payload.payload as unknown[]) ?? []));
          return;
        }

        return;
      }

      if (Array.isArray(payload)) bufferRef.current.push(...payload);
      else bufferRef.current.push(payload);
    },
    setWsStatus
  );

  useEffect(() => {
    worker.onmessage = (message: MessageEvent<WorkerParseResult>) => {
      ingestEvents(message.data.events, message.data.statsDelta);
      updateNodeLoad(message.data.events);
    };

    const producer = window.setInterval(() => {
      if (!wsUrl) bufferRef.current.push(...createMockBatch(18 + Math.floor(Math.random() * 24)));
    }, 260);

    const flusher = window.setInterval(() => {
      const batch = bufferRef.current.splice(0, bufferRef.current.length);
      if (batch.length) worker.postMessage(batch);
    }, 500);

    return () => {
      window.clearInterval(producer);
      window.clearInterval(flusher);
      worker.terminate();
    };
  }, [ingestEvents, setSnapshot, updateNodeLoad, worker, wsUrl]);
}

function isEnvelope(payload: unknown): payload is { type: string; payload?: unknown } {
  return Boolean(payload && typeof payload === "object" && "type" in payload);
}
