# PlantUML Local Viewer 開発セッションログ

作成日: 2026-05-19  
対象: `<PROJECT_ROOT>`

このファイルは、PlantUML Local Viewerを作成したCodexセッションの記録です。  
ユーザーがどう指示し、Codexがどう判断して実装を進めたかを、後から追えるようにまとめています。

注: Codexの内部推論そのものは記録対象外です。ここでは、会話上に現れた説明、判断理由、実行内容、成果物をできるだけログに近い形で残しています。

## 1. 最初の要望

ユーザー:

> PlantUMLってわかりますか。このルールに従って作られた.puファイルを開いてシーケンス図を表示するっていうだけの簡単なアプリを作りたいです

Codex:

- PlantUMLを理解していることを確認。
- `.pu` ファイルを読み込んでシーケンス図として表示する軽量アプリを作る方針を提案。
- 当初「Webアプリ」という表現をしたが、ユーザーからローカルPCアプリの意図を確認された。

ユーザー:

> えっとウェブアプリって言ってますけどPCのローカルで動くアプリにしたいんですけど

Codex:

- ブラウザ技術のUIという意味だったが、要件としてはPC上で起動するローカルアプリだと整理。
- Electronで作る方針に変更。
- `.pu` を開く、ローカルPlantUMLでSVG化、画面に表示する構成に決定。

## 2. 最初のElectronアプリ作成

作成した主なファイル:

- `package.json`
- `src/main.js`
- `src/preload.js`
- `src/renderer/index.html`
- `src/renderer/renderer.js`
- `src/renderer/styles.css`
- `README.md`
- `.gitignore`
- `samples/sample-sequence.pu`

初期機能:

- `開く` ボタンでPlantUMLファイルを選択
- ドラッグ＆ドロップでPlantUMLファイルを開く
- 左側にPlantUMLソースを表示
- 右側にSVGプレビューを表示
- `@startuml` / `@enduml` がない断片を自動補完

PlantUML実行方式:

- `tools/plantuml.jar` があれば `java -jar tools/plantuml.jar -tsvg -pipe`
- なければPATH上の `plantuml -tsvg -pipe`

検証:

- `npm install` 実行
- `node --check` で各JS構文チェック
- Electron `v31.7.7` の確認

## 3. 起動確認

ユーザー:

> 動かして確認したいです

Codex:

- `npm start` / Electron直接起動を試行。
- プロセス確認により、`PlantUML Local Viewer` ウィンドウが起動していることを確認。

ユーザー:

> すみません起動してるのかしてないのかわかんないです

Codex:

- `Get-Process` と `Get-CimInstance Win32_Process` でプロセスを確認。
- `electron.exe` が起動していること、ウィンドウタイトルが `PlantUML Local Viewer` であることを確認。
- タスクバーまたは `Alt + Tab` で探せると案内。

## 4. PlantUML JARとJREの同梱

ユーザー:

> 図まで表示したい場合は <PROJECT_ROOT>\tools\plantuml.jar を置けば、このアプリはそれを使ってSVG表示します。
>
> 自分でこれをどっかに持ってこないといけないと思うん

Codex:

- PlantUML公式GitHubリリースから `plantuml.jar` を取得。
- `tools/plantuml.jar` に配置。
- PCのJavaがJava 8で、現在のPlantUML JARはJava 11以上が必要なことを確認。
- アプリ専用JRE 17をAdoptiumからダウンロードし、`tools/jre` に配置。
- `src/main.js` を修正し、`tools/jre/bin/java.exe` を優先して使用するようにした。

検証:

- `tools\jre\bin\java.exe -version`
- `tools\jre\bin\java.exe -jar tools\plantuml.jar -version`
- サンプル `.pu` からSVGが生成できることを確認。

ユーザー:

> 今起動してpuファイルを選択してみたんですけどちゃんと表示されました

結果:

- 最初の目的である「ローカルで `.pu` を開いてシーケンス図を表示する」は達成。

## 5. 左ペインを履歴ビューへ変更

ユーザー:

> まずこのアプリなんですけどビューワーどっかにしたいんですよだから右側なんですけどファイルの内容を表示っていうのは一旦ちょっと置いておいて選択したファイルの履歴っていうんですかねそれを保持するようにしたいですだから開いたファイルの履歴を左側に保持して左側のそのファイルをクリックすると右側のシーケンス図が切り替わるような感じ言ってる意味わかりますか

Codex:

- 意図を「左ペインをソース表示ではなく最近開いたファイル一覧にし、クリックで右側の図を切り替える」と整理。
- `localStorage` に履歴を保存する設計に変更。

変更:

- 左ペインから `<textarea>` を削除。
- `開いたファイル` リストを追加。
- ファイルを開くと履歴に追加。
- 履歴項目をクリックすると該当ファイルを読み直して右側を再描画。
- `再読込` ボタンを追加。
- 履歴はアプリを閉じても残るようにした。

## 6. メニュー整理と履歴順の手動並べ替え

ユーザー:

> えっとメニュー構成ちょっと見直して欲しいんですけど不要なメニューは削除してほしい例えばクローズで重複して二つあるんでその辺一個にしてほしいですあと左側のペインなんですけど表示のが一番上にくるっていう仕様全然ありなんですけどちょっとどのファイルがわからなくなりそうなのでやめてもらってもいいですかね任意で順番を入れ替えることができるようにしてもらった方が嬉しいです

Codex:

- Electron標準メニューをやめ、必要最小限のメニューを定義。
- 履歴クリックで先頭移動する仕様を廃止。
- 各履歴行に `↑` / `↓` ボタンを追加。

メニュー構成:

- `ファイル`
  - `開く...`
  - `再読込`
  - `閉じる`
- `表示`
  - `拡大`
  - `縮小`
  - `倍率をリセット`

## 7. ヘッダー整理

ユーザー:

> えっと左上に大きくアプリケーション名が書いてありますねその下に開いたファイルを五プラスっていうか繋げて表示されてますねこの辺っていらないと思いませんか

Codex:

- アプリ名はウィンドウタイトルにあるので、画面内の大きなタイトルは不要と判断。
- 長いファイルパス表示も削除。

その後、ユーザーからボタンは残したい旨の補足:

> 開くボタンを再読み込みボタン右側にあるやつこれわかりやすくていいので押してもらえますか

Codex:

- 大きなヘッダーは削除。
- 右上の `開く` / `再読込` ボタンは小さなツールバーとして残した。

## 8. ペイン幅調整と履歴ペイン表示切替

ユーザー:

> 左ペインと右ペイン分かれてるんですけどこれマウスのドラッグで幅とか調整できるようにしますか左ペインの方は最低幅っていくつか儲けてもらえばいいと思うんですけど

Codex:

- 左右ペインの間にドラッグ用スプリッターを追加。
- 左ペイン幅を `localStorage` に保存。

仕様:

- 最小幅: `240px`
- 最大幅: `560px`
- ウィンドウ幅に応じて右ペインが狭くなりすぎないよう制限。

ユーザー:

> 左ペインですが非表示と表示を切り替えるボタンが何かつけませんか

Codex:

- ツールバーに `履歴を隠す` / `履歴を表示` ボタンを追加。
- 表示状態を `localStorage` に保存。

不具合:

ユーザー:

> 履歴を隠すっていうのをやると右のペインまで消えてしまいました

Codex:

- CSSグリッド指定の問題と判断。
- 履歴非表示時に `grid-template-columns: 1fr;` へ切り替えるよう修正。

## 9. READMEとSPEC作成

ユーザー:

> READMEやSPECファイルを作ってください。

Codex:

- 既存READMEを実装に合わせて書き直し。
- `SPEC.md` を新規作成。

記録した内容:

- 目的
- 対象環境
- 主要ユースケース
- 画面構成
- メニュー仕様
- データ保存
- PlantUML実行仕様
- セキュリティと分離
- スコープ外機能
- 将来候補

## 10. EXE化

ユーザー:

> EXEにして配布したいです。

Codex:

- `electron-builder` を導入。
- `package.json` に `dist` / `pack` スクリプトとビルド設定を追加。
- `tools/plantuml.jar` と `tools/jre` を `extraResources` として同梱。
- パッケージ後は `process.resourcesPath/tools` を参照するように `main.js` を修正。

生成物:

- `dist\PlantUML Local Viewer-0.1.0-portable.exe`

その後、バージョン変更により:

- `dist\PlantUML Local Viewer-1.0.0-portable.exe`

検証:

- EXE生成成功。
- PlantUML JARとJREが配布版に同梱されていることを確認。
- EXE起動確認。

## 11. 図ズーム機能

ユーザー:

> えっと簡単にできるならちょっと実装考えるんですけど右側のパネルでシーケンス図を表示していますよねこれに対してコントロールキーを押しながらマウスのスクロールで拡大縮小するって結構簡単に実装できますか難しったら今のままでもいいかな

Codex:

- SVG表示なら比較的簡単と説明。
- 右側プレビューだけのズームとして実装。

実装:

- `Ctrl + マウスホイール` で図だけ拡大縮小。
- 最小 `25%`
- 最大 `400%`
- `Ctrl + 0` / メニューの `倍率をリセット` で100%へ戻す。
- 倍率は `localStorage` に保存。

## 12. 表示モード切替

ユーザー:

> えっと修正前ってウィンドウ幅に応じて小さくなってましたよねそっちの表示も右やすいっちゃ見やすい拡大縮小モードとそれをしないモード二つスイッチで切り替えれるようにできますかちょっと難しいんだったら今のままでもいいかなとか思って

Codex:

- 以前の「幅に合わせる」表示を復活。
- 新しいズーム表示を「手動倍率」として切り替える設計にした。

実装:

- ツールバーに `幅に合わせる` / `手動倍率` ボタンを追加。
- `幅に合わせる`: SVGを右ペイン幅に収める。
- `手動倍率`: `Ctrl + ホイール` で図だけ拡大縮小。
- `幅に合わせる` 中に `Ctrl + ホイール` すると手動倍率へ切り替え。

ユーザー:

> 起動時は幅に合わせる　モードにしてください。

Codex:

- 起動時は常に `幅に合わせる` モードに変更。
- 実行中に切り替えても、次回起動時は再び `幅に合わせる`。

## 13. 履歴内の存在しないファイル削除

ユーザー:

> 開いたファイルを覚えるようにしてますか

Codex:

- `localStorage` の `plantUmlViewer.history` に履歴を保存していると説明。
- 起動時は履歴の一番上のファイルを自動で開く仕様だと説明。

ユーザー:

> そのときに存在しないファイルを一覧から削除することできあｍす

Codex:

- 起動時や履歴クリック時にファイルが存在しなければ履歴から自動削除するよう実装。

実装:

- `main.js` で `ENOENT` を `FILE_NOT_FOUND` として扱う。
- `renderer.js` でファイル未存在エラーを検出。
- 履歴から該当項目を削除。
- 起動時は履歴を上から順に試し、存在する最初のファイルを開く。

## 14. アイコン設定

ユーザー:

> アイコンとか設定できますか、画像は適当に作ってほしいです

Codex:

- `imagegen` スキルを使用。
- PlantUMLシーケンス図ビューア向けのアイコン画像を生成。
- 生成PNGを `assets/app-icon.png` として保存。
- PillowでWindows用ICOを作成。

追加:

- `assets/app-icon.png`
- `assets/app-icon.ico`

設定:

- Electronウィンドウアイコンに設定。
- `electron-builder` の `build.win.icon` に設定。
- 新アイコン入りEXEを再ビルド。

## 15. About画面とVer 1.0

ユーザー:

> About画面ついかしてください。
> Ver1.0にしてください

Codex:

- `package.json` のバージョンを `1.0.0` に変更。
- `package-lock.json` も更新。
- メニューに `ヘルプ > このアプリについて` を追加。
- Electron標準ダイアログでAboutを表示。

About表示内容:

- `PlantUML Local Viewer 1.0.0`
- アプリ概要
- PlantUML JARと専用JRE同梱の説明
- Copyright表記

生成物:

- `dist\PlantUML Local Viewer-1.0.0-portable.exe`

## 16. distフォルダのクリア

ユーザー:

> ピストフォルダなんですけど女性するタイミングで一旦クリアしてくれませんか昔のが残ってますよね

Codex:

- 「distフォルダを生成前にクリアしたい」という意図として解釈。
- `npm run dist` の前に `predist` を走らせるようにした。

追加:

- `scripts/clean-dist.js`

安全策:

- 削除対象がプロジェクト直下の `dist` であることを確認してから削除。
- `fs.rmSync(distDir, { recursive: true, force: true })`
- その後 `dist` を再作成。

`package.json`:

```json
"scripts": {
  "start": "electron .",
  "pack": "electron-builder --dir",
  "predist": "node scripts/clean-dist.js",
  "dist": "electron-builder --win portable"
}
```

検証:

- `npm run dist` を実行。
- `dist` が一度クリアされてから再生成されたことを確認。
- 古い `0.1.0` EXEが消え、`1.0.0` EXEだけが残る状態になった。

## 17. 最終的な主要仕様

アプリ名:

- PlantUML Local Viewer

バージョン:

- `1.0.0`

主な機能:

- `.pu` / `.puml` / `.plantuml` / `.iuml` を開く
- PlantUMLをローカル実行してSVG表示
- PlantUML JARと専用JREを同梱
- ファイル履歴を左ペインに保持
- 履歴順を手動並べ替え
- 存在しない履歴ファイルを自動削除
- 左ペイン幅をドラッグで変更
- 左ペインの表示/非表示切替
- 図の表示モード切替
  - 幅に合わせる
  - 手動倍率
- 手動倍率では `Ctrl + ホイール` でズーム
- 起動時は常に `幅に合わせる` モード
- About画面
- アイコン設定
- 配布用ポータブルEXE生成
- `dist` はビルド前に自動クリア

## 18. 主なファイル

```text
PlantUMLLocalViewer/
  package.json
  package-lock.json
  README.md
  SPEC.md
  assets/
    app-icon.ico
    app-icon.png
  docs/
    session-log.md
  samples/
    sample-sequence.pu
  scripts/
    clean-dist.js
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
  dist/
    PlantUML Local Viewer-1.0.0-portable.exe
    win-unpacked/
```

## 19. よく使うコマンド

開発版起動:

```powershell
cd <PROJECT_ROOT>
npm start
```

配布EXE生成:

```powershell
cd <PROJECT_ROOT>
npm run dist
```

JS構文チェック例:

```powershell
node --check src\main.js
node --check src\preload.js
node --check src\renderer\renderer.js
node --check scripts\clean-dist.js
```

## 20. 補足

- `npm audit` でhigh severityが1件報告されたが、`npm audit fix --force` は破壊的な依存更新の可能性があるため実行しなかった。
- 配布EXEは署名なしのため、別PCでWindows SmartScreenの警告が出る可能性がある。
- `tools/plantuml.jar` と `tools/jre/` は配布EXEに同梱される。
- `dist` は生成物なので、`npm run dist` のたびにクリアされる。
