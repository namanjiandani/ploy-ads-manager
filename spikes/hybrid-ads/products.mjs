// The three Loopy products and their white packshots (#264).
// Each product's first Shopify image is a lifestyle photo (hands, props); the
// per-phone-model variant images are the white packshots. All are 720x960 on
// the CDN (asking for width=2048 returns 720 wide).
export const CDN = 'https://cdn.shopify.com/s/files/1/0199/7596/files';

export const PRODUCTS = {
  gingerbread: {
    title: 'Gingerbread Lane',
    handle: 'gingerbread-lane',
    price: '$39.99',
    packshot: `${CDN}/17-Gingerbread-Lane.jpg?v=1793750173`,
    // What today's pipeline sends the image model: the product's first image.
    firstImage: `${CDN}/gingerbread-1.jpg?v=1793421733`,
    look: 'cream case with a red-and-green Christmas pattern (trees, gingerbread men, mittens) and a candy-red loop',
  },
  java: {
    title: 'Java Dots',
    handle: 'java-dots',
    price: '$39.99',
    packshot: `${CDN}/17-Java-Dots.jpg?v=1791512094`,
    firstImage: `${CDN}/java-2.jpg?v=1791308730`,
    look: 'cocoa-brown case with black polka dots and a brown loop',
  },
  sanddollar: {
    title: 'Sand Dollar Checkered',
    handle: 'sand-dollar-checkered',
    price: '$33.99',
    packshot: `${CDN}/16-pro-sand-dollar-checkered.jpg?v=1761666831`,
    firstImage: `${CDN}/sand-dollar-checkered-2.jpg?v=1717636362`,
    look: 'sand-beige and white checkerboard case with a sand loop',
  },
};
