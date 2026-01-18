# Telemetry Symphony - Plugin
This is the local Node.js server that acts as a bridge between the iRacing simulator and the Data-Driven Race Engineer desktop application. It reads live telemetry, manages a local database for your setup history and preferences, and streams data to the front-end application.

**Important**: This plugin is now managed by the main Electron application. All installation and startup commands should be run from the **root directory** of the project, not from within this `iracing-plugin` folder.

---

## Getting Started (Windows Guide)

### 1. Prerequisites (One-Time Setup)

You will need **three** things installed on your system before installing the app:

1.  **Node.js**: Download and install the **LTS (Long-Term Support)** version from the official **[Node.js website](https://nodejs.org/)**.
2.  **Python**: Download and install a recent version of Python (3.8 or newer) from the **[Python website](https://www.python.org/)**. **Important**: During installation, make sure to check the box that says **"Add Python to PATH"**. This is required for the local Text-to-Speech engine.
3.  **C++ Build Tools**: The plugin needs to compile a small component to connect to iRacing. The easiest way to get these tools is by installing them with Visual Studio.
    -   Download the free **"Visual Studio 2022 Community"** from Microsoft.
    -   When you run the installer, check the box for the **"Desktop development with C++"** workload.
    -   Complete the installation. A computer restart is recommended.

### 2. Installation (One-Time Setup)

Once the prerequisites are installed:

1.  **Open a Command Prompt or PowerShell** in the **ROOT FOLDER** of the `data-driven-race-engineer` project.
2.  **Install All Dependencies:** In the Command Prompt, run the following single command from the root folder. This will download Electron, all web app and plugin dependencies, and automatically compile the necessary native modules for iRacing integration and the local TTS engine.
    ```cmd
    npm install
    ```
    Wait for it to complete. This may take a few minutes as it compiles native modules. If you see errors, please see the **Troubleshooting** section below.

### 3. How to Use (Every Time You Race)

1.  **Launch the App:** From the **ROOT FOLDER** of the project, run:
    ```cmd
    npm start
    ```
    This single command will launch the Telemetry Symphony desktop application and automatically start the iRacing plugin server in the background.
2.  **Start iRacing:** Launch iRacing and enter a session. The application will automatically connect and show live data.

### 4. Troubleshooting

If `npm install` fails with errors about **`node-gyp`**, Python, or **`MSB8020`** (missing Windows SDK), it's almost always because the **C++ Build Tools** from the prerequisites step are missing or weren't installed correctly.

**To fix this**:
1.  Run the **"Visual Studio Installer"** from your Start Menu.
2.  Click **"Modify"** on your Visual Studio 2022 installation.
3.  Go to the **"Workloads"** tab.
4.  Ensure the **"Desktop development with C++"** workload is checked.
5.  On the right-hand side, under "Installation details," make sure the latest **"Windows SDK"** is also checked.
6.  Click the **"Modify"** button at the bottom right to install any missing components.
7.  **Restart your computer** after the installation is complete.
8.  Delete the main `node_modules` folder in the project root and try running `npm install` again in a **new** command prompt from the root folder.

### 🎵 Tuning Your Instruments (`NODE_MODULE_VERSION` Mismatch)

If you update Node.js or Electron, you might see an error about `NODE_MODULE_VERSION` when launching the app. This means a native module (like for the iRacing SDK) needs to be re-tuned (recompiled) for the new version.

**To fix this**:
1.  Navigate to the **ROOT FOLDER** of the project in your command prompt.
2.  Run the conductor's cue to re-tune all native instruments:
    ```cmd
    npm run rebuild:electron
    ```
    This command will recompile any native modules against Electron's specific Node.js version, bringing them back into harmony. After it completes, you should be able to start the app successfully.

### 🎙️ Voice Feedback (Text-to-Speech)

The Telemetry Symphony supports two modes for voice feedback, selectable in the **Plugin Tools** tab:

1.  **High-Quality Cloud Voice (Azure)**: Provides the most realistic and expressive voice for the AI Race Coach. This requires an API key from Azure Speech Services.
2.  **Free Local Voice (RealtimeTTS)**: For offline use or for those who prefer a free option, the app includes an integrated open-source TTS engine. This provides a more robotic but very fast "radio-style" voice. The plugin will attempt to start this server automatically when you select it.

> **Credits**: The local TTS engine is powered by the excellent open-source **[RealtimeTTS by KoljaB](https://github.com/KoljaB/RealtimeTTS)**. Thank you for your contribution to the community!

---
*This symphony was composed in collaboration with you, the driver.*