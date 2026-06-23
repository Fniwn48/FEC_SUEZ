import axios, { AxiosError } from 'axios';

const BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000';

export const api = axios.create({
  baseURL: BASE_URL,
});

// ---------------------------------------------------------------------------
// Types DTO (tels que renvoyés par l'API Django REST Framework)
// ---------------------------------------------------------------------------
export interface BusinessUnitDTO {
  id: string;
  code: string;
  name: string;
}

export interface SirenDTO {
  id: string;
  siren: string;
}

export interface SirenBusinessUnitDTO {
  id: string;
  siren: string; // id du SIREN (FK)
  business_unit: string; // id de la BU (FK)
  siren_value: string;
  bu_code: string;
  bu_name: string;
}

export type ApiRole = 'admin' | 'user';

export interface UserDTO {
  id: string;
  sso_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: ApiRole;
  is_active: boolean;
}

export interface FecFileDTO {
  id: string;
  siren_business_unit: string;
  filename: string;
  siren: string;
  closing_date: string;
  bu_id: string;
  bu_name: string;
  bu_code: string;
  created_at: string;
}

export interface DashboardStatsDTO {
  total_fec: number;
  total_siren: number;
  total_bu: number;
  fec_files: FecFileDTO[];
}

export interface FecFilters {
  siren?: string;
  year?: string;
  business_unit?: string;
  page?: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface UploadConflict {
  detail: string;
  existing_filename?: string;
}

export interface CascadeDeleteProgress {
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  total_steps: number;
  completed_steps: number;
  progress_percent: number;
  current_step_label: string;
  siren: string;
  bu_name: string;
  fec_files_deleted: number;
  error: string | null;
  task_id?: string;
}

// ---------------------------------------------------------------------------
// Gestion des erreurs : extraire un message clair renvoyé par l'API
// ---------------------------------------------------------------------------
export function getApiErrorMessage(error: unknown, fallback = 'Une erreur est survenue.'): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data;
    if (typeof data === 'string') return data;
    if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>;
      if (typeof record.detail === 'string') return record.detail;
      // Erreurs de validation par champ : on concatène les messages.
      const messages: string[] = [];
      for (const value of Object.values(record)) {
        if (Array.isArray(value)) {
          messages.push(...value.map((v) => String(v)));
        } else if (typeof value === 'string') {
          messages.push(value);
        }
      }
      if (messages.length > 0) return messages.join(' ');
    }
    if (error.message) return error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

/**
 * Détecte une réponse 409 demandant confirmation (fichier FEC déjà existant
 * pour la combinaison SIREN + BU + année). Retourne le détail si c'est le cas.
 */
export function getUploadConflict(error: unknown): UploadConflict | null {
  if (error instanceof AxiosError && error.response?.status === 409) {
    const data = error.response.data as Record<string, unknown> | undefined;
    if (data && data.confirmation_required) {
      return {
        detail: String(data.detail ?? ''),
        existing_filename: data.existing_filename
          ? String(data.existing_filename)
          : undefined,
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// API par domaine
// ---------------------------------------------------------------------------
export const businessUnitsApi = {
  list: async (): Promise<BusinessUnitDTO[]> => {
    const { data } = await api.get<BusinessUnitDTO[]>('/api/business-units/');
    return data;
  },
  create: async (payload: { name: string }): Promise<BusinessUnitDTO> => {
    const { data } = await api.post<BusinessUnitDTO>('/api/business-units/', payload);
    return data;
  },
  update: async (
    id: string,
    payload: Partial<{ name: string }>,
  ): Promise<BusinessUnitDTO> => {
    const { data } = await api.patch<BusinessUnitDTO>(`/api/business-units/${id}/`, payload);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/business-units/${id}/`);
  },
};

export const sirensApi = {
  list: async (): Promise<SirenDTO[]> => {
    const { data } = await api.get<SirenDTO[]>('/api/sirens/');
    return data;
  },
  create: async (payload: { siren: string }): Promise<SirenDTO> => {
    const { data } = await api.post<SirenDTO>('/api/sirens/', payload);
    return data;
  },
  update: async (
    id: string,
    payload: Partial<{ siren: string }>,
  ): Promise<SirenDTO> => {
    const { data } = await api.patch<SirenDTO>(`/api/sirens/${id}/`, payload);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/sirens/${id}/`);
  },
};

export const sirenBusinessUnitsApi = {
  list: async (): Promise<SirenBusinessUnitDTO[]> => {
    const { data } = await api.get<SirenBusinessUnitDTO[]>('/api/siren-business-units/');
    return data;
  },
  create: async (payload: {
    siren: string;
    business_unit: string;
  }): Promise<SirenBusinessUnitDTO> => {
    const { data } = await api.post<SirenBusinessUnitDTO>('/api/siren-business-units/', payload);
    return data;
  },
  update: async (
    id: string,
    payload: Partial<{ siren: string; business_unit: string }>,
  ): Promise<SirenBusinessUnitDTO> => {
    const { data } = await api.patch<SirenBusinessUnitDTO>(
      `/api/siren-business-units/${id}/`,
      payload,
    );
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/siren-business-units/${id}/`);
  },
  startCascadeDelete: async (id: string): Promise<CascadeDeleteProgress> => {
    const { data } = await api.post<CascadeDeleteProgress>(
      `/api/siren-business-units/${id}/delete-cascade/`,
      {},
    );
    return data;
  },
  getDeleteProgress: async (taskId: string): Promise<CascadeDeleteProgress> => {
    const { data } = await api.get<CascadeDeleteProgress>(
      `/api/siren-business-units/delete-progress/${taskId}/`,
    );
    return data;
  },
};

const DELETE_POLL_INTERVAL_MS = 250;

export async function pollCascadeDelete(
  taskId: string,
  onProgress: (progress: CascadeDeleteProgress) => void,
): Promise<CascadeDeleteProgress> {
  return new Promise((resolve, reject) => {
    const poll = async () => {
      try {
        const progress = await sirenBusinessUnitsApi.getDeleteProgress(taskId);
        onProgress(progress);
        if (progress.status === 'completed') {
          resolve(progress);
          return;
        }
        if (progress.status === 'failed') {
          reject(new Error(progress.error || 'Échec de la suppression.'));
          return;
        }
        window.setTimeout(poll, DELETE_POLL_INTERVAL_MS);
      } catch (err) {
        reject(err);
      }
    };
    void poll();
  });
}

export async function cascadeDeleteReferentielEntry(
  id: string,
  onProgress: (progress: CascadeDeleteProgress) => void,
): Promise<CascadeDeleteProgress> {
  const started = await sirenBusinessUnitsApi.startCascadeDelete(id);
  onProgress(started);
  if (!started.task_id) {
    throw new Error('Identifiant de tâche de suppression manquant.');
  }
  return pollCascadeDelete(started.task_id, onProgress);
}

export const usersApi = {
  list: async (): Promise<UserDTO[]> => {
    const { data } = await api.get<UserDTO[]>('/api/users/');
    return data;
  },
  create: async (payload: {
    email: string;
    first_name: string;
    last_name: string;
    role: ApiRole;
  }): Promise<UserDTO> => {
    const { data } = await api.post<UserDTO>('/api/users/', payload);
    return data;
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/users/${id}/`);
  },
};

export const fecApi = {
  list: async (filters: FecFilters = {}): Promise<PaginatedResponse<FecFileDTO>> => {
    const params: Record<string, string> = {};
    if (filters.siren) params.siren = filters.siren;
    if (filters.year) params.year = filters.year;
    if (filters.business_unit) params.business_unit = filters.business_unit;
    if (filters.page) params.page = String(filters.page);
    const { data } = await api.get<PaginatedResponse<FecFileDTO>>('/api/fecfiles/', {
      params,
    });
    return data;
  },
  upload: async (payload: {
    file: File;
    sirenBuId: string;
    closingDate: string;
    replace?: boolean;
  }): Promise<FecFileDTO> => {
    const formData = new FormData();
    formData.append('file', payload.file);
    formData.append('siren_bu_id', payload.sirenBuId);
    formData.append('closing_date', payload.closingDate);
    if (payload.replace) formData.append('replace', 'true');
    const { data } = await api.post<FecFileDTO>('/api/fecfiles/upload/', formData);
    return data;
  },
  download: async (id: string): Promise<{ filename: string; sas_url: string }> => {
    const { data } = await api.get<{ filename: string; sas_url: string }>(
      `/api/fecfiles/${id}/download/`,
    );
    return data;
  },
  dashboardStats: async (): Promise<DashboardStatsDTO> => {
    const { data } = await api.get<DashboardStatsDTO>('/api/dashboard/stats/');
    return data;
  },
};
