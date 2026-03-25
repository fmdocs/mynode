package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
)

func main() {
	cfg := LoadConfig()

	level := slog.LevelInfo
	if cfg.Debug {
		level = slog.LevelDebug
	}
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: level})))

	slog.Info("starting node-agent",
		"version", Version,
		"listen", cfg.ListenAddr,
		"libvirt_uri", cfg.LibvirtURI,
	)

	// Connect to libvirt
	hv, err := NewHypervisor(cfg.LibvirtURI)
	if err != nil {
		slog.Error("failed to connect to libvirt", "error", err)
		os.Exit(1)
	}
	defer hv.Close()
	slog.Info("connected to libvirt")

	// Initialize managers
	netMgr := NewNetworkManager(hv)
	stoMgr := NewStorageManager(hv, cfg.ImageDir)
	sysInfo := NewSysInfo()

	// Start heartbeat reporter (if control plane URL configured)
	var rpt *Reporter
	if cfg.ControlPlaneURL != "" && cfg.NodeID != "" {
		rpt = NewReporter(cfg, hv, sysInfo)
		go rpt.Start()
		slog.Info("heartbeat reporter started", "interval", cfg.HeartbeatInterval, "target", cfg.ControlPlaneURL)
	} else {
		slog.Warn("heartbeat disabled: CONTROL_PLANE_URL or NODE_ID not set")
	}

	// Start HTTP server
	srv := NewServer(cfg, hv, netMgr, stoMgr, sysInfo)
	go func() {
		if err := srv.Start(); err != nil {
			slog.Error("http server failed", "error", err)
			os.Exit(1)
		}
	}()

	// Graceful shutdown
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	<-ctx.Done()

	slog.Info("shutting down...")
	srv.Shutdown(context.Background())
	if rpt != nil {
		rpt.Stop()
	}
	slog.Info("bye")
}
