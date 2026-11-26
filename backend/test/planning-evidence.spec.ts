import { NotFoundException } from '@nestjs/common';
import { PlanningEvidenceService } from '../src/idea-validation/planning-evidence.service';
describe('Shared planning evidence', () => {
 const records = { findAndCount: jest.fn() }, projects = { detail: jest.fn() };
 const service = new PlanningEvidenceService(records as any, projects as any);
 beforeEach(() => { jest.resetAllMocks(); projects.detail.mockResolvedValue({}); });
 it('checks ownership before accessing any records', async () => {
  projects.detail.mockRejectedValue(new NotFoundException());
  await expect(service.get('other', 'project')).rejects.toThrow(NotFoundException);
  expect(records.findAndCount).not.toHaveBeenCalled();
 });
 it('uses a bounded project-scoped snapshot with explicit excerpt and omitted-record indicators', async () => {
  records.findAndCount.mockResolvedValue([[{ id: 'record', sourceEvaluationId: 'source', version: 3, updatedAt: new Date(), assumptionText: 'A'.repeat(1001), testingMethod: 'M'.repeat(501), status: 'contradicted', evidenceFindings: 'F'.repeat(2001) }], 25]);
  const result = await service.get('owner', 'project');
  expect(records.findAndCount).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ projectId: 'project' }), take: 20, order: { updatedAt: 'DESC', id: 'DESC' } }));
  expect(result).toMatchObject({ total: 25, omitted: 24, records: [{ id: 'record', sourceEvaluationId: 'source', version: 3, status: 'contradicted' }] });
  expect(result.records[0].findings).toContain('[excerpt]'); expect(result.records[0].findings.length).toBeLessThan(2030);
 });
 it('returns an explicit empty context without inventing findings', async () => {
  records.findAndCount.mockResolvedValue([[], 0]); expect(await service.get('owner', 'project')).toEqual({ total: 0, omitted: 0, records: [] });
 });
});
