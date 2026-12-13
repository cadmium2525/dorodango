# 泥団子バトラーの音

音楽は本作用に譜面を作り、[cadmium2525/mp4mp3 の「かなでる」](https://github.com/cadmium2525/mp4mp3/tree/9ced0a1ad2c7a144d21495366eec9a9fc6b2e277/daw) の楽器とドラムで演奏しています。効果音は同じエンジンで粒状ノイズ、摩擦音、共鳴音、打音を合成しました。ゲームの実行時は `assets/audio/` の MP3 を使用します。制作ツールのインストールや音源サイトへの接続は不要です。

| 用途 | 曲名 | 楽器の例 | BPM | ループ長 |
| --- | --- | --- | --- | --- |
| ホーム | 放課後ダッシュ | 琴、フルート、和太鼓 | 120 | 32秒 |
| 育成 | 木漏れ日の工房 | マリンバ、ナイロンギター、ウッドベース | 96 | 60秒 |
| 試合 | たった一度の一投 | トランペット、エレキギター、和太鼓 | 160 | 30秒 |

## 音を作り直す

Node.js 24 と Git を用意し、ゲームのルートで次のコマンドを実行します。すでに `tools/audio/.work/mp4mp3/` に下記の版のエンジンとエンコーダーがあれば、最初の2行は不要です。最後の行は MP3 を上書きします。

```sh
git clone https://github.com/cadmium2525/mp4mp3.git tools/audio/.work/mp4mp3
git -C tools/audio/.work/mp4mp3 checkout 9ced0a1ad2c7a144d21495366eec9a9fc6b2e277
node tools/audio/render.mjs
```

- `score.mjs` に3曲の譜面と編成、`effects.mjs` に16種類の効果音の定義があります。
- `render.mjs` は「かなでる」の `renderSong` と `renderAnySfx` で音声を生成し、同リポジトリの `lib/lame.min.js` で MP3 に変換します。生成した「かなでる」用の JSON も `tools/audio/.work/` に保存します。
- 例として `node tools/audio/render.mjs home hit` でホーム曲と衝突音だけを更新できます。
- 曲のテンポや小節数を変えた場合は `src/sound.js` の `loops` にある秒数も合わせます。余韻を先頭に重ねたうえで両端に120ミリ秒ずつ加えているため、ファイルの長さはループ長より少し長くなります。
