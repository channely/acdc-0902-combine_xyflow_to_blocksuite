import React, { memo, useState, useCallback } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Clock, Settings, Play } from 'lucide-react';
import { ETLNodeData } from '../types';

interface TriggerConfig {
  triggerType: 'schedule' | 'event' | 'manual';
  schedule?: {
    cron: string;
    timezone: string;
  };
  event?: {
    eventType: string;
    conditions: any[];
  };
}

export const ETLTriggerNode = memo(({ data, selected }: { data: ETLNodeData; selected: boolean }) => {
  const [config, setConfig] = useState<TriggerConfig>(data.config || {
    triggerType: 'manual'
  });
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const handleConfigChange = useCallback((updates: Partial<TriggerConfig>) => {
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
          <Clock className="w-4 h-4 text-purple-600" />
          <span className="font-medium text-sm">触发器</span>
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
                触发类型
              </label>
              <select
                value={config.triggerType}
                onChange={(e) => handleConfigChange({ triggerType: e.target.value as any })}
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="manual">手动触发</option>
                <option value="schedule">定时触发</option>
                <option value="event">事件触发</option>
              </select>
            </div>

            {config.triggerType === 'schedule' && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Cron表达式
                </label>
                <input
                  type="text"
                  value={config.schedule?.cron || ''}
                  onChange={(e) => handleConfigChange({
                    schedule: { ...config.schedule, cron: e.target.value, timezone: 'UTC' }
                  })}
                  placeholder="0 0 * * *"
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            )}

            {config.triggerType === 'event' && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  事件类型
                </label>
                <input
                  type="text"
                  value={config.event?.eventType || ''}
                  onChange={(e) => handleConfigChange({
                    event: { ...config.event, eventType: e.target.value, conditions: [] }
                  })}
                  placeholder="文件变更、数据更新等"
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 状态显示 */}
      <div className="p-3">
        <div className="text-xs text-gray-600">
          类型: {config.triggerType === 'manual' ? '手动' : config.triggerType === 'schedule' ? '定时' : '事件'}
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
        type="source"
        position={Position.Right}
        className="w-3 h-3 bg-purple-500 border-2 border-white"
      />
    </div>
  );
});

ETLTriggerNode.displayName = 'ETLTriggerNode';

export default ETLTriggerNode;