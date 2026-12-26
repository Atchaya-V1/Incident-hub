import { apiClient } from "./api";
import type { PaginatedResponse, ServiceCheck, ServiceStats } from "@/types/api";

export const monitoringApi = {
  async getChecks(
    serviceId: number,
    page = 1
  ): Promise<PaginatedResponse<ServiceCheck>> {
    const { data } = await apiClient.get<PaginatedResponse<ServiceCheck>>(
      `/api/services/${serviceId}/checks/`,
      { params: { page } }
    );
    return data;
  },

  async getStats(serviceId: number): Promise<ServiceStats> {
    const { data } = await apiClient.get<ServiceStats>(
      `/api/services/${serviceId}/stats/`
    );
    return data;
  },
};
