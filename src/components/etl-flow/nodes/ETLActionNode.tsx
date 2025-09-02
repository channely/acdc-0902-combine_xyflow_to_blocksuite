import React, { memo, useState, useCallback } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Zap, Settings, Play } from 'lucide-react';
import { ETLNodeData } from '../types';

interface ActionConfig {
  actionType: 'notification' | 'webhook' | 'email' | 'custom';
  notification?: {
    type: 'success' | 'warning' | 'error';
    message: string;
  };
  webhook?: {
    url: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    headers: Record<string, string>;
    body?: string;
  };
  email?: {
    to: string[];
    subject: string;
    template: string;
  };
  custom?: {
    script: string;
    parameters: Record<string, any>;
  };
}

export const ETLActionNode = memo(({ data, selected }: { data: ETLNodeData; selected: boolean }) => {
  const [config, setConfig] = useState<ActionConfig>(data.config || {
    actionType: 'notification',
    notification: {
      type: 'success',
      message: '操作完成'
    }
  });
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const handleConfigChange = useCallback((updates: Partial<ActionConfig>) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    data.onConfigChange?.(newConfig);
  }, [config, data]);

  const handleExecute = useCallback(() => {
    data.onExecute?.();
  }, [data]);

  return (
    <div className={`bg-white border-2 rounded-lg shadow-sm min-w-[200px] ${
      selected ? 'border-blue-500' : 'border-gray-200'
    } ${
      data.status === 'running' ? 'border-yellow-400' : ''
    } ${
      data.status === 'success' ? 'border-green-400' : ''
    } ${
      data.status === 'error' ? 'border-red-400' : ''
    }`}>
      {/* 节点头部 */}
      <div className="flex items-center justify-between p-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-600" />
          <span className="font-medium text-sm">动作</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsConfigOpen(!isConfigOpen)}
            className="p-1 hover:bg-gray-100 rounded"
          >
            <Settings className="w-3 h-3 text-gray-500" />
          </button>
          <button
            onClick={handleExecute}
            disabled={data.readOnly}
            className="p-1 hover:bg-gray-100 rounded disabled:opacity-50"
          >
            <Play className="w-3 h-3 text-gray-500" />
          </button>
        </div>
      </div>

      {/* 配置面板 */}
      {isConfigOpen && (
        <div className="p-3 border-b border-gray-100 bg-gray-50">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                动作类型
              </label>
              <select
                value={config.actionType}
                onChange={(e) => handleConfigChange({ actionType: e.target.value as any })}
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="notification">通知</option>
                <option value="webhook">Webhook</option>
                <option value="email">邮件</option>
                <option value="custom">自定义脚本</option>
              </select>
            </div>

            {config.actionType === 'notification' && (
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    通知类型
                  </label>
                  <select
                    value={config.notification?.type || 'success'}
                    onChange={(e) => handleConfigChange({
                      notification: { ...config.notification, type: e.target.value as any, message: config.notification?.message || '' }
                    })}
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="success">成功</option>
                    <option value="warning">警告</option>
                    <option value="error">错误</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    消息内容
                  </label>
                  <input
                    type="text"
                    value={config.notification?.message || ''}
                    onChange={(e) => handleConfigChange({
                      notification: { ...config.notification, message: e.target.value, type: config.notification?.type || 'success' }
                    })}
                    placeholder="通知消息"
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            {config.actionType === 'webhook' && (
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    URL
                  </label>
                  <input
                    type="url"
                    value={config.webhook?.url || ''}
                    onChange={(e) => handleConfigChange({
                      webhook: { ...config.webhook, url: e.target.value, method: 'POST', headers: {} }
                    })}
                    placeholder="https://api.example.com/webhook"
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    方法
                  </label>
                  <select
                    value={config.webhook?.method || 'POST'}
                    onChange={(e) => handleConfigChange({
                      webhook: { ...config.webhook, method: e.target.value as any, url: config.webhook?.url || '', headers: {} }
                    })}
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="DELETE">DELETE</option>
                  </select>
                </div>
              </div>
            )}

            {config.actionType === 'email' && (
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    收件人
                  </label>
                  <input
                    type="email"
                    value={config.email?.to?.join(', ') || ''}
                    onChange={(e) => handleConfigChange({
                      email: { ...config.email, to: e.target.value.split(',').map(s => s.trim()), subject: '', template: '' }
                    })}
                    placeholder="user@example.com"
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    主题
                  </label>
                  <input
                    type="text"
                    value={config.email?.subject || ''}
                    onChange={(e) => handleConfigChange({
                      email: { ...config.email, subject: e.target.value, to: config.email?.to || [], template: '' }
                    })}
                    placeholder="邮件主题"
                    className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            {config.actionType === 'custom' && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  自定义脚本
                </label>
                <textarea
                  value={config.custom?.script || ''}
                  onChange={(e) => handleConfigChange({
                    custom: { ...config.custom, script: e.target.value, parameters: {} }
                  })}
                  placeholder="// 自定义JavaScript代码\nconsole.log('执行自定义动作');"
                  rows={3}
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 状态显示 */}
      <div className="p-3">
        <div className="text-xs text-gray-600">
          类型: {config.actionType === 'notification' ? '通知' : 
                 config.actionType === 'webhook' ? 'Webhook' :
                 config.actionType === 'email' ? '邮件' : '自定义'}
        </div>
        
        {data.status && (
          <div className={`text-xs mt-1 ${
            data.status === 'running' ? 'text-yellow-600' :
            data.status === 'success' ? 'text-green-600' :
            data.status === 'error' ? 'text-red-600' : 'text-gray-500'
          }`}>
            状态: {data.status === 'running' ? '运行中' : 
                   data.status === 'success' ? '成功' :
                   data.status === 'error' ? '错误' : '空闲'}
          </div>
        )}

        {data.executionData?.lastExecuted && (
          <div className="text-xs text-gray-500">
            上次执行: {new Date(data.executionData.lastExecuted).toLocaleString()}
          </div>
        )}

        {data.executionData?.errorMessage && (
          <div className="text-xs text-red-600 mt-1">
            错误: {data.executionData.errorMessage}
          </div>
        )}
      </div>

      {/* 连接点 */}
      <Handle
        type="target"
        position={Position.Left}
        className="w-3 h-3 bg-orange-500 border-2 border-white"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="w-3 h-3 bg-orange-500 border-2 border-white"
      />
    </div>
  );
});

ETLActionNode.displayName = 'ETLActionNode';

export default ETLActionNode;