const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { spawn } = require('node:child_process');

const APP_ROOT = path.resolve(__dirname, '..');
const TOOLS_DIR = app.isPackaged ? path.join(process.resourcesPath, 'tools') : path.join(APP_ROOT, 'tools');
const LOCAL_PLANTUML_JAR = path.join(TOOLS_DIR, 'plantuml.jar');
const LOCAL_JAVA_EXE = path.join(TOOLS_DIR, 'jre', 'bin', 'java.exe');
const APP_ICON = path.join(APP_ROOT, 'assets', 'app-icon.ico');
const APP_VERSION = app.getVersion();

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 900,
    minHeight: 620,
    title: 'PlantUML Local Viewer',
    icon: APP_ICON,
    backgroundColor: '#f6f7fb',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.whenReady().then(createApplicationMenu);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

ipcMain.handle('file:open', async () => {
  return openPlantUmlFileDialog();
});

ipcMain.handle('file:load-path', async (_event, filePath) => {
  return loadPlantUmlFile(filePath);
});

ipcMain.handle('diagram:render', async (_event, source) => {
  return renderPlantUml(source);
});

async function openPlantUmlFileDialog() {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'PlantUMLファイルを開く',
    properties: ['openFile'],
    filters: [
      { name: 'PlantUML', extensions: ['pu', 'puml', 'plantuml', 'iuml'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  return loadPlantUmlFile(result.filePaths[0]);
}

function createApplicationMenu() {
  const template = [
    {
      label: 'ファイル',
      submenu: [
        {
          label: '開く...',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const file = await openPlantUmlFileDialog();
            if (file) {
              mainWindow.webContents.send('menu:file-opened', file);
            }
          }
        },
        {
          label: '再読込',
          accelerator: 'F5',
          click: () => {
            mainWindow.webContents.send('menu:reload-current');
          }
        },
        { type: 'separator' },
        {
          label: '閉じる',
          accelerator: 'CmdOrCtrl+W',
          role: 'close'
        }
      ]
    },
    {
      label: '表示',
      submenu: [
        { label: '拡大', accelerator: 'CmdOrCtrl+Plus', role: 'zoomIn' },
        { label: '縮小', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        {
          label: '倍率をリセット',
          accelerator: 'CmdOrCtrl+0',
          click: () => {
            mainWindow.webContents.setZoomFactor(1);
            mainWindow.webContents.send('menu:reset-diagram-zoom');
          }
        }
      ]
    },
    {
      label: 'ヘルプ',
      submenu: [
        {
          label: 'このアプリについて',
          click: () => {
            showAboutDialog();
          }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function showAboutDialog() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'PlantUML Local Viewer について',
    message: `PlantUML Local Viewer ${APP_VERSION}`,
    detail: [
      'PC上で .pu / .puml ファイルを開き、PlantUMLシーケンス図を表示するローカルビューアです。',
      '',
      'PlantUML JARとアプリ専用JREを同梱して、図をローカルでSVG生成します。',
      '',
      'Copyright (c) 2026'
    ].join('\n'),
    buttons: ['OK'],
    icon: APP_ICON
  });
}

async function loadPlantUmlFile(filePath) {
  let content;

  try {
    content = await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      const notFoundError = new Error(`ファイルが見つかりません: ${filePath}`);
      notFoundError.code = 'FILE_NOT_FOUND';
      throw notFoundError;
    }

    throw error;
  }

  return {
    path: filePath,
    name: path.basename(filePath),
    content
  };
}

async function renderPlantUml(source) {
  const command = await getPlantUmlCommand();
  const output = await runPlantUml(command, source);

  return {
    format: 'svg',
    content: output
  };
}

async function getPlantUmlCommand() {
  try {
    await fs.access(LOCAL_PLANTUML_JAR);
    const javaExecutable = await getJavaExecutable();

    return {
      executable: javaExecutable,
      args: ['-jar', LOCAL_PLANTUML_JAR, '-tsvg', '-pipe'],
      label: `${javaExecutable} -jar ${LOCAL_PLANTUML_JAR}`
    };
  } catch (_error) {
    return {
      executable: 'plantuml',
      args: ['-tsvg', '-pipe'],
      label: 'plantuml'
    };
  }
}

async function getJavaExecutable() {
  try {
    await fs.access(LOCAL_JAVA_EXE);
    return LOCAL_JAVA_EXE;
  } catch (_error) {
    return 'java';
  }
}

function runPlantUml(command, source) {
  return new Promise((resolve, reject) => {
    const child = spawn(command.executable, command.args, {
      windowsHide: true
    });

    const stdout = [];
    const stderr = [];

    child.stdout.on('data', (chunk) => stdout.push(chunk));
    child.stderr.on('data', (chunk) => stderr.push(chunk));

    child.on('error', (error) => {
      reject(new Error(buildPlantUmlHelp(command, error.message)));
    });

    child.on('close', (code) => {
      const output = Buffer.concat(stdout).toString('utf8');
      const errorOutput = Buffer.concat(stderr).toString('utf8').trim();

      if (code !== 0) {
        reject(new Error(errorOutput || `PlantUML exited with code ${code}.`));
        return;
      }

      if (!output.trim()) {
        reject(new Error('PlantUML did not return an SVG image.'));
        return;
      }

      resolve(output);
    });

    child.stdin.write(ensurePlantUmlDocument(source));
    child.stdin.end();
  });
}

function ensurePlantUmlDocument(source) {
  const trimmed = source.trim();

  if (trimmed.startsWith('@start')) {
    return source;
  }

  return `@startuml\n${source}\n@enduml\n`;
}

function buildPlantUmlHelp(command, message) {
  if (command.executable === 'java') {
    return `JavaまたはPlantUML JARを起動できませんでした。\n${message}`;
  }

  return [
    'PlantUMLを起動できませんでした。',
    '',
    '次のどちらかを用意してください。',
    '1. plantuml コマンドをPATHに追加する',
    `2. ${LOCAL_PLANTUML_JAR} に plantuml.jar を置く`,
    '',
    `詳細: ${message}`
  ].join('\n');
}
