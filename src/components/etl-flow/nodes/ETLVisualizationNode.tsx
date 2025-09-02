import React, { useState, useCallback, memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { BarChart3, Settings, Play, AlertCircle, CheckCircle, PieChart, LineChart, Zap } from 'lucide-react';

// 图表类型
export type ChartType = 'bar' | 'line' | 'pie' | 'scatter' | 'area' | 'histogram' | 'heatmap' | 'box';

// 可视化配置接口
interface VisualizationConfig {
  name: string;
  description: string;
  chartType: ChartType;
  parameters: {
    // 基础配置
    title?: string;
    width?: number;
    height?: number;
    
    // 数据映射
    xField?: string;
    yField?: string;
    colorField?: string;
    sizeField?: string;
    
    // 图表特定配置
    // 柱状图/折线图
    xAxisTitle?: string;
    yAxisTitle?: string;
    showGrid?: boolean;
    
    // 饼图
    showLabels?: boolean;
    showPercentage?: boolean;
    
    // 散点图
    pointSize?: number;
    
    // 样式配置
    colorScheme?: string;
    theme?: 'light' | 'dark';
    
    // 交互配置
    enableZoom?: boolean;
    enablePan?: boolean;
    enableTooltip?: boolean;
    
    // 自定义Vega-Lite规范
    customSpec?: any;
  };
}

// 节点数据接口
interface ETLVisualizationNodeData {
  config: VisualizationConfig;
  status: 'idle' | 'loading' | 'success' | 'error';
  executionData: {
    lastExecuted?: string;
    recordCount?: number;
    errorMessage?: string;
    chartData?: any[];
    vegaSpec?: any;
    renderTime?: number;
  };
  onExecute?: () => void;
  readOnly?: boolean;
}

/**
 * ETL可视化节点组件
 */
export const ETLVisualizationNode: React.FC<NodeProps<ETLVisualizationNodeData>> = memo(({ data, selected }) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [localConfig, setLocalConfig] = useState<VisualizationConfig>(data.config);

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
        return <BarChart3 className="w-4 h-4 text-gray-500" />;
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

  // 获取图表类型图标
  const getChartIcon = () => {
    switch (data.config.chartType) {
      case 'bar':
        return <BarChart3 className="w-4 h-4" />;
      case 'line':
      case 'area':
        return <LineChart className="w-4 h-4" />;
      case 'pie':
        return <PieChart className="w-4 h-4" />;
      case 'scatter':
      return <Zap className="w-4 h-4" />;
      default:
        return <BarChart3 className="w-4 h-4" />;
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

  // 渲染图表类型标签
  const renderChartTypeLabel = () => {
    const typeLabels = {
      bar: '柱状图',
      line: '折线图',
      pie: '饼图',
      scatter: '散点图',
      area: '面积图',
      histogram: '直方图',
      heatmap: '热力图',
      box: '箱线图'
    };
    
    return (
      <span className="px-2 py-1 text-xs bg-green-100 text-green-800 rounded-full flex items-center space-x-1">
        {getChartIcon()}
        <span>{typeLabels[data.config.chartType] || '未知'}</span>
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
              图表类型
            </label>
            <select
              value={localConfig.chartType}
              onChange={(e) => setLocalConfig(prev => ({ 
                ...prev, 
                chartType: e.target.value as ChartType,
                parameters: { ...prev.parameters } // 保留现有参数
              }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              disabled={data.readOnly}
            >
              <option value="bar">柱状图</option>
              <option value="line">折线图</option>
              <option value="pie">饼图</option>
              <option value="scatter">散点图</option>
              <option value="area">面积图</option>
              <option value="histogram">直方图</option>
              <option value="heatmap">热力图</option>
              <option value="box">箱线图</option>
            </select>
          </div>
          
          {/* 基础配置 */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                图表标题
              </label>
              <input
                type="text"
                value={localConfig.parameters.title || ''}
                onChange={(e) => setLocalConfig(prev => ({
                  ...prev,
                  parameters: { ...prev.parameters, title: e.target.value }
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="图表标题"
                disabled={data.readOnly}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                颜色方案
              </label>
              <select
                value={localConfig.parameters.colorScheme || 'category10'}
                onChange={(e) => setLocalConfig(prev => ({
                  ...prev,
                  parameters: { ...prev.parameters, colorScheme: e.target.value }
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                disabled={data.readOnly}
              >
                <option value="category10">Category10</option>
                <option value="category20">Category20</option>
                <option value="viridis">Viridis</option>
                <option value="plasma">Plasma</option>
                <option value="blues">Blues</option>
                <option value="reds">Reds</option>
              </select>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                宽度
              </label>
              <input
                type="number"
                value={localConfig.parameters.width || 400}
                onChange={(e) => setLocalConfig(prev => ({
                  ...prev,
                  parameters: { ...prev.parameters, width: parseInt(e.target.value) }
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                disabled={data.readOnly}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                高度
              </label>
              <input
                type="number"
                value={localConfig.parameters.height || 300}
                onChange={(e) => setLocalConfig(prev => ({
                  ...prev,
                  parameters: { ...prev.parameters, height: parseInt(e.target.value) }
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                disabled={data.readOnly}
              />
            </div>
          </div>
          
          {/* 数据映射 */}
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">数据映射</h4>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  X轴字段
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.xField || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, xField: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="字段名"
                  disabled={data.readOnly}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Y轴字段
                </label>
                <input
                  type="text"
                  value={localConfig.parameters.yField || ''}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, yField: e.target.value }
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="字段名"
                  disabled={data.readOnly}
                />
              </div>
            </div>
            
            {(localConfig.chartType === 'scatter' || localConfig.chartType === 'bar') && (
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    颜色字段
                  </label>
                  <input
                    type="text"
                    value={localConfig.parameters.colorField || ''}
                    onChange={(e) => setLocalConfig(prev => ({
                      ...prev,
                      parameters: { ...prev.parameters, colorField: e.target.value }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    placeholder="字段名（可选）"
                    disabled={data.readOnly}
                  />
                </div>
                {localConfig.chartType === 'scatter' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      大小字段
                    </label>
                    <input
                      type="text"
                      value={localConfig.parameters.sizeField || ''}
                      onChange={(e) => setLocalConfig(prev => ({
                        ...prev,
                        parameters: { ...prev.parameters, sizeField: e.target.value }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                      placeholder="字段名（可选）"
                      disabled={data.readOnly}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
          
          {/* 图表特定配置 */}
          {(localConfig.chartType === 'bar' || localConfig.chartType === 'line' || localConfig.chartType === 'area') && (
            <div className="border-t pt-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">坐标轴配置</h4>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    X轴标题
                  </label>
                  <input
                    type="text"
                    value={localConfig.parameters.xAxisTitle || ''}
                    onChange={(e) => setLocalConfig(prev => ({
                      ...prev,
                      parameters: { ...prev.parameters, xAxisTitle: e.target.value }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    disabled={data.readOnly}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Y轴标题
                  </label>
                  <input
                    type="text"
                    value={localConfig.parameters.yAxisTitle || ''}
                    onChange={(e) => setLocalConfig(prev => ({
                      ...prev,
                      parameters: { ...prev.parameters, yAxisTitle: e.target.value }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                    disabled={data.readOnly}
                  />
                </div>
              </div>
              <div className="mt-2">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={localConfig.parameters.showGrid !== false}
                    onChange={(e) => setLocalConfig(prev => ({
                      ...prev,
                      parameters: { ...prev.parameters, showGrid: e.target.checked }
                    }))}
                    className="mr-2"
                    disabled={data.readOnly}
                  />
                  <span className="text-sm text-gray-700">显示网格线</span>
                </label>
              </div>
            </div>
          )}
          
          {localConfig.chartType === 'pie' && (
            <div className="border-t pt-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">饼图配置</h4>
              <div className="space-y-2">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={localConfig.parameters.showLabels !== false}
                    onChange={(e) => setLocalConfig(prev => ({
                      ...prev,
                      parameters: { ...prev.parameters, showLabels: e.target.checked }
                    }))}
                    className="mr-2"
                    disabled={data.readOnly}
                  />
                  <span className="text-sm text-gray-700">显示标签</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={localConfig.parameters.showPercentage !== false}
                    onChange={(e) => setLocalConfig(prev => ({
                      ...prev,
                      parameters: { ...prev.parameters, showPercentage: e.target.checked }
                    }))}
                    className="mr-2"
                    disabled={data.readOnly}
                  />
                  <span className="text-sm text-gray-700">显示百分比</span>
                </label>
              </div>
            </div>
          )}
          
          {/* 交互配置 */}
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">交互配置</h4>
            <div className="space-y-2">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={localConfig.parameters.enableTooltip !== false}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, enableTooltip: e.target.checked }
                  }))}
                  className="mr-2"
                  disabled={data.readOnly}
                />
                <span className="text-sm text-gray-700">启用提示框</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={localConfig.parameters.enableZoom || false}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, enableZoom: e.target.checked }
                  }))}
                  className="mr-2"
                  disabled={data.readOnly}
                />
                <span className="text-sm text-gray-700">启用缩放</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={localConfig.parameters.enablePan || false}
                  onChange={(e) => setLocalConfig(prev => ({
                    ...prev,
                    parameters: { ...prev.parameters, enablePan: e.target.checked }
                  }))}
                  className="mr-2"
                  disabled={data.readOnly}
                />
                <span className="text-sm text-gray-700">启用平移</span>
              </label>
            </div>
          </div>
          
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
      
      {/* 节点头部 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          {getStatusIcon()}
          <span className="font-medium text-sm text-gray-800">
            {data.config.name || '可视化'}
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
      
      {/* 图表类型标签 */}
      <div className="mb-2">
        {renderChartTypeLabel()}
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
          数据点: {data.executionData.recordCount} 个
        </div>
      )}
      
      {data.executionData.renderTime !== undefined && (
        <div className="text-xs text-gray-500">
          渲染时间: {data.executionData.renderTime}ms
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

ETLVisualizationNode.displayName = 'ETLVisualizationNode';

export default ETLVisualizationNode;