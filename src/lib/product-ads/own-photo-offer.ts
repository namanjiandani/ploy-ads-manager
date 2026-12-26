/** What the template page learns about "Your photo" (spec §1.5d). Safe in the browser. */
export type OwnPhotoOffer = { photo: { /** The fitted picture as a data URL. */ thumb: string; shows: string } | null };
