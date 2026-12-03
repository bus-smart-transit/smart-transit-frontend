import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CompanySearch from '../CompanySearch';

const companies = [
  { company_id: 1, company_name: 'Davao Metro Shuttle' },
  { company_id: 2, company_name: 'Bachelor' },
  { company_id: 3, company_name: 'Mindanao Star' },
];

// 2026-11-29 (user): typing suggests matching companies; choosing one narrows the trips; Clear shows all again.
describe('CompanySearch', () => {
  it('suggests as you type and chooses with a click', () => {
    const onChange = vi.fn();
    render(<CompanySearch companies={companies} value="" onChange={onChange} />);
    const box = screen.getByRole('combobox', { name: 'Bus company' });

    fireEvent.change(box, { target: { value: 'min' } });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Mindanao Star']);
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Mindanao Star' }));
    expect(onChange).toHaveBeenCalledWith('3');
  });

  it('chooses with the keyboard, shows the chosen name, and clears', () => {
    const onChange = vi.fn();
    const { rerender } = render(<CompanySearch companies={companies} value="" onChange={onChange} />);
    const box = screen.getByRole('combobox', { name: 'Bus company' });

    fireEvent.change(box, { target: { value: 'a' } });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith('1'); // Bachelor, Davao Metro Shuttle, Mindanao Star: the second

    rerender(<CompanySearch companies={companies} value="2" onChange={onChange} />);
    expect(box).toHaveValue('Bachelor');
    fireEvent.click(screen.getByRole('button', { name: 'Clear bus company' }));
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('is not shown when there is only one company', () => {
    render(<CompanySearch companies={[companies[0]]} value="" onChange={() => {}} />);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
