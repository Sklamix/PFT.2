/**
 * Field-by-field schema check.
 *
 * A column that exists in `prisma/schema.prisma` but not in the database shows up
 * later as a confusing runtime error ("column User.x does not exist"), so check
 * it deliberately after any schema change.
 *
 *   node --experimental-transform-types --import ./scripts/ts-resolve.mjs \
 *        scripts/schema-check.mjs
 *
 * Exits non-zero when a model field has no column, so it can gate a bootstrap.
 */
import { config } from 'dotenv'
import { readFileSync } from 'node:fs'

config({ path: '.env.local' })
config({ path: '.env.development.local', override: true })

const SCALARS = new Set([
  'Json', 'Decimal', 'String', 'Int', 'Float', 'Boolean', 'DateTime', 'BigInt', 'Bytes',
])

const schema = readFileSync('prisma/schema.prisma', 'utf8')
const models = []
const modelRe = /^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm

for (const match of schema.matchAll(modelRe)) {
  const [, name, body] = match
  const mapMatch = body.match(/@@map\("([^"]+)"\)/)
  const fields = []
  for (const raw of body.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('//') || line.startsWith('@@')) continue
    const field = line.match(/^(\w+)\s+([\w[\]]+)/)
    if (!field) continue
    const mapped = line.match(/@map\("([^"]+)"\)/)
    fields.push({ field: field[1], type: field[2], column: mapped ? mapped[1] : field[1] })
  }
  models.push({ name, table: mapMatch ? mapMatch[1] : name, fields })
}

const modelNames = new Set(models.map((model) => model.name))

const { PrismaClient } = await import('@prisma/client')
const prisma = new PrismaClient({ log: [] })

let columns
try {
  columns = await prisma.$queryRaw`
    SELECT table_name AS "table", column_name AS "column"
    FROM information_schema.columns
    WHERE table_schema = 'public'
  `
} catch (error) {
  console.error('[schema-check] could not read the database:', String(error.message).split('\n')[0])
  await prisma.$disconnect()
  process.exit(1)
}
await prisma.$disconnect()

const db = new Map()
for (const row of columns) {
  if (!db.has(row.table)) db.set(row.table, new Set())
  db.get(row.table).add(row.column)
}

let problems = 0
for (const model of models) {
  const cols = db.get(model.table)
  if (!cols) {
    console.log(`MISSING TABLE  ${model.table}`)
    problems++
    continue
  }
  for (const field of model.fields) {
    const base = field.type.replace(/[[\]?]/g, '')
    if (modelNames.has(base) || !SCALARS.has(base)) continue // relation, no column
    if (!cols.has(field.column)) {
      console.log(`MISSING COLUMN ${model.table}.${field.column}`)
      problems++
    }
  }
  for (const column of cols) {
    if (!model.fields.some((field) => field.column === column)) {
      console.log(`EXTRA COLUMN   ${model.table}.${column}`)
    }
  }
}

console.log(
  problems === 0
    ? `SCHEMA MATCHES: ${models.length} models, every field has a column`
    : `PROBLEMS: ${problems}`,
)
process.exit(problems === 0 ? 0 : 1)
