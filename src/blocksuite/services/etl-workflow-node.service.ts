import { BlockService } from '@blocksuite/block-std';
import { ETLWorkflowNodeModel } from '../models/etl-workflow-node.model.js';
import { ETLNodeType, ETLNodeStatus, NodePosition, NodeConnection, ETLNodeConfig } from '../schemas/etl-workflow-node';

/**
 * ETL工作流节点的Service类
 * 处理节点的业务逻辑、命令和事件
 */
export class ETLWorkflowNodeService extends BlockService<ETLWorkflowNodeModel> {
  
  /**
   * 创建新的ETL节点
   */
  async createNode(
    nodeType: ETLNodeType,
    position: NodePosition,
    config?: Partial<ETLNodeConfig>
  ): Promise<ETLWorkflowNodeModel> {
    const nodeId = this.generateNodeId(nodeType);
    
    const nodeProps = {
      flavour: 'workflow:node',
      nodeType,
      position,
      nodeId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'idle' as ETLNodeStatus,
      selected: false,
      draggable: true,
      style: this.getDefaultStyle(nodeType)
    };

    // 创建节点块
    const nodeModel = this.doc.addBlock(
      'workflow:node' as any,
      nodeProps
    ) as ETLWorkflowNodeModel;

    // 设置初始配置
    if (config) {
      nodeModel.updateConfig(config);
    }

    return nodeModel;
  }

  /**
   * 删除节点
   */
  async deleteNode(nodeId: string): Promise<void> {
    const node = this.findNodeById(nodeId);
    if (node) {
      // 删除所有相关连接
      await this.removeAllConnections(nodeId);
      
      // 删除节点块
      this.doc.deleteBlock(node);
    }
  }

  /**
   * 更新节点位置
   */
  async updateNodePosition(nodeId: string, position: NodePosition): Promise<void> {
    const node = this.findNodeById(nodeId);
    if (node) {
      node.updatePosition(position);
    }
  }

  /**
   * 更新节点配置
   */
  async updateNodeConfig(nodeId: string, config: Partial<ETLNodeConfig>): Promise<void> {
    const node = this.findNodeById(nodeId);
    if (node) {
      node.updateConfig(config);
    }
  }

  /**
   * 更新节点状态
   */
  async updateNodeStatus(nodeId: string, status: ETLNodeStatus): Promise<void> {
    const node = this.findNodeById(nodeId);
    if (node) {
      node.updateStatus(status);
    }
  }

  /**
   * 创建节点连接
   */
  async createConnection(
    sourceNodeId: string,
    targetNodeId: string,
    sourceHandle?: string,
    targetHandle?: string
  ): Promise<NodeConnection> {
    const connectionId = this.generateConnectionId();
    const connection: NodeConnection = {
      id: connectionId,
      sourceNodeId,
      targetNodeId,
      sourceHandle,
      targetHandle,
      type: 'default'
    };

    // 添加到源节点
    const sourceNode = this.findNodeById(sourceNodeId);
    if (sourceNode) {
      sourceNode.addConnection(connection);
    }

    return connection;
  }

  /**
   * 删除连接
   */
  async deleteConnection(connectionId: string): Promise<void> {
    // 从所有节点中移除该连接
    const allNodes = this.getAllNodes();
    allNodes.forEach(node => {
      node.removeConnection(connectionId);
    });
  }

  /**
   * 执行节点
   */
  async executeNode(nodeId: string, inputData?: any): Promise<any> {
    const node = this.findNodeById(nodeId);
    if (!node) {
      throw new Error(`Node ${nodeId} not found`);
    }

    // 验证节点配置
    const validation = node.validateConfig();
    if (!validation.valid) {
      throw new Error(`Node configuration invalid: ${validation.errors.join(', ')}`);
    }

    // 更新状态为运行中
    await this.updateNodeStatus(nodeId, 'running');

    try {
      const startTime = Date.now();
      
      // 根据节点类型执行不同逻辑
      const result = await this.executeNodeByType(node, inputData);
      
      const endTime = Date.now();
      const duration = endTime - startTime;

      // 设置执行数据
      node.setExecutionData({
        input: inputData,
        output: result,
        startTime,
        endTime,
        duration
      });

      // 更新状态为完成
      await this.updateNodeStatus(nodeId, 'completed');

      return result;
    } catch (error) {
      // 设置错误信息
      node.setExecutionData({
        input: inputData,
        error: error instanceof Error ? error.message : String(error),
        startTime: Date.now()
      });

      // 更新状态为错误
      await this.updateNodeStatus(nodeId, 'error');
      
      throw error;
    }
  }

  /**
   * 根据节点类型执行逻辑
   */
  private async executeNodeByType(node: ETLWorkflowNodeModel, inputData?: any): Promise<any> {
    const config = node.getConfig();
    
    switch (node.nodeType) {
      case 'datasource':
        return await this.executeDatasourceNode(config, inputData);
      case 'transform':
        return await this.executeTransformNode(config, inputData);
      case 'condition':
        return await this.executeConditionNode(config, inputData);
      case 'visualization':
        return await this.executeVisualizationNode(config, inputData);
      case 'output':
        return await this.executeOutputNode(config, inputData);
      default:
        throw new Error(`Unsupported node type: ${node.nodeType}`);
    }
  }

  /**
   * 执行数据源节点
   */
  private async executeDatasourceNode(config: ETLNodeConfig, inputData?: any): Promise<any> {
    const { parameters } = config;
    
    switch (parameters.sourceType) {
      case 'api':
        const response = await fetch(parameters.url, {
          method: parameters.method || 'GET',
          headers: parameters.headers || {},
          body: parameters.body ? JSON.stringify(parameters.body) : undefined
        });
        return await response.json();
      
      case 'file':
        // 文件数据源处理
        return parameters.data || [];
      
      case 'database':
        // 数据库连接处理（需要后端支持）
        throw new Error('Database connections require backend support');
      
      default:
        throw new Error(`Unsupported data source type: ${parameters.sourceType}`);
    }
  }

  /**
   * 执行转换节点
   */
  private async executeTransformNode(config: ETLNodeConfig, inputData: any): Promise<any> {
    const { parameters } = config;
    
    if (!inputData) {
      throw new Error('Transform node requires input data');
    }

    switch (parameters.operation) {
      case 'filter':
        return this.filterData(inputData, parameters.condition);
      
      case 'map':
        return this.mapData(inputData, parameters.mapping);
      
      case 'aggregate':
        return this.aggregateData(inputData, parameters.groupBy, parameters.aggregations);
      
      case 'sort':
        return this.sortData(inputData, parameters.sortBy, parameters.order);
      
      default:
        throw new Error(`Unsupported transform operation: ${parameters.operation}`);
    }
  }

  /**
   * 执行条件节点
   */
  private async executeConditionNode(config: ETLNodeConfig, inputData: any): Promise<any> {
    const { parameters } = config;
    const condition = parameters.condition;
    
    // 简单条件评估
    const result = this.evaluateCondition(inputData, condition);
    
    return {
      passed: result,
      data: inputData,
      condition: condition
    };
  }

  /**
   * 执行可视化节点
   */
  private async executeVisualizationNode(config: ETLNodeConfig, inputData: any): Promise<any> {
    const { parameters } = config;
    
    return {
      chartType: parameters.chartType,
      data: inputData,
      config: parameters.chartConfig || {},
      vegaLiteSpec: this.generateVegaLiteSpec(inputData, parameters)
    };
  }

  /**
   * 执行输出节点
   */
  private async executeOutputNode(config: ETLNodeConfig, inputData: any): Promise<any> {
    const { parameters } = config;
    
    switch (parameters.outputType) {
      case 'console':
        console.log('ETL Output:', inputData);
        break;
      
      case 'download':
        // 触发下载
        this.downloadData(inputData, parameters.filename || 'output.json');
        break;
      
      case 'api':
        // 发送到API
        await fetch(parameters.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(inputData)
        });
        break;
    }
    
    return inputData;
  }

  // 辅助方法
  private generateNodeId(nodeType: ETLNodeType): string {
    return `${nodeType}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateConnectionId(): string {
    return `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private findNodeById(nodeId: string): ETLWorkflowNodeModel | null {
    const allBlocks = this.doc.getBlocks();
    return allBlocks.find(
      block => block.flavour === 'workflow:node' && (block as ETLWorkflowNodeModel).nodeId === nodeId
    ) as ETLWorkflowNodeModel || null;
  }

  private getAllNodes(): ETLWorkflowNodeModel[] {
    const allBlocks = this.doc.getBlocks();
    return allBlocks.filter(
      block => block.flavour === 'workflow:node'
    ) as ETLWorkflowNodeModel[];
  }

  private async removeAllConnections(nodeId: string): Promise<void> {
    const allNodes = this.getAllNodes();
    allNodes.forEach(node => {
      const connections = node.getConnections();
      connections.forEach(conn => {
        if (conn.sourceNodeId === nodeId || conn.targetNodeId === nodeId) {
          node.removeConnection(conn.id);
        }
      });
    });
  }

  private getDefaultStyle(nodeType: ETLNodeType): any {
    const styleMap = {
      datasource: { backgroundColor: '#e3f2fd', borderColor: '#1976d2' },
      transform: { backgroundColor: '#f3e5f5', borderColor: '#7b1fa2' },
      condition: { backgroundColor: '#fff3e0', borderColor: '#f57c00' },
      visualization: { backgroundColor: '#e8f5e8', borderColor: '#388e3c' },
      output: { backgroundColor: '#fce4ec', borderColor: '#c2185b' },
      trigger: { backgroundColor: '#fff8e1', borderColor: '#fbc02d' },
      action: { backgroundColor: '#f1f8e9', borderColor: '#689f38' }
    };

    return {
      width: 200,
      height: 100,
      borderWidth: 2,
      borderRadius: 8,
      ...styleMap[nodeType]
    };
  }

  // 数据处理辅助方法
  private filterData(data: any[], condition: any): any[] {
    // 简单过滤实现
    return data.filter(item => {
      // 这里应该实现更复杂的条件评估逻辑
      return true;
    });
  }

  private mapData(data: any[], mapping: any): any[] {
    // 数据映射实现
    return data.map(item => {
      // 这里应该实现字段映射逻辑
      return item;
    });
  }

  private aggregateData(data: any[], groupBy: string[], aggregations: any): any[] {
    // 数据聚合实现
    return data;
  }

  private sortData(data: any[], sortBy: string, order: 'asc' | 'desc'): any[] {
    return data.sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];
      
      if (order === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });
  }

  private evaluateCondition(data: any, condition: any): boolean {
    // 简单条件评估
    return true;
  }

  private generateVegaLiteSpec(data: any, parameters: any): any {
    // 生成Vega-Lite规范
    return {
      $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
      data: { values: data },
      mark: parameters.chartType || 'point',
      encoding: parameters.encoding || {}
    };
  }

  private downloadData(data: any, filename: string): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}