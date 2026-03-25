package main

import (
	"fmt"
	"log/slog"
	"os/exec"
	"strings"
)

// StorageManager handles libvirt storage pools and volumes.
type StorageManager struct {
	hv       *Hypervisor
	imageDir string
}

func NewStorageManager(hv *Hypervisor, imageDir string) *StorageManager {
	return &StorageManager{hv: hv, imageDir: imageDir}
}

func (sm *StorageManager) ListPools() ([]StoragePoolInfo, error) {
	return sm.hv.ListStoragePools()
}

func (sm *StorageManager) ListVolumes(pool string) ([]VolumeInfo, error) {
	if pool == "" {
		pool = "default"
	}
	return sm.hv.ListVolumes(pool)
}

// CreateVolume creates a new storage volume in the specified pool.
func (sm *StorageManager) CreateVolume(req *CreateVolumeRequest) (*VolumeInfo, error) {
	pool := req.Pool
	if pool == "" {
		pool = "default"
	}
	format := req.Format
	if format == "" {
		format = "qcow2"
	}

	if err := sm.hv.ensureConn(); err != nil {
		return nil, err
	}
	sp, err := sm.hv.conn.LookupStoragePoolByName(pool)
	if err != nil {
		return nil, fmt.Errorf("pool %q not found: %w", pool, err)
	}
	defer sp.Free()

	xml := fmt.Sprintf(`<volume>
  <name>%s</name>
  <capacity unit='G'>%d</capacity>
  <target>
    <format type='%s'/>
  </target>
</volume>`, req.Name, req.CapacityGb, format)

	if req.BackingImage != "" {
		xml = fmt.Sprintf(`<volume>
  <name>%s</name>
  <capacity unit='G'>%d</capacity>
  <backingStore>
    <path>%s</path>
    <format type='qcow2'/>
  </backingStore>
  <target>
    <format type='%s'/>
  </target>
</volume>`, req.Name, req.CapacityGb, req.BackingImage, format)
	}

	vol, err := sp.StorageVolCreateXML(xml, 0)
	if err != nil {
		return nil, fmt.Errorf("StorageVolCreateXML: %w", err)
	}
	defer vol.Free()

	path, _ := vol.GetPath()
	slog.Info("volume created", "name", req.Name, "pool", pool, "path", path)

	return &VolumeInfo{
		Name:       req.Name,
		Pool:       pool,
		CapacityGb: req.CapacityGb,
		Format:     format,
		Path:       path,
	}, nil
}

// DeleteVolume deletes a storage volume.
func (sm *StorageManager) DeleteVolume(pool, name string) error {
	if pool == "" {
		pool = "default"
	}
	if err := sm.hv.ensureConn(); err != nil {
		return err
	}
	sp, err := sm.hv.conn.LookupStoragePoolByName(pool)
	if err != nil {
		return fmt.Errorf("pool %q not found: %w", pool, err)
	}
	defer sp.Free()

	vol, err := sp.LookupStorageVolByName(name)
	if err != nil {
		return fmt.Errorf("volume %q not found in pool %q: %w", name, pool, err)
	}
	defer vol.Free()

	return vol.Delete(0)
}

// CreateDiskImage creates a qcow2 image file using qemu-img.
func (sm *StorageManager) CreateDiskImage(name string, sizeGb int, backingFile string) (string, error) {
	path := fmt.Sprintf("%s/%s.qcow2", sm.imageDir, name)
	args := []string{"create", "-f", "qcow2"}
	if backingFile != "" {
		args = append(args, "-b", backingFile, "-F", "qcow2")
	}
	args = append(args, path, fmt.Sprintf("%dG", sizeGb))

	out, err := exec.Command("qemu-img", args...).CombinedOutput()
	if err != nil {
		return "", fmt.Errorf("qemu-img: %s: %w", strings.TrimSpace(string(out)), err)
	}
	return path, nil
}
