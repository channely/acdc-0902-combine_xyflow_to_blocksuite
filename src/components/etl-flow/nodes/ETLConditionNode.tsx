import React, { memo, useState, useCallback } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Settings, Play, Filter } from 'lucide-react';
import { ETLNodeData } from '../types';

// 条件操作符类型
type ConditionOperator = 'equals' | 'notEquals' | 'contains' | 'notContains' | 'startsWith' | 'endsWith' |
  'greaterThan' | 'lessThan' | 'greaterThanOrEqual' | 'lessThanOrEqual' |
  'isNull' | 'isNotNull' | 'in' | 'notIn' | 'regex';

// 逻辑操作符类型
type LogicalOperator = 'and' | 'or';

// 数据类型
type DataType = 'string' | 'number' | 'boolean' | 'date';

// 单个条件接口
interface Condition {
  id: string;
  field: string;
  operator: ConditionOperator;
  value: any;
  dataType: DataType;
}

// 条件组接口
interface ConditionGroup {
  id: string;
  conditions: Condition[];
  logicalOperator: LogicalOperator;
}

// 条件节点配置接口
interface ConditionConfig {
  name: string;
  description?: string;
  conditionGroups: ConditionGroup[];
  groupLogicalOperator: LogicalOperator;
  parameters: {
    nullHandling: 'skip' | 'include' | 'error';
    caseSensitive: boolean;
  };
}

// 条件节点数据接口
interface ETLConditionNodeData extends ETLNodeData {
  config: ConditionConfig;
}

// 操作符选项
const operatorOptions: Record<ConditionOperator, string> = {
  equals: '等于',
  notEquals: '不等于',
  contains: '包含',
  notContains: '不包含',
  startsWith: '开始于',
  endsWith: '结束于',
  greaterThan: '大于',
  lessThan: '小于',
  greaterThanOrEqual: '大于等于',
  lessThanOrEqual: '小于等于',
  isNull: '为空',
  isNotNull: '不为空',
  in: '在列表中',
  notIn: '不在列表中',
  regex: '正则匹配'
};

/**
 * ETL条件节点组件
 * 用于数据过滤和条件判断
 */
export const ETLConditionNode = memo<{ data: ETLConditionNodeData; selected: boolean }>(({ data, selected }) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [localConfig, setLocalConfig] = useState<ConditionConfig>(data.config);

  // 获取状态颜色
  const getStatusColor = () => {
    switch (data.status) {
      case 'success': return 'border-green-500';
      case 'error': return 'border-red-500';
      case 'loading': return 'border-yellow-500';
      default: return 'border-gray-300';
    }
  };

  // 获取状态图标
  const getStatusIcon = () => {
    switch (data.status) {
      case 'success': return <div className="w-2 h-2 bg-green-500 rounded-full" />;
      case 'error': return <div className="w-2 h-2 bg-red-500 rounded-full" />;
      case 'loading': return <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />;
      default: return <Filter className="w-4 h-4 text-purple-500" />;
    }
  };

  // 执行节点
  const handleExecute = useCallback(() => {
    if (data.onExecute) {
      data.onExecute(data.id, localConfig);
    }
  }, [data, localConfig]);

  // 保存配置
  const handleConfigSave = useCallback(() => {
    if (data.onConfigChange) {
      data.onConfigChange(data.id, localConfig);
    }
    setIsConfigOpen(false);
  }, [data, localConfig]);

  // 添加条件
  const addCondition = useCallback((groupId: string) => {
    const newCondition: Condition = {
      id: `condition_${Date.now()}`,
      field: '',
      operator: 'equals',
      value: '',
      dataType: 'string'
    };

    setLocalConfig(prev => ({
      ...prev,
      conditionGroups: prev.conditionGroups.map(group =>
        group.id === groupId
          ? { ...group, conditions: [...group.conditions, newCondition] }
          : group
      )
    }));
  }, []);

  // 删除条件
  const removeCondition = useCallback((groupId: string, conditionId: string) => {
    setLocalConfig(prev => ({
      ...prev,
      conditionGroups: prev.conditionGroups.map(group =>
        group.id === groupId
          ? { ...group, conditions: group.conditions.filter(c => c.id !== conditionId) }
          : group
      )
    }));
  }, []);

  // 更新条件
  const updateCondition = useCallback((groupId: string, conditionId: string, updates: Partial<Condition>) => {
    setLocalConfig(prev => ({
      ...prev,
      conditionGroups: prev.conditionGroups.map(group =>
        group.id === groupId
          ? {
              ...group,
              conditions: group.conditions.map(condition =>
                condition.id === conditionId ? { ...condition, ...updates } : condition
              )
            }
          : group
      )
    }));
  }, []);

  // 添加条件组
  const addConditionGroup = useCallback(() => {
    const newGroup: ConditionGroup = {
      id: `group_${Date.now()}`,
      conditions: [{
        id: `condition_${Date.now()}`,
        field: '',
        operator: 'equals',
        value: '',
        dataType: 'string'
      }],
      logicalOperator: 'and'
    };

    setLocalConfig(prev => ({
      ...prev,
      conditionGroups: [...prev.conditionGroups, newGroup]
    }));
  }, []);

  // 删除条件组
  const removeConditionGroup = useCallback((groupId: string) => {
    setLocalConfig(prev => ({
      ...prev,
      conditionGroups: prev.conditionGroups.filter(group => group.id !== groupId)
    }));
  }, []);

  // 更新条件组
  const updateConditionGroup = useCallback((groupId: string, updates: Partial<ConditionGroup>) => {
    setLocalConfig(prev => ({
      ...prev,
      conditionGroups: prev.conditionGroups.map(group =>
        group.id === groupId ? { ...group, ...updates } : group
      )
    }));
  }, []);

  // 渲染条件统计
  const renderConditionSummary = () => {
    const groupCount = localConfig.conditionGroups.length;
    const totalConditions = localConfig.conditionGroups.reduce((sum, group) => sum + group.conditions.length, 0);
    
    if (groupCount === 0) {
      return (
        <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded-full">
          无条件
        </span>
      );
    }

    return (
      <span className="px-2 py-1 text-xs bg-purple-100 text-purple-800 rounded-full">
        {groupCount} 组 / {totalConditions} 条件
      </span>
    );
  };

  return (
    <div className={`relative bg-white border-2 rounded-lg p-4 min-w-[200px] ${getStatusColor()} ${selected ? 'ring-2 ring-blue-500' : ''}`}>
      {/* 输入连接点 */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="w-3 h-3 bg-purple-500 border-2 border-white"
      />
      
      {/* 输出连接点 */}
      <Handle
        type="source"
        position={Position.Right}
        id="output"
        className="w-3 h-3 bg-purple-500 border-2 border-white"
      />
      
      {/* 节点头部 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          {getStatusIcon()}
          <span className="font-medium text-sm text-gray-800">
            {data.config.name || '条件过滤'}
          </span>
        </div>
        <div className="flex items-center space-x-1">
          {!data.readOnly && (
            <button
              onClick={() => setIsConfigOpen(!isConfigOpen)}
              className="p-1 hover:bg-gray-100 rounded"
              title="配置"
            >
              <Settings className="w-4 h-4 text-gray-500" />
            </button>
          )}
          {!data.readOnly && (
            <button
              onClick={handleExecute}
              className="p-1 hover:bg-gray-100 rounded"
              title="执行"
              disabled={data.status === 'loading'}
            >
              <Play className="w-4 h-4 text-gray-500" />
            </button>
          )}
        </div>
      </div>
      
      {/* 条件统计 */}
      <div className="mb-2">
        {renderConditionSummary()}
      </div>
      
      {/* 描述 */}
      {data.config.description && (
        <div className="text-xs text-gray-600 mb-2">
          {data.config.description}
        </div>
      )}
      
      {/* 执行信息 */}
      {data.executionData.recordCount !== undefined && (
        <div className="text-xs text-gray-500">
          记录数: {data.executionData.recordCount}
        </div>
      )}
      
      {data.executionData.lastExecuted && (
        <div className="text-xs text-gray-500">
          最后执行: {new Date(data.executionData.lastExecuted).toLocaleString()}
        </div>
      )}
      
      {data.executionData.errorMessage && (
        <div className="text-xs text-red-600 mt-1">
          错误: {data.executionData.errorMessage}
        </div>
      )}
    </div>
  );
});

ETLConditionNode.displayName = 'ETLConditionNode';