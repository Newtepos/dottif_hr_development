import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp, DEMO_PASSWORD, loginAs } from './app-factory.js';

type Agent = Awaited<ReturnType<typeof loginAs>>;

describe('Employee management (e2e)', () => {
  let app: INestApplication<App>;
  let admin: Agent;
  let supervisorId: number;
  let adminId: number;

  beforeAll(async () => {
    app = await createTestApp();
    admin = await loginAs(app, 'admin@dottif.local');
    adminId = (await admin.get('/api/auth/me')).body.user.id;
    const options = await admin
      .get('/api/users/supervisor-options')
      .expect(200);
    supervisorId = options.body.supervisors.find(
      (s: { firstName: string }) => s.firstName === 'Somchai',
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('only administrators can manage employees (checked on the backend)', async () => {
    const employee = await loginAs(app, 'junior@dottif.local');
    await employee.get('/api/users').expect(403);
    await employee.post('/api/users').send({}).expect(403);
    const supervisor = await loginAs(app, 'supervisor@dottif.local');
    await supervisor.get('/api/users').expect(403);
    await request(app.getHttpServer()).get('/api/users').expect(401);
  });

  it('lists active employees without password hashes', async () => {
    const res = await admin.get('/api/users').expect(200);
    expect(res.body.users.length).toBeGreaterThanOrEqual(5);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('creates an employee who can then log in', async () => {
    const res = await admin
      .post('/api/users')
      .send({
        email: 'Mali@Dottif.local',
        password: 'Welcome123!',
        firstName: 'Mali',
        lastName: 'Test',
        position: 'Designer',
        startDate: '2025-03-01',
        supervisorId,
      })
      .expect(201);
    expect(res.body.user).toMatchObject({
      email: 'mali@dottif.local',
      role: 'EMPLOYEE',
      isActive: true,
      supervisorId,
    });
    await loginAs(app, 'mali@dottif.local', 'Welcome123!');
  });

  it('rejects a duplicate email and invalid input', async () => {
    await admin
      .post('/api/users')
      .send({
        email: 'mali@dottif.local',
        password: 'Welcome123!',
        firstName: 'A',
        lastName: 'B',
        startDate: '2025-01-01',
      })
      .expect(409);
    const res = await admin
      .post('/api/users')
      .send({
        email: 'x@dottif.local',
        password: 'short',
        firstName: '',
        lastName: 'B',
        startDate: '01/02/2025',
      })
      .expect(400);
    const fields = res.body.errors.map((e: { field: string }) => e.field);
    expect(fields).toEqual(
      expect.arrayContaining(['password', 'firstName', 'startDate']),
    );
  });

  it('rejects a supervisor without the Supervisor role, and the employee themselves', async () => {
    const list = await admin.get('/api/users?search=junior').expect(200);
    const junior = list.body.users[0];
    const res = await admin
      .post('/api/users')
      .send({
        email: 'y@dottif.local',
        password: 'Welcome123!',
        firstName: 'Y',
        lastName: 'Y',
        startDate: '2025-01-01',
        supervisorId: junior.id,
      })
      .expect(400);
    expect(res.body.message).toContain('Supervisor');
    await admin
      .patch(`/api/users/${junior.id}`)
      .send({ supervisorId: junior.id })
      .expect(400);
  });

  it('prevents reporting loops', async () => {
    // Make the supervisor report to the admin, then try to make the admin report to the supervisor.
    await admin
      .patch(`/api/users/${supervisorId}`)
      .send({ supervisorId: adminId })
      .expect(200);
    const res = await admin
      .patch(`/api/users/${adminId}`)
      .send({ supervisorId })
      .expect(400);
    expect(res.body.message).toContain('loop');
    await admin
      .patch(`/api/users/${supervisorId}`)
      .send({ supervisorId: null })
      .expect(200);
  });

  it('deactivated users cannot log in and lose their session immediately; history stays', async () => {
    const list = await admin.get('/api/users?search=mali').expect(200);
    const mali = list.body.users[0];
    const session = await loginAs(app, 'mali@dottif.local', 'Welcome123!');

    await admin
      .patch(`/api/users/${mali.id}`)
      .send({ isActive: false })
      .expect(200);
    await session.get('/api/auth/me').expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'mali@dottif.local', password: 'Welcome123!' })
      .expect(401);

    // Still there, just inactive
    const all = await admin.get('/api/users?status=inactive').expect(200);
    expect(all.body.users.map((u: { id: number }) => u.id)).toContain(mali.id);

    await admin
      .patch(`/api/users/${mali.id}`)
      .send({ isActive: true })
      .expect(200);
    await loginAs(app, 'mali@dottif.local', 'Welcome123!');
  });

  it('a supervisor with active team members cannot be deactivated or demoted', async () => {
    const res = await admin
      .patch(`/api/users/${supervisorId}`)
      .send({ isActive: false })
      .expect(400);
    expect(res.body.message).toContain(
      'Assign them to another supervisor first',
    );
    await admin
      .patch(`/api/users/${supervisorId}`)
      .send({ role: 'EMPLOYEE' })
      .expect(400);
  });

  it('an admin cannot deactivate themselves or change their own role', async () => {
    await admin
      .patch(`/api/users/${adminId}`)
      .send({ isActive: false })
      .expect(400);
    await admin
      .patch(`/api/users/${adminId}`)
      .send({ role: 'EMPLOYEE' })
      .expect(400);
  });

  it('role changes apply at once, without signing in again', async () => {
    const list = await admin.get('/api/users?search=senior').expect(200);
    const senior = list.body.users[0];
    const session = await loginAs(app, 'senior@dottif.local');
    await session.get('/api/team').expect(403);
    await admin
      .patch(`/api/users/${senior.id}`)
      .send({ role: 'SUPERVISOR' })
      .expect(200);
    await session.get('/api/team').expect(200);
    await admin
      .patch(`/api/users/${senior.id}`)
      .send({ role: 'EMPLOYEE' })
      .expect(200);
  });

  it('supervisors see only their own team', async () => {
    const supervisor = await loginAs(app, 'supervisor@dottif.local');
    const res = await supervisor.get('/api/team').expect(200);
    const emails = res.body.members.map((m: { email: string }) => m.email);
    expect(emails).toEqual(
      expect.arrayContaining(['junior@dottif.local', 'senior@dottif.local']),
    );
    expect(emails).not.toContain('admin@dottif.local');
  });

  it('admin can reset a password', async () => {
    const list = await admin.get('/api/users?search=mali').expect(200);
    await admin
      .patch(`/api/users/${list.body.users[0].id}`)
      .send({ password: DEMO_PASSWORD })
      .expect(200);
    await loginAs(app, 'mali@dottif.local', DEMO_PASSWORD);
  });

  it('records employee changes in the audit log', async () => {
    const { PrismaPg } = await import('@prisma/adapter-pg');
    const { PrismaClient } = await import('../src/generated/prisma/client.js');
    const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
    });
    const actions = (
      await prisma.auditLog.findMany({ select: { action: true } })
    ).map((a) => a.action);
    await prisma.$disconnect();
    expect(actions).toEqual(
      expect.arrayContaining([
        'USER_CREATED',
        'USER_UPDATED',
        'USER_DEACTIVATED',
        'USER_REACTIVATED',
        'USER_PASSWORD_RESET',
      ]),
    );
  });
});
