function oneEdit(a, b) {
    if (a.length > b.length) return oneEdit(b, a);
    if (b.length - a.length > 1 || a === b) return false;

    let i = 0;
    while (i < a.length && a[i] === b[i]) {
        i++;
    }

    if (a.length < b.length) {
        return a.slice(i) === b.slice(i + 1);
    }

    if (a.slice(i + 1) === b.slice(i + 1)) {
        return true;
    }

    return a[i] === b[i + 1] &&
        a[i + 1] === b[i] &&
        a.slice(i + 2) === b.slice(i + 2);
}

function suggestKey(key, declared) {
    const matches = [...declared].filter(name => oneEdit(key, name));
    return matches.length === 1 ? matches[0] : undefined;
}

module.exports = { suggestKey };