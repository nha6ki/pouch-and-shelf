import type { Sku } from "./catalog";
export const copy:Record<Sku,[string,string]>={
 A:["とろりとしたグレービーに、チキンの粒を合わせました。食べ比べセットの黄色いパウチです。","Chicken pieces in a thick gravy. Look for the yellow pouch in the tasting trio."],
 B:["ツナのフレークをゼリーで包みました。セットの中で、魚のほぐれた食感を楽しめる一袋です。","Flakes of tuna suspended in jelly. Pick the blue pouch from the trio for a flaky fish texture."],
 C:["サーモンをなめらかなローフに。セットのツナと比べると、同じ魚でも口あたりの違いが際立ちます。","A smooth salmon loaf. Compare it with the tuna in the trio to explore two very different fish textures."],
 D:["かつおのフレークに、だしのゼリーを合わせた小ぶりの一袋。ツナよりも15g少ない40g入りです。","Bonito flakes in broth jelly. At 40 g, this smaller pouch contains 15 g less than the tuna pouch."],
 E:["チキンとツナをざく切りにしてグレービーに。2つの味を合わせた、シリーズ最小の35g入りです。","Chunks of chicken and tuna in gravy. This two-flavour blend comes in our smallest pouch at 35 g."],
 F:["まぐろのフレークと小さなしらすをゼリーに閉じ込めました。ツナと同じ55gで、具材の違いを比べられます。","Tuna flakes and tiny whitebait in jelly. Compare it with our tuna pouch for a different mix of fish at the same 55 g size."]
};
export const textures=[
 {id:"gravy",names:["グレービー","Gravy"],keys:["A","E"],line:["とろみのあるソースと具の組み合わせ。チキンと、ざく切りのミックスから選べます。","Pieces in a thick sauce. Try chicken on its own or the chunkier chicken and tuna blend."]},
 {id:"jelly",names:["ゼリー","Jelly"],keys:["B","D","F"],line:["魚のフレークをゼリーで包んだ3種。だし仕立てや、しらす入りもあります。","Three flaky fish recipes set in jelly. Compare plain tuna, bonito in broth jelly and tuna with whitebait."]},
 {id:"loaf",names:["ローフ","Loaf"],keys:["C"],line:["きめの細かい、なめらかな仕立て。6種の中でローフはサーモンだけです。","A fine, even texture throughout. Salmon is the only smooth loaf in the collection."]}
] as const;
