import { create } from "zustand";
import type { AttackEvent, DefenseStage, PolicyCommand, SecurityNode, ThreatStats } from "../types/security";
import { emptyThreatStats, initialNodes } from "../utils/mockData";

interface SecurityState {
  wsStatus: string;
  nodes: SecurityNode[];
  logs: AttackEvent[];
  latestEvents: AttackEvent[];
  threatStats: ThreatStats;
  policyHistory: PolicyCommand[];
  defenseStages: DefenseStage[];
  setWsStatus: (status: string) => void;
  setSnapshot: (snapshot: { nodes?: SecurityNode[]; logs?: AttackEvent[]; policies?: PolicyCommand[] }) => void;
  ingestEvents: (events: AttackEvent[], delta: ThreatStats) => void;
  updateNodeLoad: (events: AttackEvent[]) => void;
  dispatchPolicy: (command: PolicyCommand) => void;
}

const maxLogs = 100000;

export const useSecurityStore = create<SecurityState>((set) => ({
  wsStatus: "mock",
  nodes: initialNodes,
  logs: [],
  latestEvents: [],
  threatStats: emptyThreatStats(),
  policyHistory: [],
  defenseStages: [
    { key: "detect", label: "发现攻击", active: true, completed: true },
    { key: "lure", label: "蜜罐引流", active: true, completed: true },
    { key: "extract", label: "提取特征", active: true, completed: false },
    { key: "rule", label: "生成规则", active: false, completed: false },
    { key: "deploy", label: "全网下发", active: false, completed: false }
  ],
  setWsStatus: (status) => set({ wsStatus: status }),
  setSnapshot: (snapshot) =>
    set((state) => {
      const logs = snapshot.logs ?? state.logs;
      const stats = emptyThreatStats();
      logs.forEach((event) => {
        stats[event.threatType] += 1;
      });

      return {
        nodes: snapshot.nodes ?? state.nodes,
        logs,
        latestEvents: logs.slice(0, 20),
        policyHistory: snapshot.policies ?? state.policyHistory,
        threatStats: stats
      };
    }),
  ingestEvents: (events, delta) =>
    set((state) => ({
      latestEvents: events.slice(-20),
      logs: [...events, ...state.logs].slice(0, maxLogs),
      threatStats: {
        DDoS: state.threatStats.DDoS + delta.DDoS,
        "SSH Brute Force": state.threatStats["SSH Brute Force"] + delta["SSH Brute Force"],
        "Web Exploit": state.threatStats["Web Exploit"] + delta["Web Exploit"],
        "Malware Download": state.threatStats["Malware Download"] + delta["Malware Download"],
        "Credential Stuffing": state.threatStats["Credential Stuffing"] + delta["Credential Stuffing"]
      }
    })),
  updateNodeLoad: (events) =>
    set((state) => ({
      nodes: state.nodes.map((node) => {
        const hits = events.filter((event) => event.targetNodeId === node.id).length;
        if (!hits) return node;
        return {
          ...node,
          cpu: Math.min(98, node.cpu + hits * 0.8),
          memory: Math.min(96, node.memory + hits * 0.5),
          connections: node.connections + hits * 9,
          risk: Math.min(100, node.risk + hits * 1.4)
        };
      })
    })),
  dispatchPolicy: (command) =>
    set((state) => ({
      policyHistory: [command, ...state.policyHistory].slice(0, 8),
      defenseStages: state.defenseStages.map((stage) => ({
        ...stage,
        active: true,
        completed: true
      }))
    }))
}));
