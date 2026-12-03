# Pouch & Shelf

A bilingual cat food store for Japan. A tasting trio and a single salmon pouch draw from the same three pouches on the shelf. Try the cart, follow a test order, then see what happens when an offline count arrives late.

[Store in English](https://nha6ki.github.io/pouch-and-shelf/?lang=en) · [日本語ストア](https://nha6ki.github.io/pouch-and-shelf/?lang=ja) · [制作事例](https://nha6ki.github.io/pouch-and-shelf/project-ja.html) · [Interactive case study](https://nha6ki.github.io/pouch-and-shelf/project.html)

[Development log](https://nha6ki.github.io/pouch-and-shelf/development.html) · [開発工程](https://nha6ki.github.io/pouch-and-shelf/development-ja.html)

![Three tasting pouches in the English storefront](docs/shop-en.jpg)

## Try the last three pouches

1. Add two trios and one salmon. Both increase controls reach their limit. Switch languages and check the total of ¥1,238, including ¥180 delivery.
2. Place a test order. Open **Store desk → Traffic and orders** to see ¥1,058 of merchandise. Return and cancel the order.
3. Open **Try an offline count**. Save 2 for C-02, receive two more into C-02, then sync the old count. The store keeps four and pauses reservations for that lot. Count and sync 4 to release it.
4. Use **Reset demo** to restore the initial store in this tab.

## What runs in the browser

This repository contains the GitHub Pages edition. Products and AI-generated packaging are fictional. Nothing is charged or shipped. Test activity stays in session storage in the current tab. A duplicated tab may inherit an initial copy. The dashboard also has a separate simulated dataset. Delayed sync is simulated on one page. Loading the site requires a network connection.

The case study includes screenshots and [eight recorded stock observations in Google Sheets](https://docs.google.com/spreadsheets/d/1cHE8VE5aPhHtS6vRaxZ80y8CNq5o5ObW2O-l3tKa_28/edit?usp=sharing) from the separate full-stack project. The Next.js server, PostgreSQL database and native Android app are not deployed here. The Japanese retail study is a historical price snapshot.

## Run and edit

Serve the checked-in site with `python3 -m http.server 8080 --directory docs` and open http://localhost:8080/. No backend is required.

With Node.js 24, run `npm ci`, `npm test`, then `npm run build` to regenerate the React bundle and third-party notices. Edit the store in the TypeScript files at the repository root and the standalone guide, research pages, case study and styling in `docs/`. The build transpiles TypeScript without a separate type check. GitHub Pages serves `main` → `/docs`. Commit the regenerated files with the source.

## 日本語

単品と食べ比べセットの在庫を共有する、架空の猫用ウェットフード店です。注文や入荷、棚卸しの操作は現在のタブに保存されます。実際の決済や配送はありません。「最初から試す」でデモの初期在庫に戻せます。

[国内36商品の市場調査](https://nha6ki.github.io/pouch-and-shelf/market-research.html) · [価格と品ぞろえの根拠](https://nha6ki.github.io/pouch-and-shelf/launch-brief.html#ja)
