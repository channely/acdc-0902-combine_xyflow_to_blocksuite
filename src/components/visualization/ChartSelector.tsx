/**
 * 图表选择器组件
 */

import React, { useState, useEffect } from 'react';
import { ChevronDown, BarChart3, LineChart, Zap, PieChart, AreaChart, BarChart2, Activity, Grid3X3 } from 'lucide-react';
import { ChartUtils, ChartTemplates } from './VegaLiteChart';

export interface ChartConfig {
  type: string;
  xField: string;
  yField?: string;
  colorField?: string;
  sizeField?: string;
  title?: string;
  width?: number;
  height?: number;
  theme?: 'light' | 'dark';
}

export interface ChartSelectorProps {
  data: any[];
  config: ChartConfig;
  onChange: (config: ChartConfig) => void;
  className?: string;
}

const CHART_TYPES = [
  { value: 'bar', label: '柱状图', icon: BarChart3, description: '比较不同类别的数值' },
  { value: 'line', label: '折线图', icon: LineChart, description: '显示数据随时间的变化趋势' },
  { value: 'scatter', label: '散点图', icon: Zap, description: '显示两个变量之间的关系' },
  { value: 'pie', label: '饼图', icon: PieChart, description: '显示部分与整体的关系' },
  { value: 'area', label: '面积图', icon: AreaChart, description: '显示数量随时间的累积变化' },
  { value: 'histogram', label: '直方图', icon: BarChart2, description: '显示数据的分布情况' },
  { value: 'heatmap', label: '热力图', icon: Grid3X3, description: '显示两个分类变量的关系强度' },
  { value: 'boxplot', label: '箱线图', icon: Activity, description: '显示数据的分布和异常值' }
];

export const ChartSelector: React.FC<ChartSelectorProps> = ({
  data,
  config,
  onChange,
  className = ''
}) => {
  const [availableFields, setAvailableFields] = useState<string[]>([]);
  const [fieldTypes, setFieldTypes] = useState<Record<string, string>>({});
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // 分析数据字段
  useEffect(() => {
    if (!data || data.length === 0) {
      setAvailableFields([]);
      setFieldTypes({});
      return;
    }

    const fields = Object.keys(data[0] || {});
    setAvailableFields(fields);

    const types: Record<string, string> = {};
    fields.forEach(field => {
      types[field] = ChartUtils.detectFieldType(data, field);
    });
    setFieldTypes(types);

    // 生成图表类型建议
    if (config.xField) {
      const suggested = ChartUtils.suggestChartType(data, config.xField, config.yField);
      setSuggestions([suggested]);
    }
  }, [data, config.xField, config.yField]);

  const handleConfigChange = (updates: Partial<ChartConfig>) => {
    const newConfig = { ...config, ...updates };
    onChange(newConfig);
  };

  const getFieldTypeIcon = (type: string) => {
    switch (type) {
      case 'quantitative': return '🔢';
      case 'temporal': return '📅';
      case 'nominal': return '🏷️';
      case 'ordinal': return '📊';
      default: return '❓';
    }
  };

  const getFieldTypeLabel = (type: string) => {
    switch (type) {
      case 'quantitative': return '数值型';
      case 'temporal': return '时间型';
      case 'nominal': return '分类型';
      case 'ordinal': return '有序型';
      default: return '未知';
    }
  };

  const isFieldCompatible = (chartType: string, fieldRole: 'x' | 'y' | 'color' | 'size', fieldType: string) => {
    const compatibility: Record<string, Record<string, string[]>> = {
      bar: {
        x: ['nominal', 'ordinal'],
        y: ['quantitative'],
        color: ['nominal', 'ordinal']
      },
      line: {
        x: ['temporal', 'quantitative', 'ordinal'],
        y: ['quantitative'],
        color: ['nominal']
      },
      scatter: {
        x: ['quantitative'],
        y: ['quantitative'],
        color: ['nominal', 'quantitative'],
        size: ['quantitative']
      },
      pie: {
        x: ['nominal'],
        y: ['quantitative']
      },
      area: {
        x: ['temporal', 'quantitative', 'ordinal'],
        y: ['quantitative'],
        color: ['nominal']
      },
      histogram: {
        x: ['quantitative']
      },
      heatmap: {
        x: ['nominal', 'ordinal'],
        y: ['nominal', 'ordinal'],
        color: ['quantitative']
      },
      boxplot: {
        x: ['nominal', 'ordinal'],
        y: ['quantitative']
      }
    };

    return compatibility[chartType]?.[fieldRole]?.includes(fieldType) || false;
  };

  const getCompatibleFields = (chartType: string, fieldRole: 'x' | 'y' | 'color' | 'size') => {
    return availableFields.filter(field => 
      isFieldCompatible(chartType, fieldRole, fieldTypes[field])
    );
  };

  const selectedChartType = CHART_TYPES.find(type => type.value === config.type);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 图表类型选择 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          图表类型
        </label>
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowTypeDropdown(!showTypeDropdown)}
            className="w-full flex items-center justify-between px-3 py-2 border border-gray-300 rounded-md bg-white text-left focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <div className="flex items-center space-x-2">
              {selectedChartType && (
                <selectedChartType.icon className="w-4 h-4 text-gray-500" />
              )}
              <span>{selectedChartType?.label || '选择图表类型'}</span>
              {suggestions.includes(config.type) && (
                <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">推荐</span>
              )}
            </div>
            <ChevronDown className="w-4 h-4 text-gray-400" />
          </button>
          
          {showTypeDropdown && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
              {CHART_TYPES.map(type => {
                const Icon = type.icon;
                const isRecommended = suggestions.includes(type.value);
                return (
                  <button
                    key={type.value}
                    onClick={() => {
                      handleConfigChange({ type: type.value });
                      setShowTypeDropdown(false);
                    }}
                    className={`w-full flex items-start space-x-3 px-3 py-2 text-left hover:bg-gray-50 ${
                      config.type === type.value ? 'bg-blue-50 text-blue-700' : 'text-gray-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium">{type.label}</span>
                        {isRecommended && (
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">推荐</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 mt-1">{type.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 字段映射 */}
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-gray-700">字段映射</h3>
        
        {/* X轴字段 */}
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            X轴字段 <span className="text-red-500">*</span>
          </label>
          <select
            value={config.xField || ''}
            onChange={(e) => handleConfigChange({ xField: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">选择字段</option>
            {getCompatibleFields(config.type, 'x').map(field => (
              <option key={field} value={field}>
                {getFieldTypeIcon(fieldTypes[field])} {field} ({getFieldTypeLabel(fieldTypes[field])})
              </option>
            ))}
          </select>
        </div>

        {/* Y轴字段 */}
        {config.type !== 'histogram' && (
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Y轴字段 {config.type !== 'pie' && <span className="text-red-500">*</span>}
            </label>
            <select
              value={config.yField || ''}
              onChange={(e) => handleConfigChange({ yField: e.target.value || undefined })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">选择字段</option>
              {getCompatibleFields(config.type, 'y').map(field => (
                <option key={field} value={field}>
                  {getFieldTypeIcon(fieldTypes[field])} {field} ({getFieldTypeLabel(fieldTypes[field])})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* 颜色字段 */}
        {['scatter', 'bar', 'line', 'area', 'heatmap'].includes(config.type) && (
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              颜色字段 (可选)
            </label>
            <select
              value={config.colorField || ''}
              onChange={(e) => handleConfigChange({ colorField: e.target.value || undefined })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">选择字段</option>
              {getCompatibleFields(config.type, 'color').map(field => (
                <option key={field} value={field}>
                  {getFieldTypeIcon(fieldTypes[field])} {field} ({getFieldTypeLabel(fieldTypes[field])})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* 大小字段 */}
        {config.type === 'scatter' && (
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              大小字段 (可选)
            </label>
            <select
              value={config.sizeField || ''}
              onChange={(e) => handleConfigChange({ sizeField: e.target.value || undefined })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">选择字段</option>
              {getCompatibleFields(config.type, 'size').map(field => (
                <option key={field} value={field}>
                  {getFieldTypeIcon(fieldTypes[field])} {field} ({getFieldTypeLabel(fieldTypes[field])})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 图表设置 */}
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-gray-700">图表设置</h3>
        
        {/* 标题 */}
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            图表标题
          </label>
          <input
            type="text"
            value={config.title || ''}
            onChange={(e) => handleConfigChange({ title: e.target.value || undefined })}
            placeholder="输入图表标题"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        {/* 尺寸 */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              宽度 (px)
            </label>
            <input
              type="number"
              value={config.width || ''}
              onChange={(e) => handleConfigChange({ width: e.target.value ? parseInt(e.target.value) : undefined })}
              placeholder="400"
              min="200"
              max="1200"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              高度 (px)
            </label>
            <input
              type="number"
              value={config.height || ''}
              onChange={(e) => handleConfigChange({ height: e.target.value ? parseInt(e.target.value) : undefined })}
              placeholder="300"
              min="200"
              max="800"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        {/* 主题 */}
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            主题
          </label>
          <select
            value={config.theme || 'light'}
            onChange={(e) => handleConfigChange({ theme: e.target.value as 'light' | 'dark' })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="light">浅色主题</option>
            <option value="dark">深色主题</option>
          </select>
        </div>
      </div>

      {/* 字段信息提示 */}
      {availableFields.length > 0 && (
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="text-sm font-medium text-gray-700 mb-2">可用字段</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {availableFields.map(field => (
              <div key={field} className="flex items-center space-x-2">
                <span>{getFieldTypeIcon(fieldTypes[field])}</span>
                <span className="font-medium">{field}</span>
                <span className="text-gray-500">({getFieldTypeLabel(fieldTypes[field])})</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};