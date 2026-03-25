package main

import (
	"fmt"
	"log/slog"
	"os/exec"
	"strings"
)

// NetworkManager handles OVS and Linux bridge operations.
type NetworkManager struct {
	hv *Hypervisor
}

func NewNetworkManager(hv *Hypervisor) *NetworkManager {
	return &NetworkManager{hv: hv}
}

// ListNetworks returns all libvirt networks.
func (nm *NetworkManager) ListNetworks() ([]NetworkInfo, error) {
	return nm.hv.ListNetworks()
}

// CreateNetwork creates a libvirt network or an OVS bridge.
func (nm *NetworkManager) CreateNetwork(req *CreateNetworkRequest) (*NetworkInfo, error) {
	if req.Mode == "ovs" {
		return nm.createOVSBridge(req)
	}
	return nm.createLibvirtNetwork(req)
}

func (nm *NetworkManager) createLibvirtNetwork(req *CreateNetworkRequest) (*NetworkInfo, error) {
	if err := nm.hv.ensureConn(); err != nil {
		return nil, err
	}
	xml := nm.generateNetworkXML(req)
	net, err := nm.hv.conn.NetworkDefineXML(xml)
	if err != nil {
		return nil, fmt.Errorf("NetworkDefineXML: %w", err)
	}
	defer net.Free()
	if err := net.Create(); err != nil {
		return nil, fmt.Errorf("Network.Create: %w", err)
	}
	if err := net.SetAutostart(true); err != nil {
		slog.Warn("failed to set network autostart", "name", req.Name, "error", err)
	}
	return &NetworkInfo{
		Name:       req.Name,
		Bridge:     req.Bridge,
		Active:     true,
		Persistent: true,
		Autostart:  true,
	}, nil
}

func (nm *NetworkManager) generateNetworkXML(req *CreateNetworkRequest) string {
	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("<network>\n  <name>%s</name>\n", req.Name))
	if req.Bridge != "" {
		sb.WriteString(fmt.Sprintf("  <bridge name='%s' stp='on' delay='0'/>\n", req.Bridge))
	}
	if req.Mode == "nat" {
		sb.WriteString("  <forward mode='nat'/>\n")
		if req.Subnet != "" {
			// Parse CIDR to generate IP range
			parts := strings.Split(req.Subnet, "/")
			if len(parts) == 2 {
				base := parts[0]
				octets := strings.Split(base, ".")
				if len(octets) == 4 {
					sb.WriteString(fmt.Sprintf("  <ip address='%s.%s.%s.1' netmask='255.255.255.0'>\n",
						octets[0], octets[1], octets[2]))
					sb.WriteString(fmt.Sprintf("    <dhcp>\n      <range start='%s.%s.%s.2' end='%s.%s.%s.254'/>\n    </dhcp>\n",
						octets[0], octets[1], octets[2], octets[0], octets[1], octets[2]))
					sb.WriteString("  </ip>\n")
				}
			}
		}
	} else {
		sb.WriteString("  <forward mode='bridge'/>\n")
	}
	sb.WriteString("</network>")
	return sb.String()
}

func (nm *NetworkManager) createOVSBridge(req *CreateNetworkRequest) (*NetworkInfo, error) {
	bridge := req.Bridge
	if bridge == "" {
		bridge = req.Name
	}
	// Create OVS bridge
	out, err := exec.Command("ovs-vsctl", "--may-exist", "add-br", bridge).CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("ovs-vsctl add-br: %s: %w", strings.TrimSpace(string(out)), err)
	}
	slog.Info("OVS bridge created", "name", bridge)
	return &NetworkInfo{
		Name:   req.Name,
		Bridge: bridge,
		Active: true,
	}, nil
}

// DeleteNetwork removes a libvirt network or OVS bridge.
func (nm *NetworkManager) DeleteNetwork(name string) error {
	// Try libvirt first
	if err := nm.hv.ensureConn(); err != nil {
		return err
	}
	net, err := nm.hv.conn.LookupNetworkByName(name)
	if err == nil {
		defer net.Free()
		active, _ := net.IsActive()
		if active {
			if err := net.Destroy(); err != nil {
				return fmt.Errorf("Network.Destroy: %w", err)
			}
		}
		return net.Undefine()
	}

	// Fallback: try OVS bridge
	out, err := exec.Command("ovs-vsctl", "--if-exists", "del-br", name).CombinedOutput()
	if err != nil {
		return fmt.Errorf("delete network %q: %s: %w", name, strings.TrimSpace(string(out)), err)
	}
	return nil
}

// ListOVSBridges returns OVS bridges (if OVS is available).
func (nm *NetworkManager) ListOVSBridges() ([]string, error) {
	out, err := exec.Command("ovs-vsctl", "list-br").CombinedOutput()
	if err != nil {
		return nil, nil // OVS not available, not an error
	}
	var bridges []string
	for _, line := range strings.Split(strings.TrimSpace(string(out)), "\n") {
		line = strings.TrimSpace(line)
		if line != "" {
			bridges = append(bridges, line)
		}
	}
	return bridges, nil
}
