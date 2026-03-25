BINARY   := node-agent
GO       := go
GOFLAGS  := -trimpath
LDFLAGS  := -s -w -X main.Version=$(shell git describe --tags --always --dirty 2>/dev/null || echo dev)

.PHONY: all build clean deps docker install

all: build

deps:
	$(GO) mod tidy

build: deps
	CGO_ENABLED=1 $(GO) build $(GOFLAGS) -ldflags "$(LDFLAGS)" -o $(BINARY) .

clean:
	rm -f $(BINARY)

# Build for Linux amd64 (must be on a Linux machine with libvirt-dev)
build-linux:
	CGO_ENABLED=1 GOOS=linux GOARCH=amd64 $(GO) build $(GOFLAGS) -ldflags "$(LDFLAGS)" -o $(BINARY)-linux-amd64 .

# Build inside Docker (works from any OS)
docker:
	docker build -t node-agent:latest .

# Install binary and systemd service
install: build
	install -m 755 $(BINARY) /usr/local/bin/$(BINARY)
	install -m 644 node-agent.service /etc/systemd/system/
	systemctl daemon-reload
	@echo "Installed. Configure /etc/node-agent.env then: systemctl enable --now node-agent"
