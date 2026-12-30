export type Category =
  | "All"
  | "Cameras"
  | "Tech"
  | "Outdoors"
  | "Home"
  | "Audio";

export type RentalItem = {
  id: string;
  name: string;
  category: Exclude<Category, "All">;
  pricePerDay: number;
  location: string;
  owner: string;
  image: string;
  imageAlt: string;
  color: string;
  isLive?: boolean;
  securityDeposit?: number;
  description?: string;
};

export const categories: Category[] = [
  "All",
  "Cameras",
  "Tech",
  "Outdoors",
  "Home",
  "Audio",
];

export const rentalItems: RentalItem[] = [
  {
    id: "fuji-x100v",
    name: "Fujifilm X100V",
    category: "Cameras",
    pricePerDay: 950,
    location: "Indiranagar, Bengaluru",
    owner: "Aarav",
    image:
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85",
    imageAlt: "Classic mirrorless camera on a neutral backdrop",
    color: "#e5e2dc",
  },
  {
    id: "weekend-camper",
    name: "Weekend camper kit",
    category: "Outdoors",
    pricePerDay: 700,
    location: "Koramangala, Bengaluru",
    owner: "Mira",
    image:
      "https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1000&q=85",
    imageAlt: "A tent set up in a green forest campsite",
    color: "#dce2d2",
  },
  {
    id: "sony-headphones",
    name: "Sony WH-1000XM5",
    category: "Audio",
    pricePerDay: 350,
    location: "Bandra West, Mumbai",
    owner: "Rohan",
    image:
      "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1000&q=85",
    imageAlt: "Over-ear headphones on a warm neutral surface",
    color: "#dfded9",
  },
  {
    id: "polaroid-now",
    name: "Polaroid Now+",
    category: "Cameras",
    pricePerDay: 450,
    location: "Indiranagar, Bengaluru",
    owner: "Sana",
    image:
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=85&sat=-35",
    imageAlt: "Instant camera ready for a weekend away",
    color: "#e8dcd1",
  },
  {
    id: "projector-mini",
    name: "Samsung Freestyle projector",
    category: "Tech",
    pricePerDay: 800,
    location: "Jubilee Hills, Hyderabad",
    owner: "Dev",
    image:
      "https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1000&q=85",
    imageAlt: "A projector casting a film in a dark room",
    color: "#e2deda",
  },
  {
    id: "ceramic-set",
    name: "Sunday dinnerware set",
    category: "Home",
    pricePerDay: 280,
    location: "Jubilee Hills, Hyderabad",
    owner: "Ishita",
    image:
      "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1000&q=85",
    imageAlt: "Minimal ceramic tableware set for a dinner party",
    color: "#e7e2db",
  },
  {
    id: "gopro-hero12",
    name: "GoPro HERO12 Black",
    category: "Cameras",
    pricePerDay: 600,
    location: "Viman Nagar, Pune",
    owner: "Kabir",
    image:
      "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1000&q=85",
    imageAlt: "Compact action camera ready for a trip",
    color: "#d8d8d5",
  },
  {
    id: "designer-chair",
    name: "Sunday reading chair",
    category: "Home",
    pricePerDay: 500,
    location: "Bandra West, Mumbai",
    owner: "Tara",
    image:
      "https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=1000&q=85",
    imageAlt: "Sculptural lounge chair in a bright, considered interior",
    color: "#e7e0d6",
  },
];

export function formatRupees(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
