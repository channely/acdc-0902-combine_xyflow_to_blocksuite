/**
 * ETL数据处理器基类
 */

import { DataSet, ExecutionResult, NodeExecutionContext, ExecutionStatus } from '../types';

export abstract class BaseProcessor {
  protected nodeId: string;
  protected config: any;
  protected context: NodeExecutionContext;

  constructor(nodeId: string, config: any, context: NodeExecutionContext) {
    this.nodeId = nodeId;
    this.config = config;
    this.context = context;
  }

  /**
   * 执行数据处理
   */
  async execute(): Promise<ExecutionResult> {
    const startTime = Date.now();
    
    try {
      this.context.logger.info(`开始执行节点: ${this.nodeId}`);
      
      // 验证输入数据
      await this.validateInput();
      
      // 处理数据
      const outputData = await this.process();
      
      // 验证输出数据
      await this.validateOutput(outputData);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      const result: ExecutionResult = {
        status: 'completed',
        startTime,
        endTime,
        duration,
        recordsProcessed: this.getTotalRecords(this.context.inputData),
        recordsOutput: this.getTotalRecords([outputData]),
        metadata: {
          nodeId: this.nodeId,
          nodeType: this.getNodeType(),
          outputData
        }
      };
      
      this.context.logger.info(`节点执行完成: ${this.nodeId}`, {
        duration,
        recordsProcessed: result.recordsProcessed,
        recordsOutput: result.recordsOutput
      });
      
      return result;
      
    } catch (error) {
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      this.context.logger.error(`节点执行失败: ${this.nodeId}`, error);
      
      return {
        status: 'failed',
        startTime,
        endTime,
        duration,
        error: error instanceof Error ? error.message : String(error),
        metadata: {
          nodeId: this.nodeId,
          nodeType: this.getNodeType()
        }
      };
    }
  }

  /**
   * 抽象方法：处理数据
   */
  protected abstract process(): Promise<DataSet>;

  /**
   * 抽象方法：获取节点类型
   */
  protected abstract getNodeType(): string;

  /**
   * 验证输入数据
   */
  protected async validateInput(): Promise<void> {
    if (!this.context.inputData || this.context.inputData.length === 0) {
      throw new Error('输入数据为空');
    }
  }

  /**
   * 验证输出数据
   */
  protected async validateOutput(outputData: DataSet): Promise<void> {
    if (!Array.isArray(outputData)) {
      throw new Error('输出数据必须是数组');
    }
  }

  /**
   * 获取总记录数
   */
  protected getTotalRecords(dataSets: DataSet[]): number {
    return dataSets.reduce((total, dataSet) => total + (dataSet?.length || 0), 0);
  }

  /**
   * 合并输入数据
   */
  protected mergeInputData(): DataSet {
    return this.context.inputData.reduce((merged, dataSet) => {
      return merged.concat(dataSet || []);
    }, [] as DataSet);
  }

  /**
   * 获取主要输入数据（第一个输入）
   */
  protected getPrimaryInputData(): DataSet {
    return this.context.inputData[0] || [];
  }

  /**
   * 获取次要输入数据（第二个输入）
   */
  protected getSecondaryInputData(): DataSet {
    return this.context.inputData[1] || [];
  }

  /**
   * 记录警告
   */
  protected warn(message: string, data?: any): void {
    this.context.logger.warn(message, data);
  }

  /**
   * 记录信息
   */
  protected info(message: string, data?: any): void {
    this.context.logger.info(message, data);
  }

  /**
   * 记录错误
   */
  protected error(message: string, error?: any): void {
    this.context.logger.error(message, error);
  }

  /**
   * 获取配置值
   */
  protected getConfig<T>(key: string, defaultValue?: T): T {
    return this.config[key] ?? defaultValue;
  }

  /**
   * 检查是否取消执行
   */
  protected checkCancellation(): void {
    // 这里可以实现取消逻辑
    // 例如检查context中的cancellation token
  }

  /**
   * 创建进度报告
   */
  protected reportProgress(processed: number, total: number): void {
    const percentage = Math.round((processed / total) * 100);
    this.info(`处理进度: ${processed}/${total} (${percentage}%)`);
  }

  /**
   * 数据类型转换
   */
  protected convertValue(value: any, targetType: string): any {
    if (value === null || value === undefined) {
      return value;
    }

    switch (targetType) {
      case 'string':
        return String(value);
      case 'number':
        const num = Number(value);
        return isNaN(num) ? null : num;
      case 'boolean':
        if (typeof value === 'boolean') return value;
        if (typeof value === 'string') {
          const lower = value.toLowerCase();
          return lower === 'true' || lower === '1' || lower === 'yes';
        }
        return Boolean(value);
      case 'date':
        if (value instanceof Date) return value;
        const date = new Date(value);
        return isNaN(date.getTime()) ? null : date;
      default:
        return value;
    }
  }

  /**
   * 深拷贝数据
   */
  protected deepClone<T>(obj: T): T {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }
    
    if (obj instanceof Date) {
      return new Date(obj.getTime()) as any;
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.deepClone(item)) as any;
    }
    
    const cloned = {} as T;
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        cloned[key] = this.deepClone(obj[key]);
      }
    }
    
    return cloned;
  }

  /**
   * 获取字段值（支持嵌套路径）
   */
  protected getFieldValue(record: any, fieldPath: string): any {
    if (!fieldPath) return undefined;
    
    const parts = fieldPath.split('.');
    let value = record;
    
    for (const part of parts) {
      if (value === null || value === undefined) {
        return undefined;
      }
      value = value[part];
    }
    
    return value;
  }

  /**
   * 设置字段值（支持嵌套路径）
   */
  protected setFieldValue(record: any, fieldPath: string, value: any): void {
    if (!fieldPath) return;
    
    const parts = fieldPath.split('.');
    let current = record;
    
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!(part in current) || typeof current[part] !== 'object') {
        current[part] = {};
      }
      current = current[part];
    }
    
    current[parts[parts.length - 1]] = value;
  }
}