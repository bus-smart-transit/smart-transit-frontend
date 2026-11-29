import { describe, expect, it } from 'vitest';
import { companyName, matchCompanies } from '../companySearch';

const companies = [
  { company_id: 3, company_name: 'Mindanao Star' },
  { company_id: 1, company_name: 'Davao Metro Shuttle' },
  { company_id: 2, company_name: 'Bachelor' },
];

// 2026-11-29 (user): the Bus company search's suggestions.
describe('companySearch', () => {
  it('suggests every company by name when nothing is typed, and the matches as you type', () => {
    expect(matchCompanies(companies, '').map((c) => c.company_name)).toEqual(['Bachelor', 'Davao Metro Shuttle', 'Mindanao Star']);
    expect(matchCompanies(companies, 'sta').map((c) => c.company_id)).toEqual([3]);
    expect(matchCompanies(companies, 'BACH').map((c) => c.company_id)).toEqual([2]);
    expect(matchCompanies(companies, 'metro davao').map((c) => c.company_id)).toEqual([1]);
    expect(matchCompanies(companies, 'xyz')).toEqual([]);
  });

  it('names the chosen company', () => {
    expect(companyName(companies, '2')).toBe('Bachelor');
    expect(companyName(companies, '')).toBe('');
    expect(companyName(companies, '99')).toBe('');
  });
});
