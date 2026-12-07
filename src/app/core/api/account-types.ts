/**
 * Contratos de la API para la sesión y la cuenta.
 * Copian los DTO del backend (Crm.Application, AccountDtos.cs y UserDtos.cs); si allá cambia
 * un campo, cambia aquí. La documentación de cada ruta está en docs/api del repositorio de la API.
 */

/** admin gestiona el equipo y las API keys; member trabaja con clientes, tareas y órdenes. */
export type UserRole = 'admin' | 'member';

/** Usuario de la sesión (CurrentUserResponse). */
export interface CurrentUser {
  id: number;
  email: string;
  role: UserRole;
}

/**
 * Empresa y usuario de la sesión (CurrentAccountResponse). Es lo que responden
 * GET /api/me, POST /auth/login y POST /auth/accept-invitation.
 */
export interface CurrentAccount {
  accountId: number;
  name: string;
  /** Código ISO 4217, por ejemplo "COP". Todos los montos de la empresa están en esta moneda. */
  currency: string;
  /** Null solo cuando la petición llega con API key; con sesión siempre viene. */
  user: CurrentUser | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AcceptInvitationRequest {
  token: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}
