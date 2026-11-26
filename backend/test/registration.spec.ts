import { EmailService } from '../src/users/email.service';
import { RoadmapPlanClient } from '../src/roadmap/roadmap-plan.client';
import { roadmapPlanFixture } from './roadmap-plan.fixture';
import { MvpPlanClient } from '../src/mvp/mvp-plan.client';
import { mvpPlanFixture } from './mvp-plan.fixture';
import { OverviewModule } from '../src/project-overview/overview.module';
import { CanvasGenerationClient } from '../src/business-model/canvas-generation.client';
import { HttpException, INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { databaseOptions } from '../src/database/options';
import { validateEnvironment } from '../src/database/environment';
import { configureApp } from '../src/setup';
import { User } from '../src/users/user.entity';
import { UsersModule } from '../src/users/users.module';
import { AuthModule } from '../src/auth/auth.module';
import { PasswordService } from '../src/users/password.service';
import { ProjectsModule } from '../src/projects/projects.module';
import { Project } from '../src/projects/project.entity';
import { IdeaValidationModule } from '../src/idea-validation/idea-validation.module';
import { EvaluationClient } from '../src/idea-validation/evaluation.client';
import { ProjectValidation } from '../src/idea-validation/project-validation.entity';
import { evaluationFixture } from './evaluation.fixture';
import { MvpModule } from '../src/mvp/mvp.module';
import { RoadmapModule } from '../src/roadmap/roadmap.module';
import { CanvasModule } from '../src/business-model/canvas.module';
import { BusinessModelCanvas } from '../src/business-model/canvas.entity';

jest.setTimeout(20000);

describe('Registration and authentication with PostgreSQL', () => {
  let app: INestApplication | undefined;
  const emailSender = { required: jest.fn(() => false), ready: jest.fn(() => true), ensureConfigured: jest.fn(), verification: jest.fn() };
  let database: DataSource;
  let maintenance: DataSource;
  let created = false;
  const testDatabase = `startuppilot_test_${randomUUID().replace(/-/g, '')}`;
  const valid = () => ({ name: 'Alex', email: `${randomUUID()}@example.com`, password: 'a-long-secure-password' });
  const loginAccount = valid();
  const testSecret = 'isolated-auth-test-secret-'.repeat(3);
  let loginUserId: string;
  const roadmapAi = { ensureConfigured: jest.fn(), generate: jest.fn() };
  const mvpAi = { ensureConfigured: jest.fn(), generate: jest.fn() };
  const gemini = { ensureConfigured: jest.fn(), evaluate: jest.fn(), generateCanvas: jest.fn() };

  beforeAll(async () => {
    config({ path: '../.env', quiet: true });
    const options = databaseOptions(new ConfigService(validateEnvironment(process.env)));
    maintenance = await new DataSource({ ...options, database: 'postgres' }).initialize();
    await maintenance.query(`CREATE DATABASE "${testDatabase}"`);
    created = true;
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ JWT_SECRET: testSecret, EMAIL_VERIFICATION_REQUIRED: false, AUTH_RATE_LIMIT_ENABLED: false })] }),
        TypeOrmModule.forRoot({ ...options, database: testDatabase }), UsersModule, AuthModule, ProjectsModule, IdeaValidationModule, MvpModule, RoadmapModule, CanvasModule, OverviewModule,
      ],
    }).overrideProvider(EvaluationClient).useValue(gemini).overrideProvider(CanvasGenerationClient).useValue(gemini).overrideProvider(MvpPlanClient).useValue(mvpAi).overrideProvider(RoadmapPlanClient).useValue(roadmapAi).overrideProvider(EmailService).useValue(emailSender).compile();
    app = module.createNestApplication();
    configureApp(app);
    database = app.get(DataSource);
    await database.runMigrations();
    await app.init();
    const registered = await request(app.getHttpServer()).post('/api/auth/register').send(loginAccount).expect(201);
    loginUserId = registered.body.id;
  }, 30000);

  afterAll(async () => {
    await app?.close();
    if (maintenance?.isInitialized) {
      if (created && /^startuppilot_test_[a-f0-9]{32}$/.test(testDatabase)) {
        await maintenance.query(`DROP DATABASE "${testDatabase}" WITH (FORCE)`);
      }
      await maintenance.destroy();
    }
  }, 15000);


  async function seedEvidence(projectId: string) {
    const sourceId = randomUUID(), recordId = randomUUID();
    await database.getRepository(ProjectValidation).save({ id: sourceId, projectId, submittedBrief: { title: 'Research context', ideaDescription: 'An idea' }, result: evaluationFixture(), overallScore: 50, model: 'fixture', promptVersion: 'test', schemaVersion: '2', processingAcknowledgedAt: new Date() });
    await database.query(`INSERT INTO assumption_validations(id,project_id,source_evaluation_id,source_assumption_index,assumption_text,testing_method,status,evidence_findings) VALUES($1,$2,$3,0,'Vendors accept subscriptions','Interview five vendors','contradicted','Four vendors rejected a monthly fee')`, [recordId, projectId, sourceId]);
    return recordId;
  }

  it('registers, normalizes fields, persists a hash, and hides credentials', async () => {
    const input = valid();
    const response = await request(app!.getHttpServer()).post('/api/auth/register')
      .send({ ...input, name: '  Alex  ', email: `  ${input.email.toUpperCase()}  ` }).expect(201);
    expect(Object.keys(response.body).sort()).toEqual(['createdAt', 'email', 'id', 'name']);
    expect(response.body).toMatchObject({ name: 'Alex', email: input.email });
    expect(response.body.id).toMatch(/^[a-f0-9-]{36}$/);
    expect(Number.isNaN(Date.parse(response.body.createdAt))).toBe(false);
    const [stored] = await database.query('SELECT * FROM users WHERE id = $1', [response.body.id]);
    expect(stored.password_hash).toMatch(/^scrypt\$131072\$8\$1\$/);
    expect(stored.password_hash).not.toContain(input.password);
    const fetched = await database.getRepository(User).findOneByOrFail({ id: response.body.id });
    expect(fetched.passwordHash).toBeUndefined();
  });

  it('rejects duplicate emails regardless of case and surrounding spaces', async () => {
    const input = valid();
    await request(app!.getHttpServer()).post('/api/auth/register').send(input).expect(201);
    await request(app!.getHttpServer()).post('/api/auth/register')
      .send({ ...input, email: ` ${input.email.toUpperCase()} ` }).expect(409);
    expect(await database.getRepository(User).countBy({ email: input.email })).toBe(1);
  });

  it('allows only one of two concurrent registrations for the same email', async () => {
    const input = valid();
    const responses = await Promise.all([
      request(app!.getHttpServer()).post('/api/auth/register').send(input),
      request(app!.getHttpServer()).post('/api/auth/register').send(input),
    ]);
    expect(responses.map(response => response.status).sort()).toEqual([201, 409]);
    expect(await database.getRepository(User).countBy({ email: input.email })).toBe(1);
  }, 15000);

  it.each([
    { name: '' }, { name: '   ' }, { name: 'x'.repeat(101) }, { name: null },
    { email: 'invalid' }, { email: null }, { email: `${'x'.repeat(250)}@example.com` },
    { password: 'x'.repeat(11) }, { password: 'x'.repeat(129) }, { password: null },
    { password: 123456789012345 }, { name: { value: 'Alex' } }, { extra: 'unapproved field' },
  ])('rejects invalid input without saving a user: %j', async invalid => {
    const before = await database.getRepository(User).count();
    await request(app!.getHttpServer()).post('/api/auth/register').send({ ...valid(), ...invalid }).expect(400);
    expect(await database.getRepository(User).count()).toBe(before);
  });

  it('rejects missing fields', async () => {
    await request(app!.getHttpServer()).post('/api/auth/register').send({}).expect(400);
  });

  it.each([12, 128])('accepts a password with %i characters', async length => {
    await request(app!.getHttpServer()).post('/api/auth/register')
      .send({ ...valid(), password: 'x'.repeat(length) }).expect(201);
  });

  it.each(['  a password with spaces  ', 'password\twith123', 'password\nwith123', 'password\u00a0with123'])(
    'rejects whitespace in new passwords: %j', async password => {
    await request(app!.getHttpServer()).post('/api/auth/register')
      .send({ ...valid(), password }).expect(400);
  });

  it('accepts a 12-character password with numbers and special characters and can log in', async () => {
    const account = { ...valid(), password: 'Password12!@' };
    await request(app!.getHttpServer()).post('/api/auth/register').send(account).expect(201);
    await request(app!.getHttpServer()).post('/api/auth/login')
      .send({ email: account.email, password: account.password }).expect(200);
  });

  it('still authenticates an existing account whose password contains spaces', async () => {
    const password = '  legacy password with spaces  ';
    const email = `${randomUUID()}@example.com`;
    await database.getRepository(User).save({ id: randomUUID(), name: 'Legacy account', email, emailVerifiedAt: new Date(),
      passwordHash: await app!.get(PasswordService).hash(password) });
    await request(app!.getHttpServer()).post('/api/auth/login').send({ email, password }).expect(200);
  });

  it('documents the request and public response in Swagger', async () => {
    const response = await request(app!.getHttpServer()).get('/swagger-json').expect(200);
    const contract = response.body.paths['/api/auth/register'].post;
    expect(Object.keys(contract.responses)).toEqual(expect.arrayContaining(['201', '400', '409']));
    expect(response.body.components.schemas.RegisteredUserDto.properties.passwordHash).toBeUndefined();
  });

  it('keeps the entity metadata consistent with the migrated database', async () => {
    const changes = await database.driver.createSchemaBuilder().log();
    expect(changes.upQueries.map(query => query.query)).toEqual([]);
  });

  it('logs in with a normalized email and accesses the protected current user', async () => {
    const response = await request(app!.getHttpServer()).post('/api/auth/login')
      .send({ email: ` ${loginAccount.email.toUpperCase()} `, password: loginAccount.password }).expect(200);
    expect(response.body.tokenType).toBe('Bearer');
    expect(response.body.expiresIn).toBe(3600);
    expect(Object.keys(response.body.user).sort()).toEqual(['createdAt', 'email', 'id', 'name']);
    expect(response.body.user.id).toBe(loginUserId);
    const payload = await app!.get(JwtService).verifyAsync(response.body.accessToken);
    expect(payload.sub).toBe(loginUserId);
    expect(payload.exp - payload.iat).toBe(3600);
    expect(payload.email).toBeUndefined();
    const current = await request(app!.getHttpServer()).get('/api/auth/me')
      .set('Authorization', `Bearer ${response.body.accessToken}`).expect(200);
    expect(current.body).toEqual(response.body.user);
  });

  it('returns the same generic 401 for an unknown email and an incorrect password', async () => {
    const wrong = await request(app!.getHttpServer()).post('/api/auth/login')
      .send({ email: loginAccount.email, password: 'incorrect-password-value' }).expect(401);
    const unknown = await request(app!.getHttpServer()).post('/api/auth/login')
      .send({ email: `${randomUUID()}@example.com`, password: loginAccount.password }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.message).toBe('Invalid email or password.');
  });

  it.each([
    {}, { email: 'invalid', password: 'a-long-secure-password' },
    { email: 'alex@example.com', password: 'short' },
    { email: 'alex@example.com', password: 'x'.repeat(129) },
    { email: null, password: null },
    { email: 'alex@example.com', password: 'a-long-secure-password', role: 'admin' },
  ])('rejects invalid login fields: %j', async input => {
    await request(app!.getHttpServer()).post('/api/auth/login').send(input).expect(400);
  });

  it.each([undefined, '', 'Basic abc', 'Bearer invalid', 'Bearer a b'])('rejects a missing or malformed authorization header', async header => {
    const http = request(app!.getHttpServer()).get('/api/auth/me');
    if (header !== undefined) http.set('Authorization', header);
    await http.expect(401);
  });

  it.each(['expired', 'wrong-signature', 'wrong-issuer', 'wrong-audience', 'wrong-algorithm', 'invalid-subject', 'missing-expiry', 'tampered', 'unknown-user'])(
    'rejects a %s token', async kind => {
      const jwt = app!.get(JwtService);
      let token: string;
      switch (kind) {
        case 'expired': token = await jwt.signAsync({ sub: loginUserId }, { expiresIn: -1 }); break;
        case 'wrong-signature': token = await jwt.signAsync({ sub: loginUserId }, { secret: 'different-secret'.repeat(4) }); break;
        case 'wrong-issuer': token = await jwt.signAsync({ sub: loginUserId }, { issuer: 'wrong' }); break;
        case 'wrong-audience': token = await jwt.signAsync({ sub: loginUserId }, { audience: 'wrong' }); break;
        case 'wrong-algorithm': token = await jwt.signAsync({ sub: loginUserId }, { algorithm: 'HS384' }); break;
        case 'invalid-subject': token = await jwt.signAsync({ sub: 'not-a-uuid' }); break;
        case 'missing-expiry': token = await new JwtService({ secret: testSecret }).signAsync(
          { sub: loginUserId }, { issuer: 'startuppilot', audience: 'startuppilot-api' }); break;
        case 'unknown-user': token = await jwt.signAsync({ sub: randomUUID() }); break;
        default: {
          const parts = (await jwt.signAsync({ sub: loginUserId })).split('.');
          parts[1] = Buffer.from(JSON.stringify({ sub: randomUUID(), exp: 9999999999 })).toString('base64url');
          token = parts.join('.');
        }
      }
      await request(app!.getHttpServer()).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
    });

  it('documents bearer authentication for the current-user endpoint only', async () => {
    const response = await request(app!.getHttpServer()).get('/swagger-json').expect(200);
    expect(response.body.components.securitySchemes.bearer.scheme).toBe('bearer');
    expect(response.body.paths['/api/auth/me'].get.security).toEqual([{ bearer: [] }]);
    expect(response.body.paths['/api/auth/login'].post.security).toBeUndefined();
  });

  describe('Profile and password management', () => {
    it('updates only the signed-in user name and keeps email read-only', async () => {
      const account = valid();
      const registered = await request(app!.getHttpServer()).post('/api/auth/register').send(account).expect(201);
      const header = `Bearer ${app!.get(JwtService).sign({ sub: registered.body.id })}`;
      await request(app!.getHttpServer()).patch('/api/auth/me').send({ name: 'Updated' }).expect(401);
      for (const body of [{}, { name: null }, { name: ' ' }, { name: 'x'.repeat(101) }, { name: 'Updated', email: 'changed@example.com' }, { name: 'Updated', id: loginUserId }]) {
        await request(app!.getHttpServer()).patch('/api/auth/me').set('Authorization', header).send(body).expect(400);
      }
      const updated = await request(app!.getHttpServer()).patch('/api/auth/me').set('Authorization', header).send({ name: '  Updated Name  ' }).expect(200);
      expect(updated.body).toEqual({ ...registered.body, name: 'Updated Name' });
      await request(app!.getHttpServer()).get('/api/auth/me').set('Authorization', header).expect(200, updated.body);
      expect((await database.getRepository(User).findOneByOrFail({ id: loginUserId })).name).toBe('Alex');
      const nonexistent = `Bearer ${app!.get(JwtService).sign({ sub: randomUUID() })}`;
      await request(app!.getHttpServer()).patch('/api/auth/me').set('Authorization', nonexistent).send({ name: 'Updated' }).expect(401);
    });

    it('verifies the current password, enforces the new policy, and replaces the stored hash', async () => {
      const account = valid();
      const registered = await request(app!.getHttpServer()).post('/api/auth/register').send(account).expect(201);
      const header = `Bearer ${app!.get(JwtService).sign({ sub: registered.body.id })}`;
      const path = '/api/auth/change-password';
      const newPassword = 'NewPassword12!';
      const input = { currentPassword: account.password, newPassword };
      await request(app!.getHttpServer()).post(path).send(input).expect(401);
      for (const body of [{}, { ...input, newPassword: 'short' }, { ...input, newPassword: 'contains spaces12' },
        { ...input, newPassword: 'contains\ttab12' }, { ...input, newPassword: 'x'.repeat(129) },
        { ...input, newPassword: null }, { ...input, currentPassword: null },
        { ...input, currentPassword: 'wrong-password' }, { ...input, newPassword: account.password }, { ...input, userId: loginUserId }]) {
        await request(app!.getHttpServer()).post(path).set('Authorization', header).send(body).expect(400);
      }
      await request(app!.getHttpServer()).post(path).set('Authorization', header).send(input).expect(204);
      const [stored] = await database.query('SELECT password_hash FROM users WHERE id = $1', [registered.body.id]);
      expect(stored.password_hash).toMatch(/^scrypt\$131072\$8\$1\$/);
      expect(await app!.get(PasswordService).verify(newPassword, stored.password_hash)).toBe(true);
      await request(app!.getHttpServer()).post('/api/auth/login').send({ email: account.email, password: account.password }).expect(401);
      const login = await request(app!.getHttpServer()).post('/api/auth/login').send({ email: account.email, password: newPassword }).expect(200);
      expect(login.body.user.id).toBe(registered.body.id);
      expect(login.body.user.passwordHash).toBeUndefined();
      await request(app!.getHttpServer()).get('/api/auth/me').set('Authorization', header).expect(200);
      const nonexistent = `Bearer ${app!.get(JwtService).sign({ sub: randomUUID() })}`;
      await request(app!.getHttpServer()).post(path).set('Authorization', nonexistent).send(input).expect(401);
    });

    it('documents protected profile and password endpoints', async () => {
      const response = await request(app!.getHttpServer()).get('/swagger-json').expect(200);
      expect(response.body.paths['/api/auth/me'].patch.security).toEqual([{ bearer: [] }]);
      expect(response.body.paths['/api/auth/change-password'].post.security).toEqual([{ bearer: [] }]);
      expect(response.body.paths['/api/auth/change-password'].post.responses['204']).toBeDefined();
    });
  });

  describe('Projects', () => {
    const idea = () => ({ title: '  Campus Food Marketplace  ', ideaDescription: '  Affordable campus meals.  ' });
    const authorize = () => `Bearer ${app!.get(JwtService).sign({ sub: loginUserId })}`;

    async function anotherUser() {
      const account = await database.getRepository(User).save({ id: randomUUID(), name: 'Project test user',
        email: `${randomUUID()}@example.com`, passwordHash: 'test-fixture-not-used-for-login' });
      return { id: account.id, header: `Bearer ${app!.get(JwtService).sign({ sub: account.id })}` };
    }

    it('creates and persists trimmed project fields with the authenticated owner', async () => {
      const response = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', authorize())
        .send({ ...idea(), problemStatement: '  Meal prices  ', targetCustomers: ' Students ',
          industry: ' FoodTech ', proposedSolution: ' Discount marketplace ', innovation: ' Live surplus matching ' }).expect(201);
      expect(response.body).toMatchObject({ title: 'Campus Food Marketplace', ideaDescription: 'Affordable campus meals.',
        problemStatement: 'Meal prices', targetCustomers: 'Students', industry: 'FoodTech',
        proposedSolution: 'Discount marketplace', innovation: 'Live surplus matching' });
      expect(Object.keys(response.body).sort()).toEqual(['createdAt', 'id', 'ideaDescription', 'industry', 'innovation', 'problemStatement', 'proposedSolution', 'status', 'targetCustomers', 'title', 'updatedAt']);
      const stored = await database.getRepository(Project).findOneByOrFail({ id: response.body.id });
      expect(stored.ownerId).toBe(loginUserId);
      expect(stored.createdAt.toISOString()).toBe(response.body.createdAt);
      expect(stored).toMatchObject({ industry: 'FoodTech', proposedSolution: 'Discount marketplace', innovation: 'Live surplus matching' });
      const listed = await request(app!.getHttpServer()).get('/api/projects').set('Authorization', authorize()).expect(200);
      expect(listed.body.items.some((project: { id: string }) => project.id === stored.id)).toBe(true);
      expect(listed.body.items.find((project: { id: string }) => project.id === stored.id)).toEqual({ ...response.body, ideaScore: null, evaluationStale: false, featureCount: 0, completedFeatures: 0, progressPercent: 0 });
      await request(app!.getHttpServer()).get(`/api/projects/${stored.id}`).set('Authorization', authorize()).expect(200, response.body);
      expect(listed.body).toMatchObject({ page: 1, pageSize: 20 });
    });

    it('secures edits and deletion, validates patches, and searches before pagination', async () => {
      const owner = await anotherUser(); const other = await anotherUser();
      const created = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', owner.header).send(idea()).expect(201);
      const path = `/api/projects/${created.body.id}`;
      expect(created.body.status).toBe('draft');
      await request(app!.getHttpServer()).patch(path).send({ title: 'No auth' }).expect(401);
      await request(app!.getHttpServer()).delete(path).expect(401);
      await request(app!.getHttpServer()).patch(path).set('Authorization', other.header).send({ title: 'Not yours' }).expect(404);
      await request(app!.getHttpServer()).delete(path).set('Authorization', other.header).expect(404);
      for (const body of [{ title: null }, { title: ' ' }, { ideaDescription: null }, { status: null }, { status: 'unknown' }, { ownerId: other.id }]) {
        await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send(body).expect(400);
      }
      const edited = await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header)
        .send({ title: '  100% Meals  ', status: 'in_progress', industry: null }).expect(200);
      expect(edited.body).toMatchObject({ title: '100% Meals', status: 'in_progress', industry: null, ideaDescription: created.body.ideaDescription });
      const found = await request(app!.getHttpServer()).get('/api/projects').query({ search: '100%', status: 'in_progress', pageSize: 1 }).set('Authorization', owner.header).expect(200);
      expect(found.body.total).toBe(1);
      await request(app!.getHttpServer()).get('/api/projects?status=invalid').set('Authorization', owner.header).expect(400);
      await request(app!.getHttpServer()).delete(path).set('Authorization', owner.header).expect(204);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(404);
      await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ title: 'Restore?' }).expect(404);
      await request(app!.getHttpServer()).delete(path).set('Authorization', owner.header).expect(404);
      await request(app!.getHttpServer()).get(`${path}/validations`).set('Authorization', owner.header).expect(404);
      await request(app!.getHttpServer()).get('/api/projects').set('Authorization', owner.header).expect(200).expect(result => expect(result.body.total).toBe(0));
    });

    it('summarizes all owned projects, excluding deleted and other accounts, with recent update ordering', async () => {
      const owner = await anotherUser(); const other = await anotherUser();
      await request(app!.getHttpServer()).get('/api/projects/summary').expect(401);
      const empty = await request(app!.getHttpServer()).get('/api/projects/summary').set('Authorization', owner.header).expect(200);
      expect(empty.body).toEqual({ total: 0, draft: 0, inProgress: 0, completed: 0, recentProjects: [], evaluationHistory: [] });
      const ids: string[] = [];
      for (let index = 0; index < 18; index++) {
        const id = randomUUID(); ids.push(id);
        await database.getRepository(Project).save({ id, ownerId: owner.id, title: `Project ${index}`, ideaDescription: 'Test brief',
          status: index === 16 ? 'completed' : index === 15 ? 'in_progress' : 'draft', updatedAt: new Date(1600000000000 + index * 1000) });
      }
      await database.getRepository(Project).softDelete({ id: ids[17] });
      await database.getRepository(Project).save({ id: randomUUID(), ownerId: other.id, title: 'Private other project', ideaDescription: 'Other brief' });
      const result = await request(app!.getHttpServer()).get('/api/projects/summary').set('Authorization', owner.header).expect(200);
      expect(result.body).toMatchObject({ total: 17, draft: 15, inProgress: 1, completed: 1 });
      expect(result.body.recentProjects.map((project: { id: string }) => project.id)).toEqual([ids[16], ids[15], ids[14]]);
      expect(result.body.recentProjects[0].ownerId).toBeUndefined();
      const missing = `Bearer ${app!.get(JwtService).sign({ sub: randomUUID() })}`;
      await request(app!.getHttpServer()).get('/api/projects/summary').set('Authorization', missing).expect(401);
    });

    it('manages MVP features with project ownership, strict validation, and progress over all pages', async () => {
      const owner = await anotherUser(); const other = await anotherUser();
      const created = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', owner.header).send(idea()).expect(201);
      const second = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', owner.header).send(idea()).expect(201);
      const path = `/api/projects/${created.body.id}/features`;
      await request(app!.getHttpServer()).get(path).expect(401);
      await request(app!.getHttpServer()).post(path).send({ title: 'Private' }).expect(401);
      await request(app!.getHttpServer()).get(path).set('Authorization', other.header).expect(404);
      await request(app!.getHttpServer()).post(path).set('Authorization', other.header).send({ title: 'Private' }).expect(404);
      const empty = await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200);
      expect(empty.body).toMatchObject({ items: [], total: 0, completed: 0, progressPercent: 0 });
      for (const input of [{}, { title: ' ' }, { title: 'x'.repeat(151) }, { title: 'Test', description: 'x'.repeat(2001) }, { title: 'Test', priority: 'unknown' }, { title: 'Test', status: null }, { title: 'Test', projectId: second.body.id }]) {
        await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send(input).expect(400);
      }
      const feature = await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send({ title: '  Meal listings  ', description: '  Vendor offers  ' }).expect(201);
      expect(feature.body).toMatchObject({ projectId: created.body.id, title: 'Meal listings', description: 'Vendor offers', status: 'todo', priority: 'must_have' });
      const target = `${path}/${feature.body.id}`;
      await request(app!.getHttpServer()).patch(target).set('Authorization', other.header).send({ status: 'done' }).expect(404);
      await request(app!.getHttpServer()).delete(target).set('Authorization', other.header).expect(404);
      await request(app!.getHttpServer()).patch(`/api/projects/${second.body.id}/features/${feature.body.id}`).set('Authorization', owner.header).send({ status: 'done' }).expect(404);
      for (const input of [{ title: null }, { priority: null }, { status: 'invalid' }, { ownerId: other.id }]) await request(app!.getHttpServer()).patch(target).set('Authorization', owner.header).send(input).expect(400);
      await request(app!.getHttpServer()).patch(target).set('Authorization', owner.header).send({ status: 'done', description: null }).expect(200);
      const edited = await request(app!.getHttpServer()).patch(target).set('Authorization', owner.header).send({ priority: 'could_have' }).expect(200);
      expect(edited.body).toMatchObject({ title: 'Meal listings', description: null, status: 'done', priority: 'could_have' });
      await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send({ title: 'Reservations', status: 'done' }).expect(201);
      await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send({ title: 'Pickup', priority: 'should_have' }).expect(201);
      const page = await request(app!.getHttpServer()).get(`${path}?pageSize=1&page=2`).set('Authorization', owner.header).expect(200);
      expect(page.body).toMatchObject({ total: 3, completed: 2, progressPercent: 67, page: 2, pageSize: 1 });
      expect(page.body.items).toHaveLength(1);
      await request(app!.getHttpServer()).get(`${path}?pageSize=101`).set('Authorization', owner.header).expect(400);
      await request(app!.getHttpServer()).delete(target).set('Authorization', owner.header).expect(204);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200).expect(result => expect(result.body).toMatchObject({ total: 2, completed: 1, progressPercent: 50 }));
      await request(app!.getHttpServer()).delete(target).set('Authorization', owner.header).expect(404);
      await request(app!.getHttpServer()).delete(`/api/projects/${created.body.id}`).set('Authorization', owner.header).expect(204);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(404);
      await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send({ title: 'Deleted project' }).expect(404);
    });

    it('manages roadmap dates, assignments, ownership, and live feature progress without deleting MVP features', async () => {
      const owner = await anotherUser(); const other = await anotherUser();
      const createProject = async () => (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', owner.header).send(idea()).expect(201)).body.id;
      const projectId = await createProject(); const secondId = await createProject();
      const path = `/api/projects/${projectId}/milestones`; const featuresPath = `/api/projects/${projectId}/features`;
      const feature = (await request(app!.getHttpServer()).post(featuresPath).set('Authorization', owner.header).send({ title: 'Core feature' }).expect(201)).body;
      const outside = (await request(app!.getHttpServer()).post(`/api/projects/${secondId}/features`).set('Authorization', owner.header).send({ title: 'Other project feature' }).expect(201)).body;
      await request(app!.getHttpServer()).get(path).expect(401);
      await request(app!.getHttpServer()).get(path).set('Authorization', other.header).expect(404);
      await request(app!.getHttpServer()).post(path).set('Authorization', other.header).send({ title: 'Private milestone' }).expect(404);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200).expect(result => expect(result.body.total).toBe(0));
      for (const input of [{}, { title: ' ' }, { title: 'x'.repeat(151) }, { title: 'Test', startDate: '2026-02-30' }, { title: 'Test', startDate: '2026-12-16', targetDate: '2026-12-15' }, { title: 'Test', targetDate: '2026-02-30' }, { title: 'Test', targetDate: '2026-12-15T00:00:00Z' }, { title: 'Test', status: null }, { title: 'Test', featureIds: null }, { title: 'Test', featureIds: [feature.id, feature.id] }, { title: 'Test', featureIds: [outside.id] }, { title: 'Test', featureIds: [randomUUID()] }, { title: 'Test', ownerId: other.id }]) {
        await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send(input).expect(400);
      }
      const undated = (await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send({ title: '  First release  ', featureIds: [feature.id] }).expect(201)).body;
      expect(undated).toMatchObject({ startDate: null, title: 'First release', targetDate: null, status: 'todo', progressPercent: 0 });
      const dated = (await request(app!.getHttpServer()).post(path).set('Authorization', owner.header).send({ title: 'Prototype', targetDate: '2026-12-15', featureIds: [feature.id] }).expect(201)).body;
      const milestonePath = `${path}/${dated.id}`;
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ startDate: '2026-12-16' }).expect(400);
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ startDate: '2026-12-01' }).expect(200).expect(result=>expect(result.body).toMatchObject({startDate:'2026-12-01',targetDate:'2026-12-15'}));
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ targetDate: '2026-11-30' }).expect(400);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200).expect(result=>expect(result.body.items.find((m:{id:string})=>m.id===dated.id)).toMatchObject({startDate:'2026-12-01',targetDate:'2026-12-15'}));
      await request(app!.getHttpServer()).patch(`${path}/${undated.id}`).set('Authorization', owner.header).send({startDate:'2026-12-10',targetDate:'2026-12-20'}).expect(200);
      await request(app!.getHttpServer()).patch(`${path}/${undated.id}`).set('Authorization', owner.header).send({startDate:null,targetDate:null}).expect(200);

      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', other.header).send({ status: 'done' }).expect(404);
      await request(app!.getHttpServer()).delete(milestonePath).set('Authorization', other.header).expect(404);
      await request(app!.getHttpServer()).patch(`/api/projects/${secondId}/milestones/${dated.id}`).set('Authorization', owner.header).send({ title: 'Wrong project' }).expect(404);
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ featureIds: [outside.id] }).expect(400);
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ title: null }).expect(400);
      const page = await request(app!.getHttpServer()).get(`${path}?pageSize=1`).set('Authorization', owner.header).expect(200);
      expect(page.body.total).toBe(2); expect(page.body.items[0].id).toBe(dated.id);
      await request(app!.getHttpServer()).patch(`${featuresPath}/${feature.id}`).set('Authorization', owner.header).send({ status: 'done' }).expect(200);
      const live = await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200);
      expect(live.body.items.every((item: { progressPercent: number }) => item.progressPercent === 100)).toBe(true);
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ description: 'Updated', status: 'in_progress' }).expect(200).expect(result => expect(result.body.features).toHaveLength(1));
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ targetDate: null, featureIds: [] }).expect(200).expect(result => expect(result.body).toMatchObject({ targetDate: null, features: [], progressPercent: 0 }));
      await request(app!.getHttpServer()).delete(`${featuresPath}/${feature.id}`).set('Authorization', owner.header).expect(204);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200).expect(result => expect(result.body.items.every((item: { features: unknown[] }) => item.features.length === 0)).toBe(true));
      const retained = (await request(app!.getHttpServer()).post(featuresPath).set('Authorization', owner.header).send({ title: 'Keep this feature' }).expect(201)).body;
      await request(app!.getHttpServer()).patch(milestonePath).set('Authorization', owner.header).send({ featureIds: [retained.id] }).expect(200);
      await request(app!.getHttpServer()).delete(milestonePath).set('Authorization', owner.header).expect(204);
      await request(app!.getHttpServer()).get(featuresPath).set('Authorization', owner.header).expect(200).expect(result => expect(result.body.items.some((item: { id: string }) => item.id === retained.id)).toBe(true));
      await request(app!.getHttpServer()).delete(milestonePath).set('Authorization', owner.header).expect(404);
      await request(app!.getHttpServer()).delete(`/api/projects/${projectId}`).set('Authorization', owner.header).expect(204);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(404);
    });

    it('saves all nine canvas sections privately, preserves omitted sections, and rejects stale saves', async () => {
      const owner = await anotherUser(); const other = await anotherUser();
      const projectId = (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', owner.header).send(idea()).expect(201)).body.id;
      const path = `/api/projects/${projectId}/business-model`;
      await request(app!.getHttpServer()).get(path).expect(401);
      await request(app!.getHttpServer()).patch(path).send({ sections: {}, version: 0 }).expect(401);
      await request(app!.getHttpServer()).get(path).set('Authorization', other.header).expect(404);
      await request(app!.getHttpServer()).patch(path).set('Authorization', other.header).send({ sections: {}, version: 0 }).expect(404);
      const empty = await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200);
      expect(empty.body).toMatchObject({ projectId, version: 0, updatedAt: null });
      expect(Object.values(empty.body.sections)).toEqual(Array(9).fill(''));
      expect(await database.getRepository(BusinessModelCanvas).countBy({ projectId })).toBe(0);
      for (const body of [{}, { sections: {}, version: -1 }, { sections: {}, version: '0' }, { sections: null, version: 0 }, { sections: [], version: 0 }, { sections: { unknown: 'x' }, version: 0 }, { sections: { channels: null }, version: 0 }, { sections: { channels: {} }, version: 0 }, { sections: { channels: 'x'.repeat(3001) }, version: 0 }, { sections: {}, version: 0, ownerId: other.id }]) {
        await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send(body).expect(400);
      }
      const all = Object.fromEntries(Object.keys(empty.body.sections).map(key => [key, `  Notes for ${key}  `]));
      const saved = await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ sections: all, version: 0 }).expect(200);
      expect(saved.body.version).toBe(1); expect(saved.body.updatedAt).not.toBeNull();
      expect(saved.body.sections.channels).toBe('Notes for channels');
      await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ sections: { channels: 'Stale write' }, version: 0 }).expect(409);
      const changed = await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ sections: { channels: '  ' }, version: 1 }).expect(200);
      expect(changed.body.sections).toEqual({ ...saved.body.sections, channels: '' }); expect(changed.body.version).toBe(2);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200, changed.body);
      expect(await database.getRepository(BusinessModelCanvas).countBy({ projectId })).toBe(1);
      const writes = await Promise.all(['First concurrent note', 'Second concurrent note'].map(value => request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ sections: { valuePropositions: value }, version: 2 })));
      expect(writes.map(result => result.status).sort()).toEqual([200, 409]);
      await request(app!.getHttpServer()).delete(`/api/projects/${projectId}`).set('Authorization', owner.header).expect(204);
      await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(404);
      await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ sections: {}, version: 3 }).expect(404);
    });

    it('generates draft canvas suggestions with consent, owner isolation, and reviewed versioned application', async () => {
      const owner = await anotherUser(); const other = await anotherUser();
      const projectId = (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', owner.header).send(idea()).expect(201)).body.id;
      const path = `/api/projects/${projectId}/business-model`;
      const keys = ['customerSegments', 'valuePropositions', 'channels', 'customerRelationships', 'revenueStreams', 'keyResources', 'keyActivities', 'keyPartnerships', 'costStructure'];
      const sections = Object.fromEntries(keys.map(key => [key, `Suggested ${key}`]));
      gemini.generateCanvas.mockReset().mockResolvedValue({ model: 'test-model', result: sections });
      gemini.evaluate.mockResolvedValue({ model: 'test-model', result: evaluationFixture() });
      const evidenceId = await seedEvidence(projectId);
      const validation = await request(app!.getHttpServer()).post(`/api/projects/${projectId}/validations`).set('Authorization', owner.header).send({ acknowledgeExternalProcessing: true }).expect(201);
      await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ version: 0, sections: { channels: 'Manual notes' } }).expect(200);
      await request(app!.getHttpServer()).post(`${path}/suggestions`).send({ acknowledgeExternalProcessing: true }).expect(401);
      for (const body of [{}, { acknowledgeExternalProcessing: false }, { acknowledgeExternalProcessing: 'true' }, { acknowledgeExternalProcessing: true, prompt: 'Override instructions' }]) {
        await request(app!.getHttpServer()).post(`${path}/suggestions`).set('Authorization', owner.header).send(body).expect(400);
      }
      await request(app!.getHttpServer()).post(`${path}/suggestions`).set('Authorization', other.header).send({ acknowledgeExternalProcessing: true }).expect(404);
      expect(gemini.generateCanvas).not.toHaveBeenCalled();
      const generated = await request(app!.getHttpServer()).post(`${path}/suggestions`).set('Authorization', owner.header).send({ acknowledgeExternalProcessing: true }).expect(201);
      expect(generated.body).toMatchObject({ sections, canvasVersion: 1, validationId: validation.body.id });
      expect(generated.body.model).toBeUndefined();
      const context = gemini.generateCanvas.mock.calls[0][0];
      expect(context.assumptionEvidence.records).toEqual([expect.objectContaining({ reference: 'Evidence 1', status: 'contradicted', findings: 'Four vendors rejected a monthly fee' })]);
      expect(context.assumptionEvidence.records[0].id).toBeUndefined();
      const setup = (await request(app!.getHttpServer()).get(path + '/generation-context').set('Authorization', owner.header).expect(200)).body;
      expect(setup.assumptionEvidence.records[0].id).toBe(evidenceId);
      await request(app!.getHttpServer()).get(path + '/generation-context').set('Authorization', other.header).expect(404);
      expect(generated.body.assumptionEvidence.records[0].id).toBe(evidenceId);
      expect(context.brief.title).toBe('Campus Food Marketplace');
      expect(context.brief.ownerId).toBeUndefined(); expect(context.brief.email).toBeUndefined();
      expect(context.currentNotes.channels).toBe('Manual notes');
      expect(context.previousEvaluation.assessment).toEqual(evaluationFixture());
      const unchanged = await request(app!.getHttpServer()).get(path).set('Authorization', owner.header).expect(200);
      expect(unchanged.body.version).toBe(1); expect(unchanged.body.sections.valuePropositions).toBe('');
      await request(app!.getHttpServer()).post(`${path}/suggestions`).set('Authorization', owner.header).send({ acknowledgeExternalProcessing: true }).expect(429);
      await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ version: generated.body.canvasVersion, sections: { valuePropositions: generated.body.sections.valuePropositions } }).expect(200).expect(result => {
        expect(result.body.sections.channels).toBe('Manual notes'); expect(result.body.sections.valuePropositions).toBe('Suggested valuePropositions');
      });
      await request(app!.getHttpServer()).patch(path).set('Authorization', owner.header).send({ version: generated.body.canvasVersion, sections: { channels: 'Stale overwrite' } }).expect(409);
      const secondId = (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', owner.header).send(idea()).expect(201)).body.id;
      gemini.generateCanvas.mockResolvedValue({ model: 'test-model', result: { customerSegments: 'Incomplete' } });
      await request(app!.getHttpServer()).post(`/api/projects/${secondId}/business-model/suggestions`).set('Authorization', owner.header).send({ acknowledgeExternalProcessing: true }).expect(502);
      await request(app!.getHttpServer()).get(`/api/projects/${secondId}/business-model`).set('Authorization', owner.header).expect(200).expect(result => expect(result.body.version).toBe(0));
    });

    it('accepts maximum-length fields', async () => {
      await request(app!.getHttpServer()).post('/api/projects').set('Authorization', authorize()).send({
        title: 'x'.repeat(150), ideaDescription: 'x'.repeat(5000), problemStatement: 'x'.repeat(3000), targetCustomers: 'x'.repeat(2000),
        industry: 'x'.repeat(100), proposedSolution: 'x'.repeat(5000), innovation: 'x'.repeat(3000),
      }).expect(201);
    });

    it('stores omitted, null, and blank optional fields as null', async () => {
      for (const optional of [{}, { problemStatement: null, targetCustomers: null, industry: null, proposedSolution: null, innovation: null },
        { problemStatement: '  ', targetCustomers: ' ', industry: ' ', proposedSolution: '  ', innovation: ' ' }]) {
        const response = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', authorize())
          .send({ ...idea(), ...optional }).expect(201);
        expect(response.body.problemStatement).toBeNull();
        expect(response.body.targetCustomers).toBeNull();
        expect(response.body.industry).toBeNull();
        expect(response.body.proposedSolution).toBeNull();
        expect(response.body.innovation).toBeNull();
      }
    });

    it.each([
      {}, { title: '' }, { title: '   ' }, { title: null }, { title: 'x'.repeat(151) }, { title: 123 },
      { ideaDescription: '' }, { ideaDescription: '  ' }, { ideaDescription: null }, { ideaDescription: 'x'.repeat(5001) },
      { problemStatement: 'x'.repeat(3001) }, { targetCustomers: 'x'.repeat(2001) },
      { problemStatement: {} }, { targetCustomers: false }, { ownerId: randomUUID() }, { id: randomUUID() },
      { industry: 'x'.repeat(101) }, { proposedSolution: 'x'.repeat(5001) }, { innovation: 'x'.repeat(3001) },
      { industry: 123 }, { proposedSolution: {} }, { innovation: [] },
    ])('rejects invalid project fields or ownership injection: %j', async invalid => {
      const before = await database.getRepository(Project).count();
      const input = Object.keys(invalid).length ? { ...idea(), ...invalid } : {};
      await request(app!.getHttpServer()).post('/api/projects').set('Authorization', authorize()).send(input).expect(400);
      expect(await database.getRepository(Project).count()).toBe(before);
    });

    it('isolates both items and totals between users and returns empty pages', async () => {
      const other = await anotherUser();
      await request(app!.getHttpServer()).get('/api/projects').set('Authorization', other.header)
        .expect(200, { items: [], page: 1, pageSize: 20, total: 0 });
      const created = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', other.header).send(idea()).expect(201);
      const list = await request(app!.getHttpServer()).get('/api/projects').set('Authorization', other.header).expect(200);
      expect(list.body.total).toBe(1);
      expect(list.body.items.map((project: { id: string }) => project.id)).toEqual([created.body.id]);
      const own = await request(app!.getHttpServer()).get('/api/projects').set('Authorization', authorize()).expect(200);
      expect(own.body.items.some((project: { id: string }) => project.id === created.body.id)).toBe(false);
      await request(app!.getHttpServer()).get('/api/projects?page=2').set('Authorization', other.header)
        .expect(200, { items: [], page: 2, pageSize: 20, total: 1 });
    });

    it('paginates newest first with stable ordering for equal timestamps', async () => {
      const other = await anotherUser();
      const ids = [randomUUID(), randomUUID(), randomUUID()].sort();
      await database.getRepository(Project).save(ids.map((id, index) => ({ id, ownerId: other.id, title: `Project ${index}`,
        ideaDescription: 'Test idea', createdAt: new Date(index === 0 ? '2026-01-01' : '2026-01-02') })));
      const first = await request(app!.getHttpServer()).get('/api/projects?page=1&pageSize=2').set('Authorization', other.header).expect(200);
      const second = await request(app!.getHttpServer()).get('/api/projects?page=2&pageSize=2').set('Authorization', other.header).expect(200);
      expect(first.body).toMatchObject({ page: 1, pageSize: 2, total: 3 });
      expect(first.body.items.map((project: { id: string }) => project.id)).toEqual([ids[2], ids[1]]);
      expect(second.body.items.map((project: { id: string }) => project.id)).toEqual([ids[0]]);
      await request(app!.getHttpServer()).get('/api/projects?pageSize=100').set('Authorization', other.header).expect(200);
    });

    it.each(['page=0', 'page=-1', 'page=1.5', 'page=abc', 'page=', 'page=9007199254740991',
      'pageSize=0', 'pageSize=101', 'pageSize=1.5', 'pageSize=abc', 'pageSize=', 'ownerId=other'])('rejects invalid pagination: %s', async query => {
      await request(app!.getHttpServer()).get(`/api/projects?${query}`).set('Authorization', authorize()).expect(400);
    });

    it.each([undefined, 'Bearer invalid', 'expired', 'unknown-user'])('protects both routes against %s authentication', async kind => {
      let header = kind;
      if (kind === 'expired') header = `Bearer ${app!.get(JwtService).sign({ sub: loginUserId }, { expiresIn: -1 })}`;
      if (kind === 'unknown-user') header = `Bearer ${app!.get(JwtService).sign({ sub: randomUUID() })}`;
      const create = request(app!.getHttpServer()).post('/api/projects').send(idea());
      const list = request(app!.getHttpServer()).get('/api/projects');
      const detail = request(app!.getHttpServer()).get(`/api/projects/${randomUUID()}`);
      if (header) { create.set('Authorization', header); list.set('Authorization', header); detail.set('Authorization', header); }
      await create.expect(401);
      await list.expect(401);
      await detail.expect(401);
    });

    it('returns identical 404 responses for missing and other users’ projects', async () => {
      const other = await anotherUser();
      const created = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', other.header).send(idea()).expect(201);
      const hidden = await request(app!.getHttpServer()).get(`/api/projects/${created.body.id}`).set('Authorization', authorize()).expect(404);
      const missing = await request(app!.getHttpServer()).get(`/api/projects/${randomUUID()}`).set('Authorization', authorize()).expect(404);
      expect(hidden.body).toEqual(missing.body);
      expect(hidden.body.message).toBe('Project not found.');
      await request(app!.getHttpServer()).get(`/api/projects/${created.body.id}`).set('Authorization', other.header).expect(200, created.body);
    });

    it.each(['not-a-uuid', '123', 'null'])('rejects invalid project IDs: %s', async id => {
      await request(app!.getHttpServer()).get(`/api/projects/${id}`).set('Authorization', authorize()).expect(400);
    });

    it('prevents cascading user deletion and orphan projects', async () => {
      const other = await anotherUser();
      await request(app!.getHttpServer()).post('/api/projects').set('Authorization', other.header).send(idea()).expect(201);
      await expect(database.getRepository(User).delete(other.id)).rejects.toMatchObject({ driverError: { code: '23503' } });
      expect(await database.getRepository(Project).countBy({ ownerId: other.id })).toBe(1);
      await expect(database.getRepository(Project).save({ id: randomUUID(), ownerId: randomUUID(), title: 'Orphan', ideaDescription: 'Invalid owner' }))
        .rejects.toMatchObject({ driverError: { code: '23503' } });
    });

    it('documents both project routes as protected', async () => {
      const response = await request(app!.getHttpServer()).get('/swagger-json').expect(200);
      for (const method of ['get', 'post']) expect(response.body.paths['/api/projects'][method].security).toEqual([{ bearer: [] }]);
      expect(response.body.paths['/api/projects/{id}'].get.security).toEqual([{ bearer: [] }]);
      expect(response.body.paths['/api/projects/{id}'].get.responses['404']).toBeDefined();
      for (const field of ['industry', 'proposedSolution', 'innovation']) {
        expect(response.body.components.schemas.CreateProjectDto.properties[field].type).toBe('string');
        expect(response.body.components.schemas.ProjectDto.properties[field].nullable).toBe(true);
      }
    });

    it('documents pagination as numeric query parameters rather than object references', async () => {
      const response = await request(app!.getHttpServer()).get('/swagger-json').expect(200);
      const parameters = response.body.paths['/api/projects'].get.parameters;
      for (const [name, defaultValue] of [['page', 1], ['pageSize', 20]]) {
        const parameter = parameters.find((item: { name: string }) => item.name === name);
        expect(parameter).toMatchObject({ required: false, in: 'query', schema: { type: 'number', default: defaultValue, minimum: 1 } });
        expect(parameter.schema.$ref).toBeUndefined();
        expect(parameter.schema.allOf).toBeUndefined();
      }
    });

    describe('Saved idea validations', () => {
      beforeEach(() => {
        gemini.ensureConfigured.mockReset(); gemini.evaluate.mockReset();
        gemini.evaluate.mockResolvedValue({ model: 'test-provider-model', result: evaluationFixture() });
      });
      async function project() {
        const created = await request(app!.getHttpServer()).post('/api/projects').set('Authorization', authorize())
          .send({ ...idea(), industry: 'Education', proposedSolution: 'Test solution', innovation: 'Test innovation' }).expect(201);
        return created.body.id as string;
      }
      const acknowledgement = { acknowledgeExternalProcessing: true };

      it('saves a validated assessment, computes its score, and preserves the brief snapshot', async () => {
        const id = await project();
        const evaluated = await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`)
          .set('Authorization', authorize()).send(acknowledgement).expect(201);
        expect(evaluated.body).toMatchObject({ projectId: id, overallScore: 50, model: 'test-provider-model', promptVersion: 'idea-validation-v2',
          schemaVersion: '2', isAiGenerated: true, externallyVerified: false, result: evaluationFixture() });
        expect(gemini.evaluate).toHaveBeenCalledWith({ title: 'Campus Food Marketplace', ideaDescription: 'Affordable campus meals.',
          industry: 'Education', problemStatement: null, targetCustomers: null, proposedSolution: 'Test solution', innovation: 'Test innovation' });
        expect(evaluated.body.submittedBrief.id).toBeUndefined();
        expect(evaluated.body.submittedBrief.email).toBeUndefined();
        expect(Number.isNaN(Date.parse(evaluated.body.processingAcknowledgedAt))).toBe(false);
        const stored = await database.getRepository(ProjectValidation).findOneByOrFail({ id: evaluated.body.id });
        expect(stored.result).toEqual(evaluationFixture());
        expect(stored.overallScore).toBe(50);
        const listed = await request(app!.getHttpServer()).get(`/api/projects/${id}/validations`).set('Authorization', authorize()).expect(200);
        expect(listed.body).toEqual({ items: [evaluated.body], page: 1, pageSize: 20, total: 1 });
        await database.getRepository(Project).update(id, { title: 'Changed after evaluation' });
        const previous = await request(app!.getHttpServer()).get(`/api/projects/${id}/validations`).set('Authorization', authorize()).expect(200);
        expect(previous.body.items[0].submittedBrief.title).toBe('Campus Food Marketplace');
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).expect(429);
        expect(gemini.evaluate).toHaveBeenCalledTimes(1);
      });

      it('requires explicit boolean acknowledgement and rejects extra fields before any provider call', async () => {
        const id = await project();
        for (const input of [{}, { acknowledgeExternalProcessing: false }, { acknowledgeExternalProcessing: 'true' }, { ...acknowledgement, model: 'other' }]) {
          await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(input).expect(400);
        }
        expect(gemini.evaluate).not.toHaveBeenCalled();
        expect(await database.getRepository(ProjectValidation).countBy({ projectId: id })).toBe(0);
      });

      it('isolates evaluation generation and saved results by project owner', async () => {
        const id = await project(); const other = await anotherUser();
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', other.header).send(acknowledgement).expect(404);
        await request(app!.getHttpServer()).get(`/api/projects/${id}/validations`).set('Authorization', other.header).expect(404);
        await request(app!.getHttpServer()).get(`/api/projects/${randomUUID()}/validations`).set('Authorization', authorize()).expect(404);
        expect(gemini.evaluate).not.toHaveBeenCalled();
      });

      it('protects both endpoints and validates IDs and pagination', async () => {
        const id = await project();
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).send(acknowledgement).expect(401);
        await request(app!.getHttpServer()).get(`/api/projects/${id}/validations`).expect(401);
        await request(app!.getHttpServer()).get('/api/projects/not-a-uuid/validations').set('Authorization', authorize()).expect(400);
        await request(app!.getHttpServer()).get(`/api/projects/${id}/validations?pageSize=101`).set('Authorization', authorize()).expect(400);
        await request(app!.getHttpServer()).get(`/api/projects/${id}/validations`).set('Authorization', authorize())
          .expect(200, { items: [], page: 1, pageSize: 20, total: 0 });
        expect(gemini.evaluate).not.toHaveBeenCalled();
      });

      it.each([429, 502, 503, 504])('saves nothing on provider failure %i and keeps the cooldown', async status => {
        const id = await project();
        gemini.evaluate.mockRejectedValue(new HttpException('Provider request failed.', status));
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).expect(status);
        expect(await database.getRepository(ProjectValidation).countBy({ projectId: id })).toBe(0);
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).expect(429);
      });

      it('rejects invalid provider data rather than saving fake success', async () => {
        const id = await project(); gemini.evaluate.mockResolvedValue({ model: 'test-model', result: { overallScore: 100 } });
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).expect(502);
        expect(await database.getRepository(ProjectValidation).countBy({ projectId: id })).toBe(0);
      });

      it('does not reserve a cooldown or contact Gemini while unconfigured', async () => {
        const id = await project(); gemini.ensureConfigured.mockImplementation(() => { throw new HttpException('Not configured.', 503); });
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).expect(503);
        expect(gemini.evaluate).not.toHaveBeenCalled();
        gemini.ensureConfigured.mockReset();
        await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).expect(201);
      });

      it('rejects a second in-flight evaluation for the same project', async () => {
        const id = await project();
        let resolve!: (value: { model: string; result: ReturnType<typeof evaluationFixture> }) => void;
        let entered!: () => void;
        const started = new Promise<void>(done => { entered = done; });
        gemini.evaluate.mockImplementation(() => { entered(); return new Promise(done => { resolve = done; }); });
        const first = request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).then(response => response);
        await started;
        try { await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', authorize()).send(acknowledgement).expect(409); }
        finally { resolve({ model: 'test-model', result: evaluationFixture() }); }
        expect((await first).status).toBe(201);
        expect(gemini.evaluate).toHaveBeenCalledTimes(1);
      });

      it('returns saved history newest first with pagination and numeric Swagger parameters', async () => {
        const id = await project(); const ids = [randomUUID(), randomUUID(), randomUUID()].sort();
        await database.getRepository(ProjectValidation).save(ids.map((recordId, index) => ({ id: recordId, projectId: id,
          submittedBrief: { title: 'Historical brief', ideaDescription: 'Test idea' }, result: evaluationFixture(), overallScore: 50,
          model: 'test-model', promptVersion: 'idea-validation-v2', schemaVersion: '2', processingAcknowledgedAt: new Date(),
          createdAt: new Date(index === 0 ? '2026-01-01' : '2026-01-02') })));
        const first = await request(app!.getHttpServer()).get(`/api/projects/${id}/validations?pageSize=2`).set('Authorization', authorize()).expect(200);
        expect(first.body.total).toBe(3);
        expect(first.body.items.map((item: { id: string }) => item.id)).toEqual([ids[2], ids[1]]);
        const second = await request(app!.getHttpServer()).get(`/api/projects/${id}/validations?page=2&pageSize=2`).set('Authorization', authorize()).expect(200);
        expect(second.body.items.map((item: { id: string }) => item.id)).toEqual([ids[0]]);
        expect(gemini.evaluate).not.toHaveBeenCalled();
        const swagger = await request(app!.getHttpServer()).get('/swagger-json').expect(200);
        const routes = swagger.body.paths['/api/projects/{id}/validations'];
        expect(routes.post.security).toEqual([{ bearer: [] }]);
        expect(routes.get.parameters.find((item: { name: string }) => item.name === 'page').schema.type).toBe('number');
        expect(routes.post.responses['504']).toBeDefined();
      });
    });
  });
  it('drafts MVP plans without writes and applies reviewed features atomically with stale-retry protection', async () => {
    const account = valid(), other = valid();
    for (const a of [account, other]) await request(app!.getHttpServer()).post('/api/auth/register').send(a).expect(201);
    const login = async (a: typeof account) => (await request(app!.getHttpServer()).post('/api/auth/login').send({ email: a.email, password: a.password })).body.accessToken;
    const auth = `Bearer ${await login(account)}`, otherAuth = `Bearer ${await login(other)}`;
    const id = (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', auth).send({ title: 'MVP test', ideaDescription: 'A campus meal marketplace' }).expect(201)).body.id;
    const url = `/api/projects/${id}/mvp-plan`, featuresUrl = `/api/projects/${id}/features`;
    await request(app!.getHttpServer()).post(featuresUrl).set('Authorization', auth).send({ title: 'Meal listings', status: 'done', rice: { reach: 500, impact: 2, confidence: 80, effort: 2 } }).expect(201);
    await request(app!.getHttpServer()).put(`/api/projects/${id}/business-model/financials`).set('Authorization', auth).send({ version: 0, currency: 'USD', initialInvestment: 5000, monthlyFixedCost: 1000, revenuePerCustomer: 15, variableCostPerCustomer: 3, monthlyCustomers: 150 }).expect(200);
    await request(app!.getHttpServer()).patch(`/api/projects/${id}/business-model`).set('Authorization', auth).send({ version: 0, sections: { channels: 'Campus events' } }).expect(200);
    mvpAi.generate.mockReset().mockResolvedValue({ model: 'test-model', result: mvpPlanFixture() });
    await request(app!.getHttpServer()).post(url+'/suggestions').send({ acknowledgeExternalProcessing: true }).expect(401);
    await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', otherAuth).send({ acknowledgeExternalProcessing: true }).expect(404);
    for (const body of [{}, { acknowledgeExternalProcessing: false }, { acknowledgeExternalProcessing: 'true' }, { acknowledgeExternalProcessing: true, extra: true }]) await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send(body).expect(400);
    expect(mvpAi.generate).not.toHaveBeenCalled();
    const evidenceId = await seedEvidence(id);
    const draft = (await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send({ acknowledgeExternalProcessing: true }).expect(201)).body;
    expect(draft.version).toBe(0); expect(draft.plan).toEqual(mvpPlanFixture());
    expect(mvpAi.generate.mock.calls[0][0].assumptionEvidence.records).toEqual([expect.objectContaining({ id: evidenceId, status: 'contradicted' })]);
    expect(draft.assumptionEvidence.records[0].id).toBe(evidenceId);
    expect(mvpAi.generate.mock.calls[0][0]).toMatchObject({ brief: { title: 'MVP test' }, canvas: { channels: 'Campus events' }, existingFeatures: [{ title: 'Meal listings', status: 'done' }] });
    expect(mvpAi.generate.mock.calls[0][0].financialScenario).toMatchObject({ assumptions: { monthlyCustomers: 150 }, results: { monthlyOperatingProfit: 800 } });
    expect(mvpAi.generate.mock.calls[0][0].existingFeatures[0]).toMatchObject({ riceScore: 400, rice: { effort: 2 } });
    expect(mvpAi.generate.mock.calls[0][0].brief.ownerId).toBeUndefined();
    expect((await request(app!.getHttpServer()).get(url).set('Authorization', auth)).body.plan).toBeNull();
    expect((await request(app!.getHttpServer()).get(featuresUrl).set('Authorization', auth)).body.total).toBe(1);
    await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send({ acknowledgeExternalProcessing: true }).expect(429);
    await request(app!.getHttpServer()).post(url+'/apply').set('Authorization', otherAuth).send({ version: 0, plan: draft.plan, selected: [1] }).expect(404);
    for (const body of [{ version: 0, plan: {}, selected: [] }, { version: 0, plan: draft.plan, selected: [7] }, { version: 0, plan: draft.plan, selected: [1, 1] }, { version: 0, plan: draft.plan, selected: [0.5] }]) await request(app!.getHttpServer()).post(url+'/apply').set('Authorization', auth).send(body).expect(400);
    const applied = (await request(app!.getHttpServer()).post(url+'/apply').set('Authorization', auth).send({ version: 0, plan: draft.plan, selected: [0, 1] }).expect(201)).body;
    expect(applied).toMatchObject({ version: 1, added: 1, skipped: 1 });
    await request(app!.getHttpServer()).post(url+'/apply').set('Authorization', auth).send({ version: 0, plan: draft.plan, selected: [1] }).expect(409);
    const savedFeatures = (await request(app!.getHttpServer()).get(featuresUrl).set('Authorization', auth)).body;
    expect(savedFeatures.total).toBe(2); expect(savedFeatures.items.find((f: { title: string }) => f.title === 'Meal listings').status).toBe('done');
    expect(savedFeatures.items.find((f: { title: string }) => f.title === 'Meal reservation')).toMatchObject({ status: 'todo', priority: 'must_have' });
    expect((await request(app!.getHttpServer()).get(url).set('Authorization', auth)).body.plan.goal).toBe(draft.plan.goal);
    const edited = { ...draft.plan, goal: 'A revised pilot goal' };
    await request(app!.getHttpServer()).post(url+'/apply').set('Authorization', auth).send({ version: 1, plan: edited, selected: [] }).expect(201);
    expect((await request(app!.getHttpServer()).get(featuresUrl).set('Authorization', auth)).body.total).toBe(2);
    await request(app!.getHttpServer()).delete(`/api/projects/${id}`).set('Authorization', auth).expect(204);
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(404);
  });

  it('plans unassigned MVP features, preserves milestones, and applies roadmap suggestions safely', async () => {
    const account = valid(), other = valid();
    for (const a of [account, other]) await request(app!.getHttpServer()).post('/api/auth/register').send(a).expect(201);
    const login = async (a: typeof account) => (await request(app!.getHttpServer()).post('/api/auth/login').send({ email: a.email, password: a.password })).body.accessToken;
    const auth = `Bearer ${await login(account)}`, otherAuth = `Bearer ${await login(other)}`;
    const createProject = async () => (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', auth).send({ title: 'Roadmap test', ideaDescription: 'Campus meals' }).expect(201)).body.id;
    const id = await createProject(), url = `/api/projects/${id}/roadmap-plan`, featuresUrl = `/api/projects/${id}/features`, milestonesUrl = `/api/projects/${id}/milestones`;
    roadmapAi.generate.mockReset();
    await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send({ acknowledgeExternalProcessing: true }).expect(400);
    expect(roadmapAi.generate).not.toHaveBeenCalled();
    const feature = async (title: string) => (await request(app!.getHttpServer()).post(featuresUrl).set('Authorization', auth).send({ title, status: 'done' }).expect(201)).body;
    const existingFeature = await feature('Existing feature'), newFeature = await feature('Reservations'), finalFeature = await feature('Pickup');
    await request(app!.getHttpServer()).post(milestonesUrl).set('Authorization', auth).send({ title: 'Existing milestone', featureIds: [existingFeature.id], status: 'done' }).expect(201);
    const plan = roadmapPlanFixture(newFeature.id); plan.milestones.push({ title: 'Pilot collection', description: 'Test collection', featureIds: [finalFeature.id], targetDate: null });
    roadmapAi.generate.mockResolvedValue({ model: 'private-model', result: plan });
    await request(app!.getHttpServer()).post(url+'/suggestions').send({ acknowledgeExternalProcessing: true }).expect(401);
    await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', otherAuth).send({ acknowledgeExternalProcessing: true }).expect(404);
    for (const body of [{}, { acknowledgeExternalProcessing: false }, { acknowledgeExternalProcessing: 'true' }, { acknowledgeExternalProcessing: true, durationWeeks: 0 }, { acknowledgeExternalProcessing: true, startDate: '2027-02-30' }, { acknowledgeExternalProcessing: true, planningApproach: 'invented' }, { acknowledgeExternalProcessing: true, extra: true }]) await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send(body).expect(400);
    const evidenceId = await seedEvidence(id);
    const draft = (await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send({ acknowledgeExternalProcessing: true, durationWeeks: 8, startDate: '2027-02-01', teamSize: 3, sprintDurationWeeks: 2, availabilityPercent: 80, planningApproach: 'validation-first' }).expect(201)).body;
    expect(roadmapAi.generate.mock.calls[0][0].constraints).toEqual({ durationWeeks: 8, startDate: '2027-02-01', teamSize: 3, sprintDurationWeeks: 2, availabilityPercent: 80, planningApproach: 'validation-first' });
    expect(roadmapAi.generate.mock.calls[0][0].assumptionEvidence.records).toEqual([expect.objectContaining({ id: evidenceId, status: 'contradicted' })]);
    expect(draft.assumptionEvidence.records[0].id).toBe(evidenceId);
    expect(draft.version).toBe(0); expect(roadmapAi.generate.mock.calls[0][0].availableFeatures.map((f: { id: string }) => f.id)).toEqual(expect.arrayContaining([newFeature.id, finalFeature.id]));
    expect(roadmapAi.generate.mock.calls[0][0].availableFeatures).toHaveLength(2);
    expect((await request(app!.getHttpServer()).get(url).set('Authorization', auth)).body.plan).toBeNull();
    expect((await request(app!.getHttpServer()).get(milestonesUrl).set('Authorization', auth)).body.total).toBe(1);
    await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send({ acknowledgeExternalProcessing: true }).expect(429);
    const apply = (body: unknown) => request(app!.getHttpServer()).post(url+'/apply').set('Authorization', auth).send(body as object);
    await apply({ version: 0, plan: {}, selected: [0] }).expect(400);
    await apply({ version: 0, plan, selected: [0, 0] }).expect(400);
    const another = await createProject();
    const foreignFeature = (await request(app!.getHttpServer()).post(`/api/projects/${another}/features`).set('Authorization', auth).send({ title: 'Foreign feature' }).expect(201)).body;
    await apply({ version: 0, plan: roadmapPlanFixture(foreignFeature.id), selected: [0] }).expect(400);
    await apply({ version: 0, plan: roadmapPlanFixture(existingFeature.id), selected: [0] }).expect(409);
    const applied = (await apply({ version: 0, plan, selected: [0, 1] }).expect(201)).body;
    expect(applied).toMatchObject({ added: 2, version: 1 });
    await apply({ version: 0, plan, selected: [0, 1] }).expect(409);
    const saved = (await request(app!.getHttpServer()).get(milestonesUrl).set('Authorization', auth)).body;
    expect(saved.total).toBe(3); expect(saved.items.find((m: { title: string }) => m.title === 'Existing milestone').status).toBe('done');
    const added = saved.items.filter((m: { title: string }) => m.title !== 'Existing milestone'); expect(added.map((m: { title: string }) => m.title)).toEqual(plan.milestones.map(m => m.title));
    expect(added[0].status).toBe('todo'); expect(added[0].features[0].status).toBe('done');
    await apply({ version: 1, plan: { ...plan, strategy: 'Reviewed order' }, selected: [] }).expect(201);
    expect((await request(app!.getHttpServer()).get(milestonesUrl).set('Authorization', auth)).body.total).toBe(3);
    await request(app!.getHttpServer()).post(url+'/suggestions').set('Authorization', auth).send({ acknowledgeExternalProcessing: true }).expect(400);
    await request(app!.getHttpServer()).get(url).set('Authorization', otherAuth).expect(404);
    await request(app!.getHttpServer()).delete(`/api/projects/${id}`).set('Authorization', auth).expect(204);
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(404);
  });

  it('reads score history and individual evaluations with ownership isolation and preserves legacy results', async () => {
    const account = valid(), other = valid();
    for (const a of [account, other]) await request(app!.getHttpServer()).post('/api/auth/register').send(a).expect(201);
    const login = async (a: typeof account) => (await request(app!.getHttpServer()).post('/api/auth/login').send({ email: a.email, password: a.password })).body.accessToken;
    const auth = `Bearer ${await login(account)}`, otherAuth = `Bearer ${await login(other)}`;
    const createProject = async () => (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', auth).send({ title: 'History test', ideaDescription: 'An idea' }).expect(201)).body.id;
    const id = await createProject(), another = await createProject();
    const url = `/api/projects/${id}/validations`, ids = [randomUUID(), randomUUID(), randomUUID()];
    const { opportunities, threats, ...legacy } = evaluationFixture();
    await database.getRepository(ProjectValidation).save(ids.map((recordId, index) => ({ id: recordId, projectId: id, submittedBrief: { title: 'History test', ideaDescription: 'An idea' }, result: index ? evaluationFixture() : legacy as ProjectValidation['result'], overallScore: 50, model: 'internal-model', promptVersion: index ? 'idea-validation-v2' : 'idea-validation-v1', schemaVersion: index ? '2' : '1', processingAcknowledgedAt: new Date(), createdAt: new Date(Date.UTC(2026, 10, 20 + index)) })));
    const history = (await request(app!.getHttpServer()).get(url + '/history').set('Authorization', auth).expect(200)).body;
    expect(history.total).toBe(3); expect(history.items.map((point: { id: string }) => point.id)).toEqual(ids);
    expect(history.items[0]).toEqual({ id: ids[0], score: 50, createdAt: '2026-11-20T00:00:00.000Z' });
    expect(history.initial.id).toBe(ids[0]); expect(history.latest.id).toBe(ids[2]);
    const older = (await request(app!.getHttpServer()).get(url + '/' + ids[0]).set('Authorization', auth).expect(200)).body;
    expect(older.result.opportunities).toBeUndefined(); expect(older.result.strengths).toEqual(legacy.strengths);
    await request(app!.getHttpServer()).get(url + '/history').expect(401);
    await request(app!.getHttpServer()).get(url + '/history').set('Authorization', otherAuth).expect(404);
    await request(app!.getHttpServer()).get(url + '/' + ids[0]).set('Authorization', otherAuth).expect(404);
    await request(app!.getHttpServer()).get(`/api/projects/${another}/validations/${ids[0]}`).set('Authorization', auth).expect(404);
    await request(app!.getHttpServer()).get(url + '/not-an-id').set('Authorization', auth).expect(400);
    const empty = (await request(app!.getHttpServer()).get(`/api/projects/${another}/validations/history`).set('Authorization', auth).expect(200)).body;
    expect(empty).toEqual({ items: [], total: 0, initial: null, latest: null });
  });

  it('reads real overview metrics and activity with owner isolation and no competitor endpoints', async () => {
    const account = valid(), other = valid();
    for (const a of [account, other]) await request(app!.getHttpServer()).post('/api/auth/register').send(a).expect(201);
    const login = async (a: typeof account) => (await request(app!.getHttpServer()).post('/api/auth/login').send({ email: a.email, password: a.password })).body.accessToken;
    const auth = `Bearer ${await login(account)}`, otherAuth = `Bearer ${await login(other)}`;
    const id = (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', auth).send({ title: 'Overview test', ideaDescription: 'A saved test brief' }).expect(201)).body.id;
    const url = `/api/projects/${id}/overview`;
    await request(app!.getHttpServer()).get(url).expect(401);
    await request(app!.getHttpServer()).get(url).set('Authorization', otherAuth).expect(404);
    const initial = (await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200)).body;
    expect(initial.metrics).toMatchObject({ ideaScore: null, canvasSections: 0, featureCount: 0, inProgressFeatures: 0, developmentPercent: 0, milestoneCount: 0 });
    expect(initial.planningPercent).toBe(0); expect(initial.history[0].label).toBe('Project created');
    gemini.evaluate.mockResolvedValue({ model: 'hidden-model', result: evaluationFixture() });
    await request(app!.getHttpServer()).post(`/api/projects/${id}/validations`).set('Authorization', auth).send({ acknowledgeExternalProcessing: true }).expect(201);
    await request(app!.getHttpServer()).patch(`/api/projects/${id}/business-model`).set('Authorization', auth).send({ version: 0, sections: { channels: 'Campus events' } }).expect(200);
    for (const status of ['done', 'todo', 'in_progress']) await request(app!.getHttpServer()).post(`/api/projects/${id}/features`).set('Authorization', auth).send({ title: `Feature ${status}`, status }).expect(201);
    await request(app!.getHttpServer()).post(`/api/projects/${id}/milestones`).set('Authorization', auth).send({ title: 'Pilot milestone' }).expect(201);
    const result = (await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200)).body;
    expect(result.metrics).toMatchObject({ ideaScore: 50, evaluationStale: false, canvasSections: 1, featureCount: 3, inProgressFeatures: 1, completedFeatures: 1, developmentPercent: 33, milestoneCount: 1 });
    const list = (await request(app!.getHttpServer()).get('/api/projects').set('Authorization', auth).expect(200)).body;
    expect(list.items.find((p: { id: string }) => p.id === id)).toMatchObject({ ideaScore: 50, progressPercent: 33, featureCount: 3, completedFeatures: 1, evaluationStale: false });
    const summary = (await request(app!.getHttpServer()).get('/api/projects/summary').set('Authorization', auth).expect(200)).body;
    expect(summary.recentProjects.find((p: { id: string }) => p.id === id)).toMatchObject({ ideaScore: 50, progressPercent: 33 });
    expect(summary.evaluationHistory).toHaveLength(1);
    expect(summary.evaluationHistory[0]).toMatchObject({ projectId: id, projectTitle: 'Overview test', score: 50, stale: false, recommendations: evaluationFixture().recommendations });
    const otherSummary = (await request(app!.getHttpServer()).get('/api/projects/summary').set('Authorization', otherAuth).expect(200)).body;
    expect(otherSummary.evaluationHistory).toEqual([]);
    expect(result.planningPercent).toBe(40); expect(result.stages).toHaveLength(5); expect(JSON.stringify(result)).not.toContain('hidden-model');
    expect(result.history.map((e: { label: string }) => e.label)).toEqual(expect.arrayContaining(['Business model saved', 'Feature saved: Feature done', 'Milestone saved: Pilot milestone']));
    expect(initial.nextStep.route).toBe('/validation');
    expect(result.nextStep.label).toBe('Business Model');
    const sections = Object.fromEntries(['customerSegments', 'valuePropositions', 'channels', 'customerRelationships', 'revenueStreams', 'keyResources', 'keyActivities', 'keyPartnerships', 'costStructure'].map(key => [key, 'Reviewed planning assumption']));
    await request(app!.getHttpServer()).patch(`/api/projects/${id}/business-model`).set('Authorization', auth).send({ version: 1, sections }).expect(200);
    let planning = (await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200)).body;
    expect(planning.planningPercent).toBe(60); expect(planning.nextStep.label).toBe('Financial Assumptions');
    await request(app!.getHttpServer()).post(`/api/projects/${id}/business-model/financials/preview`).set('Authorization', auth).send({ currency: 'USD', initialInvestment: 0, monthlyFixedCost: 100, revenuePerCustomer: 0, variableCostPerCustomer: 2, monthlyCustomers: 0 }).expect(200);
    expect((await request(app!.getHttpServer()).get(url).set('Authorization', auth)).body.planningPercent).toBe(60);
    await request(app!.getHttpServer()).put(`/api/projects/${id}/business-model/financials`).set('Authorization', auth).send({ version: 0, currency: 'USD', initialInvestment: 0, monthlyFixedCost: 100, revenuePerCustomer: 0, variableCostPerCustomer: 2, monthlyCustomers: 0 }).expect(200);
    planning = (await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200)).body;
    expect(planning.planningPercent).toBe(80); expect(planning.nextStep.label).toBe('MVP Prioritized');
    const features = (await request(app!.getHttpServer()).get(`/api/projects/${id}/features`).set('Authorization', auth).expect(200)).body.items;
    for (const feature of features) await request(app!.getHttpServer()).patch(`/api/projects/${id}/features/${feature.id}`).set('Authorization', auth).send({ rice: { reach: 0, impact: 1, confidence: 0, effort: 1 } }).expect(200);
    planning = (await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200)).body;
    expect(planning.planningPercent).toBe(100); expect(planning.nextStep.label).toBe('Track your implementation');
    expect(planning.metrics.developmentPercent).toBe(33);
    expect(planning.history.some((event: { label: string }) => event.label === 'Financial assumptions saved')).toBe(true);
    await request(app!.getHttpServer()).patch(`/api/projects/${id}/features/${features[0].id}`).set('Authorization', auth).send({ rice: null }).expect(200);
    expect((await request(app!.getHttpServer()).get(url).set('Authorization', auth)).body.planningPercent).toBe(80);
    await request(app!.getHttpServer()).patch(`/api/projects/${id}`).set('Authorization', auth).send({ ideaDescription: 'A changed brief' }).expect(200);
    const stale = (await request(app!.getHttpServer()).get(url).set('Authorization', auth)).body;
    expect(stale.metrics.evaluationStale).toBe(true); expect(stale.planningPercent).toBe(60); expect(stale.nextStep.route).toBe('/validation');
    expect((await request(app!.getHttpServer()).get('/api/projects/summary').set('Authorization', auth)).body.evaluationHistory[0].stale).toBe(true);
    await request(app!.getHttpServer()).post(`/api/projects/${id}/competitor-analyses`).set('Authorization', auth).send({ acknowledgeExternalProcessing: true }).expect(404);
    await request(app!.getHttpServer()).delete(`/api/projects/${id}`).set('Authorization', auth).expect(204);
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(404);
    expect((await request(app!.getHttpServer()).get('/api/projects/summary').set('Authorization', auth)).body.evaluationHistory).toEqual([]);
  });

  it('requires email confirmation, hashes single-use codes, supports resend, and rejects expired codes', async () => {
    emailSender.required.mockReturnValue(true); emailSender.verification.mockReset().mockResolvedValue(undefined);
    const account = valid();
    try {
      const registered = (await request(app!.getHttpServer()).post('/api/auth/register').send(account).expect(201)).body;
      expect(registered.verificationRequired).toBe(true); expect(registered.verificationEmailSent).toBe(true);
      const token = emailSender.verification.mock.calls[0][1]; expect(token).toMatch(/^\d{6}$/);
      const [stored] = await database.query('SELECT verification_hash, email_verified_at FROM users WHERE id=$1', [registered.id]);
      expect(stored.email_verified_at).toBeNull(); expect(stored.verification_hash).not.toBe(token); expect(stored.verification_hash).toHaveLength(64);
      await request(app!.getHttpServer()).post('/api/auth/login').send({ email: account.email, password: account.password }).expect(403);
      await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: account.email, code: 'invalid' }).expect(400);
      await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: account.email, code: token }).expect(200);
      await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: account.email, code: token }).expect(400);
      await request(app!.getHttpServer()).post('/api/auth/login').send({ email: account.email, password: account.password }).expect(200);
      const messages = [];
      for (const email of [account.email, 'absent@example.com']) messages.push((await request(app!.getHttpServer()).post('/api/auth/resend-verification').send({ email }).expect(200)).body);
      expect(messages[0]).toEqual(messages[1]);
      const pending = valid(); await request(app!.getHttpServer()).post('/api/auth/register').send(pending).expect(201);
      const oldToken = emailSender.verification.mock.calls[1][1];
      await request(app!.getHttpServer()).post('/api/auth/resend-verification').send({ email: pending.email }).expect(200);
      expect(emailSender.verification).toHaveBeenCalledTimes(2);
      await database.query("UPDATE users SET verification_sent_at = now() - interval '2 minutes' WHERE email=$1", [pending.email]);
      await request(app!.getHttpServer()).post('/api/auth/resend-verification').send({ email: pending.email }).expect(200);
      const renewed = emailSender.verification.mock.calls[2][1]; expect(renewed).not.toBe(oldToken);
      await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: pending.email, code: oldToken }).expect(400);
      await database.query("UPDATE users SET verification_expires_at = now() - interval '1 minute' WHERE email=$1", [pending.email]);
      await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: pending.email, code: renewed }).expect(400);
      const limited = valid(); await request(app!.getHttpServer()).post('/api/auth/register').send(limited).expect(201);
      const limitedCode = emailSender.verification.mock.calls[3][1];
      const wrongCode = limitedCode === '000000' ? '000001' : '000000';
      for (let attempt = 0; attempt < 5; attempt++) await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: limited.email, code: wrongCode }).expect(400);
      await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: limited.email, code: limitedCode }).expect(400);
      const [locked] = await database.query('SELECT verification_attempts, verification_hash, email_verified_at FROM users WHERE email=$1', [limited.email]);
      expect(locked.verification_attempts).toBe(5); expect(locked.verification_hash).toBeNull(); expect(locked.email_verified_at).toBeNull();
      const concurrentAccount = valid(); await request(app!.getHttpServer()).post('/api/auth/register').send(concurrentAccount).expect(201);
      const concurrentCode = emailSender.verification.mock.calls[4][1];
      const confirmations = await Promise.all([1, 2].map(() => request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: concurrentAccount.email, code: concurrentCode })));
      expect(confirmations.map(response => response.status).sort()).toEqual([200, 400]);
      await request(app!.getHttpServer()).post('/api/auth/verify-email').send({ email: 'absent@example.com', code: concurrentCode }).expect(400);
      emailSender.verification.mockRejectedValueOnce(new Error('Private provider error'));
      const failedDelivery = (await request(app!.getHttpServer()).post('/api/auth/register').send(valid()).expect(201)).body;
      expect(failedDelivery).toMatchObject({ verificationRequired: true, verificationEmailSent: false });
    } finally { emailSender.required.mockReturnValue(false); }
  });

  it('ranks all project features by RICE without changing manual priorities and allows clearing criteria', async () => {
    const account = valid(), other = valid();
    for (const a of [account, other]) await request(app!.getHttpServer()).post('/api/auth/register').send(a).expect(201);
    const login = async (a: typeof account) => (await request(app!.getHttpServer()).post('/api/auth/login').send({ email: a.email, password: a.password }).expect(200)).body.accessToken;
    const auth = `Bearer ${await login(account)}`, otherAuth = `Bearer ${await login(other)}`;
    const project = (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', auth).send({ title: 'RICE test', ideaDescription: 'A test' }).expect(201)).body;
    const url = `/api/projects/${project.id}/features`;
    const rice = { reach: 500, impact: 2, confidence: 80, effort: 2 };
    const unscored = (await request(app!.getHttpServer()).post(url).set('Authorization', auth).send({ title: 'Essential security', priority: 'must_have' }).expect(201)).body;
    const scored = (await request(app!.getHttpServer()).post(url).set('Authorization', auth).send({ title: 'Useful feature', priority: 'could_have', rice }).expect(201)).body;
    expect(scored.riceScore).toBe(400);
    await request(app!.getHttpServer()).get(url + '?sort=rice&pageSize=1').set('Authorization', auth).expect(200).expect(({ body }) => { expect(body.items[0].id).toBe(scored.id); expect(body.items[0].priority).toBe('could_have'); expect(body.total).toBe(2); });
    await request(app!.getHttpServer()).get(url + '?sort=rice&pageSize=1&page=2').set('Authorization', auth).expect(200).expect(({ body }) => expect(body.items[0].id).toBe(unscored.id));
    await request(app!.getHttpServer()).patch(url + '/' + scored.id).set('Authorization', auth).send({ status: 'done' }).expect(200).expect(({ body }) => expect(body.riceScore).toBe(400));
    await request(app!.getHttpServer()).patch(url + '/' + scored.id).set('Authorization', auth).send({ rice: { ...rice, effort: 0 } }).expect(400);
    await request(app!.getHttpServer()).patch(url + '/' + scored.id).set('Authorization', auth).send({ riceScore: 999 }).expect(400);
    await request(app!.getHttpServer()).patch(url + '/' + scored.id).set('Authorization', otherAuth).send({ rice }).expect(404);
    await request(app!.getHttpServer()).patch(url + '/' + scored.id).set('Authorization', auth).send({ rice: null }).expect(200).expect(({ body }) => { expect(body.riceScore).toBeNull(); expect(body.rice).toBeNull(); expect(body.status).toBe('done'); });
  });

  it('calculates, saves, reloads and isolates financial assumptions with version protection', async () => {
    const account = valid(), other = valid();
    for (const a of [account, other]) await request(app!.getHttpServer()).post('/api/auth/register').send(a).expect(201);
    const login = async (a: typeof account) => (await request(app!.getHttpServer()).post('/api/auth/login').send({ email: a.email, password: a.password }).expect(200)).body.accessToken;
    const auth = `Bearer ${await login(account)}`, otherAuth = `Bearer ${await login(other)}`;
    const project = (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', auth).send({ title: 'Financial scenario test', ideaDescription: 'A campus marketplace' }).expect(201)).body;
    const url = `/api/projects/${project.id}/business-model/financials`;
    const assumptions = { currency: 'USD', initialInvestment: 5000, monthlyFixedCost: 1000, revenuePerCustomer: 15, variableCostPerCustomer: 3, monthlyCustomers: 150 };
    await request(app!.getHttpServer()).get(url).expect(401);
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200).expect(({ body }) => expect(body).toMatchObject({ assumptions: null, results: null, version: 0 }));
    await request(app!.getHttpServer()).post(url + '/preview').set('Authorization', auth).send(assumptions).expect(200).expect(({ body }) => expect(body).toMatchObject({ monthlyOperatingProfit: 800, breakEvenCustomers: 84 }));
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200).expect(({ body }) => expect(body.version).toBe(0));
    for (const changed of [{ monthlyFixedCost: -1 }, { monthlyCustomers: 1.5 }, { initialInvestment: 0.001 }, { monthlyCustomers: 1000001 }, { revenuePerCustomer: '15' }, { currency: 'BAD' }, { monthlyFixedCost: null }, { results: { monthlyOperatingProfit: 100000 } }]) {
      await request(app!.getHttpServer()).put(url).set('Authorization', auth).send({ ...assumptions, ...changed, version: 0 }).expect(400);
    }
    const created = (await request(app!.getHttpServer()).put(url).set('Authorization', auth).send({ ...assumptions, version: 0 }).expect(200)).body;
    expect(created).toMatchObject({ assumptions, version: 1, results: { monthlyOperatingProfit: 800, profitMarginPercent: 35.56, simplePaybackMonths: 6.25 } });
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200, created);
    await request(app!.getHttpServer()).put(url).set('Authorization', auth).send({ ...assumptions, version: 0 }).expect(409);
    const concurrent = await Promise.all([100, 200].map(monthlyCustomers => request(app!.getHttpServer()).put(url).set('Authorization', auth).send({ ...assumptions, monthlyCustomers, version: 1 })));
    expect(concurrent.map(response => response.status).sort()).toEqual([200, 409]);
    await request(app!.getHttpServer()).get(url).set('Authorization', otherAuth).expect(404);
    await request(app!.getHttpServer()).post(url + '/preview').set('Authorization', otherAuth).send(assumptions).expect(404);
    await request(app!.getHttpServer()).put(url).set('Authorization', otherAuth).send({ ...assumptions, version: 2 }).expect(404);
    await request(app!.getHttpServer()).delete(`/api/projects/${project.id}`).set('Authorization', auth).expect(204);
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(404);
  });

  it('does not expose Google sign-in endpoints', async () => {
    await request(app!.getHttpServer()).post('/api/auth/google/challenge').send({}).expect(404);
    await request(app!.getHttpServer()).post('/api/auth/google').send({ credential: 'token' }).expect(404);
    const providers = (await request(app!.getHttpServer()).get('/api/auth/providers').expect(200)).body;
    expect(providers.googleClientId).toBeUndefined();
  });

  it('persists assumption validation through owned HTTP endpoints without changing AI evaluations', async () => {
    const account = valid(), other = valid();
    for (const a of [account, other]) await request(app!.getHttpServer()).post('/api/auth/register').send(a).expect(201);
    const login = async (a: typeof account) => (await request(app!.getHttpServer()).post('/api/auth/login').send({ email: a.email, password: a.password }).expect(200)).body.accessToken;
    const auth = `Bearer ${await login(account)}`, otherAuth = `Bearer ${await login(other)}`;
    const create = async () => (await request(app!.getHttpServer()).post('/api/projects').set('Authorization', auth).send({ title: 'Tracker regression', ideaDescription: 'A test project' }).expect(201)).body.id;
    const id = await create(), another = await create(), sourceId = randomUUID();
    const source = { id: sourceId, projectId: id, submittedBrief: { title: 'Tracker regression', ideaDescription: 'A test project' }, result: evaluationFixture(), overallScore: 50, model: 'test-only', promptVersion: 'test', schemaVersion: '2', processingAcknowledgedAt: new Date() };
    await database.getRepository(ProjectValidation).save(source);
    const url = `/api/projects/${id}/assumption-validations`;
    const input = { sourceEvaluationId: sourceId, sourceAssumptionIndex: 0 };
    await request(app!.getHttpServer()).get(url).expect(401);
    await request(app!.getHttpServer()).post(url).set('Authorization', otherAuth).send(input).expect(404);
    await request(app!.getHttpServer()).post(`/api/projects/${another}/assumption-validations`).set('Authorization', auth).send(input).expect(404);
    for (const bad of [{ ...input, sourceAssumptionIndex: -1 }, { ...input, sourceAssumptionIndex: 999 }, { ...input, assumptionText: 'Injected text' }]) await request(app!.getHttpServer()).post(url).set('Authorization', auth).send(bad).expect(400);
    const row = (await request(app!.getHttpServer()).post(url).set('Authorization', auth).send(input).expect(201)).body;
    expect(row.assumptionText).toBe(source.result.assumptions[0]);
    await request(app!.getHttpServer()).post(url).set('Authorization', auth).send(input).expect(409);
    const update = { testingMethod: 'Interview customers', status: 'supported', evidenceFindings: 'Eight of ten expressed interest', version: 1 };
    await request(app!.getHttpServer()).patch(url + '/' + row.id).set('Authorization', auth).send({ ...update, evidenceFindings: '  ' }).expect(400);
    await request(app!.getHttpServer()).patch(url + '/' + row.id).set('Authorization', otherAuth).send(update).expect(404);
    await request(app!.getHttpServer()).patch(url + '/' + row.id).set('Authorization', auth).send(update).expect(200).expect(({ body }) => expect(body.version).toBe(2));
    await request(app!.getHttpServer()).patch(url + '/' + row.id).set('Authorization', auth).send(update).expect(409);
    await database.getRepository(ProjectValidation).save({ ...source, id: randomUUID(), createdAt: new Date() });
    const saved = (await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(200)).body;
    expect(saved).toMatchObject({ total: 1, concluded: 1, counts: { supported: 1 } });
    expect(saved.items[0]).toMatchObject({ sourceEvaluationId: sourceId, evidenceFindings: update.evidenceFindings });
    expect((await database.getRepository(ProjectValidation).findOneByOrFail({ id: sourceId })).overallScore).toBe(50);
    await request(app!.getHttpServer()).delete(`/api/projects/${id}`).set('Authorization', auth).expect(204);
    await request(app!.getHttpServer()).get(url).set('Authorization', auth).expect(404);
  });

});
