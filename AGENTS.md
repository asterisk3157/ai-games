# Repository rules for Codex

このリポジトリは AI GAMES の静的Webゲーム集です。

## Scope

- 作業ディレクトリ: このリポジトリ内のみ
- 各ゲームは `<game>/index.html` を基本とする依存ゼロの静的HTML
- トップページ `index.html` にはゲームカードを追加する

## Safety

- `git push`、PR作成、Cloudflare deploy、リポジトリ作成はユーザーの明示許可なしに実行しない
- 会社・他Orgのリポジトリや、このリポジトリ外の作業ツリーには触れない
- 公開前に絶対パス、個人メール、秘密情報が混入していないか確認する
- commit author email は `108621018+asterisk3157@users.noreply.github.com`

## Style

- 依存ゼロ、外部CDNなし
- 主要画面はゲーム本体から始める
- モバイル操作とキーボード操作の両方を確認する
- 既存の AI GAMES の暗色UIに合わせつつ、ゲームごとに視覚的な個性を持たせる
