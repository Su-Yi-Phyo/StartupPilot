import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { HealthController } from '../src/health/health.controller';
import { configureApp } from '../src/setup';

describe('Health HTTP endpoints', () => {
  let app: INestApplication;
  const database = { query: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: DataSource, useValue: database }],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });
  afterAll(async () => { await app.close(); });
  beforeEach(() => database.query.mockReset());

  it('reports liveness without querying the database', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
    expect(database.query).not.toHaveBeenCalled();
  });
  it('checks database readiness', async () => {
    database.query.mockResolvedValue([{ '?column?': 1 }]);
    await request(app.getHttpServer()).get('/api/health/ready').expect(200, { status: 'ready' });
    expect(database.query).toHaveBeenCalledWith('SELECT 1');
  });
  it('returns 503 without leaking database details', async () => {
    database.query.mockRejectedValue(new Error('secret database details'));
    const response = await request(app.getHttpServer()).get('/api/health/ready').expect(503);
    expect(response.body.message).toBe('Database unavailable.');
    expect(response.text).not.toContain('secret');
  });
  it('recovers when the database becomes available', async () => {
    database.query.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
    await request(app.getHttpServer()).get('/api/health/ready').expect(503);
    await request(app.getHttpServer()).get('/api/health/ready').expect(200);
  });
  it('publishes the health API contracts in Swagger', async () => {
    const response = await request(app.getHttpServer()).get('/swagger-json').expect(200);
    expect(response.body.paths['/api/health']).toBeDefined();
    expect(response.body.paths['/api/health/ready'].get.responses['503']).toBeDefined();
  });
});
