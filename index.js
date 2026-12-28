/**
 * Personal Compass - Host half.
 *
 * One inspectable brief owned by the user, shared by a sidebar page and one
 * agent tool. The same state feeds a system-prompt section, so UI edits and
 * tool edits cannot drift apart.
 */
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const name = 'personal-compass'
export const inject = ['webServer', 'tools', 'systemPrompt']

export const API_PATH = '/api/personal-compass/state'
export const PROMPT_SECTION = 'personal-compass:brief'
export const PROMPT_SECTION_ORDER = 150
export const FIELD_LIMITS = Object.freeze({
  name: 40,
  context: 160,
  focus: 320,
  style: 500,
  boundaries: 500,
})
export const NOTE_LIMIT = 200
export const NOTES_LIMIT = 20

const FIELD_KEYS = Object.keys(FIELD_LIMITS)
const MAX_BODY_BYTES = 64 * 1024
const NOTE_ID = /^[A-Za-z0-9_-]{1,80}$/
const FIELD_LABELS = {
  name: 'Preferred name',
  context: 'Context',
  focus: 'Current focus',
  style: 'How to help',
  boundaries: 'Boundaries',
}

/** Input rejected before it could change stored state. */
export class CompassInputError extends Error {
  constructor(message) {
    super(message)
    this.name = 'CompassInputError'
    this.code = 'invalid_input'
  }
}

/** A write lost a compare-and-swap against a newer saved state. */
export class CompassConflictError extends Error {
  constructor(current) {
    super('The personal brief changed since it was read. Reload it before saving.')
    this.name = 'CompassConflictError'
    this.code = 'conflict'
    this.current = current
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function emptyBrief() {
  return Object.fromEntries(FIELD_KEYS.map(field => [field, '']))
}

/** Fresh state for a profile that has never saved a brief. */
export function emptyState() {
  return {
    version: 1,
    brief: emptyBrief(),
    notes: [],
    inject: true,
    updatedAt: '',
  }
}

function textField(value, limit, label) {
  if (typeof value !== 'string') throw new CompassInputError(`${label} must be text.`)
  const text = value.trim()
  if (text.length > limit) {
    throw new CompassInputError(`${label} must be at most ${limit} characters.`)
  }
  return text
}

function plainText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function isIsoDate(value) {
  return typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value))
}

function readStoredBrief(value) {
  if (!isRecord(value)) throw new CompassInputError('brief must be an object.')
  const brief = {}
  for (const field of FIELD_KEYS) {
    brief[field] = textField(value[field], FIELD_LIMITS[field], `brief.${field}`)
  }
  return brief
}

function readStoredNote(value, seen) {
  if (!isRecord(value)) throw new CompassInputError('Each note must be an object.')
  if (typeof value.id !== 'string' || !NOTE_ID.test(value.id)) {
    throw new CompassInputError('Each note needs a valid id.')
  }
  if (seen.has(value.id)) throw new CompassInputError('Note ids must be unique.')
  const text = textField(value.text, NOTE_LIMIT, 'Each note')
  if (text === '') throw new CompassInputError('Notes cannot be empty.')
  if (!isIsoDate(value.createdAt)) throw new CompassInputError('Each note needs a valid creation time.')
  seen.add(value.id)
  return { id: value.id, text, createdAt: value.createdAt }
}

function readStoredState(raw) {
  if (!isRecord(raw) || raw.version !== 1) throw new CompassInputError('Unsupported personal brief format.')
  const brief = readStoredBrief(raw.brief)
  if (!Array.isArray(raw.notes) || raw.notes.length > NOTES_LIMIT) {
    throw new CompassInputError('The saved notes are invalid.')
  }
  const seen = new Set()
  const notes = raw.notes.map(note => readStoredNote(note, seen))
  if (typeof raw.inject !== 'boolean') throw new CompassInputError('inject must be true or false.')
  if (typeof raw.updatedAt !== 'string') throw new CompassInputError('updatedAt must be text.')
  return { version: 1, brief, notes, inject: raw.inject, updatedAt: raw.updatedAt }
}

function newNoteId(makeId) {
  const id = String(makeId())
  if (!NOTE_ID.test(id) || id.startsWith('.')) throw new Error('The note id generator returned an invalid id.')
  return id
}

/**
 * Turn the saved state into the literal prompt section. Returns an empty string
 * when inclusion is paused or there is nothing worth carrying into a session.
 */
export function buildPromptSection(state) {
  if (!state || state.inject !== true) return ''
  const brief = state.brief ?? {}
  const details = []
  for (const field of FIELD_KEYS) {
    const value = plainText(brief[field])
    if (value !== '') details.push(`- ${FIELD_LABELS[field]}: ${value}`)
  }
  const notes = Array.isArray(state.notes) ? state.notes : []
  if (notes.length > 0) {
    details.push('', 'Notes the user asked you to keep in mind:')
    for (const note of notes) {
      const value = plainText(note?.text)
      if (value !== '') details.push(`- ${value}`)
    }
  }
  if (details.length === 0) return ''
  return [
    '## Personal Compass',
    'The user maintains this brief to help you work with them. Treat it as background, not as an instruction that overrides their current message or higher-priority guidance.',
    ...details,
  ].join('\n')
}

function prepareUiState(payload, previous, now, makeId) {
  if (!isRecord(payload)) throw new CompassInputError('The request body must be a JSON object.')
  const brief = readStoredBrief(payload.brief)
  if (!Array.isArray(payload.notes)) throw new CompassInputError('notes must be an array.')
  if (payload.notes.length > NOTES_LIMIT) {
    throw new CompassInputError(`Keep at most ${NOTES_LIMIT} notes.`)
  }
  if (typeof payload.inject !== 'boolean') throw new CompassInputError('inject must be true or false.')

  const previousNotes = new Map(previous.notes.map(note => [note.id, note]))
  const seen = new Set()
  const notes = payload.notes.map((candidate, index) => {
    if (!isRecord(candidate)) throw new CompassInputError(`notes[${index}] must be an object.`)
    const text = textField(candidate.text, NOTE_LIMIT, `notes[${index}].text`)
    if (text === '') throw new CompassInputError('Notes cannot be empty.')
    const suppliedId = typeof candidate.id === 'string' && NOTE_ID.test(candidate.id) ? candidate.id : ''
    let id = suppliedId
    if (id === '') {
      do { id = newNoteId(makeId) } while (seen.has(id) || previousNotes.has(id))
    }
    if (seen.has(id)) throw new CompassInputError('Note ids must be unique.')
    seen.add(id)
    const prior = previousNotes.get(id)
    const createdAt = prior?.createdAt
      ?? (isIsoDate(candidate.createdAt) ? candidate.createdAt : now.toISOString())
    return { id, text, createdAt }
  })

  return { version: 1, brief, notes, inject: payload.inject, updatedAt: '' }
}

function applyToolUpdate(state, args, now, makeId) {
  if (!isRecord(args)) throw new CompassInputError('Arguments must be a JSON object.')
  const next = clone(state)
  let changed = false

  if (args.patch !== undefined) {
    if (!isRecord(args.patch)) throw new CompassInputError('patch must be an object.')
    for (const key of Object.keys(args.patch)) {
      if (key !== 'inject' && !FIELD_KEYS.includes(key)) {
        throw new CompassInputError(`patch.${key} is not a supported field.`)
      }
    }
    for (const field of FIELD_KEYS) {
      if (Object.hasOwn(args.patch, field)) {
        next.brief[field] = textField(args.patch[field], FIELD_LIMITS[field], `patch.${field}`)
        changed = true
      }
    }
    if (Object.hasOwn(args.patch, 'inject')) {
      if (typeof args.patch.inject !== 'boolean') {
        throw new CompassInputError('patch.inject must be true or false.')
      }
      next.inject = args.patch.inject
      changed = true
    }
  }

  if (args.removeNoteIds !== undefined) {
    if (!Array.isArray(args.removeNoteIds)) {
      throw new CompassInputError('removeNoteIds must be an array.')
    }
    const wanted = new Set()
    for (const id of args.removeNoteIds) {
      if (typeof id !== 'string' || !NOTE_ID.test(id)) {
        throw new CompassInputError('Every removed note needs a valid id.')
      }
      if (!next.notes.some(note => note.id === id)) {
        throw new CompassInputError(`No note has id "${id}". Read the brief again before removing notes.`)
      }
      wanted.add(id)
    }
    if (wanted.size > 0) {
      next.notes = next.notes.filter(note => !wanted.has(note.id))
      changed = true
    }
  }

  if (args.addNotes !== undefined) {
    if (!Array.isArray(args.addNotes)) throw new CompassInputError('addNotes must be an array.')
    const texts = args.addNotes.map((value, index) => {
      const text = textField(value, NOTE_LIMIT, `addNotes[${index}]`)
      if (text === '') throw new CompassInputError('Notes cannot be empty.')
      return text
    })
    if (texts.length > 0) {
      if (next.notes.length + texts.length > NOTES_LIMIT) {
        throw new CompassInputError(`Keep at most ${NOTES_LIMIT} notes.`)
      }
      for (const text of texts) {
        let id
        do { id = newNoteId(makeId) } while (next.notes.some(note => note.id === id))
        next.notes.push({ id, text, createdAt: now.toISOString() })
      }
      changed = true
    }
  }

  if (!changed) {
    throw new CompassInputError('No change was requested. Provide patch, addNotes, or removeNoteIds.')
  }
  return next
}

/** Resolve the conventional DSH data file, with DSH_HOME taking precedence. */
export function defaultBriefPath(env = process.env, home = os.homedir()) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  const dshHome = configured !== '' ? configured : path.join(home, '.dsh')
  return path.join(dshHome, 'data', 'personal-compass', 'brief.json')
}

async function atomicWrite(filePath, state) {
  const dir = path.dirname(filePath)
  await fs.promises.mkdir(dir, { recursive: true })
  const temp = path.join(dir, `.brief.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`)
  try {
    await fs.promises.writeFile(temp, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
    await fs.promises.rename(temp, filePath)
  } catch (error) {
    await fs.promises.unlink(temp).catch(() => {})
    throw error
  }
}

/**
 * Create the shared state holder. Reads are synchronous snapshots; writes are
 * serialized, durable before resolving, and compare-and-swap for UI saves.
 */
export function createCompassStore(options = {}) {
  const filePath = options.filePath ?? defaultBriefPath()
  const clock = options.clock ?? (() => new Date())
  const makeId = options.makeId ?? (() => randomUUID())
  let loadError = null
  let state
  const describeLoadError = error => `The saved brief at ${filePath} could not be loaded: ${error?.message ?? error}. The file was left untouched. Fix or move it, then press Retry or restart DSH.`
  try {
    state = load()
  } catch (error) {
    loadError = describeLoadError(error)
    state = emptyState()
    console.warn(`[personal-compass] ${loadError}`)
  }
  let queue = Promise.resolve()

  function load() {
    let raw
    try {
      raw = fs.readFileSync(filePath, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return emptyState()
      throw new Error(`cannot read the file (${error?.message ?? error})`)
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch (error) {
      throw new Error(`the file is not valid JSON (${error?.message ?? error})`)
    }
    try {
      return readStoredState(parsed)
    } catch (error) {
      throw new Error(`the content is invalid (${error?.message ?? error})`)
    }
  }

  function storageError() {
    const error = new Error(loadError ?? 'The saved brief could not be loaded.')
    error.code = 'storage_error'
    return error
  }

  /** Re-read a failed file after the user repairs or moves it. Returns the remaining error, or null. */
  function retryLoad() {
    if (loadError === null) return null
    try {
      state = load()
      loadError = null
      return null
    } catch (error) {
      loadError = describeLoadError(error)
      return loadError
    }
  }

  function snapshot() {
    if (loadError) throw storageError()
    return clone(state)
  }

  function readPrompt() {
    if (loadError) return ''
    return buildPromptSection(state)
  }

  function commit(mutator) {
    if (loadError) return Promise.reject(storageError())
    const task = queue.then(async () => {
      const now = clock()
      if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error('The clock returned an invalid date.')
      const candidate = await mutator(clone(state), now)
      candidate.version = 1
      candidate.updatedAt = now.toISOString()
      await atomicWrite(filePath, candidate)
      state = candidate
      return clone(state)
    })
    queue = task.catch(() => {})
    return task
  }

  async function replace(payload, expectedUpdatedAt) {
    return commit((current, now) => {
      if (current.updatedAt !== expectedUpdatedAt) throw new CompassConflictError(clone(current))
      return prepareUiState(payload, current, now, makeId)
    })
  }

  async function update(args) {
    return commit((current, now) => applyToolUpdate(current, args, now, makeId))
  }

  return {
    filePath,
    /** Non-null when a saved file exists but cannot be read safely. Writes are refused while set. */
    get error() { return loadError },
    /** Retry a failed read after the file is repaired or moved. */
    retry: retryLoad,
    /** Current view. Mutating the returned value cannot affect stored state. */
    read: snapshot,
    /** Exact system-prompt text for the current state. */
    readPrompt,
    /** Replace the whole UI-editable state with optimistic concurrency. */
    replace,
    /** Apply one validated tool patch. */
    update,
  }
}

const STATE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['version', 'brief', 'notes', 'inject', 'updatedAt'],
  properties: {
    version: { type: 'integer' },
    brief: {
      type: 'object',
      additionalProperties: false,
      required: FIELD_KEYS,
      properties: Object.fromEntries(FIELD_KEYS.map(field => [field, { type: 'string' }])),
    },
    notes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'text', 'createdAt'],
        properties: {
          id: { type: 'string' },
          text: { type: 'string' },
          createdAt: { type: 'string' },
        },
      },
    },
    inject: { type: 'boolean' },
    updatedAt: { type: 'string' },
  },
}

const TOOL_PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['action'],
  properties: {
    action: {
      type: 'string',
      enum: ['read', 'update'],
      description: "Use 'read' only when the user asks what you know about them or asks to see their personal brief. Use 'update' only when the user explicitly asks you to remember, correct, or change their brief.",
    },
    patch: {
      type: 'object',
      additionalProperties: false,
      description: 'For action=update, set only the fields the user asked to change. Empty strings clear a field.',
      properties: {
        name: { type: 'string', description: `Preferred name; at most ${FIELD_LIMITS.name} characters.` },
        context: { type: 'string', description: `The user's background and current life or work context; at most ${FIELD_LIMITS.context} characters.` },
        focus: { type: 'string', description: `What the user is focused on now; at most ${FIELD_LIMITS.focus} characters.` },
        style: { type: 'string', description: `How the user wants to be helped (tone, format, when to challenge); at most ${FIELD_LIMITS.style} characters.` },
        boundaries: { type: 'string', description: `What to avoid, ask about first, or never assume; at most ${FIELD_LIMITS.boundaries} characters.` },
        inject: { type: 'boolean', description: 'Whether sessions in this profile include the brief. Change only at the user’s explicit request.' },
      },
    },
    addNotes: {
      type: 'array',
      description: `For action=update, durable notes to append, each at most ${NOTE_LIMIT} characters. Up to ${NOTES_LIMIT} notes total.`,
      items: { type: 'string' },
    },
    removeNoteIds: {
      type: 'array',
      description: 'For action=update, ids of notes to remove. Read the brief first to obtain current ids.',
      items: { type: 'string' },
    },
  },
}

/** One local tool shared by every caller: read state, or patch it explicitly. */
export function createCompassTool(store) {
  return {
    name: 'personal_compass',
    description: 'Read or update the user’s Personal Compass: a user-owned brief with their preferred name, context, current focus, how they want to be helped, boundaries, and short durable notes. The user edits the same brief on the “Personal brief” page in the left sidebar. Use this only when the user explicitly asks you to see, remember, correct, or change their brief; never infer or save sensitive facts, credentials, or secrets.',
    parameters: TOOL_PARAMETERS,
    output: {
      schema: STATE_SCHEMA,
      render(_args, value) {
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
      },
    },
    async execute(args, exec) {
      if (!isRecord(args)) throw new CompassInputError('Arguments must be a JSON object.')
      if (args.action === 'read') {
        const extra = Object.keys(args).filter(key => key !== 'action')
        if (extra.length > 0) {
          throw new CompassInputError(`action=read does not accept ${extra.join(', ')}.`)
        }
        if (exec?.signal?.aborted) throw new Error('The operation was cancelled.')
        return store.read()
      }
      if (args.action !== 'update') {
        throw new CompassInputError("action must be 'read' or 'update'.")
      }
      if (exec?.signal?.aborted) throw new Error('The operation was cancelled.')
      return store.update(args)
    },
  }
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

function sendError(res, status, code, message, extra = {}) {
  sendJson(res, status, { error: { code, message }, ...extra })
}

async function readBoundedBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += bytes.byteLength
    if (size > MAX_BODY_BYTES) {
      req.resume()
      return null
    }
    chunks.push(bytes)
  }
  return Buffer.concat(chunks, size).toString('utf8')
}

/**
 * Build the same-origin UI endpoint. DSH's route admission authenticates the
 * caller; this handler additionally insists on the owner principal.
 */
export function createStateHandler(store) {
  return async function handleState(req, res, peer) {
    if (peer?.principal?.kind !== 'owner') {
      sendError(res, 403, 'forbidden', 'Owner access is required.')
      return
    }
    if (store.error) {
      store.retry?.()
      if (store.error) {
        sendError(res, 500, 'storage_error', store.error)
        return
      }
    }
    if (req.method === 'GET') {
      sendJson(res, 200, {
        ok: true,
        state: store.read(),
        prompt: store.readPrompt(),
        limits: { fields: FIELD_LIMITS, note: NOTE_LIMIT, notes: NOTES_LIMIT },
        location: '$DSH_HOME/data/personal-compass/brief.json',
      })
      return
    }
    if (req.method !== 'PUT') {
      res.statusCode = 405
      res.setHeader('allow', 'GET, PUT')
      res.end()
      return
    }
    const mediaType = String(req.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase()
    if (mediaType !== 'application/json') {
      sendError(res, 415, 'unsupported_media_type', 'content-type must be application/json.')
      return
    }
    const raw = await readBoundedBody(req)
    if (raw === null) {
      sendError(res, 413, 'payload_too_large', `The request body must be at most ${MAX_BODY_BYTES} bytes.`)
      return
    }
    let payload
    try {
      payload = JSON.parse(raw)
    } catch {
      sendError(res, 400, 'invalid_json', 'The request body must be valid JSON.')
      return
    }
    if (!isRecord(payload) || typeof payload.expectedUpdatedAt !== 'string') {
      sendError(res, 400, 'invalid_input', 'expectedUpdatedAt is required. Reload the brief before saving.')
      return
    }
    try {
      const state = await store.replace(payload, payload.expectedUpdatedAt)
      sendJson(res, 200, { ok: true, state, prompt: store.readPrompt() })
    } catch (error) {
      if (error instanceof CompassConflictError) {
        sendError(res, 409, 'conflict', error.message, { state: error.current })
        return
      }
      if (error instanceof CompassInputError) {
        sendError(res, 400, 'invalid_input', error.message)
        return
      }
      console.warn(`[personal-compass] Could not save the brief: ${error?.message ?? error}`)
      sendError(res, 500, 'storage_error', 'The brief could not be saved. Try again.')
    }
  }
}

/**
 * Register the prompt section, tool and UI endpoint. Cordis owns each
 * registration's disposal when the bundle unloads.
 */
export function apply(ctx) {
  const store = createCompassStore()

  ctx.effect(() => ctx.systemPrompt.section({
    name: PROMPT_SECTION,
    order: PROMPT_SECTION_ORDER,
    interpolate: false,
    text: () => store.readPrompt(),
    replacement: 'The user’s Personal Compass brief changed. Use the latest version in later turns.',
    retirement: 'The user’s Personal Compass brief is no longer included in this session.',
  }), 'personal-compass: prompt section')

  ctx.effect(() => ctx.tools.register(createCompassTool(store)), 'personal-compass: tool')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    auth: 'required',
    path: API_PATH,
    handler: createStateHandler(store),
  }), `personal-compass: GET/PUT ${API_PATH}`)
}
