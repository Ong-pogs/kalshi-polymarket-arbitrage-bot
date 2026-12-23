import Predictefy from '@predictefy/sdk'
import { parseArgs } from 'node:util'
import { savedData } from './saved.js'
import { scan, watch } from './run.js'
import { printer } from './print.js'

let clean = String
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true, options: { 'max-pairs': { type: 'string', default: '25' } }
  })
  const maxPairs = Number(values['max-pairs'])
  if (!Number.isSafeInteger(maxPairs) || maxPairs < 1) throw Error('Use a positive integer for --max-pairs.')
  const [mode] = positionals
  if (mode === 'demo') {
    const options = { ...savedData(), maxPairs }
    await scan(options)
    await watch({ ...options, passes: 1 })
    return
  }
  if (!['watch', 'scan'].includes(mode)) throw Error('Choose scan, watch or demo.')
  if (!process.env.PREDICTEFY_API_KEY) throw Error('Missing Predictefy API key.')
  clean = value => String(value).replaceAll(process.env.PREDICTEFY_API_KEY, '[redacted]')
  const client = new Predictefy({ apiKey: process.env.PREDICTEFY_API_KEY })
  if (mode === 'watch') await watch({ client, maxPairs, clean })
  else await scan({ client, maxPairs, clean, directory: '.runtime' })
}

main().catch(error => {
  printer(console.error, clean)(error.message)
  process.exitCode = 1
})
