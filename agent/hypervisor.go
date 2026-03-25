package main

import (
	"fmt"
	"log/slog"
	"sync"

	"libvirt.org/go/libvirt"
)

// Hypervisor wraps a libvirt connection and provides VM lifecycle operations.
type Hypervisor struct {
	uri  string
	conn *libvirt.Connect
	mu   sync.Mutex
}

func NewHypervisor(uri string) (*Hypervisor, error) {
	conn, err := libvirt.NewConnect(uri)
	if err != nil {
		return nil, fmt.Errorf("libvirt connect(%s): %w", uri, err)
	}
	return &Hypervisor{uri: uri, conn: conn}, nil
}

func (h *Hypervisor) Close() {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.conn != nil {
		h.conn.Close()
	}
}

// reconnect attempts to re-establish the libvirt connection.
func (h *Hypervisor) reconnect() error {
	if h.conn != nil {
		alive, _ := h.conn.IsAlive()
		if alive {
			return nil
		}
		h.conn.Close()
	}
	conn, err := libvirt.NewConnect(h.uri)
	if err != nil {
		return err
	}
	h.conn = conn
	return nil
}

func (h *Hypervisor) ensureConn() error {
	h.mu.Lock()
	defer h.mu.Unlock()
	alive, err := h.conn.IsAlive()
	if err != nil || !alive {
		slog.Warn("libvirt connection lost, reconnecting...")
		return h.reconnect()
	}
	return nil
}

// --- Node Info ---

func (h *Hypervisor) GetNodeInfo() (*NodeInfo, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}
	ni, err := h.conn.GetNodeInfo()
	if err != nil {
		return nil, fmt.Errorf("GetNodeInfo: %w", err)
	}
	ver, _ := h.conn.GetLibVersion()
	major := ver / 1000000
	minor := (ver % 1000000) / 1000
	micro := ver % 1000
	return &NodeInfo{
		CpuModel:       ni.Model,
		CpuCores:       int(ni.Cpus),
		CpuThreads:     int(ni.Threads),
		CpuSockets:     int(ni.Sockets),
		CpuMHz:         int(ni.MHz),
		MemoryTotalMb:  int(ni.Memory / 1024), // libvirt returns KB
		LibvirtVersion: fmt.Sprintf("%d.%d.%d", major, minor, micro),
		AgentVersion:   Version,
	}, nil
}

// --- Domain Listing ---

// domainStateStr converts libvirt domain state to string.
func domainStateStr(state libvirt.DomainState) string {
	switch state {
	case libvirt.DOMAIN_RUNNING:
		return "running"
	case libvirt.DOMAIN_BLOCKED:
		return "blocked"
	case libvirt.DOMAIN_PAUSED:
		return "paused"
	case libvirt.DOMAIN_SHUTDOWN:
		return "shutdown"
	case libvirt.DOMAIN_SHUTOFF:
		return "shutoff"
	case libvirt.DOMAIN_CRASHED:
		return "crashed"
	case libvirt.DOMAIN_PMSUSPENDED:
		return "pmsuspended"
	default:
		return "unknown"
	}
}

func (h *Hypervisor) ListVms() ([]VmInfo, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}
	doms, err := h.conn.ListAllDomains(libvirt.CONNECT_LIST_DOMAINS_ACTIVE | libvirt.CONNECT_LIST_DOMAINS_INACTIVE)
	if err != nil {
		return nil, fmt.Errorf("ListAllDomains: %w", err)
	}
	var vms []VmInfo
	for _, dom := range doms {
		vm := h.domainToVmInfo(&dom)
		if vm != nil {
			vms = append(vms, *vm)
		}
		dom.Free()
	}
	return vms, nil
}

func (h *Hypervisor) domainToVmInfo(dom *libvirt.Domain) *VmInfo {
	name, err := dom.GetName()
	if err != nil {
		return nil
	}
	uuid, _ := dom.GetUUIDString()
	info, err := dom.GetInfo()
	if err != nil {
		return nil
	}
	autostart, _ := dom.GetAutostart()
	return &VmInfo{
		Name:      name,
		UUID:      uuid,
		State:     domainStateStr(libvirt.DomainState(info.State)),
		VcpuCount: int(info.NrVirtCpu),
		MemoryMb:  int(info.MaxMem / 1024), // KB → MB
		Autostart: autostart,
	}
}

func (h *Hypervisor) GetVm(name string) (*VmInfo, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}
	dom, err := h.conn.LookupDomainByName(name)
	if err != nil {
		return nil, fmt.Errorf("domain %q not found: %w", name, err)
	}
	defer dom.Free()
	vm := h.domainToVmInfo(dom)
	if vm == nil {
		return nil, fmt.Errorf("failed to read domain info for %q", name)
	}
	return vm, nil
}

// --- VM Lifecycle ---

func (h *Hypervisor) CreateVm(req *CreateVmRequest) (*VmInfo, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}

	// 1. Create disk from base image (COW overlay)
	diskPath := fmt.Sprintf("%s/%s.qcow2", "/var/lib/libvirt/images", req.Name)
	if err := createOverlayDisk(req.OsImage, diskPath, req.DiskGb); err != nil {
		return nil, fmt.Errorf("create disk: %w", err)
	}

	// 2. Generate domain XML
	xml := GenerateDomainXML(req, diskPath)
	slog.Debug("defining domain", "name", req.Name, "xml_length", len(xml))

	// 3. Define domain
	dom, err := h.conn.DomainDefineXML(xml)
	if err != nil {
		return nil, fmt.Errorf("DomainDefineXML: %w", err)
	}
	defer dom.Free()

	// 4. Start domain
	if err := dom.Create(); err != nil {
		return nil, fmt.Errorf("DomainCreate(start): %w", err)
	}

	return h.domainToVmInfo(dom), nil
}

func (h *Hypervisor) DeleteVm(name string) error {
	if err := h.ensureConn(); err != nil {
		return err
	}
	dom, err := h.conn.LookupDomainByName(name)
	if err != nil {
		return fmt.Errorf("domain %q not found: %w", name, err)
	}
	defer dom.Free()

	// Force stop if running
	state, _, err := dom.GetState()
	if err == nil && state == libvirt.DOMAIN_RUNNING {
		_ = dom.Destroy()
	}

	// Undefine with storage removal
	err = dom.UndefineFlags(libvirt.DOMAIN_UNDEFINE_MANAGED_SAVE |
		libvirt.DOMAIN_UNDEFINE_SNAPSHOTS_METADATA |
		libvirt.DOMAIN_UNDEFINE_STORAGE)
	if err != nil {
		// Fallback: undefine without storage flag
		err = dom.Undefine()
	}
	return err
}

func (h *Hypervisor) StartVm(name string) error {
	return h.domainAction(name, func(dom *libvirt.Domain) error { return dom.Create() })
}

func (h *Hypervisor) StopVm(name string) error {
	return h.domainAction(name, func(dom *libvirt.Domain) error { return dom.Shutdown() })
}

func (h *Hypervisor) ForceStopVm(name string) error {
	return h.domainAction(name, func(dom *libvirt.Domain) error { return dom.Destroy() })
}

func (h *Hypervisor) PauseVm(name string) error {
	return h.domainAction(name, func(dom *libvirt.Domain) error { return dom.Suspend() })
}

func (h *Hypervisor) ResumeVm(name string) error {
	return h.domainAction(name, func(dom *libvirt.Domain) error { return dom.Resume() })
}

func (h *Hypervisor) RebootVm(name string) error {
	return h.domainAction(name, func(dom *libvirt.Domain) error { return dom.Reboot(libvirt.DOMAIN_REBOOT_DEFAULT) })
}

func (h *Hypervisor) domainAction(name string, action func(*libvirt.Domain) error) error {
	if err := h.ensureConn(); err != nil {
		return err
	}
	dom, err := h.conn.LookupDomainByName(name)
	if err != nil {
		return fmt.Errorf("domain %q not found: %w", name, err)
	}
	defer dom.Free()
	return action(dom)
}

// --- VM Stats ---

func (h *Hypervisor) GetVmStats(name string) (*VmStats, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}
	dom, err := h.conn.LookupDomainByName(name)
	if err != nil {
		return nil, fmt.Errorf("domain %q not found: %w", name, err)
	}
	defer dom.Free()

	stats := &VmStats{}

	// Memory stats
	memStats, err := dom.MemoryStats(uint32(libvirt.DOMAIN_MEMORY_STAT_NR), 0)
	if err == nil {
		for _, ms := range memStats {
			switch libvirt.DomainMemoryStatTags(ms.Tag) {
			case libvirt.DOMAIN_MEMORY_STAT_ACTUAL_BALLOON:
				stats.MemoryTotalKb = ms.Val
			case libvirt.DOMAIN_MEMORY_STAT_RSS:
				stats.MemoryUsedKb = ms.Val
			}
		}
	}

	// Block stats (vda)
	blockStats, err := dom.BlockStats("vda")
	if err == nil {
		stats.DiskReadBytes = uint64(blockStats.RdBytes)
		stats.DiskWriteBytes = uint64(blockStats.WrBytes)
	}

	// Network stats — try common interface names
	for _, iface := range []string{"vnet0", "macvtap0", "eth0"} {
		ifStats, err := dom.InterfaceStats(iface)
		if err == nil {
			stats.NetworkRxBytes = ifStats.RxBytes
			stats.NetworkTxBytes = ifStats.TxBytes
			break
		}
	}

	return stats, nil
}

// --- Network Operations (via libvirt) ---

func (h *Hypervisor) ListNetworks() ([]NetworkInfo, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}
	nets, err := h.conn.ListAllNetworks(0)
	if err != nil {
		return nil, err
	}
	var result []NetworkInfo
	for _, n := range nets {
		name, _ := n.GetName()
		bridge, _ := n.GetBridgeName()
		active, _ := n.IsActive()
		persistent, _ := n.IsPersistent()
		autostart, _ := n.GetAutostart()
		result = append(result, NetworkInfo{
			Name:       name,
			Bridge:     bridge,
			Active:     active,
			Persistent: persistent,
			Autostart:  autostart,
		})
		n.Free()
	}
	return result, nil
}

// --- Storage Pool Operations (via libvirt) ---

func (h *Hypervisor) ListStoragePools() ([]StoragePoolInfo, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}
	pools, err := h.conn.ListAllStoragePools(0)
	if err != nil {
		return nil, err
	}
	var result []StoragePoolInfo
	for _, p := range pools {
		name, _ := p.GetName()
		info, err := p.GetInfo()
		if err != nil {
			p.Free()
			continue
		}
		stateStr := "inactive"
		if info.State == libvirt.STORAGE_POOL_RUNNING {
			stateStr = "running"
		}
		// Try to get pool path from XML
		path := ""
		xmlStr, err := p.GetXMLDesc(0)
		if err == nil {
			path = extractXMLTag(xmlStr, "path")
		}
		result = append(result, StoragePoolInfo{
			Name:        name,
			State:       stateStr,
			CapacityGb:  int(info.Capacity / (1024 * 1024 * 1024)),
			AllocatedGb: int(info.Allocation / (1024 * 1024 * 1024)),
			AvailableGb: int(info.Available / (1024 * 1024 * 1024)),
			Path:        path,
		})
		p.Free()
	}
	return result, nil
}

func (h *Hypervisor) ListVolumes(poolName string) ([]VolumeInfo, error) {
	if err := h.ensureConn(); err != nil {
		return nil, err
	}
	pool, err := h.conn.LookupStoragePoolByName(poolName)
	if err != nil {
		return nil, fmt.Errorf("pool %q not found: %w", poolName, err)
	}
	defer pool.Free()

	vols, err := pool.ListAllStorageVolumes(0)
	if err != nil {
		return nil, err
	}
	var result []VolumeInfo
	for _, v := range vols {
		name, _ := v.GetName()
		info, _ := v.GetInfo()
		path, _ := v.GetPath()
		format := "raw"
		if info.Type == libvirt.STORAGE_VOL_FILE {
			format = "qcow2" // assume qcow2 for file-based
		}
		result = append(result, VolumeInfo{
			Name:       name,
			Pool:       poolName,
			CapacityGb: int(info.Capacity / (1024 * 1024 * 1024)),
			Format:     format,
			Path:       path,
		})
		v.Free()
	}
	return result, nil
}
