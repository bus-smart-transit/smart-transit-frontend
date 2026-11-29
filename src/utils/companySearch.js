/**
 * 2026-11-29 (user): the passenger's Bus company search. `companies` is [{ company_id, company_name }] from the server.
 */

/** The companies whose name contains every typed word (any case), by name; all of them when nothing is typed. */
export function matchCompanies(companies, text) {
  const list = Array.isArray(companies) ? companies : [];
  const words = String(text ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return list
    .filter((c) => words.every((w) => String(c?.company_name ?? '').toLowerCase().includes(w)))
    .sort((a, b) => String(a.company_name).localeCompare(String(b.company_name)));
}

/** The name of the chosen company, or '' when none (or it is not in the list). */
export function companyName(companies, companyId) {
  if (!companyId) return '';
  const found = (Array.isArray(companies) ? companies : []).find((c) => String(c.company_id) === String(companyId));
  return found?.company_name ?? '';
}
