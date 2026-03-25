import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Tag,
  message,
  Typography,
  Popconfirm,
} from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { getImages, createImage, deleteImage, updateImage } from '../services/api';
import type { Image } from '../types';

const osTypeColors: Record<string, string> = {
  linux: 'green',
  windows: 'blue',
  other: 'default',
};

export default function ImagesPage() {
  const [images, setImages] = useState<Image[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const load = () => {
    setLoading(true);
    getImages()
      .then(setImages)
      .catch(() => message.error('加载镜像列表失败'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await createImage(values);
      message.success('镜像注册成功');
      setModalOpen(false);
      form.resetFields();
      load();
    } catch {
      // validation
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteImage(id);
      message.success('镜像已删除');
      load();
    } catch {
      message.error('删除失败');
    }
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    try {
      await updateImage(id, { enabled });
      message.success(enabled ? '已启用' : '已禁用');
      load();
    } catch {
      message.error('操作失败');
    }
  };

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name', width: 200 },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: '操作系统',
      key: 'os',
      width: 180,
      render: (_: unknown, r: Image) => (
        <Space>
          <Tag color={osTypeColors[r.osType]}>{r.osType.toUpperCase()}</Tag>
          {r.osName && <span>{r.osName} {r.osVersion}</span>}
        </Space>
      ),
    },
    { title: '架构', dataIndex: 'arch', key: 'arch', width: 80, render: (v: string) => v || '-' },
    { title: '格式', dataIndex: 'format', key: 'format', width: 80 },
    {
      title: '最小配置',
      key: 'minSpec',
      width: 140,
      render: (_: unknown, r: Image) => `${r.minDiskGb}GB / ${r.minMemoryMb}MB`,
    },
    {
      title: '镜像路径',
      dataIndex: 'filePath',
      key: 'filePath',
      ellipsis: true,
      width: 300,
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 80,
      render: (enabled: boolean, r: Image) => (
        <Switch
          checked={enabled}
          size="small"
          onChange={(v) => handleToggle(r.id, v)}
        />
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      render: (_: unknown, r: Image) => (
        <Popconfirm title="确认删除该镜像?" onConfirm={() => handleDelete(r.id)}>
          <Button size="small" danger>删除</Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          系统镜像管理
        </Typography.Title>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            注册镜像
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={images}
        loading={loading}
        pagination={{ pageSize: 20 }}
        scroll={{ x: 1200 }}
      />

      <Modal
        title="注册系统镜像"
        open={modalOpen}
        onOk={handleCreate}
        onCancel={() => setModalOpen(false)}
        okText="注册"
        cancelText="取消"
        width={600}
      >
        <Form form={form} layout="vertical" initialValues={{ osType: 'linux', format: 'qcow2', arch: 'x86_64', minDiskGb: 10, minMemoryMb: 512 }}>
          <Form.Item name="name" label="镜像名称" rules={[{ required: true, message: '请输入镜像名称' }]}>
            <Input placeholder="ubuntu-22.04-server" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input placeholder="Ubuntu 22.04 LTS Server Cloud Image" />
          </Form.Item>
          <Form.Item
            name="filePath"
            label="镜像文件路径"
            rules={[{ required: true, message: '请输入镜像在节点上的绝对路径' }]}
            extra="镜像文件需要提前放到计算节点的 /var/lib/libvirt/images/ 目录下"
          >
            <Input placeholder="/var/lib/libvirt/images/ubuntu-22.04-server-cloudimg-amd64.qcow2" />
          </Form.Item>
          <Space size="large">
            <Form.Item name="osType" label="系统类型">
              <Select style={{ width: 120 }}>
                <Select.Option value="linux">Linux</Select.Option>
                <Select.Option value="windows">Windows</Select.Option>
                <Select.Option value="other">其他</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="osName" label="系统名称">
              <Input placeholder="Ubuntu" style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="osVersion" label="版本">
              <Input placeholder="22.04" style={{ width: 100 }} />
            </Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="arch" label="架构">
              <Select style={{ width: 120 }}>
                <Select.Option value="x86_64">x86_64</Select.Option>
                <Select.Option value="aarch64">aarch64</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="format" label="格式">
              <Select style={{ width: 100 }}>
                <Select.Option value="qcow2">qcow2</Select.Option>
                <Select.Option value="raw">raw</Select.Option>
                <Select.Option value="iso">iso</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="minDiskGb" label="最小磁盘(GB)">
              <InputNumber min={1} />
            </Form.Item>
            <Form.Item name="minMemoryMb" label="最小内存(MB)">
              <InputNumber min={128} step={128} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
