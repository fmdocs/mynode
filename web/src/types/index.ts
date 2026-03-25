// === Shared Types matching backend entities ===

export interface Region {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  zones?: Zone[];
  createdAt: string;
  updatedAt: string;
}

export interface Zone {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  regionId: string;
  region?: Region;
  nodes?: ComputeNode[];
  createdAt: string;
  updatedAt: string;
}

export enum NodeStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  MAINTENANCE = 'maintenance',
  ERROR = 'error',
}

export interface ComputeNode {
  id: string;
  name: string;
  ipAddress: string;
  sshPort: number;
  libvirtUri?: string;
  status: NodeStatus;
  cpuCores: number;
  cpuModel?: string;
  memoryTotalMb: number;
  diskTotalGb: number;
  os?: string;
  kernelVersion?: string;
  zoneId?: string;
  zone?: Zone;
  vms?: VirtualMachine[];
  labels?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export enum VmStatus {
  CREATING = 'creating',
  RUNNING = 'running',
  STOPPED = 'stopped',
  PAUSED = 'paused',
  ERROR = 'error',
  DELETING = 'deleting',
}

export interface VirtualMachine {
  id: string;
  name: string;
  status: VmStatus;
  vcpuCount: number;
  memoryMb: number;
  diskGb: number;
  osImage?: string;
  ipAddress?: string;
  macAddress?: string;
  libvirtDomain?: string;
  nodeId: string;
  node?: ComputeNode;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Metric {
  id: string;
  targetType: 'node' | 'vm';
  targetId: string;
  cpuUsagePercent?: number;
  memoryUsedMb?: number;
  memoryTotalMb?: number;
  diskUsedGb?: number;
  diskTotalGb?: number;
  networkRxBytes?: number;
  networkTxBytes?: number;
  timestamp: string;
}

export interface DashboardData {
  nodes: { total: number; online: number; offline: number };
  vms: { total: number; running: number; stopped: number };
  resources: {
    totalCpuCores: number;
    totalMemoryMb: number;
    allocatedVcpus: number;
    allocatedMemoryMb: number;
  };
}

export enum OsType {
  LINUX = 'linux',
  WINDOWS = 'windows',
  OTHER = 'other',
}

export interface Image {
  id: string;
  name: string;
  description?: string;
  filePath: string;
  osType: OsType;
  osName?: string;
  osVersion?: string;
  arch?: string;
  sizeBytes?: number;
  format: string;
  minDiskGb: number;
  minMemoryMb: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateImageDto {
  name: string;
  filePath: string;
  description?: string;
  osType?: OsType;
  osName?: string;
  osVersion?: string;
  arch?: string;
  format?: string;
  minDiskGb?: number;
  minMemoryMb?: number;
}

export interface CreateNodeDto {
  name: string;
  ipAddress: string;
  sshPort?: number;
  libvirtUri?: string;
  zoneId?: string;
  labels?: Record<string, string>;
}

export interface CreateVmDto {
  name: string;
  nodeId: string;
  vcpuCount?: number;
  memoryMb?: number;
  diskGb?: number;
  osImage?: string;
  metadata?: Record<string, unknown>;
}
