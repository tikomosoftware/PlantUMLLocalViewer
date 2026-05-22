# PlantUML Local Viewer Specification

Version: `1.0.0`

## 目的

PlantUML形式の `.pu` / `.puml` ファイルをローカルPC上で開き、シーケンス図として表示する軽量なデスクトップビューアを提供する。

このアプリは編集機能よりも閲覧体験を優先する。PlantUMLソース本文の表示や編集は主機能に含めず、開いたファイルの履歴と図のプレビューを中心に構成する。

## 対象環境

- OS: Windows
- 実行形式: Electronアプリ
- 起動コマンド: `npm start`
- 配布形式: WindowsポータブルEXE
- PlantUML実行方式: ローカルJARまたはPATH上の `plantuml`
- 図の表示形式: SVG

## 主要ユースケース

1. ユーザーが `.pu` ファイルを選択する。
2. アプリがファイル内容を読み込む。
3. アプリがPlantUMLをローカル実行し、SVGを生成する。
4. 右ペインにSVGを表示する。
5. 開いたファイルを左ペインの履歴に保存する。
6. ユーザーが履歴から別ファイルを選択し、表示する図を切り替える。

## 画面構成

### ツールバー

画面上部に薄いツールバーを表示する。

表示する操作:

- `履歴を隠す` / `履歴を表示`
- `幅に合わせる` / `手動倍率`
- `開く`
- `再読込`

アプリ名や現在ファイルのフルパスはツールバー内に大きく表示しない。ウィンドウタイトルやステータスバーで十分な情報に留める。

### 左ペイン

左ペインは開いたファイルの履歴を表示する。

表示項目:

- ファイル名
- ファイルパス
- 上へ移動ボタン
- 下へ移動ボタン

仕様:

- 履歴項目をクリックすると、そのファイルを読み直して右ペインに図を表示する。
- 履歴項目をクリックしても、その項目を先頭へ移動しない。
- 新規に開いたファイルは履歴に追加する。
- すでに履歴にあるファイルを開いた場合は重複追加せず、既存位置を維持する。
- 履歴ファイルが存在しない場合は、履歴から自動で削除する。
- 上下ボタンで履歴順を任意に変更できる。
- 履歴は最大30件保持する。

### スプリッター

左ペインと右ペインの間にドラッグ可能なスプリッターを置く。

仕様:

- 左ペイン幅をドラッグで変更できる。
- 最小幅は240px。
- 最大幅は560px。
- 右ペインが狭くなりすぎないよう、ウィンドウ幅に応じて上限を抑える。
- 変更後の幅は保存し、次回起動時に復元する。

### 右ペイン

右ペインはPlantUMLから生成したSVGを表示する。

仕様:

- 図はSVGとして挿入する。
- 表示モードは `手動倍率` と `幅に合わせる` の2種類とする。
- `手動倍率` では `Ctrl + マウスホイール` で図だけを拡大縮小する。
- `幅に合わせる` ではSVGの最大幅を右ペイン幅に合わせる。
- 図の倍率は25%から400%までに制限する。
- `Ctrl + 0` またはメニューの `倍率をリセット` で図倍率を100%へ戻す。
- ファイル未選択時はドラッグ＆ドロップ案内を表示する。
- `.pu` / `.puml` ファイルをドロップした場合、そのファイルを開く。

### ステータスバー

画面下部にステータスを表示する。

表示例:

- 描画中...
- `<file name>` を描画しました。
- PlantUMLエラー
- ファイル読込エラー

## メニュー仕様

Electron標準メニューは使わず、必要最小限のメニューを定義する。

### ファイル

- `開く...`
  - ショートカット: `Ctrl+O`
  - PlantUMLファイル選択ダイアログを開く。
- `再読込`
  - ショートカット: `F5`
  - 現在選択中のファイルを読み直して再描画する。
- `閉じる`
  - ショートカット: `Ctrl+W`
  - 現在のウィンドウを閉じる。

### 表示

- `拡大`
- `縮小`
- `倍率をリセット`

### ヘルプ

- `このアプリについて`
  - アプリ名、バージョン、概要を表示するAboutダイアログを開く。

## データ保存

永続化にはレンダラープロセスの `localStorage` を使う。

保存キー:

- `plantUmlViewer.history`
  - 開いたファイル履歴
- `plantUmlViewer.historyPaneWidth`
  - 左ペイン幅
- `plantUmlViewer.historyVisible`
  - 左ペイン表示状態
- `plantUmlViewer.diagramZoom`
  - 図の表示倍率

図の表示モードは起動時に `幅に合わせる` とする。実行中にユーザーが切り替えることはできるが、次回起動時は再び `幅に合わせる` から開始する。

履歴データ形式:

```json
[
  {
    "path": "C:\\article\\a.pu",
    "name": "a.pu"
  }
]
```

## PlantUML実行仕様

PlantUML実行ファイルの選択順:

1. `tools/plantuml.jar` が存在する場合:
   - `tools/jre/bin/java.exe` があればそれを使用
   - なければPATH上の `java` を使用
   - コマンド: `java -jar tools/plantuml.jar -tsvg -pipe`
2. `tools/plantuml.jar` が存在しない場合:
   - PATH上の `plantuml` を使用
   - コマンド: `plantuml -tsvg -pipe`

入力:

- 読み込んだPlantUMLソースを標準入力へ渡す。
- ソースが `@start` で始まらない場合は、`@startuml` と `@enduml` を補完する。

出力:

- 標準出力からSVG文字列を受け取る。
- SVGが空の場合はエラーとする。
- PlantUML終了コードが0以外の場合は標準エラーを表示する。

## 配布仕様

配布用EXEは `electron-builder` で作成する。

コマンド:

```powershell
npm run dist
```

`npm run dist` の前処理として `scripts/clean-dist.js` を実行し、`dist` フォルダをクリアしてから生成する。

生成物:

```text
dist\PlantUML Local Viewer-1.0.0-portable.exe
dist\win-unpacked\
```

ビルド設定:

- `package.json` の `build` フィールドで定義する。
- Windowsターゲットは `portable`。
- アプリ/EXEアイコンは `assets/app-icon.ico` を使用する。
- 利用者向け配布READMEとして `DISTRIBUTION_README.md` を同梱する。
- `tools/plantuml.jar` は `extraResources` として `resources/tools/plantuml.jar` に配置する。
- `tools/jre` は `extraResources` として `resources/tools/jre` に配置する。
- パッケージ後のアプリは `process.resourcesPath/tools` を参照する。
- 開発時はプロジェクト直下の `tools` を参照する。

## セキュリティと分離

Electron設定:

- `contextIsolation: true`
- `nodeIntegration: false`
- レンダラーからNode.js APIを直接使わない。
- `preload.js` で必要なIPCだけ公開する。

公開API:

- `openFile()`
- `loadPath(filePath)`
- `getPathForFile(file)`
- `render(source)`
- `onFileOpenedFromMenu(callback)`
- `onReloadFromMenu(callback)`

## 現在スコープ外の機能

以下は現時点では実装しない。

- PlantUMLソース編集
- ファイル保存
- 画像エクスポートUI
- 複数タブ
- フォルダ単位のプロジェクト管理
- `.pu` ファイルとのOS関連付け
- EXEインストーラー作成

## 将来候補

- PNG/SVG保存
- 最近使ったファイルの削除
- 履歴検索
- 履歴のグループ化
- `.pu` ダブルクリック起動対応
- アプリのパッケージ化
