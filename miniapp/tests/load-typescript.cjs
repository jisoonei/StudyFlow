const fs = require('node:fs')
const ts = require('typescript')
module.exports = function loadTypescript(file, dependencies = {}) {
  const source = fs.readFileSync(require.resolve(file), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  })
  const mod = {}
  new Function('exports', 'require', compiled.outputText)(mod, name => dependencies[name])
  return mod
}
