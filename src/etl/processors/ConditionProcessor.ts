/**
 * 条件处理器
 */

import { BaseProcessor } from './BaseProcessor';
import { DataSet, ConditionConfig, DataRecord } from '../types';

export class ConditionProcessor extends BaseProcessor {
  private conditionConfig: ConditionConfig;

  constructor(nodeId: string, config: ConditionConfig, context: any) {
    super(nodeId, config, context);
    this.conditionConfig = config;
  }

  protected getNodeType(): string {
    return 'condition';
  }

  protected async process(): Promise<DataSet> {
    const inputData = this.getPrimaryInputData();
    this.info(`开始条件处理: filter，输入记录数: ${inputData.length}`); // Default type

    let result: DataSet;

    // Default to filter processing
    result = await this.processFilter(inputData);

    this.info(`条件处理完成，输出记录数: ${result.length}`);
    return result;
  }

  /**
   * 过滤处理
   */
  private async processFilter(data: DataSet): Promise<DataSet> {
    const filterConfig = { conditions: [] }; // Default filter config
    if (!filterConfig) {
      throw new Error('过滤配置不能为空');
    }

    const result = data.filter(record => {
      return this.evaluateConditions(record, filterConfig.conditions, 'AND'); // Default logic
    });

    this.info(`过滤完成: ${data.length} -> ${result.length}`);
    return result;
  }

  /**
   * 分支处理
   */
  private async processBranch(data: DataSet): Promise<DataSet> {
    const branchConfig = { 
      condition: null, 
      truePath: '', 
      falsePath: '', 
      trueOutput: null, 
      falseOutput: null, 
      conditions: [], 
      logic: 'AND' 
    }; // Default branch config
    if (!branchConfig) {
      throw new Error('分支配置不能为空');
    }

    const result: DataSet = [];
    let trueCount = 0;
    let falseCount = 0;

    data.forEach(record => {
      const conditionMet = this.evaluateConditions(
        record, 
        branchConfig.conditions, 
        branchConfig.logic as 'AND' | 'OR'
      );

      const branchedRecord = {
        ...record,
        _branch: conditionMet ? 'true' : 'false',
        _conditionMet: conditionMet
      };

      if (conditionMet) {
        trueCount++;
        if (branchConfig.trueOutput) {
          result.push(branchedRecord);
        }
      } else {
        falseCount++;
        if (branchConfig.falseOutput) {
          result.push(branchedRecord);
        }
      }
    });

    this.info(`分支处理完成: true=${trueCount}, false=${falseCount}`);
    return result;
  }

  /**
   * 开关处理
   */
  private async processSwitch(data: DataSet): Promise<DataSet> {
    const switchConfig = { 
      field: '', 
      cases: [], 
      defaultCase: null 
    }; // Default switch config
    if (!switchConfig) {
      throw new Error('开关配置不能为空');
    }

    const result: DataSet = [];
    const caseCounts: { [key: string]: number } = {};

    data.forEach(record => {
      const switchValue = this.getFieldValue(record, switchConfig.field);
      let matchedCase: any = null;
      let caseKey = 'default';

      // 查找匹配的case
      for (const caseItem of switchConfig.cases) {
        if (this.matchesCase(switchValue, caseItem)) {
          matchedCase = caseItem;
          caseKey = String(caseItem.value);
          break;
        }
      }

      // 如果没有匹配的case，使用默认case
      if (!matchedCase && switchConfig.defaultCase) {
        matchedCase = switchConfig.defaultCase;
        caseKey = 'default';
      }

      if (matchedCase) {
        const switchedRecord = {
          ...record,
          _switch: caseKey,
          _matchedCase: matchedCase.value
        };

        // 应用case的转换
        if (matchedCase.transform) {
          Object.entries(matchedCase.transform).forEach(([field, value]) => {
            this.setFieldValue(switchedRecord, field, value);
          });
        }

        result.push(switchedRecord);
        caseCounts[caseKey] = (caseCounts[caseKey] || 0) + 1;
      }
    });

    this.info(`开关处理完成: ${Object.entries(caseCounts).map(([k, v]) => `${k}=${v}`).join(', ')}`);
    return result;
  }

  /**
   * 验证处理
   */
  private async processValidate(data: DataSet): Promise<DataSet> {
    const validateConfig = { 
      rules: [], 
      outputValid: true, 
      outputInvalid: false, 
      strict: false 
    }; // Default validate config
    if (!validateConfig) {
      throw new Error('验证配置不能为空');
    }

    const result: DataSet = [];
    let validCount = 0;
    let invalidCount = 0;
    const errors: any[] = [];

    data.forEach((record, index) => {
      const validationResult = this.validateRecord(record, validateConfig.rules);
      
      const validatedRecord = {
        ...record,
        _valid: validationResult.isValid,
        _errors: validationResult.errors,
        _warnings: validationResult.warnings
      };

      if (validationResult.isValid) {
        validCount++;
        if (validateConfig.outputValid !== false) {
          result.push(validatedRecord);
        }
      } else {
        invalidCount++;
        errors.push({
          recordIndex: index,
          errors: validationResult.errors
        });
        
        if (validateConfig.outputInvalid) {
          result.push(validatedRecord);
        }
      }
    });

    // 如果有严格模式且存在无效记录，抛出错误
    if (validateConfig.strict && invalidCount > 0) {
      throw new Error(`验证失败: ${invalidCount} 条记录不符合规则`);
    }

    this.info(`验证完成: valid=${validCount}, invalid=${invalidCount}`);
    if (errors.length > 0) {
      this.warn('验证错误详情', errors.slice(0, 10)); // 只显示前10个错误
    }

    return result;
  }

  /**
   * 路由处理
   */
  private async processRoute(data: DataSet): Promise<DataSet> {
    const routeConfig = { 
      rules: [], 
      allowMultiple: false, 
      defaultRoute: { name: 'default', id: 'default', transform: {} }, 
      routes: [] 
    }; // Default route config
    if (!routeConfig) {
      throw new Error('路由配置不能为空');
    }

    const result: DataSet = [];
    const routeCounts: { [key: string]: number } = {};

    data.forEach(record => {
      let routedToAny = false;

      routeConfig.routes.forEach(route => {
        const conditionMet = this.evaluateConditions(
          record,
          route.conditions,
          route.logic || 'AND'
        );

        if (conditionMet) {
          const routedRecord = {
            ...record,
            _route: route.name,
            _routeId: route.id
          };

          // 应用路由转换
          if (route.transform) {
            Object.entries(route.transform).forEach(([field, value]) => {
              this.setFieldValue(routedRecord, field, value);
            });
          }

          result.push(routedRecord);
          routeCounts[route.name] = (routeCounts[route.name] || 0) + 1;
          routedToAny = true;

          // 如果不允许多路由，跳出循环
          if (!routeConfig.allowMultiple) {
            return;
          }
        }
      });

      // 如果没有匹配任何路由且有默认路由
      if (!routedToAny && routeConfig.defaultRoute) {
        const defaultRecord = {
          ...record,
          _route: routeConfig.defaultRoute.name,
          _routeId: routeConfig.defaultRoute.id
        };

        if (routeConfig.defaultRoute.transform) {
          Object.entries(routeConfig.defaultRoute.transform).forEach(([field, value]) => {
            this.setFieldValue(defaultRecord, field, value);
          });
        }

        result.push(defaultRecord);
        routeCounts[routeConfig.defaultRoute.name] = (routeCounts[routeConfig.defaultRoute.name] || 0) + 1;
      }
    });

    this.info(`路由处理完成: ${Object.entries(routeCounts).map(([k, v]) => `${k}=${v}`).join(', ')}`);
    return result;
  }

  /**
   * 评估条件组
   */
  private evaluateConditions(record: DataRecord, conditions: any[], logic: 'AND' | 'OR'): boolean {
    if (conditions.length === 0) return true;

    const results = conditions.map(condition => this.evaluateCondition(record, condition));
    
    return logic === 'AND' ? results.every(r => r) : results.some(r => r);
  }

  /**
   * 评估单个条件
   */
  private evaluateCondition(record: DataRecord, condition: any): boolean {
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
      case 'isEmpty':
        return fieldValue === '' || fieldValue === null || fieldValue === undefined;
      case 'isNotEmpty':
        return fieldValue !== '' && fieldValue !== null && fieldValue !== undefined;
      case 'between':
        if (!Array.isArray(conditionValue) || conditionValue.length !== 2) return false;
        const numValue = Number(fieldValue);
        return numValue >= Number(conditionValue[0]) && numValue <= Number(conditionValue[1]);
      case 'length':
        const length = Array.isArray(fieldValue) ? fieldValue.length : String(fieldValue).length;
        return this.evaluateCondition({ length }, { ...condition, field: 'length', operator: condition.lengthOperator || 'eq' });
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
   * 检查是否匹配case
   */
  private matchesCase(value: any, caseItem: any): boolean {
    switch (caseItem.operator || 'eq') {
      case 'eq':
        return value === caseItem.value;
      case 'in':
        return Array.isArray(caseItem.value) && caseItem.value.includes(value);
      case 'range':
        if (!Array.isArray(caseItem.value) || caseItem.value.length !== 2) return false;
        const numValue = Number(value);
        return numValue >= Number(caseItem.value[0]) && numValue <= Number(caseItem.value[1]);
      case 'regex':
        const regex = new RegExp(String(caseItem.value), 'i');
        return regex.test(String(value));
      default:
        return value === caseItem.value;
    }
  }

  /**
   * 验证记录
   */
  private validateRecord(record: DataRecord, rules: any[]): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    rules.forEach(rule => {
      const fieldValue = this.getFieldValue(record, rule.field);
      const validation = this.validateField(fieldValue, rule);
      
      if (!validation.isValid) {
        if (rule.severity === 'warning') {
          warnings.push(validation.message);
        } else {
          errors.push(validation.message);
        }
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 验证字段
   */
  private validateField(value: any, rule: any): { isValid: boolean; message: string } {
    const fieldName = rule.field;
    
    // 必填验证
    if (rule.required && (value === null || value === undefined || value === '')) {
      return {
        isValid: false,
        message: `字段 '${fieldName}' 是必填的`
      };
    }

    // 如果值为空且不是必填，跳过其他验证
    if (value === null || value === undefined || value === '') {
      return { isValid: true, message: '' };
    }

    // 类型验证
    if (rule.type) {
      const typeValid = this.validateType(value, rule.type);
      if (!typeValid.isValid) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' ${typeValid.message}`
        };
      }
    }

    // 长度验证
    if (rule.minLength !== undefined || rule.maxLength !== undefined) {
      const length = Array.isArray(value) ? value.length : String(value).length;
      
      if (rule.minLength !== undefined && length < rule.minLength) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' 长度不能少于 ${rule.minLength}`
        };
      }
      
      if (rule.maxLength !== undefined && length > rule.maxLength) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' 长度不能超过 ${rule.maxLength}`
        };
      }
    }

    // 数值范围验证
    if (rule.min !== undefined || rule.max !== undefined) {
      const numValue = Number(value);
      
      if (isNaN(numValue)) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' 必须是数字`
        };
      }
      
      if (rule.min !== undefined && numValue < rule.min) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' 不能小于 ${rule.min}`
        };
      }
      
      if (rule.max !== undefined && numValue > rule.max) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' 不能大于 ${rule.max}`
        };
      }
    }

    // 正则表达式验证
    if (rule.pattern) {
      const regex = new RegExp(rule.pattern);
      if (!regex.test(String(value))) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' 格式不正确`
        };
      }
    }

    // 枚举值验证
    if (rule.enum && !rule.enum.includes(value)) {
      return {
        isValid: false,
        message: `字段 '${fieldName}' 必须是以下值之一: ${rule.enum.join(', ')}`
      };
    }

    // 自定义验证
    if (rule.custom) {
      try {
        const customResult = rule.custom(value);
        if (customResult !== true) {
          return {
            isValid: false,
            message: typeof customResult === 'string' ? customResult : `字段 '${fieldName}' 自定义验证失败`
          };
        }
      } catch (error) {
        return {
          isValid: false,
          message: `字段 '${fieldName}' 自定义验证出错: ${error}`
        };
      }
    }

    return { isValid: true, message: '' };
  }

  /**
   * 验证类型
   */
  private validateType(value: any, expectedType: string): { isValid: boolean; message: string } {
    switch (expectedType) {
      case 'string':
        return {
          isValid: typeof value === 'string',
          message: '必须是字符串类型'
        };
      case 'number':
        return {
          isValid: typeof value === 'number' && !isNaN(value),
          message: '必须是数字类型'
        };
      case 'integer':
        return {
          isValid: typeof value === 'number' && Number.isInteger(value),
          message: '必须是整数类型'
        };
      case 'boolean':
        return {
          isValid: typeof value === 'boolean',
          message: '必须是布尔类型'
        };
      case 'date':
        return {
          isValid: value instanceof Date || !isNaN(Date.parse(value)),
          message: '必须是日期类型'
        };
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return {
          isValid: typeof value === 'string' && emailRegex.test(value),
          message: '必须是有效的邮箱地址'
        };
      case 'url':
        try {
          new URL(value);
          return { isValid: true, message: '' };
        } catch {
          return {
            isValid: false,
            message: '必须是有效的URL'
          };
        }
      case 'array':
        return {
          isValid: Array.isArray(value),
          message: '必须是数组类型'
        };
      case 'object':
        return {
          isValid: typeof value === 'object' && value !== null && !Array.isArray(value),
          message: '必须是对象类型'
        };
      default:
        return { isValid: true, message: '' };
    }
  }
}