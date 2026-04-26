import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";

const port = Number(process.env.PORT ?? 8787);
const maxLogs = 100000;

const threatTypes = ["DDoS", "SSH Brute Force", "Web Exploit", "Malware Download", "Credential Stuffing"];
const severityByThreat = {
  DDoS: ["high", "critical"],
  "SSH Brute Force": ["low", "medium", "high"],
  "Web Exploit": ["medium", "high", "critical"],
  "Malware Download": ["medium", "high"],
  "Credential Stuffing": ["low", "medium", "high"]
};

const sources = [
  ["美国", "洛杉矶", [-118.2437, 34.0522]],
  ["德国", "法兰克福", [8.6821, 50.1109]],
  ["俄罗斯", "莫斯科", [37.6173, 55.7558]],
  ["新加坡", "新加坡", [103.8198, 1.3521]],
  ["巴西", "圣保罗", [-46.6333, -23.5505]],
  ["印度", "孟买", [72.8777, 19.076]],
  ["英国", "伦敦", [-0.1276, 51.5072]],
  ["日本", "东京", [139.6917, 35.6895]],
  ["澳大利亚", "悉尼", [151.2093, -33.8688]]
];

const nodes = [
  makeNode("core-api", "核心业务 API", "core-server", [0, 0.3, 0], 42, 58, 1284, 31),
  makeNode("core-db", "交易数据库", "core-server", [1.6, -0.2, -0.8], 37, 69, 842, 24),
  makeNode("cowrie-a", "Cowrie SSH 蜜罐 A", "cowrie-honeypot", [-3.2, 0.1, 1.8], 29, 45, 419, 78),
  makeNode("cowrie-b", "Cowrie SSH 蜜罐 B", "cowrie-honeypot", [3.4, 0.4, 2.1], 34, 52, 502, 84),
  makeNode("dionaea-a", "Dionaea 捕获节点 A", "dionaea-honeypot", [-2.8, -0.4, -2.4], 26, 39, 224, 69),
  makeNode("edge-gw", "边界流量网关", "edge-gateway", [2.6, -0.1, -2.5], 51, 61, 3168, 46)
];

const targetNodes = nodes.filter((node) => node.kind.includes("honeypot") || node.kind === "edge-gateway");
const logs = [];
const policyHistory = [];
const blockedIps = new Set();
const redirectedIps = new Set();

const server = createServer(async (request, response) => {
  setCorsHeaders(response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);

  try {
    if (request.method === "GET" && url.pathname === "/api/health") {
      sendJson(response, 200, { ok: true, uptime: process.uptime(), clients: wss.clients.size });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/nodes") {
      sendJson(response, 200, { nodes });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/logs") {
      const limit = Math.min(Number(url.searchParams.get("limit") ?? 200), 2000);
      sendJson(response, 200, { logs: logs.slice(0, limit), total: logs.length });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/policies") {
      sendJson(response, 200, { policies: policyHistory });
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/policies") {
      const command = await readJson(request);
      const policy = applyPolicy(command);
      broadcast({ type: "policy.applied", payload: policy });
      sendJson(response, 201, { ok: true, policy });
      return;
    }

    sendJson(response, 404, { error: "Not found" });
  } catch (error) {
    sendJson(response, 500, { error: error instanceof Error ? error.message : "Internal server error" });
  }
});

const wss = new WebSocketServer({ server, path: "/ws/threats" });

wss.on("connection", (socket) => {
  socket.isAlive = true;
  socket.send(JSON.stringify({ type: "snapshot", payload: { nodes, logs: logs.slice(0, 100), policies: policyHistory } }));

  socket.on("pong", () => {
    socket.isAlive = true;
  });

  socket.on("message", (raw) => {
    const message = safeParse(raw.toString());
    if (message?.type === "ping") socket.send(JSON.stringify({ type: "pong", ts: Date.now() }));
    if (message?.type === "policy.dispatch") {
      const policy = applyPolicy(message.payload);
      broadcast({ type: "policy.applied", payload: policy });
    }
  });
});

setInterval(() => {
  wss.clients.forEach((socket) => {
    if (!socket.isAlive) {
      socket.terminate();
      return;
    }
    socket.isAlive = false;
    socket.ping();
  });
}, 15000);

setInterval(() => {
  const batch = createThreatBatch(18 + Math.floor(Math.random() * 35));
  if (!batch.length) return;
  logs.unshift(...batch);
  logs.splice(maxLogs);
  updateNodeLoad(batch);
  broadcast({ type: "threat.batch", payload: batch });
}, 500);

server.listen(port, () => {
  console.log(`Threat backend listening on http://localhost:${port}`);
  console.log(`WebSocket endpoint ws://localhost:${port}/ws/threats`);
});

function makeNode(id, name, kind, position, cpu, memory, connections, risk) {
  return { id, name, kind, position, cpu, memory, connections, risk };
}

function createThreatBatch(size) {
  return Array.from({ length: size }, createThreatEvent).filter((event) => !blockedIps.has(event.sourceIp));
}

function createThreatEvent() {
  const [sourceCountry, sourceCity, geo] = pick(sources);
  const threatType = pick(threatTypes);
  const target = pickTargetNode(threatType);
  const sourceIp = randomIp();

  return {
    id: randomUUID(),
    timestamp: Date.now(),
    sourceIp,
    sourceCountry,
    sourceCity,
    geo,
    targetNodeId: target.id,
    targetName: target.name,
    threatType,
    severity: pick(severityByThreat[threatType]),
    detail: createThreatDetail(threatType, redirectedIps.has(sourceIp))
  };
}

function pickTargetNode(threatType) {
  if (threatType === "SSH Brute Force") return pick(targetNodes.filter((node) => node.kind === "cowrie-honeypot"));
  if (threatType === "Malware Download") return pick(targetNodes.filter((node) => node.kind === "dionaea-honeypot"));
  return pick(targetNodes);
}

function createThreatDetail(threatType, redirected) {
  const suffix = redirected ? "，已按策略引流至蜜罐" : "";
  if (threatType === "SSH Brute Force") return `Cowrie 捕获弱口令尝试 root/admin${suffix}`;
  if (threatType === "Malware Download") return `Dionaea 捕获可疑 payload 下载${suffix}`;
  if (threatType === "Web Exploit") return `Web 漏洞利用载荷命中 WAF 规则${suffix}`;
  if (threatType === "Credential Stuffing") return `凭证撞库行为触发频率阈值${suffix}`;
  return `DDoS 流量突增，触发清洗中心调度${suffix}`;
}

function updateNodeLoad(events) {
  for (const node of nodes) {
    const hits = events.filter((event) => event.targetNodeId === node.id).length;
    if (!hits) {
      node.cpu = Math.max(18, node.cpu - 0.2);
      node.memory = Math.max(26, node.memory - 0.12);
      continue;
    }
    node.cpu = Math.min(98, node.cpu + hits * 0.35);
    node.memory = Math.min(96, node.memory + hits * 0.22);
    node.connections += hits * 7;
    node.risk = Math.min(100, node.risk + hits * 0.6);
  }
}

function applyPolicy(command) {
  if (!command?.ip || !command?.action) {
    throw new Error("Invalid policy command");
  }

  if (command.action === "block") blockedIps.add(command.ip);
  if (command.action === "redirect-honeypot") redirectedIps.add(command.ip);

  const policy = {
    id: randomUUID(),
    ip: String(command.ip),
    action: command.action,
    honeypotWeight: Number(command.honeypotWeight ?? 50),
    status: "deployed",
    createdAt: Date.now()
  };

  policyHistory.unshift(policy);
  policyHistory.splice(50);
  return policy;
}

function broadcast(message) {
  const payload = JSON.stringify(message);
  wss.clients.forEach((socket) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(payload);
  });
}

function sendJson(response, status, payload) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        request.destroy();
        reject(new Error("Request body too large"));
      }
    });
    request.on("end", () => resolve(body ? JSON.parse(body) : {}));
    request.on("error", reject);
  });
}

function safeParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function randomIp() {
  return `${randomInt(1, 223)}.${randomInt(1, 255)}.${randomInt(1, 255)}.${randomInt(1, 255)}`;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
