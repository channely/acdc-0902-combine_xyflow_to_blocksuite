/**
 * Real-time collaboration service using Supabase Realtime
 */
import { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { typedSupabase, supabaseHelpers, Database } from '../lib/supabase';
import { CRDTOperation } from '../crdt/WorkflowGraphCRDT';

type OperationRow = Database['public']['Tables']['workflow_operations']['Row'];
type OperationInsert = Database['public']['Tables']['workflow_operations']['Insert'];
type SessionRow = Database['public']['Tables']['user_sessions']['Row'];
type SessionInsert = Database['public']['Tables']['user_sessions']['Insert'];
type SessionUpdate = Database['public']['Tables']['user_sessions']['Update'];

export interface CollaborationUser {
  id: string;
  sessionData: any;
  lastSeen: string;
  isActive: boolean;
}

export interface CollaborationEvents {
  operationReceived: (operation: CRDTOperation, userId: string) => void;
  userJoined: (user: CollaborationUser) => void;
  userLeft: (userId: string) => void;
  userUpdated: (user: CollaborationUser) => void;
  connectionStatusChanged: (connected: boolean) => void;
}

export class CollaborationService {
  private workflowId: string;
  private channel: RealtimeChannel | null = null;
  private sessionId: string | null = null;
  private sequenceNumber = 0;
  private eventHandlers: Partial<CollaborationEvents> = {};
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private isConnected = false;

  constructor(workflowId: string) {
    this.workflowId = workflowId;
  }

  /**
   * Connect to real-time collaboration
   */
  async connect(): Promise<void> {
    const userId = await supabaseHelpers.getUserId();
    if (!userId) {
      throw new Error('User must be authenticated for collaboration');
    }

    // Create or update user session
    await this.createOrUpdateSession(userId);

    // Set up realtime channel
    this.channel = typedSupabase.channel(`workflow:${this.workflowId}`, {
      config: {
        presence: {
          key: userId,
        },
      },
    });

    // Listen for operation changes
    this.channel
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'workflow_operations',
          filter: `workflow_id=eq.${this.workflowId}`,
        },
        this.handleOperationInsert.bind(this)
      )
      // Listen for session changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_sessions',
          filter: `workflow_id=eq.${this.workflowId}`,
        },
        this.handleSessionChange.bind(this)
      )
      // Listen for presence changes
      .on('presence', { event: 'sync' }, this.handlePresenceSync.bind(this))
      .on('presence', { event: 'join' }, this.handlePresenceJoin.bind(this))
      .on('presence', { event: 'leave' }, this.handlePresenceLeave.bind(this));

    // Subscribe to channel
    const status = await this.channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        this.isConnected = true;
        this.eventHandlers.connectionStatusChanged?.(true);
        
        // Track presence
        await this.channel?.track({
          userId,
          joinedAt: new Date().toISOString(),
        });

        // Start heartbeat
        this.startHeartbeat();
      } else if (status === 'CLOSED') {
        this.isConnected = false;
        this.eventHandlers.connectionStatusChanged?.(false);
        this.stopHeartbeat();
      }
    });

    // Load initial sequence number
    await this.loadSequenceNumber();
  }

  /**
   * Disconnect from collaboration
   */
  async disconnect(): Promise<void> {
    this.stopHeartbeat();
    
    if (this.channel) {
      await this.channel.unsubscribe();
      this.channel = null;
    }

    // Mark session as inactive
    if (this.sessionId) {
      await this.updateSessionStatus(false);
    }

    this.isConnected = false;
    this.eventHandlers.connectionStatusChanged?.(false);
  }

  /**
   * Send CRDT operation
   */
  async sendOperation(operation: CRDTOperation): Promise<void> {
    const userId = await supabaseHelpers.getUserId();
    if (!userId) {
      throw new Error('User must be authenticated to send operations');
    }

    this.sequenceNumber++;

    const operationData: OperationInsert = {
      workflow_id: this.workflowId,
      operation_type: operation.type,
      operation_data: operation,
      user_id: userId,
      sequence_number: this.sequenceNumber,
    };

    const { error } = await typedSupabase
      .from('workflow_operations')
      .insert(operationData);

    if (error) {
      throw new Error(`Failed to send operation: ${error.message}`);
    }
  }

  /**
   * Get operation history
   */
  async getOperationHistory(fromSequence = 0, limit = 100): Promise<CRDTOperation[]> {
    const { data, error } = await typedSupabase
      .from('workflow_operations')
      .select('*')
      .eq('workflow_id', this.workflowId)
      .gte('sequence_number', fromSequence)
      .order('sequence_number', { ascending: true })
      .limit(limit);

    if (error) {
      throw new Error(`Failed to get operation history: ${error.message}`);
    }

    return data.map(row => row.operation_data as CRDTOperation);
  }

  /**
   * Get active users
   */
  async getActiveUsers(): Promise<CollaborationUser[]> {
    const { data, error } = await typedSupabase
      .from('user_sessions')
      .select('*')
      .eq('workflow_id', this.workflowId)
      .eq('is_active', true)
      .order('last_seen', { ascending: false });

    if (error) {
      throw new Error(`Failed to get active users: ${error.message}`);
    }

    return data.map(this.mapSessionToUser);
  }

  /**
   * Update user session data
   */
  async updateSessionData(sessionData: any): Promise<void> {
    if (!this.sessionId) {
      return;
    }

    const { error } = await typedSupabase
      .from('user_sessions')
      .update({ session_data: sessionData })
      .eq('id', this.sessionId);

    if (error) {
      console.error('Failed to update session data:', error.message);
    }
  }

  /**
   * Register event handler
   */
  on<K extends keyof CollaborationEvents>(event: K, handler: CollaborationEvents[K]): void {
    this.eventHandlers[event] = handler;
  }

  /**
   * Remove event handler
   */
  off<K extends keyof CollaborationEvents>(event: K): void {
    delete this.eventHandlers[event];
  }

  /**
   * Get connection status
   */
  getConnectionStatus(): boolean {
    return this.isConnected;
  }

  /**
   * Get current sequence number
   */
  getCurrentSequence(): number {
    return this.sequenceNumber;
  }

  /**
   * Handle operation insert from realtime
   */
  private async handleOperationInsert(payload: RealtimePostgresChangesPayload<OperationRow>): Promise<void> {
    if (payload.eventType === 'INSERT' && payload.new) {
      const operation = payload.new.operation_data as CRDTOperation;
      const userId = payload.new.user_id;
      
      // Update sequence number
      this.sequenceNumber = Math.max(this.sequenceNumber, payload.new.sequence_number);
      
      // Don't process our own operations
      const currentUserId = await supabaseHelpers.getUserId();
      if (userId !== currentUserId) {
        this.eventHandlers.operationReceived?.(operation, userId);
      }
    }
  }

  /**
   * Handle session changes from realtime
   */
  private handleSessionChange(payload: RealtimePostgresChangesPayload<SessionRow>): void {
    if (payload.new && 'id' in payload.new) {
      const user = this.mapSessionToUser(payload.new as SessionRow);
      
      if (payload.eventType === 'INSERT') {
        this.eventHandlers.userJoined?.(user);
      } else if (payload.eventType === 'UPDATE') {
        if (user.isActive) {
          this.eventHandlers.userUpdated?.(user);
        } else {
          this.eventHandlers.userLeft?.(user.id);
        }
      }
    } else if (payload.eventType === 'DELETE' && payload.old) {
      this.eventHandlers.userLeft?.(payload.old.user_id);
    }
  }

  /**
   * Handle presence sync
   */
  private handlePresenceSync(): void {
    // Presence sync can be used for additional real-time features
  }

  /**
   * Handle presence join
   */
  private handlePresenceJoin(payload: any): void {
    // Handle user joining presence
  }

  /**
   * Handle presence leave
   */
  private handlePresenceLeave(payload: any): void {
    // Handle user leaving presence
  }

  /**
   * Create or update user session
   */
  private async createOrUpdateSession(userId: string): Promise<void> {
    const sessionData: SessionInsert = {
      user_id: userId,
      workflow_id: this.workflowId,
      session_data: {},
      is_active: true,
    };

    const { data, error } = await typedSupabase
      .from('user_sessions')
      .upsert(sessionData, {
        onConflict: 'user_id,workflow_id',
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create session: ${error.message}`);
    }

    this.sessionId = data.id;
  }

  /**
   * Update session status
   */
  private async updateSessionStatus(isActive: boolean): Promise<void> {
    if (!this.sessionId) {
      return;
    }

    const { error } = await typedSupabase
      .from('user_sessions')
      .update({ is_active: isActive })
      .eq('id', this.sessionId);

    if (error) {
      console.error('Failed to update session status:', error.message);
    }
  }

  /**
   * Load current sequence number
   */
  private async loadSequenceNumber(): Promise<void> {
    const { data, error } = await typedSupabase
      .from('workflow_operations')
      .select('sequence_number')
      .eq('workflow_id', this.workflowId)
      .order('sequence_number', { ascending: false })
      .limit(1)
      .single();

    if (!error && data) {
      this.sequenceNumber = data.sequence_number;
    }
  }

  /**
   * Start heartbeat to keep session alive
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(async () => {
      if (this.sessionId) {
        await typedSupabase
          .from('user_sessions')
          .update({ last_seen: new Date().toISOString() })
          .eq('id', this.sessionId);
      }
    }, 30000); // Update every 30 seconds
  }

  /**
   * Stop heartbeat
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Map session row to collaboration user
   */
  private mapSessionToUser(session: SessionRow): CollaborationUser {
    return {
      id: session.user_id,
      sessionData: session.session_data,
      lastSeen: session.last_seen,
      isActive: session.is_active,
    };
  }
}