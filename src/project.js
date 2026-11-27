const vscode = require('vscode');
const { parseEnvLines, parseEnvKeys } = require('./env');
const { readPythonKeys } = require('./python');

const excluded = '**/{.git,.venv,venv,node_modules,__pycache__,site-packages,build,dist}/**';

async function readText(uri) {
    const opened = vscode.workspace.textDocuments.find(
        document => document.uri.toString() === uri.toString()
    );

    if (opened) return opened.getText();

    try {
        const bytes = await vscode.workspace.fs.readFile(uri);
        return Buffer.from(bytes).toString('utf8');
    } catch (error) {
        if (error.code === 'FileNotFound') return undefined;
        throw error;
    }
}

function makeWarning(range, message) {
    const warning = new vscode.Diagnostic(
        range,
        message,
        vscode.DiagnosticSeverity.Warning
    );

    warning.source = 'Env Guardian';
    return warning;
}

function checkLocalEnv(template, declared, local) {
    if (local === undefined) {
        const range = new vscode.Range(0, 0, 0, 0);
        return [makeWarning(range, 'В корне проекта отсутствует файл .env.')];
    }

    const localKeys = parseEnvKeys(local);
    const rows = template.split(/\r?\n/);
    const warnings = [];

    for (const [key, line] of declared) {
        if (localKeys.has(key)) continue;

        const range = new vscode.Range(line, 0, line, rows[line].length);
        warnings.push(makeWarning(range, `${key} отсутствует в .env`));
    }

    return warnings;
}

async function scanProject(folder, isCurrent) {
    const templateUri = vscode.Uri.joinPath(folder.uri, '.env.example');
    const template = await readText(templateUri);
    if (template === undefined) return undefined;

    const declared = parseEnvLines(template);
    const localUri = vscode.Uri.joinPath(folder.uri, '.env');
    const local = await readText(localUri);
    const localWarnings = checkLocalEnv(template, declared, local);

    const diagnostics = [[templateUri, localWarnings]];
    const usages = new Map();
    const pattern = new vscode.RelativePattern(folder, '**/*.py');
    const files = await vscode.workspace.findFiles(pattern, excluded);
    let pythonWarnings = 0;

    files.sort((a, b) => a.path.localeCompare(b.path));

    for (const uri of files) {
        if (!isCurrent()) return undefined;

        const text = await readText(uri);
        if (text === undefined) continue;

        let reads;
        try {
            reads = await readPythonKeys(text);
        } catch (error) {
            const syntax = /(?:SyntaxError|IndentationError|TabError): ([^\n]+)/.exec(error.message);
            if (!syntax) throw error;

            const range = new vscode.Range(0, 0, 0, 0);
            diagnostics.push([uri, [makeWarning(range, `Файл пропущен: ${syntax[1]}`)]]);
            pythonWarnings++;
            continue;
        }

        const rows = text.split(/\r?\n/);
        const warnings = [];

        for (const read of reads) {
            const line = read.line - 1;
            const start = read.column ?? 0;
            const end = read.column === undefined
                ? rows[line].length
                : start + read.key.length;
            const range = new vscode.Range(line, start, line, end);

            if (!usages.has(read.key)) usages.set(read.key, []);
            usages.get(read.key).push({ uri, range });

            if (!declared.has(read.key)) {
                const issue = makeWarning(range, `${read.key} отсутствует в .env.example`);
                issue.code = read.key;
                warnings.push(issue);
            }
        }

        diagnostics.push([uri, warnings]);
        pythonWarnings += warnings.length;
    }

    return { diagnostics, usages, pythonWarnings, envWarnings: localWarnings.length };
}

module.exports = { scanProject };