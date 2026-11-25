const { execFile } = require('node:child_process');
const path = require('node:path');

function readPythonKeys(source) {
    const script = path.join(__dirname, 'python_keys.py');

    return new Promise((resolve, reject) => {
        const child = execFile('python3', ['-I', script], (error, stdout) => {
            if (error) {
                reject(error);
                return;
            }

            try {
                resolve(JSON.parse(stdout));
            } catch (parseError) {
                reject(parseError);
            }
        });

        child.stdin.on('error', reject);
        child.stdin.end(source);
    });
}

module.exports = { readPythonKeys };