/**
 * 图表预览组件
 */

import React, { useState, useEffect, useMemo } from 'react';
import { VegaLiteChart, ChartUtils } from './VegaLiteChart';
import { ChartConfig } from './ChartSelector';
import { Eye, EyeOff, Download, Maximize2, RefreshCw, AlertCircle } from 'lucide-react';

export interface ChartPreviewProps {
  data: any[];
  config: ChartConfig;
  className?: string;
  showControls?: boolean;
  onSpecChange?: (spec: any) => void;
  onError?: (error: Error) => void;
}

export const ChartPreview: React.FC<ChartPreviewProps> = ({
  data,
  config,
  className = '',
  showControls = true,
  onSpecChange,
  onError
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // 生成Vega-Lite规范
  const vegaSpec = useMemo(() => {
    try {
      setError(null);
      
      if (!data || data.length === 0) {
        return null;
      }

      if (!config.xField) {
        setError('请选择X轴字段');
        return null;
      }

      // 根据图表类型生成规范
      let spec: any;
      
      switch (config.type) {
        case 'bar':
          if (!config.yField) {
            setError('柱状图需要Y轴字段');
            return null;
          }
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: 'bar',
            encoding: {
              x: { 
                field: config.xField, 
                type: ChartUtils.detectFieldType(data, config.xField),
                axis: { title: config.xField }
              },
              y: { 
                field: config.yField, 
                type: ChartUtils.detectFieldType(data, config.yField),
                axis: { title: config.yField }
              }
            }
          };
          if (config.colorField) {
            spec.encoding.color = {
              field: config.colorField,
              type: ChartUtils.detectFieldType(data, config.colorField)
            };
          }
          break;

        case 'line':
          if (!config.yField) {
            setError('折线图需要Y轴字段');
            return null;
          }
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: { type: 'line', point: true },
            encoding: {
              x: { 
                field: config.xField, 
                type: ChartUtils.detectFieldType(data, config.xField),
                axis: { title: config.xField }
              },
              y: { 
                field: config.yField, 
                type: ChartUtils.detectFieldType(data, config.yField),
                axis: { title: config.yField }
              }
            }
          };
          if (config.colorField) {
            spec.encoding.color = {
              field: config.colorField,
              type: ChartUtils.detectFieldType(data, config.colorField)
            };
          }
          break;

        case 'scatter':
          if (!config.yField) {
            setError('散点图需要Y轴字段');
            return null;
          }
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: 'circle',
            encoding: {
              x: { 
                field: config.xField, 
                type: ChartUtils.detectFieldType(data, config.xField),
                axis: { title: config.xField }
              },
              y: { 
                field: config.yField, 
                type: ChartUtils.detectFieldType(data, config.yField),
                axis: { title: config.yField }
              }
            }
          };
          if (config.colorField) {
            spec.encoding.color = {
              field: config.colorField,
              type: ChartUtils.detectFieldType(data, config.colorField)
            };
          }
          if (config.sizeField) {
            spec.encoding.size = {
              field: config.sizeField,
              type: ChartUtils.detectFieldType(data, config.sizeField)
            };
          }
          break;

        case 'pie':
          const valueField = config.yField || 'count';
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: { type: 'arc', innerRadius: 0 },
            encoding: {
              theta: { 
                field: valueField, 
                type: 'quantitative'
              },
              color: { 
                field: config.xField, 
                type: ChartUtils.detectFieldType(data, config.xField)
              },
              tooltip: [
                { field: config.xField, type: ChartUtils.detectFieldType(data, config.xField) },
                { field: valueField, type: 'quantitative' }
              ]
            }
          };
          break;

        case 'area':
          if (!config.yField) {
            setError('面积图需要Y轴字段');
            return null;
          }
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: 'area',
            encoding: {
              x: { 
                field: config.xField, 
                type: ChartUtils.detectFieldType(data, config.xField),
                axis: { title: config.xField }
              },
              y: { 
                field: config.yField, 
                type: ChartUtils.detectFieldType(data, config.yField),
                axis: { title: config.yField }
              }
            }
          };
          if (config.colorField) {
            spec.encoding.color = {
              field: config.colorField,
              type: ChartUtils.detectFieldType(data, config.colorField)
            };
          }
          break;

        case 'histogram':
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: 'bar',
            encoding: {
              x: {
                bin: { maxbins: 20 },
                field: config.xField,
                type: 'quantitative',
                axis: { title: config.xField }
              },
              y: {
                aggregate: 'count',
                type: 'quantitative',
                axis: { title: 'Count' }
              }
            }
          };
          break;

        case 'heatmap':
          if (!config.yField) {
            setError('热力图需要Y轴字段');
            return null;
          }
          const heatValueField = config.colorField || 'count';
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: 'rect',
            encoding: {
              x: { 
                field: config.xField, 
                type: ChartUtils.detectFieldType(data, config.xField),
                axis: { title: config.xField }
              },
              y: { 
                field: config.yField, 
                type: ChartUtils.detectFieldType(data, config.yField),
                axis: { title: config.yField }
              },
              color: {
                field: heatValueField,
                type: 'quantitative',
                scale: { scheme: 'blues' }
              }
            }
          };
          break;

        case 'boxplot':
          if (!config.yField) {
            setError('箱线图需要Y轴字段');
            return null;
          }
          spec = {
            $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
            mark: { type: 'boxplot', extent: 'min-max' },
            encoding: {
              x: { 
                field: config.xField, 
                type: ChartUtils.detectFieldType(data, config.xField),
                axis: { title: config.xField }
              },
              y: { 
                field: config.yField, 
                type: ChartUtils.detectFieldType(data, config.yField),
                axis: { title: config.yField }
              }
            }
          };
          break;

        default:
          setError(`不支持的图表类型: ${config.type}`);
          return null;
      }

      // 添加标题
      if (config.title) {
        spec.title = {
          text: config.title,
          fontSize: 16,
          fontWeight: 'bold'
        };
      }

      // 设置尺寸
      if (config.width) {
        spec.width = config.width;
      }
      if (config.height) {
        spec.height = config.height;
      }

      // 添加数据
      spec.data = { values: data };

      // 通知父组件规范变化
      onSpecChange?.(spec);

      return spec;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      onError?.(err instanceof Error ? err : new Error(errorMessage));
      return null;
    }
  }, [data, config, onSpecChange, onError]);

  const handleRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleDownload = () => {
    if (!vegaSpec) return;
    
    const dataStr = JSON.stringify(vegaSpec, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chart-spec-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  if (!isVisible) {
    return (
      <div className={`flex items-center justify-center p-4 border-2 border-dashed border-gray-300 rounded-lg ${className}`}>
        <button
          onClick={() => setIsVisible(true)}
          className="flex items-center space-x-2 text-gray-500 hover:text-gray-700"
        >
          <Eye className="w-5 h-5" />
          <span>显示图表预览</span>
        </button>
      </div>
    );
  }

  const chartContent = (
    <div className="relative">
      {/* 控制栏 */}
      {showControls && (
        <div className="flex items-center justify-between p-2 bg-gray-50 border-b">
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700">
              图表预览 ({config.type})
            </span>
            {data && (
              <span className="text-xs text-gray-500">
                {data.length} 条记录
              </span>
            )}
          </div>
          <div className="flex items-center space-x-1">
            <button
              onClick={handleRefresh}
              className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded"
              title="刷新"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleDownload}
              className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded"
              title="下载规范"
              disabled={!vegaSpec}
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={toggleFullscreen}
              className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded"
              title="全屏"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsVisible(false)}
              className="p-1 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded"
              title="隐藏"
            >
              <EyeOff className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 图表内容 */}
      <div className="p-4">
        {error ? (
          <div className="flex items-center justify-center p-8 text-center">
            <div>
              <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
              <div className="text-red-600 font-medium mb-1">图表配置错误</div>
              <div className="text-red-500 text-sm">{error}</div>
            </div>
          </div>
        ) : !data || data.length === 0 ? (
          <div className="flex items-center justify-center p-8 text-center text-gray-500">
            <div>
              <div className="text-lg mb-2">📊</div>
              <div>暂无数据</div>
              <div className="text-sm mt-1">请先连接数据源</div>
            </div>
          </div>
        ) : !vegaSpec ? (
          <div className="flex items-center justify-center p-8 text-center text-gray-500">
            <div>
              <div className="text-lg mb-2">⚙️</div>
              <div>请配置图表参数</div>
              <div className="text-sm mt-1">选择字段和图表类型</div>
            </div>
          </div>
        ) : (
          <VegaLiteChart
            key={refreshKey}
            spec={vegaSpec}
            data={data}
            width={config.width}
            height={config.height}
            theme={config.theme}
            onError={(err) => {
              setError(err.message);
              onError?.(err);
            }}
            className="w-full"
          />
        )}
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-white">
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="text-lg font-semibold">图表预览 - 全屏模式</h2>
            <button
              onClick={toggleFullscreen}
              className="px-4 py-2 text-gray-600 hover:text-gray-800"
            >
              退出全屏
            </button>
          </div>
          <div className="flex-1 overflow-auto">
            {chartContent}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`border border-gray-200 rounded-lg bg-white ${className}`}>
      {chartContent}
    </div>
  );
};