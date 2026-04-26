# Threat Intelligence Dashboard

企业级智能化网络安全与态势感知大屏，包含 React 前端、Three.js 3D 拓扑、ECharts 统计图、Web Worker 高频数据清洗、虚拟日志列表，以及 Node.js REST/WebSocket 后端。

## 启动

```bash
npm install
npm run dev:full
```

访问：

```text
http://localhost:5173
```

`dev:full` 会同时启动后端 `8787` 和前端 `5173`。如果只想分别启动，也可以打开两个终端执行 `npm run server` 与 `npm run dev`。

后端接口：

```text
GET  http://localhost:8787/api/health
GET  http://localhost:8787/api/nodes
GET  http://localhost:8787/api/logs?limit=200
GET  http://localhost:8787/api/policies
POST http://localhost:8787/api/policies
WS   ws://localhost:8787/ws/threats
```

## 后端能力

- WebSocket 每 500ms 批量推送威胁事件，匹配前端批处理节奏。
- REST 提供节点、日志、策略历史和健康检查接口。
- 策略下发支持 `block`、`rate-limit`、`redirect-honeypot`。
- 服务端维护最多 10 万条实时日志，并广播策略变更。
