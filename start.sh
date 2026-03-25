#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "============================================"
echo "  Cloud Platform — 物理机管理监控平台"
echo "============================================"

# Check Node.js
if ! command -v node &> /dev/null; then
  echo "错误: 需要 Node.js >= 18，请先安装"
  exit 1
fi
echo "Node.js: $(node --version)"

# Check PostgreSQL connectivity
DB_HOST="${DATABASE_HOST:-localhost}"
DB_PORT="${DATABASE_PORT:-5432}"
DB_USER="${DATABASE_USER:-cloudadmin}"
DB_PASS="${DATABASE_PASSWORD:-cloudpass123}"
DB_NAME="${DATABASE_NAME:-cloud_platform}"

echo ""
echo "数据库配置:"
echo "  Host: $DB_HOST:$DB_PORT"
echo "  Database: $DB_NAME"
echo "  User: $DB_USER"
echo ""

# Try to create database if psql available
if command -v psql &> /dev/null; then
  echo "检测到 psql，尝试创建数据库（如果不存在）..."
  PGPASSWORD="$DB_PASS" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -tc \
    "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" 2>/dev/null | grep -q 1 || \
  PGPASSWORD="$DB_PASS" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -c \
    "CREATE DATABASE $DB_NAME" 2>/dev/null || \
  echo "  (跳过数据库创建，请确保数据库已存在)"
fi

# Install server dependencies if needed
cd server
if [ ! -d "node_modules" ]; then
  echo "安装后端依赖..."
  npm install --production
fi

# Write .env if not exists
if [ ! -f ".env" ]; then
  cat > .env << EOF
DATABASE_HOST=$DB_HOST
DATABASE_PORT=$DB_PORT
DATABASE_USER=$DB_USER
DATABASE_PASSWORD=$DB_PASS
DATABASE_NAME=$DB_NAME
LIBVIRT_URI=qemu:///system
PORT=3000
EOF
  echo "已生成 .env 配置文件"
fi

echo ""
echo "启动服务..."
echo "============================================"
echo "  前端 + API: http://localhost:${PORT:-3000}"
echo "  API 文档:   http://localhost:${PORT:-3000}/api/docs"
echo "============================================"
echo ""

node dist/main.js
