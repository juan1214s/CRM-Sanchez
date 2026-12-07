import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  it('se crea con el router como único contenido', async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
  });

  it('ninguna ruta del front empieza por un prefijo que atiende la API', () => {
    const paths = collectPaths(routes);
    expect(paths.filter((p) => p.startsWith('api') || p.startsWith('auth'))).toEqual([]);
  });
});

function collectPaths(list: typeof routes, prefix = ''): string[] {
  return list.flatMap((r) => {
    const path = [prefix, r.path ?? ''].filter(Boolean).join('/');
    return [path, ...collectPaths(r.children ?? [], path)];
  });
}
