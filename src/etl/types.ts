/**
 * ETL数据处理类型定义
 */

// 数据类型
export type DataValue = string | number | boolean | null | undefined | Date | DataRecord | DataValue[];

export interface DataRecord {
  [key: string]: DataValue;
}

export type DataSet = DataRecord[];

// 数据源配置
export interface DataSourceConfig {
  type: 'csv' | 'json' | 'api' | 'database' | 'file';
  name: string;
  description?: string;
  
  // CSV配置
  csvConfig?: {
    delimiter?: string;
    hasHeader?: boolean;
    encoding?: string;
  };
  
  // JSON配置
  jsonConfig?: {
    path?: string; // JSONPath表达式
  };
  
  // API配置
  apiConfig?: {
    url: string;
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    headers?: Record<string, string>;
    body?: any;
    responseType?: 'json' | 'text' | 'xml';
    pagination?: {
      type: 'offset' | 'cursor' | 'page';
      pageSize?: number;
      totalPages?: number;
    };
  };
  
  // 数据库配置
  databaseConfig?: {
    connectionString: string;
    query: string;
    parameters?: Record<string, any>;
  };
  
  // 文件配置
  fileConfig?: {
    path: string;
    format: 'csv' | 'json' | 'xml' | 'excel';
    sheet?: string; // Excel工作表名
  };
}

// 转换配置
export interface TransformConfig {
  type: 'filter' | 'map' | 'aggregate' | 'sort' | 'join' | 'group' | 'pivot' | 'custom';
  name: string;
  description?: string;
  
  // 过滤配置
  filterConfig?: {
    conditions: FilterCondition[];
    logic: 'AND' | 'OR';
  };
  
  // 映射配置
  mapConfig?: {
    mappings: FieldMapping[];
    removeUnmapped?: boolean;
  };
  
  // 聚合配置
  aggregateConfig?: {
    groupBy: string[];
    aggregations: Aggregation[];
  };
  
  // 排序配置
  sortConfig?: {
    fields: SortField[];
  };
  
  // 连接配置
  joinConfig?: {
    type: 'inner' | 'left' | 'right' | 'full';
    leftKey: string;
    rightKey: string;
    rightDataSource: string;
  };
  
  // 分组配置
  groupConfig?: {
    groupBy: string[];
    aggregations?: Aggregation[];
  };
  
  // 透视配置
  pivotConfig?: {
    index: string[];
    columns: string;
    values: string[];
    aggFunc?: 'sum' | 'count' | 'avg' | 'min' | 'max';
  };
  
  // 自定义配置
  customConfig?: {
    code: string; // JavaScript代码
    inputSchema?: DataSchema;
    outputSchema?: DataSchema;
  };
}

// 过滤条件
export interface FilterCondition {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains' | 'startsWith' | 'endsWith' | 'regex' | 'isNull' | 'isNotNull';
  value: DataValue;
  caseSensitive?: boolean;
}

// 字段映射
export interface FieldMapping {
  source: string;
  target: string;
  transform?: {
    type: 'cast' | 'format' | 'calculate' | 'lookup';
    config: any;
  };
}

// 聚合
export interface Aggregation {
  field: string;
  function: 'sum' | 'count' | 'avg' | 'min' | 'max' | 'first' | 'last' | 'distinct';
  alias?: string;
}

// 排序字段
export interface SortField {
  field: string;
  direction: 'asc' | 'desc';
  nullsFirst?: boolean;
}

// 数据模式
export interface DataSchema {
  fields: DataField[];
}

export interface DataField {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'object' | 'array';
  nullable?: boolean;
  description?: string;
  constraints?: {
    min?: number;
    max?: number;
    pattern?: string;
    enum?: any[];
  };
}

// 输出配置
export interface OutputConfig {
  type: 'file' | 'database' | 'api' | 'email' | 'webhook' | 'storage';
  name: string;
  description?: string;
  
  // 文件输出配置
  fileConfig?: {
    path: string;
    format: 'csv' | 'json' | 'xml' | 'excel';
    overwrite?: boolean;
    compression?: 'gzip' | 'zip';
  };
  
  // 数据库输出配置
  databaseConfig?: {
    connectionString: string;
    table: string;
    mode: 'insert' | 'update' | 'upsert' | 'replace';
    batchSize?: number;
  };
  
  // API输出配置
  apiConfig?: {
    url: string;
    method: 'POST' | 'PUT' | 'PATCH';
    headers?: Record<string, string>;
    batchSize?: number;
    retryConfig?: {
      maxRetries: number;
      backoffMs: number;
    };
  };
  
  // 邮件输出配置
  emailConfig?: {
    to: string[];
    cc?: string[];
    bcc?: string[];
    subject: string;
    body?: string;
    attachmentFormat?: 'csv' | 'json' | 'excel';
  };
  
  // Webhook配置
  webhookConfig?: {
    url: string;
    method?: 'POST' | 'PUT';
    headers?: Record<string, string>;
    secret?: string;
  };
  
  // 存储配置
  storageConfig?: {
    provider: 's3' | 'gcs' | 'azure' | 'local';
    bucket?: string;
    path: string;
    credentials?: any;
  };
}

// 可视化配置
export interface VisualizationConfig {
  type: 'bar' | 'line' | 'pie' | 'scatter' | 'area' | 'histogram' | 'heatmap' | 'table' | 'metric' | 'gauge';
  title?: string;
  description?: string;
  width?: number;
  height?: number;
  
  // 数据映射
  dataMapping: {
    x?: string;
    y?: string | string[];
    color?: string;
    size?: string;
    category?: string;
    value?: string;
  };
  
  // 坐标轴配置
  axes?: {
    x?: AxisConfig;
    y?: AxisConfig;
  };
  
  // 图例配置
  legend?: {
    show?: boolean;
    position?: 'top' | 'bottom' | 'left' | 'right';
  };
  
  // 交互配置
  interaction?: {
    zoom?: boolean;
    pan?: boolean;
    brush?: boolean;
    tooltip?: boolean;
  };
  
  // 样式配置
  style?: {
    colors?: string[];
    opacity?: number;
    strokeWidth?: number;
  };
  
  // Vega-Lite规范
  vegaLiteSpec?: any;
}

export interface AxisConfig {
  title?: string;
  scale?: 'linear' | 'log' | 'time' | 'ordinal';
  domain?: [number, number] | string[];
  format?: string;
  grid?: boolean;
}

// 条件配置
export interface ConditionConfig {
  name: string;
  description?: string;
  conditions: ConditionGroup[];
  logic: 'AND' | 'OR';
  
  // 输出配置
  trueOutput?: string;
  falseOutput?: string;
  
  // 处理配置
  handleNull?: 'true' | 'false' | 'skip';
  caseSensitive?: boolean;
  useIndex?: boolean;
}

export interface ConditionGroup {
  conditions: FilterCondition[];
  logic: 'AND' | 'OR';
}

// 执行状态
export type ExecutionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface ExecutionResult {
  status: ExecutionStatus;
  startTime?: number;
  endTime?: number;
  duration?: number;
  recordsProcessed?: number;
  recordsOutput?: number;
  error?: string;
  warnings?: string[];
  metadata?: Record<string, any>;
}

// 节点执行上下文
export interface NodeExecutionContext {
  nodeId: string;
  workflowId: string;
  executionId: string;
  inputData: DataSet[];
  config: any;
  metadata: Record<string, any>;
  logger: {
    info: (message: string, data?: any) => void;
    warn: (message: string, data?: any) => void;
    error: (message: string, error?: any) => void;
  };
}

// 工作流执行上下文
export interface WorkflowExecutionContext {
  workflowId: string;
  executionId: string;
  userId?: string;
  parameters?: Record<string, any>;
  startTime: number;
  timeout?: number;
  logger: {
    info: (message: string, data?: any) => void;
    warn: (message: string, data?: any) => void;
    error: (message: string, error?: any) => void;
  };
}