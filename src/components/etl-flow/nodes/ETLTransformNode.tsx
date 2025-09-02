import React, { useState, useCallback, memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Shuffle, Settings, Play, AlertCircle, CheckCircle, Filter, ArrowUpDown } from 'lucide-react';

// 转换操作类型
export type TransformType = 'filter' | 'map' | 'aggregate' | 'sort' | 'join' | 'group' | 'pivot' | 'custom';

// 转换配置接口
interface TransformConfig {
  name: string;
  description: string;
  transformType: TransformType;
  parameters: {
    // 过滤相关
    filterCondition?: string;
    filterColumns?: string[];
    
    // 映射相关
    mappingRules?: Array<{
      sourceColumn: string;
      targetColumn: string;
      expression?: string;
    }>;
    
    // 聚合相关
    groupByColumns?: string[];
    aggregations?: Array<{
      column: string;
      function: 'sum' | 'avg' | 'count' | 'min' | 'max' | 'first' | 'last';
      alias?: string;
    }>;
    
    // 排序相关
    sortColumns?: Array<{
      column: string;
      direction: 'asc' | 'desc';
    }>;
    
    // 连接相关
    joinType?: 'inner' | 'left' | 'right' | 'full';
    joinCondition?: string;
    
    // 分组相关
    groupColumns?: string[];
    
    // 透视相关
    pivotColumn?: string;
    valueColumn?: string;
    indexColumns?: string[];
    
    // 自定义代码
    customCode?: string;
    customLanguage?: 'javascript' | 'python' | 'sql';
  };
}

// 节点数据接口
interface ETLTransformNodeData {
  config: TransformConfig;
  status: 'idle' | 'loading' | 'success' | 'error';
  executionData: {
    lastExecuted?: string;
    inputRecordCount?: number;
    outputRecordCount?: number;
    errorMessage?: string;
    preview?: any[];
    transformationTime?: number;
  };
  onExecute?: () => void;
  readOnly?: boolean;
}

/**
 * ETL转换节点组件
 */
export const ETLTransformNode: React.FC<NodeProps<ETLTransformNodeData>> = memo(({ data, selected }) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [localConfig, setLocalConfig] = useState<TransformConfig>(data.config);

  // 获取状态图标
  const getStatusIcon = () => {
    switch (data.status) {
      case 'loading':
        return <div className="animate-spin w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full" />;
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Shuffle className="w-4 h-4 text-gray-500" />;
    }
  };

  // 获取状态颜色
  const getStatusColor = () => {
    switch (data.status) {
      case 'loading':
        return 'border-blue-500 bg-blue-50';
      case 'success':
        return 'border-green-500 bg-green-50';
      case 'error':
        return 'border-red-500 bg-red-50';
      default:
        return 'border-gray-300 bg-white';
    }
  };

  // 获取转换类型图标
  const getTransformIcon = () => {
    switch (data.config.transformType) {
      case 'filter':
        return <Filter className="w-4 h-4" />;
      case 'sort':
        return <ArrowUpDown className="w-4 h-4" />;
      default:
        return <Shuffle className="w-4 h-4" />;
    }
  };

  // 处理配置保存
  const handleConfigSave = useCallback(() => {
    // 这里应该触发配置更新到Yjs文档
    setIsConfigOpen(false);
  }, [localConfig]);

  // 处理执行
  const handleExecute = useCallback(() => {
    if (data.onExecute && !data.readOnly) {
      data.onExecute();
    }
  }, [data]);

  // 渲染转换类型标签
  const renderTransformTypeLabel = () => {
    const typeLabels = {
      filter: '过滤',
      map: '映射',
      aggregate: '聚合',
      sort: '排序',
      join: '连接',
      group: '分组',
      pivot: '透视',
      custom: '自定义'
    };
    
    return (
      <span className="px-2 py-1 text-xs bg-purple-100 text-purple-800 rounded-full flex items-center space-x-1">
        {getTransformIcon()}
        <span>{typeLabels[data.config.transformType] || '未知'}</span>
      </span>
    );
  };

  // 渲染配置面板
  const renderConfigPanel = () => {
    if (!isConfigOpen) return null;

    return (
      <div className="absolute top-full left-0 mt-2 w-96 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-4 max-h-96 overflow-y-auto">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              节点名称
            </label>
            <input
              type="text"
              value={localConfig.name}
              onChange={(e) => setLocalConfig(prev => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              disabled={data.readOnly}
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              描述
            </label>
            <textarea
              value={localConfig.description}
              onChange={(e) => setLocalConfig(prev => ({ ...prev, description: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm h-20 resize-none"
              disabled={data.readOnly}
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              转换类型
            </label>
            <select
              value={localConfig.transformType}
              onChange={(e) => setLocalConfig(prev => ({ 
                ...prev, 
                transformType: e.target.value as TransformType,
                parameters: {} // 重置参数
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              disabled={data.readOnly}
            >
              <option value="filter">过滤</option>
              <option value="map">映射</option>
              <option value="aggregate">聚合</option>
              <option value="sort">排序</option>
              <option value="join">连接</option>
              <option value="group">分组</option>
              <option value="pivot">透视</option>
              <option value="custom">自定义</option>
            </select>
          </div>
          
          {/* 根据转换类型渲染不同的配置项 */}
          {localConfig.transformType === 'filter' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                过滤条件
              </label>
              <textarea
                value={localConfig.parameters.filterCondition || ''}
                onChange={(e) => setLocalConfig(prev => ({
                  ...prev,
                  parameters: { ...prev.parameters, filterCondition: e.target.value }
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm h-20 resize-none"
                placeholder="例如: age > 18 AND status = 'active'"
                disabled={data.readOnly}
              />
            </div>
          )}
          
          {localConfig.transformType === 'map' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                映射规则
              </label>
              <div className="space-y-2">
                {(localConfig.parameters.mappingRules || []).map((rule, index) => (
                  <div key={index} className="flex space-x-2">
                    <input
                      type="text"
                      value={rule.sourceColumn}
                      onChange={(e) => {
                        const newRules = [...(localConfig.parameters.mappingRules || [])];
                        newRules[index] = { ...rule, sourceColumn: e.target.value };
                        setLocalConfig(prev => ({
                          ...prev,
                          parameters: { ...prev.parameters, mappingRules: newRules }
                        }));
                      }}
                      placeholder="源列"
                      className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                      disabled={data.readOnly}
                    />
                    <span className="self-center text-gray-500">→</span>
                    <input
                      type="text"
                      value={rule.targetColumn}
                      onChange={(e) => {
                        const newRules = [...(localConfig.parameters.mappingRules || [])];
                        newRules[index] = { ...rule, targetColumn: e.target.value };
                        setLocalConfig(prev => ({
                          ...prev,
                          parameters: { ...prev.parameters, mappingRules: newRules }
                        }));
                      }}
                      placeholder="目标列"
                      className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                      disabled={data.readOnly}
                    />
                  </div>
                ))}
                {!data.readOnly && (
                  <button
                    onClick={() => {
                      const newRules = [...(localConfig.parameters.mappingRules || []), 
                        { sourceColumn: '', targetColumn: '' }];
                      setLocalConfig(prev => ({
                        ...prev,
                        parameters: { ...prev.parameters, mappingRules: newRules }
                      }));
                    }}
                    className="text-sm text-blue-500 hover:text-blue-700"
                  >
                    + 添加映射规则
                  </button>
                )}
              </div>
            </div>
          )}
          
          {localConfig.transformType === 'aggregate' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  分组列
                </label>
                <input
                  type="text"
                  value={(localConfig.parameters.groupByColumns || []).join(', ')}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { 
                      ...prev.parameters, 
                      groupByColumns: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                    }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="列名1, 列名2"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  聚合函数
                </label>
                <div className="space-y-2">
                  {(localConfig.parameters.aggregations || []).map((agg, index) => (
                    <div key={index} className="flex space-x-2">
                      <input
                        type="text"
                        value={agg.column}
                        onChange={(e) => {
                          const newAggs = [...(localConfig.parameters.aggregations || [])];
                          newAggs[index] = { ...agg, column: e.target.value };
                          setLocalConfig(prev => ({
                            ...prev,
                            parameters: { ...prev.parameters, aggregations: newAggs }
                          }));
                        }}
                        placeholder="列名"
                        className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                        disabled={data.readOnly}
                      />
                      <select
                        value={agg.function}
                        onChange={(e) => {
                          const newAggs = [...(localConfig.parameters.aggregations || [])];
                          newAggs[index] = { ...agg, function: e.target.value as any };
                          setLocalConfig(prev => ({
                            ...prev,
                            parameters: { ...prev.parameters, aggregations: newAggs }
                          }));
                        }}
                        className="px-2 py-1 border border-gray-300 rounded text-sm"
                        disabled={data.readOnly}
                      >
                        <option value="sum">求和</option>
                        <option value="avg">平均</option>
                        <option value="count">计数</option>
                        <option value="min">最小</option>
                        <option value="max">最大</option>
                        <option value="first">首个</option>
                        <option value="last">最后</option>
                      </select>
                    </div>
                  ))}
                  {!data.readOnly && (
                    <button
                      onClick={() => {
                        const newAggs = [...(localConfig.parameters.aggregations || []), 
                          { column: '', function: 'sum' as const }];
                        setLocalConfig(prev => ({
                          ...prev,
                          parameters: { ...prev.parameters, aggregations: newAggs }
                        }));
                      }}
                      className="text-sm text-blue-500 hover:text-blue-700"
                    >
                      + 添加聚合函数
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
          
          {localConfig.transformType === 'sort' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                排序列
              </label>
              <div className="space-y-2">
                {(localConfig.parameters.sortColumns || []).map((sort, index) => (
                  <div key={index} className="flex space-x-2">
                    <input
                      type="text"
                      value={sort.column}
                      onChange={(e) => {
                        const newSorts = [...(localConfig.parameters.sortColumns || [])];
                        newSorts[index] = { ...sort, column: e.target.value };
                        setLocalConfig(prev => ({
                          ...prev,
                          parameters: { ...prev.parameters, sortColumns: newSorts }
                        }));
                      }}
                      placeholder="列名"
                      className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                      disabled={data.readOnly}
                    />
                    <select
                      value={sort.direction}
                      onChange={(e) => {
                        const newSorts = [...(localConfig.parameters.sortColumns || [])];
                        newSorts[index] = { ...sort, direction: e.target.value as 'asc' | 'desc' };
                        setLocalConfig(prev => ({
                          ...prev,
                          parameters: { ...prev.parameters, sortColumns: newSorts }
                        }));
                      }}
                      className="px-2 py-1 border border-gray-300 rounded text-sm"
                      disabled={data.readOnly}
                    >
                      <option value="asc">升序</option>
                      <option value="desc">降序</option>
                    </select>
                  </div>
                ))}
                {!data.readOnly && (
                  <button
                    onClick={() => {
                      const newSorts = [...(localConfig.parameters.sortColumns || []), 
                        { column: '', direction: 'asc' as const }];
                      setLocalConfig(prev => ({
                        ...prev,
                        parameters: { ...prev.parameters, sortColumns: newSorts }
                      }));
                    }}
                    className="text-sm text-blue-500 hover:text-blue-700"
                  >
                    + 添加排序列
                  </button>
                )}
              </div>
            </div>
          )}
          
          {localConfig.transformType === 'custom' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  编程语言
                </label>
                <select
                  value={localConfig.parameters.customLanguage || 'javascript'}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, customLanguage: e.target.value as any }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                >
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="sql">SQL</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  自定义代码
                </label>
                <textarea
                  value={localConfig.parameters.customCode || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, customCode: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm h-32 resize-none font-mono"
                  placeholder="// 输入自定义转换代码\nfunction transform(data) {\n  return data.filter(row => row.age > 18);\n}"
                  disabled={data.readOnly}
                />
              </div>
            </>
          )}
          
          <div className="flex justify-end space-x-2 pt-2 border-t">
            <button
              onClick={() => setIsConfigOpen(false)}
              className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
            >
              取消
            </button>
            {!data.readOnly && (
              <button
                onClick={handleConfigSave}
                className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                保存
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`relative bg-white border-2 rounded-lg p-4 min-w-[200px] ${getStatusColor()} ${selected ? 'ring-2 ring-blue-500' : ''}`}>
      {/* 输入连接点 */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="w-3 h-3 bg-gray-500 border-2 border-white"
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
            {data.config.name || '转换'}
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
      
      {/* 转换类型标签 */}
      <div className="mb-2">
        {renderTransformTypeLabel()}
      </div>
      
      {/* 描述 */}
      {data.config.description && (
        <div className="text-xs text-gray-600 mb-2">
          {data.config.description}
        </div>
      )}
      
      {/* 执行信息 */}
      {data.executionData.inputRecordCount !== undefined && (
        <div className="text-xs text-gray-500">
          输入: {data.executionData.inputRecordCount} 条
        </div>
      )}
      
      {data.executionData.outputRecordCount !== undefined && (
        <div className="text-xs text-gray-500">
          输出: {data.executionData.outputRecordCount} 条
        </div>
      )}
      
      {data.executionData.transformationTime !== undefined && (
        <div className="text-xs text-gray-500">
          耗时: {data.executionData.transformationTime}ms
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
      
      {/* 配置面板 */}
      {renderConfigPanel()}
    </div>
  );
});

ETLTransformNode.displayName = 'ETLTransformNode';