import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ReactFlowProvider } from '@xyflow/react';
import { ETLWorkflowDemo } from './pages/ETLWorkflowDemo';
import '@xyflow/react/dist/style.css';
import './index.css';

/**
 * 主应用组件
 * 提供路由和全局状态管理
 */
function App() {
  return (
    <ReactFlowProvider>
      <Router>
        <div className="App">
          <Routes>
            <Route path="/" element={<Navigate to="/demo" replace />} />
            <Route path="/demo" element={<ETLWorkflowDemo />} />
            <Route path="*" element={<Navigate to="/demo" replace />} />
          </Routes>
        </div>
      </Router>
    </ReactFlowProvider>
  );
}

export default App;