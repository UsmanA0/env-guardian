const vscode = require('vscode');
const { parseEnvKeys } = require('./env');

function activate(context) {
    const command = vscode.commands.registerCommand('envGuardian.check', async () => {
        const folders = vscode.workspace.workspaceFolders ?? [];

        if (folders.length !== 1) {
            vscode.window.showWarningMessage('Открой одну папку проекта.');
            return;
        }

        const template = vscode.Uri.joinPath(folders[0].uri, '.env.example');

        try {
            const bytes = await vscode.workspace.fs.readFile(template);
            const text = Buffer.from(bytes).toString('utf8');
            const keys = parseEnvKeys(text);

            vscode.window.showInformationMessage(`Ключей в .env.example: ${keys.size}`);
        } catch (error) {
            if (error.code === 'FileNotFound') {
                vscode.window.showWarningMessage('В корне папки нет .env.example.');
                return;
            }

            vscode.window.showErrorMessage(`Не удалось прочитать .env.example: ${error.message}`);
        }
    });

    context.subscriptions.push(command);
}

module.exports = { activate };