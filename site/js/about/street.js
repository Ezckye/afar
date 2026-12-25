// What there is to say about a real street under another sky.

export const BUND = 'This is the Bund in Shanghai at night, all the way around. Its own stars and its own Moon have been taken out of the picture, so that others can stand there.';
/** While a phone's camera is on. */
export const CAMERA = [
  'Turn around with your phone in your hand. Whatever is up there stands where it would really be, behind the houses and at its true size.',
  'If your compass is off, drag sideways until it fits. “As it is” puts the real Moon and the real stars there, so with those you can tell.',
];
/** When there is no sky to be found in a photo. */
export const PLAIN = 'Afar can’t tell the sky from the rest in this photo. Tap on the sky, and what looks like it becomes sky as well.';

export const HOW = [
  'Afar has no trained network to look at your street. It goes by what anybody can see: the sky has hardly any texture, looks alike everywhere, and ends at a hard edge. Which edge that is comes from trying them all, and taking the one that leaves two parts that are each easy to describe. Along it, every dot is compared with the sky and the houses right next to it. That is how twigs, wires and birds stay in front.',
  'Phones write into a photo where it was taken, which way they looked and through which lens, and iPhones also how they were held. If that is still in the file, your photo stands exactly where it belongs. On an iPhone, the list of your photos has a button called Options. Without Location turned on there, the place and the direction get left out, and messengers leave out all of it.',
  'Through the camera, the sensors of your phone say which way it looks. They count from the magnetic north, and Afar works out how far that is from the true one where you are. No browser says how wide the lens sees, so Afar finds out by itself, from how far the picture moves while you turn.',
  'At another hour or under another sun, the picture is lit by as much light as there would be, in its color. Eyes get used to the dark, so it only gets as dark as it would seem to you, and in moonlight nearly everything is gray.',
  'The picture of the Bund doesn’t say when it was taken, but 44 stars and the Moon are in it. They stood like that on April 21, 2018, at about 9:28 in the evening, and so Afar knows where north is.',
];
export const LIMITS = [
  'White walls under a white sky, glass towers and bridges full of cables are hard to tell from the sky, and indoors the ceiling counts as one. A phone’s compass can be off by ten degrees and more, above all near cars and steel.',
  'Shadows stay where they were when the picture was taken, water shows the old sky, and lamps can’t be turned on or off.',
];

export const SOURCES = [
  ['https://polyhaven.com/a/shanghai_bund', 'Shanghai Bund', 'Greg Zaal'],
  ['https://arxiv.org/abs/2006.10172', 'Finding the edge of the sky', 'Google'],
];
