import { InternalServerErrorException, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ProjectsService } from '../src/projects/projects.service';
import { Project } from '../src/projects/project.entity';
import { UsersService } from '../src/users/users.service';

describe('Project service failures', () => {
  const repository = { create: jest.fn(), save: jest.fn(), findAndCount: jest.fn(), findOneBy: jest.fn() };
  const users = { findById: jest.fn() };
  let service: ProjectsService;
  beforeEach(() => {
    jest.resetAllMocks();
    service = new ProjectsService(repository as unknown as Repository<Project>, users as unknown as UsersService);
    users.findById.mockResolvedValue({ id: 'owner' });
    repository.create.mockImplementation(value => value);
  });
  afterEach(() => jest.restoreAllMocks());

  it('does not query projects for a missing account', async () => {
    users.findById.mockResolvedValue(null);
    await expect(service.list('missing', { page: 1, pageSize: 20 })).rejects.toBeInstanceOf(UnauthorizedException);
    expect(repository.findAndCount).not.toHaveBeenCalled();
  });
  it('filters detail lookup by owner and preserves a not-found response', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.detail('owner', 'project')).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.findOneBy).toHaveBeenCalledWith({ id: 'project', ownerId: 'owner' });
  });
  it.each(['create', 'list', 'detail'] as const)('hides unexpected %s errors and logs no submitted content', async operation => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    repository.save.mockRejectedValue(new Error('secret database detail'));
    repository.findAndCount.mockRejectedValue(new Error('secret database detail'));
    repository.findOneBy.mockRejectedValue(new Error('secret database detail'));
    const result = operation === 'create' ? service.create('owner', { title: 'Private idea', ideaDescription: 'Confidential' })
      : operation === 'list' ? service.list('owner', { page: 1, pageSize: 20 }) : service.detail('owner', 'project');
    await expect(result).rejects.toEqual(new InternalServerErrorException('Unable to process projects right now.'));
    expect(log).toHaveBeenCalledWith('Project database operation failed.');
  });
});
