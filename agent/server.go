package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"time"
)

type Server struct {
	cfg    *Config
	hv     *Hypervisor
	netMgr *NetworkManager
	stoMgr *StorageManager
	sys    *SysInfo
	srv    *http.Server
}

func NewServer(cfg *Config, hv *Hypervisor, netMgr *NetworkManager, stoMgr *StorageManager, sys *SysInfo) *Server {
	s := &Server{cfg: cfg, hv: hv, netMgr: netMgr, stoMgr: stoMgr, sys: sys}
	mux := http.NewServeMux()
	s.registerRoutes(mux)
	s.srv = &http.Server{
		Addr:         cfg.ListenAddr,
		Handler:      s.withMiddleware(mux),
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 60 * time.Second,
		IdleTimeout:  120 * time.Second,
	}
	return s
}

func (s *Server) registerRoutes(mux *http.ServeMux) {
	// Health & Info
	mux.HandleFunc("GET /api/v1/ping", s.handlePing)
	mux.HandleFunc("GET /api/v1/info", s.handleNodeInfo)
	mux.HandleFunc("GET /api/v1/stats", s.handleNodeStats)

	// VM lifecycle
	mux.HandleFunc("GET /api/v1/vms", s.handleListVms)
	mux.HandleFunc("POST /api/v1/vms", s.handleCreateVm)
	mux.HandleFunc("GET /api/v1/vms/{name}", s.handleGetVm)
	mux.HandleFunc("DELETE /api/v1/vms/{name}", s.handleDeleteVm)
	mux.HandleFunc("POST /api/v1/vms/{name}/start", s.handleStartVm)
	mux.HandleFunc("POST /api/v1/vms/{name}/stop", s.handleStopVm)
	mux.HandleFunc("POST /api/v1/vms/{name}/force-stop", s.handleForceStopVm)
	mux.HandleFunc("POST /api/v1/vms/{name}/pause", s.handlePauseVm)
	mux.HandleFunc("POST /api/v1/vms/{name}/resume", s.handleResumeVm)
	mux.HandleFunc("POST /api/v1/vms/{name}/reboot", s.handleRebootVm)
	mux.HandleFunc("GET /api/v1/vms/{name}/stats", s.handleVmStats)

	// Network
	mux.HandleFunc("GET /api/v1/networks", s.handleListNetworks)
	mux.HandleFunc("POST /api/v1/networks", s.handleCreateNetwork)
	mux.HandleFunc("DELETE /api/v1/networks/{name}", s.handleDeleteNetwork)

	// Storage
	mux.HandleFunc("GET /api/v1/storage/pools", s.handleListPools)
	mux.HandleFunc("GET /api/v1/storage/volumes", s.handleListVolumes)
	mux.HandleFunc("POST /api/v1/storage/volumes", s.handleCreateVolume)
	mux.HandleFunc("DELETE /api/v1/storage/volumes/{pool}/{name}", s.handleDeleteVolume)
}

func (s *Server) Start() error {
	slog.Info("HTTP server listening", "addr", s.cfg.ListenAddr)
	return s.srv.ListenAndServe()
}

func (s *Server) Shutdown(ctx context.Context) {
	shutdownCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	s.srv.Shutdown(shutdownCtx)
}

// --- Middleware ---

func (s *Server) withMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		w.Header().Set("Content-Type", "application/json")

		// Recovery
		defer func() {
			if err := recover(); err != nil {
				slog.Error("panic in handler", "error", err, "path", r.URL.Path)
				writeError(w, http.StatusInternalServerError, "internal server error")
			}
		}()

		next.ServeHTTP(w, r)

		slog.Debug("request",
			"method", r.Method,
			"path", r.URL.Path,
			"duration", time.Since(start).String(),
		)
	})
}

// --- JSON Helpers ---

func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(APIResponse{OK: true, Data: data})
}

func writeOK(w http.ResponseWriter) {
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(APIResponse{OK: true})
}

func writeError(w http.ResponseWriter, status int, msg string) {
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(APIResponse{OK: false, Error: msg})
}

func decodeJSON(r *http.Request, v interface{}) error {
	defer r.Body.Close()
	return json.NewDecoder(r.Body).Decode(v)
}
