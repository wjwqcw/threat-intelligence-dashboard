import * as echarts from "echarts";
import { useEffect, useRef } from "react";
import { useSecurityStore } from "../../stores/securityStore";

export function ThreatRadarChart() {
  const ref = useRef<HTMLDivElement>(null);
  const stats = useSecurityStore((state) => state.threatStats);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    const chart = ref.current ? echarts.getInstanceByDom(ref.current) : null;
    if (!chart) return;

    const values = Object.values(stats);
    const max = Math.max(30, ...values) * 1.2;
    chart.setOption({
      animationDurationUpdate: 420,
      radar: {
        radius: "66%",
        axisName: { color: "#b7c9de", fontSize: 11 },
        splitLine: { lineStyle: { color: "rgba(120, 213, 255, 0.22)" } },
        splitArea: { areaStyle: { color: ["rgba(15, 118, 110, 0.06)", "rgba(15, 118, 110, 0.13)"] } },
        axisLine: { lineStyle: { color: "rgba(120, 213, 255, 0.22)" } },
        indicator: Object.keys(stats).map((name) => ({ name, max }))
      },
      series: [
        {
          type: "radar",
          data: [{ value: values, name: "威胁分布" }],
          symbolSize: 5,
          lineStyle: { color: "#22d3ee", width: 2 },
          areaStyle: { color: "rgba(34, 211, 238, 0.2)" },
          itemStyle: { color: "#f97316" }
        }
      ]
    });
  }, [stats]);

  return <div ref={ref} className="chart chart--radar" />;
}
