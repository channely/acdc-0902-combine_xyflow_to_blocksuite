/**
 * 数据源处理器
 */

import { BaseProcessor } from './BaseProcessor';
import { DataSet, DataSourceConfig, DataRecord } from '../types';

export class DataSourceProcessor extends BaseProcessor {
  private sourceConfig: DataSourceConfig;

  constructor(nodeId: string, config: DataSourceConfig, context: any) {
    super(nodeId, config, context);
    this.sourceConfig = config;
  }

  protected getNodeType(): string {
    return 'data_source';
  }

  protected async validateInput(): Promise<void> {
    // 数据源节点不需要输入数据验证
  }

  protected async process(): Promise<DataSet> {
    this.info(`开始加载数据源: ${this.sourceConfig.type}`);

    switch (this.sourceConfig.type) {
      case 'csv':
        return await this.processCsv();
      case 'json':
        return await this.processJson();
      case 'api':
        return await this.processApi();
      case 'database':
        return await this.processDatabase();
      case 'file':
        return await this.processFile();
      default:
        throw new Error(`不支持的数据源类型: ${this.sourceConfig.type}`);
    }
  }

  /**
   * 处理CSV数据
   */
  private async processCsv(): Promise<DataSet> {
    const csvConfig = this.sourceConfig.csvConfig || {};
    const delimiter = csvConfig.delimiter || ',';
    const hasHeader = csvConfig.hasHeader !== false;
    
    // 这里应该从实际的CSV文件或数据中读取
    // 为了演示，我们返回模拟数据
    const mockCsvData = [
      { id: '1', name: 'Alice', age: '25', city: 'New York' },
      { id: '2', name: 'Bob', age: '30', city: 'San Francisco' },
      { id: '3', name: 'Charlie', age: '35', city: 'Chicago' }
    ];

    this.info(`CSV数据加载完成，共 ${mockCsvData.length} 条记录`);
    return mockCsvData;
  }

  /**
   * 处理JSON数据
   */
  private async processJson(): Promise<DataSet> {
    const jsonConfig = this.sourceConfig.jsonConfig || {};
    
    // 模拟JSON数据
    const mockJsonData = [
      { id: 1, product: 'Laptop', price: 999.99, category: 'Electronics' },
      { id: 2, product: 'Phone', price: 599.99, category: 'Electronics' },
      { id: 3, product: 'Book', price: 19.99, category: 'Education' }
    ];

    // 如果指定了JSONPath，应该在这里应用
    if (jsonConfig.path) {
      this.info(`应用JSONPath: ${jsonConfig.path}`);
      // 这里应该实现JSONPath解析逻辑
    }

    this.info(`JSON数据加载完成，共 ${mockJsonData.length} 条记录`);
    return mockJsonData;
  }

  /**
   * 处理API数据
   */
  private async processApi(): Promise<DataSet> {
    const apiConfig = this.sourceConfig.apiConfig;
    if (!apiConfig) {
      throw new Error('API配置不能为空');
    }

    try {
      this.info(`调用API: ${apiConfig.method || 'GET'} ${apiConfig.url}`);
      
      const response = await fetch(apiConfig.url, {
        method: apiConfig.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...apiConfig.headers
        },
        body: apiConfig.body ? JSON.stringify(apiConfig.body) : undefined
      });

      if (!response.ok) {
        throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
      }

      let data: any;
      switch (apiConfig.responseType || 'json') {
        case 'json':
          data = await response.json();
          break;
        case 'text':
          data = await response.text();
          break;
        default:
          data = await response.json();
      }

      // 确保返回的是数组格式
      const resultData = Array.isArray(data) ? data : [data];
      
      this.info(`API数据加载完成，共 ${resultData.length} 条记录`);
      return resultData;
      
    } catch (error) {
      this.error('API请求失败', error);
      throw error;
    }
  }

  /**
   * 处理数据库数据
   */
  private async processDatabase(): Promise<DataSet> {
    const dbConfig = this.sourceConfig.databaseConfig;
    if (!dbConfig) {
      throw new Error('数据库配置不能为空');
    }

    this.info(`执行数据库查询: ${dbConfig.query}`);
    
    // 这里应该实现实际的数据库连接和查询逻辑
    // 为了演示，返回模拟数据
    const mockDbData = [
      { user_id: 1, username: 'admin', email: 'admin@example.com', created_at: new Date() },
      { user_id: 2, username: 'user1', email: 'user1@example.com', created_at: new Date() },
      { user_id: 3, username: 'user2', email: 'user2@example.com', created_at: new Date() }
    ];

    this.info(`数据库查询完成，共 ${mockDbData.length} 条记录`);
    return mockDbData;
  }

  /**
   * 处理文件数据
   */
  private async processFile(): Promise<DataSet> {
    const fileConfig = this.sourceConfig.fileConfig;
    if (!fileConfig) {
      throw new Error('文件配置不能为空');
    }

    this.info(`读取文件: ${fileConfig.path}, 格式: ${fileConfig.format}`);
    
    switch (fileConfig.format) {
      case 'csv':
        return await this.processCsv();
      case 'json':
        return await this.processJson();
      case 'excel':
        return await this.processExcel(fileConfig);
      case 'xml':
        return await this.processXml();
      default:
        throw new Error(`不支持的文件格式: ${fileConfig.format}`);
    }
  }

  /**
   * 处理Excel文件
   */
  private async processExcel(fileConfig: any): Promise<DataSet> {
    this.info(`读取Excel文件，工作表: ${fileConfig.sheet || 'Sheet1'}`);
    
    // 模拟Excel数据
    const mockExcelData = [
      { A: 'Name', B: 'Age', C: 'Department', D: 'Salary' },
      { A: 'John', B: 28, C: 'Engineering', D: 75000 },
      { A: 'Jane', B: 32, C: 'Marketing', D: 65000 },
      { A: 'Mike', B: 29, C: 'Sales', D: 55000 }
    ];

    // 转换为标准格式（假设第一行是标题）
    const headers = Object.values(mockExcelData[0]) as string[];
    const data = mockExcelData.slice(1).map(row => {
      const record: DataRecord = {};
      headers.forEach((header, index) => {
        const key = Object.keys(row)[index];
        record[header] = (row as any)[key];
      });
      return record;
    });

    this.info(`Excel数据加载完成，共 ${data.length} 条记录`);
    return data;
  }

  /**
   * 处理XML数据
   */
  private async processXml(): Promise<DataSet> {
    this.info('解析XML数据');
    
    // 模拟XML解析结果
    const mockXmlData = [
      { id: '1', title: 'Article 1', content: 'Content 1', author: 'Author 1' },
      { id: '2', title: 'Article 2', content: 'Content 2', author: 'Author 2' },
      { id: '3', title: 'Article 3', content: 'Content 3', author: 'Author 3' }
    ];

    this.info(`XML数据解析完成，共 ${mockXmlData.length} 条记录`);
    return mockXmlData;
  }

  /**
   * 验证数据源配置
   */
  private validateConfig(): void {
    if (!this.sourceConfig.type) {
      throw new Error('数据源类型不能为空');
    }

    switch (this.sourceConfig.type) {
      case 'api':
        if (!this.sourceConfig.apiConfig?.url) {
          throw new Error('API URL不能为空');
        }
        break;
      case 'database':
        if (!this.sourceConfig.databaseConfig?.connectionString) {
          throw new Error('数据库连接字符串不能为空');
        }
        if (!this.sourceConfig.databaseConfig?.query) {
          throw new Error('数据库查询语句不能为空');
        }
        break;
      case 'file':
        if (!this.sourceConfig.fileConfig?.path) {
          throw new Error('文件路径不能为空');
        }
        break;
    }
  }

  /**
   * 获取数据源统计信息
   */
  async getStatistics(): Promise<any> {
    try {
      const data = await this.process();
      
      const stats = {
        totalRecords: data.length,
        fields: data.length > 0 ? Object.keys(data[0]) : [],
        fieldCount: data.length > 0 ? Object.keys(data[0]).length : 0,
        sampleData: data.slice(0, 3) // 前3条记录作为样本
      };
      
      return stats;
    } catch (error) {
      this.error('获取数据源统计信息失败', error);
      throw error;
    }
  }
}