/**
 * React Hook for real-time collaboration with CRDT integration
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { WorkflowGraphCRDT, CRDTOperation } from '../crdt/WorkflowGraphCRDT';
import { CollaborationService, CollaborationUser } from '../services/CollaborationService';
import { WorkflowService } from '../services/WorkflowService';
import { WorkflowDefinition } from '../etl/ETLOrchestrator';
import { supabaseHelpers, persistenceService } from '../lib/supabase';

export interface CollaborationState {
  isConnected: boolean;
  isConnecting: boolean;
  activeUsers: CollaborationUser[];
  currentUser: string | null;
  error: string | null;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  lastSaved: Date | null;
}

export interface CollaborationActions {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  saveWorkflow: () => Promise<void>;
  loadWorkflow: (workflowId: string) => Promise<void>;
  applyOperation: (operation: CRDTOperation) => void;
  getWorkflowState: () => WorkflowDefinition | null;
  canEdit: () => boolean;
}

export interface UseCollaborationOptions {
  workflowId: string;
  autoConnect?: boolean;
  autoSave?: boolean;
  autoSaveInterval?: number;
}

export function useCollaboration(options: UseCollaborationOptions): {
  state: CollaborationState;
  actions: CollaborationActions;
  crdt: WorkflowGraphCRDT | null;
} {
  const {
    workflowId,
    autoConnect = true,
    autoSave = true,
    autoSaveInterval = 30000, // 30 seconds
  } = options;

  // State
  const [state, setState] = useState<CollaborationState>({
    isConnected: false,
    isConnecting: false,
    activeUsers: [],
    currentUser: null,
    error: null,
    hasUnsavedChanges: false,
    isSaving: false,
    lastSaved: null,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  // Refs
  const collaborationService = useRef<CollaborationService | null>(null);
  const crdt = useRef<WorkflowGraphCRDT | null>(null);
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null);
  const lastSaveTime = useRef<number>(0);

  /**
   * Initialize CRDT and collaboration service
   */
  const initializeServices = useCallback(async () => {
    try {
      // Get current user
      const { data: { user } } = await supabaseHelpers.getCurrentUser();
      const userId = user?.id || 'anonymous';

      // Initialize CRDT
      crdt.current = new WorkflowGraphCRDT(
        workflowId,
        userId,
        {
          name: user?.user_metadata?.name || user?.email || 'Anonymous',
          color: `#${Math.floor(Math.random()*16777215).toString(16)}`,
          avatar: user?.user_metadata?.avatar_url
        },
        {
          enableWebRTC: true,
          enablePersistence: true
        }
      );

      // Initialize collaboration service
      collaborationService.current = new CollaborationService(workflowId);

      // Set up event handlers
      collaborationService.current.on('operationReceived', (operation, senderId) => {
        if (crdt.current && senderId !== userId) {
          // Operations are automatically applied through Yjs
          setState(prev => ({ ...prev, hasUnsavedChanges: true }));
        }
      });

      collaborationService.current.on('userJoined', (user) => {
        setState(prev => ({
          ...prev,
          activeUsers: [...prev.activeUsers.filter(u => u.id !== user.id), user],
        }));
      });

      collaborationService.current.on('userLeft', (userId) => {
        setState(prev => ({
          ...prev,
          activeUsers: prev.activeUsers.filter(u => u.id !== userId),
        }));
      });

      collaborationService.current.on('userUpdated', (user) => {
        setState(prev => ({
          ...prev,
          activeUsers: prev.activeUsers.map(u => u.id === user.id ? user : u),
        }));
      });

      collaborationService.current.on('connectionStatusChanged', (connected) => {
        setState(prev => ({
          ...prev,
          isConnected: connected,
          isConnecting: false,
          error: connected ? null : 'Connection lost',
        }));
      });

      setState(prev => ({ ...prev, currentUser: userId }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to initialize services',
        isConnecting: false,
      }));
    }
  }, [workflowId]);

  /**
   * Connect to collaboration
   */
  const connect = useCallback(async () => {
    if (!collaborationService.current || state.isConnected || state.isConnecting) {
      return;
    }

    setState(prev => ({ ...prev, isConnecting: true, error: null }));

    try {
      await collaborationService.current.connect();
      
      // Load active users
      const activeUsers = await collaborationService.current.getActiveUsers();
      setState(prev => ({ ...prev, activeUsers }));

      // Start auto-save if enabled
      if (autoSave) {
        startAutoSave();
      }
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to connect',
        isConnecting: false,
      }));
    }
  }, [state.isConnected, state.isConnecting, autoSave]);

  /**
   * Disconnect from collaboration
   */
  const disconnect = useCallback(async () => {
    if (collaborationService.current) {
      await collaborationService.current.disconnect();
    }

    stopAutoSave();

    setState(prev => ({
      ...prev,
      isConnected: false,
      isConnecting: false,
      activeUsers: [],
    }));
  }, []);

  /**
   * Load workflow from database
   */
  const loadWorkflow = useCallback(async (id: string) => {
    try {
      const workflow = await WorkflowService.getWorkflow(id);
      if (workflow && crdt.current) {
        crdt.current.import(workflow.definition);
        lastSaveTime.current = Date.now();
        setState(prev => ({ ...prev, hasUnsavedChanges: false, error: null }));
      }
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to load workflow',
      }));
    }
  }, []);

  /**
   * Save workflow to database
   */
  const saveWorkflow = useCallback(async () => {
    if (!crdt.current || !state.hasUnsavedChanges) {
      return;
    }

    try {
      const workflowState = crdt.current.export();
      await WorkflowService.updateWorkflow(workflowId, {
        definition: workflowState,
      });
      
      lastSaveTime.current = Date.now();
      setState(prev => ({ ...prev, hasUnsavedChanges: false, error: null }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to save workflow',
      }));
    }
  }, [workflowId, state.hasUnsavedChanges]);

  /**
   * Apply CRDT operation
   */
  const applyOperation = useCallback((operation: CRDTOperation) => {
    if (!crdt.current || !collaborationService.current) {
      return;
    }

    // Apply operation locally (handled internally by CRDT)
    // Operations are automatically applied through Yjs
    
    // Send operation to other collaborators
    collaborationService.current.sendOperation(operation).catch(error => {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to send operation',
      }));
    });

    setState(prev => ({ ...prev, hasUnsavedChanges: true }));
  }, []);

  /**
   * Get current workflow state
   */
  const getWorkflowState = useCallback((): WorkflowDefinition | null => {
    return crdt.current?.export() || null;
  }, []);

  /**
   * Check if current user can edit
   */
  const canEdit = useCallback((): boolean => {
    return state.isConnected && state.currentUser !== null;
  }, [state.isConnected, state.currentUser]);

  /**
   * Start auto-save timer
   */
  const startAutoSave = useCallback(() => {
    if (autoSaveTimer.current) {
      clearInterval(autoSaveTimer.current);
    }

    autoSaveTimer.current = setInterval(() => {
      if (state.hasUnsavedChanges && Date.now() - lastSaveTime.current > autoSaveInterval) {
        saveWorkflow();
      }
    }, Math.min(autoSaveInterval / 2, 10000)); // Check every 10 seconds or half the save interval
  }, [state.hasUnsavedChanges, autoSaveInterval, saveWorkflow]);

  /**
   * Stop auto-save timer
   */
  const stopAutoSave = useCallback(() => {
    if (autoSaveTimer.current) {
      clearInterval(autoSaveTimer.current);
      autoSaveTimer.current = null;
    }
  }, []);



  // Initialize services on mount
  useEffect(() => {
    initializeServices();
    
    return () => {
      disconnect();
    };
  }, [initializeServices, disconnect]);

  // Auto-connect if enabled
  useEffect(() => {
    if (autoConnect && collaborationService.current && !state.isConnected && !state.isConnecting) {
      connect();
    }
  }, [autoConnect, connect, state.isConnected, state.isConnecting]);

  // Load workflow on mount
  useEffect(() => {
    if (workflowId && crdt.current) {
      loadWorkflow(workflowId);
    }
  }, [workflowId, loadWorkflow]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAutoSave();
      disconnect();
    };
  }, [stopAutoSave, disconnect]);

  return {
    state: {
      ...state,
      isSaving,
      lastSaved,
    },
    actions: {
      connect,
      disconnect,
      saveWorkflow,
      loadWorkflow,
      applyOperation,
      getWorkflowState,
      canEdit,
    },
    crdt: crdt.current,
  };
}

/**
 * Hook for collaboration statistics
 */
export function useCollaborationStats(workflowId: string) {
  const [stats, setStats] = useState({
    totalOperations: 0,
    operationsToday: 0,
    activeCollaborators: 0,
    lastActivity: null as string | null,
  });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const service = new CollaborationService(workflowId);
        const activeUsers = await service.getActiveUsers();
        const operations = await service.getOperationHistory(0, 1000);
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const operationsToday = operations.filter(op => 
          new Date(op.timestamp) >= today
        ).length;

        setStats({
          totalOperations: operations.length,
          operationsToday,
          activeCollaborators: activeUsers.length,
          lastActivity: operations.length > 0 ? new Date(operations[operations.length - 1].timestamp).toISOString() : null,
        });
      } catch (error) {
        console.error('Failed to load collaboration stats:', error);
      }
    };

    loadStats();
    const interval = setInterval(loadStats, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [workflowId]);

  return stats;
}