package main

import (
	"net/http"
)

// --- Health / Info / Stats ---

func (s *Server) handlePing(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{
		"status":  "ok",
		"version": Version,
	})
}

func (s *Server) handleNodeInfo(w http.ResponseWriter, r *http.Request) {
	info, err := s.hv.GetNodeInfo()
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	// Fill in OS-level info
	osName, kernelVer, hostname := s.sys.GetHostInfo()
	info.Hostname = hostname
	info.OS = osName
	info.KernelVersion = kernelVer
	writeJSON(w, http.StatusOK, info)
}

func (s *Server) handleNodeStats(w http.ResponseWriter, r *http.Request) {
	stats := s.sys.GetStats()

	// Add VM counts
	if vms, err := s.hv.ListVms(); err == nil {
		stats.VmCount = len(vms)
		for _, vm := range vms {
			if vm.State == "running" {
				stats.VmRunningCount++
			}
		}
	}

	writeJSON(w, http.StatusOK, stats)
}

// --- Network Handlers ---

func (s *Server) handleListNetworks(w http.ResponseWriter, r *http.Request) {
	nets, err := s.netMgr.ListNetworks()
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if nets == nil {
		nets = []NetworkInfo{}
	}
	writeJSON(w, http.StatusOK, nets)
}

func (s *Server) handleCreateNetwork(w http.ResponseWriter, r *http.Request) {
	var req CreateNetworkRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request: "+err.Error())
		return
	}
	if req.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}
	net, err := s.netMgr.CreateNetwork(&req)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, net)
}

func (s *Server) handleDeleteNetwork(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.netMgr.DeleteNetwork(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

// --- Storage Handlers ---

func (s *Server) handleListPools(w http.ResponseWriter, r *http.Request) {
	pools, err := s.stoMgr.ListPools()
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if pools == nil {
		pools = []StoragePoolInfo{}
	}
	writeJSON(w, http.StatusOK, pools)
}

func (s *Server) handleListVolumes(w http.ResponseWriter, r *http.Request) {
	pool := r.URL.Query().Get("pool")
	if pool == "" {
		pool = "default"
	}
	vols, err := s.stoMgr.ListVolumes(pool)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if vols == nil {
		vols = []VolumeInfo{}
	}
	writeJSON(w, http.StatusOK, vols)
}

func (s *Server) handleCreateVolume(w http.ResponseWriter, r *http.Request) {
	var req CreateVolumeRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request: "+err.Error())
		return
	}
	if req.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}
	vol, err := s.stoMgr.CreateVolume(&req)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, vol)
}

func (s *Server) handleDeleteVolume(w http.ResponseWriter, r *http.Request) {
	pool := r.PathValue("pool")
	name := r.PathValue("name")
	if err := s.stoMgr.DeleteVolume(pool, name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}
