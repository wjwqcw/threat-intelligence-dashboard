type MessageHandler = (payload: unknown) => void;
type StatusHandler = (status: WebSocketStatus) => void;

export type WebSocketStatus = "idle" | "connecting" | "open" | "closed" | "reconnecting" | "error";

export interface ReliableWebSocketOptions {
  heartbeatInterval?: number;
  heartbeatPayload?: unknown;
  maxReconnectDelay?: number;
  minReconnectDelay?: number;
}

export class ReliableWebSocketClient {
  private socket?: WebSocket;
  private heartbeatTimer?: number;
  private reconnectTimer?: number;
  private reconnectAttempts = 0;
  private manualClose = false;
  private messageHandlers = new Set<MessageHandler>();
  private statusHandlers = new Set<StatusHandler>();

  constructor(
    private readonly url: string,
    private readonly options: ReliableWebSocketOptions = {}
  ) {}

  connect() {
    this.manualClose = false;
    this.emitStatus(this.reconnectAttempts > 0 ? "reconnecting" : "connecting");
    this.socket = new WebSocket(this.url);

    this.socket.addEventListener("open", () => {
      this.reconnectAttempts = 0;
      this.emitStatus("open");
      this.startHeartbeat();
    });

    this.socket.addEventListener("message", (event) => {
      const payload = this.parseMessage(event.data);
      this.messageHandlers.forEach((handler) => handler(payload));
    });

    this.socket.addEventListener("close", () => {
      this.stopHeartbeat();
      this.emitStatus("closed");
      if (!this.manualClose) this.scheduleReconnect();
    });

    this.socket.addEventListener("error", () => {
      this.emitStatus("error");
      this.socket?.close();
    });
  }

  close() {
    this.manualClose = true;
    this.stopHeartbeat();
    window.clearTimeout(this.reconnectTimer);
    this.socket?.close();
  }

  send(payload: unknown) {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(typeof payload === "string" ? payload : JSON.stringify(payload));
    return true;
  }

  onMessage(handler: MessageHandler) {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onStatus(handler: StatusHandler) {
    this.statusHandlers.add(handler);
    return () => this.statusHandlers.delete(handler);
  }

  private parseMessage(data: unknown) {
    if (typeof data !== "string") return data;
    try {
      return JSON.parse(data);
    } catch {
      return data;
    }
  }

  private startHeartbeat() {
    const interval = this.options.heartbeatInterval ?? 15000;
    const payload = this.options.heartbeatPayload ?? { type: "ping", ts: Date.now() };

    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      this.send(typeof payload === "function" ? payload() : payload);
    }, interval);
  }

  private stopHeartbeat() {
    window.clearInterval(this.heartbeatTimer);
  }

  private scheduleReconnect() {
    const minDelay = this.options.minReconnectDelay ?? 1000;
    const maxDelay = this.options.maxReconnectDelay ?? 30000;
    const delay = Math.min(maxDelay, minDelay * 2 ** this.reconnectAttempts);
    const jitter = Math.random() * 400;

    this.reconnectAttempts += 1;
    this.emitStatus("reconnecting");
    this.reconnectTimer = window.setTimeout(() => this.connect(), delay + jitter);
  }

  private emitStatus(status: WebSocketStatus) {
    this.statusHandlers.forEach((handler) => handler(status));
  }
}
