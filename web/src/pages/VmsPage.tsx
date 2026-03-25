import { useEffect, useState } from 'react';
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
  Dropdown,
} from 'antd';
import { PlusOutlined, ReloadOutlined, DownOutlined } from '@ant-design/icons';
import { getVms, getNodes, getImages, createVm, deleteVm, vmAction } from '../services/api';
import type { VirtualMachine, ComputeNode, VmStatus, Image } from '../types';

const statusColors: Record<string, string> = {
  running: 'green',
  stopped: 'default',
  creating: 'blue',
  paused: 'orange',
  error: 'red',
  deleting: 'red',
};

export default function VmsPage() {
  const [vms, setVms] = useState<VirtualMachine[]>([]);
  const [nodes, setNodes] = useState<ComputeNode[]>([]);
  const [images, setImages] = useState<Image[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const load = () => {
    setLoading(true);
    Promise.all([getVms(), getNodes(), getImages(true)])
      .then(([v, n, imgs]) => {
        setVms(v);
        setNodes(n);
        setImages(imgs);
      })
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await createVm(values);
      message.success('虚拟机创建中...');
      setModalOpen(false);
      form.resetFields();
      load();
    } catch {
      // validation or API error
    }
  };

  const handleAction = async (id: string, action: string) => {
    try {
      await vmAction(id, action);
      message.success(`操作 ${action} 执行成功`);
      load();
    } catch {
      message.error('操作失败');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteVm(id);
      message.success('虚拟机已删除');
      load();
    } catch {
      message.error('删除失败');
    }
  };

  const getActionItems = (record: VirtualMachine) => {
    const items = [];
    if (record.status === 'stopped') {
      items.push({ key: 'start', label: '启动' });
    }
    if (record.status === 'running') {
      items.push({ key: 'stop', label: '关机' });
      items.push({ key: 'force-stop', label: '强制关机' });
      items.push({ key: 'pause', label: '暂停' });
      items.push({ key: 'reboot', label: '重启' });
    }
    if (record.status === 'paused') {
      items.push({ key: 'resume', label: '恢复' });
    }
    return items;
  };

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: VmStatus) => (
        <Tag color={statusColors[status]}>{status.toUpperCase()}</Tag>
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
    {
      title: '所属节点',
      key: 'node',
      render: (_: unknown, r: VirtualMachine) => r.node?.name ?? '-',
    },
    {
      title: 'IP',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      render: (v: string) => v || '-',
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: unknown, record: VirtualMachine) => {
        const actionItems = getActionItems(record);
        return (
          <Space>
            {actionItems.length > 0 && (
              <Dropdown
                menu={{
                  items: actionItems,
                  onClick: ({ key }) => handleAction(record.id, key),
                }}
              >
                <Button size="small">
                  电源操作 <DownOutlined />
                </Button>
              </Dropdown>
            )}
            <Popconfirm
              title="确认删除该虚拟机？"
              onConfirm={() => handleDelete(record.id)}
            >
              <Button size="small" danger>
                删除
              </Button>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          虚拟机管理
        </Typography.Title>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>
            刷新
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            创建虚拟机
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={vms}
        loading={loading}
        pagination={{ pageSize: 20 }}
      />

      <Modal
        title="创建虚拟机"
        open={modalOpen}
        onOk={handleCreate}
        onCancel={() => setModalOpen(false)}
        okText="创建"
        cancelText="取消"
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入VM名称' }]}>
            <Input placeholder="web-server-01" />
          </Form.Item>
          <Form.Item name="nodeId" label="目标节点" rules={[{ required: true, message: '请选择节点' }]}>
            <Select placeholder="选择计算节点">
              {nodes
                .filter((n) => n.status === 'online')
                .map((n) => (
                  <Select.Option key={n.id} value={n.id}>
                    {n.name} ({n.ipAddress}) - {n.cpuCores}核 / {(n.memoryTotalMb / 1024).toFixed(0)}GB
                  </Select.Option>
                ))}
            </Select>
          </Form.Item>
          <Space size="large">
            <Form.Item name="vcpuCount" label="vCPU" initialValue={1}>
              <InputNumber min={1} max={128} />
            </Form.Item>
            <Form.Item name="memoryMb" label="内存 (MB)" initialValue={1024}>
              <InputNumber min={256} step={256} />
            </Form.Item>
            <Form.Item name="diskGb" label="磁盘 (GB)" initialValue={20}>
              <InputNumber min={5} step={5} />
            </Form.Item>
          </Space>
          <Form.Item name="osImage" label="系统镜像" rules={[{ required: true, message: '请选择系统镜像' }]}>
            <Select
              placeholder="选择系统镜像"
              showSearch
              optionFilterProp="label"
              onChange={(value: string) => {
                const img = images.find((i) => i.filePath === value);
                if (img) {
                  if (img.minDiskGb && (form.getFieldValue('diskGb') || 0) < img.minDiskGb) {
                    form.setFieldValue('diskGb', img.minDiskGb);
                  }
                  if (img.minMemoryMb && (form.getFieldValue('memoryMb') || 0) < img.minMemoryMb) {
                    form.setFieldValue('memoryMb', img.minMemoryMb);
                  }
                }
              }}
              options={images.map((img) => ({
                value: img.filePath,
                label: `${img.name} (${img.osType}/${img.arch || 'x86_64'}) - ${img.format}`,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
