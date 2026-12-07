import { invitationLink } from '../../shared/invitation-link';
import { webhookUrlProblem } from './webhook-url';

describe('webhookUrlProblem', () => {
  it('acepta una URL https completa', () => {
    expect(webhookUrlProblem(' https://tienda.com/webhooks/crm?x=1 ')).toBeNull();
  });

  it('rechaza vacía, relativa, http, con credenciales o demasiado larga', () => {
    expect(webhookUrlProblem('')).toContain('Escribe');
    expect(webhookUrlProblem('/webhooks')).toContain('completa');
    expect(webhookUrlProblem('http://tienda.com/hook')).toContain('https');
    expect(webhookUrlProblem('javascript:alert(1)')).toContain('https');
    expect(webhookUrlProblem('https://user:clave@tienda.com/hook')).toContain('usuario ni contraseña');
    expect(webhookUrlProblem(`https://tienda.com/${'a'.repeat(2000)}`)).toContain('2000');
  });
});

describe('invitationLink', () => {
  it('pone el token en el fragmento, que no llega al servidor', () => {
    expect(invitationLink('https://crm.ejemplo.com', 'inv_abc-123')).toBe('https://crm.ejemplo.com/invitacion#inv_abc-123');
  });

  it('codifica caracteres que romperían el enlace', () => {
    expect(invitationLink('https://crm.ejemplo.com', 'inv_a#b c')).toBe('https://crm.ejemplo.com/invitacion#inv_a%23b%20c');
  });
});
