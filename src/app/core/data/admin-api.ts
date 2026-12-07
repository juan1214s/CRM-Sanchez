import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ApiKey,
  CreatedApiKey,
  Invitation,
  InviteRequest,
  TeamMember,
  UpdateMemberRequest,
} from '../api/admin-types';

/**
 * Fachada de las rutas de administración: equipo (/api/users) y API keys (/api/api-keys).
 * La API exige sesión de un admin en todas y responde 403 a un member o a una API key; el guard
 * `requireAdmin` solo evita mostrar pantallas que de todos modos fallarían.
 */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  team(): Observable<TeamMember[]> {
    return this.http.get<TeamMember[]>('/api/users');
  }

  invite(request: InviteRequest): Observable<Invitation> {
    return this.http.post<Invitation>('/api/users', request);
  }

  updateMember(id: number, request: UpdateMemberRequest): Observable<TeamMember> {
    return this.http.patch<TeamMember>(`/api/users/${id}`, request);
  }

  /** Invitación nueva: sirve para reenviar una vencida o restablecer una contraseña olvidada. */
  newInvitation(id: number): Observable<Invitation> {
    return this.http.post<Invitation>(`/api/users/${id}/invitation`, null);
  }

  apiKeys(): Observable<ApiKey[]> {
    return this.http.get<ApiKey[]>('/api/api-keys');
  }

  createApiKey(name: string, readOnly: boolean): Observable<CreatedApiKey> {
    return this.http.post<CreatedApiKey>('/api/api-keys', { name, readOnly });
  }

  revokeApiKey(id: number): Observable<void> {
    return this.http.delete<void>(`/api/api-keys/${id}`);
  }
}
