type ProgressStream = { isTTY?: boolean; write: (chunk: string) => unknown };

const BAR_WIDTH = 20;
const LOG_STEP_PERCENT = 10;
const CLEAR_LINE = "\r\x1b[K";

// Interactive terminals get one redrawn line; piped output (Coolify exec, logs) gets a line
// every 10% so it stays readable without flooding.
export function makeProgress(label: string, stream: ProgressStream = process.stderr) {
  let lastLoggedPercent = -LOG_STEP_PERCENT;

  return {
    update(done: number, total: number) {
      const percent = total === 0 ? 100 : Math.floor((done / total) * 100);
      const counts = `${done}/${total} (${percent}%)`;

      if (stream.isTTY) {
        const filled = Math.round((percent / 100) * BAR_WIDTH);
        const bar = "#".repeat(filled) + "-".repeat(BAR_WIDTH - filled);
        stream.write(`${CLEAR_LINE}${label} [${bar}] ${counts}${done === total ? "\n" : ""}`);
        return;
      }

      if (done === total || percent >= lastLoggedPercent + LOG_STEP_PERCENT) {
        lastLoggedPercent = percent;
        stream.write(`${label} ${counts}\n`);
      }
    },
    // Keeps messages from being glued to the redrawn bar; the next update redraws it.
    log(message: string) {
      stream.write(`${stream.isTTY ? CLEAR_LINE : ""}${message}\n`);
    },
  };
}
