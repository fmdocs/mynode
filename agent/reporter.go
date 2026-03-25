package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"time"
)

// Reporter sends periodic heartbeat to the control plane.
type Reporter struct {
	cfg    *Config
	hv     *Hypervisor
	sys    *SysInfo
	client *http.Client
	cancel context.CancelFunc
}

func NewReporter(cfg *Config, hv *Hypervisor, sys *SysInfo) *Reporter {
	return &Reporter{
		cfg:    cfg,
		hv:     hv,
		sys:    sys,
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

func (r *Reporter) Start() {
	ctx, cancel := context.WithCancel(context.Background())
	r.cancel = cancel

	// Send first heartbeat immediately
	r.sendHeartbeat()

	ticker := time.NewTicker(r.cfg.HeartbeatInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			r.sendHeartbeat()
		}
	}
}

func (r *Reporter) Stop() {
	if r.cancel != nil {
		r.cancel()
	}
}

func (r *Reporter) sendHeartbeat() {
	hb := r.buildHeartbeat()
	body, err := json.Marshal(hb)
	if err != nil {
		slog.Error("marshal heartbeat", "error", err)
		return
	}

	url := fmt.Sprintf("%s/api/nodes/heartbeat", r.cfg.ControlPlaneURL)
	req, err := http.NewRequest("POST", url, bytes.NewReader(body))
	if err != nil {
		slog.Error("build heartbeat request", "error", err)
		return
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := r.client.Do(req)
	if err != nil {
		slog.Warn("heartbeat failed", "url", url, "error", err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		slog.Warn("heartbeat rejected", "status", resp.StatusCode)
	} else {
		slog.Debug("heartbeat sent", "status", resp.StatusCode)
	}
}

func (r *Reporter) buildHeartbeat() Heartbeat {
	hb := Heartbeat{
		NodeID:       r.cfg.NodeID,
		AgentVersion: Version,
		Timestamp:    time.Now().UTC(),
	}

	// Node info
	if info, err := r.hv.GetNodeInfo(); err == nil {
		osName, kernelVer, hostname := r.sys.GetHostInfo()
		info.Hostname = hostname
		info.OS = osName
		info.KernelVersion = kernelVer
		hb.Info = *info
	}

	// System stats
	stats := r.sys.GetStats()

	// VM list
	if vms, err := r.hv.ListVms(); err == nil {
		hb.Vms = vms
		stats.VmCount = len(vms)
		running := 0
		for _, vm := range vms {
			if vm.State == "running" {
				running++
			}
		}
		stats.VmRunningCount = running
	}

	hb.Stats = stats
	return hb
}
