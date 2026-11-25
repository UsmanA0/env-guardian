const vscode = require('vscode');
const { parseEnvKeys } = require('./env');

async function provideCodeActions(document, range, context) {
    const issues = context.diagnostics.filter(issue =>
        issue.source === 'Env Guardian' &&
        typeof issue.code === 'string' &&
        /^[A-Za-z_][A-Za-z0-9_]*$/.test(issue.code)
    );

    if (issues.length === 0) return [];

    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (!folder) return [];

    const uri = vscode.Uri.joinPath(folder.uri, '.env.example');
    const template = await vscode.workspace.openTextDocument(uri);
    const text = template.getText();
    const keys = parseEnvKeys(text);
    const eol = template.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
    const separator = text.length > 0 && !text.endsWith('\n') ? eol : '';
    const end = template.positionAt(text.length);
    const actions = [];

    for (const issue of issues) {
        const key = issue.code;
        if (keys.has(key)) continue;

        const action = new vscode.CodeAction(
            `Добавить ${key} в .env.example`,
            vscode.CodeActionKind.QuickFix
        );

        action.diagnostics = [issue];
        action.edit = new vscode.WorkspaceEdit();
        action.edit.insert(uri, end, separator + key + '=' + eol);
        action.command = {
            command: 'envGuardian.check',
            title: 'Повторить проверку'
        };

        actions.push(action);
        keys.add(key);
    }

    return actions;
}

module.exports = { provideCodeActions };