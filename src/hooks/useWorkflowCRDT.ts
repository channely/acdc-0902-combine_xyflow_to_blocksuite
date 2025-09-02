import { useState, useEffect, useCallback, useRef } from 'react';
import { Node, Edge } from '@xyflow/react';
import { WorkflowGraphCRDT, generateUserId, generateUserColor } from '../crdt/WorkflowGraphCRDT';
import { ETLWorkflowNodeSchema } from '../blocksuite/schemas/etl-workflow-node';

// Define workflow data type for CRDT operations
type WorkflowData = {
  workflowId?: string;
  name?: string;
  description?: string;
  viewport?: any;
  nodes?: any[];
  edges?: any[];
  executionStatus?: string;
  createdAt?: string;
  updatedAt?: number;
  version?: number;
};

export interface UseWorkflowCRDTOptions {
  workflowId: string;
  userId?: string;
  userName?: string;
  userColor?: string;
  userAvatar?: string;
  roomName?: string;
  enableWebRTC?: boolean;
  enablePersistence?: boolean;
  signalingUrls?: string[];
}

export interface WorkflowCRDTState {
  nodes: Node[];
  edges: Edge[];
  viewport: { x: number; y: number; zoom: number };
  users: Record<string, any>;
  selections: Record<string, { nodeIds: string[]; edgeIds: string[] }>;
  metadata: Record<string, any>;
  connectionStatus: 'connected' | 'connecting' | 'disconnected';
  peerCount: number;
  isReady: boolean;
}

export interface WorkflowCRDTActions {
  // 节点操作
  addNode: (node: Node) => void;
  updateNode: (nodeId: string, updates: Partial<Node>) => void;
  deleteNode: (nodeId: string) => void;
  updateNodes: (nodes: Node[]) => void;
  
  // 边操作
  addEdge: (edge: Edge) => void;
  updateEdge: (edgeId: string, updates: Partial<Edge>) => void;
  deleteEdge: (edgeId: string) => void;
  updateEdges: (edges: Edge[]) => void;
  
  // 视口操作
  updateViewport: (viewport: { x: number; y: number; zoom: number }) => void;
  
  // 选择操作
  updateSelection: (nodeIds: string[], edgeIds: string[]) => void;
  clearSelection: () => void;
  
  // 用户操作
  updateUserInfo: (updates: any) => void;
  updateUserCursor: (position: { x: number; y: number }) => void;
  
  // 工作流操作
  exportWorkflow: () => WorkflowData;
  importWorkflow: (workflow: WorkflowData) => void;
  
  // 统计信息
  getStatistics: () => any;
}

/**
 * 工作流CRDT协作编辑Hook
 */
export function useWorkflowCRDT(options: UseWorkflowCRDTOptions): {
  state: WorkflowCRDTState;
  actions: WorkflowCRDTActions;
  crdt: WorkflowGraphCRDT | null;
} {
  const crdtRef = useRef<WorkflowGraphCRDT | null>(null);
  const [state, setState] = useState<WorkflowCRDTState>({
    nodes: [],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    users: {},
    selections: {},
    metadata: {},
    connectionStatus: 'disconnected',
    peerCount: 0,
    isReady: false
  });
  
  // 初始化CRDT实例
  useEffect(() => {
    const userId = options.userId || generateUserId();
    const userColor = options.userColor || generateUserColor();
    const userName = options.userName || `User ${userId.slice(-4)}`;
    
    const crdt = new WorkflowGraphCRDT(
      options.workflowId,
      userId,
      {
        name: userName,
        color: userColor,
        avatar: options.userAvatar
      },
      {
        roomName: options.roomName,
        enableWebRTC: options.enableWebRTC,
        enablePersistence: options.enablePersistence,
        signalingUrls: options.signalingUrls
      }
    );
    
    crdtRef.current = crdt;
    
    // 设置事件监听器
    const updateState = () => {
      setState({
        nodes: crdt.getNodes(),
        edges: crdt.getEdges(),
        viewport: crdt.getViewport(),
        users: crdt.getUsers(),
        selections: crdt.getSelections(),
        metadata: crdt.getMetadata(),
        connectionStatus: crdt.getConnectionStatus(),
        peerCount: crdt.getPeerCount(),
        isReady: true
      });
    };
    
    // 监听数据变化
    crdt.on('nodesChanged', updateState);
    crdt.on('edgesChanged', updateState);
    crdt.on('viewportChanged', updateState);
    crdt.on('usersChanged', updateState);
    crdt.on('selectionChanged', updateState);
    
    // 监听连接状态变化
    crdt.on('connectionStatus', (status: string) => {
      setState(prev => ({ ...prev, connectionStatus: status as any }));
    });
    
    crdt.on('peersChanged', (peers: any) => {
      setState(prev => ({ ...prev, peerCount: peers.length }));
    });
    
    // 监听持久化就绪
    crdt.on('persistenceReady', () => {
      updateState();
    });
    
    // 初始状态更新
    updateState();
    
    // 清理函数
    return () => {
      crdt.destroy();
      crdtRef.current = null;
    };
  }, [options.workflowId]);
  
  // 创建操作函数
  const actions: WorkflowCRDTActions = {
    // 节点操作
    addNode: useCallback((node: Node) => {
      crdtRef.current?.addNode(node);
    }, []),
    
    updateNode: useCallback((nodeId: string, updates: Partial<Node>) => {
      crdtRef.current?.updateNode(nodeId, updates);
    }, []),
    
    deleteNode: useCallback((nodeId: string) => {
      crdtRef.current?.deleteNode(nodeId);
    }, []),
    
    updateNodes: useCallback((nodes: Node[]) => {
      crdtRef.current?.updateNodes(nodes);
    }, []),
    
    // 边操作
    addEdge: useCallback((edge: Edge) => {
      crdtRef.current?.addEdge(edge);
    }, []),
    
    updateEdge: useCallback((edgeId: string, updates: Partial<Edge>) => {
      crdtRef.current?.updateEdge(edgeId, updates);
    }, []),
    
    deleteEdge: useCallback((edgeId: string) => {
      crdtRef.current?.deleteEdge(edgeId);
    }, []),
    
    updateEdges: useCallback((edges: Edge[]) => {
      crdtRef.current?.updateEdges(edges);
    }, []),
    
    // 视口操作
    updateViewport: useCallback((viewport: { x: number; y: number; zoom: number }) => {
      crdtRef.current?.updateViewport(viewport);
    }, []),
    
    // 选择操作
    updateSelection: useCallback((nodeIds: string[], edgeIds: string[]) => {
      crdtRef.current?.updateSelection(nodeIds, edgeIds);
    }, []),
    
    clearSelection: useCallback(() => {
      crdtRef.current?.clearSelection();
    }, []),
    
    // 用户操作
    updateUserInfo: useCallback((updates: any) => {
      crdtRef.current?.updateUserInfo(updates);
    }, []),
    
    updateUserCursor: useCallback((position: { x: number; y: number }) => {
      crdtRef.current?.updateUserCursor(position);
    }, []),
    
    // 工作流操作
    exportWorkflow: useCallback(() => {
      return crdtRef.current?.export() || {} as WorkflowData;
    }, []),
    importWorkflow: useCallback((workflow: WorkflowData) => {
      crdtRef.current?.import(workflow);
    }, []),
    
    // 统计信息
    getStatistics: useCallback(() => {
      return crdtRef.current?.getStatistics() || {};
    }, [])
  };
  
  return {
    state,
    actions,
    crdt: crdtRef.current
  };
}

/**
 * 工作流协作状态Hook
 * 用于显示协作状态信息
 */
export function useWorkflowCollaboration(crdt: WorkflowGraphCRDT | null) {
  const [collaborationState, setCollaborationState] = useState({
    isConnected: false,
    peerCount: 0,
    onlineUsers: [] as any[],
    recentActivity: [] as any[]
  });
  
  useEffect(() => {
    if (!crdt) return;
    
    const updateCollaborationState = () => {
      const users = crdt.getUsers();
      const onlineUsers = Object.values(users).filter((user: any) => {
        // 认为5分钟内有活动的用户为在线用户
        return Date.now() - (user.lastSeen || 0) < 5 * 60 * 1000;
      });
      
      setCollaborationState({
        isConnected: crdt.getConnectionStatus() === 'connected',
        peerCount: crdt.getPeerCount(),
        onlineUsers,
        recentActivity: [] // TODO: 实现活动记录
      });
    };
    
    // 监听相关事件
    crdt.on('connectionStatus', updateCollaborationState);
    crdt.on('peersChanged', updateCollaborationState);
    crdt.on('usersChanged', updateCollaborationState);
    
    // 初始更新
    updateCollaborationState();
    
    // 定期更新在线状态
    const interval = setInterval(updateCollaborationState, 30000);
    
    return () => {
      clearInterval(interval);
    };
  }, [crdt]);
  
  return collaborationState;
}

/**
 * 工作流历史记录Hook
 * 用于实现撤销/重做功能
 */
export function useWorkflowHistory(crdt: WorkflowGraphCRDT | null) {
  const [history, setHistory] = useState<{
    past: WorkflowData[];
    present: WorkflowData | null;
    future: WorkflowData[];
  }>({
    past: [],
    present: null,
    future: []
  });
  
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  
  useEffect(() => {
    if (!crdt) return;
    
    const saveToHistory = () => {
      const currentState = crdt.export();
      setHistory(prev => {
        const newPast = prev.present ? [...prev.past, prev.present] : prev.past;
        // 限制历史记录数量
        const limitedPast = newPast.slice(-50);
        
        return {
          past: limitedPast,
          present: currentState,
          future: [] // 新操作会清空future
        };
      });
    };
    
    // 监听变化并保存历史
    let saveTimeout: NodeJS.Timeout;
    const debouncedSave = () => {
      clearTimeout(saveTimeout);
      saveTimeout = setTimeout(saveToHistory, 1000); // 1秒后保存
    };
    
    crdt.on('nodesChanged', debouncedSave);
    crdt.on('edgesChanged', debouncedSave);
    
    return () => {
      clearTimeout(saveTimeout);
    };
  }, [crdt]);
  
  useEffect(() => {
    setCanUndo(history.past.length > 0);
    setCanRedo(history.future.length > 0);
  }, [history]);
  
  const undo = useCallback(() => {
    if (!crdt || !canUndo) return;
    
    setHistory(prev => {
      const previous = prev.past[prev.past.length - 1];
      const newPast = prev.past.slice(0, -1);
      const newFuture = prev.present ? [prev.present, ...prev.future] : prev.future;
      
      if (previous) {
        crdt.import(previous);
      }
      
      return {
        past: newPast,
        present: previous,
        future: newFuture
      };
    });
  }, [crdt, canUndo]);
  
  const redo = useCallback(() => {
    if (!crdt || !canRedo) return;
    
    setHistory(prev => {
      const next = prev.future[0];
      const newFuture = prev.future.slice(1);
      const newPast = prev.present ? [...prev.past, prev.present] : prev.past;
      
      if (next) {
        crdt.import(next);
      }
      
      return {
        past: newPast,
        present: next,
        future: newFuture
      };
    });
  }, [crdt, canRedo]);
  
  return {
    canUndo,
    canRedo,
    undo,
    redo,
    historyLength: history.past.length + (history.present ? 1 : 0) + history.future.length
  };
}