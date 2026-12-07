import { vi } from 'vitest';
import { readInvitationToken } from './invitation-token';

describe('readInvitationToken', () => {
  const history = () => ({ state: { navigationId: 1 }, replaceState: vi.fn() });

  it('lee el token del fragmento y lo borra de la barra de direcciones', () => {
    const h = history();
    const token = readInvitationToken({ hash: '#inv_Zk3pQ9wX2mB7tL0vR4yH8cN1', pathname: '/invitacion', search: '' }, h);

    expect(token).toBe('inv_Zk3pQ9wX2mB7tL0vR4yH8cN1');
    expect(h.replaceState).toHaveBeenCalledWith({ navigationId: 1 }, '', '/invitacion');
  });

  it.each([
    ['', 'sin fragmento'],
    ['#abc123', 'sin el prefijo inv_'],
    ['#inv_<script>', 'con caracteres que no son base64url'],
    ['#inv_x', 'demasiado corto'],
  ])('devuelve null con "%s" (%s)', (hash) => {
    expect(readInvitationToken({ hash, pathname: '/invitacion', search: '' }, history())).toBeNull();
  });

  it('borra el fragmento aunque no sea un token válido', () => {
    const h = history();
    readInvitationToken({ hash: '#basura', pathname: '/invitacion', search: '' }, h);
    expect(h.replaceState).toHaveBeenCalled();
  });
});
