/**
 * Workflow persistence service using Supabase
 */
import { typedSupabase, supabaseHelpers, Database } from '../lib/supabase';
import { WorkflowDefinition } from '../etl/ETLOrchestrator';

type WorkflowRow = Database['public']['Tables']['workflows']['Row'];
type WorkflowInsert = Database['public']['Tables']['workflows']['Insert'];
type WorkflowUpdate = Database['public']['Tables']['workflows']['Update'];
type CollaboratorRow = Database['public']['Tables']['workflow_collaborators']['Row'];
type CollaboratorInsert = Database['public']['Tables']['workflow_collaborators']['Insert'];

export interface WorkflowMetadata {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  isPublic: boolean;
  version: number;
  collaborators?: CollaboratorRow[];
}

export interface CreateWorkflowRequest {
  name: string;
  description?: string;
  definition: WorkflowDefinition;
  isPublic?: boolean;
}

export interface UpdateWorkflowRequest {
  name?: string;
  description?: string;
  definition?: WorkflowDefinition;
  isPublic?: boolean;
}

export interface WorkflowListOptions {
  includePublic?: boolean;
  includeCollaborative?: boolean;
  limit?: number;
  offset?: number;
  search?: string;
}

export class WorkflowService {
  /**
   * Create a new workflow
   */
  static async createWorkflow(request: CreateWorkflowRequest): Promise<WorkflowMetadata> {
    const userId = await supabaseHelpers.getUserId();
    if (!userId) {
      throw new Error('User must be authenticated to create workflows');
    }

    const workflowData: WorkflowInsert = {
      name: request.name,
      description: request.description,
      nodes: request.definition?.nodes || [],
      edges: request.definition?.edges || [],
      definition: request.definition,
      created_by: userId,
      is_public: request.isPublic || false,
    };

    const { data, error } = await typedSupabase
      .from('workflows')
      .insert(workflowData)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create workflow: ${error.message}`);
    }

    // Add creator as owner collaborator
    await this.addCollaborator(data.id, userId, 'owner');

    return this.mapRowToMetadata(data);
  }

  /**
   * Get workflow by ID
   */
  static async getWorkflow(id: string): Promise<{ metadata: WorkflowMetadata; definition: WorkflowDefinition } | null> {
    const { data, error } = await typedSupabase
      .from('workflows')
      .select(`
        *,
        workflow_collaborators (
          id,
          user_id,
          role,
          created_at
        )
      `)
      .eq('id', id)
      .single();

    if (error || !data) {
      return null;
    }

    return {
      metadata: this.mapRowToMetadata(data, data.workflow_collaborators),
      definition: data.definition as WorkflowDefinition,
    };
  }

  /**
   * Update workflow
   */
  static async updateWorkflow(id: string, request: UpdateWorkflowRequest): Promise<WorkflowMetadata> {
    const updateData: WorkflowUpdate = {};
    
    if (request.name !== undefined) updateData.name = request.name;
    if (request.description !== undefined) updateData.description = request.description;
    if (request.definition !== undefined) updateData.definition = request.definition;
    if (request.isPublic !== undefined) updateData.is_public = request.isPublic;

    const { data, error } = await typedSupabase
      .from('workflows')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update workflow: ${error.message}`);
    }

    return this.mapRowToMetadata(data);
  }

  /**
   * Delete workflow
   */
  static async deleteWorkflow(id: string): Promise<void> {
    const { error } = await typedSupabase
      .from('workflows')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to delete workflow: ${error.message}`);
    }
  }

  /**
   * List workflows
   */
  static async listWorkflows(options: WorkflowListOptions = {}): Promise<WorkflowMetadata[]> {
    const {
      includePublic = true,
      includeCollaborative = true,
      limit = 50,
      offset = 0,
      search,
    } = options;

    let query = typedSupabase
      .from('workflows')
      .select(`
        *,
        workflow_collaborators (
          id,
          user_id,
          role,
          created_at
        )
      `);

    // Apply filters
    const userId = await supabaseHelpers.getUserId();
    if (userId) {
      if (includePublic && includeCollaborative) {
        // Include public workflows and user's collaborative workflows
        query = query.or(`is_public.eq.true,created_by.eq.${userId}`);
      } else if (includePublic) {
        query = query.eq('is_public', true);
      } else if (includeCollaborative) {
        query = query.eq('created_by', userId);
      }
    } else {
      // Anonymous user can only see public workflows
      query = query.eq('is_public', true);
    }

    // Apply search filter
    if (search) {
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    // Apply pagination
    query = query
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1);

    const { data, error } = await query;

    if (error) {
      throw new Error(`Failed to list workflows: ${error.message}`);
    }

    return data.map(row => this.mapRowToMetadata(row, row.workflow_collaborators));
  }

  /**
   * Add collaborator to workflow
   */
  static async addCollaborator(workflowId: string, userId: string, role: 'owner' | 'editor' | 'viewer'): Promise<void> {
    const collaboratorData: CollaboratorInsert = {
      workflow_id: workflowId,
      user_id: userId,
      role,
    };

    const { error } = await typedSupabase
      .from('workflow_collaborators')
      .insert(collaboratorData);

    if (error) {
      throw new Error(`Failed to add collaborator: ${error.message}`);
    }
  }

  /**
   * Remove collaborator from workflow
   */
  static async removeCollaborator(workflowId: string, userId: string): Promise<void> {
    const { error } = await typedSupabase
      .from('workflow_collaborators')
      .delete()
      .eq('workflow_id', workflowId)
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to remove collaborator: ${error.message}`);
    }
  }

  /**
   * Update collaborator role
   */
  static async updateCollaboratorRole(workflowId: string, userId: string, role: 'owner' | 'editor' | 'viewer'): Promise<void> {
    const { error } = await typedSupabase
      .from('workflow_collaborators')
      .update({ role })
      .eq('workflow_id', workflowId)
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to update collaborator role: ${error.message}`);
    }
  }

  /**
   * Get workflow collaborators
   */
  static async getCollaborators(workflowId: string): Promise<CollaboratorRow[]> {
    const { data, error } = await typedSupabase
      .from('workflow_collaborators')
      .select('*')
      .eq('workflow_id', workflowId)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(`Failed to get collaborators: ${error.message}`);
    }

    return data;
  }

  /**
   * Check if user can edit workflow
   */
  static async canEditWorkflow(workflowId: string, userId?: string): Promise<boolean> {
    if (!userId) {
      return false;
    }

    const { data, error } = await typedSupabase
      .from('workflows')
      .select(`
        created_by,
        workflow_collaborators!inner (
          role
        )
      `)
      .eq('id', workflowId)
      .eq('workflow_collaborators.user_id', userId)
      .single();

    if (error || !data) {
      return false;
    }

    // Owner can always edit
    if (data.created_by === userId) {
      return true;
    }

    // Check collaborator role
    const collaborator = data.workflow_collaborators?.[0];
    return collaborator?.role === 'owner' || collaborator?.role === 'editor';
  }

  /**
   * Duplicate workflow
   */
  static async duplicateWorkflow(id: string, newName: string): Promise<WorkflowMetadata> {
    const workflow = await this.getWorkflow(id);
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    return this.createWorkflow({
      name: newName,
      description: `Copy of ${workflow.metadata.name}`,
      definition: workflow.definition,
      isPublic: false,
    });
  }

  /**
   * Map database row to metadata
   */
  private static mapRowToMetadata(row: WorkflowRow, collaborators?: CollaboratorRow[]): WorkflowMetadata {
    return {
      id: row.id,
      name: row.name,
      description: row.description || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.created_by,
      isPublic: row.is_public,
      version: row.version,
      collaborators,
    };
  }
}