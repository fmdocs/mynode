import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card,
  Descriptions,
  Tag,
  Table,
  Button,
  Space,
  Spin,
  Typography,
  message,
} from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { getNode, probeNode, getVms } from '../services/api';
import type { ComputeNode, VirtualMachine, VmStatus } from '../types';

const statusColors: Record<string, string> = {
  online: 'green',
  offline: 'default',
  maintenance: 'orange',
  error: 'red',
  running: 'green',
  stopped: 'default',
  creating: 'blue',
  paused: 'orange',
  deleting: 'red',
};

export default function NodeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [node, setNode] = useState<ComputeNode | null>(null);
  const [vms, setVms] = useState<VirtualMachine[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    if (!id) return;
    setLoading(true);
    Promise.all([getNode(id), getVms(id)])
      .then(([n, v]) => {
        setNode(n);
        setVms(v);
      })
      .catch(() => message.error('加载节点信息失败'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  const handleProbe = async () => {
    if (!id) return;
    try {
      await probeNode(id);
      message.success('探测完成');
      load();
    } catch {
      message.error('探测失败');
    }
  };

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!node) return <div>节点未找到</div>;

  const vmColumns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (s: VmStatus) => (
        <Tag color={statusColors[s]}>{s.toUpperCase()}</Tag>
      ),
    },
    { title: 'vCPU', dataIndex: 'vcpuCount', key: 'vcpuCount' },
    {
      title: '内存',
      dataIndex: 'memoryMb',
      key: 'memoryMb',
      render: (mb: number) => `${(mb / 1024).toFixed(1)} GB`,
    },
    {
      title: '磁盘',
      dataIndex: 'diskGb',
      key: 'diskGb',
      render: (gb: number) => `${gb} GB`,
    },
    { title: 'IP', dataIndex: 'ipAddress', key: 'ipAddress', render: (v: string) => v || '-' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          节点详情: {node.name}
        </Typography.Title>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>
            刷新
          </Button>
          <Button onClick={handleProbe}>探测硬件</Button>
        </Space>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Descriptions column={3} bordered size="small">
          <Descriptions.Item label="名称">{node.name}</Descriptions.Item>
          <Descriptions.Item label="IP地址">{node.ipAddress}</Descriptions.Item>
          <Descriptions.Item label="状态">
            <Tag color={statusColors[node.status]}>{node.status.toUpperCase()}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="CPU">
            {node.cpuCores} 核 {node.cpuModel && `(${node.cpuModel})`}
          </Descriptions.Item>
          <Descriptions.Item label="内存">
            {(node.memoryTotalMb / 1024).toFixed(1)} GB
          </Descriptions.Item>
          <Descriptions.Item label="磁盘">{node.diskTotalGb} GB</Descriptions.Item>
          <Descriptions.Item label="操作系统">{node.os || '-'}</Descriptions.Item>
          <Descriptions.Item label="内核">{node.kernelVersion || '-'}</Descriptions.Item>
          <Descriptions.Item label="可用区">{node.zone?.name || '-'}</Descriptions.Item>
          <Descriptions.Item label="Libvirt URI" span={3}>
            {node.libvirtUri || '-'}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Typography.Title level={5} style={{ marginBottom: 12 }}>
        虚拟机列表 ({vms.length})
      </Typography.Title>
      <Table
        rowKey="id"
        columns={vmColumns}
        dataSource={vms}
        pagination={false}
      />
    </div>
  );
}
