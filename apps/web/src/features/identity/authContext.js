import { createContext, useContext } from 'react';

export const ROLES = Object.freeze({ MEMBER: 'MEMBER', ADMIN: 'ADMIN' });

export const AuthContext = createContext(null);

/**
 * @returns {{ member: { id: string, email: string, firstName?: string, lastName?: string, phone?: string|null, role: string } | null,
 *            isAdmin: boolean,
 *            signIn: (session: { token: string, member: object }) => void,
 *            signOut: () => void,
 *            updateMember: (partial: object) => void }}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}
