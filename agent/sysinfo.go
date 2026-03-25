package main

import (
	"bufio"
	"fmt"
	"os"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
)

// SysInfo collects real-time system metrics from /proc and syscall.
type SysInfo struct {
	prevIdle  uint64
	prevTotal uint64
}

func NewSysInfo() *SysInfo {
	s := &SysInfo{}
	// Prime CPU measurement
	s.prevIdle, s.prevTotal = readCPUTimes()
	return s
}

// GetStats returns current node-level system statistics.
func (s *SysInfo) GetStats() NodeStats {
	stats := NodeStats{}

	// CPU usage (delta since last call)
	idle, total := readCPUTimes()
	deltaIdle := idle - s.prevIdle
	deltaTotal := total - s.prevTotal
	if deltaTotal > 0 {
		stats.CpuUsagePercent = float64(deltaTotal-deltaIdle) / float64(deltaTotal) * 100
	}
	s.prevIdle = idle
	s.prevTotal = total

	// Memory from /proc/meminfo
	memTotal, memAvail := readMemInfo()
	stats.MemoryTotalMb = int(memTotal / 1024)
	stats.MemoryFreeMb = int(memAvail / 1024)
	stats.MemoryUsedMb = stats.MemoryTotalMb - stats.MemoryFreeMb

	// Disk from syscall.Statfs on /
	diskTotal, diskFree := readDiskInfo("/")
	stats.DiskTotalGb = int(diskTotal / (1024 * 1024 * 1024))
	stats.DiskFreeGb = int(diskFree / (1024 * 1024 * 1024))
	stats.DiskUsedGb = stats.DiskTotalGb - stats.DiskFreeGb

	// Uptime
	stats.Uptime = readUptime()

	return stats
}

// GetHostInfo returns static host info (OS, kernel).
func (s *SysInfo) GetHostInfo() (osName, kernelVersion, hostname string) {
	hostname, _ = os.Hostname()
	osName = runtime.GOOS
	kernelVersion = readKernelVersion()
	// Try to get OS pretty name from os-release
	if name := readOSReleaseName(); name != "" {
		osName = name
	}
	return
}

// readCPUTimes reads /proc/stat and returns idle and total CPU ticks.
func readCPUTimes() (idle, total uint64) {
	f, err := os.Open("/proc/stat")
	if err != nil {
		return 0, 0
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	if scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "cpu ") {
			fields := strings.Fields(line)[1:] // skip "cpu"
			var values []uint64
			for _, field := range fields {
				v, _ := strconv.ParseUint(field, 10, 64)
				values = append(values, v)
			}
			if len(values) >= 5 {
				for _, v := range values {
					total += v
				}
				idle = values[3] // idle is 4th field (0-indexed: 3)
				if len(values) >= 8 {
					idle += values[4] // iowait
				}
			}
		}
	}
	return
}

// readMemInfo reads /proc/meminfo.
func readMemInfo() (totalKb, availableKb uint64) {
	f, err := os.Open("/proc/meminfo")
	if err != nil {
		return 0, 0
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "MemTotal:") {
			totalKb = parseMemInfoValue(line)
		} else if strings.HasPrefix(line, "MemAvailable:") {
			availableKb = parseMemInfoValue(line)
		}
	}
	return
}

func parseMemInfoValue(line string) uint64 {
	fields := strings.Fields(line)
	if len(fields) >= 2 {
		v, _ := strconv.ParseUint(fields[1], 10, 64)
		return v
	}
	return 0
}

// readDiskInfo uses syscall.Statfs.
func readDiskInfo(path string) (total, free uint64) {
	var stat syscall.Statfs_t
	if err := syscall.Statfs(path, &stat); err != nil {
		return 0, 0
	}
	total = stat.Blocks * uint64(stat.Bsize)
	free = stat.Bfree * uint64(stat.Bsize)
	return
}

// readUptime reads /proc/uptime.
func readUptime() int64 {
	data, err := os.ReadFile("/proc/uptime")
	if err != nil {
		return 0
	}
	fields := strings.Fields(string(data))
	if len(fields) >= 1 {
		f, _ := strconv.ParseFloat(fields[0], 64)
		return int64(f)
	}
	return 0
}

func readKernelVersion() string {
	data, err := os.ReadFile("/proc/version")
	if err != nil {
		return "unknown"
	}
	fields := strings.Fields(string(data))
	if len(fields) >= 3 {
		return fields[2]
	}
	return "unknown"
}

func readOSReleaseName() string {
	f, err := os.Open("/etc/os-release")
	if err != nil {
		return ""
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "PRETTY_NAME=") {
			name := strings.TrimPrefix(line, "PRETTY_NAME=")
			return strings.Trim(name, "\"")
		}
	}
	return ""
}

// SleepWithJitter adds ±10% jitter to the interval to avoid thundering herd.
func SleepWithJitter(base time.Duration) {
	jitter := time.Duration(float64(base) * 0.1 * (2*float64(time.Now().UnixNano()%100)/100 - 1))
	time.Sleep(base + jitter)
}

// FormatBytes converts bytes to human-readable string.
func FormatBytes(b uint64) string {
	const unit = 1024
	if b < unit {
		return fmt.Sprintf("%d B", b)
	}
	div, exp := uint64(unit), 0
	for n := b / unit; n >= unit; n /= unit {
		div *= unit
		exp++
	}
	return fmt.Sprintf("%.1f %cB", float64(b)/float64(div), "KMGTPE"[exp])
}
