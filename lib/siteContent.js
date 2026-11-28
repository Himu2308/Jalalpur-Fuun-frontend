// Home page content that doesn't come from the database. Edit here.
//
// PHOTOS: the hero, gallery and fallback ride photos below are DEMO photos hotlinked from Wikimedia Commons
// (free licences) — they are not of the park. Replace them with your own: put files in /public/home/
// (e.g. /public/home/hero.jpg) and change the paths to "/home/hero.jpg". Ride cards use the photo set in
// Admin → Activities first; these fallbacks are only used for an activity without a photo.

const commons = (file, width) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;

// Hero carousel slides, in order. Swipe on phones, auto-advances every few seconds; a slide whose image
// fails to load is skipped. NOTE: these are third-party images (iStock previews + Google image thumbnails):
// they are low resolution, need a licence for commercial use, and the Google thumbnail links can expire.
// Replace with your own park photos (ideally 1600px+ wide), e.g. "/home/hero-1.jpg" from /public/home/.
export const HERO_SLIDES = [
  { src: "https://media.istockphoto.com/id/801683778/photo/family-go-karts.jpg?s=612x612&w=0&k=20&c=e2Ug-x8bCRcx2xLiwhkrYN6lhE1Ic-6eQBBX6ktRwTY=", alt: "Riders lined up in go-karts" },
  { src: "https://media.istockphoto.com/id/696919726/photo/family-go-karts.jpg?s=612x612&w=0&k=20&c=zL9LGI4iYTWrl-hUU0EKrqWs80CQzZtXe9kLcLVmP2U=", alt: "Family racing go-karts" },
  { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQIIZJgt0VVZ2duHKhwZl_Y91zFXz5xzI74e2hYRsz8hA&s=10", alt: "Dirt buggy on sand" },
  { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRNxjoZ3y91Taab8sFVnlkq_EJfAssTKji6onYOALYkmg&s=10", alt: "Off-road ride" },
  { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ_jLkjqx-GGAoSY5KJffyMypfwZMzT9FZD14BRwfQBRA&s=10", alt: "Off-road ride" },
  { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRzAPImr3AidfyFq8VcTe8yZiXqSXYWirke2IMzkRpy8A&s=10", alt: "Off-road ride" },
  { src: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTvaZ2prMrEvXc-c2zZ5ZLTJfDSZ56DTKyXZyqHAvYwEQ&s=10", alt: "Off-road ride" },
];
export const HERO_SLIDE_SECONDS = 3; // auto-advance interval

export const GALLERY = [
  // { src: commons("Dune_Buggy_(9234051908).jpg", 1200), alt: "Riders on the track" },
  { src: commons("Kart_Racing_1.jpg", 800), alt: "Go-kart race start" },
  { src: commons("Mundial_de_motocross.jpg", 800), alt: "Off-road riding in the mud" },
  { src: commons("Pitbike_riders.jpg", 800), alt: "Dirt bike riders" },
  { src: commons("Go-kart.jpg", 800), alt: "Go-kart on the circuit" },
];

// Fallback card photo by kind of ride, used only when the activity has no photo in Admin → Activities.
export const DEMO_RIDE_PHOTOS = {
  kart: commons("Go-kart_-_Flickr_-_p_a_h.jpg", 1200),
  buggy: commons("Mega_Adventures_Dune_Buggies.jpg", 1200),
  bike: commons("MotoX_racing._(12022463866).jpg", 1200),
};

export function rideKind(game) {
  const text = `${game.key} ${game.name}`.toLowerCase();
  if (/kart/.test(text)) return "kart";
  if (/buggy/.test(text)) return "buggy";
  if (/bike|moto/.test(text)) return "bike";
  return null;
}

export const CONTACT = {
  phoneDisplay: "+91 92642 11602",
  phoneHref: "tel:+919264211602",
  whatsapp: "https://wa.me/919264211602",
  hours: "11:00 am to 8:00 pm",
  mapQuery: "Jalalpur Fuun",
  tagline: "Go-karting · Dirt buggy · Dirt bike",
};

export const mapEmbedUrl = (q) => `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
export const mapLinkUrl = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
