import { TestBed } from '@angular/core/testing';
import { NonNullableFormBuilder } from '@angular/forms';
import { toTracking, trackingPair, trackingProblem } from './tracking-pairs';

describe('tracking-pairs', () => {
  const fb = () => TestBed.inject(NonNullableFormBuilder);
  const pairs = (...items: [string, string][]) => fb().array(items.map(([k, v]) => trackingPair(fb(), k, v)));

  it('arma el objeto, recorta y salta filas vacías', () => {
    expect(toTracking(pairs([' utm_source ', ' ig '], ['', '']))).toEqual({ utm_source: 'ig' });
  });

  it('exige clave y valor en cada par', () => {
    expect(trackingProblem(pairs(['utm_source', '']))).toContain('clave y valor');
  });

  it('rechaza claves repetidas', () => {
    expect(trackingProblem(pairs(['a', '1'], [' a', '2']))).toContain('repetidas');
  });

  it('rechaza más de 20 pares', () => {
    const many = Array.from({ length: 21 }, (_, i) => [`k${i}`, 'v'] as [string, string]);
    expect(trackingProblem(pairs(...many))).toContain('20');
  });

  it('rechaza claves demasiado largas', () => {
    expect(trackingProblem(pairs(['k'.repeat(51), 'v']))).toContain('50');
  });

  it('acepta un conjunto válido', () => {
    expect(trackingProblem(pairs(['utm_source', 'ig'], ['utm_medium', 'social']))).toBeNull();
  });
});
