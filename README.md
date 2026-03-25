# Cloud Platform — 物理机管理监控平台

混合云管理平台 MVP 版本，采用层级架构：**Global → Region → Zone → Node → VM**

## 架构

```
┌─────────────────────────────────────────────┐
│                  Global                      │
│  ┌─────────────┐     ┌─────────────┐        │
│  │ Region: 华东 │     │ Region: 华北 │       │
│  │  ┌────────┐ │     │  ┌────────┐ │        │
│  │  │Zone 1a │ │     │  │Zone 2a │ │        │
│  │  │ Node-1 │ │     │  │ Node-3 │ │        │
│  │  │  VM-A  │ │     │  │  VM-D  │ │        │
│  │  │  VM-B  │ │     │  │  VM-E  │ │        │
│  │  └────────┘ │     │  └────────┘ │        │
│  │  ┌────────┐ │     └─────────────┘        │
│  │  │Zone 1b │ │                             │
│  │  │ Node-2 │ │                             │
│  │  │  VM-C  │ │                             │
│  │  └────────┘ │                             │
│  └─────────────┘                             │
└─────────────────────────────────────────────┘
```

## 技术栈

| 层       | 技术                     |
| -------- | ----------------------- |
| 后端     | NestJS + TypeScript      |
| 前端     | React + Ant Design + Vite |
| 数据库   | PostgreSQL + TypeORM     |
| 虚拟化   | libvirt/KVM (virsh CLI)  |
| 部署     | Docker Compose           |

## 目录结构

```
mynode/
├── server/                     # NestJS 后端
│   ├── src/
│   │   ├── common/services/    # libvirt 服务层
│   │   ├── modules/
│   │   │   ├── regions/        # 区域管理
│   │   │   ├── zones/          # 可用区管理
│   │   │   ├── nodes/          # 计算节点管理
│   │   │   ├── vms/            # 虚拟机管理
│   │   │   └── monitor/        # 监控指标采集
│   │   ├── app.module.ts
│   │   └── main.ts
│   └── .env
├── web/                        # React 前端
│   ├── src/
│   │   ├── components/         # 布局组件
│   │   ├── pages/              # 页面
│   │   ├── services/           # API 调用层
│   │   └── types/              # 共享类型
│   └── vite.config.ts
├── docker-compose.yml
├── Dockerfile
└── README.md
```

## 快速启动

### 方式一：Docker Compose (推荐)

```bash
# 启动数据库和服务
docker compose up -d

# 访问
# - 前端: http://localhost:3000
# - API Docs: http://localhost:3000/api/docs
```

### 方式二：本地开发

**前置要求:**
- Node.js >= 18
- PostgreSQL 运行中
- (可选) libvirt/KVM 已安装

```bash
# 1. 启动 PostgreSQL (如使用 Docker)
docker compose up postgres -d

# 2. 安装后端依赖并启动
cd server
cp .env.example .env    # 编辑配置
npm install
npm run start:dev

# 3. 安装前端依赖并启动 (新终端)
cd web
npm install
npm run dev
```

访问:
- 前端: http://localhost:5173
- API Docs: http://localhost:3000/api/docs
- API Base: http://localhost:3000/api

## API 概览

| 方法   | 路径                        | 描述           |
| ------ | --------------------------- | -------------- |
| GET    | /api/monitor/dashboard      | 仪表盘概览     |
| GET    | /api/regions                | 区域列表       |
| POST   | /api/regions                | 创建区域       |
| GET    | /api/zones                  | 可用区列表     |
| POST   | /api/zones                  | 创建可用区     |
| GET    | /api/nodes                  | 计算节点列表   |
| POST   | /api/nodes                  | 注册计算节点   |
| POST   | /api/nodes/:id/probe        | 探测节点硬件   |
| GET    | /api/vms                    | 虚拟机列表     |
| POST   | /api/vms                    | 创建虚拟机     |
| POST   | /api/vms/:id/action         | VM电源操作     |
| DELETE | /api/vms/:id                | 删除虚拟机     |
| GET    | /api/monitor/nodes/:id/metrics | 节点监控指标 |
| GET    | /api/monitor/vms/:id/metrics   | VM监控指标   |

## 核心功能

### MVP (当前版本)
- [x] 区域 (Region) / 可用区 (Zone) 管理
- [x] 计算节点注册、探测、状态管理
- [x] 通过 libvirt/KVM 创建和管理 VM
- [x] VM 生命周期管理 (启动/关机/暂停/恢复/重启)
- [x] 基础资源监控 (CPU/内存/网络)
- [x] 仪表盘资源概览
- [x] Swagger API 文档

### 后期演进路线
- [ ] 用户认证与 RBAC 权限控制
- [ ] 多云接入 (AWS/Ali/Huawei Cloud Provider)
- [ ] VPC 网络管理
- [ ] 存储卷管理
- [ ] 镜像仓库管理
- [ ] 告警规则配置
- [ ] VM 控制台 (VNC/noVNC)
- [ ] 自动伸缩策略
- [ ] Terraform/Ansible 集成
- [ ] Kubernetes 集群管理

## libvirt/KVM 配置

在物理节点上安装 KVM:

```bash
# Ubuntu/Debian
sudo apt install qemu-kvm libvirt-daemon-system libvirt-clients bridge-utils

# 确认 KVM 可用
sudo kvm-ok
virsh list --all
```

远程连接 URI 格式:
```
qemu+ssh://root@<node-ip>/system
```

## License

MIT
