import { apiClient } from "./api";
import type {
  Alert,
  AlertSeverity,
  AlertStatus,
  PaginatedResponse,
} from "@/types/api";

export interface AlertListParams {
  page?: number;
  status?: AlertStatus | "";
  severity?: AlertSeverity | "";
  service?: number | "";
  search?: string;
  ordering?: string;
}

export const alertApi = {
  async list(params?: AlertListParams): Promise<PaginatedResponse<Alert>> {
    const cleanParams: Record<string, string | number> = {};
    if (params?.page) cleanParams.page = params.page;
    if (params?.status) cleanParams.status = params.status;
    if (params?.severity) cleanParams.severity = params.severity;
    if (params?.service) cleanParams.service = params.service;
    if (params?.search) cleanParams.search = params.search;
    if (params?.ordering) cleanParams.ordering = params.ordering;

    const { data } = await apiClient.get<PaginatedResponse<Alert>>(
      "/api/alerts/",
      { params: cleanParams }
    );
    return data;
  },

  async get(id: number): Promise<Alert> {
    const { data } = await apiClient.get<Alert>(`/api/alerts/${id}/`);
    return data;
  },

  async acknowledge(id: number): Promise<Alert> {
    const { data } = await apiClient.post<Alert>(
      `/api/alerts/${id}/acknowledge/`
    );
    return data;
  },

  async resolve(id: number): Promise<Alert> {
    const { data } = await apiClient.post<Alert>(`/api/alerts/${id}/resolve/`);
    return data;
  },
};
