
import { Peer, DataConnection } from 'peerjs';
import { SyncMessage, LogEntry, SyncPayload, TodoEntry, SecurityLogEntry, DeviceEntry, KnowledgeEntry, UserAccount, RolePermission } from '../types';
import { db } from '../db';

class SyncService {
  private peer: Peer | null = null;
  private connections: Map<string, DataConnection> = new Map();
  private onMessageCallback: ((msg: SyncMessage) => void) | null = null;
  public myId: string = '';

  init(onReady: (id: string) => void) {
    if (this.peer && !this.peer.destroyed) {
      if (this.myId) onReady(this.myId);
      return;
    }
    
    // 使用默认配置初始化 Peer，如果本地内网有限制，ID 可能获取较慢
    this.peer = new Peer();

    this.peer.on('open', (id: string) => {
      console.log(`[P2P] 我的节点 ID 已生成: ${id}`);
      this.myId = id;
      onReady(id);
    });

    this.peer.on('connection', (conn: DataConnection) => {
      this.setupConnectionHandlers(conn);
    });

    this.peer.on('error', (err: any) => {
      console.warn('P2P 连接服务异常:', err.type, err.message);
    });

    this.peer.on('disconnected', () => {
      console.log('P2P 服务连接已断开，正在尝试重连...');
      this.peer?.reconnect();
    });
  }

  private setupConnectionHandlers(conn: DataConnection) {
    conn.on('open', () => {
      this.connections.set(conn.peer, conn);
      console.log(`[P2P] 成功连接至远端节点: ${conn.peer}`);
    });

    conn.on('data', async (data: any) => {
      const msg = data as SyncMessage;
      await this.handleMessage(msg, conn);
    });

    conn.on('close', () => {
      this.connections.delete(conn.peer);
    });
    
    conn.on('error', (err) => {
      console.error('连接链路错误:', err);
    });
  }

  connectToHub(targetId: string, onConnected: () => void) {
    if (!this.peer || this.peer.destroyed) {
      this.init(() => this.connectToHub(targetId, onConnected));
      return;
    }
    const conn = this.peer.connect(targetId);
    conn.on('open', () => {
      this.setupConnectionHandlers(conn);
      onConnected();
      this.requestHistorySync();
    });
  }

  private async handleMessage(msg: SyncMessage, conn: DataConnection) {
    try {
      if (msg.type === 'DB_PULL_REQUEST') {
        const payload = {
          fullLogs: await db.logs.toArray(),
          fullTodos: await db.todos.toArray(),
          fullDevices: await db.devices.toArray(),
          fullUsers: await db.users.toArray(),
          fullPermissions: await db.rolePermissions.toArray(),
          attachmentBlobs: await db.images.toArray()
        };
        conn.send({ type: 'DB_PULL_RESPONSE', sender: this.myId, payload });
        return;
      }

      if (msg.type === 'DB_PULL_RESPONSE') {
        const p = msg.payload;
        // 批量更新存量数据
        if (p.attachmentBlobs) for (const img of p.attachmentBlobs) await db.images.put(img);
        if (p.fullLogs) for (const l of p.fullLogs) await db.logs.put(l);
        if (p.fullTodos) for (const t of p.fullTodos) await db.todos.put(t);
        if (p.fullUsers && p.fullUsers.length > 0) {
           // 只保留较新的用户信息
           for (const u of p.fullUsers) await db.users.put(u);
        }
        if (p.fullPermissions) {
           for (const perm of p.fullPermissions) await db.rolePermissions.put(perm);
        }
        return;
      }

      const { log, securityLog, todo, device, knowledge, user, permission, attachmentBlobs } = msg.payload;
      if (attachmentBlobs) for (const img of attachmentBlobs) await db.images.put(img);
      if (log) await db.logs.put(log);
      if (securityLog) await db.securityLogs.put(securityLog);
      if (todo) await db.todos.put(todo);
      if (device) await db.devices.put(device);
      if (knowledge) await db.knowledge.put(knowledge);
      if (user) await db.users.put(user);
      if (permission) await db.rolePermissions.put(permission);

      if (this.onMessageCallback) this.onMessageCallback(msg);
    } catch (err) {
      console.error('分布式数据同步失败:', err);
    }
  }

  requestHistorySync() {
    this.connections.forEach(conn => {
      if (conn.open) conn.send({ type: 'DB_PULL_REQUEST', sender: this.myId, payload: {} });
    });
  }

  async sendLog(log: LogEntry) {
    const attachmentBlobs = [];
    if (log.attachments?.length) {
      for (const id of log.attachments) {
        const img = await db.images.get(id);
        if (img) attachmentBlobs.push(img);
      }
    }
    this.broadcast({ type: 'LOG_SUBMIT', sender: this.myId, payload: { log, attachmentBlobs } });
  }

  async sendSecurity(securityLog: SecurityLogEntry) {
    this.broadcast({ type: 'SECURITY_SUBMIT', sender: this.myId, payload: { securityLog } });
  }

  async sendUser(user: UserAccount) {
    this.broadcast({ type: 'HELLO', sender: this.myId, payload: { user } });
  }

  async sendPermission(permission: RolePermission) {
    this.broadcast({ type: 'HELLO', sender: this.myId, payload: { permission } });
  }

  private broadcast(msg: SyncMessage) {
    this.connections.forEach(conn => {
      if (conn.open) conn.send(msg);
    });
  }

  setCallback(cb: (msg: SyncMessage) => void) {
    this.onMessageCallback = cb;
  }
}

export const syncService = new SyncService();
