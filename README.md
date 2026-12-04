# Pouch & Shelf

A bilingual web app for a fictional cat food store in Japan. A tasting trio and a single salmon pouch draw from the same three pouches on the shelf. Try the cart, follow a test order, then see what happens when stock arrives during a count.

[Store in English](https://nha6ki.github.io/pouch-and-shelf/?lang=en) · [日本語ストア](https://nha6ki.github.io/pouch-and-shelf/?lang=ja) · [制作事例](https://nha6ki.github.io/pouch-and-shelf/project-ja.html) · [Interactive case study](https://nha6ki.github.io/pouch-and-shelf/project.html)

[Development log](https://nha6ki.github.io/pouch-and-shelf/development.html) · [開発工程](https://nha6ki.github.io/pouch-and-shelf/development-ja.html)

![Three tasting pouches in the English storefront](docs/shop-en.jpg)

## Try the last three pouches

1. Add two trios and one salmon. Both increase controls reach their limit. Switch languages and check the total of ¥1,238, including ¥180 delivery.
2. Place a test order. Open **Orders & tools → Store insights** in the same tab to see ¥1,058 of merchandise. Go to **Orders & tools → Orders** and cancel the order.
3. Under **Orders & tools → Store desk**, open **Try a stock count**. Save a draft count of 2 for salmon lot C-02. Receive 2 more into C-02, then apply the saved count. The store keeps 4 on record and pauses reservations for that lot. Save and apply a fresh count of 4 to release it.
4. Use **Reset demo** to restore the initial store in this tab.

## What runs in the browser

This repository contains the GitHub Pages edition. Products and AI-generated packaging are fictional. Nothing is charged or shipped. Test activity stays in session storage in the current tab. A duplicated tab may inherit an initial copy. The dashboard also has a separate simulated dataset. The count and the delivery are recorded in the same browser tab. Loading the site requires a network connection.

The storefront, inventory controls and analytics run in the browser. The [case study](https://nha6ki.github.io/pouch-and-shelf/project.html#inventory) shows how a new delivery affects a saved count. The Japanese retail study is a historical price snapshot.

## Run and edit

Serve the checked-in site with `python3 -m http.server 8080 --directory docs` and open http://localhost:8080/. No backend is required.

With Node.js 24, run `npm ci`, `npm test`, then `npm run build` to regenerate the React bundle and third-party notices. Edit the store in the TypeScript files at the repository root and the standalone guide, research pages, case study and styling in `docs/`. The build transpiles TypeScript without a separate type check. GitHub Pages serves `main` → `/docs`. Commit the regenerated files with the source.

## 日本語

単品と食べ比べセットの在庫を共有する、架空の猫用ウェットフード店のWebアプリです。注文や入荷、棚卸しの操作は現在のタブに保存されます。実際の決済や配送はありません。「最初から試す」でデモの初期在庫に戻せます。

[国内36商品の市場調査](https://nha6ki.github.io/pouch-and-shelf/market-research.html) · [価格と品ぞろえの根拠](https://nha6ki.github.io/pouch-and-shelf/launch-brief.html#ja)
