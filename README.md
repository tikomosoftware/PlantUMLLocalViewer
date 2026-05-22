# PlantUML Local Viewer

`.pu` / `.puml` ファイルをPC上で開いて、PlantUMLのシーケンス図を表示するためのローカルデスクトップアプリです。

Version: `1.0.0`

Electronで作られており、図の生成はローカルに配置したPlantUML JARを使います。外部サーバーへPlantUMLソースを送らず、PC内でSVGへ変換します。

## 主な機能

- `.pu` / `.puml` / `.plantuml` / `.iuml` ファイルを開く
- ファイルをドラッグ＆ドロップして開く
- 開いたファイルを左ペインの履歴に保存
- 履歴のファイルをクリックして右側の図を切り替え
- 履歴の表示順を上下ボタンで並べ替え
- 存在しないファイルを履歴から自動削除
- 左ペインの表示/非表示を切り替え
- 左ペイン幅をドラッグで調整
- 現在のファイルを再読込
- 右ペイン上で `Ctrl + マウスホイール` による図の拡大縮小
- 右ペイン幅に合わせる表示と手動倍率表示を切り替え
- `@startuml` / `@enduml` がない短いPlantUML断片を自動補完して描画

## 起動方法

PowerShellで次を実行します。

```powershell
cd C:\ProjectsDEV\PlantUMLLocalViewer
npm start
```

初回セットアップが必要な場合だけ、先に次を実行します。

```powershell
npm install
```

## EXE作成

Windows向けのポータブルEXEを作る場合は次を実行します。

```powershell
npm run dist
```

`npm run dist` は生成前に `dist` フォルダを一度クリアします。

生成先:

```text
C:\ProjectsDEV\PlantUMLLocalViewer\dist\PlantUML Local Viewer-1.0.0-portable.exe
```

このEXEには `tools/plantuml.jar` と `tools/jre/` が同梱されます。配布先PCにJavaやPlantUMLを別途インストールする必要はありません。

展開済みアプリ一式は次にも生成されます。

```text
C:\ProjectsDEV\PlantUMLLocalViewer\dist\win-unpacked\
```

## 使い方

1. アプリを起動します。
2. 右上の `開く` ボタン、またはメニューの `ファイル > 開く...` からPlantUMLファイルを選択します。
3. 右側にシーケンス図が表示されます。
4. 左側の履歴から別ファイルをクリックすると、表示する図を切り替えられます。
5. `再読込` で現在選択中のファイルを読み直します。
6. `幅に合わせる` / `手動倍率` ボタンで表示モードを切り替えます。
7. 手動倍率表示では、右側の図の上で `Ctrl` を押しながらマウスホイールを回すと、図だけを拡大縮小できます。

## 履歴ペイン

左側の履歴ペインには、開いたファイルが保存されます。

- ファイルをクリックすると、そのファイルの図を表示します。
- クリックしても履歴順は変わりません。
- ファイルが存在しない場合は履歴から自動で削除されます。
- `↑` / `↓` ボタンで任意の順番に並べ替えできます。
- `履歴を隠す` / `履歴を表示` ボタンで左ペインを切り替えできます。
- 左右の境界線をドラッグすると、左ペイン幅を変更できます。

履歴、左ペイン幅、左ペイン表示状態、図の倍率はアプリ内の `localStorage` に保存されます。表示モードは起動時に `幅に合わせる` から始まります。

## PlantUML実行環境

このアプリは次の順でPlantUMLを実行します。

1. `tools/plantuml.jar` がある場合、JavaでそのJARを実行
2. `tools/plantuml.jar` がない場合、PATH上の `plantuml` コマンドを実行

Javaは次の順で選びます。

1. `tools/jre/bin/java.exe` がある場合、それを優先
2. ない場合、PATH上の `java` コマンドを使用

現在の開発フォルダでは、アプリ専用のPlantUML JARとJREを `tools` 配下に置いて使う想定です。

## メニュー

現在のメニュー構成は最小化しています。

- `ファイル`
  - `開く...`
  - `再読込`
  - `閉じる`
- `表示`
  - `拡大`
  - `縮小`
  - `倍率をリセット`
- `ヘルプ`
  - `このアプリについて`

## サンプル

サンプルファイルがあります。

```text
C:\ProjectsDEV\PlantUMLLocalViewer\samples\sample-sequence.pu
```

内容例:

```plantuml
@startuml
actor User
participant App
participant PlantUML

User -> App: .puファイルを開く
App -> PlantUML: SVG生成
PlantUML --> App: SVG
App --> User: シーケンス図を表示
@enduml
```

## ディレクトリ構成

```text
PlantUMLLocalViewer/
  package.json
  README.md
  DISTRIBUTION_README.md
  SPEC.md
  assets/
    app-icon.ico
    app-icon.png
  samples/
    sample-sequence.pu
  src/
    main.js
    preload.js
    renderer/
      index.html
      renderer.js
      styles.css
  tools/
    plantuml.jar
    jre/
```

`tools/plantuml.jar` と `tools/jre/` は実行環境用ファイルです。配布やGit管理の方針に応じて扱いを決めてください。
