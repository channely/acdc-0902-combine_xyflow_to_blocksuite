/**
 * 输出处理器
 */

import { BaseProcessor } from './BaseProcessor';
import { DataSet, OutputConfig, DataRecord } from '../types';

export class OutputProcessor extends BaseProcessor {
  private outputConfig: OutputConfig;

  constructor(nodeId: string, config: OutputConfig, context: any) {
    super(nodeId, config, context);
    this.outputConfig = config;
  }

  protected getNodeType(): string {
    return 'output';
  }

  protected async process(): Promise<DataSet> {
    const inputData = this.getPrimaryInputData();
    this.info(`开始输出数据: ${this.outputConfig.type}，输入记录数: ${inputData.length}`);

    let result: DataSet;

    switch (this.outputConfig.type) {
      case 'file':
        result = await this.processFileOutput(inputData);
        break;
      case 'database':
        result = await this.processDatabaseOutput(inputData);
        break;
      case 'api':
        result = await this.processApiOutput(inputData);
        break;
      // console and download output types not supported in current config type
      case 'email':
        result = await this.processEmailOutput(inputData);
        break;
      case 'webhook':
        result = await this.processWebhookOutput(inputData);
        break;
      case 'storage':
        result = await this.processStorageOutput(inputData);
        break;
      default:
        throw new Error(`不支持的输出类型: ${this.outputConfig.type}`);
    }

    this.info(`数据输出完成`);
    return result;
  }

  /**
   * 文件输出处理
   */
  private async processFileOutput(data: DataSet): Promise<DataSet> {
    const fileConfig = this.outputConfig.fileConfig;
    if (!fileConfig) {
      throw new Error('文件输出配置不能为空');
    }

    let content: string;
    let mimeType: string;
    let filename: string;

    switch (fileConfig.format) {
      case 'csv':
        content = this.convertToCSV(data);
        mimeType = 'text/csv';
        filename = 'output.csv'; // Default filename
        break;
      case 'json':
        content = JSON.stringify(data, null, 2); // Default pretty format
        mimeType = 'application/json';
        filename = 'output.json'; // Default filename
        break;
      case 'xml':
        content = this.convertToXML(data);
        mimeType = 'application/xml';
        filename = 'output.xml'; // Default filename
        break;
      case 'excel':
        content = this.convertToExcel(data);
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        filename = 'output.xlsx'; // Default filename
        break;
      // txt format not supported in current config type
      default:
        throw new Error(`不支持的文件格式: ${fileConfig.format}`);
    }

    // 模拟文件保存
    this.info(`文件已生成: ${filename} (${content.length} 字符)`);

    return [{
      type: 'file_output',
      filename,
      content,
      mimeType,
      size: content.length,
      recordCount: data.length,
      generatedAt: new Date().toISOString()
    }];
  }

  /**
   * 数据库输出处理
   */
  private async processDatabaseOutput(data: DataSet): Promise<DataSet> {
    const dbConfig = this.outputConfig.databaseConfig;
    if (!dbConfig) {
      throw new Error('数据库输出配置不能为空');
    }

    // 模拟数据库操作
    this.info(`连接数据库: ${dbConfig.connectionString}`);
    
    let affectedRows = 0;
    
    switch (dbConfig.mode) { // Use mode instead of operation
      case 'insert':
        affectedRows = await this.simulateInsert(data, dbConfig);
        break;
      case 'update':
        affectedRows = await this.simulateUpdate(data, dbConfig);
        break;
      case 'upsert':
        affectedRows = await this.simulateUpsert(data, dbConfig);
        break;
      // delete operation not supported in current config type
      default:
        throw new Error(`不支持的数据库操作: ${dbConfig.mode}`);
    }

    return [{
      type: 'database_output',
      operation: dbConfig.mode,
      table: dbConfig.table,
      affectedRows,
      recordCount: data.length,
      executedAt: new Date().toISOString()
    }];
  }

  /**
   * API输出处理
   */
  private async processApiOutput(data: DataSet): Promise<DataSet> {
    const apiConfig = this.outputConfig.apiConfig;
    if (!apiConfig) {
      throw new Error('API输出配置不能为空');
    }

    // 准备请求数据
    let requestData: any;
    
    const dataFormat = 'json'; // Default data format
    switch (dataFormat) {
      case 'json':
        requestData = data;
        break;
      // form and xml formats not supported in current config type
      default:
        requestData = data;
    }

    // 模拟API调用
    this.info(`发送API请求: ${apiConfig.method} ${apiConfig.url}`);
    
    const response = await this.simulateApiCall(apiConfig, requestData);

    return [{
      type: 'api_output',
      url: apiConfig.url,
      method: apiConfig.method,
      statusCode: response.status,
      response: response.data,
      recordCount: data.length,
      sentAt: new Date().toISOString()
    }];
  }

  /**
   * 控制台输出处理
   */
  private async processConsoleOutput(data: DataSet): Promise<DataSet> {
    const consoleConfig = { format: 'table' }; // Default console config
    
    switch (consoleConfig?.format || 'table') {
      case 'table':
        console.table(data.slice(0, 100)); // Default limit
        break;
      case 'json':
        console.log(JSON.stringify(data, null, 2));
        break;
      case 'csv':
        console.log(this.convertToCSV(data));
        break;
      case 'summary':
        this.printSummary(data);
        break;
      default:
        console.log(data);
    }

    this.info(`数据已输出到控制台: ${data.length} 条记录`);

    return [{
      type: 'console_output',
      format: consoleConfig?.format || 'table',
      recordCount: data.length,
      outputAt: new Date().toISOString()
    }];
  }

  /**
   * 下载输出处理
   */
  private async processDownloadOutput(data: DataSet): Promise<DataSet> {
    const downloadConfig = { filename: 'data', format: 'json' }; // Default download config

    let content: string;
    let filename: string;
    let mimeType: string;

    switch (downloadConfig.format) {
      case 'csv':
        content = this.convertToCSV(data);
        filename = downloadConfig.filename || 'data.csv';
        mimeType = 'text/csv';
        break;
      case 'json':
        content = JSON.stringify(data, null, 2);
        filename = downloadConfig.filename || 'data.json';
        mimeType = 'application/json';
        break;
      case 'excel':
        content = this.convertToExcel(data);
        filename = downloadConfig.filename || 'data.xlsx';
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        break;
      default:
        throw new Error(`不支持的下载格式: ${downloadConfig.format}`);
    }

    // 创建下载链接（在浏览器环境中）
    if (typeof window !== 'undefined') {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    this.info(`下载文件已准备: ${filename}`);

    return [{
      type: 'download_output',
      filename,
      size: content.length,
      mimeType,
      recordCount: data.length,
      preparedAt: new Date().toISOString()
    }];
  }

  /**
   * 邮件输出处理
   */
  private async processEmailOutput(data: DataSet): Promise<DataSet> {
    const emailConfig = this.outputConfig.emailConfig;
    if (!emailConfig) {
      throw new Error('邮件输出配置不能为空');
    }

    // 准备邮件内容
    let content: string;
    let attachments: any[] = [];

    const includeData = true; // Default to include data
    if (includeData) {
      // Default to table format
      content = this.convertToHTMLTable(data);
    } else {
      content = `数据处理完成，共 ${data.length} 条记录。`; // Default template
    }

    // 模拟发送邮件
    this.info(`发送邮件到: ${emailConfig.to.join(', ')}`);

    return [{
      type: 'email_output',
      recipients: emailConfig.to,
      subject: emailConfig.subject || '数据处理结果',
      contentLength: content.length,
      attachmentCount: attachments.length,
      recordCount: data.length,
      sentAt: new Date().toISOString()
    }];
  }

  /**
   * Webhook输出处理
   */
  private async processWebhookOutput(data: DataSet): Promise<DataSet> {
    const webhookConfig = this.outputConfig.webhookConfig;
    if (!webhookConfig) {
      throw new Error('Webhook输出配置不能为空');
    }

    // 准备Webhook负载
    const payload = {
      timestamp: new Date().toISOString(),
      recordCount: data.length,
      data: data,
      metadata: {
        nodeId: this.nodeId,
        processingTime: Date.now() - Date.now()
      },
      // Additional webhook payload can be added here
    };

    // 模拟Webhook调用
    this.info(`发送Webhook到: ${webhookConfig.url}`);
    
    const response = await this.simulateWebhookCall(webhookConfig, payload);

    return [{
      type: 'webhook_output',
      url: webhookConfig.url,
      statusCode: response.status,
      response: response.data,
      recordCount: data.length,
      sentAt: new Date().toISOString()
    }];
  }

  /**
   * 存储输出处理
   */
  private async processStorageOutput(data: DataSet): Promise<DataSet> {
    const storageConfig = this.outputConfig.storageConfig;
    if (!storageConfig) {
      throw new Error('存储输出配置不能为空');
    }

    let content: string;
    let key: string;

    // Default to JSON format since format property doesn't exist
    content = JSON.stringify(data, null, 2);
    key = `data_${Date.now()}.json`;

    // 模拟存储操作
    this.info(`上传到存储: ${storageConfig.provider}/${storageConfig.bucket}/${key}`);

    return [{
      type: 'storage_output',
      provider: storageConfig.provider,
      bucket: storageConfig.bucket,
      key,
      size: content.length,
      recordCount: data.length,
      uploadedAt: new Date().toISOString()
    }];
  }

  /**
   * 转换为CSV格式
   */
  private convertToCSV(data: DataSet): string {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const csvRows = [headers.join(',')];

    data.forEach(record => {
      const values = headers.map(header => {
        const value = record[header];
        if (value === null || value === undefined) return '';
        const stringValue = String(value);
        // 如果包含逗号、引号或换行符，需要用引号包围并转义
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      });
      csvRows.push(values.join(','));
    });

    return csvRows.join('\n');
  }

  /**
   * 转换为XML格式
   */
  private convertToXML(data: DataSet): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<data>\n';
    
    data.forEach(record => {
      xml += '  <record>\n';
      Object.entries(record).forEach(([key, value]) => {
        const escapedValue = String(value || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&apos;');
        xml += `    <${key}>${escapedValue}</${key}>\n`;
      });
      xml += '  </record>\n';
    });
    
    xml += '</data>';
    return xml;
  }

  /**
   * 转换为Excel格式（简化版）
   */
  private convertToExcel(data: DataSet): string {
    // 这里返回CSV格式作为简化的Excel实现
    // 在实际应用中，应该使用专门的Excel库如xlsx
    return this.convertToCSV(data);
  }

  /**
   * 转换为文本格式
   */
  private convertToText(data: DataSet): string {
    return data.map(record => 
      Object.entries(record)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ')
    ).join('\n');
  }

  /**
   * 转换为HTML表格
   */
  private convertToHTMLTable(data: DataSet): string {
    if (data.length === 0) return '<p>无数据</p>';

    const headers = Object.keys(data[0]);
    let html = '<table border="1" style="border-collapse: collapse;">\n';
    
    // 表头
    html += '  <thead>\n    <tr>\n';
    headers.forEach(header => {
      html += `      <th>${header}</th>\n`;
    });
    html += '    </tr>\n  </thead>\n';
    
    // 表体
    html += '  <tbody>\n';
    data.forEach(record => {
      html += '    <tr>\n';
      headers.forEach(header => {
        const value = record[header] || '';
        html += `      <td>${String(value)}</td>\n`;
      });
      html += '    </tr>\n';
    });
    html += '  </tbody>\n</table>';
    
    return html;
  }

  /**
   * 转换为表单数据
   */
  private convertToFormData(data: DataSet): FormData {
    const formData = new FormData();
    formData.append('data', JSON.stringify(data));
    formData.append('recordCount', String(data.length));
    return formData;
  }

  /**
   * 打印数据摘要
   */
  private printSummary(data: DataSet): void {
    console.log(`\n=== 数据摘要 ===`);
    console.log(`记录数: ${data.length}`);
    
    if (data.length > 0) {
      const fields = Object.keys(data[0]);
      console.log(`字段数: ${fields.length}`);
      console.log(`字段列表: ${fields.join(', ')}`);
      
      // 显示前几条记录
      const sampleSize = Math.min(3, data.length);
      console.log(`\n前 ${sampleSize} 条记录:`);
      console.table(data.slice(0, sampleSize));
    }
    
    console.log(`================\n`);
  }

  /**
   * 模拟数据库插入
   */
  private async simulateInsert(data: DataSet, config: any): Promise<number> {
    this.info(`模拟插入 ${data.length} 条记录到表 ${config.table}`);
    // 模拟一些插入失败
    const successRate = 0.95;
    return Math.floor(data.length * successRate);
  }

  /**
   * 模拟数据库更新
   */
  private async simulateUpdate(data: DataSet, config: any): Promise<number> {
    this.info(`模拟更新 ${data.length} 条记录在表 ${config.table}`);
    const successRate = 0.9;
    return Math.floor(data.length * successRate);
  }

  /**
   * 模拟数据库Upsert
   */
  private async simulateUpsert(data: DataSet, config: any): Promise<number> {
    this.info(`模拟Upsert ${data.length} 条记录到表 ${config.table}`);
    return data.length; // Upsert通常成功率较高
  }

  /**
   * 模拟数据库删除
   */
  private async simulateDelete(data: DataSet, config: any): Promise<number> {
    this.info(`模拟删除操作在表 ${config.table}`);
    return Math.floor(data.length * 0.8);
  }

  /**
   * 模拟API调用
   */
  private async simulateApiCall(config: any, data: any): Promise<any> {
    // 模拟网络延迟
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 模拟响应
    return {
      status: 200,
      data: {
        success: true,
        message: 'Data processed successfully',
        recordsProcessed: Array.isArray(data) ? data.length : 1
      }
    };
  }

  /**
   * 模拟Webhook调用
   */
  private async simulateWebhookCall(config: any, payload: any): Promise<any> {
    // 模拟网络延迟
    await new Promise(resolve => setTimeout(resolve, 50));
    
    return {
      status: 200,
      data: {
        received: true,
        timestamp: new Date().toISOString()
      }
    };
  }
}