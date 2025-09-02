/**
 * 可视化处理器
 */

import { BaseProcessor } from './BaseProcessor';
import { DataSet, VisualizationConfig, DataRecord } from '../types';

export class VisualizationProcessor extends BaseProcessor {
  private visualizationConfig: VisualizationConfig;

  constructor(nodeId: string, config: VisualizationConfig, context: any) {
    super(nodeId, config, context);
    this.visualizationConfig = config;
  }

  protected getNodeType(): string {
    return 'visualization';
  }

  protected async process(): Promise<DataSet> {
    const inputData = this.getPrimaryInputData();
    this.info(`开始生成可视化: ${this.visualizationConfig.type}，输入记录数: ${inputData.length}`);

    // 验证数据
    this.validateVisualizationData(inputData);

    // 生成Vega-Lite规范
    const vegaLiteSpec = this.generateVegaLiteSpec(inputData);

    // 返回包含可视化规范的数据
    const result: DataSet = [{
      type: 'visualization',
      chartType: this.visualizationConfig.type,
      spec: vegaLiteSpec,
      data: inputData,
      metadata: {
        recordCount: inputData.length,
        generatedAt: new Date().toISOString(),
        nodeId: this.nodeId
      }
    }];

    this.info(`可视化生成完成: ${this.visualizationConfig.type}`);
    return result;
  }

  /**
   * 验证可视化数据
   */
  private validateVisualizationData(data: DataSet): void {
    if (!data || data.length === 0) {
      throw new Error('可视化数据不能为空');
    }

    const config = this.visualizationConfig;
    const firstRecord = data[0];

    // 验证必需字段
    if (config.dataMapping.x && !this.hasField(firstRecord, config.dataMapping.x)) {
      throw new Error(`X轴字段 '${config.dataMapping.x}' 不存在`);
    }
    
    const yField = Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y;
    if (yField && !this.hasField(firstRecord, yField)) {
      throw new Error(`Y轴字段 '${yField}' 不存在`);
    }
    
    if (config.dataMapping.color && !this.hasField(firstRecord, config.dataMapping.color)) {
      throw new Error(`颜色字段 '${config.dataMapping.color}' 不存在`);
    }
    
    if (config.dataMapping.size && !this.hasField(firstRecord, config.dataMapping.size)) {
      throw new Error(`大小字段 '${config.dataMapping.size}' 不存在`);
    }
  }

  /**
   * 检查字段是否存在
   */
  private hasField(record: DataRecord, field: string): boolean {
    return field.split('.').reduce((obj, key) => obj && obj[key], record) !== undefined;
  }

  /**
   * 生成Vega-Lite规范
   */
  private generateVegaLiteSpec(data: DataSet): any {
    const config = this.visualizationConfig;
    
    const baseSpec = {
      $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
      title: config.title || `${config.type} Chart`,
      width: config.width || 400,
      height: config.height || 300,
      data: {
        values: data
      },
      config: {
        theme: 'default'
      }
    };

    switch (config.type) {
      case 'bar':
        return this.generateBarChart(baseSpec, config);
      case 'line':
        return this.generateLineChart(baseSpec, config);
      case 'scatter':
        return this.generateScatterPlot(baseSpec, config);
      case 'pie':
        return this.generatePieChart(baseSpec, config);
      case 'area':
        return this.generateAreaChart(baseSpec, config);
      case 'histogram':
        return this.generateHistogram(baseSpec, config);
      case 'heatmap':
        return this.generateHeatmap(baseSpec, config);
      case 'table':
       case 'metric':
       case 'gauge':
         // These chart types are supported but not implemented yet
         console.warn(`Chart type '${config.type}' is not implemented yet, falling back to bar chart`);
         return this.generateBarChart(baseSpec, { ...config, type: 'bar' });
      default:
        throw new Error(`不支持的图表类型: ${config.type}`);
    }
  }

  /**
   * 生成柱状图
   */
  private generateBarChart(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'bar',
        tooltip: true
      },
      encoding: {
        x: {
          field: config.dataMapping.x,
          type: this.inferFieldType(config.dataMapping.x!),
          title: config.axes?.x?.title || config.dataMapping.x
        },
        y: {
          field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
          type: this.inferFieldType(Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y!),
          title: config.axes?.y?.title || (Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y)
        },
        ...(config.dataMapping.color && {
            color: {
              field: config.dataMapping.color,
              type: this.inferFieldType(config.dataMapping.color),
              scale: config.style?.colors ? { range: config.style.colors } : undefined
            }
          })
      }
    };
  }

  /**
   * 生成折线图
   */
  private generateLineChart(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'line',
        point: true,
        tooltip: true
      },
      encoding: {
        x: {
          field: config.dataMapping.x,
          type: this.inferFieldType(config.dataMapping.x!),
          title: config.axes?.x?.title || config.dataMapping.x
        },
        y: {
          field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
          type: this.inferFieldType(Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y!),
          title: config.axes?.y?.title || (Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y)
        },
        ...(config.dataMapping.color && {
          color: {
            field: config.dataMapping.color,
            type: this.inferFieldType(config.dataMapping.color),
            scale: config.style?.colors ? { range: config.style.colors } : undefined
          }
        })
      }
    };
  }

  /**
   * 生成散点图
   */
  private generateScatterPlot(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'circle',
        tooltip: true
      },
      encoding: {
          x: {
            field: config.dataMapping.x,
            type: this.inferFieldType(config.dataMapping.x!),
            title: config.axes?.x?.title || config.dataMapping.x
          },
          y: {
            field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
            type: this.inferFieldType(Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y!),
              title: config.axes?.y?.title || (Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y)
          },
          ...(config.dataMapping.size && {
            size: {
              field: config.dataMapping.size,
              type: this.inferFieldType(config.dataMapping.size)
            }
          }),
          ...(config.dataMapping.color && {
            color: {
              field: config.dataMapping.color,
              type: this.inferFieldType(config.dataMapping.color),
              scale: config.style?.colors ? { range: config.style.colors } : undefined
            }
          })
      }
    };
  }

  /**
   * 生成饼图
   */
  private generatePieChart(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'arc',
        tooltip: true
      },
      encoding: {
        theta: {
          field: config.dataMapping.value || (Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y),
          type: 'quantitative'
        },
        color: {
          field: config.dataMapping.category || config.dataMapping.x,
          type: 'nominal',
          scale: config.style?.colors ? { range: config.style.colors } : undefined
        }
      }
    };
  }

  /**
   * 生成面积图
   */
  private generateAreaChart(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'area',
        tooltip: true
      },
      encoding: {
        x: {
          field: config.dataMapping.x,
          type: this.inferFieldType(config.dataMapping.x!),
          title: config.axes?.x?.title || config.dataMapping.x
        },
        y: {
          field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
          type: this.inferFieldType(Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y!),
          title: config.axes?.y?.title || config.dataMapping.y
        },
        ...(config.dataMapping.color && {
          color: {
            field: config.dataMapping.color,
            type: this.inferFieldType(config.dataMapping.color),
            scale: config.style?.colors ? { range: config.style.colors } : undefined
          }
        })
      }
    };
  }

  /**
   * 生成直方图
   */
  private generateHistogram(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'bar',
        tooltip: true
      },
      encoding: {
        x: {
          field: config.dataMapping.x,
          type: 'quantitative',
          bin: true,
          title: config.axes?.x?.title || config.dataMapping.x
        },
        y: {
          aggregate: 'count',
          type: 'quantitative',
          title: 'Count'
        },
        ...(config.dataMapping.color && {
          color: {
            field: config.dataMapping.color,
            type: this.inferFieldType(config.dataMapping.color),
            scale: config.style?.colors ? { range: config.style.colors } : undefined
          }
        })
      }
    };
  }

  /**
   * 生成热力图
   */
  private generateHeatmap(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'rect',
        tooltip: true
      },
      encoding: {
        x: {
          field: config.dataMapping.x,
          type: this.inferFieldType(config.dataMapping.x!),
          title: config.axes?.x?.title || config.dataMapping.x
        },
        y: {
          field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
          type: this.inferFieldType(Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y!),
          title: config.axes?.y?.title || (Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y)
        },
        color: {
          field: config.dataMapping.color || config.dataMapping.size,
          type: 'quantitative',
          scale: config.style?.colors ? { range: config.style.colors } : { scheme: 'viridis' }
        }
      }
    };
  }

  /**
   * 生成箱线图
   */
  private generateBoxplot(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'boxplot',
        tooltip: true
      },
      encoding: {
        x: {
          field: config.dataMapping.x,
          type: this.inferFieldType(config.dataMapping.x!),
          title: config.axes?.x?.title || config.dataMapping.x
        },
        y: {
          field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
          type: 'quantitative',
          title: config.axes?.y?.title || (Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y)
        },
        ...(config.dataMapping.color && {
            color: {
              field: config.dataMapping.color,
              type: this.inferFieldType(config.dataMapping.color)
            }
          })
      }
    };
  }

  /**
   * 生成小提琴图
   */
  private generateViolinPlot(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      transform: [
        {
          density: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
          groupby: config.dataMapping.x ? [config.dataMapping.x] : [],
          extent: undefined
        }
      ],
      mark: {
        type: 'area',
        tooltip: true
      },
      encoding: {
        x: {
          field: 'value',
          type: 'quantitative',
          title: config.axes?.y?.title || config.dataMapping.y
        },
        y: {
          field: 'density',
          type: 'quantitative'
        },
        ...(config.dataMapping.x && {
          x: {
            field: config.dataMapping.x,
            type: this.inferFieldType(config.dataMapping.x)
          }
        })
      }
    };
  }

  /**
   * 生成树图
   */
  private generateTreemap(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'rect',
        tooltip: true
      },
      transform: [
        {
          nest: [config.dataMapping.x!]
        },
        {
          treemap: {
            field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
            sort: { field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y, order: 'descending' },
            size: [{ signal: 'width' }, { signal: 'height' }]
          }
        }
      ],
      encoding: {
        x: { field: 'x0', type: 'quantitative' },
        x2: { field: 'x1', type: 'quantitative' },
        y: { field: 'y0', type: 'quantitative' },
        y2: { field: 'y1', type: 'quantitative' },
        color: {
          field: config.dataMapping.y,
          type: 'quantitative',
          scale: config.style?.colors ? { range: config.style.colors } : { scheme: 'category20' }
        }
      }
    };
  }

  /**
   * 生成旭日图
   */
  private generateSunburst(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      mark: {
        type: 'arc',
        tooltip: true,
        innerRadius: 20,
        stroke: '#fff'
      },
      transform: [
        {
          nest: [config.dataMapping.x!]
        },
        {
          partition: {
            field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
            sort: { field: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y, order: 'descending' },
            size: [{ signal: '2 * PI' }, { signal: 'min(width, height) / 2' }]
          }
        }
      ],
      encoding: {
        theta: { field: 'startAngle', type: 'quantitative' },
        theta2: { field: 'endAngle', type: 'quantitative' },
        radius: { field: 'r0', type: 'quantitative' },
        radius2: { field: 'r1', type: 'quantitative' },
        color: {
            field: 'depth',
            type: 'ordinal',
            scale: config.style?.colors ? { range: config.style.colors } : { scheme: 'category20' }
          }
      }
    };
  }

  /**
   * 生成桑基图
   */
  private generateSankey(baseSpec: any, config: VisualizationConfig): any {
    return {
      ...baseSpec,
      transform: [
        {
          sankey: {
            links: {
              source: config.dataMapping.x!,
              target: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y!,
              value: config.dataMapping.size!
            }
          }
        }
      ],
      resolve: {
        scale: {
          color: 'independent'
        }
      },
      layer: [
        {
          mark: {
            type: 'path',
            stroke: '#ccc',
            strokeWidth: 2,
            tooltip: true
          },
          encoding: {
            path: { field: 'path' },
            strokeWidth: {
              field: 'value',
              type: 'quantitative'
            }
          }
        },
        {
          mark: {
            type: 'rect',
            tooltip: true
          },
          encoding: {
            x: { field: 'x0', type: 'quantitative' },
            x2: { field: 'x1', type: 'quantitative' },
            y: { field: 'y0', type: 'quantitative' },
            y2: { field: 'y1', type: 'quantitative' },
            color: {
              field: 'category',
              type: 'nominal',
              scale: config.style?.colors ? { range: config.style.colors } : { scheme: 'category20' }
            }
          }
        }
      ]
    };
  }

  /**
   * 推断字段类型
   */
  private inferFieldType(field: string): 'quantitative' | 'ordinal' | 'nominal' | 'temporal' {
    // 简单的类型推断逻辑
    const inputData = this.getPrimaryInputData();
    if (inputData.length === 0) return 'nominal';
    
    const sampleValue = this.getFieldValue(inputData[0], field);
    
    if (typeof sampleValue === 'number') {
      return 'quantitative';
    }
    
    if (sampleValue instanceof Date || 
        (typeof sampleValue === 'string' && !isNaN(Date.parse(sampleValue)))) {
      return 'temporal';
    }
    
    // 检查是否为有序分类数据
    const uniqueValues = new Set(inputData.map(record => this.getFieldValue(record, field)));
    if (uniqueValues.size <= 10 && this.isOrderedCategory(Array.from(uniqueValues))) {
      return 'ordinal';
    }
    
    return 'nominal';
  }

  /**
   * 检查是否为有序分类
   */
  private isOrderedCategory(values: any[]): boolean {
    // 简单检查：如果所有值都是数字或者看起来像等级
    return values.every(v => 
      typeof v === 'number' || 
      /^(low|medium|high|small|large|xs|s|m|l|xl|xxl)$/i.test(String(v))
    );
  }

  /**
   * 获取图表统计信息
   */
  public getChartStats(): any {
    const inputData = this.getPrimaryInputData();
    const config = this.visualizationConfig;
    
    return {
      recordCount: inputData.length,
      chartType: config.type,
      fields: {
        x: config.dataMapping.x,
        y: Array.isArray(config.dataMapping.y) ? config.dataMapping.y[0] : config.dataMapping.y,
        color: config.dataMapping.color,
        size: config.dataMapping.size
      },
      dimensions: {
        width: config.width || 400,
        height: config.height || 300
      }
    };
  }
}