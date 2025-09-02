-- 创建工作流表
CREATE TABLE IF NOT EXISTS workflows (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID NOT NULL,
  is_public BOOLEAN DEFAULT FALSE,
  version INTEGER DEFAULT 1
);

-- 创建工作流协作表
CREATE TABLE IF NOT EXISTS workflow_collaborations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  operation_type VARCHAR(50) NOT NULL CHECK (operation_type IN ('node_add', 'node_update', 'node_delete', 'edge_add', 'edge_delete', 'workflow_update')),
  operation_data JSONB NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  applied BOOLEAN DEFAULT FALSE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_workflows_created_by ON workflows(created_by);
CREATE INDEX IF NOT EXISTS idx_workflows_updated_at ON workflows(updated_at);
CREATE INDEX IF NOT EXISTS idx_workflows_is_public ON workflows(is_public);

CREATE INDEX IF NOT EXISTS idx_workflow_collaborations_workflow_id ON workflow_collaborations(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_collaborations_user_id ON workflow_collaborations(user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_collaborations_timestamp ON workflow_collaborations(timestamp);
CREATE INDEX IF NOT EXISTS idx_workflow_collaborations_applied ON workflow_collaborations(applied);

-- 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 为工作流表添加更新时间触发器
DROP TRIGGER IF EXISTS update_workflows_updated_at ON workflows;
CREATE TRIGGER update_workflows_updated_at
    BEFORE UPDATE ON workflows
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 创建版本递增函数
CREATE OR REPLACE FUNCTION increment_version(workflow_id UUID)
RETURNS INTEGER AS $$
DECLARE
    current_version INTEGER;
BEGIN
    SELECT version INTO current_version FROM workflows WHERE id = workflow_id;
    RETURN current_version + 1;
END;
$$ LANGUAGE plpgsql;

-- 启用行级安全策略
ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_collaborations ENABLE ROW LEVEL SECURITY;

-- 工作流表的RLS策略
-- 用户可以查看自己创建的工作流和公开的工作流
CREATE POLICY "Users can view own workflows and public workflows" ON workflows
    FOR SELECT USING (
        created_by = auth.uid() OR is_public = true
    );

-- 用户只能创建自己的工作流
CREATE POLICY "Users can create own workflows" ON workflows
    FOR INSERT WITH CHECK (created_by = auth.uid());

-- 用户只能更新自己的工作流
CREATE POLICY "Users can update own workflows" ON workflows
    FOR UPDATE USING (created_by = auth.uid());

-- 用户只能删除自己的工作流
CREATE POLICY "Users can delete own workflows" ON workflows
    FOR DELETE USING (created_by = auth.uid());

-- 协作表的RLS策略
-- 用户可以查看参与的工作流的协作记录
CREATE POLICY "Users can view collaborations for accessible workflows" ON workflow_collaborations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM workflows w 
            WHERE w.id = workflow_collaborations.workflow_id 
            AND (w.created_by = auth.uid() OR w.is_public = true)
        )
    );

-- 用户可以为可访问的工作流创建协作记录
CREATE POLICY "Users can create collaborations for accessible workflows" ON workflow_collaborations
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        EXISTS (
            SELECT 1 FROM workflows w 
            WHERE w.id = workflow_collaborations.workflow_id 
            AND (w.created_by = auth.uid() OR w.is_public = true)
        )
    );

-- 用户可以更新自己的协作记录
CREATE POLICY "Users can update own collaborations" ON workflow_collaborations
    FOR UPDATE USING (user_id = auth.uid());

-- 授权给匿名用户和认证用户
GRANT SELECT, INSERT, UPDATE, DELETE ON workflows TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON workflow_collaborations TO anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION increment_version(UUID) TO anon, authenticated;