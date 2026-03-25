import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  message,
  Typography,
  Popconfirm,
} from 'antd';
import { PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { getNodes, createNode, deleteNode, probeNode, getZones } from '../services/api';
import type { ComputeNode, Zone, NodeStatus } from '../types';

const statusColors: Record<string, string> = {
  online: 'green',
  offline: 'default',
  maintenance: 'orange',
  error: 'red',
};

export default function NodesPage() {
  const [nodes, setNodes] = useState<ComputeNode[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    Promise.all([getNodes(), getZones()])
      .then(([n, z]) => {
        setNodes(n);
        setZones(z);
      })
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await createNode(values);
      message.success('节点创建成功');
      setModalOpen(false);
      form.resetFields();
      load();
    } catch {
      // validation or API error
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNode(id);
      message.success('节点已删除');
      load();
    } catch {
      message.error('删除失败');
    }
  };

  const handleProbe = async (id: string) => {
    try {
      await probeNode(id);
      message.success('探测完成');
      load();
    } catch {
      message.error('探测失败');
    }
  };

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: ComputeNode) => (
        <a onClick={() => navigate(`/nodes/${record.id}`)}>{name}</a>
      ),
    },
    { title: 'IP地址', dataIndex: 'ipAddress', key: 'ipAddress' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: NodeStatus) => (
        <Tag color={statusColors[status]}>{status.toUpperCase()}</Tag>
      ),
    },
    {
      title: 'CPU',
      dataIndex: 'cpuCores',
      key: 'cpuCores',
      render: (cores: number, r: ComputeNode) =>
        cores > 0 ? `${cores} 核 ${r.cpuModel ? `(${r.cpuModel})` : ''}` : '-',
    },
    {
      title: '内存',
      dataIndex: 'memoryTotalMb',
      key: 'memoryTotalMb',
      render: (mb: number) => (mb > 0 ? `${(mb / 1024).toFixed(1)} GB` : '-'),
    },
    {
      title: 'VM数量',
      key: 'vmCount',
      render: (_: unknown, r: ComputeNode) => r.vms?.length ?? 0,
    },
    {
      title: '可用区',
      key: 'zone',
      render: (_: unknown, r: ComputeNode) => r.zone?.name ?? '-',
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: unknown, record: ComputeNode) => (
        <Space>
          <Button
            size="small"
            icon={<SearchOutlined />}
            onClick={() => handleProbe(record.id)}
          >
            探测
          </Button>
          <Popconfirm
            title="确认删除该节点？"
            onConfirm={() => handleDelete(record.id)}
          >
            <Button size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          计算节点管理
        </Typography.Title>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>
            刷新
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            添加节点
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={nodes}
        loading={loading}
        pagination={{ pageSize: 20 }}
      />

      <Modal
        title="添加计算节点"
        open={modalOpen}
        onOk={handleCreate}
        onCancel={() => setModalOpen(false)}
        okText="添加"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input placeholder="node-01" />
          </Form.Item>
          <Form.Item name="ipAddress" label="IP地址" rules={[{ required: true }]}>
            <Input placeholder="192.168.1.100" />
          </Form.Item>
          <Form.Item name="sshPort" label="SSH端口" initialValue={22}>
            <InputNumber min={1} max={65535} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="libvirtUri" label="Libvirt URI (可选)">
            <Input placeholder="qemu+ssh://root@192.168.1.100/system" />
          </Form.Item>
          <Form.Item name="zoneId" label="可用区 (可选)">
            <Select allowClear placeholder="选择可用区">
              {zones.map((z) => (
                <Select.Option key={z.id} value={z.id}>
                  {z.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
