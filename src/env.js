/** Возвращает имя ключа и номер строки его первого объявления. */
function parseEnvLines(text) {
    const lines = new Map();
    const rows = text.split(/\r?\n/);

    for (let i = 0; i < rows.length; i++) {
        const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(rows[i]);

        if (match && !lines.has(match[1])) {
            lines.set(match[1], i);
        }
    }

    return lines;
}

function parseEnvKeys(text) {
    return new Set(parseEnvLines(text).keys());
}

module.exports = { parseEnvLines, parseEnvKeys };