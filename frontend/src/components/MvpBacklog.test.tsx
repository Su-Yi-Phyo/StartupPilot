import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MvpBacklog } from './MvpBacklog';
import type { Feature } from '@/lib/mvp';
afterEach(cleanup);
HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
const feature:Feature={id:'one',projectId:'project',title:'Reservation',description:'Scope\nWhy: Test demand\nAcceptance: Can reserve',priority:'must_have',status:'in_progress',rice:{reach:0,impact:1,confidence:80,effort:1},riceScore:0,createdAt:'2026-11-26',updatedAt:'2026-11-26'};
it('shows zero as scored, preserves full descriptions and provides edit/delete actions',()=>{
 const edit=vi.fn(),remove=vi.fn();render(<MvpBacklog features={[feature]} onEdit={edit} onDelete={remove}/>);
 expect(screen.getByText('0')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Reservation'}));expect(screen.getByText(/Acceptance: Can reserve/)).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Close'}));
 fireEvent.click(screen.getByRole('button',{name:'Edit Reservation'}));expect(edit).toHaveBeenCalledWith(feature);
 fireEvent.click(screen.getByRole('button',{name:'Delete Reservation'}));expect(remove).toHaveBeenCalledWith(feature);
});
it('marks missing estimates as unscored without inventing a score',()=>{
 render(<MvpBacklog features={[{...feature,rice:null,riceScore:null}]} prioritization onEdit={vi.fn()} onDelete={vi.fn()}/>);
 expect(screen.getByText('Unscored')).toBeInTheDocument();expect(screen.getAllByText('—')).toHaveLength(4);
});

it('filters and sorts saved features and opens complete details',()=>{
 const second={...feature,id:'two',title:'Pickup',priority:'could_have' as const,status:'todo' as const,rice:null,riceScore:null};
 const status=vi.fn();render(<MvpBacklog features={[feature,second]} onEdit={vi.fn()} onDelete={vi.fn()} onStatus={status}/>);
 fireEvent.change(screen.getByLabelText('Search features'),{target:{value:'pickup'}});
 expect(screen.getByText('Showing 1 of 2 saved features')).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Reservation'})).not.toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Search features'),{target:{value:''}});
 fireEvent.change(screen.getByLabelText('Priority filter'),{target:{value:'must_have'}});
 expect(screen.getByRole('button',{name:'Reservation'})).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Status filter'),{target:{value:'done'}});
 expect(screen.getByText('No features match these filters.')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Status filter'),{target:{value:''}});
 fireEvent.change(screen.getByLabelText('Priority filter'),{target:{value:''}});
 fireEvent.change(screen.getByLabelText('Backlog sort'),{target:{value:'rice'}});
 expect(screen.getAllByRole('button').filter(b=>['Reservation','Pickup'].includes(b.textContent ?? '')).map(b=>b.textContent)).toEqual(['Reservation','Pickup']);
 fireEvent.change(screen.getByLabelText('Status for Pickup'),{target:{value:'done'}});
 expect(status).toHaveBeenCalledWith(second,'done');
});
