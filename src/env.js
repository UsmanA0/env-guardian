function parseEnvKeys(text) {
    const keys = new Set();

    for (const line of text.split(/\r?\n/)) {
        const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);

        if (match) {
            keys.add(match[1]);
        }
    }

    return keys;
}

module.exports = { parseEnvKeys };