import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

// Point at a dedicated Postgres database for tests. Run `npm run db:push`
// with the same DATABASE_URL first (the CI workflow and README document this).
process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/helm_test?schema=public';
process.env.JWT_SECRET = 'test-secret';
process.env.OPENAI_API_KEY = '';

let app;
let prisma;
let server;
let port;

before(async () => {
  ({ app } = await import('../src/server.js'));
  ({ prisma } = await import('../src/prisma.js'));
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  port = server.address().port;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.suggestion.deleteMany();
  await prisma.note.deleteMany();
  await prisma.task.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.budgetItem.deleteMany();
  await prisma.capitalSource.deleteMany();
  await prisma.project.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.user.deleteMany();
});

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, data };
}

async function register(email, name = 'Test User', password = 'password123') {
  const { data } = await req('/auth/register', {
    method: 'POST',
    body: { email, name, password },
  });
  return data.token;
}

test('register creates a user with a personal workspace', async () => {
  const { status, data } = await req('/auth/register', {
    method: 'POST',
    body: { email: 'a@test.local', name: 'Alice', password: 'password123' },
  });
  assert.equal(status, 201);
  assert.ok(data.token);
  assert.equal(data.user.email, 'a@test.local');

  const me = await req('/auth/me', { token: data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.memberships.length, 1);
  assert.equal(me.data.memberships[0].role, 'owner');
  assert.equal(me.data.memberships[0].workspace.type, 'personal');
});

test('login rejects a wrong password', async () => {
  await register('b@test.local');
  const bad = await req('/auth/login', {
    method: 'POST',
    body: { email: 'b@test.local', password: 'wrong-password' },
  });
  assert.equal(bad.status, 401);

  const good = await req('/auth/login', {
    method: 'POST',
    body: { email: 'b@test.local', password: 'password123' },
  });
  assert.equal(good.status, 200);
  assert.ok(good.data.token);
});

test('duplicate email registration is rejected', async () => {
  await register('c@test.local');
  const dup = await req('/auth/register', {
    method: 'POST',
    body: { email: 'c@test.local', name: 'Dup', password: 'password123' },
  });
  assert.equal(dup.status, 400);
});

test('unauthenticated requests are rejected', async () => {
  const res = await req('/workspaces');
  assert.equal(res.status, 401);
});

test('task lifecycle: create, complete, delete', async () => {
  const token = await register('d@test.local');
  const ws = await req('/workspaces', { token });
  const workspaceId = ws.data.workspaces[0].id;

  const project = await req(`/workspaces/${workspaceId}/projects`, {
    method: 'POST',
    token,
    body: { name: 'Launch' },
  });
  assert.equal(project.status, 201);
  const projectId = project.data.project.id;

  const created = await req(`/projects/${projectId}/tasks`, {
    method: 'POST',
    token,
    body: { title: 'First task', priority: 'high' },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.task.completed, false);
  const taskId = created.data.task.id;

  const patched = await req(`/tasks/${taskId}`, {
    method: 'PATCH',
    token,
    body: { completed: true },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.data.task.completed, true);
  assert.equal(patched.data.task.status, 'done');

  const removed = await req(`/tasks/${taskId}`, { method: 'DELETE', token });
  assert.equal(removed.status, 204);

  const list = await req(`/projects/${projectId}/tasks`, { token });
  assert.equal(list.data.tasks.length, 0);
});

test('RBAC: a viewer cannot create projects, a member can', async () => {
  const ownerToken = await register('owner@test.local', 'Owner');
  await register('viewer@test.local', 'Viewer');

  // Owner creates a corporate workspace.
  const ws = await req('/workspaces', {
    method: 'POST',
    token: ownerToken,
    body: { name: 'Acme', type: 'corporate' },
  });
  const workspaceId = ws.data.workspace.id;

  // Add the second user as a viewer.
  const added = await req(`/workspaces/${workspaceId}/members`, {
    method: 'POST',
    token: ownerToken,
    body: { email: 'viewer@test.local', role: 'viewer' },
  });
  assert.equal(added.status, 201);
  const membershipId = added.data.member.id;

  const viewerToken = (
    await req('/auth/login', {
      method: 'POST',
      body: { email: 'viewer@test.local', password: 'password123' },
    })
  ).data.token;

  // Viewer is blocked from creating a project.
  const blocked = await req(`/workspaces/${workspaceId}/projects`, {
    method: 'POST',
    token: viewerToken,
    body: { name: 'Nope' },
  });
  assert.equal(blocked.status, 403);

  // Promote to member.
  await req(`/workspaces/${workspaceId}/members/${membershipId}`, {
    method: 'PATCH',
    token: ownerToken,
    body: { role: 'member' },
  });

  const allowed = await req(`/workspaces/${workspaceId}/projects`, {
    method: 'POST',
    token: viewerToken,
    body: { name: 'Now allowed' },
  });
  assert.equal(allowed.status, 201);
});

test('AI suggestions fall back to heuristics without an API key', async () => {
  const token = await register('e@test.local');
  const ws = await req('/workspaces', { token });
  const workspaceId = ws.data.workspaces[0].id;
  const project = await req(`/workspaces/${workspaceId}/projects`, {
    method: 'POST',
    token,
    body: { name: 'Insights project' },
  });
  const projectId = project.data.project.id;

  const gen = await req(`/projects/${projectId}/suggestions`, {
    method: 'POST',
    token,
  });
  assert.equal(gen.status, 201);
  assert.ok(gen.data.suggestions.length >= 1);
  assert.ok(gen.data.suggestions.every((s) => s.source === 'heuristic'));
});
