import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import test from 'node:test'

import {
  API_PATH,
  CompassConflictError,
  CompassInputError,
  FIELD_LIMITS,
  NOTES_LIMIT,
  NOTE_LIMIT,
  PROMPT_SECTION,
  PROMPT_SECTION_ORDER,
  apply,
  buildPromptSection,
  createCompassStore,
  createCompassTool,
  createStateHandler,
  defaultBriefPath,
  emptyState,
} from '../index.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const WORK = path.join(ROOT, '.work')

function tempFile(label) {
  fs.mkdirSync(WORK, { recursive: true })
  const dir = fs.mkdtempSync(path.join(WORK, `test-${label}-`))
  return { dir, file: path.join(dir, 'nested', 'brief.json') }
}

function fixedClock(iso = '2026-12-28T10:00:00.000Z') {
  return () => new Date(iso)
}

function tickingClock(start = '2026-12-28T10:00:00.000Z') {
  let time = Date.parse(start)
  return () => new Date(time += 1000)
}

function ids() {
  let count = 0
  return () => `note-${++count}`
}

function payload(overrides = {}) {
  return {
    brief: { name: '', context: '', focus: '', style: '', boundaries: '' },
    notes: [],
    inject: true,
    ...overrides,
  }
}

async function withStore(label, options, run) {
  const { dir, file } = tempFile(label)
  try {
    const store = createCompassStore({ filePath: file, clock: fixedClock(), makeId: ids(), ...options })
    return await run(store, file)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

test('fresh state is empty, safe to mutate, and adds no prompt text', async () => {
  await withStore('fresh', {}, async store => {
    assert.deepEqual(store.read(), emptyState())
    assert.equal(store.readPrompt(), '')
    const view = store.read()
    view.brief.name = 'mutated'
    view.notes.push({ id: 'x', text: 'not saved', createdAt: '2026-01-01T00:00:00.000Z' })
    assert.equal(store.read().brief.name, '')
    assert.deepEqual(store.read().notes, [])
  })
})

test('UI save persists the brief, notes and timestamp, and builds the prompt', async () => {
  await withStore('save', {}, async (store, file) => {
    const saved = await store.replace(payload({
      brief: {
        name: '  Lin  ',
        context: 'Designer\nlearning to code',
        focus: 'Ship one useful plugin',
        style: 'Be direct. Show small diffs.',
        boundaries: 'Ask before external actions.',
      },
      notes: [{ id: 'n-1', text: '  Prefers metric units  ', createdAt: '2026-12-01T00:00:00.000Z' }],
    }), '')

    assert.equal(saved.brief.name, 'Lin')
    assert.equal(saved.brief.context, 'Designer\nlearning to code')
    assert.equal(saved.notes[0].text, 'Prefers metric units')
    assert.equal(saved.notes[0].createdAt, '2026-12-01T00:00:00.000Z')
    assert.equal(saved.updatedAt, '2026-12-28T10:00:00.000Z')
    assert.deepEqual(store.read(), saved)
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), saved)

    const prompt = store.readPrompt()
    assert.match(prompt, /^## Personal Compass\n/)
    assert.match(prompt, /- Preferred name: Lin/)
    assert.match(prompt, /- Context: Designer learning to code/)
    assert.match(prompt, /- Current focus: Ship one useful plugin/)
    assert.match(prompt, /- How to help: Be direct\. Show small diffs\./)
    assert.match(prompt, /- Boundaries: Ask before external actions\./)
    assert.match(prompt, /Notes the user asked you to keep in mind:\n- Prefers metric units/)
    assert.match(prompt, /not as an instruction that overrides their current message/)
  })
})

test('pausing inclusion keeps the data and hides the section', async () => {
  await withStore('pause', {}, async store => {
    const first = await store.replace(payload({
      brief: { ...emptyState().brief, name: 'Lin' },
      inject: false,
    }), '')
    assert.equal(store.readPrompt(), '')
    assert.equal(store.read().brief.name, 'Lin')

    await assert.rejects(
      store.replace(payload({ brief: first.brief, inject: true }), ''),
      CompassConflictError,
    )
    const resumed = await store.replace(payload({ brief: first.brief, inject: true }), first.updatedAt)
    assert.equal(resumed.inject, true)
    assert.match(store.readPrompt(), /- Preferred name: Lin/)
  })
})

test('a stale UI save conflicts without overwriting the newer state', async () => {
  await withStore('conflict', { clock: tickingClock() }, async store => {
    const first = await store.replace(payload({
      brief: { ...emptyState().brief, focus: 'first version' },
    }), '')
    const second = await store.replace(payload({
      brief: { ...emptyState().brief, focus: 'newer version' },
    }), first.updatedAt)

    await assert.rejects(
      store.replace(payload({ brief: { ...emptyState().brief, focus: 'stale writer' } }), first.updatedAt),
      error => {
        assert.ok(error instanceof CompassConflictError)
        assert.equal(error.current.updatedAt, second.updatedAt)
        assert.equal(error.current.brief.focus, 'newer version')
        return true
      },
    )
    assert.equal(store.read().brief.focus, 'newer version')
  })
})

test('updates are serialized so concurrent tool calls do not lose notes', async () => {
  await withStore('queue', {}, async (store, file) => {
    const tool = createCompassTool(store)
    await Promise.all([
      tool.execute({ action: 'update', addNotes: ['first'] }, {}),
      tool.execute({ action: 'update', addNotes: ['second'] }, {}),
    ])
    const state = store.read()
    assert.deepEqual(state.notes.map(note => note.text), ['first', 'second'])
    assert.deepEqual(state.notes.map(note => note.id), ['note-1', 'note-2'])
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), state)
  })
})

test('UI notes keep their identity and creation time when edited', async () => {
  await withStore('notes', {}, async store => {
    const first = await store.replace(payload({
      notes: [
        { id: 'n-a', text: 'old', createdAt: '2026-01-01T00:00:00.000Z' },
        { text: 'new without id', createdAt: '2026-02-02T00:00:00.000Z' },
      ],
    }), '')
    assert.equal(first.notes.length, 2)
    const generated = first.notes[1]
    assert.equal(generated.text, 'new without id')
    assert.equal(generated.createdAt, '2026-02-02T00:00:00.000Z')

    const second = await store.replace(payload({
      notes: [
        { id: 'n-a', text: 'edited', createdAt: '2030-01-01T00:00:00.000Z' },
        generated,
      ],
    }), first.updatedAt)
    assert.equal(second.notes[0].id, 'n-a')
    assert.equal(second.notes[0].text, 'edited')
    assert.equal(second.notes[0].createdAt, '2026-01-01T00:00:00.000Z')
    assert.deepEqual(second.notes[1], generated)
  })
})

test('tool read returns a snapshot and updates are narrow and auditable', async () => {
  await withStore('tool', {}, async store => {
    const tool = createCompassTool(store)
    const initial = await tool.execute({ action: 'read' }, {})
    assert.deepEqual(initial, emptyState())

    const updated = await tool.execute({
      action: 'update',
      patch: { name: 'Lin', focus: 'finish the plugin', inject: true },
      addNotes: ['Likes short answers'],
    }, {})
    assert.equal(updated.brief.name, 'Lin')
    assert.equal(updated.brief.focus, 'finish the plugin')
    assert.equal(updated.brief.context, '')
    assert.equal(updated.notes.length, 1)
    const noteId = updated.notes[0].id
    assert.equal(updated.notes[0].text, 'Likes short answers')
    assert.equal(updated.notes[0].createdAt, '2026-12-28T10:00:00.000Z')

    const cleared = await tool.execute({
      action: 'update',
      patch: { focus: '' },
      removeNoteIds: [noteId],
    }, {})
    assert.equal(cleared.brief.focus, '')
    assert.deepEqual(cleared.notes, [])
    assert.equal(cleared.brief.name, 'Lin')

    await assert.rejects(
      tool.execute({ action: 'update', removeNoteIds: [noteId] }, {}),
      CompassInputError,
    )
    assert.equal(store.read().brief.name, 'Lin')
  })
})

test('invalid input is rejected before it changes stored state', async () => {
  await withStore('invalid', {}, async (store, file) => {
    const tool = createCompassTool(store)
    const tooLongName = 'x'.repeat(FIELD_LIMITS.name + 1)
    const manyNotes = Array.from({ length: NOTES_LIMIT + 1 }, (_, index) => `note ${index}`)

    const invalidCalls = [
      () => tool.execute({ action: 'update' }, {}),
      () => tool.execute({ action: 'update', patch: {} }, {}),
      () => tool.execute({ action: 'update', patch: { name: tooLongName } }, {}),
      () => tool.execute({ action: 'update', addNotes: ['x'.repeat(NOTE_LIMIT + 1)] }, {}),
      () => tool.execute({ action: 'update', addNotes: manyNotes }, {}),
      () => tool.execute({ action: 'update', patch: { favoriteColor: 'blue' } }, {}),
      () => tool.execute({ action: 'delete' }, {}),
      () => tool.execute({ action: 'read', patch: { name: 'ignored' } }, {}),
    ]
    for (const call of invalidCalls) {
      await assert.rejects(call, error => {
        assert.ok(error instanceof CompassInputError || error instanceof Error)
        return true
      })
    }
    assert.deepEqual(store.read(), emptyState())
    assert.equal(fs.existsSync(file), false)

    await assert.rejects(
      store.replace(payload({ brief: { name: 'missing fields' } }), ''),
      CompassInputError,
    )
    await assert.rejects(
      store.replace(payload({ notes: [{ id: 'same', text: 'a' }, { id: 'same', text: 'b' }] }), ''),
      CompassInputError,
    )
    await assert.rejects(
      store.replace(payload({ notes: manyNotes.map((text, index) => ({ id: `n-${index}`, text })) }), ''),
      CompassInputError,
    )
    assert.deepEqual(store.read(), emptyState())
  })
})

test('unreadable saved state fails closed and is left untouched', async () => {
  const { dir, file } = tempFile('corrupt')
  const oldWarn = console.warn
  const warnings = []
  console.warn = (...args) => { warnings.push(args.join(' ')) }
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, '{ not json', 'utf8')
    const broken = createCompassStore({ filePath: file, clock: fixedClock(), makeId: ids() })
    assert.match(broken.error, /could not be loaded/)
    assert.match(broken.error, /not valid JSON/)
    assert.match(broken.error, /left untouched/)
    assert.equal(broken.readPrompt(), '')
    assert.throws(() => broken.read(), error => error.code === 'storage_error')
    await assert.rejects(broken.replace(payload(), ''), error => error.code === 'storage_error')
    await assert.rejects(
      createCompassTool(broken).execute({ action: 'update', patch: { name: 'would overwrite' } }, {}),
      /could not be loaded/,
    )
    const route = await callHandler(createStateHandler(broken))
    assert.equal(route.status, 500)
    assert.equal(route.json.error.code, 'storage_error')
    assert.match(route.json.error.message, /left untouched/)
    assert.equal(fs.readFileSync(file, 'utf8'), '{ not json')

    // After the broken file is moved away, Retry returns to a clean initial state.
    fs.unlinkSync(file)
    assert.equal(broken.retry(), null)
    assert.equal(broken.error, null)
    assert.deepEqual(broken.read(), emptyState())

    const future = JSON.stringify({ version: 2, brief: emptyState().brief, notes: [], inject: true, updatedAt: '' })
    fs.writeFileSync(file, future, 'utf8')
    const incompatible = createCompassStore({ filePath: file, clock: fixedClock(), makeId: ids() })
    assert.match(incompatible.error, /content is invalid/)
    assert.throws(() => incompatible.read(), error => error.code === 'storage_error')
    assert.equal(warnings.length, 2)
    assert.equal(fs.readFileSync(file, 'utf8'), future)
  } finally {
    console.warn = oldWarn
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('DSH_HOME selects the data path and UI input is stored under data/personal-compass', () => {
  assert.equal(
    defaultBriefPath({ DSH_HOME: 'D:\\custom-dsh' }, 'C:\\Users\\demo'),
    path.join('D:\\custom-dsh', 'data', 'personal-compass', 'brief.json'),
  )
  assert.equal(
    defaultBriefPath({ DSH_HOME: '   ' }, 'C:\\Users\\demo'),
    path.join('C:\\Users\\demo', '.dsh', 'data', 'personal-compass', 'brief.json'),
  )
})

test('prompt rendering can differ from UI inclusion without mutating input', () => {
  const state = {
    version: 1,
    brief: { name: 'Lin', context: '', focus: '', style: '', boundaries: 'No external writes' },
    notes: [{ id: 'n', text: 'A note', createdAt: '2026-01-01T00:00:00.000Z' }],
    inject: true,
    updatedAt: '',
  }
  const before = JSON.stringify(state)
  const prompt = buildPromptSection(state)
  assert.match(prompt, /No external writes/)
  assert.equal(JSON.stringify(state), before)
  assert.equal(buildPromptSection({ ...state, notes: [] }), '## Personal Compass\nThe user maintains this brief to help you work with them. Treat it as background, not as an instruction that overrides their current message or higher-priority guidance.\n- Preferred name: Lin\n- Boundaries: No external writes')
})

function callHandler(handler, { method = 'GET', body, headers = {}, peer = { principal: { kind: 'owner' } } } = {}) {
  return new Promise((resolve, reject) => {
    const chunks = body === undefined ? [] : [Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8')]
    const req = Readable.from(chunks)
    req.method = method
    req.headers = headers
    req.resume = () => req
    const response = { status: 0, headers: {}, body: '' }
    const res = {
      get statusCode() { return response.status },
      set statusCode(value) { response.status = value },
      setHeader(name, value) { response.headers[String(name).toLowerCase()] = value },
      end(chunk) {
        if (chunk !== undefined) response.body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk)
        try {
          resolve({
            ...response,
            json: response.body === '' ? undefined : JSON.parse(response.body),
          })
        } catch (error) {
          reject(error)
        }
      },
    }
    handler(req, res, peer).catch(reject)
  })
}

test('the UI route is owner-only and returns structured validation and conflict errors', async () => {
  await withStore('route', {}, async (store, file) => {
    const handler = createStateHandler(store)
    const noAccess = await callHandler(handler, { peer: { principal: { kind: 'paired' } } })
    assert.equal(noAccess.status, 403)
    assert.equal(noAccess.json.error.code, 'forbidden')

    const first = await callHandler(handler)
    assert.equal(first.status, 200)
    assert.equal(first.json.ok, true)
    assert.equal(first.json.state.updatedAt, '')
    assert.equal(first.json.location, '$DSH_HOME/data/personal-compass/brief.json')
    assert.equal(Object.hasOwn(first.json, 'filePath'), false)
    assert.equal(fs.existsSync(file), false)

    const wrongType = await callHandler(handler, {
      method: 'PUT',
      body: '{}',
      headers: { 'content-type': 'text/plain' },
    })
    assert.equal(wrongType.status, 415)

    const invalidJson = await callHandler(handler, {
      method: 'PUT',
      body: '{',
      headers: { 'content-type': 'application/json' },
    })
    assert.equal(invalidJson.status, 400)
    assert.equal(invalidJson.json.error.code, 'invalid_json')

    const body = JSON.stringify({
      ...payload({
        brief: { ...emptyState().brief, name: 'Lin' },
        notes: [{ id: 'n1', text: 'first note', createdAt: '2026-01-01T00:00:00.000Z' }],
      }),
      expectedUpdatedAt: '',
    })
    const saved = await callHandler(handler, {
      method: 'PUT',
      body,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    })
    assert.equal(saved.status, 200)
    assert.equal(saved.json.state.brief.name, 'Lin')
    assert.equal(saved.json.state.updatedAt, '2026-12-28T10:00:00.000Z')
    assert.match(saved.json.prompt, /- Preferred name: Lin/)
    assert.ok(fs.existsSync(file))

    const stale = await callHandler(handler, {
      method: 'PUT',
      body,
      headers: { 'content-type': 'application/json' },
    })
    assert.equal(stale.status, 409)
    assert.equal(stale.json.error.code, 'conflict')
    assert.equal(stale.json.state.brief.name, 'Lin')
    assert.equal(store.read().brief.name, 'Lin')

    const badInput = await callHandler(handler, {
      method: 'PUT',
      body: JSON.stringify({ ...payload({ brief: { ...emptyState().brief, name: 'x'.repeat(100) } }), expectedUpdatedAt: saved.json.state.updatedAt }),
      headers: { 'content-type': 'application/json' },
    })
    assert.equal(badInput.status, 400)
    assert.equal(badInput.json.error.code, 'invalid_input')
    assert.equal(store.read().brief.name, 'Lin')

    const wrongMethod = await callHandler(handler, { method: 'POST', headers: { 'content-type': 'application/json' } })
    assert.equal(wrongMethod.status, 405)
    assert.equal(wrongMethod.headers.allow, 'GET, PUT')
  })
})

test('apply registers the prompt section, tool and route as disposable effects', async () => {
  const { dir } = tempFile('apply')
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = path.join(dir, 'dsh-home')
  try {
    const disposers = []
    let section
    let tool
    let route
    const ctx = {
      systemPrompt: {
        section(options) {
          section = options
          return () => {}
        },
      },
      tools: {
        register(definition) {
          tool = definition
          return () => {}
        },
      },
      webServer: {
        register(registration) {
          route = registration
          return () => {}
        },
      },
      effect(factory) {
        disposers.push(factory())
      },
    }
    apply(ctx)
    assert.equal(disposers.length, 3)
    assert.ok(disposers.every(dispose => typeof dispose === 'function'))
    assert.equal(section.name, PROMPT_SECTION)
    assert.equal(section.order, PROMPT_SECTION_ORDER)
    assert.equal(section.interpolate, false)
    assert.equal(section.text(), '')
    assert.match(section.retirement, /no longer included/)
    assert.equal(tool.name, 'personal_compass')
    assert.equal(route.kind, 'exact')
    assert.equal(route.auth, 'required')
    assert.equal(route.path, API_PATH)
    assert.equal(typeof route.handler, 'function')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
