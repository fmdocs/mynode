import { useEffect, useState } from 'react';
import {
  Card,
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  message,
  Typography,
  Popconfirm,
  Collapse,
  Tag,
} from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  getRegions,
  createRegion,
  deleteRegion,
  getZones,
  createZone,
  deleteZone,
} from '../services/api';
import type { Region, Zone } from '../types';

export default function RegionsPage() {
  const [regions, setRegions] = useState<Region[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [regionForm] = Form.useForm();
  const [zoneForm] = Form.useForm();

  const load = () => {
    setLoading(true);
    Promise.all([getRegions(), getZones()])
      .then(([r, z]) => {
        setRegions(r);
        setZones(z);
      })
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCreateRegion = async () => {
    try {
      const values = await regionForm.validateFields();
      await createRegion(values);
      message.success('区域创建成功');
      setRegionModalOpen(false);
      regionForm.resetFields();
      load();
    } catch {
      // validation
    }
  };

  const handleCreateZone = async () => {
    try {
      const values = await zoneForm.validateFields();
      await createZone(values);
      message.success('可用区创建成功');
      setZoneModalOpen(false);
      zoneForm.resetFields();
      load();
    } catch {
      // validation
    }
  };

  const collapseItems = regions.map((region) => ({
    key: region.id,
    label: (
      <Space>
        <strong>{region.name}</strong>
        {region.description && <span style={{ color: '#999' }}>({region.description})</span>}
        <Tag color={region.enabled ? 'green' : 'default'}>
          {region.enabled ? '启用' : '禁用'}
        </Tag>
        <Tag>{zones.filter((z) => z.regionId === region.id).length} 可用区</Tag>
      </Space>
    ),
    extra: (
      <Popconfirm
        title="确认删除该区域？"
        onConfirm={(e) => {
          e?.stopPropagation();
          deleteRegion(region.id).then(() => {
            message.success('已删除');
            load();
          });
        }}
        onCancel={(e) => e?.stopPropagation()}
      >
        <Button size="small" danger onClick={(e) => e.stopPropagation()}>
          删除
        </Button>
      </Popconfirm>
    ),
    children: (
      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={zones.filter((z) => z.regionId === region.id)}
        columns={[
          { title: '可用区名称', dataIndex: 'name', key: 'name' },
          { title: '描述', dataIndex: 'description', key: 'description', render: (v: string) => v || '-' },
          {
            title: '节点数',
            key: 'nodeCount',
            render: (_: unknown, z: Zone) => z.nodes?.length ?? 0,
          },
          {
            title: '状态',
            dataIndex: 'enabled',
            key: 'enabled',
            render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? '启用' : '禁用'}</Tag>,
          },
          {
            title: '操作',
            key: 'action',
            render: (_: unknown, z: Zone) => (
              <Popconfirm
                title="确认删除?"
                onConfirm={() => deleteZone(z.id).then(() => { message.success('已删除'); load(); })}
              >
                <Button size="small" danger>删除</Button>
              </Popconfirm>
            ),
          },
        ]}
      />
    ),
  }));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          区域 / 可用区管理
        </Typography.Title>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          <Button onClick={() => setZoneModalOpen(true)} icon={<PlusOutlined />}>
            添加可用区
          </Button>
          <Button type="primary" onClick={() => setRegionModalOpen(true)} icon={<PlusOutlined />}>
            添加区域
          </Button>
        </Space>
      </div>

      <Card loading={loading}>
        {regions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            暂无区域，请先创建区域
          </div>
        ) : (
          <Collapse items={collapseItems} defaultActiveKey={regions.map((r) => r.id)} />
        )}
      </Card>

      <Modal
        title="添加区域"
        open={regionModalOpen}
        onOk={handleCreateRegion}
        onCancel={() => setRegionModalOpen(false)}
        okText="创建"
        cancelText="取消"
      >
        <Form form={regionForm} layout="vertical">
          <Form.Item name="name" label="区域名称" rules={[{ required: true }]}>
            <Input placeholder="cn-east" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input placeholder="华东区域" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="添加可用区"
        open={zoneModalOpen}
        onOk={handleCreateZone}
        onCancel={() => setZoneModalOpen(false)}
        okText="创建"
        cancelText="取消"
      >
        <Form form={zoneForm} layout="vertical">
          <Form.Item name="name" label="可用区名称" rules={[{ required: true }]}>
            <Input placeholder="cn-east-1a" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input placeholder="华东可用区A" />
          </Form.Item>
          <Form.Item name="regionId" label="所属区域" rules={[{ required: true }]}>
            <Select placeholder="选择区域">
              {regions.map((r) => (
                <Select.Option key={r.id} value={r.id}>
                  {r.name} {r.description && `(${r.description})`}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
