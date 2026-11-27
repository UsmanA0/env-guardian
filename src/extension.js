const vscode = require('vscode');
const { scanProject } = require('./project');
const { showUsages } = require('./usages');
const { provideCodeActions } = require('./quickFixes');

function activate(context) {
    const problems = vscode.languages.createDiagnosticCollection('envGuardian');
    let timer;
    let revision = 0;

    async function check(mode) {
        clearTimeout(timer);
        const current = ++revision;
        const folders = vscode.workspace.workspaceFolders ?? [];

        if (folders.length !== 1 || folders[0].uri.scheme !== 'file') {
            problems.clear();
            if (mode !== 'auto') {
                vscode.window.showWarningMessage('Открой одну локальную папку проекта.');
            }
            return;
        }

        try {
            const result = await scanProject(folders[0], () => current === revision);
            if (current !== revision) return;

            problems.clear();

            if (!result) {
                if (mode !== 'auto') {
                    vscode.window.showWarningMessage('В корне проекта нужен .env.example.');
                }
                return;
            }

            problems.set(result.diagnostics);

            if (mode === 'manual') {
                vscode.window.showInformationMessage(
                    `Предупреждений в Python: ${result.pythonWarnings}, по .env: ${result.envWarnings}.`
                );
            }

            return result;
        } catch (error) {
            if (current !== revision) return;
            problems.clear();

            const message = error.code === 'ENOENT'
                ? 'Не удалось запустить python3.'
                : error.message;

            if (mode === 'auto') {
                console.error('Env Guardian:', message);
            } else {
                vscode.window.showErrorMessage(`Env Guardian: ${message}`);
            }
        }
    }

    function scheduleCheck() {
        revision++;
        clearTimeout(timer);
        timer = setTimeout(() => check('auto'), 500);
    }

    function onFileChanged(uri) {
        if (!vscode.workspace.getWorkspaceFolder(uri)) return;

        const path = vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');

        if (path === '.env' || path === '.env.example') {
            scheduleCheck();
            return;
        }

        const excluded = /(^|\/)(\.git|\.venv|venv|node_modules|__pycache__|site-packages|build|dist)\//;
        if (path.endsWith('.py') && !excluded.test(path)) scheduleCheck();
    }

    const watcher = vscode.workspace.createFileSystemWatcher('**/{*.py,.env,.env.example}');

    context.subscriptions.push(
        problems,
        watcher,
        watcher.onDidCreate(onFileChanged),
        watcher.onDidChange(onFileChanged),
        watcher.onDidDelete(onFileChanged),
        vscode.workspace.onDidSaveTextDocument(doc => onFileChanged(doc.uri)),
        vscode.workspace.onDidChangeWorkspaceFolders(scheduleCheck),
        vscode.commands.registerCommand('envGuardian.check', () => check('manual')),
        vscode.commands.registerCommand('envGuardian.usages', async () => {
            const result = await check('navigation');
            if (!result) return;

            const current = revision;
            await showUsages(result.usages, () => current === revision);
        }),
        vscode.languages.registerCodeActionsProvider(
            { scheme: 'file', pattern: '**/*.py' },
            { provideCodeActions },
            { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }
        ),
        {
            dispose() {
                revision++;
                clearTimeout(timer);
            }
        }
    );

    scheduleCheck();
}

module.exports = { activate };