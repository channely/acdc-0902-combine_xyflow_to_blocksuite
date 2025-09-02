/**
 * Vega-Lite图表可视化组件
 */

import React, { useEffect, useRef, useState } from 'react';
import { View, parse } from 'vega';
import { compile } from 'vega-lite';
import { Loader } from 'lucide-react';

export interface VegaLiteChartProps {
  spec: any; // Vega-Lite规范
  data?: any[]; // 数据
  width?: number;
  height?: number;
  className?: string;
  onError?: (error: Error) => void;
  onSignal?: (name: string, value: any) => void;
  onTooltip?: (handler: any, event: any, item: any, value: any) => void;
  actions?: boolean | { export?: boolean; source?: boolean; compiled?: boolean; editor?: boolean };
  theme?: 'light' | 'dark';
  renderer?: 'canvas' | 'svg';
  logLevel?: number;
}

export const VegaLiteChart: React.FC<VegaLiteChartProps> = ({
  spec,
  data,
  width,
  height,
  className = '',
  onError,
  onSignal,
  onTooltip,
  actions = false,
  theme = 'light',
  renderer = 'canvas',
  logLevel = 1
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<View | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || !spec) return;

    const renderChart = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // 清理之前的视图
        if (viewRef.current) {
          viewRef.current.finalize();
          viewRef.current = null;
        }

        // 准备规范
        let vegaSpec = spec;
        
        // 如果是Vega-Lite规范，编译为Vega规范
        if (spec.$schema && spec.$schema.includes('vega-lite')) {
          const compiled = compile(spec);
          vegaSpec = compiled.spec;
        }

        // 设置主题
        if (theme === 'dark') {
          vegaSpec = {
            ...vegaSpec,
            config: {
              ...vegaSpec.config,
              background: '#1f2937',
              title: { color: '#f9fafb' },
              axis: {
                labelColor: '#d1d5db',
                titleColor: '#f9fafb',
                gridColor: '#374151',
                domainColor: '#6b7280'
              },
              legend: {
                labelColor: '#d1d5db',
                titleColor: '#f9fafb'
              },
              text: { color: '#f9fafb' }
            }
          };
        }

        // 设置尺寸
        if (width) {
          vegaSpec.width = width;
        }
        if (height) {
          vegaSpec.height = height;
        }

        // 如果提供了数据，替换规范中的数据
        if (data && Array.isArray(data)) {
          vegaSpec = {
            ...vegaSpec,
            data: {
              ...vegaSpec.data,
              values: data
            }
          };
        }

        // 解析规范
        const runtime = parse(vegaSpec);
        
        // 创建视图
        const view = new View(runtime, {
          logLevel,
          renderer
        });

        // 设置事件监听器
        if (onSignal) {
          view.addSignalListener('*', onSignal);
        }

        if (onTooltip) {
          view.tooltip(onTooltip);
        }

        // 初始化并渲染
        await view.initialize(containerRef.current).runAsync();
        
        viewRef.current = view;
        setIsLoading(false);

      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error.message);
        setIsLoading(false);
        onError?.(error);
        console.error('Vega-Lite渲染错误:', error);
      }
    };

    renderChart();

    // 清理函数
    return () => {
      if (viewRef.current) {
        viewRef.current.finalize();
        viewRef.current = null;
      }
    };
  }, [spec, data, width, height, theme, renderer, logLevel, onError, onSignal, onTooltip]);

  // 处理窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      if (viewRef.current && containerRef.current) {
        const container = containerRef.current;
        const containerWidth = container.clientWidth;
        const containerHeight = container.clientHeight;
        
        if (containerWidth > 0 && containerHeight > 0) {
          viewRef.current
            .width(containerWidth)
            .height(containerHeight)
            .runAsync();
        }
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (error) {
    return (
      <div className={`flex items-center justify-center p-8 bg-red-50 border border-red-200 rounded-lg ${className}`}>
        <div className="text-center">
          <div className="text-red-600 font-medium mb-2">图表渲染失败</div>
          <div className="text-red-500 text-sm">{error}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75 z-10">
          <div className="flex items-center space-x-2">
            <Loader className="w-5 h-5 animate-spin text-blue-500" />
            <span className="text-gray-600">加载图表中...</span>
          </div>
        </div>
      )}
      <div 
        ref={containerRef} 
        className="w-full h-full min-h-[300px]"
        style={{ minWidth: width || 400, minHeight: height || 300 }}
      />
    </div>
  );
};

/**
 * 预定义的图表模板
 */
export const ChartTemplates = {
  // 柱状图
  bar: (data: any[], xField: string, yField: string) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: 'bar',
    encoding: {
      x: { field: xField, type: 'nominal', axis: { title: xField } },
      y: { field: yField, type: 'quantitative', axis: { title: yField } },
      color: { field: xField, type: 'nominal', legend: null }
    },
    data: { values: data }
  }),

  // 折线图
  line: (data: any[], xField: string, yField: string) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: { type: 'line', point: true },
    encoding: {
      x: { field: xField, type: 'temporal', axis: { title: xField } },
      y: { field: yField, type: 'quantitative', axis: { title: yField } },
      color: { value: '#3b82f6' }
    },
    data: { values: data }
  }),

  // 散点图
  scatter: (data: any[], xField: string, yField: string, colorField?: string) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: 'circle',
    encoding: {
      x: { field: xField, type: 'quantitative', axis: { title: xField } },
      y: { field: yField, type: 'quantitative', axis: { title: yField } },
      color: colorField ? { field: colorField, type: 'nominal' } : { value: '#3b82f6' },
      size: { value: 100 }
    },
    data: { values: data }
  }),

  // 饼图
  pie: (data: any[], categoryField: string, valueField: string) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: { type: 'arc', innerRadius: 0 },
    encoding: {
      theta: { field: valueField, type: 'quantitative' },
      color: { field: categoryField, type: 'nominal' },
      tooltip: [
        { field: categoryField, type: 'nominal' },
        { field: valueField, type: 'quantitative' }
      ]
    },
    data: { values: data }
  }),

  // 面积图
  area: (data: any[], xField: string, yField: string) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: 'area',
    encoding: {
      x: { field: xField, type: 'temporal', axis: { title: xField } },
      y: { field: yField, type: 'quantitative', axis: { title: yField } },
      color: { value: '#3b82f6' },
      opacity: { value: 0.7 }
    },
    data: { values: data }
  }),

  // 直方图
  histogram: (data: any[], field: string, bins: number = 20) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: 'bar',
    encoding: {
      x: {
        bin: { maxbins: bins },
        field: field,
        type: 'quantitative',
        axis: { title: field }
      },
      y: {
        aggregate: 'count',
        type: 'quantitative',
        axis: { title: 'Count' }
      },
      color: { value: '#3b82f6' }
    },
    data: { values: data }
  }),

  // 热力图
  heatmap: (data: any[], xField: string, yField: string, valueField: string) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: 'rect',
    encoding: {
      x: { field: xField, type: 'nominal', axis: { title: xField } },
      y: { field: yField, type: 'nominal', axis: { title: yField } },
      color: {
        field: valueField,
        type: 'quantitative',
        scale: { scheme: 'blues' },
        legend: { title: valueField }
      },
      tooltip: [
        { field: xField, type: 'nominal' },
        { field: yField, type: 'nominal' },
        { field: valueField, type: 'quantitative' }
      ]
    },
    data: { values: data }
  }),

  // 箱线图
  boxplot: (data: any[], categoryField: string, valueField: string) => ({
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
    mark: {
      type: 'boxplot',
      extent: 'min-max'
    },
    encoding: {
      x: { field: categoryField, type: 'nominal', axis: { title: categoryField } },
      y: { field: valueField, type: 'quantitative', axis: { title: valueField } },
      color: { field: categoryField, type: 'nominal', legend: null }
    },
    data: { values: data }
  })
};

/**
 * 图表工具函数
 */
export const ChartUtils = {
  // 检测字段类型
  detectFieldType: (data: any[], field: string): 'quantitative' | 'nominal' | 'ordinal' | 'temporal' => {
    if (!data || data.length === 0) return 'nominal';
    
    const sample = data.find(d => d[field] !== null && d[field] !== undefined)?.[field];
    
    if (sample === undefined) return 'nominal';
    
    // 检查是否为日期
    if (sample instanceof Date || (!isNaN(Date.parse(sample)) && isNaN(Number(sample)))) {
      return 'temporal';
    }
    
    // 检查是否为数字
    if (typeof sample === 'number' || !isNaN(Number(sample))) {
      return 'quantitative';
    }
    
    // 检查是否为有序分类
    const uniqueValues = [...new Set(data.map(d => d[field]).filter(v => v !== null && v !== undefined))];
    if (uniqueValues.length <= 10 && uniqueValues.every(v => !isNaN(Number(v)))) {
      return 'ordinal';
    }
    
    return 'nominal';
  },

  // 自动选择图表类型
  suggestChartType: (data: any[], xField: string, yField?: string): string => {
    if (!data || data.length === 0) return 'bar';
    
    const xType = ChartUtils.detectFieldType(data, xField);
    const yType = yField ? ChartUtils.detectFieldType(data, yField) : null;
    
    // 单变量
    if (!yField) {
      if (xType === 'quantitative') {
        return 'histogram';
      }
      return 'bar';
    }
    
    // 双变量
    if (xType === 'temporal' && yType === 'quantitative') {
      return 'line';
    }
    
    if (xType === 'nominal' && yType === 'quantitative') {
      return 'bar';
    }
    
    if (xType === 'quantitative' && yType === 'quantitative') {
      return 'scatter';
    }
    
    if (xType === 'nominal' && yType === 'nominal') {
      return 'heatmap';
    }
    
    return 'bar';
  },

  // 生成自适应图表规范
  generateAdaptiveSpec: (data: any[], xField: string, yField?: string, chartType?: string): any => {
    const type = chartType || ChartUtils.suggestChartType(data, xField, yField);
    
    switch (type) {
      case 'bar':
        return ChartTemplates.bar(data, xField, yField || 'count');
      case 'line':
        return ChartTemplates.line(data, xField, yField!);
      case 'scatter':
        return ChartTemplates.scatter(data, xField, yField!);
      case 'pie':
        return ChartTemplates.pie(data, xField, yField || 'count');
      case 'area':
        return ChartTemplates.area(data, xField, yField!);
      case 'histogram':
        return ChartTemplates.histogram(data, xField);
      case 'heatmap':
        return ChartTemplates.heatmap(data, xField, yField!, 'value');
      case 'boxplot':
        return ChartTemplates.boxplot(data, xField, yField!);
      default:
        return ChartTemplates.bar(data, xField, yField || 'count');
    }
  }
};