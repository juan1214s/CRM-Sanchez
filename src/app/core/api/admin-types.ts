/**
 * Contratos de la API para el equipo (UserDtos.cs; docs/api/usuarios-y-sesion.md) y las
 * API keys (ApiKeyDtos.cs; docs/api/cuentas.md). Todas estas rutas exigen sesión de un admin.
 */
import { UserRole } from './account-types';

export const TEAM_LIMITS = { email: 320, apiKeyName: 100 } as const;

/** Usuario de la empresa (UserResponse). */
export interface TeamMember {
  id: number;
  email: string;
  role: UserRole;
  active: boolean;
  /** Invitado que todavía no fijó su contraseña. */
  invitationPending: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

/**
 * Invitación recién generada (InvitationResponse). El token solo aparece en esta respuesta:
 * la API guarda su hash. Dura 72 horas y sirve una vez.
 */
export interface Invitation {
  userId: number;
  email: string;
  token: string;
  expiresAt: string;
}

export interface InviteRequest {
  email: string;
  role: UserRole;
}

/** Cambios parciales: los campos que no se envían no cambian. */
export interface UpdateMemberRequest {
  role?: UserRole;
  active?: boolean;
}

/** API key sin su secreto (ApiKeyResponse). */
export interface ApiKey {
  id: number;
  name: string;
  /** Primeros caracteres de la key, para reconocerla sin mostrarla. */
  prefix: string;
  readOnly: boolean;
  revoked: boolean;
  lastUsedAt: string | null;
  createdByUserId: number | null;
  createdAt: string;
}

/** Key recién creada. `apiKey` va en claro solo en esta respuesta. */
export interface CreatedApiKey {
  id: number;
  name: string;
  prefix: string;
  readOnly: boolean;
  apiKey: string;
  createdAt: string;
}
