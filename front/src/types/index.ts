export type UserRole = 'Administrateur' | 'Utilisateur';

export interface ReferentielEntry {
  id: string;
  siren: string;
  buId: string;
}

export interface FecFile {
  id: string;
  siren: string;
  fileName: string;
  closingDate: string;
  buId: string;
  addedAt: string;
}

export interface BusinessUnit {
  id: string;
  code: string;
  name: string;
}

export interface Siren {
  id: string;
  siren: string;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  role: UserRole;
}
