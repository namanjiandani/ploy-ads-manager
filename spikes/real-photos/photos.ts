// The ten store photos under test. `alt` is the second real-photo treatment:
// "crop" where the photo has something calm behind the headline once it is
// cut to 9:16, "extend" where it sits on a plain backdrop. Every photo also
// gets "whole". `x` is the crop's centre, 0 to 1. No `alt`: a 9:16 crop was
// tried and failed on sight (the headline landed on the raspberry case's
// cameras; the kettle lost its handle and touched the headline).
import type { BrandKey } from "../../evals/briefs/fixtures";

export type Photo = { id: string; brand: BrandKey; store: string; title: string; url: string; /** What the image model draws from, when the photo doesn't show the product clearly. */ ref?: string; alt?: "crop" | "extend"; x?: number; /** Extend only: the product's top and bottom in the photo, 0 to 1. A bottom of 1 is cut off by the photo's edge. */ box?: [number, number] };

export const PHOTOS: Photo[] = [
  { id: "alpine", brand: "loopy", store: "loopycases.com", title: "Alpine Green", url: "https://cdn.shopify.com/s/files/1/0199/7596/files/alpine-2.jpg?v=1793422150", alt: "crop", x: 0.5 },
  { id: "raspberry", brand: "loopy", store: "loopycases.com", title: "Raspberry Rose", url: "https://cdn.shopify.com/s/files/1/0199/7596/files/rose-5.jpg?v=1796749667" },
  { id: "trio", brand: "fishwife", store: "eatfishwife.com", title: "The Spicy Trio (3-Pack)", url: "https://cdn.shopify.com/s/files/1/0445/5199/5560/files/FishwifeBonIverandGreenTin0028.jpg?v=1750268389", alt: "extend", box: [0.32, 0.88] },
  { id: "salmon", brand: "fishwife", store: "eatfishwife.com", title: "Smoked Salmon with Sweet & Spicy Zhong (3-Pack)", url: "https://cdn.shopify.com/s/files/1/0445/5199/5560/files/AfterlightImage_1_1.jpg?v=1769015424", ref: "https://cdn.shopify.com/s/files/1/0445/5199/5560/files/Frame3072.png?v=1778867054", alt: "crop", x: 0.5 },
  { id: "hoodie", brand: "allbirds", store: "www.allbirds.com", title: "Unisex Merino Blend Hoodie - Deep Navy", url: "https://cdn.shopify.com/s/files/1/1104/4168/files/25Q1_Apparel_MerinoBlendHoodie_Site_PDP_Women_DeepNavy_FullBody_1600x1600_501f5419-b340-4c4f-9e51-8b41f11b28f3.jpg?v=1752793737", alt: "extend", box: [0.08, 1] },
  { id: "tube", brand: "dieux", store: "dieuxskin.com", title: "Firm Revival 0.1% HydroRetinal™ Firming Serum", url: "https://cdn.shopify.com/s/files/1/0291/1449/9165/files/firmrevival2_gallery-06.png?v=1797013982", alt: "extend", box: [0.08, 0.94] },
  { id: "eyemask", brand: "dieux", store: "dieuxskin.com", title: "Solar Return Forever Eye Mask", url: "https://cdn.shopify.com/s/files/1/0291/1449/9165/files/solar-return-forever-eye-mask_gallery-01.png?v=1789454926", alt: "extend", box: [0.08, 1] },
  { id: "face", brand: "dieux", store: "dieuxskin.com", title: "Star-Powered Skin Kit", url: "https://cdn.shopify.com/s/files/1/0291/1449/9165/files/star-powered-skin-gift-set_gallery-04-20260922-07704347.png?v=1790117605", ref: "https://cdn.shopify.com/s/files/1/0291/1449/9165/files/star-powered-skin-gift-set_gallery-variant-20260922-385eebfa.png?v=1790097364", alt: "extend", box: [0.02, 1] },
  { id: "espresso", brand: "fellow", store: "fellowproducts.com", title: "Rebrew Espresso Series 1", url: "https://cdn.shopify.com/s/files/1/0057/6235/1219/files/PDP-EspressoSeries1-CherryRed-05.png?v=1773352064", alt: "crop", x: 0.5 },
  { id: "kettle", brand: "fellow", store: "fellowproducts.com", title: "Rebrew Corvo EKG Electric Kettle", url: "https://cdn.shopify.com/s/files/1/0057/6235/1219/products/0619_PolishedCorvo_Website_HomePage.png?v=1774046705", x: 0.38 },
];
