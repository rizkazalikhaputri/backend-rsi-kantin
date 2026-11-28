import type { AxiosResponse } from 'axios';
import api from './axiosInstance';

export interface AuditLog {
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  action: string;
  targetTable: string | null;
  targetId: number | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AuditQuery {
  page: number;
  pageSize: number;
  targetId?: string;
  userId?: string;
}

export const getAuditLogs = (q: AuditQuery) => {
  const params: Record<string, string | number> = {
    page: q.page,
    pageSize: q.pageSize,
  };
  if (q.targetId) params.targetId = q.targetId;
  if (q.userId) params.userId = q.userId;
  return api
    .get('/api/audit-logs', { params })
    .then((r: AxiosResponse) => r.data.data as { items: AuditLog[]; pagination: AuditPagination });
};

export const getAuditLogById = (id: number) =>
  api.get(`/api/audit-logs/${id}`).then((r: AxiosResponse) => r.data.data as AuditLog);