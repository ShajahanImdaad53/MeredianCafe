export const cafePhone = "077 911 9797";
export const cafePhoneLink = "tel:+94779119797";

export function whatsappLink(message: string) {
  return `https://wa.me/94779119797?text=${encodeURIComponent(message)}`;
}
