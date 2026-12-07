import { initialsOf } from './initials';

describe('initialsOf', () => {
  it.each([
    ['ana.restrepo@correo.com', undefined, 'AR'],
    ['luis@tienda.com', undefined, 'LU'],
    ['c-mejia2@x.co', undefined, 'CM'],
    ['Ana', 'Restrepo', 'AR'],
    ['Ángela', 'Ñúñez', 'ÁÑ'],
    ['', undefined, '?'],
  ])('%s %s → %s', (name, last, expected) => {
    expect(initialsOf(name, last)).toBe(expected);
  });
});
