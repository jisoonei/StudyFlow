const test = require('node:test')
const assert = require('node:assert/strict')
const probe = require('./load-typescript.cjs')('./container-probe.ts').probe
const url = 'https://fixture.invalid/api/'
const input = { method: 'GET', header: {}, url: url + 'v1/health' }
const setup = callContainer => probe({ init() {}, callContainer })

test('versioned health and filtered task query retain one prefix', async () => {
  const paths = []
  const send = setup(async p => {
    paths.push(p.path)
    assert(!('data' in p))
    return { statusCode: 200, data: [] }
  })
  await send(input)
  await send({ ...input, url: url + 'tasks?status=done&collectionId=2' })
  assert.deepEqual(paths, ['/api/v1/health', '/api/v1/tasks?status=done&collectionId=2'])
})

test('PUT forwards JSON and bearer only, DELETE handles 204', async () => {
  const send = setup(async p => {
    assert.equal(p.header.Authorization, 'Bearer fixture')
    assert(!('X-WX-OPENID' in p.header))
    assert.equal(p.header['X-WX-SERVICE'], 'offline-service')
    if (p.method === 'PUT') {
      assert.deepEqual(p.data, { dailyMinutes: 20 })
      return { statusCode: 200, data: p.data }
    }
    assert.equal(p.method, 'DELETE')
    return { statusCode: 204, data: '' }
  })
  const header = { Authorization: 'Bearer fixture', 'X-WX-OPENID': 'ignored', 'X-WX-SERVICE': 'ignored' }
  const data = { dailyMinutes: 20 }
  assert.deepEqual((await send({ url: url + 'goal', method: 'PUT', header, data })).data, data)
  assert.deepEqual(await send({ url: url + 'tasks/2', method: 'DELETE', header }),
    { statusCode: 204, data: undefined })
})

test('bad destination and noncanonical path rejected before dispatch', async () => {
  const send = setup(() => assert.fail('unexpected dispatch'))
  for (const value of ['https://other.invalid/api/tasks', url + '../tasks', url + 'tasks#x'])
    await assert.rejects(send({ ...input, url: value }), /unexpected (host|path)/)
})

test('timeout does not replay a write, malformed status never succeeds', async () => {
  let calls = 0
  const send = setup(async () => { calls++; throw Error('timeout') })
  await assert.rejects(send({ ...input, method: 'POST', url: url + 'sessions' }), /timeout/)
  assert.equal(calls, 1)
  for (const statusCode of [undefined, '200', 0, 600])
    await assert.rejects(setup(async () => ({ statusCode }))(input), /invalid response/)
})
