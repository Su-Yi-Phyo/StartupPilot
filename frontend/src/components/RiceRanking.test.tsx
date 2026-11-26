import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import RiceRanking from './RiceRanking';
import type {Feature} from '@/lib/mvp';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('ranks authoritative saved scores and retains zero while excluding unscored features',()=>{
 vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}});
 const base={projectId:'p',description:null,priority:'must_have',status:'todo',createdAt:'2026-11-26',updatedAt:'2026-11-26',rice:{reach:1,impact:1,confidence:100,effort:1}} as Feature;
 render(<RiceRanking features={[{...base,id:'zero',title:'Zero',riceScore:0},{...base,id:'high',title:'Higher',riceScore:99},{...base,id:'none',title:'Unscored',rice:null,riceScore:null}]}/>);
 expect(within(screen.getByRole('list')).getAllByRole('listitem').map(item=>item.textContent)).toEqual(['Higher: 99','Zero: 0']);
 expect(screen.getByText(/1 unscored features are excluded/)).toBeInTheDocument();
});
