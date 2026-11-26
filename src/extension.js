const vscode = require('vscode');
const { parseEnvLines, parseEnvKeys } = require('./env');
const { readPythonKeys } = require('./python');
const { provideCodeActions } = require('./quickFixes');


async function openIfExists(uri) {
    const opened = vscode.workspace.textDocuments.find(
        document => document.uri.toString() === uri.toString()
    );

    if (opened) return opened;

    try {
        await vscode.workspace.fs.stat(uri);
    } catch (error) {
        if (error.code === 'FileNotFound') return undefined;
        throw error;
    }

    return vscode.workspace.openTextDocument(uri);
}

function checkLocalEnv(template, declared, localEnv) {
    if (!localEnv) {
        const issue = new vscode.Diagnostic(
            new vscode.Range(0, 0, 0, 0),
            'В корне проекта отсутствует файл .env.',
            vscode.DiagnosticSeverity.Warning
        );
        issue.source = 'Env Guardian';
        return [issue];
    }

    const localKeys = parseEnvKeys(localEnv.getText());
    const warnings = [];

    for (const [key, line] of declared) {
        if (localKeys.has(key)) continue;

        const issue = new vscode.Diagnostic(
            template.lineAt(line).range,
            `${key} объявлен в .env.example, но отсутствует в .env`,
            vscode.DiagnosticSeverity.Warning
        );

        issue.source = 'Env Guardian';
        warnings.push(issue);
    }

    return warnings;
}

async function checkPythonFile(document, declared) {
    const reads = await readPythonKeys(document.getText());
    const warnings = [];

    for (const read of reads) {
        if (declared.has(read.key)) continue;

        const line = document.lineAt(read.line - 1);
        const range = read.column === undefined
            ? line.range
            : new vscode.Range(
                line.lineNumber, read.column,
                line.lineNumber, read.column + read.key.length
            );

        const issue = new vscode.Diagnostic(
            range,
            `${read.key} отсутствует в .env.example`,
            vscode.DiagnosticSeverity.Warning
        );

        issue.source = 'Env Guardian';
        issue.code = read.key;
        warnings.push(issue);
    }

    return warnings;
}

async function checkProject(problems) {
    const folders = vscode.workspace.workspaceFolders ?? [];

    if (folders.length !== 1) {
        vscode.window.showWarningMessage('Открой одну папку проекта.');
        return;
    }

    problems.clear();

    const folder = folders[0];
    const templateUri = vscode.Uri.joinPath(folder.uri, '.env.example');
    const template = await openIfExists(templateUri);

    if (!template) {
        vscode.window.showWarningMessage('В корне проекта нет .env.example.');
        return;
    }

    const declared = parseEnvLines(template.getText());
    const localUri = vscode.Uri.joinPath(folder.uri, '.env');
    const localEnv = await openIfExists(localUri);
    const envWarnings = checkLocalEnv(template, declared, localEnv);
    problems.set(templateUri, envWarnings);

    const pattern = new vscode.RelativePattern(folder, '**/*.py');
    const exclude = '**/{.venv,venv,node_modules,__pycache__,build,dist}/**';
    const files = await vscode.workspace.findFiles(pattern, exclude);
    let pythonCount = 0;

    for (const uri of files) {
        const document = await vscode.workspace.openTextDocument(uri);
        const warnings = await checkPythonFile(document, declared);
        problems.set(uri, warnings);
        pythonCount += warnings.length;
    }

    vscode.window.showInformationMessage(
        `Проверено Python-файлов: ${files.length}. ` +
        `Предупреждений в Python: ${pythonCount}, по .env: ${envWarnings.length}.`
    );
}

function activate(context) {
    const problems = vscode.languages.createDiagnosticCollection('envGuardian');

    const command = vscode.commands.registerCommand('envGuardian.check', async () => {
        try {
            await checkProject(problems);
        } catch (error) {
            vscode.window.showErrorMessage(`Проверка прервана: ${error.message}`);
        }
    });

    const fixes = vscode.languages.registerCodeActionsProvider(
        { scheme: 'file', pattern: '**/*.py' },
        { provideCodeActions },
        { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }
    );

    context.subscriptions.push(command, problems, fixes);
}

module.exports = { activate };