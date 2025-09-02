import React, { useCallback, useEffect, useState, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import {
  ReactFlow,
  ReactFlowProvider,
  Node,
  Edge,
  Connection,
  useNodesState,
  useEdgesState,
  addEdge,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  NodeTypes,
  EdgeTypes,
  OnConnect,
  OnNodesChange,
  OnEdgesChange,
  NodeChange,
  EdgeChange,
  Panel
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Plus, Play, Save, Download, Users, Wifi, WifiOff, Undo, Redo, Cloud, CloudOff } from 'lucide-react';
import { ETLWorkflowNodeModel } from '../../blocksuite/models/etl-workflow-node.model';
import { ETLDataSourceNode } from './nodes/ETLDataSourceNode';
import { ETLTransformNode } from './nodes/ETLTransformNode';
import { ETLVisualizationNode } from './nodes/ETLVisualizationNode';
import { ETLConditionNode } from './nodes/ETLConditionNode';
import { ETLOutputNode } from './nodes/ETLOutputNode';
import { ETLTriggerNode } from './nodes/ETLTriggerNode';
import { ETLActionNode } from './nodes/ETLActionNode';
import {
  ETLNodeType,
  nodeTypeMap,
  createDefaultNodeData,
  createETLNode,
} from './nodes';
import { useWorkflowCRDT, useWorkflowCollaboration, useWorkflowHistory } from '../../hooks/useWorkflowCRDT';
import { useCollaboration } from '../../hooks/useCollaboration';
import { ETLWorkflowNodeSchema } from '../../blocksuite/schemas/etl-workflow-node';

// 定义节点类型映射
const nodeTypes: NodeTypes = {
  datasource: ETLDataSourceNode,
  transform: ETLTransformNode,
  visualization: ETLVisualizationNode,
  condition: ETLConditionNode,
  output: ETLOutputNode,
  trigger: ETLTriggerNode,
  action: ETLActionNode
};

// ETLFlow组件的Props接口
interface ETLFlowProps {
  ydoc: YDoc;
  blockSuiteDoc?: any;
  onNodesChange?: (nodes: Node[]) => void;
  onEdgesChange?: (edges: Edge[]) => void;
  onNodeSelect?: (nodeId: string | null) => void;
  onNodeExecute?: (nodeId: string) => void;
  readOnly?: boolean;
  className?: string;
}

/**
 * ETLFlow React组件
 * 使用ReactFlow实现ETL工作流的可视化编辑
 */
const ETLFlow: React.FC<ETLFlowProps> = ({
  ydoc,
  blockSuiteDoc,
  onNodesChange,
  onEdgesChange,
  onNodeSelect,
  onNodeExecute,
  readOnly = false,
  className = ''
}) => {
  const [nodes, setNodes, onNodesChangeInternal] = useNodesState([]);
  const [edges, setEdges, onEdgesChangeInternal] = useEdgesState([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);

  // 同步Yjs文档到ReactFlow
  useEffect(() => {
    if (!ydoc) return;

    const syncFromYDoc = () => {
      try {
        // 从Yjs文档获取节点数据
        const yNodes = ydoc.getMap('nodes');
        const yEdges = ydoc.getMap('edges');

        // 转换为ReactFlow格式
        const reactFlowNodes: Node[] = [];
        const reactFlowEdges: Edge[] = [];

        yNodes.forEach((nodeData: any, nodeId: string) => {
          reactFlowNodes.push({
            id: nodeId,
            type: nodeData.nodeType,
            position: nodeData.position || { x: 0, y: 0 },
            data: {
              config: nodeData.config || {},
              status: nodeData.status || 'idle',
              executionData: nodeData.executionData || {},
              onExecute: () => onNodeExecute?.(nodeId),
              readOnly
            },
            selected: nodeData.selected || false,
            draggable: !readOnly && (nodeData.draggable !== false)
          });
        });

        yEdges.forEach((edgeData: any, edgeId: string) => {
          reactFlowEdges.push({
            id: edgeId,
            source: edgeData.sourceNodeId,
            target: edgeData.targetNodeId,
            sourceHandle: edgeData.sourceHandle,
            targetHandle: edgeData.targetHandle,
            type: edgeData.type || 'default',
            animated: edgeData.animated || false,
            style: edgeData.style || {}
          });
        });

        setNodes(reactFlowNodes);
        setEdges(reactFlowEdges);
      } catch (error) {
        console.error('Error syncing from YDoc:', error);
      }
    };

    // 初始同步
    syncFromYDoc();

    // 监听Yjs文档变化
    const yNodes = ydoc.getMap('nodes');
    const yEdges = ydoc.getMap('edges');
    
    yNodes.observe(syncFromYDoc);
    yEdges.observe(syncFromYDoc);

    return () => {
      yNodes.unobserve(syncFromYDoc);
      yEdges.unobserve(syncFromYDoc);
    };
  }, [ydoc, onNodeExecute, readOnly]);

  // 同步ReactFlow变化到Yjs文档
  const syncToYDoc = useCallback((nodes: Node[], edges: Edge[]) => {
    if (!ydoc) return;

    ydoc.transact(() => {
      const yNodes = ydoc.getMap('nodes');
      const yEdges = ydoc.getMap('edges');

      // 清空现有数据
      yNodes.clear();
      yEdges.clear();

      // 同步节点
      nodes.forEach(node => {
        yNodes.set(node.id, {
          nodeType: node.type,
          position: node.position,
          config: node.data?.config || {},
          status: node.data?.status || 'idle',
          executionData: node.data?.executionData || {},
          selected: node.selected || false,
          draggable: node.draggable !== false
        });
      });

      // 同步边
      edges.forEach(edge => {
        yEdges.set(edge.id, {
          sourceNodeId: edge.source,
          targetNodeId: edge.target,
          sourceHandle: edge.sourceHandle,
          targetHandle: edge.targetHandle,
          type: edge.type || 'default',
          animated: edge.animated || false,
          style: edge.style || {}
        });
      });
    });

    // 通知外部组件
    onNodesChange?.(nodes);
    onEdgesChange?.(edges);
  }, [ydoc, onNodesChange, onEdgesChange]);

  // 处理节点变化
  const handleNodesChange: OnNodesChange = useCallback((changes: NodeChange[]) => {
    onNodesChangeInternal(changes);
    
    // 延迟同步以确保状态已更新
    setTimeout(() => {
      syncToYDoc(nodes, edges);
    }, 0);
  }, [onNodesChangeInternal, syncToYDoc, nodes, edges]);

  // 处理边变化
  const handleEdgesChange: OnEdgesChange = useCallback((changes: EdgeChange[]) => {
    onEdgesChangeInternal(changes);
    
    // 延迟同步以确保状态已更新
    setTimeout(() => {
      syncToYDoc(nodes, edges);
    }, 0);
  }, [onEdgesChangeInternal, syncToYDoc, nodes, edges]);

  // 处理连接创建
  const onConnect: OnConnect = useCallback((connection: Connection) => {
    if (readOnly) return;
    
    const newEdge = {
      ...connection,
      id: `edge_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: 'default',
      animated: false
    };
    
    setEdges(eds => addEdge(newEdge, eds));
    
    // 同步到Yjs
    setTimeout(() => {
      syncToYDoc(nodes, [...edges, newEdge]);
    }, 0);
  }, [readOnly, setEdges, syncToYDoc, nodes, edges]);

  // 处理节点选择
  const handleNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
    setSelectedNodeId(node.id);
    onNodeSelect?.(node.id);
  }, [onNodeSelect]);

  // 处理画布点击（取消选择）
  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
    onNodeSelect?.(null);
  }, [onNodeSelect]);

  // 添加新节点
  const addNode = useCallback((nodeType: ETLNodeType, position: { x: number; y: number }) => {
    if (readOnly) return;
    
    const nodeId = `${nodeType}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newNode: Node = {
      id: nodeId,
      type: nodeType,
      position,
      data: {
        config: {
          name: `${nodeType.charAt(0).toUpperCase() + nodeType.slice(1)} Node`,
          description: '',
          parameters: {}
        },
        status: 'idle',
        executionData: {},
        onExecute: () => onNodeExecute?.(nodeId),
        readOnly
      },
      draggable: true
    };

    setNodes(nds => [...nds, newNode]);
    
    // 同步到Yjs
    setTimeout(() => {
      syncToYDoc([...nodes, newNode], edges);
    }, 0);

    return nodeId;
  }, [readOnly, setNodes, syncToYDoc, nodes, edges, onNodeExecute]);

  // 删除节点
  const deleteNode = useCallback((nodeId: string) => {
    if (readOnly) return;
    
    setNodes(nds => nds.filter(node => node.id !== nodeId));
    setEdges(eds => eds.filter(edge => edge.source !== nodeId && edge.target !== nodeId));
    
    // 同步到Yjs
    setTimeout(() => {
      const filteredNodes = nodes.filter(node => node.id !== nodeId);
      const filteredEdges = edges.filter(edge => edge.source !== nodeId && edge.target !== nodeId);
      syncToYDoc(filteredNodes, filteredEdges);
    }, 0);
  }, [readOnly, setNodes, setEdges, syncToYDoc, nodes, edges]);

  // 暴露方法给父组件
  useEffect(() => {
    if (reactFlowWrapper.current) {
      (reactFlowWrapper.current as any).addNode = addNode;
      (reactFlowWrapper.current as any).deleteNode = deleteNode;
      (reactFlowWrapper.current as any).getNodes = () => nodes;
      (reactFlowWrapper.current as any).getEdges = () => edges;
    }
  }, [addNode, deleteNode, nodes, edges]);

  return (
    <div 
      ref={reactFlowWrapper}
      className={`etl-flow-container ${className}`}
      style={{ width: '100%', height: '100%' }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={onConnect}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        onInit={setReactFlowInstance}
        nodeTypes={nodeTypes}
        fitView
        attributionPosition="bottom-left"
        proOptions={{ hideAttribution: true }}
      >
        <Controls />
        <MiniMap />
        <Background variant={BackgroundVariant.Dots} gap={12} size={1} />
      </ReactFlow>
    </div>
  );
};

// ETL工作流Web组件的Props接口
interface ETLFlowWebComponentProps {
  workflowId: string;
  userId?: string;
  userName?: string;
  userColor?: string;
  userAvatar?: string;
  enableCollaboration?: boolean;
  enablePersistence?: boolean;
  roomName?: string;
  signalingUrls?: string[];
  onExecute?: (nodes: Node[], edges: Edge[]) => void;
  onSave?: (workflow: ETLWorkflowNodeSchema) => void;
  onExport?: (workflow: ETLWorkflowNodeSchema) => void;
  onWorkflowChange?: (workflow: ETLWorkflowNodeSchema) => void;
  onNodeSelect?: (nodeId: string | null) => void;
  onEdgeSelect?: (edgeId: string | null) => void;
  className?: string;
  style?: React.CSSProperties;
  autoSave?: boolean;
  readOnly?: boolean;
}

/**
 * ETL工作流Web组件
 * 将ReactFlow封装为Web Component，用于在BlockSuite中集成
 */
export const ETLFlowWebComponent: React.FC<ETLFlowWebComponentProps> = ({
  workflowId,
  userId,
  userName,
  userColor,
  userAvatar,
  enableCollaboration = true,
  enablePersistence = true,
  roomName,
  signalingUrls,
  onExecute,
  onSave,
  onExport,
  onWorkflowChange,
  onNodeSelect,
  onEdgeSelect,
  className,
  style,
  autoSave = false,
  readOnly = false,
}) => {
  const [showNodeMenu, setShowNodeMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);

  // 使用CRDT Hook
  const { state, actions, crdt } = useWorkflowCRDT({
    workflowId,
    userId,
    userName,
    userColor,
    userAvatar,
    roomName,
    enableWebRTC: enableCollaboration,
    enablePersistence,
    signalingUrls,
  });

  // 使用Supabase协作功能
  const collaboration = useCollaboration({
    workflowId,
    userId: userId || 'anonymous',
    userName: userName || 'Anonymous User',
    enableCollaboration,
    enablePersistence,
    autoSave,
    onWorkflowChange,
  });
  
  // 历史记录
  const history = useWorkflowHistory(crdt);

  // 从CRDT状态中获取节点和边
  const { nodes, edges, viewport, users, selections, connectionStatus, peerCount } = state;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  
  // 监听工作流变化并通知父组件
  useEffect(() => {
    if (onWorkflowChange && state.isReady) {
      const workflow = actions.exportWorkflow();
      onWorkflowChange(workflow);
    }
  }, [nodes, edges, onWorkflowChange, state.isReady, actions]);

  // 协作功能效果处理
  useEffect(() => {
    if (enableCollaboration && collaboration.isConnected) {
      // 连接协作服务
      collaboration.connect();
    }
    
    return () => {
      if (collaboration.isConnected) {
        collaboration.disconnect();
      }
    };
  }, [enableCollaboration, collaboration]);

  // 自动保存功能
  useEffect(() => {
    if (autoSave && collaboration.hasUnsavedChanges && state.isReady) {
      const saveTimer = setTimeout(() => {
        const workflow = actions.exportWorkflow();
        collaboration.saveWorkflow(workflow);
      }, 2000); // 2秒后自动保存
      
      return () => clearTimeout(saveTimer);
    }
  }, [autoSave, collaboration.hasUnsavedChanges, state.isReady, actions, collaboration]);

  // 加载工作流数据
  useEffect(() => {
    if (enablePersistence && collaboration.isConnected && state.isReady) {
      const loadWorkflow = async () => {
        try {
          const workflow = await collaboration.loadWorkflow();
          if (workflow && workflow.nodes && workflow.edges) {
            // 导入工作流到CRDT状态
            actions.importWorkflow(workflow);
          }
        } catch (error) {
          console.error('Failed to load workflow:', error);
        }
      };
      
      loadWorkflow();
    }
  }, [enablePersistence, collaboration.isConnected, state.isReady, actions, collaboration]);
  
  // 处理连接创建
  const onConnect = useCallback(
    (params: Connection) => {
      if (!state.isReady) return;
      
      const newEdge = {
        id: `edge-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        ...params,
        type: 'default',
        animated: false,
        style: { stroke: '#6B7280', strokeWidth: 2 }
      };
      
      actions.addEdge(newEdge);
    },
    [state.isReady, actions]
  );
  
  // 处理节点变化
  const handleNodesChange = useCallback(
    (changes: any[]) => {
      if (!state.isReady) return;
      
      changes.forEach((change) => {
        if (change.type === 'position' && change.position) {
          actions.updateNode(change.id, { position: change.position });
        } else if (change.type === 'dimensions' && change.dimensions) {
          actions.updateNode(change.id, { 
            width: change.dimensions.width,
            height: change.dimensions.height 
          });
        } else if (change.type === 'select') {
          // 处理选择状态
          const selectedNodes = nodes.filter(n => n.selected).map(n => n.id);
          actions.updateSelection(selectedNodes, []);
        }
      });
    },
    [state.isReady, nodes, actions]
  );
  
  // 处理边变化
  const handleEdgesChange = useCallback(
    (changes: any[]) => {
      if (!state.isReady) return;
      
      changes.forEach((change) => {
        if (change.type === 'select') {
          // 处理边选择状态
          const selectedEdges = edges.filter(e => e.selected).map(e => e.id);
          actions.updateSelection([], selectedEdges);
        }
      });
    },
    [state.isReady, edges, actions]
  );
  
  // 处理节点选择
  const handleNodeClick = useCallback(
    (event: React.MouseEvent, node: Node) => {
      setSelectedNodeId(node.id);
      setSelectedEdgeId(null);
      onNodeSelect?.(node.id);
    },
    [onNodeSelect]
  );
  
  // 处理边选择
  const handleEdgeClick = useCallback(
    (event: React.MouseEvent, edge: Edge) => {
      setSelectedEdgeId(edge.id);
      setSelectedNodeId(null);
      onEdgeSelect?.(edge.id);
    },
    [onEdgeSelect]
  );
  
  // 处理画布点击（取消选择）
  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setShowNodeMenu(false);
    onNodeSelect?.(null);
    onEdgeSelect?.(null);
  }, [onNodeSelect, onEdgeSelect]);
  
  // 添加节点
  const addNode = useCallback((nodeType: ETLNodeType) => {
    if (!state.isReady) return;
    
    const position = {
      x: Math.random() * 400 + 100,
      y: Math.random() * 300 + 100
    };
    
    const nodeData = createDefaultNodeData(nodeType);
    const newNode = createETLNode(nodeType, position, nodeData);
    
    actions.addNode(newNode);
    setShowNodeMenu(false);
  }, [state.isReady, actions]);
  
  // 删除选中的节点或边
  const deleteSelected = useCallback(() => {
    if (!state.isReady) return;
    
    if (selectedNodeId) {
      actions.deleteNode(selectedNodeId);
      setSelectedNodeId(null);
    } else if (selectedEdgeId) {
      actions.deleteEdge(selectedEdgeId);
      setSelectedEdgeId(null);
    }
  }, [selectedNodeId, selectedEdgeId, state.isReady, actions]);
  
  // 键盘事件处理
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Delete' || event.key === 'Backspace') {
        deleteSelected();
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [deleteSelected]);
  

  
  // 节点菜单项
  const nodeMenuItems = [
    { type: ETLNodeType.DATA_SOURCE, label: '数据源', icon: '📊' },
    { type: ETLNodeType.TRANSFORM, label: '数据转换', icon: '⚙️' },
    { type: ETLNodeType.CONDITION, label: '条件判断', icon: '🔀' },
    { type: ETLNodeType.VISUALIZATION, label: '数据可视化', icon: '📈' },
    { type: ETLNodeType.OUTPUT, label: '数据输出', icon: '💾' }
  ];
  
  return (
    <div 
      className={`etl-flow-container ${className}`}
      style={{ width: '100%', height: '100%', ...style }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={onConnect}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        fitView
        attributionPosition="bottom-left"
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        elementsSelectable={!readOnly}
        deleteKeyCode={null} // 禁用默认删除，使用自定义处理
      >
        <Background />
        <Controls />
        <MiniMap />
        
        {/* 工具栏 */}
        <Panel position="top-left">
          <div className="bg-white p-2 rounded shadow-lg border">
            <div className="flex items-center space-x-2 mb-2">
              <div className="text-sm font-medium text-gray-700">
                ETL工作流编辑器
              </div>
              {!readOnly && (
                <div className="flex items-center space-x-1">
                  <div className="relative">
                    <button
                       onClick={() => setShowNodeMenu(!showNodeMenu)}
                       className="p-1 hover:bg-gray-100 rounded"
                       title="添加节点"
                     >
                       <Plus className="w-4 h-4 text-gray-600" />
                     </button>
                    
                    {/* 节点菜单 */}
                    {showNodeMenu && (
                      <div className="absolute top-full left-0 mt-1 bg-white border rounded shadow-lg z-50 min-w-[150px]">
                        {nodeMenuItems.map(item => (
                          <button
                            key={item.type}
                            onClick={() => addNode(item.type)}
                            className="w-full px-3 py-2 text-left hover:bg-gray-100 flex items-center space-x-2 text-sm"
                          >
                            <span>{item.icon}</span>
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  {onExecute && (
                     <button
                       onClick={() => onExecute(nodes, edges)}
                       className="p-1 hover:bg-gray-100 rounded"
                       title="执行工作流"
                     >
                       <Play className="w-4 h-4 text-green-600" />
                     </button>
                   )}
                   
                   {(onSave || enablePersistence) && (
                     <button
                       onClick={async () => {
                         if (!state.isReady) return;
                         const currentViewport = reactFlowInstance?.getViewport() || viewport;
                         actions.updateViewport(currentViewport);
                         const workflow = actions.exportWorkflow();
                         
                         // 使用Supabase协作服务保存
                         if (enablePersistence) {
                           await collaboration.saveWorkflow(workflow);
                         }
                         
                         // 调用父组件的保存回调
                         if (onSave) {
                           onSave(workflow);
                         }
                       }}
                       className="p-1 hover:bg-gray-100 rounded"
                       title="保存工作流"
                       disabled={!collaboration.canEdit}
                     >
                       <Save className={`w-4 h-4 ${collaboration.canEdit ? 'text-blue-600' : 'text-gray-400'}`} />
                     </button>
                   )}
                   
                   {onExport && (
                     <button
                       onClick={() => {
                         if (!state.isReady) return;
                         const currentViewport = reactFlowInstance?.getViewport() || viewport;
                         actions.updateViewport(currentViewport);
                         const workflow = actions.exportWorkflow();
                         onExport(workflow);
                       }}
                       className="p-1 hover:bg-gray-100 rounded"
                       title="导出工作流"
                     >
                       <Download className="w-4 h-4 text-purple-600" />
                     </button>
                   )}
                   
                   {/* 协作状态 */}
                   {enableCollaboration && (
                     <div className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded text-xs">
                       {collaboration.isConnected ? (
                         <Cloud className="w-3 h-3 text-green-500" />
                       ) : (
                         <CloudOff className="w-3 h-3 text-red-500" />
                       )}
                       <Users className="w-3 h-3" />
                       <span>{collaboration.activeUsers.length}</span>
                       {collaboration.hasUnsavedChanges && (
                         <div className="w-2 h-2 bg-orange-500 rounded-full" title="未保存的更改" />
                       )}
                     </div>
                   )}
                   
                   {/* 历史记录按钮 */}
                   <div className="flex items-center gap-1">
                     <button
                       onClick={history.undo}
                       disabled={!history.canUndo}
                       className="p-1 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                       title="撤销"
                     >
                       <span className="text-xs">↶</span>
                     </button>
                     <button
                       onClick={history.redo}
                       disabled={!history.canRedo}
                       className="p-1 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                       title="重做"
                     >
                       <span className="text-xs">↷</span>
                     </button>
                   </div>
                </div>
              )}
            </div>
            
            <div className="text-xs text-gray-500">
              节点: {nodes.length} | 连接: {edges.length}
            </div>
            
            {/* 协作错误显示 */}
            {collaboration.error && (
              <div className="text-xs text-red-600 mt-1">
                协作错误: {collaboration.error}
              </div>
            )}
            
            {/* 活跃用户显示 */}
            {enableCollaboration && collaboration.activeUsers.length > 1 && (
              <div className="text-xs text-gray-600 mt-1">
                协作用户: {collaboration.activeUsers.filter(u => u.id !== userId).map(u => u.name).join(', ')}
              </div>
            )}
            
            {selectedNodeId && (
              <div className="text-xs text-blue-600 mt-1">
                选中节点: {nodes.find(n => n.id === selectedNodeId)?.data?.config?.name || selectedNodeId}
              </div>
            )}
            
            {selectedEdgeId && (
              <div className="text-xs text-green-600 mt-1">
                选中连接: {selectedEdgeId}
              </div>
            )}
            
            {(selectedNodeId || selectedEdgeId) && !readOnly && (
              <div className="text-xs text-red-600 mt-1">
                按 Delete 键删除选中项
              </div>
            )}
          </div>
        </Panel>
        
        {readOnly && (
          <Panel position="top-right">
            <div className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded text-xs">
              只读模式
            </div>
          </Panel>
        )}
      </ReactFlow>
    </div>
  );
};

/**
 * ETLFlowWebComponentClass类
 * 将ReactFlow封装为Web Component，集成到BlockSuite中
 */
export class ETLFlowWebComponentClass extends HTMLElement {
  private root: any;
  private ydoc: YDoc | null = null;
  private blockSuiteDoc: any = null;
  private shadowRoot: ShadowRoot;

  constructor() {
    super();
    this.shadowRoot = this.attachShadow({ mode: 'open' });
    
    // 添加样式
    const style = document.createElement('style');
    style.textContent = `
      :host {
        display: block;
        width: 100%;
        height: 100%;
        min-height: 400px;
      }
      
      .etl-flow-container {
        width: 100%;
        height: 100%;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        overflow: hidden;
      }
      
      .react-flow__node {
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
      }
      
      .react-flow__node.selected {
        box-shadow: 0 0 0 2px #3b82f6;
      }
      
      .react-flow__edge {
        stroke-width: 2;
      }
      
      .react-flow__edge.selected {
        stroke: #3b82f6;
      }
    `;
    
    this.shadowRoot.appendChild(style);
    
    // 创建容器
    const container = document.createElement('div');
    container.style.width = '100%';
    container.style.height = '100%';
    this.shadowRoot.appendChild(container);
    
    // 创建React根
    this.root = ReactDOM.createRoot(container);
  }

  connectedCallback() {
    this.render();
  }

  disconnectedCallback() {
    if (this.root) {
      this.root.unmount();
    }
  }

  // 设置Yjs文档
  setYDoc(ydoc: YDoc) {
    this.ydoc = ydoc;
    this.render();
  }

  // 设置BlockSuite文档
  setBlockSuiteDoc(doc: any) {
    this.blockSuiteDoc = doc;
    this.render();
  }

  // 同步到Yjs文档
  syncToYDoc(nodes: Node[], edges: Edge[]) {
    if (!this.ydoc || !this.blockSuiteDoc) return;

    this.blockSuiteDoc.transact(() => {
      // 更新BlockSuite文档中的工作流数据
      // 这里需要根据具体的BlockSuite集成方式来实现
      console.log('Syncing to BlockSuite:', { nodes, edges });
    });
  }

  // 渲染组件
  private render() {
    if (!this.ydoc) return;

    this.root.render(
      <ReactFlowProvider>
        <ETLFlow
          ydoc={this.ydoc}
          blockSuiteDoc={this.blockSuiteDoc}
          onNodesChange={(nodes) => this.handleNodesChange(nodes)}
          onEdgesChange={(edges) => this.handleEdgesChange(edges)}
          onNodeSelect={(nodeId) => this.handleNodeSelect(nodeId)}
          onNodeExecute={(nodeId) => this.handleNodeExecute(nodeId)}
          readOnly={this.hasAttribute('readonly')}
          className={this.getAttribute('class') || ''}
        />
      </ReactFlowProvider>
    );
  }

  // 处理节点变化
  private handleNodesChange(nodes: Node[]) {
    this.dispatchEvent(new CustomEvent('nodeschange', {
      detail: { nodes },
      bubbles: true
    }));
  }

  // 处理边变化
  private handleEdgesChange(edges: Edge[]) {
    this.dispatchEvent(new CustomEvent('edgeschange', {
      detail: { edges },
      bubbles: true
    }));
  }

  // 处理节点选择
  private handleNodeSelect(nodeId: string | null) {
    this.dispatchEvent(new CustomEvent('nodeselect', {
      detail: { nodeId },
      bubbles: true
    }));
  }

  // 处理节点执行
  private handleNodeExecute(nodeId: string) {
    this.dispatchEvent(new CustomEvent('nodeexecute', {
      detail: { nodeId },
      bubbles: true
    }));
  }

  // 添加节点方法
  addNode(nodeType: ETLNodeType, position: { x: number; y: number }) {
    const container = this.shadowRoot.querySelector('.etl-flow-container') as any;
    if (container && container.addNode) {
      return container.addNode(nodeType, position);
    }
  }

  // 删除节点方法
  deleteNode(nodeId: string) {
    const container = this.shadowRoot.querySelector('.etl-flow-container') as any;
    if (container && container.deleteNode) {
      container.deleteNode(nodeId);
    }
  }

  // 获取节点列表
  getNodes(): Node[] {
    const container = this.shadowRoot.querySelector('.etl-flow-container') as any;
    if (container && container.getNodes) {
      return container.getNodes();
    }
    return [];
  }

  // 获取边列表
  getEdges(): Edge[] {
    const container = this.shadowRoot.querySelector('.etl-flow-container') as any;
    if (container && container.getEdges) {
      return container.getEdges();
    }
    return [];
  }
}

// 注册Web Component
if (!customElements.get('etl-flow-editor')) {
  customElements.define('etl-flow-editor', ETLFlowWebComponentClass);
}

export default ETLFlow;