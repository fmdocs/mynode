package main

import (
	"fmt"
	"math/rand"
	"strings"
	"text/template"
	"bytes"
	"os/exec"
)

const domainXMLTpl = `<domain type='kvm'>
  <name>{{.Name}}</name>
  <memory unit='MiB'>{{.MemoryMb}}</memory>
  <vcpu placement='static'>{{.Vcpu}}</vcpu>
  <os>
    <type arch='x86_64' machine='pc-q35-6.2'>hvm</type>
    <boot dev='hd'/>
  </os>
  <features>
    <acpi/>
    <apic/>
  </features>
  <cpu mode='host-passthrough' check='none'/>
  <clock offset='utc'>
    <timer name='rtc' tickpolicy='catchup'/>
    <timer name='pit' tickpolicy='delay'/>
    <timer name='hpet' present='no'/>
  </clock>
  <on_poweroff>destroy</on_poweroff>
  <on_reboot>restart</on_reboot>
  <on_crash>destroy</on_crash>
  <devices>
    <emulator>/usr/bin/qemu-system-x86_64</emulator>
    <disk type='file' device='disk'>
      <driver name='qemu' type='qcow2' discard='unmap'/>
      <source file='{{.DiskPath}}'/>
      <target dev='vda' bus='virtio'/>
    </disk>
    <interface type='network'>
      <mac address='{{.MacAddress}}'/>
      <source network='{{.Network}}'/>
      <model type='virtio'/>
    </interface>
    <serial type='pty'>
      <target port='0'/>
    </serial>
    <console type='pty'>
      <target type='serial' port='0'/>
    </console>
    <channel type='unix'>
      <target type='virtio' name='org.qemu.guest_agent.0'/>
    </channel>
    <graphics type='vnc' port='-1' autoport='yes' listen='0.0.0.0'>
      <listen type='address' address='0.0.0.0'/>
    </graphics>
    <video>
      <model type='virtio' heads='1' primary='yes'/>
    </video>
    <memballoon model='virtio'/>
    <rng model='virtio'>
      <backend model='random'>/dev/urandom</backend>
    </rng>
  </devices>
</domain>`

var domainTemplate = template.Must(template.New("domain").Parse(domainXMLTpl))

type domainXMLData struct {
	Name       string
	MemoryMb   int
	Vcpu       int
	DiskPath   string
	MacAddress string
	Network    string
}

func GenerateDomainXML(req *CreateVmRequest, diskPath string) string {
	network := req.Network
	if network == "" {
		network = "default"
	}
	data := domainXMLData{
		Name:       req.Name,
		MemoryMb:   req.MemoryMb,
		Vcpu:       req.Vcpu,
		DiskPath:   diskPath,
		MacAddress: generateMAC(),
		Network:    network,
	}
	var buf bytes.Buffer
	if err := domainTemplate.Execute(&buf, data); err != nil {
		// fallback: shouldn't happen with valid template
		return ""
	}
	return buf.String()
}

// generateMAC generates a random MAC address with the KVM OUI prefix 52:54:00.
func generateMAC() string {
	return fmt.Sprintf("52:54:00:%02x:%02x:%02x",
		rand.Intn(256), rand.Intn(256), rand.Intn(256))
}

// createOverlayDisk creates a qcow2 overlay disk backed by a base image.
func createOverlayDisk(baseImage, diskPath string, sizeGb int) error {
	args := []string{
		"create", "-f", "qcow2",
		"-b", baseImage, "-F", "qcow2",
		diskPath,
		fmt.Sprintf("%dG", sizeGb),
	}
	cmd := exec.Command("qemu-img", args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("qemu-img create: %s: %w", strings.TrimSpace(string(output)), err)
	}
	return nil
}

// extractXMLTag is a simple helper to extract text content of a single XML tag.
func extractXMLTag(xmlStr, tag string) string {
	start := fmt.Sprintf("<%s>", tag)
	end := fmt.Sprintf("</%s>", tag)
	idx := strings.Index(xmlStr, start)
	if idx < 0 {
		return ""
	}
	idx += len(start)
	endIdx := strings.Index(xmlStr[idx:], end)
	if endIdx < 0 {
		return ""
	}
	return strings.TrimSpace(xmlStr[idx : idx+endIdx])
}
