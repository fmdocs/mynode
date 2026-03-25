import axios from 'axios';
import type {
  Region,
  Zone,
  ComputeNode,
  VirtualMachine,
  DashboardData,
  Metric,
  Image,
  CreateImageDto,
  CreateNodeDto,
  CreateVmDto,
} from '../types';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

// === Dashboard ===
export const getDashboard = () =>
  api.get<DashboardData>('/monitor/dashboard').then((r) => r.data);

// === Regions ===
export const getRegions = () =>
  api.get<Region[]>('/regions').then((r) => r.data);
export const createRegion = (data: { name: string; description?: string }) =>
  api.post<Region>('/regions', data).then((r) => r.data);
export const deleteRegion = (id: string) =>
  api.delete(`/regions/${id}`);

// === Zones ===
export const getZones = (regionId?: string) =>
  api.get<Zone[]>('/zones', { params: { regionId } }).then((r) => r.data);
export const createZone = (data: { name: string; description?: string; regionId: string }) =>
  api.post<Zone>('/zones', data).then((r) => r.data);
export const deleteZone = (id: string) =>
  api.delete(`/zones/${id}`);

// === Images ===
export const getImages = (enabled?: boolean) =>
  api.get<Image[]>('/images', { params: enabled !== undefined ? { enabled: String(enabled) } : {} }).then((r) => r.data);
export const getImage = (id: string) =>
  api.get<Image>(`/images/${id}`).then((r) => r.data);
export const createImage = (data: CreateImageDto) =>
  api.post<Image>('/images', data).then((r) => r.data);
export const updateImage = (id: string, data: Partial<CreateImageDto & { enabled: boolean }>) =>
  api.put<Image>(`/images/${id}`, data).then((r) => r.data);
export const deleteImage = (id: string) =>
  api.delete(`/images/${id}`);

// === Nodes ===
export const getNodes = (zoneId?: string) =>
  api.get<ComputeNode[]>('/nodes', { params: { zoneId } }).then((r) => r.data);
export const getNode = (id: string) =>
  api.get<ComputeNode>(`/nodes/${id}`).then((r) => r.data);
export const createNode = (data: CreateNodeDto) =>
  api.post<ComputeNode>('/nodes', data).then((r) => r.data);
export const updateNode = (id: string, data: Partial<CreateNodeDto>) =>
  api.put<ComputeNode>(`/nodes/${id}`, data).then((r) => r.data);
export const deleteNode = (id: string) =>
  api.delete(`/nodes/${id}`);
export const probeNode = (id: string) =>
  api.post<ComputeNode>(`/nodes/${id}/probe`).then((r) => r.data);

// === VMs ===
export const getVms = (nodeId?: string) =>
  api.get<VirtualMachine[]>('/vms', { params: { nodeId } }).then((r) => r.data);
export const getVm = (id: string) =>
  api.get<VirtualMachine>(`/vms/${id}`).then((r) => r.data);
export const createVm = (data: CreateVmDto) =>
  api.post<VirtualMachine>('/vms', data).then((r) => r.data);
export const deleteVm = (id: string) =>
  api.delete(`/vms/${id}`);
export const vmAction = (id: string, action: string) =>
  api.post<VirtualMachine>(`/vms/${id}/action`, { action }).then((r) => r.data);

// === Metrics ===
export const getNodeMetrics = (id: string, since?: string) =>
  api.get<Metric[]>(`/monitor/nodes/${id}/metrics`, { params: { since } }).then((r) => r.data);
export const getVmMetrics = (id: string, since?: string) =>
  api.get<Metric[]>(`/monitor/vms/${id}/metrics`, { params: { since } }).then((r) => r.data);
