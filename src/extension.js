const vscode = require('vscode');
const { parseEnvKeys } = require('./env');
const { readPythonKeys } = require('./python');
const { provideCodeActions } = require('./quickFixes');

async function checkProject(problems) {
    const folders = vscode.workspace.workspaceFolders ?? [];

    if (folders.length !== 1) {
        vscode.window.showWarningMessage('Открой одну папку проекта.');
        return;
    }

    problems.clear();

    const folder = folders[0];
    const template = vscode.Uri.joinPath(folder.uri, '.env.example');
    let declaredKeys;

    try {
        const templateDocument = await vscode.workspace.openTextDocument(template);
        declaredKeys = parseEnvKeys(templateDocument.getText());
    } catch (error) {
        const message = error.code === 'FileNotFound'
            ? 'В корне проекта нет .env.example.'
            : `Не удалось прочитать .env.example: ${error.message}`;
        vscode.window.showWarningMessage(message);
        return;
    }

    const pattern = new vscode.RelativePattern(folder, '**/*.py');
    const exclude = '**/{.venv,venv,node_modules,__pycache__,build,dist}/**';
    const files = await vscode.workspace.findFiles(pattern, exclude);
    let missingCount = 0;

    for (const uri of files) {
        const document = await vscode.workspace.openTextDocument(uri);
        const reads = await readPythonKeys(document.getText());
        const warnings = [];

        for (const read of reads) {
            if (declaredKeys.has(read.key)) {
                continue;
            }

            const line = document.lineAt(read.line - 1);
            const range = read.column === undefined
                ? line.range
                : new vscode.Range(line.lineNumber, read.column,
                                    line.lineNumber, read.column + read.key.length);
            const warning = new vscode.Diagnostic(
                range,
                `${read.key} отсутствует в .env.example`,
                vscode.DiagnosticSeverity.Warning
            );

            warning.source = 'Env Guardian';
            warning.code = read.key;
            warnings.push(warning);
        }

        problems.set(uri, warnings);
        missingCount += warnings.length;
    }

    vscode.window.showInformationMessage(
        `Проверено Python-файлов: ${files.length}. Предупреждений: ${missingCount}.`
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