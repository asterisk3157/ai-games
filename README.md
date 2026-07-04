# AI GAMES

Claudeと一緒に作った、フロントにこだわったミニゲーム集。`ai-games.shironoir.com` で公開。

各ゲームは依存ゼロの単一HTML。子ディレクトリを足すだけで増やせるモノレポ構成。

## 収録ゲーム
- **[Minesweeper](./minesweeper/)** — グラスモーフィズム版マインスイーパー。波状カスケード開放・効果音・3難易度・ベストタイム記録。
- **[ワードパズル Duo](./daily-word-duo/)** — 親Claude版と親Codex版を遊び比べるワードパズル実験。
- **[2048 Codex](./2048-codex/)** — 親Codex実験から作った2048。キーボード、WASD、スワイプ操作対応。

## 構成
```
/                index.html  … ゲーム一覧トップ
/minesweeper/    index.html  … 各ゲームは1フォルダ
/daily-word-duo/ index.html
/2048-codex/     index.html
```

## ローカルで遊ぶ
任意の静的サーバで配信、もしくは各 `index.html` を直接開く。

```bash
python3 -m http.server 4178
```

## デプロイ
GitHub に push すると Cloudflare Pages（Git連携）が自動デプロイ。

MIT License
