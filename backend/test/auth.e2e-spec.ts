import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp, DEMO_PASSWORD, loginAs } from './app-factory.js';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('sets an httpOnly session cookie and never returns the password hash', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'Junior@Dottif.local', password: DEMO_PASSWORD })
      .expect(200);

    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('dottif_session=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(res.body.user.email).toBe('junior@dottif.local');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('argon2');
  });

  it('rejects a wrong password and an unknown email with the same message', async () => {
    const wrong = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'junior@dottif.local', password: 'nope-nope' })
      .expect(401);
    const unknown = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'nobody@dottif.local', password: 'nope-nope' })
      .expect(401);
    expect(wrong.body.message).toBe('Invalid email or password');
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('validates the login body', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'not-an-email' })
      .expect(400);
    expect(res.body.errors.map((e: { field: string }) => e.field)).toEqual([
      'email',
      'password',
    ]);
  });

  it('GET /api/auth/me needs a session and returns the signed-in user', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    const agent = await loginAs(app, 'senior@dottif.local');
    const res = await agent.get('/api/auth/me').expect(200);
    expect(res.body.user).toMatchObject({
      email: 'senior@dottif.local',
      role: 'EMPLOYEE',
    });
    expect(res.body.user.supervisor.firstName).toBe('Somchai');
  });

  it('rejects a forged token', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', 'dottif_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOjF9.forged')
      .expect(401);
  });

  it('logout clears the cookie', async () => {
    const agent = await loginAs(app, 'senior@dottif.local');
    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  it('changes the password only with the correct current password', async () => {
    const agent = await loginAs(app, 'newhire@dottif.local');
    await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: 'wrong-password', newPassword: 'NewPassw0rd!' })
      .expect(400);
    await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: DEMO_PASSWORD, newPassword: 'NewPassw0rd!' })
      .expect(204);
    await loginAs(app, 'newhire@dottif.local', 'NewPassw0rd!');
    // restore for other tests
    await agent
      .post('/api/auth/change-password')
      .send({ currentPassword: 'NewPassw0rd!', newPassword: DEMO_PASSWORD })
      .expect(204);
  });

  // Keep last: it uses up this test app's failed-login allowance for the test client's IP address.
  it('blocks sign-in after 10 failed attempts', async () => {
    // Earlier tests in this file already failed some logins from the same IP, so the block can come sooner.
    let res = await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'nobody@dottif.local', password: 'wrong' });
    for (let n = 0; n < 10 && res.status === 401; n++) {
      res = await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'nobody@dottif.local', password: 'wrong' });
    }
    expect(res.status).toBe(429);
    expect(res.body.message).toMatch(/Too many failed sign-in attempts/);
  });
});
