import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import DashboardPage from './pages/DashboardPage';
import NodesPage from './pages/NodesPage';
import NodeDetailPage from './pages/NodeDetailPage';
import VmsPage from './pages/VmsPage';
import RegionsPage from './pages/RegionsPage';
import ImagesPage from './pages/ImagesPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AppLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="regions" element={<RegionsPage />} />
        <Route path="nodes" element={<NodesPage />} />
        <Route path="nodes/:id" element={<NodeDetailPage />} />
        <Route path="vms" element={<VmsPage />} />
        <Route path="images" element={<ImagesPage />} />
      </Route>
    </Routes>
  );
}
