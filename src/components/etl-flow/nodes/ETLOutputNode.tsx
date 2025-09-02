import React, { memo, useState, useCallback } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Download, Settings, Play, Database, FileText, Globe, Mail } from 'lucide-react';
import { ETLNodeData } from '../types';

// 输出类型
type OutputType = 'file' | 'database' | 'api' | 'email';

// 文件格式
type FileFormat = 'csv' | 'json' | 'xlsx' | 'xml';

// 数据库类型
type DatabaseType = 'postgresql' | 'mysql' | 'sqlite' | 'mongodb';

// 输出配置接口
interface OutputConfig {
  name: string;
  description?: string;
  outputType: OutputType;
  parameters: {
    // 文件输出配置
    fileName?: string;
    fileFormat?: FileFormat;
    filePath?: string;
    
    // 数据库输出配置
    databaseType?: DatabaseType;
    connectionString?: string;
    tableName?: string;
    writeMode?: 'insert' | 'update' | 'upsert';
    
    // API输出配置
    apiUrl?: string;
    httpMethod?: 'POST' | 'PUT' | 'PATCH';
    headers?: Record<string, string>;
    
    // 邮件输出配置
    emailTo?: string[];
    emailSubject?: string;
    attachAsFile?: boolean;
  };
}

// 输出节点数据接口
interface ETLOutputNodeData extends ETLNodeData {
  config: OutputConfig;
}

/**
 * ETL输出节点组件
 * 用于配置数据输出目标
 */
export const ETLOutputNode = memo<{ data: ETLOutputNodeData; selected: boolean }>(({ data, selected }) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [localConfig, setLocalConfig] = useState<OutputConfig>(data.config);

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
        switch (localConfig.outputType) {
          case 'file': return <FileText className="w-4 h-4 text-orange-500" />;
          case 'database': return <Database className="w-4 h-4 text-orange-500" />;
          case 'api': return <Globe className="w-4 h-4 text-orange-500" />;
          case 'email': return <Mail className="w-4 h-4 text-orange-500" />;
          default: return <Download className="w-4 h-4 text-orange-500" />;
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

  // 渲染输出类型标签
  const renderOutputTypeLabel = () => {
    const typeLabels = {
      file: '文件',
      database: '数据库',
      api: 'API',
      email: '邮件'
    };
    
    const typeColors = {
      file: 'bg-orange-100 text-orange-800',
      database: 'bg-purple-100 text-purple-800',
      api: 'bg-blue-100 text-blue-800',
      email: 'bg-green-100 text-green-800'
    };
    
    return (
      <span className={`px-2 py-1 text-xs rounded-full ${typeColors[localConfig.outputType]}`}>
        {typeLabels[localConfig.outputType]}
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
                输出类型
              </label>
              <select
                value={localConfig.outputType}
                onChange={(e) => setLocalConfig(prev => ({ 
                  ...prev, 
                  outputType: e.target.value as OutputType,
                  parameters: {} // 重置参数
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                disabled={data.readOnly}
              >
                <option value="file">文件</option>
                <option value="database">数据库</option>
                <option value="api">API</option>
                <option value="email">邮件</option>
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
          {localConfig.outputType === 'file' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  文件名
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.fileName || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, fileName: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="output.csv"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  文件格式
                </label>
                <select
                  value={localConfig.parameters.fileFormat || 'csv'}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, fileFormat: e.target.value as FileFormat }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                  <option value="xlsx">Excel</option>
                  <option value="xml">XML</option>
                </select>
              </div>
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
                  placeholder="/path/to/output/"
                  disabled={data.readOnly}
                />
              </div>
            </>
          )}
          
          {/* 数据库类型配置 */}
          {localConfig.outputType === 'database' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  数据库类型
                </label>
                <select
                  value={localConfig.parameters.databaseType || 'postgresql'}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, databaseType: e.target.value as DatabaseType }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                >
                  <option value="postgresql">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                  <option value="sqlite">SQLite</option>
                  <option value="mongodb">MongoDB</option>
                </select>
              </div>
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
                  表名
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.tableName || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, tableName: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="output_table"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  写入模式
                </label>
                <select
                  value={localConfig.parameters.writeMode || 'insert'}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, writeMode: e.target.value as any }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                >
                  <option value="insert">插入</option>
                  <option value="update">更新</option>
                  <option value="upsert">插入或更新</option>
                </select>
              </div>
            </>
          )}
          
          {/* API类型配置 */}
          {localConfig.outputType === 'api' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  API URL
                </label>
                <input
                  type="url"
                  value={localConfig.parameters.apiUrl || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, apiUrl: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="https://api.example.com/data"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  HTTP方法
                </label>
                <select
                  value={localConfig.parameters.httpMethod || 'POST'}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, httpMethod: e.target.value as any }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  disabled={data.readOnly}
                >
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="PATCH">PATCH</option>
                </select>
              </div>
            </>
          )}
          
          {/* 邮件类型配置 */}
          {localConfig.outputType === 'email' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  收件人
                </label>
                <input
                  type="email"
                  value={localConfig.parameters.emailTo?.join(', ') || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { 
                      ...prev.parameters, 
                      emailTo: e.target.value.split(',').map(email => email.trim()) 
                    }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="user@example.com, admin@example.com"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  邮件主题
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.emailSubject || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, emailSubject: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="ETL处理结果"
                  disabled={data.readOnly}
                />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="attachAsFile"
                  checked={localConfig.parameters.attachAsFile || false}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, attachAsFile: e.target.checked }
                  }))}
                  className="mr-2"
                  disabled={data.readOnly}
                />
                <label htmlFor="attachAsFile" className="text-sm text-gray-700">
                  作为附件发送
                </label>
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
        className="w-3 h-3 bg-orange-500 border-2 border-white"
      />
      
      {/* 节点头部 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          {getStatusIcon()}
          <span className="font-medium text-sm text-gray-800">
            {data.config.name || '输出'}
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
      
      {/* 输出类型标签 */}
      <div className="mb-2">
        {renderOutputTypeLabel()}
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
          输出记录: {data.executionData.recordCount}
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

ETLOutputNode.displayName = 'ETLOutputNode';