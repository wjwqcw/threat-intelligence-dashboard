import * as echarts from "echarts";
import { useEffect, useRef } from "react";
import { useSecurityStore } from "../../stores/securityStore";

const localDataCenter: [number, number] = [116.4074, 39.9042];

export function AttackTraceMap() {
  const ref = useRef<HTMLDivElement>(null);
  const latestEvents = useSecurityStore((state) => state.latestEvents);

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

    chart.setOption({
      animationDurationUpdate: 500,
      grid: { inset: 0 },
      xAxis: {
        min: -180,
        max: 180,
        show: false
      },
      yAxis: {
        min: -65,
        max: 80,
        show: false
      },
      series: [
        {
          type: "lines",
          coordinateSystem: "cartesian2d",
          polyline: false,
          data: latestEvents.map((event) => ({ coords: [event.geo, localDataCenter] })),
          effect: {
            show: true,
            period: 3,
            trailLength: 0.35,
            symbol: "arrow",
            symbolSize: 7,
            color: "#fb923c"
          },
          lineStyle: {
            color: "rgba(34, 211, 238, 0.55)",
            width: 1,
            curveness: 0.2
          }
        },
        {
          type: "effectScatter",
          coordinateSystem: "cartesian2d",
          data: latestEvents.map((event) => ({
            value: [...event.geo, event.severity === "critical" ? 16 : 9],
            name: `${event.sourceCountry}-${event.sourceIp}`
          })),
          rippleEffect: { brushType: "stroke", scale: 3 },
          symbolSize: (value: number[]) => value[2],
          itemStyle: { color: "#ef4444" }
        },
        {
          type: "scatter",
          coordinateSystem: "cartesian2d",
          data: [{ value: localDataCenter, name: "本地数据中心" }],
          symbolSize: 18,
          itemStyle: { color: "#22c55e", shadowBlur: 18, shadowColor: "#22c55e" }
        }
      ]
    });
  }, [latestEvents]);

  return (
    <div className="trace-map">
      <div ref={ref} className="chart chart--map" />
      <div className="map-grid" />
    </div>
  );
}
