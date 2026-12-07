import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { UserRole } from '../../core/api/account-types';
import { Invitation, TEAM_LIMITS, TeamMember } from '../../core/api/admin-types';
import { problemMessage } from '../../core/api/problem';
import { AuthSession } from '../../core/auth/auth-session';
import { AdminApi } from '../../core/data/admin-api';
import { invitationLink } from '../../shared/invitation-link';
import { AppAlert } from '../../shared/ui/alert';
import { AppButton } from '../../shared/ui/button';
import { AppField, AppLabel } from '../../shared/ui/field';
import { OneTimeSecret } from '../../shared/ui/one-time-secret';

/** Enlace recién generado para alguien del equipo. */
interface PendingLink {
  email: string;
  url: string;
  expiresAt: string;
}

/**
 * Equipo de la empresa (solo admin): invitar, cambiar rol, desactivar o reactivar, y generar un
 * enlace nuevo (para una invitación vencida o una contraseña olvidada).
 *
 * El CRM no envía correos: el enlace se muestra una vez y el admin se lo pasa a la persona por
 * el canal que use el equipo.
 *
 * Nadie puede cambiar su propio rol ni desactivarse desde aquí: sería la forma más fácil de
 * perder el acceso de admin por un clic. La API además impide dejar la empresa sin admins (409).
 */
@Component({
  selector: 'app-team-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, ReactiveFormsModule, AppAlert, AppButton, AppField, AppLabel, OneTimeSecret],
  templateUrl: './team-page.html',
})
export class TeamPage {
  private readonly api = inject(AdminApi);
  private readonly session = inject(AuthSession);

  protected readonly team = rxResource({ stream: () => this.api.team() });
  protected readonly members = computed(() => (this.team.hasValue() ? this.team.value() : []));
  protected readonly myId = computed(() => this.session.user()?.id);

  protected readonly limits = TEAM_LIMITS;
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(TEAM_LIMITS.email)]],
    role: ['member' as UserRole],
  });
  protected readonly inviting = signal(false);
  protected readonly busyId = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly link = signal<PendingLink | null>(null);
  protected readonly confirmingReset = signal<TeamMember | null>(null);

  protected status(m: TeamMember): string {
    if (!m.active) return 'Desactivado';
    return m.invitationPending ? 'Invitación pendiente' : 'Activo';
  }

  protected async invite(): Promise<void> {
    if (this.inviting()) return;
    const v = this.form.getRawValue();
    if (this.form.controls.email.invalid) return this.error.set('Escribe un email válido.');
    this.inviting.set(true);
    this.error.set(null);
    try {
      this.show(await firstValueFrom(this.api.invite({ email: v.email.trim(), role: v.role })));
      this.form.reset();
      this.team.reload();
    } catch (error) {
      this.error.set(problemMessage(error, 'No pudimos enviar la invitación.'));
    } finally {
      this.inviting.set(false);
    }
  }

  protected changeRole(member: TeamMember, role: UserRole): Promise<void> {
    return this.update(member, () => this.api.updateMember(member.id, { role }));
  }

  protected toggleActive(member: TeamMember): Promise<void> {
    return this.update(member, () => this.api.updateMember(member.id, { active: !member.active }));
  }

  /**
   * A un invitado pendiente se le da un enlace nuevo sin más (la invitación vieja se anula, pero
   * aún no tenía contraseña). A quien ya entra, restablecer le anula la contraseña y le cierra
   * las sesiones al instante (POST /api/users/{id}/invitation): eso pide confirmación.
   */
  protected requestLink(member: TeamMember): void {
    this.error.set(null);
    if (member.invitationPending) void this.newLink(member);
    else this.confirmingReset.set(member);
  }

  protected async newLink(member: TeamMember): Promise<void> {
    this.confirmingReset.set(null);
    await this.run(member, async () => {
      this.show(await firstValueFrom(this.api.newInvitation(member.id)));
      this.team.reload();
    }, 'No pudimos generar el enlace.');
  }

  private update(member: TeamMember, call: () => ReturnType<AdminApi['updateMember']>): Promise<void> {
    return this.run(member, async () => {
      const updated = await firstValueFrom(call());
      this.team.update((list) => list?.map((m) => (m.id === updated.id ? updated : m)));
    }, 'No pudimos guardar el cambio.');
  }

  private async run(member: TeamMember, work: () => Promise<void>, fallback: string): Promise<void> {
    if (this.busyId() !== null) return;
    this.busyId.set(member.id);
    this.error.set(null);
    try {
      await work();
    } catch (error) {
      this.error.set(problemMessage(error, fallback));
      // Un 409 (último admin) deja el control en el valor de antes: se vuelve a pedir la lista.
      this.team.reload();
    } finally {
      this.busyId.set(null);
    }
  }

  private show(invitation: Invitation): void {
    this.link.set({
      email: invitation.email,
      url: invitationLink(window.location.origin, invitation.token),
      expiresAt: invitation.expiresAt,
    });
  }
}
