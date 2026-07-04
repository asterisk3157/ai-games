# AI GAMES — Claude製ミニゲーム集（モノレポ）

AI(Claude)と作る**ミニゲーム / ベンチマークゲームを全部ここに集約**するモノレポ。
個別repo・個別Pagesプロジェクトは作らず、このリポにゲームを足していく。

## 公開

- 本番: **https://ai-games.shironoir.com/**（トップ=ゲーム一覧 / 各ゲーム=`/<game>/`）
- GitHub: `asterisk3157/ai-games`（public, MIT）
- Cloudflare Pages: プロジェクト `ai-games`、**Git連携**。`main` に push すると自動デプロイ
  - ビルド設定: Framework=None / Build command=空 / 出力ディレクトリ=`/`(ルート)
  - ⚠ wrangler 直アップはしない（Git連携が正）。デプロイ＝push

## 構成

```
/                index.html   … ゲーム一覧トップ（カードUI）
/<game>/         index.html   … 各ゲームは1フォルダ・依存ゼロの単一HTML
README.md / LICENSE(MIT)
```

## ゲームを追加する手順（これに従う）

1. `<game>/index.html` を作る
   - **依存ゼロの単一HTML**（外部CDN・npmなし）。画像も極力インラインSVG/絵文字
   - デザイン言語を揃える: グラスモーフィズム + オーロラ背景、CSS変数（`--accent:#5b8cff` / `--accent-2:#9b6bff` / `--accent-3:#37d4d4` / `--bg-0:#0a0e1a` 等）。トップ `index.html` と既存ゲームを参照
   - フロントはこだわる（アニメーション・効果音・レスポンシブ・満足感）。これがこのリポの主旨
2. トップ `index.html` の `.grid` にカードを1枚追加
   - `<a class="card" href="./<game>/">` … `.thumb` にミニビジュアル、`.top` にアイコン+タイトル、`<p>`説明、`.tags`
   - ゲーム数カウンタ（`#cGames` / `#hCount`）は実カード数を自動集計するので数字は触らなくてよい
3. ローカル検証 → commit → **push で自動デプロイ**
   - 検証: `python3 -m http.server 4179`（launch.json に登録済み）でトップと `/<game>/` が 200、コンソールエラー無しを確認

## ルール

- ライセンス MIT。commit author は GitHub noreply（`108621018+asterisk3157@users.noreply.github.com`）
- 公開前に個人情報スキャン（絶対パス/メール/個人ID混入チェック）
- push / リポジトリ作成 / カスタムドメイン変更は**本人の明示許可**を得てから（ローカル commit までは可）
- 「ベンチマークゲーム」もここに入れる（AI性能を測る系のゲームも同じ箱）
