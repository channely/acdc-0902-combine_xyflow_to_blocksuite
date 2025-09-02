/**
 * 数据转换处理器
 */

import { BaseProcessor } from './BaseProcessor';
import { DataSet, TransformConfig, FilterCondition, FieldMapping, Aggregation, SortField, DataRecord } from '../types';

export class TransformProcessor extends BaseProcessor {
  private transformConfig: TransformConfig;

  constructor(nodeId: string, config: TransformConfig, context: any) {
    super(nodeId, config, context);
    this.transformConfig = config;
  }

  protected getNodeType(): string {
    return 'transform';
  }

  protected async process(): Promise<DataSet> {
    const inputData = this.getPrimaryInputData();
    this.info(`开始数据转换: ${this.transformConfig.type}，输入记录数: ${inputData.length}`);

    let result: DataSet;

    switch (this.transformConfig.type) {
      case 'filter':
        result = await this.processFilter(inputData);
        break;
      case 'map':
        result = await this.processMap(inputData);
        break;
      case 'aggregate':
        result = await this.processAggregate(inputData);
        break;
      case 'sort':
        result = await this.processSort(inputData);
        break;
      case 'join':
        result = await this.processJoin(inputData);
        break;
      case 'group':
        result = await this.processGroup(inputData);
        break;
      case 'pivot':
        result = await this.processPivot(inputData);
        break;
      case 'custom':
        result = await this.processCustom(inputData);
        break;
      default:
        throw new Error(`不支持的转换类型: ${this.transformConfig.type}`);
    }

    this.info(`数据转换完成，输出记录数: ${result.length}`);
    return result;
  }

  /**
   * 过滤处理
   */
  private async processFilter(data: DataSet): Promise<DataSet> {
    const filterConfig = this.transformConfig.filterConfig;
    if (!filterConfig) {
      throw new Error('过滤配置不能为空');
    }

    const result = data.filter(record => {
      return this.evaluateConditions(record, filterConfig.conditions, filterConfig.logic);
    });

    this.info(`过滤完成: ${data.length} -> ${result.length}`);
    return result;
  }

  /**
   * 映射处理
   */
  private async processMap(data: DataSet): Promise<DataSet> {
    const mapConfig = this.transformConfig.mapConfig;
    if (!mapConfig) {
      throw new Error('映射配置不能为空');
    }

    const result = data.map(record => {
      const mappedRecord: DataRecord = {};
      
      // 应用字段映射
      mapConfig.mappings.forEach(mapping => {
        let value = this.getFieldValue(record, mapping.source);
        
        // 应用转换
        if (mapping.transform) {
          value = this.applyTransform(value, mapping.transform, record);
        }
        
        this.setFieldValue(mappedRecord, mapping.target, value);
      });
      
      // 如果不移除未映射字段，则保留原字段
      if (!mapConfig.removeUnmapped) {
        Object.keys(record).forEach(key => {
          if (!mapConfig.mappings.some(m => m.source === key)) {
            mappedRecord[key] = record[key];
          }
        });
      }
      
      return mappedRecord;
    });

    this.info(`映射完成: ${mapConfig.mappings.length} 个字段映射`);
    return result;
  }

  /**
   * 聚合处理
   */
  private async processAggregate(data: DataSet): Promise<DataSet> {
    const aggregateConfig = this.transformConfig.aggregateConfig;
    if (!aggregateConfig) {
      throw new Error('聚合配置不能为空');
    }

    // 按分组字段分组
    const groups = this.groupBy(data, aggregateConfig.groupBy);
    
    const result: DataSet = [];
    
    for (const [groupKey, groupData] of groups.entries()) {
      const aggregatedRecord: DataRecord = {};
      
      // 添加分组字段
      const groupKeyParts = groupKey.split('|');
      aggregateConfig.groupBy.forEach((field, index) => {
        aggregatedRecord[field] = groupKeyParts[index];
      });
      
      // 计算聚合值
      aggregateConfig.aggregations.forEach(agg => {
        const aggValue = this.calculateAggregation(groupData, agg);
        const fieldName = agg.alias || `${agg.function}_${agg.field}`;
        aggregatedRecord[fieldName] = aggValue;
      });
      
      result.push(aggregatedRecord);
    }

    this.info(`聚合完成: ${groups.size} 个分组`);
    return result;
  }

  /**
   * 排序处理
   */
  private async processSort(data: DataSet): Promise<DataSet> {
    const sortConfig = this.transformConfig.sortConfig;
    if (!sortConfig) {
      throw new Error('排序配置不能为空');
    }

    const result = [...data].sort((a, b) => {
      for (const sortField of sortConfig.fields) {
        const aValue = this.getFieldValue(a, sortField.field);
        const bValue = this.getFieldValue(b, sortField.field);
        
        let comparison = this.compareValues(aValue, bValue, sortField.nullsFirst);
        
        if (sortField.direction === 'desc') {
          comparison = -comparison;
        }
        
        if (comparison !== 0) {
          return comparison;
        }
      }
      return 0;
    });

    this.info(`排序完成: ${sortConfig.fields.length} 个排序字段`);
    return result;
  }

  /**
   * 连接处理
   */
  private async processJoin(data: DataSet): Promise<DataSet> {
    const joinConfig = this.transformConfig.joinConfig;
    if (!joinConfig) {
      throw new Error('连接配置不能为空');
    }

    const rightData = this.getSecondaryInputData();
    if (!rightData || rightData.length === 0) {
      throw new Error('右侧数据源为空');
    }

    // 创建右侧数据的索引
    const rightIndex = new Map<any, DataRecord[]>();
    rightData.forEach(record => {
      const key = this.getFieldValue(record, joinConfig.rightKey);
      if (!rightIndex.has(key)) {
        rightIndex.set(key, []);
      }
      rightIndex.get(key)!.push(record);
    });

    const result: DataSet = [];

    data.forEach(leftRecord => {
      const leftKey = this.getFieldValue(leftRecord, joinConfig.leftKey);
      const rightRecords = rightIndex.get(leftKey) || [];

      if (rightRecords.length > 0) {
        // 有匹配的记录
        rightRecords.forEach(rightRecord => {
          result.push({ ...leftRecord, ...rightRecord });
        });
      } else if (joinConfig.type === 'left' || joinConfig.type === 'full') {
        // 左连接或全连接，保留左侧记录
        result.push(leftRecord);
      }
    });

    // 全连接：添加右侧未匹配的记录
    if (joinConfig.type === 'full') {
      const leftKeys = new Set(data.map(r => this.getFieldValue(r, joinConfig.leftKey)));
      rightData.forEach(rightRecord => {
        const rightKey = this.getFieldValue(rightRecord, joinConfig.rightKey);
        if (!leftKeys.has(rightKey)) {
          result.push(rightRecord);
        }
      });
    }

    this.info(`连接完成: ${joinConfig.type} join, 结果记录数: ${result.length}`);
    return result;
  }

  /**
   * 分组处理
   */
  private async processGroup(data: DataSet): Promise<DataSet> {
    const groupConfig = this.transformConfig.groupConfig;
    if (!groupConfig) {
      throw new Error('分组配置不能为空');
    }

    const groups = this.groupBy(data, groupConfig.groupBy);
    const result: DataSet = [];

    for (const [groupKey, groupData] of groups.entries()) {
      const groupRecord: DataRecord = {
        group_key: groupKey,
        group_size: groupData.length,
        group_data: groupData
      };

      // 添加分组字段
      const groupKeyParts = groupKey.split('|');
      groupConfig.groupBy.forEach((field, index) => {
        groupRecord[field] = groupKeyParts[index];
      });

      // 如果有聚合配置，计算聚合值
      if (groupConfig.aggregations) {
        groupConfig.aggregations.forEach(agg => {
          const aggValue = this.calculateAggregation(groupData, agg);
          const fieldName = agg.alias || `${agg.function}_${agg.field}`;
          groupRecord[fieldName] = aggValue;
        });
      }

      result.push(groupRecord);
    }

    this.info(`分组完成: ${groups.size} 个分组`);
    return result;
  }

  /**
   * 透视处理
   */
  private async processPivot(data: DataSet): Promise<DataSet> {
    const pivotConfig = this.transformConfig.pivotConfig;
    if (!pivotConfig) {
      throw new Error('透视配置不能为空');
    }

    // 获取所有唯一的列值
    const columnValues = new Set<string>();
    data.forEach(record => {
      const colValue = String(this.getFieldValue(record, pivotConfig.columns));
      columnValues.add(colValue);
    });

    // 按索引字段分组
    const groups = this.groupBy(data, pivotConfig.index);
    const result: DataSet = [];

    for (const [groupKey, groupData] of groups.entries()) {
      const pivotRecord: DataRecord = {};

      // 添加索引字段
      const groupKeyParts = groupKey.split('|');
      pivotConfig.index.forEach((field, index) => {
        pivotRecord[field] = groupKeyParts[index];
      });

      // 为每个列值创建字段
      columnValues.forEach(colValue => {
        const matchingRecords = groupData.filter(record => {
          return String(this.getFieldValue(record, pivotConfig.columns)) === colValue;
        });

        if (matchingRecords.length > 0) {
          // 计算聚合值
          const values = matchingRecords.map(record => 
            this.getFieldValue(record, pivotConfig.values[0])
          ).filter(v => v !== null && v !== undefined);

          let aggValue: any;
          switch (pivotConfig.aggFunc || 'sum') {
            case 'sum':
              aggValue = values.reduce((sum, val) => sum + Number(val), 0);
              break;
            case 'count':
              aggValue = values.length;
              break;
            case 'avg':
              aggValue = values.reduce((sum, val) => sum + Number(val), 0) / values.length;
              break;
            case 'min':
              aggValue = Math.min(...values.map(v => Number(v)));
              break;
            case 'max':
              aggValue = Math.max(...values.map(v => Number(v)));
              break;
            default:
              aggValue = values[0];
          }

          pivotRecord[colValue] = aggValue;
        } else {
          pivotRecord[colValue] = null;
        }
      });

      result.push(pivotRecord);
    }

    this.info(`透视完成: ${columnValues.size} 个列值`);
    return result;
  }

  /**
   * 自定义处理
   */
  private async processCustom(data: DataSet): Promise<DataSet> {
    const customConfig = this.transformConfig.customConfig;
    if (!customConfig) {
      throw new Error('自定义配置不能为空');
    }

    try {
      // 创建安全的执行环境
      const context = {
        data,
        console: {
          log: (msg: any) => this.info('Custom script log:', msg),
          warn: (msg: any) => this.warn('Custom script warning:', msg),
          error: (msg: any) => this.error('Custom script error:', msg)
        },
        Math,
        Date,
        JSON,
        // 提供一些实用函数
        utils: {
          groupBy: (arr: any[], key: string) => this.groupBy(arr, [key]),
          sum: (arr: number[]) => arr.reduce((a, b) => a + b, 0),
          avg: (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length,
          min: (arr: number[]) => Math.min(...arr),
          max: (arr: number[]) => Math.max(...arr)
        }
      };

      // 执行自定义代码
      const func = new Function('context', `
        const { data, console, Math, Date, JSON, utils } = context;
        ${customConfig.code}
      `);

      const result = func(context);
      
      if (!Array.isArray(result)) {
        throw new Error('自定义脚本必须返回数组');
      }

      this.info(`自定义处理完成`);
      return result;
      
    } catch (error) {
      this.error('自定义脚本执行失败', error);
      throw error;
    }
  }

  /**
   * 评估条件
   */
  private evaluateConditions(record: DataRecord, conditions: FilterCondition[], logic: 'AND' | 'OR'): boolean {
    if (conditions.length === 0) return true;

    const results = conditions.map(condition => this.evaluateCondition(record, condition));
    
    return logic === 'AND' ? results.every(r => r) : results.some(r => r);
  }

  /**
   * 评估单个条件
   */
  private evaluateCondition(record: DataRecord, condition: FilterCondition): boolean {
    const fieldValue = this.getFieldValue(record, condition.field);
    const conditionValue = condition.value;

    switch (condition.operator) {
      case 'eq':
        return this.compareEqual(fieldValue, conditionValue, condition.caseSensitive);
      case 'ne':
        return !this.compareEqual(fieldValue, conditionValue, condition.caseSensitive);
      case 'gt':
        return Number(fieldValue) > Number(conditionValue);
      case 'gte':
        return Number(fieldValue) >= Number(conditionValue);
      case 'lt':
        return Number(fieldValue) < Number(conditionValue);
      case 'lte':
        return Number(fieldValue) <= Number(conditionValue);
      case 'in':
        return Array.isArray(conditionValue) && conditionValue.includes(fieldValue);
      case 'nin':
        return Array.isArray(conditionValue) && !conditionValue.includes(fieldValue);
      case 'contains':
        return String(fieldValue).toLowerCase().includes(String(conditionValue).toLowerCase());
      case 'startsWith':
        return String(fieldValue).toLowerCase().startsWith(String(conditionValue).toLowerCase());
      case 'endsWith':
        return String(fieldValue).toLowerCase().endsWith(String(conditionValue).toLowerCase());
      case 'regex':
        const regex = new RegExp(String(conditionValue), condition.caseSensitive ? 'g' : 'gi');
        return regex.test(String(fieldValue));
      case 'isNull':
        return fieldValue === null || fieldValue === undefined;
      case 'isNotNull':
        return fieldValue !== null && fieldValue !== undefined;
      default:
        return false;
    }
  }

  /**
   * 比较相等
   */
  private compareEqual(a: any, b: any, caseSensitive?: boolean): boolean {
    if (a === b) return true;
    
    if (typeof a === 'string' && typeof b === 'string') {
      return caseSensitive ? a === b : a.toLowerCase() === b.toLowerCase();
    }
    
    return false;
  }

  /**
   * 应用字段转换
   */
  private applyTransform(value: any, transform: any, record: DataRecord): any {
    switch (transform.type) {
      case 'cast':
        return this.convertValue(value, transform.config.targetType);
      case 'format':
        return this.formatValue(value, transform.config);
      case 'calculate':
        return this.calculateValue(value, transform.config, record);
      case 'lookup':
        return this.lookupValue(value, transform.config);
      default:
        return value;
    }
  }

  /**
   * 格式化值
   */
  private formatValue(value: any, config: any): any {
    if (value instanceof Date) {
      return value.toISOString().split('T')[0]; // 简单的日期格式化
    }
    
    if (typeof value === 'number' && config.decimals !== undefined) {
      return Number(value.toFixed(config.decimals));
    }
    
    return value;
  }

  /**
   * 计算值
   */
  private calculateValue(value: any, config: any, record: DataRecord): any {
    // 简单的表达式计算
    try {
      const expression = config.expression.replace(/\{(\w+)\}/g, (match: string, field: string) => {
        return String(this.getFieldValue(record, field) || 0);
      });
      
      return eval(expression);
    } catch (error) {
      this.warn('计算表达式失败', { expression: config.expression, error });
      return value;
    }
  }

  /**
   * 查找值
   */
  private lookupValue(value: any, config: any): any {
    const lookupTable = config.lookupTable || {};
    return lookupTable[value] || config.defaultValue || value;
  }

  /**
   * 按字段分组
   */
  private groupBy(data: DataSet, fields: string[]): Map<string, DataSet> {
    const groups = new Map<string, DataSet>();
    
    data.forEach(record => {
      const key = fields.map(field => String(this.getFieldValue(record, field) || '')).join('|');
      
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      
      groups.get(key)!.push(record);
    });
    
    return groups;
  }

  /**
   * 计算聚合值
   */
  private calculateAggregation(data: DataSet, aggregation: Aggregation): any {
    const values = data.map(record => this.getFieldValue(record, aggregation.field))
                      .filter(v => v !== null && v !== undefined);
    
    if (values.length === 0) return null;
    
    switch (aggregation.function) {
      case 'sum':
        return values.reduce((sum, val) => sum + Number(val), 0);
      case 'count':
        return values.length;
      case 'avg':
        return values.reduce((sum, val) => sum + Number(val), 0) / values.length;
      case 'min':
        return Math.min(...values.map(v => Number(v)));
      case 'max':
        return Math.max(...values.map(v => Number(v)));
      case 'first':
        return values[0];
      case 'last':
        return values[values.length - 1];
      case 'distinct':
        return [...new Set(values)].length;
      default:
        return null;
    }
  }

  /**
   * 比较值
   */
  private compareValues(a: any, b: any, nullsFirst?: boolean): number {
    // 处理null值
    if (a === null || a === undefined) {
      if (b === null || b === undefined) return 0;
      return nullsFirst ? -1 : 1;
    }
    
    if (b === null || b === undefined) {
      return nullsFirst ? 1 : -1;
    }
    
    // 数字比较
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b;
    }
    
    // 日期比较
    if (a instanceof Date && b instanceof Date) {
      return a.getTime() - b.getTime();
    }
    
    // 字符串比较
    return String(a).localeCompare(String(b));
  }
}