import { expect, it, vi } from 'vitest';
import { allFeatures, type Feature } from './mvp';
const item=(id:string)=>({id,priority:'must_have',status:'todo'}) as Feature;
it('loads every existing API page before exposing metrics',async()=>{
 const load=vi.fn().mockResolvedValueOnce({items:[item('a')],total:2,pageSize:1}).mockResolvedValueOnce({items:[item('b')],total:2,pageSize:1});
 expect((await allFeatures('token','project',undefined,'rice',load)).map(f=>f.id)).toEqual(['a','b']);
 expect(load).toHaveBeenLastCalledWith('token','project',2,undefined,'rice');
});
it('does not present partial or duplicate records as complete counts',async()=>{
 const load=vi.fn().mockResolvedValueOnce({items:[item('a')],total:2,pageSize:1}).mockResolvedValueOnce({items:[item('a')],total:2,pageSize:1});
 await expect(allFeatures('token','project',undefined,'created',load)).rejects.toThrow('backlog changed');
});
