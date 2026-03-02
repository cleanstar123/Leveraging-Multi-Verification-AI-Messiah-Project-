import { execFile } from "child_process";
import { writeFileSync, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

function detectLanguage(code) {
    const pythonPatterns = /\b(import\s+\w|from\s+\w+\s+import|def\s+\w+|print\s*\(|elif\s|except\s)/;
    return pythonPatterns.test(code) ? "python" : "javascript";
}

export function executeCode(code) {
    const language = detectLanguage(code);
    const ext = language === "python" ? ".py" : ".js";
    const cmd = language === "python" ? "python" : "node";
    const tempFile = join(tmpdir(), `messiah-exec-${Date.now()}${ext}`);

    writeFileSync(tempFile, code);

    const start = Date.now();

    return new Promise((resolve) => {
        execFile(cmd, [tempFile], { timeout: 5000 }, (error, stdout, stderr) => {
            const executionTime = Date.now() - start;

            try { unlinkSync(tempFile); } catch {}

            if (error) {
                resolve({
                    language,
                    output: stdout || "",
                    error: error.killed ? "실행 시간 초과 (5초)" : stderr || error.message,
                    success: false,
                    executionTime,
                });
            } else {
                resolve({
                    language,
                    output: stdout,
                    error: null,
                    success: true,
                    executionTime,
                });
            }
        });
    });
}