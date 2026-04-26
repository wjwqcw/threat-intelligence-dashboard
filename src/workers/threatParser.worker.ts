import { emptyThreatStats } from "../utils/mockData";
import type { AttackEvent, WorkerParseResult } from "../types/security";

self.onmessage = (message: MessageEvent<unknown[]>) => {
  const statsDelta = emptyThreatStats();
  const events: AttackEvent[] = [];

  for (const item of message.data) {
    const event = normalizeEvent(item);
    if (!event) continue;
    events.push(event);
    statsDelta[event.threatType] += 1;
  }

  const result: WorkerParseResult = { events, statsDelta };
  self.postMessage(result);
};

function normalizeEvent(input: unknown): AttackEvent | null {
  if (!input || typeof input !== "object") return null;

  const event = input as Partial<AttackEvent>;
  if (!event.sourceIp || !event.targetNodeId || !event.threatType) return null;

  return {
    id: event.id ?? crypto.randomUUID(),
    timestamp: event.timestamp ?? Date.now(),
    sourceIp: event.sourceIp,
    sourceCountry: event.sourceCountry ?? "未知",
    sourceCity: event.sourceCity ?? "未知",
    geo: event.geo ?? [0, 0],
    targetNodeId: event.targetNodeId,
    targetName: event.targetName ?? event.targetNodeId,
    threatType: event.threatType,
    severity: event.severity ?? "medium",
    detail: event.detail ?? "命中威胁规则"
  };
}
