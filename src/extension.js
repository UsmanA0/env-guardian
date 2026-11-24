const vscode = require('vscode');

function activate(context) {
    const command = vscode.commands.registerCommand('envGuardian.check', () => {
        vscode.window.showInformationMessage('Env Guardian запущен');
    });

    context.subscriptions.push(command);
}

module.exports = { activate };