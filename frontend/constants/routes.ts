import type { IncidentStatus } from "@/types/api";

export const APP_ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  REGISTER: "/register",
  DASHBOARD: "/dashboard",
  SERVICES: "/services",
  SERVICES_NEW: "/services/new",
  ALERTS: "/alerts",
  INCIDENTS: "/incidents",
  TEAM: "/team",
  SETTINGS: "/settings",
} as const;

export const VALID_INCIDENT_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  OPEN: ["ACKNOWLEDGED", "INVESTIGATING", "RESOLVED", "CLOSED"],
  ACKNOWLEDGED: ["INVESTIGATING", "RESOLVED", "CLOSED"],
  INVESTIGATING: ["RESOLVED", "CLOSED"],
  RESOLVED: ["INVESTIGATING", "CLOSED"],
  CLOSED: [],
};
