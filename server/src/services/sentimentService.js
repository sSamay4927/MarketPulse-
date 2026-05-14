const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

function resolvePythonCommand() {
  if (process.env.PYTHON_PATH) {
    return process.env.PYTHON_PATH;
  }

  if (process.platform === 'win32') {
    const localPythonPath = path.join(
      process.env.LOCALAPPDATA || '',
      'Programs',
      'Python',
      'Python312',
      'python.exe'
    );

    if (localPythonPath && fs.existsSync(localPythonPath)) {
      return localPythonPath;
    }
  }

  return 'python';
}

/**
 * Analyze headlines using FinBERT via Python child_process.
 * @param {string[]} headlines - array of text strings
 * @returns {Promise<Array>} results [{ headline, label, score }]
 */
async function analyzeSentiment(headlines) {
  if (!Array.isArray(headlines) || headlines.length === 0) {
    return [];
  }

  const pythonCommand = resolvePythonCommand();
  const scriptPath = path.join(__dirname, '../../../ml/sentiment.py');

  return new Promise((resolve, reject) => {
    const pythonProcess = spawn(pythonCommand, [scriptPath], {
      cwd: path.join(__dirname, '../../..'),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    pythonProcess.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    pythonProcess.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    pythonProcess.on('error', (error) => {
      reject(new Error(`Failed to start Python process: ${error.message}`));
    });

    pythonProcess.on('close', (code) => {
      if (code !== 0) {
        const message = stderr.trim() || stdout.trim() || `Python process exited with code ${code}`;
        reject(new Error(message));
        return;
      }

      try {
        const parsed = JSON.parse(stdout);

        if (parsed?.error) {
          reject(new Error(parsed.error));
          return;
        }

        if (!Array.isArray(parsed)) {
          reject(new Error('Unexpected sentiment analysis response format.'));
          return;
        }

        resolve(parsed);
      } catch (error) {
        reject(new Error(`Failed to parse Python output: ${error.message}`));
      }
    });

    pythonProcess.stdin.write(JSON.stringify(headlines));
    pythonProcess.stdin.end();
  });
}

module.exports = { analyzeSentiment };
