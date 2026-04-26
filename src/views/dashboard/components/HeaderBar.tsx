import { useMemo } from "react";
import { MetricCard } from "../../../components/common/MetricCard";
import { useSecurityStore } from "../../../stores/securityStore";

export function HeaderBar() {
  const logs = useSecurityStore((state) => state.logs);
  const nodes = useSecurityStore((state) => state.nodes);
  const wsStatus = useSecurityStore((state) => state.wsStatus);

  const metrics = useMemo(() => {
    const critical = logs.filter((log) => log.severity === "critical").length;
    const avgRisk = nodes.reduce((sum, node) => sum + node.risk, 0) / nodes.length;
    const honeypotHits = logs.filter((log) => log.targetName.includes("蜜罐") || log.targetName.includes("Dionaea")).length;

    return { critical, avgRisk, honeypotHits };
  }, [logs, nodes]);

  return (
    <header className="dashboard-header">
      <div>
        <p className="kicker">Threat Intelligence Dashboard</p>
        <h1>智能化网络安全与态势感知大屏</h1>
      </div>
      <div className="header-metrics">
        <MetricCard label="拦截总量" value={logs.length.toLocaleString()} trend="500ms 批处理" tone="cyan" />
        <MetricCard label="高危事件" value={metrics.critical} trend="实时聚合" tone="red" />
        <MetricCard label="蜜罐命中" value={metrics.honeypotHits} trend="Cowrie / Dionaea" tone="orange" />
        <MetricCard label="平均风险" value={metrics.avgRisk.toFixed(1)} trend={`WS: ${wsStatus}`} tone="green" />
      </div>
    </header>
  );
}
