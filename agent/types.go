package main

import "time"

// --- Node Info ---

type NodeInfo struct {
	Hostname       string `json:"hostname"`
	CpuModel       string `json:"cpuModel"`
	CpuCores       int    `json:"cpuCores"`
	CpuThreads     int    `json:"cpuThreads"`
	CpuSockets     int    `json:"cpuSockets"`
	CpuMHz         int    `json:"cpuMHz"`
	MemoryTotalMb  int    `json:"memoryTotalMb"`
	DiskTotalGb    int    `json:"diskTotalGb"`
	OS             string `json:"os"`
	KernelVersion  string `json:"kernelVersion"`
	LibvirtVersion string `json:"libvirtVersion"`
	AgentVersion   string `json:"agentVersion"`
}

// --- Node Stats ---

type NodeStats struct {
	CpuUsagePercent float64 `json:"cpuUsagePercent"`
	MemoryTotalMb   int     `json:"memoryTotalMb"`
	MemoryUsedMb    int     `json:"memoryUsedMb"`
	MemoryFreeMb    int     `json:"memoryFreeMb"`
	DiskTotalGb     int     `json:"diskTotalGb"`
	DiskUsedGb      int     `json:"diskUsedGb"`
	DiskFreeGb      int     `json:"diskFreeGb"`
	VmCount         int     `json:"vmCount"`
	VmRunningCount  int     `json:"vmRunningCount"`
	Uptime          int64   `json:"uptime"` // seconds
}

// --- VM ---

type VmInfo struct {
	Name      string `json:"name"`
	UUID      string `json:"uuid"`
	State     string `json:"state"` // running, shutoff, paused, crashed, etc.
	VcpuCount int    `json:"vcpuCount"`
	MemoryMb  int    `json:"memoryMb"`
	Autostart bool   `json:"autostart"`
}

type CreateVmRequest struct {
	Name     string `json:"name"`
	Vcpu     int    `json:"vcpu"`
	MemoryMb int    `json:"memoryMb"`
	DiskGb   int    `json:"diskGb"`
	OsImage  string `json:"osImage"`  // path to base image (qcow2)
	Network  string `json:"network"`  // bridge name or "default"
}

type VmStats struct {
	CpuUsagePercent float64 `json:"cpuUsagePercent"`
	MemoryUsedKb    uint64  `json:"memoryUsedKb"`
	MemoryTotalKb   uint64  `json:"memoryTotalKb"`
	DiskReadBytes   uint64  `json:"diskReadBytes"`
	DiskWriteBytes  uint64  `json:"diskWriteBytes"`
	NetworkRxBytes  int64   `json:"networkRxBytes"`
	NetworkTxBytes  int64   `json:"networkTxBytes"`
}

// --- Network ---

type NetworkInfo struct {
	Name       string `json:"name"`
	Bridge     string `json:"bridge"`
	Active     bool   `json:"active"`
	Persistent bool   `json:"persistent"`
	Autostart  bool   `json:"autostart"`
}

type CreateNetworkRequest struct {
	Name   string `json:"name"`
	Bridge string `json:"bridge"` // bridge device name
	Mode   string `json:"mode"`   // "bridge" | "nat" | "ovs"
	Subnet string `json:"subnet"` // e.g. "192.168.100.0/24" (for NAT mode)
}

// --- Storage ---

type StoragePoolInfo struct {
	Name        string `json:"name"`
	State       string `json:"state"` // running, inactive
	CapacityGb  int    `json:"capacityGb"`
	AllocatedGb int    `json:"allocatedGb"`
	AvailableGb int    `json:"availableGb"`
	Path        string `json:"path"`
}

type VolumeInfo struct {
	Name       string `json:"name"`
	Pool       string `json:"pool"`
	CapacityGb int    `json:"capacityGb"`
	Format     string `json:"format"` // qcow2, raw
	Path       string `json:"path"`
}

type CreateVolumeRequest struct {
	Name       string `json:"name"`
	Pool       string `json:"pool"`   // storage pool name, default "default"
	CapacityGb int    `json:"capacityGb"`
	Format     string `json:"format"` // qcow2 (default), raw
	BackingImage string `json:"backingImage,omitempty"` // optional backing file
}

// --- Heartbeat ---

type Heartbeat struct {
	NodeID        string    `json:"nodeId"`
	AgentVersion  string    `json:"agentVersion"`
	Info          NodeInfo  `json:"info"`
	Stats         NodeStats `json:"stats"`
	Vms           []VmInfo  `json:"vms"`
	Timestamp     time.Time `json:"timestamp"`
}

// --- API Response ---

type APIResponse struct {
	OK      bool        `json:"ok"`
	Data    interface{} `json:"data,omitempty"`
	Error   string      `json:"error,omitempty"`
}
