import { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Spin, Typography } from 'antd';
import {
  ClusterOutlined,
  DesktopOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { getDashboard } from '../services/api';
import type { DashboardData } from '../types';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch(() => {
        // API not available, show empty state
        setData({
          nodes: { total: 0, online: 0, offline: 0 },
          vms: { total: 0, running: 0, stopped: 0 },
          resources: {
            totalCpuCores: 0,
            totalMemoryMb: 0,
            allocatedVcpus: 0,
            allocatedMemoryMb: 0,
          },
        });
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!data) return null;

  const memUsagePercent =
    data.resources.totalMemoryMb > 0
      ? ((data.resources.allocatedMemoryMb / data.resources.totalMemoryMb) * 100).toFixed(1)
      : '0';
  const cpuUsagePercent =
    data.resources.totalCpuCores > 0
      ? ((data.resources.allocatedVcpus / data.resources.totalCpuCores) * 100).toFixed(1)
      : '0';

  return (
    <div>
      <Typography.Title level={4} style={{ marginBottom: 24 }}>
        资源概览
      </Typography.Title>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="计算节点"
              value={data.nodes.total}
              prefix={<ClusterOutlined />}
              suffix="台"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="在线节点"
              value={data.nodes.online}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              suffix={`/ ${data.nodes.total}`}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="虚拟机总数"
              value={data.vms.total}
              prefix={<DesktopOutlined />}
              suffix="台"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="运行中VM"
              value={data.vms.running}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              suffix={`/ ${data.vms.total}`}
            />
          </Card>
        </Col>
      </Row>

      <Typography.Title level={4} style={{ margin: '24px 0 16px' }}>
        资源分配
      </Typography.Title>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总CPU核数"
              value={data.resources.totalCpuCores}
              suffix="核"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="CPU分配率"
              value={cpuUsagePercent}
              suffix="%"
              valueStyle={{
                color: parseFloat(cpuUsagePercent) > 80 ? '#cf1322' : '#3f8600',
              }}
            />
            <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
              已分配 {data.resources.allocatedVcpus} / {data.resources.totalCpuCores} 核
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总内存"
              value={(data.resources.totalMemoryMb / 1024).toFixed(1)}
              suffix="GB"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="内存分配率"
              value={memUsagePercent}
              suffix="%"
              valueStyle={{
                color: parseFloat(memUsagePercent) > 80 ? '#cf1322' : '#3f8600',
              }}
            />
            <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
              已分配 {(data.resources.allocatedMemoryMb / 1024).toFixed(1)} /{' '}
              {(data.resources.totalMemoryMb / 1024).toFixed(1)} GB
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
