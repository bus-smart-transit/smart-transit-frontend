import { useId, useState } from 'react';
import { Building2, X } from 'lucide-react';
import { companyName, matchCompanies } from '../../../utils/companySearch';

/**
 * 2026-11-29 (user): "Bus company" search with suggestions as you type. Choosing a company narrows the trips to its
 * buses; Clear shows every company again. A combobox: arrow keys move through the suggestions, Enter chooses, Escape
 * closes. `value` is the chosen company id ('' for all); `onChange(companyId)`.
 */
export default function CompanySearch({ companies = [], value = '', onChange, className = '' }) {
  const id = useId();
  const listId = `${id}-list`;
  const chosenName = companyName(companies, value);
  const [text, setText] = useState(null); // null: show the chosen name
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const shown = text ?? chosenName;
  const options = matchCompanies(companies, text ?? '');

  if (!Array.isArray(companies) || companies.length < 2) return null; // nothing to choose between

  const choose = (company) => {
    onChange(company ? String(company.company_id) : '');
    setText(null);
    setOpen(false);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, options.length - 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (event.key === 'Enter' && open && options[active]) { event.preventDefault(); choose(options[active]); }
    else if (event.key === 'Escape') { setOpen(false); setText(null); }
  };

  return (
    <div className={`relative w-full max-w-sm ${className}`} data-testid="company-search">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Bus company</label>
      <div className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-300 focus-within:ring-2 focus-within:ring-teal-500">
        <Building2 size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${listId}-${options[active].company_id}` : undefined}
          autoComplete="off"
          placeholder="All companies"
          value={shown}
          onChange={(event) => { setText(event.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => { setOpen(false); setText(null); }, 150)}
          onKeyDown={onKeyDown}
          className="min-h-11 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
        {value && (
          <button type="button" onClick={() => choose(null)} aria-label="Clear bus company" className="rounded-full p-1 text-slate-500 hover:bg-slate-100">
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {open && (
        <ul id={listId} role="listbox" aria-label="Bus companies" className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-slate-200">
          {options.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No company matches.</li>}
          {options.map((company, index) => (
            <li
              key={company.company_id}
              id={`${listId}-${company.company_id}`}
              role="option"
              aria-selected={String(company.company_id) === String(value)}
              onMouseDown={(event) => { event.preventDefault(); choose(company); }}
              onMouseEnter={() => setActive(index)}
              className={`cursor-pointer px-3 py-2 text-sm ${index === active ? 'bg-teal-50 text-navy-950' : 'text-slate-700'}`}
            >
              {company.company_name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
