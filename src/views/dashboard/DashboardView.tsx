import { useRef } from "react";
import { useThreatStream } from "../../hooks/useThreatStream";
import { Panel } from "../../components/common/Panel";
import { AttackTraceMap } from "../../components/business/AttackTraceMap";
import { ThreatRadarChart } from "../../components/business/ThreatRadarChart";
import { NetworkTopology3D } from "../../components/business/NetworkTopology3D";
import { VirtualLogList } from "../../components/business/VirtualLogList";
import { DefenseControlPanel } from "../../components/business/DefenseControlPanel";
import { useSecurityStore } from "../../stores/securityStore";
import { HeaderBar } from "./components/HeaderBar";

export function DashboardView() {
  useThreatStream();
  const overviewRef = useRef<HTMLElement>(null);
  const intelligenceRef = useRef<HTMLElement>(null);
  const assetsRef = useRef<HTMLElement>(null);
  const policyRef = useRef<HTMLElement>(null);
  const logs = useSecurityStore((state) => state.logs);
  const nodes = useSecurityStore((state) => state.nodes);
  const policies = useSecurityStore((state) => state.policyHistory);
  const threatStats = useSecurityStore((state) => state.threatStats);

  const scrollTo = (target: HTMLElement | null) => {
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const topIps = [...new Set(logs.slice(0, 120).map((log) => log.sourceIp))].slice(0, 8);
  const recentCritical = logs.filter((log) => log.severity === "critical").slice(0, 6);

  return (
    <main className="dashboard">
      <HeaderBar />

      <nav className="dashboard-nav" aria-label="大屏导航">
        <button type="button" onClick={() => scrollTo(overviewRef.current)}>实时态势</button>
        <button type="button" onClick={() => scrollTo(intelligenceRef.current)}>威胁情报</button>
        <button type="button" onClick={() => scrollTo(assetsRef.current)}>节点资产</button>
        <button type="button" onClick={() => scrollTo(policyRef.current)}>策略审计</button>
      </nav>

      <section className="dashboard-grid dashboard-section" ref={overviewRef}>
        <div className="left-column">
          <Panel title="全球攻击溯源" subtitle="攻击源 IP 地理分布与飞线追踪">
            <AttackTraceMap />
          </Panel>
          <Panel title="威胁类型雷达" subtitle="DDoS / SSH 爆破 / Web Exploit / Malware">
            <ThreatRadarChart />
          </Panel>
        </div>

        <Panel title="3D 网络拓扑与防御节点" subtitle="核心服务器、Cowrie SSH 蜜罐、Dionaea 捕获节点" className="center-panel">
          <NetworkTopology3D />
        </Panel>

        <Panel title="海量实时拦截日志" subtitle="虚拟列表渲染，悬停暂停自动追踪">
          <VirtualLogList />
        </Panel>
      </section>

      <section className="dashboard-section" ref={policyRef}>
        <Panel title="闭环反馈与策略控制" subtitle="发现攻击 -> 蜜罐引流 -> 提取特征 -> 生成规则 -> 下发全网">
          <DefenseControlPanel />
        </Panel>
      </section>

      <section className="detail-grid dashboard-section" ref={intelligenceRef}>
        <Panel title="威胁情报画像" subtitle="按源 IP、攻击类型和严重级别聚合">
          <div className="intel-grid">
            <div className="intel-list">
              <h3>高频攻击源</h3>
              {topIps.map((ip, index) => (
                <button type="button" key={ip}>
                  <span>#{index + 1}</span>
                  <strong>{ip}</strong>
                  <small>{logs.filter((log) => log.sourceIp === ip).length} 次命中</small>
                </button>
              ))}
            </div>
            <div className="intel-list">
              <h3>高危事件队列</h3>
              {recentCritical.map((event) => (
                <article key={event.id}>
                  <strong>{event.threatType}</strong>
                  <span>{event.sourceIp} {"->"} {event.targetName}</span>
                  <small>{event.detail}</small>
                </article>
              ))}
            </div>
            <div className="threat-bars">
              <h3>威胁类型排行</h3>
              {Object.entries(threatStats).map(([name, value]) => (
                <div className="threat-bar" key={name}>
                  <span>{name}</span>
                  <div>
                    <i style={{ width: `${Math.min(100, value)}%` }} />
                  </div>
                  <b>{value}</b>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="接口与链路状态" subtitle="后端 REST/WebSocket 接入情况">
          <div className="api-grid">
            <article>
              <strong>WebSocket</strong>
              <span>ws://localhost:8787/ws/threats</span>
              <b>实时批量推送</b>
            </article>
            <article>
              <strong>REST Policies</strong>
              <span>POST /api/policies</span>
              <b>策略下发</b>
            </article>
            <article>
              <strong>REST Logs</strong>
              <span>GET /api/logs?limit=200</span>
              <b>历史查询</b>
            </article>
          </div>
        </Panel>
      </section>

      <section className="asset-grid dashboard-section" ref={assetsRef}>
        <Panel title="节点资产与蜜罐部署" subtitle="核心业务服务器、边界网关与高/低交互蜜罐">
          <div className="asset-cards">
            {nodes.map((node) => (
              <article className="asset-card" key={node.id}>
                <div>
                  <strong>{node.name}</strong>
                  <span>{node.kind}</span>
                </div>
                <dl>
                  <div><dt>CPU</dt><dd>{node.cpu.toFixed(1)}%</dd></div>
                  <div><dt>内存</dt><dd>{node.memory.toFixed(1)}%</dd></div>
                  <div><dt>连接</dt><dd>{node.connections}</dd></div>
                  <div><dt>风险</dt><dd>{node.risk.toFixed(1)}</dd></div>
                </dl>
              </article>
            ))}
          </div>
        </Panel>

        <Panel title="策略审计记录" subtitle="模拟全网封堵、限速、蜜罐引流指令">
          <div className="audit-list">
            {policies.length ? (
              policies.map((policy, index) => (
                <article key={`${policy.ip}-${index}`}>
                  <strong>{policy.ip}</strong>
                  <span>{policy.action}</span>
                  <small>蜜罐权重 {policy.honeypotWeight}%</small>
                </article>
              ))
            ) : (
              <p>暂无策略记录，请在上方控制台下发一条策略。</p>
            )}
          </div>
        </Panel>
      </section>
    </main>
  );
}
