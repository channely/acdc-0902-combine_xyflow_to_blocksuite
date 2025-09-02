/**
 * ETL执行引擎架构 - ETLOrchestrator
 */

import { DataSourceProcessor } from './processors/DataSourceProcessor';
import { TransformProcessor } from './processors/TransformProcessor';
import { VisualizationProcessor } from './processors/VisualizationProcessor';
import { OutputProcessor } from './processors/OutputProcessor';
import { ConditionProcessor } from './processors/ConditionProcessor';
import { BaseProcessor } from './processors/BaseProcessor';
import {
  DataSet,
  WorkflowExecutionContext,
  ExecutionResult,
  ExecutionStatus,
  NodeExecutionContext
} from './types';

export interface WorkflowNode {
  id: string;
  type: 'dataSource' | 'transform' | 'visualization' | 'output' | 'condition';
  config: any;
  position: { x: number; y: number };
  data?: any;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  type?: string;
}

export interface WorkflowDefinition {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  metadata?: {
    name?: string;
    description?: string;
    version?: string;
    author?: string;
    tags?: string[];
  };
}

export interface ExecutionOptions {
  parallel?: boolean;
  maxConcurrency?: number;
  timeout?: number;
  retryCount?: number;
  retryDelay?: number;
  enableCache?: boolean;
  cacheTimeout?: number;
  onProgress?: (progress: ExecutionProgress) => void;
  onNodeStart?: (nodeId: string) => void;
  onNodeComplete?: (nodeId: string, result: ExecutionResult) => void;
  onNodeError?: (nodeId: string, error: Error) => void;
}

export interface ExecutionProgress {
  totalNodes: number;
  completedNodes: number;
  currentNode?: string;
  percentage: number;
  startTime: Date;
  estimatedEndTime?: Date;
  errors: Array<{ nodeId: string; error: string }>;
}

export interface ExecutionState {
  status: ExecutionStatus;
  progress: ExecutionProgress;
  results: Map<string, ExecutionResult>;
  nodeData: Map<string, DataSet>;
  errors: Map<string, Error>;
  startTime?: Date;
  endTime?: Date;
  context: WorkflowExecutionContext;
}

export class ETLOrchestrator {
  private workflow: WorkflowDefinition;
  private executionState: ExecutionState;
  private processors: Map<string, BaseProcessor> = new Map();
  private cache: Map<string, { data: DataSet; timestamp: number }> = new Map();
  private abortController?: AbortController;

  constructor(workflow: WorkflowDefinition) {
    this.workflow = workflow;
    this.executionState = this.initializeExecutionState();
  }

  /**
   * 初始化执行状态
   */
  private initializeExecutionState(): ExecutionState {
    return {
      status: 'pending',
      progress: {
        totalNodes: this.workflow.nodes.length,
        completedNodes: 0,
        percentage: 0,
        startTime: new Date(),
        errors: []
      },
      results: new Map(),
      nodeData: new Map(),
      errors: new Map(),
      context: {
        workflowId: this.generateWorkflowId(),
        executionId: this.generateExecutionId(),
        startTime: Date.now(),
        logger: {
          info: (message: string, data?: any) => console.log(message, data),
          warn: (message: string, data?: any) => console.warn(message, data),
          error: (message: string, error?: any) => console.error(message, error)
        }
      }
    };
  }

  /**
   * 执行工作流
   */
  async execute(options: ExecutionOptions = {}): Promise<ExecutionResult> {
    try {
      this.abortController = new AbortController();
      this.executionState.status = 'running';
      this.executionState.startTime = new Date();
      this.executionState.context.startTime = Date.now();

      console.log(`开始执行工作流: ${this.executionState.context.workflowId}`);

      // 验证工作流
      this.validateWorkflow();

      // 构建执行图
      const executionGraph = this.buildExecutionGraph();

      // 执行节点
      if (options.parallel) {
        await this.executeParallel(executionGraph, options);
      } else {
        await this.executeSequential(executionGraph, options);
      }

      this.executionState.status = 'completed';
      this.executionState.endTime = new Date();

      const result: ExecutionResult = {
        status: 'completed',
        metadata: {
          outputData: this.collectFinalResults(),
          executionTime: this.executionState.endTime.getTime() - this.executionState.startTime!.getTime(),
          nodesExecuted: this.executionState.progress.completedNodes,
          totalNodes: this.executionState.progress.totalNodes,
          errors: this.executionState.progress.errors
        },
        startTime: this.executionState.startTime!.getTime(),
        endTime: this.executionState.endTime?.getTime()
      };

      console.log(`工作流执行完成: ${this.executionState.context.workflowId}`);
      return result;

    } catch (error) {
      this.executionState.status = 'failed';
      this.executionState.endTime = new Date();

      const result: ExecutionResult = {
        status: 'failed',
        error: error instanceof Error ? error.message : String(error),
        metadata: {
          executionTime: this.executionState.endTime.getTime() - (this.executionState.startTime?.getTime() || 0),
          nodesExecuted: this.executionState.progress.completedNodes,
          totalNodes: this.executionState.progress.totalNodes,
          errors: this.executionState.progress.errors
        },
        startTime: this.executionState.startTime?.getTime(),
        endTime: this.executionState.endTime?.getTime()
      };

      console.error(`工作流执行失败: ${error}`);
      return result;
    }
  }

  /**
   * 取消执行
   */
  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.executionState.status = 'cancelled';
      console.log('工作流执行已取消');
    }
  }

  /**
   * 获取执行状态
   */
  getExecutionState(): ExecutionState {
    return { ...this.executionState };
  }

  /**
   * 获取节点结果
   */
  getNodeResult(nodeId: string): ExecutionResult | undefined {
    return this.executionState.results.get(nodeId);
  }

  /**
   * 获取节点数据
   */
  getNodeData(nodeId: string): DataSet | undefined {
    return this.executionState.nodeData.get(nodeId);
  }

  /**
   * 验证工作流
   */
  private validateWorkflow(): void {
    if (!this.workflow.nodes || this.workflow.nodes.length === 0) {
      throw new Error('工作流必须包含至少一个节点');
    }

    // 验证节点ID唯一性
    const nodeIds = new Set();
    for (const node of this.workflow.nodes) {
      if (nodeIds.has(node.id)) {
        throw new Error(`重复的节点ID: ${node.id}`);
      }
      nodeIds.add(node.id);
    }

    // 验证边的有效性
    for (const edge of this.workflow.edges || []) {
      if (!nodeIds.has(edge.source)) {
        throw new Error(`边引用了不存在的源节点: ${edge.source}`);
      }
      if (!nodeIds.has(edge.target)) {
        throw new Error(`边引用了不存在的目标节点: ${edge.target}`);
      }
    }

    // 检查循环依赖
    this.detectCycles();
  }

  /**
   * 检测循环依赖
   */
  private detectCycles(): void {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const adjacencyList = this.buildAdjacencyList();

    const hasCycle = (nodeId: string): boolean => {
      visited.add(nodeId);
      recursionStack.add(nodeId);

      const neighbors = adjacencyList.get(nodeId) || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          if (hasCycle(neighbor)) {
            return true;
          }
        } else if (recursionStack.has(neighbor)) {
          return true;
        }
      }

      recursionStack.delete(nodeId);
      return false;
    };

    for (const node of this.workflow.nodes) {
      if (!visited.has(node.id)) {
        if (hasCycle(node.id)) {
          throw new Error('工作流中存在循环依赖');
        }
      }
    }
  }

  /**
   * 构建邻接表
   */
  private buildAdjacencyList(): Map<string, string[]> {
    const adjacencyList = new Map<string, string[]>();

    // 初始化所有节点
    for (const node of this.workflow.nodes) {
      adjacencyList.set(node.id, []);
    }

    // 添加边
    for (const edge of this.workflow.edges || []) {
      const neighbors = adjacencyList.get(edge.source) || [];
      neighbors.push(edge.target);
      adjacencyList.set(edge.source, neighbors);
    }

    return adjacencyList;
  }

  /**
   * 构建执行图
   */
  private buildExecutionGraph(): Map<string, string[]> {
    const graph = new Map<string, string[]>();
    const inDegree = new Map<string, number>();

    // 初始化
    for (const node of this.workflow.nodes) {
      graph.set(node.id, []);
      inDegree.set(node.id, 0);
    }

    // 构建图和计算入度
    for (const edge of this.workflow.edges || []) {
      const dependencies = graph.get(edge.target) || [];
      dependencies.push(edge.source);
      graph.set(edge.target, dependencies);
      inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    }

    return graph;
  }

  /**
   * 顺序执行
   */
  private async executeSequential(
    executionGraph: Map<string, string[]>,
    options: ExecutionOptions
  ): Promise<void> {
    const executed = new Set<string>();
    const queue: string[] = [];

    // 找到入度为0的节点
    const inDegree = new Map<string, number>();
    for (const [nodeId, dependencies] of executionGraph) {
      inDegree.set(nodeId, dependencies.length);
      if (dependencies.length === 0) {
        queue.push(nodeId);
      }
    }

    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      
      if (this.abortController?.signal.aborted) {
        throw new Error('执行已取消');
      }

      await this.executeNode(nodeId, options);
      executed.add(nodeId);

      // 更新依赖此节点的其他节点
      for (const [targetId, dependencies] of executionGraph) {
        if (dependencies.includes(nodeId)) {
          const newInDegree = (inDegree.get(targetId) || 0) - 1;
          inDegree.set(targetId, newInDegree);
          
          if (newInDegree === 0 && !executed.has(targetId)) {
            queue.push(targetId);
          }
        }
      }
    }
  }

  /**
   * 并行执行
   */
  private async executeParallel(
    executionGraph: Map<string, string[]>,
    options: ExecutionOptions
  ): Promise<void> {
    const executed = new Set<string>();
    const executing = new Set<string>();
    const maxConcurrency = options.maxConcurrency || 3;
    const promises: Promise<void>[] = [];

    const canExecute = (nodeId: string): boolean => {
      const dependencies = executionGraph.get(nodeId) || [];
      return dependencies.every(dep => executed.has(dep));
    };

    const executeNext = async (): Promise<void> => {
      while (executed.size + executing.size < this.workflow.nodes.length) {
        if (this.abortController?.signal.aborted) {
          throw new Error('执行已取消');
        }

        // 找到可以执行的节点
        const readyNodes = this.workflow.nodes
          .filter(node => 
            !executed.has(node.id) && 
            !executing.has(node.id) && 
            canExecute(node.id)
          )
          .slice(0, maxConcurrency - executing.size);

        if (readyNodes.length === 0) {
          // 等待一些节点完成
          if (promises.length > 0) {
            await Promise.race(promises);
          } else {
            break;
          }
          continue;
        }

        // 执行准备好的节点
        for (const node of readyNodes) {
          executing.add(node.id);
          const promise = this.executeNode(node.id, options)
            .then(() => {
              executed.add(node.id);
              executing.delete(node.id);
            })
            .catch(error => {
              executing.delete(node.id);
              throw error;
            });
          
          promises.push(promise);
        }

        // 清理已完成的promise
        const settledPromises = await Promise.allSettled(promises);
        promises.length = 0;
        
        // 检查是否有失败的promise
        for (const result of settledPromises) {
          if (result.status === 'rejected') {
            throw result.reason;
          }
        }
      }
    };

    await executeNext();
  }

  /**
   * 执行单个节点
   */
  private async executeNode(nodeId: string, options: ExecutionOptions): Promise<void> {
    const node = this.workflow.nodes.find(n => n.id === nodeId);
    if (!node) {
      throw new Error(`节点不存在: ${nodeId}`);
    }

    try {
      options.onNodeStart?.(nodeId);
      this.executionState.progress.currentNode = nodeId;

      console.log(`开始执行节点: ${nodeId} (${node.type})`);

      // 检查缓存
      if (options.enableCache) {
        const cached = this.getFromCache(nodeId, options.cacheTimeout || 300000);
        if (cached) {
          console.log(`使用缓存数据: ${nodeId}`);
          this.executionState.nodeData.set(nodeId, cached);
          this.completeNode(nodeId, {
              status: 'completed',
              metadata: { outputData: cached, fromCache: true },
              startTime: Date.now(),
              endTime: Date.now()
            }, options);
          return;
        }
      }

      // 获取输入数据
      const inputData = this.getNodeInputData(nodeId);

      // 创建处理器
      const processor = this.createProcessor(node, inputData);
      this.processors.set(nodeId, processor);

      // 执行处理器
      const startTime = new Date();
      const result = await this.executeWithTimeout(
        () => processor.execute(),
        options.timeout || 300000
      );
      const endTime = new Date();

      // 保存结果
      const outputData = result.metadata?.outputData || [];
      this.executionState.nodeData.set(nodeId, outputData);
      
      // 缓存结果
      if (options.enableCache && outputData) {
        this.setCache(nodeId, outputData);
      }

      const executionResult: ExecutionResult = {
        ...result,
        startTime: startTime.getTime(),
        endTime: endTime.getTime()
      };

      this.completeNode(nodeId, executionResult, options);
      console.log(`节点执行完成: ${nodeId}`);

    } catch (error) {
      const executionError = error instanceof Error ? error : new Error(String(error));
      this.executionState.errors.set(nodeId, executionError);
      this.executionState.progress.errors.push({
        nodeId,
        error: executionError.message
      });

      options.onNodeError?.(nodeId, executionError);
      console.error(`节点执行失败: ${nodeId}`, executionError);

      // 重试逻辑
      if (options.retryCount && options.retryCount > 0) {
        console.log(`重试节点: ${nodeId}`);
        await this.delay(options.retryDelay || 1000);
        return this.executeNode(nodeId, {
          ...options,
          retryCount: options.retryCount - 1
        });
      }

      throw executionError;
    }
  }

  /**
   * 完成节点执行
   */
  private completeNode(
    nodeId: string,
    result: ExecutionResult,
    options: ExecutionOptions
  ): void {
    this.executionState.results.set(nodeId, result);
    this.executionState.progress.completedNodes++;
    this.executionState.progress.percentage = 
      (this.executionState.progress.completedNodes / this.executionState.progress.totalNodes) * 100;

    // 估算结束时间
    if (this.executionState.progress.completedNodes > 0) {
      const elapsed = Date.now() - this.executionState.progress.startTime.getTime();
      const avgTimePerNode = elapsed / this.executionState.progress.completedNodes;
      const remainingNodes = this.executionState.progress.totalNodes - this.executionState.progress.completedNodes;
      this.executionState.progress.estimatedEndTime = new Date(Date.now() + avgTimePerNode * remainingNodes);
    }

    options.onProgress?.(this.executionState.progress);
    options.onNodeComplete?.(nodeId, result);
  }

  /**
   * 获取节点输入数据
   */
  private getNodeInputData(nodeId: string): Map<string, DataSet> {
    const inputData = new Map<string, DataSet>();
    
    // 查找所有指向此节点的边
    const incomingEdges = (this.workflow.edges || []).filter(edge => edge.target === nodeId);
    
    for (const edge of incomingEdges) {
      const sourceData = this.executionState.nodeData.get(edge.source);
      if (sourceData) {
        const inputKey = edge.targetHandle || 'default';
        inputData.set(inputKey, sourceData);
      }
    }

    return inputData;
  }

  /**
   * 创建处理器
   */
  private createProcessor(node: WorkflowNode, inputData: Map<string, DataSet>): BaseProcessor {
    const context: NodeExecutionContext = {
      nodeId: node.id,
      workflowId: this.executionState.context.workflowId,
      executionId: this.executionState.context.executionId,
      inputData: Array.from(inputData.values()),
      config: node.config,
      metadata: {},
      logger: this.executionState.context.logger
    };

    switch (node.type) {
      case 'dataSource':
        return new DataSourceProcessor(node.id, node.config, context);
      case 'transform':
        return new TransformProcessor(node.id, node.config, context);
      case 'visualization':
        return new VisualizationProcessor(node.id, node.config, context);
      case 'output':
        return new OutputProcessor(node.id, node.config, context);
      case 'condition':
        return new ConditionProcessor(node.id, node.config, context);
      default:
        throw new Error(`不支持的节点类型: ${node.type}`);
    }
  }

  /**
   * 带超时的执行
   */
  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeout: number
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`执行超时: ${timeout}ms`));
      }, timeout);

      fn()
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  /**
   * 延迟
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 获取缓存
   */
  private getFromCache(nodeId: string, timeout: number): DataSet | null {
    const cached = this.cache.get(nodeId);
    if (cached && Date.now() - cached.timestamp < timeout) {
      return cached.data;
    }
    return null;
  }

  /**
   * 设置缓存
   */
  private setCache(nodeId: string, data: DataSet): void {
    this.cache.set(nodeId, {
      data: JSON.parse(JSON.stringify(data)), // 深拷贝
      timestamp: Date.now()
    });
  }

  /**
   * 收集最终结果
   */
  private collectFinalResults(): DataSet {
    // 查找输出节点或叶子节点
    const outputNodes = this.workflow.nodes.filter(node => 
      node.type === 'output' || node.type === 'visualization'
    );

    if (outputNodes.length > 0) {
      // 返回第一个输出节点的数据
      const outputData = this.executionState.nodeData.get(outputNodes[0].id);
      return outputData || [];
    }

    // 如果没有输出节点，返回最后执行的节点数据
    const allData = Array.from(this.executionState.nodeData.values());
    return allData.length > 0 ? allData[allData.length - 1] : [];
  }

  /**
   * 生成工作流ID
   */
  private generateWorkflowId(): string {
    return `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 生成执行ID
   */
  private generateExecutionId(): string {
    return `execution_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 清理资源
   */
  dispose(): void {
    this.cancel();
    this.processors.clear();
    this.cache.clear();
    this.executionState.results.clear();
    this.executionState.nodeData.clear();
    this.executionState.errors.clear();
  }
}