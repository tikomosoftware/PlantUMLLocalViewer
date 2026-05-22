const toggleHistoryButton = document.querySelector('#toggleHistoryButton');
const toggleZoomModeButton = document.querySelector('#toggleZoomModeButton');
const openButton = document.querySelector('#openButton');
const reloadButton = document.querySelector('#reloadButton');
const historyList = document.querySelector('#historyList');
const emptyHistory = document.querySelector('#emptyHistory');
const workspace = document.querySelector('.workspace');
const splitter = document.querySelector('#splitter');
const previewPane = document.querySelector('.preview-pane');
const preview = document.querySelector('#preview');
const previewContent = document.querySelector('#previewContent');
const status = document.querySelector('#status');
const dropZone = document.querySelector('#dropZone');

const HISTORY_KEY = 'plantUmlViewer.history';
const PANE_WIDTH_KEY = 'plantUmlViewer.historyPaneWidth';
const HISTORY_VISIBLE_KEY = 'plantUmlViewer.historyVisible';
const DIAGRAM_ZOOM_KEY = 'plantUmlViewer.diagramZoom';
const DIAGRAM_ZOOM_MODE_KEY = 'plantUmlViewer.diagramZoomMode';
const MAX_HISTORY = 30;
const MIN_HISTORY_WIDTH = 240;
const MAX_HISTORY_WIDTH = 560;
const MIN_DIAGRAM_ZOOM = 0.25;
const MAX_DIAGRAM_ZOOM = 4;
const DIAGRAM_ZOOM_STEP = 0.1;

let currentFilePath = null;
let currentSource = '';
let history = loadHistory();
let isResizing = false;
let diagramZoom = loadDiagramZoom();
let diagramZoomMode = loadDiagramZoomMode();

openButton.addEventListener('click', async () => {
  const file = await window.plantUmlViewer.openFile();

  if (file) {
    await showFile(file);
  }
});

toggleHistoryButton.addEventListener('click', () => {
  setHistoryVisible(document.body.classList.contains('history-hidden'));
});

toggleZoomModeButton.addEventListener('click', () => {
  setDiagramZoomMode(diagramZoomMode === 'manual' ? 'fit' : 'manual');
});

reloadButton.addEventListener('click', async () => {
  if (!currentFilePath) {
    return;
  }

  await openPath(currentFilePath);
});

historyList.addEventListener('click', async (event) => {
  const moveButton = event.target.closest('button[data-move]');

  if (moveButton) {
    moveHistoryItem(moveButton.dataset.path, Number(moveButton.dataset.move));
    return;
  }

  const item = event.target.closest('button[data-open-path]');

  if (!item) {
    return;
  }

  await openPath(item.dataset.openPath);
});

window.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropZone.classList.add('is-active');
});

window.addEventListener('dragleave', (event) => {
  if (event.target === document.body || event.target === dropZone) {
    dropZone.classList.remove('is-active');
  }
});

window.addEventListener('drop', async (event) => {
  event.preventDefault();
  dropZone.classList.remove('is-active');

  const file = event.dataTransfer.files[0];
  if (!file) {
    return;
  }

  try {
    const filePath = window.plantUmlViewer.getPathForFile(file);
    await openPath(filePath);
  } catch (error) {
    showError(error);
  }
});

previewPane.addEventListener(
  'wheel',
  (event) => {
    if (!event.ctrlKey) {
      return;
    }

    event.preventDefault();
    setDiagramZoomMode('manual');
    const direction = event.deltaY < 0 ? 1 : -1;
    setDiagramZoom(diagramZoom + direction * DIAGRAM_ZOOM_STEP);
  },
  { passive: false }
);

window.addEventListener('keydown', (event) => {
  if (!event.ctrlKey || event.key !== '0') {
    return;
  }

  resetDiagramZoom();
});

splitter.addEventListener('pointerdown', (event) => {
  isResizing = true;
  splitter.setPointerCapture(event.pointerId);
  document.body.classList.add('is-resizing');
});

splitter.addEventListener('pointermove', (event) => {
  if (!isResizing) {
    return;
  }

  setHistoryPaneWidth(event.clientX - workspace.getBoundingClientRect().left);
});

splitter.addEventListener('pointerup', (event) => {
  isResizing = false;
  splitter.releasePointerCapture(event.pointerId);
  document.body.classList.remove('is-resizing');
  localStorage.setItem(PANE_WIDTH_KEY, String(getHistoryPaneWidth()));
});

splitter.addEventListener('pointercancel', () => {
  isResizing = false;
  document.body.classList.remove('is-resizing');
});

restoreHistoryPaneWidth();
restoreHistoryVisibility();
setDiagramZoomMode(diagramZoomMode, false);
setDiagramZoom(diagramZoom, false);
renderHistory();

window.plantUmlViewer.onFileOpenedFromMenu(async (file) => {
  await showFile(file);
});

window.plantUmlViewer.onReloadFromMenu(async () => {
  if (currentFilePath) {
    await openPath(currentFilePath);
  }
});

window.plantUmlViewer.onResetDiagramZoomFromMenu(() => {
  resetDiagramZoom();
});

if (history.length > 0) {
  openFirstAvailableHistoryFile();
}

async function openPath(filePath) {
  try {
    const file = await window.plantUmlViewer.loadPath(filePath);
    await showFile(file);
  } catch (error) {
    if (isFileNotFoundError(error)) {
      removeHistoryItem(filePath);
      setStatus(`存在しないファイルを履歴から削除しました: ${filePath}`, true);
      return;
    }

    currentFilePath = filePath;
    currentSource = '';
    previewContent.innerHTML = '';
    reloadButton.disabled = false;
    updateActiveHistory();
    showError(error);
  }
}

async function openFirstAvailableHistoryFile() {
  for (const item of [...history]) {
    try {
      await openPath(item.path);
      return;
    } catch (_error) {
      // openPath handles user-facing errors and history cleanup.
    }
  }
}

async function showFile(file) {
  currentFilePath = file.path;
  currentSource = file.content;
  reloadButton.disabled = false;
  rememberFile(file);
  await renderCurrentSource();
}

async function renderCurrentSource() {
  const source = currentSource.trim();

  if (!source) {
    preview.innerHTML = '';
    setStatus('PlantUMLソースが空です。');
    return;
  }

  setStatus('描画中...');
  reloadButton.disabled = true;

  try {
    const result = await window.plantUmlViewer.render(source);
    previewContent.innerHTML = result.content;
    updateZoomedContentSize();
    setStatus(`${getCurrentFileName()} を描画しました。`);
  } catch (error) {
    previewContent.innerHTML = '';
    showError(error);
  } finally {
    reloadButton.disabled = false;
  }
}

function rememberFile(file) {
  const existing = history.find((item) => item.path === file.path);

  if (existing) {
    existing.name = file.name;
  } else {
    history = [{ path: file.path, name: file.name }, ...history].slice(0, MAX_HISTORY);
  }

  saveHistory();
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = '';
  emptyHistory.hidden = history.length > 0;

  history.forEach((item, index) => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    const controls = document.createElement('div');
    const moveUp = document.createElement('button');
    const moveDown = document.createElement('button');
    const name = document.createElement('span');
    const path = document.createElement('span');

    button.type = 'button';
    button.dataset.openPath = item.path;
    button.className = 'history-item';
    controls.className = 'history-controls';
    moveUp.type = 'button';
    moveDown.type = 'button';
    moveUp.className = 'move-button';
    moveDown.className = 'move-button';
    moveUp.dataset.path = item.path;
    moveDown.dataset.path = item.path;
    moveUp.dataset.move = '-1';
    moveDown.dataset.move = '1';
    moveUp.textContent = '↑';
    moveDown.textContent = '↓';
    moveUp.title = '上へ移動';
    moveDown.title = '下へ移動';
    moveUp.disabled = index === 0;
    moveDown.disabled = index === history.length - 1;
    name.className = 'history-name';
    path.className = 'history-path';
    name.textContent = item.name;
    path.textContent = item.path;

    button.append(name, path);
    controls.append(moveUp, moveDown);
    row.className = 'history-row';
    row.append(button, controls);
    historyList.append(row);
  });

  updateActiveHistory();
}

function updateActiveHistory() {
  for (const button of historyList.querySelectorAll('.history-item')) {
    button.classList.toggle('is-active', button.dataset.openPath === currentFilePath);
  }
}

function moveHistoryItem(filePath, direction) {
  const fromIndex = history.findIndex((item) => item.path === filePath);
  const toIndex = fromIndex + direction;

  if (fromIndex < 0 || toIndex < 0 || toIndex >= history.length) {
    return;
  }

  const [item] = history.splice(fromIndex, 1);
  history.splice(toIndex, 0, item);
  saveHistory();
  renderHistory();
}

function removeHistoryItem(filePath) {
  const nextHistory = history.filter((item) => item.path !== filePath);

  if (nextHistory.length === history.length) {
    return;
  }

  history = nextHistory;
  saveHistory();
  renderHistory();

  if (currentFilePath === filePath) {
    currentFilePath = null;
    currentSource = '';
    previewContent.innerHTML = '';
    reloadButton.disabled = true;
  }
}

function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((item) => item && typeof item.path === 'string' && typeof item.name === 'string')
      .slice(0, MAX_HISTORY);
  } catch (_error) {
    return [];
  }
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function loadDiagramZoom() {
  const saved = Number(localStorage.getItem(DIAGRAM_ZOOM_KEY));

  if (!Number.isFinite(saved)) {
    return 1;
  }

  return clamp(saved, MIN_DIAGRAM_ZOOM, MAX_DIAGRAM_ZOOM);
}

function loadDiagramZoomMode() {
  return 'fit';
}

function setDiagramZoomMode(mode, shouldSave = true) {
  diagramZoomMode = mode === 'fit' ? 'fit' : 'manual';
  document.body.classList.toggle('diagram-fit', diagramZoomMode === 'fit');
  toggleZoomModeButton.textContent = diagramZoomMode === 'fit' ? '手動倍率' : '幅に合わせる';
  toggleZoomModeButton.title =
    diagramZoomMode === 'fit' ? 'Ctrl + ホイールで拡大縮小する表示に切り替え' : '右ペイン幅に合わせる表示に切り替え';
  updateZoomedContentSize();

  if (shouldSave) {
    localStorage.setItem(DIAGRAM_ZOOM_MODE_KEY, diagramZoomMode);
  }
}

function setDiagramZoom(nextZoom, shouldSave = true) {
  diagramZoom = clamp(Number(nextZoom), MIN_DIAGRAM_ZOOM, MAX_DIAGRAM_ZOOM);
  preview.style.setProperty('--diagram-zoom', String(diagramZoom));
  updateZoomedContentSize();

  if (shouldSave) {
    localStorage.setItem(DIAGRAM_ZOOM_KEY, String(diagramZoom));
  }

  if (currentFilePath) {
    const modeLabel = diagramZoomMode === 'fit' ? '幅に合わせる' : `${Math.round(diagramZoom * 100)}%`;
    setStatus(`${getCurrentFileName()} - ${modeLabel}`);
  }
}

function resetDiagramZoom() {
  setDiagramZoom(1);
}

function updateZoomedContentSize() {
  const svg = previewContent.querySelector('svg');

  if (!svg || diagramZoomMode === 'fit') {
    previewContent.style.width = '';
    previewContent.style.height = '';
    return;
  }

  const width = Number.parseFloat(svg.getAttribute('width')) || svg.viewBox.baseVal.width;
  const height = Number.parseFloat(svg.getAttribute('height')) || svg.viewBox.baseVal.height;

  if (!width || !height) {
    return;
  }

  previewContent.style.width = `${width * diagramZoom}px`;
  previewContent.style.height = `${height * diagramZoom}px`;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function restoreHistoryPaneWidth() {
  const savedWidth = Number(localStorage.getItem(PANE_WIDTH_KEY));

  if (Number.isFinite(savedWidth)) {
    setHistoryPaneWidth(savedWidth);
  }
}

function restoreHistoryVisibility() {
  const saved = localStorage.getItem(HISTORY_VISIBLE_KEY);
  setHistoryVisible(saved !== 'false');
}

function setHistoryVisible(isVisible) {
  document.body.classList.toggle('history-hidden', !isVisible);
  toggleHistoryButton.setAttribute('aria-pressed', String(isVisible));
  toggleHistoryButton.textContent = isVisible ? '履歴を隠す' : '履歴を表示';
  localStorage.setItem(HISTORY_VISIBLE_KEY, String(isVisible));
}

function setHistoryPaneWidth(width) {
  const maxByWindow = Math.max(MIN_HISTORY_WIDTH, window.innerWidth - 360);
  const clamped = Math.min(Math.max(width, MIN_HISTORY_WIDTH), Math.min(MAX_HISTORY_WIDTH, maxByWindow));
  workspace.style.setProperty('--history-pane-width', `${clamped}px`);
}

function getHistoryPaneWidth() {
  return document.querySelector('.history-pane').getBoundingClientRect().width;
}

function getCurrentFileName() {
  const item = history.find((entry) => entry.path === currentFilePath);
  return item?.name || currentFilePath || 'ファイル';
}

function showError(error) {
  const message = error?.message || String(error);
  setStatus(message, true);
}

function isFileNotFoundError(error) {
  const message = error?.message || String(error);
  return error?.code === 'FILE_NOT_FOUND' || message.includes('FILE_NOT_FOUND') || message.includes('ファイルが見つかりません');
}

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle('is-error', isError);
}
