import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  businessUnitsApi,
  fecApi,
  sirenBusinessUnitsApi,
  sirensApi,
  usersApi,
  cascadeDeleteReferentielEntry,
  type BusinessUnitDTO,
  type CascadeDeleteProgress,
  type FecFileDTO,
  type SirenBusinessUnitDTO,
  type SirenDTO,
  type UserDTO,
} from '../api/client';
import type { BusinessUnit, FecFile, ReferentielEntry, Siren, User, UserRole } from '../types';
import { isAdministrator as checkIsAdministrator } from '../utils/roles';

interface DashboardStats {
  totalFec: number;
  totalSiren: number;
  totalBu: number;
}

interface ReferentielPayload {
  siren: string;
  buId?: string;
  buName?: string;
}

interface AddUserPayload {
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
}

interface AppContextValue {
  fecFiles: FecFile[];
  referentielEntries: ReferentielEntry[];
  businessUnits: BusinessUnit[];
  sirens: Siren[];
  users: User[];
  stats: DashboardStats;
  currentUser: User | null;
  isAdministrator: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addReferentielEntry: (entry: ReferentielPayload) => Promise<void>;
  updateReferentielEntry: (id: string, entry: ReferentielPayload) => Promise<void>;
  deleteReferentielEntry: (
    id: string,
    onProgress?: (progress: CascadeDeleteProgress) => void,
  ) => Promise<CascadeDeleteProgress>;
  addUser: (user: AddUserPayload) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  uploadFecFile: (payload: {
    file: File;
    sirenBuId: string;
    closingDate: string;
    replace?: boolean;
  }) => Promise<FecFileDTO>;
  getBuName: (buId: string) => string;
  getBuCode: (buId: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

function mapRole(role: UserDTO['role']): UserRole {
  return role === 'admin' ? 'Administrateur' : 'Utilisateur';
}

function mapUser(dto: UserDTO): User {
  const fullName = `${dto.first_name} ${dto.last_name}`.trim();
  return {
    id: dto.id,
    email: dto.email,
    firstName: dto.first_name,
    lastName: dto.last_name,
    name: fullName || dto.email,
    role: mapRole(dto.role),
  };
}

function mapReferentiel(dto: SirenBusinessUnitDTO): ReferentielEntry {
  return { id: dto.id, siren: dto.siren_value, buId: dto.business_unit };
}

function mapFec(dto: FecFileDTO): FecFile {
  return {
    id: dto.id,
    siren: dto.siren,
    fileName: dto.filename,
    closingDate: dto.closing_date,
    buId: dto.bu_id,
    addedAt: dto.created_at,
  };
}

function mapBusinessUnit(dto: BusinessUnitDTO): BusinessUnit {
  return { id: dto.id, code: dto.code, name: dto.name };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [fecFiles, setFecFiles] = useState<FecFile[]>([]);
  const [referentielEntries, setReferentielEntries] = useState<ReferentielEntry[]>([]);
  const [businessUnits, setBusinessUnits] = useState<BusinessUnit[]>([]);
  const [sirens, setSirens] = useState<Siren[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalFec: 0,
    totalSiren: 0,
    totalBu: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const currentUser: User | null = null;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [buList, sirenList, sbuList, userList, dashboard] = await Promise.all([
        businessUnitsApi.list(),
        sirensApi.list(),
        sirenBusinessUnitsApi.list(),
        usersApi.list(),
        fecApi.dashboardStats(),
      ]);
      setBusinessUnits(buList.map(mapBusinessUnit));
      setSirens(sirenList.map((s) => ({ id: s.id, siren: s.siren })));
      setReferentielEntries(sbuList.map(mapReferentiel));
      setUsers(userList.map(mapUser));
      setFecFiles(dashboard.fec_files.map(mapFec));
      setStats({
        totalFec: dashboard.total_fec,
        totalSiren: dashboard.total_siren,
        totalBu: dashboard.total_bu,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? `Impossible de charger les données : ${err.message}`
          : 'Impossible de charger les données.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Chargement initial des données au montage (fetch volontaire).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const getBuName = useCallback(
    (buId: string) => businessUnits.find((bu) => bu.id === buId)?.name ?? '—',
    [businessUnits],
  );

  const getBuCode = useCallback(
    (buId: string) => businessUnits.find((bu) => bu.id === buId)?.code ?? '—',
    [businessUnits],
  );

  // Résout (ou crée) un SIREN puis une Business Unit à partir de leurs valeurs,
  // afin de pouvoir gérer le référentiel via les trois endpoints dédiés.
  const findOrCreateSirenId = useCallback(
    async (sirenValue: string, sirenList: SirenDTO[]): Promise<string> => {
      const existing = sirenList.find((s) => s.siren === sirenValue);
      if (existing) return existing.id;
      const created = await sirensApi.create({ siren: sirenValue });
      return created.id;
    },
    [],
  );

  // Le code de la Business Unit est généré côté backend à partir du nom.
  const findOrCreateBuId = useCallback(
    async (buName: string, buList: BusinessUnitDTO[]): Promise<string> => {
      const trimmed = buName.trim();
      const existing = buList.find(
        (bu) => bu.name.toLowerCase() === trimmed.toLowerCase(),
      );
      if (existing) return existing.id;
      const created = await businessUnitsApi.create({ name: trimmed });
      return created.id;
    },
    [],
  );

  const resolveBuId = useCallback(
    async (
      buList: BusinessUnitDTO[],
      buId?: string,
      buName?: string,
    ): Promise<string> => {
      if (buId) return buId;
      const trimmed = (buName ?? '').trim();
      if (!trimmed) {
        throw new Error('Le nom de la Business Unit est obligatoire.');
      }
      return findOrCreateBuId(trimmed, buList);
    },
    [findOrCreateBuId],
  );

  const addReferentielEntry = useCallback(
    async ({ siren, buId, buName }: ReferentielPayload) => {
      const [sirenList, buList] = await Promise.all([
        sirensApi.list(),
        businessUnitsApi.list(),
      ]);
      const sirenId = await findOrCreateSirenId(siren, sirenList);
      const resolvedBuId = await resolveBuId(buList, buId, buName);
      await sirenBusinessUnitsApi.create({ siren: sirenId, business_unit: resolvedBuId });
      await refresh();
    },
    [findOrCreateSirenId, refresh, resolveBuId],
  );

  const updateReferentielEntry = useCallback(
    async (id: string, { siren, buId, buName }: ReferentielPayload) => {
      const [sirenList, buList] = await Promise.all([
        sirensApi.list(),
        businessUnitsApi.list(),
      ]);
      const sirenId = await findOrCreateSirenId(siren, sirenList);
      const resolvedBuId = await resolveBuId(buList, buId, buName);
      await sirenBusinessUnitsApi.update(id, {
        siren: sirenId,
        business_unit: resolvedBuId,
      });
      await refresh();
    },
    [findOrCreateSirenId, refresh, resolveBuId],
  );

  const deleteReferentielEntry = useCallback(
    async (id: string, onProgress?: (progress: CascadeDeleteProgress) => void) => {
      const result = await cascadeDeleteReferentielEntry(id, (progress) => {
        onProgress?.(progress);
      });
      await refresh();
      return result;
    },
    [refresh],
  );

  const addUser = useCallback(
    async (payload: AddUserPayload) => {
      await usersApi.create({
        email: payload.email,
        first_name: payload.firstName,
        last_name: payload.lastName,
        role: payload.role === 'Administrateur' ? 'admin' : 'user',
      });
      await refresh();
    },
    [refresh],
  );

  const deleteUser = useCallback(
    async (id: string) => {
      await usersApi.remove(id);
      await refresh();
    },
    [refresh],
  );

  const uploadFecFile = useCallback(
    async (payload: {
      file: File;
      sirenBuId: string;
      closingDate: string;
      replace?: boolean;
    }) => {
      const created = await fecApi.upload(payload);
      await refresh();
      return created;
    },
    [refresh],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      fecFiles,
      referentielEntries,
      businessUnits,
      sirens,
      users,
      stats,
      currentUser,
      // Accessible en attendant l'intégration SSO MSAL (pas d'utilisateur courant).
      isAdministrator: currentUser ? checkIsAdministrator(currentUser.role) : true,
      loading,
      error,
      refresh,
      addReferentielEntry,
      updateReferentielEntry,
      deleteReferentielEntry,
      addUser,
      deleteUser,
      uploadFecFile,
      getBuName,
      getBuCode,
    }),
    [
      fecFiles,
      referentielEntries,
      businessUnits,
      sirens,
      users,
      stats,
      currentUser,
      loading,
      error,
      refresh,
      addReferentielEntry,
      updateReferentielEntry,
      deleteReferentielEntry,
      addUser,
      deleteUser,
      uploadFecFile,
      getBuName,
      getBuCode,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext doit être utilisé dans un AppProvider');
  }
  return context;
}
