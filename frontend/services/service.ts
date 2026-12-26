import { apiClient } from "./api";
import type {
  PaginatedResponse,
  Service,
  ServiceCreateUpdate,
  ServiceStatus,
} from "@/types/api";

export interface ServiceListParams {
  page?: number;
  search?: string;
  status?: ServiceStatus | "";
  is_active?: string;
  ordering?: string;
}

export const serviceApi = {
  async list(params?: ServiceListParams): Promise<PaginatedResponse<Service>> {
    const cleanParams: Record<string, string | number> = {};
    if (params?.page) cleanParams.page = params.page;
    if (params?.search) cleanParams.search = params.search;
    if (params?.status) cleanParams.status = params.status;
    if (params?.is_active) cleanParams.is_active = params.is_active;
    if (params?.ordering) cleanParams.ordering = params.ordering;

    const { data } = await apiClient.get<PaginatedResponse<Service>>(
      "/api/services/",
      { params: cleanParams }
    );
    return data;
  },

  async get(id: number): Promise<Service> {
    const { data } = await apiClient.get<Service>(`/api/services/${id}/`);
    return data;
  },

  async create(payload: ServiceCreateUpdate): Promise<Service> {
    const { data } = await apiClient.post<Service>("/api/services/", payload);
    return data;
  },

  async update(id: number, payload: Partial<ServiceCreateUpdate>): Promise<Service> {
    const { data } = await apiClient.patch<Service>(
      `/api/services/${id}/`,
      payload
    );
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/api/services/${id}/`);
  },

  async pause(id: number): Promise<Service> {
    const { data } = await apiClient.post<Service>(`/api/services/${id}/pause/`);
    return data;
  },

  async resume(id: number): Promise<Service> {
    const { data } = await apiClient.post<Service>(`/api/services/${id}/resume/`);
    return data;
  },
};
