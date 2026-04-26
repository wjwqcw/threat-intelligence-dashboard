import { FormEvent, useMemo, useState } from "react";
import { useSecurityStore } from "../../stores/securityStore";
import type { PolicyCommand } from "../../types/security";
import { httpClient } from "../../api/http";

export function DefenseControlPanel() {
  const logs = useSecurityStore((state) => state.logs);
  const stages = useSecurityStore((state) => state.defenseStages);
  const history = useSecurityStore((state) => state.policyHistory);
  const dispatchPolicy = useSecurityStore((state) => state.dispatchPolicy);
  const recentIps = useMemo(() => [...new Set(logs.slice(0, 20).map((log) => log.sourceIp))], [logs]);
  const [ip, setIp] = useState("");
  const [action, setAction] = useState<PolicyCommand["action"]>("block");
  const [honeypotWeight, setHoneypotWeight] = useState(65);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ip.trim()) return;
    const command = { ip: ip.trim(), action, honeypotWeight };

    try {
      await httpClient.post("/policies", command);
      dispatchPolicy(command);
    } catch {
      dispatchPolicy(command);
    }
  };

  return (
    <div className="defense-control">
      <form className="policy-form" onSubmit={submit}>
        <label>
          恶意 IP
          <input
            list="recentIps"
            value={ip}
            onChange={(event) => setIp(event.target.value)}
            placeholder="选择或输入 IP"
          />
          <datalist id="recentIps">
            {recentIps.map((item) => (
              <option value={item} key={item} />
            ))}
          </datalist>
        </label>

        <label>
          策略动作
          <select value={action} onChange={(event) => setAction(event.target.value as PolicyCommand["action"])}>
            <option value="block">全网封堵</option>
            <option value="rate-limit">速率限制</option>
            <option value="redirect-honeypot">引流至蜜罐</option>
          </select>
        </label>

        <label>
          蜜罐权重 {honeypotWeight}%
          <input
            type="range"
            min="0"
            max="100"
            value={honeypotWeight}
            onChange={(event) => setHoneypotWeight(Number(event.target.value))}
          />
        </label>

        <button type="submit">下发策略</button>
      </form>

      <div className="defense-flow">
        {stages.map((stage, index) => (
          <div className={`flow-step ${stage.completed ? "is-complete" : ""} ${stage.active ? "is-active" : ""}`} key={stage.key}>
            <span>{index + 1}</span>
            <strong>{stage.label}</strong>
          </div>
        ))}
      </div>

      <div className="policy-history">
        {history.length ? (
          history.map((item, index) => (
            <p key={`${item.ip}-${index}`}>
              {item.ip} · {item.action} · 权重 {item.honeypotWeight}%
            </p>
          ))
        ) : (
          <p>等待策略下发</p>
        )}
      </div>
    </div>
  );
}
