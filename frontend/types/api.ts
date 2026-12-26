export type UserRole = "ADMIN" | "MANAGER" | "ENGINEER" | "VIEWER";

export type ServiceStatus = "HEALTHY" | "DEGRADED" | "DOWN";

export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type AlertStatus = "FIRING" | "ACKNOWLEDGED" | "RESOLVED";

export type IncidentStatus =
  | "OPEN"
  | "ACKNOWLEDGED"
  | "INVESTIGATING"
  | "RESOLVED"
  | "CLOSED";
export type IncidentPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  date_joined: string;
}

export interface TeamMember {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  is_active: boolean;
  date_joined: string;
}

export interface UserSummary {
  id: number;
  username: string;
  email: string;
  role: UserRole;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
}

export interface RegisterResponse {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
}

export interface Service {
  id: number;
  owner: number;
  name: string;
  description: string;
  endpoint: string;
  status: ServiceStatus;
  response_time_threshold: number;
  check_interval_seconds: number;
  is_active: boolean;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceSummary {
  id: number;
  name: string;
  endpoint: string;
  status: ServiceStatus;
  is_active: boolean;
  last_checked_at: string | null;
}

export interface ServiceCreateUpdate {
  name: string;
  endpoint: string;
  description?: string;
  response_time_threshold?: number;
  check_interval_seconds?: number;
  is_active?: boolean;
}

export interface ServiceCheck {
  id: number;
  service: number;
  is_successful: boolean;
  response_time_ms: number | null;
  http_status_code: number | null;
  error_message: string;
  checked_at: string;
}

export interface ServiceStats {
  uptime_percentage: number | null;
  total_checks: number;
  successful_checks: number;
  failed_checks: number;
  average_response_time_ms: number | null;
  latest_response_time_ms: number | null;
  last_checked_at: string | null;
  current_status: ServiceStatus;
}

export interface AlertSummary {
  id: number;
  service: number;
  service_name: string;
  title: string;
  severity: AlertSeverity;
  status: AlertStatus;
  triggered_at: string;
  resolved_at: string | null;
}

export interface Alert {
  id: number;
  service: number;
  service_detail: ServiceSummary;
  title: string;
  description: string;
  severity: AlertSeverity;
  status: AlertStatus;
  triggered_at: string;
  resolved_at: string | null;
}

export interface IncidentListItem {
  id: number;
  title: string;
  status: IncidentStatus;
  priority: IncidentPriority;
  service: number;
  service_detail: ServiceSummary;
  assigned_to: number | null;
  assigned_to_detail: UserSummary | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface IncidentDetail extends IncidentListItem {
  description: string;
  alerts: number[];
  alerts_detail: AlertSummary[];
}

export interface IncidentCreateRequest {
  title: string;
  description?: string;
  priority?: IncidentPriority;
  service: number;
  alerts?: number[];
  assigned_to?: number | null;
}

export interface IncidentComment {
  id: number;
  incident: number;
  author: number | null;
  author_detail: UserSummary | null;
  message: string;
  created_at: string;
}

export interface IncidentActivity {
  id: number;
  incident: number;
  actor: number | null;
  actor_detail: UserSummary | null;
  action: string;
  description: string;
  created_at: string;
}

export interface DashboardSummary {
  services: {
    total: number;
    healthy: number;
    degraded: number;
    down: number;
    paused: number;
  };
  alerts: {
    total: number;
    firing: number;
    acknowledged: number;
    resolved: number;
  };
  incidents: {
    total: number;
    open: number;
    investigating: number;
    resolved: number;
  };
  checks: {
    total: number;
    successful: number;
    failed: number;
    uptime_percentage: number | null;
  };
  recent_incidents: IncidentListItem[];
  recent_alerts: AlertSummary[];
  service_health: ServiceSummary[];
}
