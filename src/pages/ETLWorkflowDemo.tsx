import React, { useState, useCallback } from 'react';
import { ETLFlowWebComponent } from '../components/etl-flow/ETLFlowWebComponent';
import { ETLOrchestrator } from '../etl/ETLOrchestrator';
import { ETLWorkflowNodeSchema } from '../blocksuite/schemas/etl-workflow-node';
import { WorkflowDefinition } from '../etl/ETLOrchestrator';
import { Node, Edge } from '@xyflow/react';

// Define workflow data type
type WorkflowData = {
  nodes: any[];
  edges: any[];
  metadata?: any;
};
import { Play, Save, Download, Upload, Users, Settings } from 'lucide-react';

/**
 * ETL工作流演示页面
 * 展示完整的ETL工作流系统功能，包括协作、持久化和执行
 */
export const ETLWorkflowDemo: React.FC = () => {
  const [workflowId] = useState(() => `workflow_${Date.now()}`);
  const [userId] = useState(() => `user_${Math.random().toString(36).substr(2, 9)}`);
  const [userName, setUserName] = useState('Demo User');
  const [userColor] = useState(() => `#${Math.floor(Math.random()*16777215).toString(16)}`);
  const [enableCollaboration, setEnableCollaboration] = useState(true);
  const [enablePersistence, setEnablePersistence] = useState(true);
  const [autoSave, setAutoSave] = useState(true);
  const [readOnly, setReadOnly] = useState(false);
  const [executionResult, setExecutionResult] = useState<any>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // ETL执行引擎
  const [orchestrator, setOrchestrator] = useState<ETLOrchestrator | null>(null);

  // 处理工作流执行
  const handleExecute = useCallback(async (nodes: Node[], edges: Edge[]) => {
    if (isExecuting) return;
    
    setIsExecuting(true);
    setExecutionResult(null);
    
    try {
      // 构建工作流定义
      const workflowDefinition: WorkflowDefinition = {
        nodes: nodes.map(node => ({
          id: node.id,
          type: node.type === 'datasource' ? 'dataSource' : node.type as 'dataSource' | 'transform' | 'visualization' | 'output' | 'condition',
          config: node.data,
          position: node.position
        })),
        edges: edges.map(edge => ({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle,
          targetHandle: edge.targetHandle
        })),
        metadata: {
          name: 'ETL Workflow',
          description: 'Generated ETL workflow'
        }
      };
      
      // 创建并执行工作流
      const workflowOrchestrator = new ETLOrchestrator(workflowDefinition);
      const result = await workflowOrchestrator.execute({
         parallel: true,
         maxConcurrency: 3,
         timeout: 30000,
         enableCache: true
       });
      
      setExecutionResult(result);
      console.log('工作流执行完成:', result);
    } catch (error) {
      console.error('工作流执行失败:', error);
      setExecutionResult({ error: error instanceof Error ? error.message : String(error) });
    } finally {
      setIsExecuting(false);
    }
  }, [workflowId, isExecuting]);

  // 处理工作流保存
  const handleSave = useCallback((workflow: WorkflowData) => {
    console.log('保存工作流:', workflow);
    // 这里可以添加额外的保存逻辑
  }, []);

  // 处理工作流导出
  const handleExport = useCallback((workflow: WorkflowData) => {
    const dataStr = JSON.stringify(workflow, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `workflow_${workflowId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [workflowId]);

  // 处理工作流导入
  const handleImport = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const workflow = JSON.parse(e.target?.result as string);
            console.log('导入工作流:', workflow);
            // 这里可以添加导入逻辑
          } catch (error) {
            console.error('导入失败:', error);
          }
        };
        reader.readAsText(file);
      }
    };
    input.click();
  }, []);

  // 处理工作流变化
  const handleWorkflowChange = useCallback((workflow: WorkflowData) => {
    console.log('工作流已变化:', workflow);
  }, []);

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* 顶部工具栏 */}
      <div className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-semibold text-gray-900">
              ETL工作流演示
            </h1>
            <div className="text-sm text-gray-500">
              工作流ID: {workflowId}
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {/* 用户信息 */}
            <div className="flex items-center space-x-2 px-3 py-1 bg-gray-100 rounded">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: userColor }}
              />
              <span className="text-sm text-gray-700">{userName}</span>
            </div>
            
            {/* 工具按钮 */}
            <button
              onClick={handleImport}
              className="p-2 hover:bg-gray-100 rounded"
              title="导入工作流"
            >
              <Upload className="w-4 h-4 text-gray-600" />
            </button>
            
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 hover:bg-gray-100 rounded"
              title="设置"
            >
              <Settings className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
        
        {/* 设置面板 */}
        {showSettings && (
          <div className="mt-3 p-3 bg-gray-50 rounded border">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="collaboration"
                  checked={enableCollaboration}
                  onChange={(e) => setEnableCollaboration(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="collaboration" className="text-sm text-gray-700">
                  启用协作
                </label>
              </div>
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="persistence"
                  checked={enablePersistence}
                  onChange={(e) => setEnablePersistence(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="persistence" className="text-sm text-gray-700">
                  启用持久化
                </label>
              </div>
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="autoSave"
                  checked={autoSave}
                  onChange={(e) => setAutoSave(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="autoSave" className="text-sm text-gray-700">
                  自动保存
                </label>
              </div>
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="readOnly"
                  checked={readOnly}
                  onChange={(e) => setReadOnly(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="readOnly" className="text-sm text-gray-700">
                  只读模式
                </label>
              </div>
            </div>
            
            <div className="mt-3">
              <label htmlFor="userName" className="block text-sm text-gray-700 mb-1">
                用户名称
              </label>
              <input
                type="text"
                id="userName"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="px-3 py-1 border border-gray-300 rounded text-sm"
                placeholder="输入用户名称"
              />
            </div>
          </div>
        )}
      </div>
      
      {/* 主要内容区域 */}
      <div className="flex-1 flex">
        {/* ETL工作流编辑器 */}
        <div className="flex-1">
          <ETLFlowWebComponent
            workflowId={workflowId}
            userId={userId}
            userName={userName}
            userColor={userColor}
            enableCollaboration={enableCollaboration}
            enablePersistence={enablePersistence}
            autoSave={autoSave}
            readOnly={readOnly}
            onExecute={handleExecute}
            onSave={handleSave}
            onExport={handleExport}
            onWorkflowChange={handleWorkflowChange}
            className="h-full"
          />
        </div>
        
        {/* 右侧面板 */}
        <div className="w-80 bg-white border-l border-gray-200 flex flex-col">
          {/* 执行状态 */}
          <div className="p-4 border-b border-gray-200">
            <h3 className="text-sm font-medium text-gray-900 mb-2">
              执行状态
            </h3>
            
            {isExecuting && (
              <div className="flex items-center space-x-2 text-sm text-blue-600">
                <div className="animate-spin w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full" />
                <span>执行中...</span>
              </div>
            )}
            
            {!isExecuting && !executionResult && (
              <div className="text-sm text-gray-500">
                点击执行按钮开始运行工作流
              </div>
            )}
            
            {executionResult && (
              <div className="space-y-2">
                {executionResult.error ? (
                  <div className="text-sm text-red-600">
                    执行失败: {executionResult.error}
                  </div>
                ) : (
                  <div className="text-sm text-green-600">
                    执行成功
                  </div>
                )}
                
                <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded max-h-32 overflow-y-auto">
                  <pre>{JSON.stringify(executionResult, null, 2)}</pre>
                </div>
              </div>
            )}
          </div>
          
          {/* 帮助信息 */}
          <div className="p-4 flex-1">
            <h3 className="text-sm font-medium text-gray-900 mb-2">
              使用说明
            </h3>
            
            <div className="space-y-2 text-xs text-gray-600">
              <div>• 点击工具栏的 + 按钮添加节点</div>
              <div>• 拖拽节点进行连接</div>
              <div>• 选中节点或连接后按 Delete 键删除</div>
              <div>• 启用协作功能可与其他用户实时协作</div>
              <div>• 启用持久化功能可保存工作流到云端</div>
              <div>• 自动保存功能会定期保存更改</div>
            </div>
            
            <h4 className="text-sm font-medium text-gray-900 mt-4 mb-2">
              节点类型
            </h4>
            
            <div className="space-y-1 text-xs text-gray-600">
              <div>📊 数据源 - 从各种数据源读取数据</div>
              <div>⚙️ 数据转换 - 对数据进行转换处理</div>
              <div>🔀 条件判断 - 根据条件分支处理</div>
              <div>📈 数据可视化 - 生成图表和可视化</div>
              <div>💾 数据输出 - 将数据输出到目标</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ETLWorkflowDemo;