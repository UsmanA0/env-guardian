const vscode = require('vscode');

async function showUsages(usages, isCurrent) {
    const keys = [...usages.keys()].sort();

    if (keys.length === 0) {
        vscode.window.showInformationMessage('Чтения переменных окружения не найдены.');
        return;
    }

    const key = await vscode.window.showQuickPick(keys, {
        placeHolder: 'Выбери переменную окружения'
    });

    if (key === undefined) return;

    const items = usages.get(key).map(({ uri, range }) => ({
        label: `${vscode.workspace.asRelativePath(uri)}:${range.start.line + 1}`,
        description: `столбец ${range.start.character + 1}`,
        uri,
        range
    }));

    const item = await vscode.window.showQuickPick(items, {
        placeHolder: `Где используется ${key}`
    });

    if (!item) return;

    if (!isCurrent()) {
        vscode.window.showInformationMessage('Проект изменился. Повтори поиск.');
        return;
    }

    await vscode.window.showTextDocument(item.uri, {
        selection: item.range
    });
}

module.exports = { showUsages };