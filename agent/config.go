package main

import (
	"os"
	"strconv"
	"time"
)

const Version = "0.1.0"

type Config struct {
	ListenAddr        string
	LibvirtURI        string
	ImageDir          string
	ControlPlaneURL   string
	NodeID            string
	HeartbeatInterval time.Duration
	Debug             bool
}

func LoadConfig() *Config {
	return &Config{
		ListenAddr:        envOr("LISTEN_ADDR", ":8400"),
		LibvirtURI:        envOr("LIBVIRT_URI", "qemu:///system"),
		ImageDir:          envOr("IMAGE_DIR", "/var/lib/libvirt/images"),
		ControlPlaneURL:   envOr("CONTROL_PLANE_URL", ""),
		NodeID:            envOr("NODE_ID", ""),
		HeartbeatInterval: envDuration("HEARTBEAT_INTERVAL", 15*time.Second),
		Debug:             envBool("DEBUG", false),
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func envDuration(key string, fallback time.Duration) time.Duration {
	if v := os.Getenv(key); v != "" {
		d, err := time.ParseDuration(v)
		if err == nil {
			return d
		}
	}
	return fallback
}

func envBool(key string, fallback bool) bool {
	if v := os.Getenv(key); v != "" {
		b, err := strconv.ParseBool(v)
		if err == nil {
			return b
		}
	}
	return fallback
}
