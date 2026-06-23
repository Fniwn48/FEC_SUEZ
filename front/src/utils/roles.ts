import type { UserRole } from '../types';

export const USER_ROLES: UserRole[] = ['Administrateur', 'Utilisateur'];

export function isAdministrator(role: UserRole): boolean {
  return role === 'Administrateur';
}
