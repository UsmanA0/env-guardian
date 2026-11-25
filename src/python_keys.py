import ast
import json
import sys


def find_env_reads(source):
    reads = []
    lines = source.split("\n")
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Call) and node.args:
            if ast.unparse(node.func) not in ("os.getenv", "os.environ.get"):
                continue
            key = node.args[0]
        elif isinstance(node, ast.Subscript) and isinstance(node.ctx, ast.Load):
            if ast.unparse(node.value) != "os.environ":
                continue
            key = node.slice
        else:
            continue

        if isinstance(key, ast.Constant) and isinstance(key.value, str):
            read = {"key": key.value, "line": key.lineno}

            if key.lineno == key.end_lineno:
                line = lines[key.lineno - 1].encode("utf-8")
                literal = line[key.col_offset:key.end_col_offset].decode("utf-8")
                if literal in ('"' + key.value + '"', "'" + key.value + "'"):
                    prefix = line[:key.col_offset].decode("utf-8")
                    read["column"] = len(prefix.encode("utf-16-le")) // 2 + 1

            reads.append(read)

    return sorted(reads, key=lambda item: item["line"])


if __name__ == "__main__":
    result = find_env_reads(sys.stdin.read())
    print(json.dumps(result, ensure_ascii=False, indent=2))