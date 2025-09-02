import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ecovmyouqvqewronnxvk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVjb3ZteW91cXZxZXdyb25ueHZrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY3MjEyNjAsImV4cCI6MjA3MjI5NzI2MH0.xOXuOAMFXYpxlIzpl_qsK_QXYBPMtF3rNBcFCcHsrDM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

// 工作流数据接口
export interface WorkflowData {
  id: string;
  name: string;
  description?: string;
  nodes: any; // 工作流的节点数据
  edges: any; // 工作流的边数据
  definition?: any; // 工作流定义数据
  created_at: string;
  updated_at: string;
  created_by: string;
  is_public: boolean;
  version: number;
}

// 协作操作接口
export interface WorkflowCollaboration {
  id: string;
  workflow_id: string;
  user_id: string;
  operation_type: 'node_add' | 'node_update' | 'node_delete' | 'edge_add' | 'edge_delete' | 'workflow_update';
  operation_data: any;
  timestamp: string;
  applied: boolean;
}

// 工作流持久化服务
export class WorkflowPersistenceService {
  // 保存工作流
  async saveWorkflow(workflow: Omit<WorkflowData, 'id' | 'created_at' | 'updated_at' | 'version'>) {
    const { data, error } = await supabase
      .from('workflows')
      .insert({
        ...workflow,
        version: 1,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // 更新工作流
  async updateWorkflow(id: string, updates: Partial<WorkflowData>) {
    const { data, error } = await supabase
      .from('workflows')
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
        version: supabase.rpc('increment_version', { workflow_id: id }),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // 获取工作流
  async getWorkflow(id: string) {
    const { data, error } = await supabase
      .from('workflows')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  // 获取用户的工作流列表
  async getUserWorkflows(userId: string) {
    const { data, error } = await supabase
      .from('workflows')
      .select('*')
      .eq('created_by', userId)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  // 删除工作流
  async deleteWorkflow(id: string) {
    const { error } = await supabase
      .from('workflows')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}

// 实时协作服务
export class WorkflowCollaborationService {
  private workflowId: string;
  private userId: string;
  private subscriptions: any[] = [];

  constructor(workflowId: string, userId: string) {
    this.workflowId = workflowId;
    this.userId = userId;
  }

  // 订阅工作流变更
  subscribeToWorkflowChanges(callback: (operation: WorkflowCollaboration) => void) {
    const subscription = supabase
      .channel(`workflow_${this.workflowId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'workflow_collaborations',
          filter: `workflow_id=eq.${this.workflowId}`,
        },
        (payload) => {
          if (payload.new.user_id !== this.userId) {
            callback(payload.new as WorkflowCollaboration);
          }
        }
      )
      .subscribe();

    this.subscriptions.push(subscription);
    return subscription;
  }

  // 发送操作
  async sendOperation(operation: Omit<WorkflowCollaboration, 'id' | 'workflow_id' | 'user_id' | 'timestamp' | 'applied'>) {
    const { data, error } = await supabase
      .from('workflow_collaborations')
      .insert({
        ...operation,
        workflow_id: this.workflowId,
        user_id: this.userId,
        timestamp: new Date().toISOString(),
        applied: false,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // 标记操作为已应用
  async markOperationApplied(operationId: string) {
    const { error } = await supabase
      .from('workflow_collaborations')
      .update({ applied: true })
      .eq('id', operationId);

    if (error) throw error;
  }

  // 获取未应用的操作
  async getUnappliedOperations() {
    const { data, error } = await supabase
      .from('workflow_collaborations')
      .select('*')
      .eq('workflow_id', this.workflowId)
      .eq('applied', false)
      .neq('user_id', this.userId)
      .order('timestamp', { ascending: true });

    if (error) throw error;
    return data;
  }

  // 清理订阅
  cleanup() {
    this.subscriptions.forEach(subscription => {
      supabase.removeChannel(subscription);
    });
    this.subscriptions = [];
  }
}

// 导出服务实例
export const persistenceService = new WorkflowPersistenceService();

// 创建协作服务实例的工厂函数
export const createCollaborationService = (workflowId: string, userId: string) => {
  return new WorkflowCollaborationService(workflowId, userId);
};

// 数据库类型定义
export type Database = {
  public: {
    Tables: {
      workflows: {
        Row: WorkflowData;
        Insert: Omit<WorkflowData, 'id' | 'created_at' | 'updated_at' | 'version'>;
        Update: Partial<WorkflowData>;
      };
      workflow_collaborations: {
        Row: WorkflowCollaboration;
        Insert: Omit<WorkflowCollaboration, 'id' | 'timestamp'>;
        Update: Partial<WorkflowCollaboration>;
      };
      workflow_collaborators: {
        Row: {
          id: string;
          workflow_id: string;
          user_id: string;
          role: 'owner' | 'editor' | 'viewer';
          created_at: string;
        };
        Insert: {
          workflow_id: string;
          user_id: string;
          role: 'owner' | 'editor' | 'viewer';
        };
        Update: Partial<{
          role: 'owner' | 'editor' | 'viewer';
        }>;
      };
      workflow_operations: {
        Row: {
          id: string;
          workflow_id: string;
          operation_type: string;
          operation_data: any;
          user_id: string;
          sequence_number: number;
          created_at: string;
        };
        Insert: {
          workflow_id: string;
          operation_type: string;
          operation_data: any;
          user_id: string;
          sequence_number: number;
        };
        Update: Partial<{
          operation_type: string;
          operation_data: any;
          sequence_number: number;
        }>;
      };
      user_sessions: {
        Row: {
          id: string;
          workflow_id: string;
          user_id: string;
          session_data: any;
          last_seen: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          workflow_id: string;
          user_id: string;
          session_data?: any;
          is_active?: boolean;
        };
        Update: Partial<{
          session_data: any;
          last_seen: string;
          is_active: boolean;
        }>;
      };
    };
  };
};

// 类型化的Supabase客户端
export const typedSupabase = supabase;

// Supabase辅助函数
export const supabaseHelpers = {
  async getCurrentUser() {
    return await supabase.auth.getUser();
  },
  
  async getUserId() {
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id || null;
  },
  
  async signOut() {
    return await supabase.auth.signOut();
  }
};