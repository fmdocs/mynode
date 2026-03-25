# ---- Build stage ----
FROM golang:1.22-bookworm AS builder

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        libvirt-dev \
        pkg-config \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY go.mod go.sum* ./
RUN go mod download 2>/dev/null; go mod tidy
COPY . .
RUN CGO_ENABLED=1 go build -trimpath -ldflags="-s -w" -o /node-agent .

# ---- Runtime stage ----
FROM debian:bookworm-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        libvirt0 \
        qemu-utils \
        openvswitch-switch \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /node-agent /usr/local/bin/node-agent

ENV LISTEN_ADDR=:8400
ENV LIBVIRT_URI=qemu:///system
ENV IMAGE_DIR=/var/lib/libvirt/images

EXPOSE 8400

ENTRYPOINT ["node-agent"]
