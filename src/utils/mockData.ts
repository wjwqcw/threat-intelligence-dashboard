import type { AttackEvent, SecurityNode, ThreatStats, ThreatType } from "../types/security";

export const initialNodes: SecurityNode[] = [
  {
    id: "core-api",
    name: "核心业务 API",
    kind: "core-server",
    position: [0, 0.3, 0],
    cpu: 42,
    memory: 58,
    connections: 1284,
    risk: 31
  },
  {
    id: "core-db",
    name: "交易数据库",
    kind: "core-server",
    position: [1.6, -0.2, -0.8],
    cpu: 37,
    memory: 69,
    connections: 842,
    risk: 24
  },
  {
    id: "cowrie-a",
    name: "Cowrie SSH 蜜罐 A",
    kind: "cowrie-honeypot",
    position: [-3.2, 0.1, 1.8],
    cpu: 29,
    memory: 45,
    connections: 419,
    risk: 78
  },
  {
    id: "cowrie-b",
    name: "Cowrie SSH 蜜罐 B",
    kind: "cowrie-honeypot",
    position: [3.4, 0.4, 2.1],
    cpu: 34,
    memory: 52,
    connections: 502,
    risk: 84
  },
  {
    id: "dionaea-a",
    name: "Dionaea 捕获节点 A",
    kind: "dionaea-honeypot",
    position: [-2.8, -0.4, -2.4],
    cpu: 26,
    memory: 39,
    connections: 224,
    risk: 69
  },
  {
    id: "edge-gw",
    name: "边界流量网关",
    kind: "edge-gateway",
    position: [2.6, -0.1, -2.5],
    cpu: 51,
    memory: 61,
    connections: 3168,
    risk: 46
  }
];

export const emptyThreatStats = (): ThreatStats => ({
  DDoS: 0,
  "SSH Brute Force": 0,
  "Web Exploit": 0,
  "Malware Download": 0,
  "Credential Stuffing": 0
});

const countries = [
  ["美国", "洛杉矶", [-118.2437, 34.0522]],
  ["德国", "法兰克福", [8.6821, 50.1109]],
  ["俄罗斯", "莫斯科", [37.6173, 55.7558]],
  ["新加坡", "新加坡", [103.8198, 1.3521]],
  ["巴西", "圣保罗", [-46.6333, -23.5505]],
  ["印度", "孟买", [72.8777, 19.076]],
  ["英国", "伦敦", [-0.1276, 51.5072]]
] as const;

const threatTypes: ThreatType[] = [
  "DDoS",
  "SSH Brute Force",
  "Web Exploit",
  "Malware Download",
  "Credential Stuffing"
];

const targetNodes = initialNodes.filter((node) => node.kind.includes("honeypot") || node.kind === "edge-gateway");

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function randomIp() {
  return `${Math.ceil(Math.random() * 223)}.${Math.ceil(Math.random() * 255)}.${Math.ceil(
    Math.random() * 255
  )}.${Math.ceil(Math.random() * 255)}`;
}

export function createMockAttackEvent(): AttackEvent {
  const [sourceCountry, sourceCity, geo] = pick(countries);
  const target = pick(targetNodes);
  const threatType = pick(threatTypes);
  const severityPool = threatType === "DDoS" ? ["high", "critical"] : ["low", "medium", "high"];
  const severity = pick(severityPool as AttackEvent["severity"][]);

  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    sourceIp: randomIp(),
    sourceCountry,
    sourceCity,
    geo: geo as [number, number],
    targetNodeId: target.id,
    targetName: target.name,
    threatType,
    severity,
    detail:
      threatType === "SSH Brute Force"
        ? "Cowrie 捕获弱口令尝试 root/admin"
        : threatType === "Malware Download"
          ? "Dionaea 捕获可疑 payload 下载"
          : "命中动态威胁情报规则"
  };
}

export function createMockBatch(size = 24) {
  return Array.from({ length: size }, createMockAttackEvent);
}
