package main

import (
	"net/http"
)

// --- VM Handlers ---

func (s *Server) handleListVms(w http.ResponseWriter, r *http.Request) {
	vms, err := s.hv.ListVms()
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if vms == nil {
		vms = []VmInfo{}
	}
	writeJSON(w, http.StatusOK, vms)
}

func (s *Server) handleGetVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	vm, err := s.hv.GetVm(name)
	if err != nil {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, vm)
}

func (s *Server) handleCreateVm(w http.ResponseWriter, r *http.Request) {
	var req CreateVmRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body: "+err.Error())
		return
	}
	if req.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}
	if req.Vcpu <= 0 {
		req.Vcpu = 1
	}
	if req.MemoryMb <= 0 {
		req.MemoryMb = 1024
	}
	if req.DiskGb <= 0 {
		req.DiskGb = 20
	}

	vm, err := s.hv.CreateVm(&req)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, vm)
}

func (s *Server) handleDeleteVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.hv.DeleteVm(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

func (s *Server) handleStartVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.hv.StartVm(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

func (s *Server) handleStopVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.hv.StopVm(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

func (s *Server) handleForceStopVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.hv.ForceStopVm(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

func (s *Server) handlePauseVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.hv.PauseVm(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

func (s *Server) handleResumeVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.hv.ResumeVm(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

func (s *Server) handleRebootVm(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if err := s.hv.RebootVm(name); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeOK(w)
}

func (s *Server) handleVmStats(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	stats, err := s.hv.GetVmStats(name)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, stats)
}
