import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Typography } from 'antd';
import {
  DashboardOutlined,
  ClusterOutlined,
  CloudServerOutlined,
  DesktopOutlined,
  GlobalOutlined,
  HddOutlined,
} from '@ant-design/icons';

const { Header, Sider, Content } = Layout;

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
    { key: '/regions', icon: <GlobalOutlined />, label: '区域 / 可用区' },
    { key: '/nodes', icon: <ClusterOutlined />, label: '计算节点' },
    { key: '/vms', icon: <DesktopOutlined />, label: '虚拟机' },
    { key: '/images', icon: <HddOutlined />, label: '系统镜像' },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="dark"
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CloudServerOutlined
            style={{ fontSize: 28, color: '#1890ff' }}
          />
          {!collapsed && (
            <Typography.Title
              level={4}
              style={{ color: '#fff', margin: '0 0 0 12px', whiteSpace: 'nowrap' }}
            >
              Cloud Platform
            </Typography.Title>
          )}
        </div>
        <Menu
          theme="dark"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <Typography.Title level={4} style={{ margin: 0 }}>
            物理机管理监控平台
          </Typography.Title>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
