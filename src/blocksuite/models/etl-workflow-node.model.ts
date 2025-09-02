import { BlockModel } from '@blocksuite/store';
import { ETLWorkflowNodeSchema, ETLNodeType, ETLNodeStatus, NodePosition, NodeConnection, ETLNodeConfig, ExecutionData } from '../schemas/etl-workflow-node';

/**
 * ETL工作流节点的Model类
 * 继承BlockSuite的BlockModel，实现节点的数据模型和业务逻辑
 */
export class ETLWorkflowNodeModel extends BlockModel<typeof ETLWorkflowNodeSchema> {
  constructor() {
    super();
  }

  /**
   * 初始化节点
   */
  override connectedCallback(): void {
    super.connectedCallback();
    
    // 如果没有nodeId，生成一个唯一ID
    if (!this.nodeId) {
      this.nodeId = this.generateNodeId();
    }
    
    // 设置创建时间
    if (!this.createdAt) {
      this.createdAt = new Date().toISOString();
    }
    
    // 初始化节点配置
    this.initializeNodeConfig();
  }

  /**
   * 生成节点唯一ID
   */
  private generateNodeId(): string {
    return `${this.nodeType}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 初始化节点配置
   */
  private initializeNodeConfig(): void {
    if (this.nodeConfig.size === 0) {
      const defaultConfig: ETLNodeConfig = {
        name: this.getDefaultNodeName(),
        description: '',
        parameters: {},
        inputSchema: {},
        outputSchema: {}
      };
      
      // 使用CRDT Map设置配置
      Object.entries(defaultConfig).forEach(([key, value]) => {
        this.nodeConfig.set(key, value);
      });
    }
  }

  /**
   * 获取默认节点名称
   */
  private getDefaultNodeName(): string {
    const nameMap: Record<ETLNodeType, string> = {
      trigger: 'Trigger Node',
      action: 'Action Node',
      condition: 'Condition Node',
      output: 'Output Node',
      datasource: 'Data Source',
      transform: 'Transform Node',
      visualization: 'Visualization Node'
    };
    return nameMap[this.nodeType] || 'Unknown Node';
  }

  /**
   * 更新节点位置
   */
  updatePosition(position: NodePosition): void {
    this.doc.transact(() => {
      this.position = position;
      this.updatedAt = new Date().toISOString();
    });
  }

  /**
   * 更新节点配置
   */
  updateConfig(config: Partial<ETLNodeConfig>): void {
    this.doc.transact(() => {
      Object.entries(config).forEach(([key, value]) => {
        this.nodeConfig.set(key, value);
      });
      this.updatedAt = new Date().toISOString();
    });
  }

  /**
   * 更新节点状态
   */
  updateStatus(status: ETLNodeStatus): void {
    this.doc.transact(() => {
      this.status = status;
      this.updatedAt = new Date().toISOString();
    });
  }

  /**
   * 添加连接
   */
  addConnection(connection: NodeConnection): void {
    this.doc.transact(() => {
      this.connections.push([connection]);
      this.updatedAt = new Date().toISOString();
    });
  }

  /**
   * 移除连接
   */
  removeConnection(connectionId: string): void {
    this.doc.transact(() => {
      const index = this.connections.toArray().findIndex(
        (conn: NodeConnection) => conn.id === connectionId
      );
      if (index !== -1) {
        this.connections.delete(index, 1);
        this.updatedAt = new Date().toISOString();
      }
    });
  }

  /**
   * 设置执行数据
   */
  setExecutionData(data: ExecutionData): void {
    this.doc.transact(() => {
      Object.entries(data).forEach(([key, value]) => {
        this.executionData.set(key, value);
      });
      this.updatedAt = new Date().toISOString();
    });
  }

  /**
   * 获取节点配置
   */
  getConfig(): ETLNodeConfig {
    const config: any = {};
    this.nodeConfig.forEach((value, key) => {
      config[key] = value;
    });
    return config as ETLNodeConfig;
  }

  /**
   * 获取执行数据
   */
  getExecutionData(): ExecutionData {
    const data: any = {};
    this.executionData.forEach((value, key) => {
      data[key] = value;
    });
    return data as ExecutionData;
  }

  /**
   * 获取连接列表
   */
  getConnections(): NodeConnection[] {
    return this.connections.toArray() as NodeConnection[];
  }

  /**
   * 验证节点配置
   */
  validateConfig(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const config = this.getConfig();

    if (!config.name || config.name.trim() === '') {
      errors.push('Node name is required');
    }

    // 根据节点类型进行特定验证
    switch (this.nodeType) {
      case 'datasource':
        if (!config.parameters.source) {
          errors.push('Data source is required');
        }
        break;
      case 'transform':
        if (!config.parameters.operation) {
          errors.push('Transform operation is required');
        }
        break;
      case 'visualization':
        if (!config.parameters.chartType) {
          errors.push('Chart type is required');
        }
        break;
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 克隆节点
   */
  clone(): Partial<typeof ETLWorkflowNodeSchema.model.props> {
    const config = this.getConfig();
    const executionData = this.getExecutionData();
    const connections = this.getConnections();

    return {
      nodeType: this.nodeType,
      nodeConfig: new Map(Object.entries(config)),
      position: { ...this.position },
      connections: [...connections],
      executionData: new Map(Object.entries(executionData)),
      status: 'idle',
      nodeId: this.generateNodeId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      style: { ...this.style },
      selected: false,
      draggable: this.draggable
    };
  }

  /**
   * 序列化节点数据
   */
  serialize(): any {
    return {
      id: this.nodeId,
      type: this.nodeType,
      position: this.position,
      data: {
        config: this.getConfig(),
        executionData: this.getExecutionData(),
        status: this.status,
        style: this.style
      },
      connections: this.getConnections(),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}