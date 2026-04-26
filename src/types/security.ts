export type NodeKind = "core-server" | "cowrie-honeypot" | "dionaea-honeypot" | "edge-gateway";

export type ThreatType =
  | "DDoS"
  | "SSH Brute Force"
  | "Web Exploit"
  | "Malware Download"
  | "Credential Stuffing";

export interface SecurityNode {
  id: string;
  name: string;
  kind: NodeKind;
  position: [number, number, number];
  cpu: number;
  memory: number;
  connections: number;
  risk: number;
}

export interface AttackEvent {
  id: string;
  timestamp: number;
  sourceIp: string;
  sourceCountry: string;
  sourceCity: string;
  geo: [number, number];
  targetNodeId: string;
  targetName: string;
  threatType: ThreatType;
  severity: "low" | "medium" | "high" | "critical";
  detail: string;
}

export interface ThreatStats {
  DDoS: number;
  "SSH Brute Force": number;
  "Web Exploit": number;
  "Malware Download": number;
  "Credential Stuffing": number;
}

export interface DefenseStage {
  key: string;
  label: string;
  active: boolean;
  completed: boolean;
}

export interface PolicyCommand {
  ip: string;
  action: "block" | "rate-limit" | "redirect-honeypot";
  honeypotWeight: number;
}

export interface WorkerParseResult {
  events: AttackEvent[];
  statsDelta: ThreatStats;
}
