import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UserRole } from '../core/api/account-types';
import { AuthSession } from '../core/auth/auth-session';
import { fakeAccount } from '../testing/fakes';
import { AppShell } from './app-shell';

describe('AppShell', () => {
  async function render(role: UserRole) {
    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const loading = TestBed.inject(AuthSession).ensureLoaded();
    TestBed.inject(HttpTestingController).expectOne('/api/me').flush(fakeAccount(role, 'ana.restrepo@tiendaaurora.com'));
    await loading;
    const fixture = TestBed.createComponent(AppShell);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const navLabels = (el: HTMLElement) =>
    Array.from(el.querySelectorAll('nav a')).map((a) => a.textContent?.trim());

  it('un admin ve todas las secciones, incluidas Equipo y API keys', async () => {
    const el = await render('admin');
    expect(navLabels(el)).toEqual(['Clientes', 'Tareas', 'Órdenes', 'Webhooks', 'Equipo', 'API keys']);
  });

  it('un member no ve Equipo ni API keys', async () => {
    const el = await render('member');
    expect(navLabels(el)).toEqual(['Clientes', 'Tareas', 'Órdenes', 'Webhooks']);
  });

  it('muestra la empresa y las iniciales del usuario', async () => {
    const el = await render('admin');
    expect(el.querySelector('header')?.textContent).toContain('Tienda Aurora');
    expect(el.querySelector('a[aria-label^="Mi cuenta"]')?.textContent?.trim()).toBe('AR');
  });
});
