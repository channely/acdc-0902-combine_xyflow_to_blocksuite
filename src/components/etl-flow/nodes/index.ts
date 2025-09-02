import { Node, NodeTypes } from '@xyflow/react';
import { ETLDataSourceNode } from './ETLDataSourceNode';
import { ETLTransformNode } from './ETLTransformNode';
import { ETLVisualizationNode } from './ETLVisualizationNode';
import { ETLConditionNode } from './ETLConditionNode';
import { ETLOutputNode } from './ETLOutputNode';

// 导出所有节点组件
export {
  ETLDataSourceNode,
  ETLTransformNode,
  ETLVisualizationNode,
  ETLConditionNode,
  ETLOutputNode
};

// ETL节点类型枚举
export enum ETLNodeType {
  DATA_SOURCE = 'etl-data-source',
  TRANSFORM = 'etl-transform',
  VISUALIZATION = 'etl-visualization',
  CONDITION = 'etl-condition',
  OUTPUT = 'etl-output'
}

// ReactFlow节点类型映射
export const nodeTypes: NodeTypes = {
  [ETLNodeType.DATA_SOURCE]: ETLDataSourceNode,
  [ETLNodeType.TRANSFORM]: ETLTransformNode,
  [ETLNodeType.VISUALIZATION]: ETLVisualizationNode,
  [ETLNodeType.CONDITION]: ETLConditionNode,
  [ETLNodeType.OUTPUT]: ETLOutputNode
};

// 节点创建工厂函数
export const createETLNode = (
  type: ETLNodeType,
  position: { x: number; y: number },
  data: any
): Node => {
  return {
    id: `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type,
    position,
    data,
    dragHandle: '.drag-handle'
  };
};

// 默认节点数据工厂
export const createDefaultNodeData = (type: ETLNodeType) => {
  const baseData = {
    status: 'idle' as const,
    executionData: {},
    readOnly: false
  };

  switch (type) {
    case ETLNodeType.DATA_SOURCE:
      return {
        ...baseData,
        config: {
          name: '数据源',
          description: '',
          dataSourceType: 'csv' as const,
          parameters: {}
        }
      };

    case ETLNodeType.TRANSFORM:
      return {
        ...baseData,
        config: {
          name: '数据转换',
          description: '',
          transformType: 'filter' as const,
          parameters: {}
        }
      };

    case ETLNodeType.VISUALIZATION:
      return {
        ...baseData,
        config: {
          name: '数据可视化',
          description: '',
          chartType: 'bar' as const,
          parameters: {
            title: '图表标题',
            width: 400,
            height: 300
          }
        }
      };

    case ETLNodeType.CONDITION:
      return {
        ...baseData,
        config: {
          name: '条件判断',
          description: '',
          conditions: [],
          logicalOperator: 'AND' as const,
          parameters: {}
        }
      };

    case ETLNodeType.OUTPUT:
      return {
        ...baseData,
        config: {
          name: '数据输出',
          description: '',
          outputType: 'file' as const,
          parameters: {
            fileName: 'output.csv',
            fileFormat: 'csv' as const
          }
        }
      };

    default:
      return baseData;
  }
};

// 节点验证函数
export const validateNodeData = (type: ETLNodeType, data: any): boolean => {
  if (!data || !data.config) {
    return false;
  }

  const { config } = data;

  switch (type) {
    case ETLNodeType.DATA_SOURCE:
      return !!(config.name && config.dataSourceType);

    case ETLNodeType.TRANSFORM:
      return !!(config.name && config.transformType);

    case ETLNodeType.VISUALIZATION:
      return !!(config.name && config.chartType);

    case ETLNodeType.CONDITION:
      return !!(config.name && Array.isArray(config.conditions));

    case ETLNodeType.OUTPUT:
      return !!(config.name && config.outputType);

    default:
      return false;
  }
};

// 节点图标映射
export const getNodeIcon = (type: ETLNodeType): string => {
  switch (type) {
    case ETLNodeType.DATA_SOURCE:
      return '📊';
    case ETLNodeType.TRANSFORM:
      return '⚙️';
    case ETLNodeType.VISUALIZATION:
      return '📈';
    case ETLNodeType.CONDITION:
      return '🔀';
    case ETLNodeType.OUTPUT:
      return '💾';
    default:
      return '❓';
  }
};

// 节点颜色映射
export const getNodeColor = (type: ETLNodeType): string => {
  switch (type) {
    case ETLNodeType.DATA_SOURCE:
      return '#3B82F6'; // blue
    case ETLNodeType.TRANSFORM:
      return '#10B981'; // green
    case ETLNodeType.VISUALIZATION:
      return '#F59E0B'; // yellow
    case ETLNodeType.CONDITION:
      return '#8B5CF6'; // purple
    case ETLNodeType.OUTPUT:
      return '#EF4444'; // red
    default:
      return '#6B7280'; // gray
  }
};

// 节点类型显示名称
export const getNodeTypeName = (type: ETLNodeType): string => {
  switch (type) {
    case ETLNodeType.DATA_SOURCE:
      return '数据源';
    case ETLNodeType.TRANSFORM:
      return '数据转换';
    case ETLNodeType.VISUALIZATION:
      return '数据可视化';
    case ETLNodeType.CONDITION:
      return '条件判断';
    case ETLNodeType.OUTPUT:
      return '数据输出';
    default:
      return '未知节点';
  }
};