const fs = require('fs');
const path = require('path');
const request = require('supertest');
const SwaggerParser = require('@apidevtools/swagger-parser');
const spec = require('../src/docs/openapi');
const { setup } = require('./helpers');

let ctx;
beforeAll(async () => { ctx = await setup(); });
afterAll(() => ctx.close());

const METHODS = ['get', 'post', 'patch', 'delete'];
const documented = Object.entries(spec.paths).flatMap(([url, item]) =>
  METHODS.filter((method) => item[method]).map((method) => `${method} ${url}`));

it('is a valid OpenAPI document', () => SwaggerParser.validate(structuredClone(spec)));

it('describes exactly the routes in the code', () => {
  const mounts = { auth: 'auth', user: 'users', record: 'records', dashboard: 'dashboard', audit: 'audit-logs' };
  const actual = Object.entries(mounts).flatMap(([file, mount]) => {
    const source = fs.readFileSync(path.join(__dirname, `../src/routes/${file}.routes.js`), 'utf8');
    return [...source.matchAll(/router\.(get|post|patch|delete)\('([^']+)'/g)].map(([, method, url]) =>
      `${method} /api/${mount}${url === '/' ? '' : url.replace(':id', '{id}')}`);
  });
  expect(actual.sort()).toEqual([...documented].sort());
});

it.each(documented.filter((route) => !/register|login/.test(route)))('%s needs a token', async (route) => {
  const [method, url] = route.split(' ');
  await request(ctx.app)[method](url.replace('{id}', '0b0e7c9a-0000-4000-8000-000000000000')).expect(401);
});

it('serves the documentation page', async () => {
  const res = await request(ctx.app).get('/docs/').expect(200);
  expect(res.text).toContain('swagger-ui');
});
