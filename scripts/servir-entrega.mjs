// servidor estático simples para testar entrega/Cinema3D.html
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const file = fileURLToPath(new URL('../entrega/Cinema3D.html', import.meta.url))
createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(readFileSync(file)) }).listen(5175)
