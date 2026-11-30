#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# EduForge AI — Bootstrap Script for Ubuntu/Debian VPS (2 GB RAM / 2 vCPU)
# Run as root or with sudo: sudo bash infra/setup-vps.sh
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${SCRIPT_DIR}/.env.vps"
EXAMPLE_FILE="${SCRIPT_DIR}/.env.vps.example"

echo "[1/5] Checking and creating 2 GB swapfile (essential for 2 GB RAM VPS)..."
if ! swapon --show | grep -q '/swapfile'; then
  if [ ! -f /swapfile ]; then
    fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
    chmod 600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile
  if ! grep -q '/swapfile' /etc/fstab; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
  sysctl -w vm.swappiness=20 >/dev/null
  if ! grep -q '^vm.swappiness=' /etc/sysctl.conf; then
    echo 'vm.swappiness=20' >> /etc/sysctl.conf
  fi
  echo "  -> 2 GB swapfile enabled."
else
  echo "  -> Swapfile already active."
fi

echo "[2/5] Installing Docker Engine & Compose plugin (if missing)..."
if ! command -v docker >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg openssl ufw
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
  echo "  -> Docker installed."
else
  echo "  -> Docker already installed."
fi

echo "[3/5] Configuring UFW firewall (SSH 22, HTTP 80, HTTPS 443 only)..."
if command -v ufw >/dev/null 2>&1; then
  ufw allow OpenSSH >/dev/null 2>&1 || ufw allow 22/tcp >/dev/null 2>&1
  ufw allow 80/tcp >/dev/null 2>&1
  ufw allow 443/tcp >/dev/null 2>&1
  ufw --force enable >/dev/null 2>&1
  echo "  -> UFW active (ports 22, 80, 443 open; Postgres/Redis/AI remain private)."
fi

echo "[4/5] Preparing ${ENV_FILE} with generated cryptographic secrets..."
if [ ! -f "${ENV_FILE}" ]; then
  cp "${EXAMPLE_FILE}" "${ENV_FILE}"
  chmod 600 "${ENV_FILE}"

  gen_hex() { openssl rand -hex "$1"; }

  sed -i "s|YOUR_STRONG_POSTGRES_PASSWORD|$(gen_hex 20)|g" "${ENV_FILE}"
  sed -i "s|YOUR_STRONG_REDIS_PASSWORD|$(gen_hex 20)|g" "${ENV_FILE}"
  sed -i "s|YOUR_RANDOM_64_CHAR_HEX_JWT_SECRET|$(gen_hex 32)|g" "${ENV_FILE}"
  sed -i "s|YOUR_RANDOM_64_CHAR_HEX_REFRESH_PEPPER|$(gen_hex 32)|g" "${ENV_FILE}"
  sed -i "s|YOUR_RANDOM_48_CHAR_HEX_INTERNAL_TOKEN|$(gen_hex 24)|g" "${ENV_FILE}"
  sed -i "s|YOUR_RANDOM_64_CHAR_HEX_HMAC_SECRET|$(gen_hex 32)|g" "${ENV_FILE}"

  echo "  -> Created ${ENV_FILE} with fresh random DB, Redis, JWT, and HMAC secrets."
else
  echo "  -> ${ENV_FILE} already exists; keeping existing values."
fi

echo "[5/5] Bootstrap complete!"
echo ""
echo "Next steps:"
echo "  1. Edit infra/.env.vps -> isi APP_DOMAIN, PUBLIC_BASE_URL, CORS_ORIGINS, S3_*, dan API key AI:"
echo "       nano infra/.env.vps"
echo "  2. Build & start container secara bertahap (hemat RAM saat build di VPS 2GB):"
echo "       docker compose --env-file infra/.env.vps -f infra/docker-compose.vps.yml build backend ai-service"
echo "       docker compose --env-file infra/.env.vps -f infra/docker-compose.vps.yml build web-admin"
echo "       docker compose --env-file infra/.env.vps -f infra/docker-compose.vps.yml up -d"
echo "  3. Jalankan migrasi Prisma:"
echo "       docker compose --env-file infra/.env.vps -f infra/docker-compose.vps.yml exec backend npx prisma migrate deploy"
echo "  4. Cek status & pemakaian RAM:"
echo "       docker stats --no-stream"
