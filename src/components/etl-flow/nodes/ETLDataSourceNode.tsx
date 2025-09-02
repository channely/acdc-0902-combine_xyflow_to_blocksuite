import React, { memo, useState, useCallback } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Database, Globe, FileText, Settings, Play } from 'lucide-react';
import { ETLNodeData } from '../types';

// 数据源类型
type DataSourceType = 'file' | 'api' | 'database';

// 数据源配置接口
interface DataSourceConfig {
  name: string;
  description?: string;
  sourceType: DataSourceType;
  parameters: {
    // 文件相关
    filePath?: string;
    fileType?: 'csv' | 'json' | 'xml' | 'excel';
    delimiter?: string;
    hasHeader?: boolean;
    
    // API相关
    url?: string;
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    headers?: Record<string, string>;
    body?: string;
    
    // 数据库相关
    connectionString?: string;
    query?: string;
    database?: string;
    table?: string;
  };
}

// 数据源节点数据接口
interface ETLDataSourceNodeData extends ETLNodeData {
  config: DataSourceConfig;
}

/**
 * ETL数据源节点组件
 * 用于配置和连接各种数据源
 */
export const ETLDataSourceNode = memo<{ data: ETLDataSourceNodeData; selected: boolean }>(({ data, selected }) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [localConfig, setLocalConfig] = useState<DataSourceConfig>(data.config);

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
      default: {
        switch (localConfig.sourceType) {
          case 'file': return <FileText className="w-4 h-4 text-blue-500" />;
          case 'api': return <Globe className="w-4 h-4 text-blue-500" />;
          case 'database': return <Database className="w-4 h-4 text-blue-500" />;
          default: return <Database className="w-4 h-4 text-blue-500" />;
        }
      }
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

  // 渲染数据源类型标签
  const renderSourceTypeLabel = () => {
    const typeLabels = {
      file: '文件',
      api: 'API',
      database: '数据库'
    };
    
    const typeColors = {
      file: 'bg-green-100 text-green-800',
      api: 'bg-blue-100 text-blue-800',
      database: 'bg-purple-100 text-purple-800'
    };
    
    return (
      <span className={`px-2 py-1 text-xs rounded-full ${typeColors[localConfig.sourceType]}`}>
        {typeLabels[localConfig.sourceType]}
      </span>
    );
  };

  // 渲染配置面板
  const renderConfigPanel = () => {
    if (!isConfigOpen) return null;

    return (
      <div className="absolute top-full left-0 mt-2 w-[400px] bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-4 max-h-96 overflow-y-auto">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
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
                数据源类型
              </label>
              <select
                value={localConfig.sourceType}
                onChange={(e) => setLocalConfig(prev => ({ 
                  ...prev, 
                  sourceType: e.target.value as DataSourceType,
                  parameters: {} // 重置参数
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                disabled={data.readOnly}
              >
                <option value="file">文件</option>
                <option value="api">API</option>
                <option value="database">数据库</option>
              </select>
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              描述
            </label>
            <textarea
              value={localConfig.description || ''}
              onChange={(e) => setLocalConfig(prev => ({ ...prev, description: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm h-20 resize-none"
              disabled={data.readOnly}
            />
          </div>
          
          {/* 文件类型配置 */}
          {localConfig.sourceType === 'file' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  文件路径
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.filePath || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, filePath: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="/path/to/file.csv"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  文件类型
                </label>
                <select
                  value={localConfig.parameters.fileType || 'csv'}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, fileType: e.target.value as any }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                  <option value="xml">XML</option>
                  <option value="excel">Excel</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  分隔符
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.delimiter || ','}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, delimiter: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="hasHeader"
                  checked={localConfig.parameters.hasHeader || false}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, hasHeader: e.target.checked }
                  }))}
                  className="mr-2"
                  disabled={data.readOnly}
                />
                <label htmlFor="hasHeader" className="text-sm text-gray-700">
                  包含表头
                </label>
              </div>
            </>
          )}
          
          {/* API类型配置 */}
          {localConfig.sourceType === 'api' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  API URL
                </label>
                <input
                  type="url"
                  value={localConfig.parameters.url || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, url: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="https://api.example.com/data"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  请求方法
                </label>
                <select
                  value={localConfig.parameters.method || 'GET'}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, method: e.target.value as any }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </div>
            </>
          )}
          
          {/* 数据库类型配置 */}
          {localConfig.sourceType === 'database' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  连接字符串
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.connectionString || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, connectionString: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="postgresql://user:pass@host:port/db"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  SQL查询
                </label>
                <textarea
                  value={localConfig.parameters.query || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, query: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm h-20 resize-none"
                  placeholder="SELECT * FROM table_name"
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
      {/* 输出连接点 */}
      <Handle
        type="source"
        position={Position.Right}
        id="output"
        className="w-3 h-3 bg-blue-500 border-2 border-white"
      />
      
      {/* 节点头部 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          {getStatusIcon()}
          <span className="font-medium text-sm text-gray-800">
            {data.config.name || '数据源'}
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
      
      {/* 数据源类型标签 */}
      <div className="mb-2">
        {renderSourceTypeLabel()}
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
      
      {/* 配置面板 */}
      {renderConfigPanel()}
    </div>
  );
});

ETLDataSourceNode.displayName = 'ETLDataSourceNode';