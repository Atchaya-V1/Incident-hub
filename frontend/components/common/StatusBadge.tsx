"use client";

import { Badge } from "@chakra-ui/react";
import type {
  AlertSeverity,
  AlertStatus,
  IncidentPriority,
  IncidentStatus,
  ServiceStatus,
  UserRole,
} from "@/types/api";

const SERVICE_STATUS_STYLES: Record<ServiceStatus, { bg: string; color: string; label: string }> = {
  HEALTHY: { bg: "#ECFDF3", color: "#027A48", label: "Healthy" },
  DEGRADED: { bg: "#FFFAEB", color: "#B54708", label: "Degraded" },
  DOWN: { bg: "#FEF3F2", color: "#B42318", label: "Down" },
};

export function ServiceStatusBadge({
  status,
  isActive = true,
}: {
  status: ServiceStatus;
  isActive?: boolean;
}) {
  if (!isActive) {
    return (
      <Badge
        px={2.5}
        py={0.5}
        borderRadius="full"
        fontSize="xs"
        fontWeight="600"
        bg="#F3F4F6"
        color="#4B5563"
      >
        Paused
      </Badge>
    );
  }
  const style = SERVICE_STATUS_STYLES[status];
  return (
    <Badge
      px={2.5}
      py={0.5}
      borderRadius="full"
      fontSize="xs"
      fontWeight="600"
      bg={style.bg}
      color={style.color}
    >
      {style.label}
    </Badge>
  );
}

const ALERT_STATUS_STYLES: Record<AlertStatus, { bg: string; color: string; label: string }> = {
  FIRING: { bg: "#FEF3F2", color: "#B42318", label: "Firing" },
  ACKNOWLEDGED: { bg: "#FFFAEB", color: "#B54708", label: "Acknowledged" },
  RESOLVED: { bg: "#ECFDF3", color: "#027A48", label: "Resolved" },
};

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  const style = ALERT_STATUS_STYLES[status];
  return (
    <Badge
      px={2.5}
      py={0.5}
      borderRadius="full"
      fontSize="xs"
      fontWeight="600"
      bg={style.bg}
      color={style.color}
    >
      {style.label}
    </Badge>
  );
}

const SEVERITY_STYLES: Record<AlertSeverity | IncidentPriority, { bg: string; color: string }> = {
  LOW: { bg: "#F3F4F6", color: "#4B5563" },
  MEDIUM: { bg: "#EFF8FF", color: "#175CD3" },
  HIGH: { bg: "#FFFAEB", color: "#B54708" },
  CRITICAL: { bg: "#FEF3F2", color: "#B42318" },
};

export function SeverityBadge({ value }: { value: AlertSeverity | IncidentPriority }) {
  const style = SEVERITY_STYLES[value];
  return (
    <Badge
      px={2}
      py={0.5}
      borderRadius="md"
      fontSize="xs"
      fontWeight="600"
      bg={style.bg}
      color={style.color}
    >
      {value}
    </Badge>
  );
}

const INCIDENT_STATUS_STYLES: Record<IncidentStatus, { bg: string; color: string; label: string }> = {
  OPEN: { bg: "#FEF3F2", color: "#B42318", label: "Open" },
  ACKNOWLEDGED: { bg: "#FFFAEB", color: "#B54708", label: "Acknowledged" },
  INVESTIGATING: { bg: "#F5F3FF", color: "#5B21B6", label: "Investigating" },
  RESOLVED: { bg: "#ECFDF3", color: "#027A48", label: "Resolved" },
  CLOSED: { bg: "#F3F4F6", color: "#4B5563", label: "Closed" },
};

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  const style = INCIDENT_STATUS_STYLES[status];
  return (
    <Badge
      px={2.5}
      py={0.5}
      borderRadius="full"
      fontSize="xs"
      fontWeight="600"
      bg={style.bg}
      color={style.color}
    >
      {style.label}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <Badge
      px={2}
      py={0.5}
      borderRadius="md"
      fontSize="xs"
      fontWeight="600"
      bg="brand.50"
      color="brand.700"
    >
      {role}
    </Badge>
  );
}
