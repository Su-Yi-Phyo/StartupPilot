import {useState} from 'react';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import {RiceEditor,ricePreview,validRice} from './RiceEditor';
import type {Rice} from '@/lib/mvp';
afterEach(cleanup);
const base: Rice={reach:100,impact:2,confidence:80,effort:2};
it('uses backend rounding and validates boundaries without dividing by zero',()=>{
 expect(ricePreview(base)).toBe(80);
 expect(ricePreview({...base,reach:1,impact:1,confidence:100,effort:3})).toBe(0.33);
 expect(ricePreview({...base,confidence:0})).toBe(0);
 for(const invalid of [{effort:0},{effort:0.001},{effort:10001},{confidence:101},{confidence:1.001},{reach:1.5},{reach:NaN},{reach:1000000001},{impact:4}]) {
  expect(validRice({...base,...invalid})).toBe(false);expect(ricePreview({...base,...invalid})).toBeNull();
 }
 expect(validRice({...base,reach:0,confidence:100,effort:0.01})).toBe(true);
});
it('updates the unsaved preview and hides invalid or disabled scores',()=>{
 function Editor(){const [value,setValue]=useState<Rice|null>(base);return <RiceEditor value={value} onChange={setValue}/>;}
 render(<Editor/>);
 expect(screen.getByLabelText('RICE score preview')).toHaveTextContent('80');
 fireEvent.change(screen.getByLabelText('Effort · person-months'),{target:{value:'4'}});
 expect(screen.getByLabelText('RICE score preview')).toHaveTextContent('40');
 fireEvent.change(screen.getByLabelText('Effort · person-months'),{target:{value:'0'}});
 expect(screen.queryByLabelText('RICE score preview')).not.toBeInTheDocument();
 expect(screen.getByLabelText('Effort · person-months')).toHaveAttribute('aria-invalid','true');
 fireEvent.change(screen.getByLabelText('Effort · person-months'),{target:{value:''}});
 expect(screen.queryByLabelText('RICE score preview')).not.toBeInTheDocument();
 fireEvent.click(screen.getByLabelText('Use RICE prioritization'));
 expect(screen.queryByText('Unsaved score preview')).not.toBeInTheDocument();
});
