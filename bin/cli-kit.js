// Small helpers shared by the command line: argument parsing and one JSON file per record.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function parse(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (!a.startsWith('--')) { args._.push(a); continue }
    const key = a.slice(2)
    const value = argv[i + 1]
    const v = value === undefined || value.startsWith('--') ? true : (i += 1, value)
    if (key in args) args[key] = [].concat(args[key], v)
    else args[key] = v
  }
  return args
}

export function fileStore(envName, folder) {
  const home = () => process.env[envName] || join(process.cwd(), folder)
  const fileFor = (id) => {
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(String(id))) throw new Error('Record ids use letters, numbers, - and _')
    return join(home(), `${id}.json`)
  }
  return {
    exists: (id) => existsSync(fileFor(id)),
    load(id, hint) {
      const file = fileFor(id)
      if (!existsSync(file)) throw new Error(`No record ${id}. ${hint}`)
      return JSON.parse(readFileSync(file, 'utf8'))
    },
    save(id, value) {
      const file = fileFor(id)
      mkdirSync(home(), { recursive: true })
      writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2))
      renameSync(`${file}.tmp`, file)
    },
  }
}

export function run(main) {
  try {
    const out = main(parse(process.argv.slice(2)))
    if (out !== undefined) console.log(out)
  } catch (error) {
    console.error(error.code ? `${error.code}: ${error.message}` : error.message)
    process.exitCode = 1
  }
}
