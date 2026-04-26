import { UIEvent, useEffect, useRef, useState } from "react";
import { useSecurityStore } from "../../stores/securityStore";
import { useResizeObserver } from "../../hooks/useResizeObserver";
import { useVirtualList } from "../../hooks/useVirtualList";

const rowHeight = 58;

export function VirtualLogList() {
  const logs = useSecurityStore((state) => state.logs);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [paused, setPaused] = useState(false);
  const { height } = useResizeObserver(containerRef);
  const virtual = useVirtualList({
    itemHeight: rowHeight,
    viewportHeight: height,
    scrollTop,
    total: logs.length
  });

  const visibleLogs = logs.slice(virtual.start, virtual.end);

  useEffect(() => {
    if (!paused && containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [logs.length, paused]);

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop);
  };

  return (
    <div className="log-list">
      <div className="log-list__meta">
        <span>DOM: {visibleLogs.length}</span>
        <span>总量: {logs.length.toLocaleString()}</span>
        <span>{paused ? "已暂停追踪" : "追踪最新"}</span>
      </div>
      <div
        ref={containerRef}
        className="log-list__viewport"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onScroll={onScroll}
      >
        <div style={{ height: virtual.totalHeight, position: "relative" }}>
          <div style={{ transform: `translateY(${virtual.offsetY}px)` }}>
            {visibleLogs.map((log) => (
              <article className={`log-row log-row--${log.severity}`} key={log.id}>
                <div>
                  <strong>{log.sourceIp}</strong>
                  <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>
                <div>
                  <b>{log.threatType}</b>
                  <small>{log.detail}</small>
                </div>
                <div>
                  <span>{log.targetName}</span>
                  <small>{log.sourceCountry} / {log.sourceCity}</small>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
