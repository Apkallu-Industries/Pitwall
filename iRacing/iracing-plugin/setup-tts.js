// iracing-plugin/setup-tts.js
import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

console.log('--- Running Post-Install TTS Setup ---');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ttsDir = path.join(__dirname, 'RealtimeTTS');
const gitUrl = 'https://github.com/KoljaB/RealtimeTTS.git';

if (fs.existsSync(ttsDir)) {
  console.log('✅ RealtimeTTS engine already found. Skipping clone.');
  process.exit(0);
}

console.log('➡️ Cloning RealtimeTTS engine from GitHub...');
console.log(`   This may take a moment. Source: ${gitUrl}`);

const cloneTarget = path.relative(process.cwd(), ttsDir);

exec(`git clone ${gitUrl} "${cloneTarget}"`, (err, stdout, stderr) => {
  if (err) {
    console.error('❌ Failed to clone RealtimeTTS repository.');
    console.error(stderr);
    console.log('   Please ensure Git is installed and in your system PATH.');
    process.exit(1);
  }
  
  console.log('✅ RealtimeTTS cloned successfully.');
  console.log('➡️ Installing Python dependencies for RealtimeTTS...');
  console.log('   This requires Python and pip. The script will now run `pip install -r requirements.txt`.');
  
  exec('pip install -r requirements.txt', { cwd: ttsDir }, (err, stdout, stderr) => {
     if (err) {
       console.error('❌ Failed to install RealtimeTTS Python dependencies.');
       console.error(stderr);
       console.log('   Please ensure you have Python and pip installed and in your system PATH.');
       console.log('   You may need to run `pip install -r requirements.txt` manually inside the `iracing-plugin/RealtimeTTS` directory.');
       process.exit(1);
     }
     console.log('✅ RealtimeTTS dependencies installed.');
     console.log('--- Post-Install TTS Setup Complete ---');
     process.exit(0);
  });
});
