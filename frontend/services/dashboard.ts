import { apiClient } from "./api";
import type { DashboardSummary } from "@/types/api";

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const { data } = await apiClient.get<DashboardSummary>("/api/dashboard/");
    return data;
  },
};
