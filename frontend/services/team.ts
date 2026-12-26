import { apiClient } from "./api";
import type {
  IncidentListItem,
  PaginatedResponse,
  TeamMember,
  UserRole,
} from "@/types/api";

export interface TeamListParams {
  page?: number;
  role?: UserRole | "";
  search?: string;
  ordering?: string;
}

export const teamApi = {
  async list(params?: TeamListParams): Promise<PaginatedResponse<TeamMember>> {
    const cleanParams: Record<string, string | number> = {};
    if (params?.page) cleanParams.page = params.page;
    if (params?.role) cleanParams.role = params.role;
    if (params?.search) cleanParams.search = params.search;
    if (params?.ordering) cleanParams.ordering = params.ordering;

    const { data } = await apiClient.get<PaginatedResponse<TeamMember>>(
      "/api/team/",
      { params: cleanParams }
    );
    return data;
  },

  async get(id: number): Promise<TeamMember> {
    const { data } = await apiClient.get<TeamMember>(`/api/team/${id}/`);
    return data;
  },

  async getIncidents(
    id: number,
    page = 1
  ): Promise<PaginatedResponse<IncidentListItem>> {
    const { data } = await apiClient.get<PaginatedResponse<IncidentListItem>>(
      `/api/team/${id}/incidents/`,
      { params: { page } }
    );
    return data;
  },
};
