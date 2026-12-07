import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { render } from '../../testing/fakes';
import { OneTimeSecret } from './one-time-secret';

describe('OneTimeSecret', () => {
  let fixture: ComponentFixture<OneTimeSecret>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(OneTimeSecret);
    fixture.componentRef.setInput('title', 'Key «Tienda»');
    fixture.componentRef.setInput('value', 'crm_secreto');
    await render();
  });

  afterEach(() => vi.unstubAllGlobals());

  const el = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...el().querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

  it('muestra el secreto en un campo de solo lectura', () => {
    const input = el().querySelector('input')!;
    expect(input.value).toBe('crm_secreto');
    expect(input.readOnly).toBe(true);
  });

  it('copia al portapapeles y lo confirma', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    button('Copiar').click();
    await render();

    expect(writeText).toHaveBeenCalledWith('crm_secreto');
    expect(button('Copiado')).toBeTruthy();
  });

  it('si no puede copiar, pide hacerlo a mano', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('sin permiso')) } });
    button('Copiar').click();
    await render();

    expect(el().querySelector('[role=alert]')?.textContent).toContain('cópialo a mano');
  });

  it('avisa cuando la persona lo cierra', () => {
    let dismissed = false;
    fixture.componentInstance.dismissed.subscribe(() => (dismissed = true));
    button('Ya lo guardé').click();
    expect(dismissed).toBe(true);
  });
});
