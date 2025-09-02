import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { IndexeddbPersistence } from 'y-indexeddb';
import { Node, Edge } from '@xyflow/react';
import { ETLWorkflowNodeSchema } from '../blocksuite/schemas/etl-workflow-node';
import { createCollaborationService, persistenceService, WorkflowCollaborationService } from '../lib/supabase';

export interface CRDTOperation {
  type: 'node_add' | 'node_update' | 'node_delete' | 'edge_add' | 'edge_delete' | 'workflow_update';
  data: any;
  timestamp: number;
  userId: string;
}

/**
 * 工作流图CRDT协作编辑类
 * 基于Yjs实现实时协作编辑功能
 */
export class WorkflowGraphCRDT {
  private ydoc: Y.Doc;
  private provider: WebrtcProvider | null = null;
  private persistence: IndexeddbPersistence | null = null;
  private supabaseCollaboration: WorkflowCollaborationService | null = null;
  
  // Yjs共享数据结构
  private yNodes: Y.Array<any>;
  private yEdges: Y.Array<any>;
  private yMetadata: Y.Map<any>;
  private yViewport: Y.Map<any>;
  private ySelection: Y.Map<any>;
  private yUsers: Y.Map<any>;
  
  // 事件监听器
  private listeners: Map<string, Set<Function>> = new Map();
  
  // 用户信息
  private userId: string;
  private userInfo: {
    id: string;
    name: string;
    color: string;
    avatar?: string;
  };
  private workflowId: string | null = null;
  private autoSaveInterval: NodeJS.Timeout | null = null;
  
  constructor(
    workflowId: string,
    userId: string,
    userInfo: { name: string; color: string; avatar?: string },
    options: {
      roomName?: string;
      enableWebRTC?: boolean;
      enablePersistence?: boolean;
      signalingUrls?: string[];
    } = {}
  ) {
    this.userId = userId;
    this.userInfo = { id: userId, ...userInfo };
    this.workflowId = workflowId;
    
    // 创建Yjs文档
    this.ydoc = new Y.Doc();
    
    // 初始化共享数据结构
    this.yNodes = this.ydoc.getArray('nodes');
    this.yEdges = this.ydoc.getArray('edges');
    this.yMetadata = this.ydoc.getMap('metadata');
    this.yViewport = this.ydoc.getMap('viewport');
    this.ySelection = this.ydoc.getMap('selection');
    this.yUsers = this.ydoc.getMap('users');
    
    // 设置初始元数据
    if (this.yMetadata.size === 0) {
      this.yMetadata.set('workflowId', workflowId);
      this.yMetadata.set('createdAt', Date.now());
      this.yMetadata.set('version', '1.0.0');
    }
    
    // 设置用户信息
    this.yUsers.set(this.userId, this.userInfo);
    
    // 初始化协作提供者
    if (options.enableWebRTC !== false) {
      this.initWebRTCProvider(
        options.roomName || `workflow-${workflowId}`,
        options.signalingUrls
      );
    }
    
    // 初始化持久化
    if (options.enablePersistence !== false) {
      this.initPersistence(workflowId);
    }
    
    // 设置事件监听
    this.setupEventListeners();
    
    // 初始化Supabase协作
    this.initializeSupabaseCollaboration();
  }
  
  /**
   * 初始化WebRTC协作提供者
   */
  private initWebRTCProvider(roomName: string, signalingUrls?: string[]) {
    this.provider = new WebrtcProvider(roomName, this.ydoc, {
      signaling: signalingUrls || [
        'wss://signaling.yjs.dev',
        'wss://y-webrtc-signaling-eu.herokuapp.com',
        'wss://y-webrtc-signaling-us.herokuapp.com'
      ]
    });
    
    this.provider.on('status', (event: any) => {
      this.emit('connectionStatus', event.status);
    });
    
    this.provider.on('peers', (event: any) => {
      this.emit('peersChanged', event.peers);
    });
  }
  
  /**
   * 初始化IndexedDB持久化
   */
  private initPersistence(workflowId: string) {
    this.persistence = new IndexeddbPersistence(`workflow-${workflowId}`, this.ydoc);
    
    this.persistence.on('synced', () => {
      this.emit('persistenceReady');
    });
  }
  
  /**
   * 设置事件监听器
   */
  private setupEventListeners() {
    // 监听节点变化
    this.yNodes.observe((event) => {
      this.emit('nodesChanged', {
        nodes: this.getNodes(),
        changes: event.changes
      });
    });
    
    // 监听边变化
    this.yEdges.observe((event) => {
      this.emit('edgesChanged', {
        edges: this.getEdges(),
        changes: event.changes
      });
    });
    
    // 监听视口变化
    this.yViewport.observe((event) => {
      this.emit('viewportChanged', this.getViewport());
    });
    
    // 监听选择变化
    this.ySelection.observe((event) => {
      this.emit('selectionChanged', this.getSelections());
    });
    
    // 监听用户变化
    this.yUsers.observe((event) => {
      this.emit('usersChanged', this.getUsers());
    });
  }
  
  /**
   * 添加事件监听器
   */
  on(event: string, listener: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
  }
  
  /**
   * 移除事件监听器
   */
  off(event: string, listener: Function) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(listener);
    }
  }
  
  /**
   * 触发事件
   */
  private emit(event: string, data?: any) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(listener => listener(data));
    }
  }
  
  /**
   * 获取所有节点
   */
  getNodes(): Node[] {
    return this.yNodes.toArray();
  }
  
  /**
   * 获取所有边
   */
  getEdges(): Edge[] {
    return this.yEdges.toArray();
  }
  
  /**
   * 获取工作流元数据
   */
  getMetadata(): Record<string, any> {
    const metadata: Record<string, any> = {};
    this.yMetadata.forEach((value, key) => {
      metadata[key] = value;
    });
    return metadata;
  }
  
  /**
   * 获取视口信息
   */
  getViewport(): { x: number; y: number; zoom: number } {
    return {
      x: this.yViewport.get('x') || 0,
      y: this.yViewport.get('y') || 0,
      zoom: this.yViewport.get('zoom') || 1
    };
  }
  
  /**
   * 获取所有用户选择
   */
  getSelections(): Record<string, { nodeIds: string[]; edgeIds: string[] }> {
    const selections: Record<string, any> = {};
    this.ySelection.forEach((value, key) => {
      selections[key] = value;
    });
    return selections;
  }
  
  /**
   * 获取在线用户
   */
  getUsers(): Record<string, any> {
    const users: Record<string, any> = {};
    this.yUsers.forEach((value, key) => {
      users[key] = value;
    });
    return users;
  }
  
  /**
   * 批量更新节点
   */
  updateNodes(nodes: Node[]) {
    this.ydoc.transact(() => {
      this.yNodes.delete(0, this.yNodes.length);
      this.yNodes.insert(0, nodes);
    });
  }
  
  /**
   * 添加节点
   */
  addNode(node: Node) {
    this.yNodes.push([node]);
    
    // 发送到Supabase
    this.sendOperationToSupabase('node_add', node);
  }

  /**
   * 更新节点
   */
  updateNode(nodeId: string, updates: Partial<Node>) {
    const nodes = this.getNodes();
    const nodeIndex = nodes.findIndex(n => n.id === nodeId);
    
    if (nodeIndex !== -1) {
      const updatedNode = { ...nodes[nodeIndex], ...updates };
      this.ydoc.transact(() => {
        this.yNodes.delete(nodeIndex, 1);
        this.yNodes.insert(nodeIndex, [updatedNode]);
      });
      
      // 发送到Supabase
      this.sendOperationToSupabase('node_update', updatedNode);
    }
  }

  /**
   * 删除节点
   */
  deleteNode(nodeId: string) {
    const nodes = this.getNodes();
    const nodeIndex = nodes.findIndex(n => n.id === nodeId);
    
    if (nodeIndex !== -1) {
      this.yNodes.delete(nodeIndex, 1);
    }
    
    // 同时删除相关的边
    this.deleteEdgesByNode(nodeId);
    
    // 发送到Supabase
    this.sendOperationToSupabase('node_delete', { id: nodeId });
  }
  
  /**
   * 批量更新边
   */
  updateEdges(edges: Edge[]) {
    this.ydoc.transact(() => {
      this.yEdges.delete(0, this.yEdges.length);
      this.yEdges.insert(0, edges);
    });
  }
  
  /**
   * 添加边
   */
  addEdge(edge: Edge) {
    this.yEdges.push([edge]);
    
    // 发送到Supabase
    this.sendOperationToSupabase('edge_add', edge);
  }
  
  /**
   * 更新边
   */
  updateEdge(edgeId: string, updates: Partial<Edge>) {
    const edges = this.getEdges();
    const edgeIndex = edges.findIndex(e => e.id === edgeId);
    
    if (edgeIndex !== -1) {
      const updatedEdge = { ...edges[edgeIndex], ...updates };
      this.ydoc.transact(() => {
        this.yEdges.delete(edgeIndex, 1);
        this.yEdges.insert(edgeIndex, [updatedEdge]);
      });
    }
  }
  
  /**
   * 删除边
   */
  deleteEdge(edgeId: string) {
    const edges = this.getEdges();
    const edgeIndex = edges.findIndex(e => e.id === edgeId);
    
    if (edgeIndex !== -1) {
      this.yEdges.delete(edgeIndex, 1);
      
      // 发送到Supabase
      this.sendOperationToSupabase('edge_delete', { id: edgeId });
    }
  }
  
  /**
   * 删除与指定节点相关的所有边
   */
  deleteEdgesByNode(nodeId: string) {
    const edges = this.getEdges();
    const edgesToDelete = edges
      .map((edge, index) => ({ edge, index }))
      .filter(({ edge }) => edge.source === nodeId || edge.target === nodeId)
      .reverse(); // 从后往前删除，避免索引问题
    
    this.ydoc.transact(() => {
      edgesToDelete.forEach(({ index }) => {
        this.yEdges.delete(index, 1);
      });
    });
  }
  
  /**
   * 更新视口
   */
  updateViewport(viewport: { x: number; y: number; zoom: number }) {
    this.ydoc.transact(() => {
      this.yViewport.set('x', viewport.x);
      this.yViewport.set('y', viewport.y);
      this.yViewport.set('zoom', viewport.zoom);
    });
  }
  
  /**
   * 更新用户选择
   */
  updateSelection(nodeIds: string[], edgeIds: string[]) {
    this.ySelection.set(this.userId, {
      nodeIds,
      edgeIds,
      timestamp: Date.now()
    });
  }
  
  /**
   * 清除用户选择
   */
  clearSelection() {
    this.ySelection.delete(this.userId);
  }
  
  /**
   * 更新用户信息
   */
  updateUserInfo(updates: Partial<typeof this.userInfo>) {
    this.userInfo = { ...this.userInfo, ...updates };
    this.yUsers.set(this.userId, this.userInfo);
  }
  
  /**
   * 设置用户光标位置
   */
  updateUserCursor(position: { x: number; y: number }) {
    const userInfo = { ...this.userInfo, cursor: position, lastSeen: Date.now() };
    this.yUsers.set(this.userId, userInfo);
  }
  
  /**
   * 获取工作流统计信息
   */
  getStatistics() {
    const nodes = this.getNodes();
    const edges = this.getEdges();
    const users = this.getUsers();
    
    return {
      nodeCount: nodes.length,
      edgeCount: edges.length,
      userCount: Object.keys(users).length,
      lastModified: Math.max(
        ...nodes.map(n => (n.data?.lastModified as number) || 0),
        ...edges.map(e => (e.data?.lastModified as number) || 0)
      ),
      nodeTypes: nodes.reduce((acc, node) => {
        acc[node.type || 'unknown'] = (acc[node.type || 'unknown'] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    };
  }
  
  /**
   * 导出工作流数据
   */
  export(): any {
    return {
      workflowId: this.yMetadata.get('workflowId'),
      name: this.yMetadata.get('name') || 'Untitled Workflow',
      description: this.yMetadata.get('description') || '',
      viewport: this.getViewport(),
      nodes: this.getNodes(),
      edges: this.getEdges(),
      executionStatus: 'idle',
      createdAt: this.yMetadata.get('createdAt'),
      updatedAt: Date.now(),
      version: this.yMetadata.get('version') || '1.0.0'
    };
  }
  
  /**
   * 导入工作流数据
   */
  import(workflow: any) {
    this.ydoc.transact(() => {
      // 更新元数据
      this.yMetadata.set('workflowId', workflow.workflowId);
      this.yMetadata.set('name', workflow.name);
      this.yMetadata.set('description', workflow.description);
      this.yMetadata.set('version', workflow.version);
      this.yMetadata.set('updatedAt', Date.now());
      
      // 更新视口
      if (workflow.viewport) {
        this.yViewport.set('x', workflow.viewport.x);
        this.yViewport.set('y', workflow.viewport.y);
        this.yViewport.set('zoom', workflow.viewport.zoom);
      }
      
      // 更新节点和边
      this.yNodes.delete(0, this.yNodes.length);
      this.yNodes.insert(0, workflow.nodes);
      
      this.yEdges.delete(0, this.yEdges.length);
      this.yEdges.insert(0, workflow.edges);
    });
  }
  
  /**
   * 获取连接状态
   */
  getConnectionStatus(): 'connected' | 'connecting' | 'disconnected' {
    if (!this.provider) return 'disconnected';
    return this.provider.connected ? 'connected' : 'connecting';
  }
  
  /**
   * 获取连接的对等节点数量
   */
  getPeerCount(): number {
    return (this.provider as any)?.peers?.size || 0;
  }
  
  /**
   * 初始化Supabase协作
   */
  private async initializeSupabaseCollaboration() {
    if (!this.workflowId) return;
    
    try {
      // 创建协作服务实例
      this.supabaseCollaboration = createCollaborationService(this.workflowId, this.userId);
      
      // 订阅远程操作
      this.supabaseCollaboration.subscribeToWorkflowChanges((operation) => {
        this.applyRemoteOperation(operation);
      });
      
      // 加载未应用的操作
      const unappliedOps = await this.supabaseCollaboration.getUnappliedOperations();
      for (const op of unappliedOps) {
        this.applyRemoteOperation(op);
      }
      
      // 设置自动保存
      this.setupAutoSave();
      
    } catch (error) {
      console.error('Failed to initialize Supabase collaboration:', error);
    }
  }
  
  /**
   * 应用远程操作
   */
  private applyRemoteOperation(operation: any) {
    try {
      switch (operation.operation_type) {
        case 'node_add':
          this.yNodes.push([operation.operation_data]);
          break;
        case 'node_update':
          const nodeIndex = this.yNodes.toArray().findIndex((n: any) => n.id === operation.operation_data.id);
          if (nodeIndex !== -1) {
            const existingNode = this.yNodes.get(nodeIndex);
            this.yNodes.delete(nodeIndex, 1);
            this.yNodes.insert(nodeIndex, [{ ...existingNode, ...operation.operation_data }]);
          }
          break;
        case 'node_delete':
          const deleteNodeIndex = this.yNodes.toArray().findIndex((n: any) => n.id === operation.operation_data.id);
          if (deleteNodeIndex !== -1) {
            this.yNodes.delete(deleteNodeIndex, 1);
          }
          break;
        case 'edge_add':
          this.yEdges.push([operation.operation_data]);
          break;
        case 'edge_delete':
          const deleteEdgeIndex = this.yEdges.toArray().findIndex((e: any) => e.id === operation.operation_data.id);
          if (deleteEdgeIndex !== -1) {
            this.yEdges.delete(deleteEdgeIndex, 1);
          }
          break;
        case 'workflow_update':
          Object.keys(operation.operation_data).forEach(key => {
            this.yMetadata.set(key, operation.operation_data[key]);
          });
          break;
      }
      
      // 标记操作为已应用
      if (this.supabaseCollaboration) {
        this.supabaseCollaboration.markOperationApplied(operation.id);
      }
    } catch (error) {
      console.error('Failed to apply remote operation:', error);
    }
  }
  
  /**
   * 发送操作到Supabase
   */
  private async sendOperationToSupabase(type: string, data: any) {
    if (!this.supabaseCollaboration) return;
    
    try {
      await this.supabaseCollaboration.sendOperation({
        operation_type: type as any,
        operation_data: data,
      });
    } catch (error) {
      console.error('Failed to send operation to Supabase:', error);
    }
  }
  
  /**
   * 设置自动保存
   */
  private setupAutoSave() {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
    }
    
    this.autoSaveInterval = setInterval(async () => {
      await this.saveToSupabase();
    }, 30000); // 每30秒自动保存
  }
  
  /**
   * 保存到Supabase
   */
  async saveToSupabase() {
    if (!this.workflowId) return;
    
    try {
      const nodes = this.yNodes.toArray();
      const edges = this.yEdges.toArray();
      
      await persistenceService.updateWorkflow(this.workflowId, {
        nodes,
        edges,
      });
    } catch (error) {
      console.error('Failed to save to Supabase:', error);
    }
  }
  
  /**
   * 从Supabase加载工作流
   */
  async loadFromSupabase(workflowId: string) {
    try {
      const workflow = await persistenceService.getWorkflow(workflowId);
      
      // 清空当前数据
      this.yNodes.delete(0, this.yNodes.length);
      this.yEdges.delete(0, this.yEdges.length);
      
      // 加载节点
      if (workflow.nodes && workflow.nodes.length > 0) {
        this.yNodes.insert(0, workflow.nodes);
      }
      
      // 加载边
      if (workflow.edges && workflow.edges.length > 0) {
        this.yEdges.insert(0, workflow.edges);
      }
      
      // 设置工作流ID
      this.workflowId = workflowId;
      
      // 初始化协作
      await this.initializeSupabaseCollaboration();
      
      return workflow;
    } catch (error) {
      console.error('Failed to load from Supabase:', error);
      throw error;
    }
  }
  
  /**
   * 销毁CRDT实例
   */
  destroy() {
    // 清理自动保存
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
    }
    
    // 清理Supabase协作
    if (this.supabaseCollaboration) {
      this.supabaseCollaboration.cleanup();
    }
    
    // 清理用户信息
    this.yUsers.delete(this.userId);
    
    // 销毁提供者
    if (this.provider) {
      this.provider.destroy();
      this.provider = null;
    }
    
    // 销毁持久化
    if (this.persistence) {
      this.persistence.destroy();
      this.persistence = null;
    }
    
    // 清理事件监听器
    this.listeners.clear();
    
    // 销毁文档
    this.ydoc.destroy();
  }
}

/**
 * 创建工作流图CRDT实例的工厂函数
 */
export function createWorkflowGraphCRDT(
  workflowId: string,
  userId: string,
  userInfo: { name: string; color: string; avatar?: string },
  options?: {
    roomName?: string;
    enableWebRTC?: boolean;
    enablePersistence?: boolean;
    signalingUrls?: string[];
  }
): WorkflowGraphCRDT {
  return new WorkflowGraphCRDT(workflowId, userId, userInfo, options);
}

/**
 * 生成随机用户颜色
 */
export function generateUserColor(): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

/**
 * 生成用户ID
 */
export function generateUserId(): string {
  return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}