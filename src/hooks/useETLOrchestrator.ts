/**
 * ETL执行引擎的React Hook
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { ETLOrchestrator, WorkflowDefinition, ExecutionOptions, ExecutionProgress, ExecutionState } from '../etl/ETLOrchestrator';
import { ExecutionResult } from '../etl/types';

export interface UseETLOrchestratorOptions {
  onProgress?: (progress: ExecutionProgress) => void;
  onComplete?: (result: ExecutionResult) => void;
  onError?: (error: Error) => void;
  onNodeStart?: (nodeId: string) => void;
  onNodeComplete?: (nodeId: string, result: ExecutionResult) => void;
  onNodeError?: (nodeId: string, error: Error) => void;
}

export interface UseETLOrchestratorReturn {
  // 状态
  isExecuting: boolean;
  executionState: ExecutionState | null;
  lastResult: ExecutionResult | null;
  error: Error | null;
  
  // 操作
  execute: (workflow: WorkflowDefinition, options?: ExecutionOptions) => Promise<ExecutionResult>;
  cancel: () => void;
  reset: () => void;
  
  // 查询
  getNodeResult: (nodeId: string) => ExecutionResult | undefined;
  getNodeData: (nodeId: string) => any;
  getProgress: () => ExecutionProgress | null;
}

export function useETLOrchestrator(options: UseETLOrchestratorOptions = {}): UseETLOrchestratorReturn {
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionState, setExecutionState] = useState<ExecutionState | null>(null);
  const [lastResult, setLastResult] = useState<ExecutionResult | null>(null);
  const [error, setError] = useState<Error | null>(null);
  
  const orchestratorRef = useRef<ETLOrchestrator | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 清理定时器
  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  // 开始进度监控
  const startProgressMonitoring = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    
    progressIntervalRef.current = setInterval(() => {
      if (orchestratorRef.current) {
        const state = orchestratorRef.current.getExecutionState();
        setExecutionState(state);
        options.onProgress?.(state.progress);
      }
    }, 100); // 每100ms更新一次进度
  }, [options]);

  // 停止进度监控
  const stopProgressMonitoring = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);

  // 执行工作流
  const execute = useCallback(async (
    workflow: WorkflowDefinition,
    executionOptions: ExecutionOptions = {}
  ): Promise<ExecutionResult> => {
    try {
      setIsExecuting(true);
      setError(null);
      setLastResult(null);

      // 创建新的编排器
      orchestratorRef.current = new ETLOrchestrator(workflow);
      
      // 开始监控进度
      startProgressMonitoring();

      // 合并选项
      const mergedOptions: ExecutionOptions = {
        ...executionOptions,
        onProgress: (progress) => {
          options.onProgress?.(progress);
          executionOptions.onProgress?.(progress);
        },
        onNodeStart: (nodeId) => {
          options.onNodeStart?.(nodeId);
          executionOptions.onNodeStart?.(nodeId);
        },
        onNodeComplete: (nodeId, result) => {
          options.onNodeComplete?.(nodeId, result);
          executionOptions.onNodeComplete?.(nodeId, result);
        },
        onNodeError: (nodeId, error) => {
          options.onNodeError?.(nodeId, error);
          executionOptions.onNodeError?.(nodeId, error);
        }
      };

      // 执行工作流
      const result = await orchestratorRef.current.execute(mergedOptions);
      
      setLastResult(result);
      
      if (result.status === 'completed') {
        options.onComplete?.(result);
      } else if (result.status === 'failed') {
        const error = new Error(result.error || '执行失败');
        setError(error);
        options.onError?.(error);
      }
      
      return result;
      
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      options.onError?.(error);
      
      const failedResult: ExecutionResult = {
        status: 'failed',
        error: error.message,
        startTime: Date.now(),
        endTime: Date.now()
      };
      
      setLastResult(failedResult);
      return failedResult;
      
    } finally {
      setIsExecuting(false);
      stopProgressMonitoring();
      
      // 获取最终状态
      if (orchestratorRef.current) {
        const finalState = orchestratorRef.current.getExecutionState();
        setExecutionState(finalState);
      }
    }
  }, [options, startProgressMonitoring, stopProgressMonitoring]);

  // 取消执行
  const cancel = useCallback(() => {
    if (orchestratorRef.current && isExecuting) {
      orchestratorRef.current.cancel();
      setIsExecuting(false);
      stopProgressMonitoring();
    }
  }, [isExecuting, stopProgressMonitoring]);

  // 重置状态
  const reset = useCallback(() => {
    if (orchestratorRef.current) {
      orchestratorRef.current.dispose();
      orchestratorRef.current = null;
    }
    
    setIsExecuting(false);
    setExecutionState(null);
    setLastResult(null);
    setError(null);
    stopProgressMonitoring();
  }, [stopProgressMonitoring]);

  // 获取节点结果
  const getNodeResult = useCallback((nodeId: string): ExecutionResult | undefined => {
    return orchestratorRef.current?.getNodeResult(nodeId);
  }, []);

  // 获取节点数据
  const getNodeData = useCallback((nodeId: string): any => {
    return orchestratorRef.current?.getNodeData(nodeId);
  }, []);

  // 获取进度
  const getProgress = useCallback((): ExecutionProgress | null => {
    return executionState?.progress || null;
  }, [executionState]);

  return {
    isExecuting,
    executionState,
    lastResult,
    error,
    execute,
    cancel,
    reset,
    getNodeResult,
    getNodeData,
    getProgress
  };
}

/**
 * 执行状态Hook
 */
export function useExecutionState(orchestrator: UseETLOrchestratorReturn) {
  const { executionState, getProgress } = orchestrator;
  
  const progress = getProgress();
  
  return {
    // 基本状态
    status: executionState?.status || 'pending',
    isRunning: executionState?.status === 'running',
    isCompleted: executionState?.status === 'completed',
    isFailed: executionState?.status === 'failed',
    isCancelled: executionState?.status === 'cancelled',
    
    // 进度信息
    progress: progress?.percentage || 0,
    currentNode: progress?.currentNode,
    completedNodes: progress?.completedNodes || 0,
    totalNodes: progress?.totalNodes || 0,
    
    // 时间信息
    startTime: progress?.startTime,
    estimatedEndTime: progress?.estimatedEndTime,
    
    // 错误信息
    errors: progress?.errors || [],
    hasErrors: (progress?.errors?.length || 0) > 0
  };
}

/**
 * 节点状态Hook
 */
export function useNodeStates(orchestrator: UseETLOrchestratorReturn, nodeIds: string[]) {
  const { executionState, getNodeResult, getNodeData } = orchestrator;
  
  const nodeStates = nodeIds.map(nodeId => {
    const result = getNodeResult(nodeId);
    const data = getNodeData(nodeId);
    const error = executionState?.errors.get(nodeId);
    
    return {
      nodeId,
      status: result?.status || 'pending',
      data,
      error: error?.message,
      startTime: result?.startTime,
      endTime: result?.endTime,
      executionTime: result?.startTime && result?.endTime 
        ? result.endTime - result.startTime
        : undefined
    };
  });
  
  return nodeStates;
}

/**
 * 执行统计Hook
 */
export function useExecutionStats(orchestrator: UseETLOrchestratorReturn) {
  const { executionState, lastResult } = orchestrator;
  
  const stats = {
    // 节点统计
    totalNodes: executionState?.progress.totalNodes || 0,
    completedNodes: executionState?.progress.completedNodes || 0,
    failedNodes: executionState?.progress.errors.length || 0,
    
    // 时间统计
    totalExecutionTime: lastResult?.metadata?.executionTime || 0,
    averageNodeTime: lastResult?.metadata?.executionTime && lastResult?.metadata?.nodesExecuted
      ? lastResult.metadata.executionTime / lastResult.metadata.nodesExecuted
      : 0,
    
    // 数据统计
    totalRecordsProcessed: 0, // 需要从节点数据中计算
    
    // 成功率
    successRate: executionState?.progress.totalNodes
      ? ((executionState.progress.completedNodes - (executionState.progress.errors.length || 0)) / executionState.progress.totalNodes) * 100
      : 0
  };
  
  // 计算总处理记录数
  if (executionState?.nodeData) {
    stats.totalRecordsProcessed = Array.from(executionState.nodeData.values())
      .reduce((total, data) => total + (Array.isArray(data) ? data.length : 0), 0);
  }
  
  return stats;
}