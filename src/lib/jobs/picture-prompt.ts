// The prompts for a layered ad's picture (spec §4.4, R11 D4): a photo with no
// text in it. The headline, price and button are set on top in code
// (src/lib/ads/text-layer.ts), so the prompt's job is a true product and
// natural room above it. S2 found that asking for an "empty headline area"
// makes the model paint a flat band there, so the room is described as part
// of the photo (more wall, more sky) and never as a layout.
//
// Ads from before R11 keep ./prompt.ts, where the model draws the text.
import type { KitColors } from "@/lib/brand-kit";
import type { Template } from "@/lib/product-ads/templates";

export type PicturePromptInput = {
  product: { title: string; productType: string | null };
  scene: string;
  kit: {
    name: string;
    colors: Partial<KitColors> | null;
    imageryStyle: string | null;
    voiceAdjectives: string[];
  };
  /** Active `rule` notes, then the campaign's own rules (spec §2.3). */
  rules: string[];
  /** A product ad's template, where it isn't a plain photo on location (R13). */
  template?: Pick<Template, "look" | "framing">;
};

const LOCATION = (name: string) => `A vertical 9:16 commercial photograph for ${name}, shot on location by an advertising photographer: one real, continuous photo from edge to edge.`;
const FRAMING =
  "Framing: step the camera back and tilt it slightly up, so the product sits in the lower middle of the frame, with its top edge just above the centre and its bottom edge about a fifth of the way up from the bottom. Hands or people holding it stay in that same area. Above it is a lot of the scene's own background, in the same light and perspective: the same wall, sky or softly blurred room carrying on up to the top edge, with its natural texture, light falloff and depth. Nothing important happens up there. It must look like one untouched photograph: no flat colour block, panel, band, border, gradient overlay or hard horizontal line, and no change of background between the top and the rest.";

const sentence = (s: string) => s.trim().replace(/[.\s]+$/, "") + ".";

const NO_TEXT =
  "The photo contains no added text of any kind: no headline, caption, price, button, sticker, logo, watermark or interface. The only lettering allowed is what is physically printed on the product in the reference.";

export function picturePrompt(i: PicturePromptInput): string {
  const name = [i.product.title, i.product.productType].filter(Boolean).join(", ");
  const c = i.kit.colors ?? {};
  const palette = [c.primary, c.accent, c.background].filter(Boolean).join(", ");
  return [
    [
      i.template?.look ?? LOCATION(i.kit.name),
      !i.template?.look && i.kit.imageryStyle && `Photo style: ${sentence(i.kit.imageryStyle)}`,
      i.kit.voiceAdjectives.length > 0 && `Mood: ${i.kit.voiceAdjectives.join(", ")}.`,
    ]
      .filter(Boolean)
      .join(" "),
    `Scene: ${sentence(i.scene)}`,
    `The product in the reference image is ${name}. Reproduce it faithfully, with the exact shape, proportions, colours, materials, print, label and details, lit by the same light as the scene, with natural contact shadows. Do not redesign, recolour or simplify it. Keep it unobstructed and in crisp focus.`,
    i.template?.framing ?? FRAMING,
    palette && `Where the scene has a choice of colour (a wall, a prop, fabric), lean towards the brand's palette: ${palette}.`,
    NO_TEXT,
    i.rules.length > 0 && `Rules (always follow):\n${i.rules.map((r) => `- ${r}`).join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** An edit of the current picture, on the model that made it (spec §4.4). */
export function pictureEditPrompt(instruction: string): string {
  return [
    `Edit this photo. ${sentence(instruction)}`,
    "Change only that. Keep the exact product (shape, colours, print, label and details), its position and size, the camera angle, and everything the instruction does not mention. Keep the calm background above the product as one continuous photo.",
    NO_TEXT,
  ].join("\n\n");
}
