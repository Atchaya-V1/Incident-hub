import { apiClient } from "./api";
import type {
  IncidentActivity,
  IncidentComment,
  IncidentCreateRequest,
  IncidentDetail,
  IncidentListItem,
  IncidentPriority,
  IncidentStatus,
  PaginatedResponse,
} from "@/types/api";

export interface IncidentListParams {
  page?: number;
  status?: IncidentStatus | "";
  priority?: IncidentPriority | "";
  service?: number | "";
  search?: string;
  ordering?: string;
}

export const incidentApi = {
  async list(
    params?: IncidentListParams
  ): Promise<PaginatedResponse<IncidentListItem>> {
    const cleanParams: Record<string, string | number> = {};
    if (params?.page) cleanParams.page = params.page;
    if (params?.status) cleanParams.status = params.status;
    if (params?.priority) cleanParams.priority = params.priority;
    if (params?.service) cleanParams.service = params.service;
    if (params?.search) cleanParams.search = params.search;
    if (params?.ordering) cleanParams.ordering = params.ordering;

    const { data } = await apiClient.get<PaginatedResponse<IncidentListItem>>(
      "/api/incidents/",
      { params: cleanParams }
    );
    return data;
  },

  async get(id: number): Promise<IncidentDetail> {
    const { data } = await apiClient.get<IncidentDetail>(`/api/incidents/${id}/`);
    return data;
  },

  async create(payload: IncidentCreateRequest): Promise<IncidentDetail> {
    const { data } = await apiClient.post<IncidentDetail>(
      "/api/incidents/",
      payload
    );
    return data;
  },

  async update(
    id: number,
    payload: Partial<Pick<IncidentDetail, "title" | "description" | "priority" | "status">>
  ): Promise<IncidentDetail> {
    const { data } = await apiClient.patch<IncidentDetail>(
      `/api/incidents/${id}/`,
      payload
    );
    return data;
  },

  async transition(
    id: number,
    action: "acknowledge" | "investigate" | "resolve" | "close"
  ): Promise<IncidentDetail> {
    const { data } = await apiClient.post<IncidentDetail>(
      `/api/incidents/${id}/${action}/`
    );
    return data;
  },

  async assign(id: number, assignedTo: number): Promise<IncidentDetail> {
    const { data } = await apiClient.post<IncidentDetail>(
      `/api/incidents/${id}/assign/`,
      { assigned_to: assignedTo }
    );
    return data;
  },

  async getComments(
    id: number,
    page = 1
  ): Promise<PaginatedResponse<IncidentComment>> {
    const { data } = await apiClient.get<PaginatedResponse<IncidentComment>>(
      `/api/incidents/${id}/comments/`,
      { params: { page } }
    );
    return data;
  },

  async addComment(id: number, message: string): Promise<IncidentComment> {
    const { data } = await apiClient.post<IncidentComment>(
      `/api/incidents/${id}/comments/`,
      { message }
    );
    return data;
  },

  async getActivities(
    id: number,
    page = 1
  ): Promise<PaginatedResponse<IncidentActivity>> {
    const { data } = await apiClient.get<PaginatedResponse<IncidentActivity>>(
      `/api/incidents/${id}/activities/`,
      { params: { page } }
    );
    return data;
  },
};
