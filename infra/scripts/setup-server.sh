#!/usr/bin/env bash
# ==============================================================================
# WAIMS 2.0 Hostinger KVM VPS Server Provisioning & OS Hardening Script
# Ticket: P0-T08-S2 · OS: Ubuntu 24.04 LTS (x86_64)
# Follows OWASP ASVS Level 2 Infrastructure Hardening Guidelines
# ==============================================================================

set -euo pipefail

echo "=========================================================="
echo " Starting WAIMS 2.0 Production Server Hardening"
echo "=========================================================="

# 1. Update and Upgrade System Packages
echo "--> Updating base package repositories..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y \
  apt-transport-https \
  ca-certificates \
  curl \
  gnupg \
  lsb-release \
  ufw \
  fail2ban \
  unattended-upgrades \
  htop \
  git \
  jq \
  net-tools

# 2. Create Dedicated Deploy User (Non-Root)
DEPLOY_USER="waims-deploy"
if id "$DEPLOY_USER" &>/dev/null; then
  echo "--> Deploy user '$DEPLOY_USER' already exists."
else
  echo "--> Creating dedicated deploy user '$DEPLOY_USER'..."
  useradd -m -s /bin/bash -G sudo "$DEPLOY_USER"
  # Copy root authorized keys to deploy user
  mkdir -p "/home/$DEPLOY_USER/.ssh"
  if [ -f "/root/.ssh/authorized_keys" ]; then
    cp "/root/.ssh/authorized_keys" "/home/$DEPLOY_USER/.ssh/authorized_keys"
    chown -R "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
    chmod 700 "/home/$DEPLOY_USER/.ssh"
    chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"
  fi
  # Allow passwordless sudo for deploy automation
  echo "$DEPLOY_USER ALL=(ALL) NOPASSWD:ALL" > "/etc/sudoers.d/99-waims-deploy"
  chmod 440 "/etc/sudoers.d/99-waims-deploy"
fi

# 3. Harden SSH Daemon
echo "--> Hardening SSH configuration..."
cat << 'EOF' > /etc/ssh/sshd_config.d/99-waims-hardened.conf
# WAIMS 2.0 Hardened SSH Configuration (OWASP ASVS A02/A07)
Port 22
PermitRootLogin no
PasswordAuthentication no
ChallengeResponseAuthentication no
PubkeyAuthentication yes
X11Forwarding no
MaxAuthTries 3
LoginGraceTime 30
ClientAliveInterval 300
ClientAliveCountMax 2
EOF

systemctl restart ssh || systemctl restart sshd

# 4. Configure UFW Firewall (Only 22, 80, 443 Open)
echo "--> Configuring UFW firewall rules..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP Let Encrypt'
ufw allow 443/tcp comment 'HTTPS Caddy'
ufw --force enable

# 5. Configure Fail2Ban
echo "--> Configuring fail2ban intrusion prevention..."
cat << 'EOF' > /etc/fail2ban/jail.local
[DEFAULT]
bantime = 1d
findtime = 10m
maxretry = 3
backend = systemd

[sshd]
enabled = true
port = 22
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
EOF

systemctl restart fail2ban
systemctl enable fail2ban

# 6. Configure Unattended Security Upgrades
echo "--> Configuring automatic security upgrades..."
cat << 'EOF' > /etc/apt/apt.conf.d/50unattended-upgrades
Unattended-Upgrade::Allowed-Origins {
    "${distro_id}:${distro_codename}-security";
};
Unattended-Upgrade::Package-Blacklist {};
Unattended-Upgrade::AutoFixInterruptedDpkg "true";
Unattended-Upgrade::MinimalSteps "true";
Unattended-Upgrade::InstallOnShutdown "false";
Unattended-Upgrade::Remove-Unused-Kernel-Packages "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
Unattended-Upgrade::Automatic-Reboot "false";
EOF

cat << 'EOF' > /etc/apt/apt.conf.d/20auto-upgrades
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Download-Upgradeable-Packages "1";
APT::Periodic::AutocleanInterval "7";
APT::Periodic::Unattended-Upgrade "1";
EOF

# 7. Configure 4GB Swapfile with Low Swappiness (vm.swappiness = 10)
if [ ! -f /swapfile ]; then
  echo "--> Setting up 4GB swap space..."
  fallocate -l 4G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=4096
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

sysctl vm.swappiness=10
echo 'vm.swappiness=10' >> /etc/sysctl.d/99-swappiness.conf

# 8. Install Official Docker Engine & Docker Compose
echo "--> Installing Docker Engine and Compose plugin..."
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch="$(dpkg --print-architecture)" signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  "$(. /etc/os-release && echo "$VERSION_CODENAME")" stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Add deploy user to docker group
usermod -aG docker "$DEPLOY_USER"

# 9. Create Monorepo App Deployment Directory
mkdir -p /opt/waims/data/postgres
mkdir -p /opt/waims/data/caddy
mkdir -p /opt/waims/data/storage
chown -R "$DEPLOY_USER:$DEPLOY_USER" /opt/waims

echo "=========================================================="
echo " Server Provisioning & Hardening Complete!"
echo " - Deploy user: $DEPLOY_USER"
echo " - Root SSH Login: DISABLED"
echo " - Password Authentication: DISABLED"
echo " - Open Ports: 22, 80, 443 (UFW active)"
echo " - Docker & Compose: Installed"
echo "=========================================================="

