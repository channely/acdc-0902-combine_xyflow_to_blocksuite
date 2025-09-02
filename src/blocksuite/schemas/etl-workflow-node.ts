import { defineBlockSchema } from '@blocksuite/store';
import { literal } from 'lit/static-html.js';

// ETL工作流节点类型定义
export type ETLNodeType = 'trigger' | 'action' | 'condition' | 'output' | 'datasource' | 'transform' | 'visualization';

// 节点状态定义
export type ETLNodeStatus = 'idle' | 'running' | 'completed' | 'error';

// 节点位置接口
export interface NodePosition {
  x: number;
  y: number;
}

// 连接关系接口
export interface NodeConnection {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceHandle?: string;
  targetHandle?: string;
  type?: 'default' | 'smoothstep' | 'step' | 'straight';
}

// 节点配置接口
export interface ETLNodeConfig {
  name: string;
  description?: string;
  parameters: Record<string, any>;
  inputSchema?: Record<string, any>;
  outputSchema?: Record<string, any>;
}

// 执行数据接口
export interface ExecutionData {
  input?: any;
  output?: any;
  error?: string;
  startTime?: number;
  endTime?: number;
  duration?: number;
}

/**
 * ETL工作流节点的BlockSuite Schema定义
 * 基于文档中的架构设计，支持CRDT协作编辑
 */
export const ETLWorkflowNodeSchema = defineBlockSchema({
  flavour: 'workflow:node',
  props: (internal) => ({
    // 节点类型
    nodeType: 'trigger' as ETLNodeType,
    
    // 节点配置，使用CRDT Map确保协作编辑一致性
    nodeConfig: internal.Map() as any,
    
    // 节点位置
    position: { x: 0, y: 0 } as NodePosition,
    
    // 连接关系，使用CRDT Array管理
    connections: internal.Array() as any,
    
    // 运行时执行数据
    executionData: internal.Map() as any,
    
    // 节点状态
    status: 'idle' as ETLNodeStatus,
    
    // 节点唯一标识
    nodeId: '',
    
    // 创建时间
    createdAt: '',
    
    // 更新时间
    updatedAt: '',
    
    // 节点样式配置
    style: {
      width: 200,
      height: 100,
      backgroundColor: '#ffffff',
      borderColor: '#d1d5db',
      borderWidth: 1,
      borderRadius: 8
    },
    
    // 是否选中
    selected: false,
    
    // 是否可拖拽
    draggable: true,
    
    // 输入端口配置
    inputPorts: internal.Array() as any,
    
    // 输出端口配置
    outputPorts: internal.Array() as any
  }),
  
  metadata: {
    version: 1,
    role: 'content',
    parent: ['affine:surface'], // 可置于edgeless画布
    children: []
  },
  
  toModel: () => {
    return {
      tag: literal`workflow-node`,
      props: {}
    };
  }
});

/**
 * ETL工作流画布的BlockSuite Schema定义
 * 用于管理整个工作流的全局状态
 */
export const ETLWorkflowCanvasSchema = defineBlockSchema({
  flavour: 'workflow:canvas',
  props: (internal) => ({
    // 工作流ID
    workflowId: '',
    
    // 工作流名称
    name: 'Untitled Workflow',
    
    // 工作流描述
    description: '',
    
    // 画布视口配置
    viewport: {
      x: 0,
      y: 0,
      zoom: 1
    },
    
    // 全局节点列表
    nodes: internal.Array() as any,
    
    // 全局连接列表
    edges: internal.Array() as any,
    
    // 工作流执行状态
    executionStatus: 'idle' as 'idle' | 'running' | 'completed' | 'error',
    
    // 执行历史
    executionHistory: internal.Array() as any,
    
    // 工作流配置
    config: internal.Map() as any,
    
    // 创建时间
    createdAt: '',
    
    // 更新时间
    updatedAt: '',
    
    // 版本号
    version: 1
  }),
  
  metadata: {
    version: 1,
    role: 'hub',
    parent: ['affine:page'],
    children: ['workflow:node']
  },
  
  toModel: () => {
    return {
      tag: literal`workflow-canvas`,
      props: {}
    };
  }
});

// 导出所有Schema
export const ETLWorkflowSchemas = [
  ETLWorkflowNodeSchema,
  ETLWorkflowCanvasSchema
];