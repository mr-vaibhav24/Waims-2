import type { ConnectionPoolConfig } from '@waims/types';

export interface VpsProfile {
  tier: 'kvm2_4gb' | 'kvm4_8gb' | 'kvm8_16gb';
  totalRamGb: number;
  cpuCores: number;
}

export const VPS_PROFILES: Record<string, VpsProfile> = {
  kvm2_4gb: { tier: 'kvm2_4gb', totalRamGb: 4, cpuCores: 2 },
  kvm4_8gb: { tier: 'kvm4_8gb', totalRamGb: 8, cpuCores: 4 },
  kvm8_16gb: { tier: 'kvm8_16gb', totalRamGb: 16, cpuCores: 8 },
};

/**
 * Calculates optimal Postgres connection pooling limits based on VPS hardware.
 * Formula:
 * max_connections = (cpu_cores * 2) + effective_spindle_count (for SSD: ~4-8)
 * Next.js worker pool + worker service pool strictly bounded to prevent OOM.
 */
export function getRecommendedPoolConfig(
  tier: 'kvm2_4gb' | 'kvm4_8gb' | 'kvm8_16gb' = 'kvm4_8gb',
  env: 'development' | 'staging' | 'production' = 'production'
): ConnectionPoolConfig {
  const profile = VPS_PROFILES[tier] || VPS_PROFILES.kvm4_8gb;

  let maxConnections = 20; // default for 8GB
  if (profile.totalRamGb <= 4) {
    maxConnections = 10;
  } else if (profile.totalRamGb >= 16) {
    maxConnections = 40;
  }

  // In development, keep connections low to prevent zombie locks
  if (env === 'development') {
    maxConnections = 5;
  }

  return {
    maxConnections,
    idleTimeoutSeconds: 30,
    connectTimeoutSeconds: 10,
    maxLifetimeSeconds: 3600, // Recycle connections hourly to prevent memory leaks
    environment: env,
    vpsTier: tier,
  };
}

export interface PoolHealthSummary {
  healthy: boolean;
  activeConnections: number;
  maxConnections: number;
  saturationPercentage: number;
  warning?: string;
}

export function evaluatePoolHealth(
  activeConnections: number,
  maxConnections: number
): PoolHealthSummary {
  const saturation = maxConnections > 0 ? (activeConnections / maxConnections) * 100 : 0;
  let warning: string | undefined = undefined;

  if (saturation >= 90) {
    warning = 'CRITICAL: Connection pool near exhaustion (>90%). Risk of request queuing.';
  } else if (saturation >= 75) {
    warning = 'WARNING: Connection pool elevated (>75%). Monitor traffic burst.';
  }

  return {
    healthy: saturation < 90,
    activeConnections,
    maxConnections,
    saturationPercentage: Math.round(saturation * 10) / 10,
    warning,
  };
}

