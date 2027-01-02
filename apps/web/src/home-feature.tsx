import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { DishPhoto } from "./catalog-photos";

type MenuItem = {
  id: string;
  category_id: string;
  name: string;
  image?: string;
};

const specialId = "special-nasi-goreng";
const slideDuration = 10_000;

export function HomeFeature({ products }: { products: MenuItem[] }) {
  const special = products.find(({ id }) => id === specialId);
  const slides = [
    {
      id: specialId,
      name: "Special Nasi Goreng",
      category_id: "fried-rice",
      image: special?.image || "/images/covers/special-naasi.webp",
      href: special ? `/product/${special.id}?preview=1` : undefined,
    },
    ...products
      .filter(({ id }) => id !== specialId)
      .map((product) => ({
        ...product,
        href: `/product/${product.id}?preview=1`,
      })),
  ];
  const [position, setPosition] = useState(0);
  const feature = useRef<HTMLDivElement>(null);
  const length = slides.length;
  const slide = slides[position % length];

  useEffect(() => {
    if (length < 2) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (document.hidden || motion.matches || feature.current?.matches(":hover, :focus-within")) return;
      setPosition((current) => (current + 1) % length);
    }, slideDuration);
    return () => window.clearInterval(timer);
  }, [length]);

  return (
    <div ref={feature} className="hero-feature" role="group" aria-label="Featured dishes">
      <figure className="hero-slide" key={slide.id}>
        <DishPhoto
          dish={slide}
          alt={slide.name}
          fetchPriority={position === 0 ? "high" : "auto"}
        />
        <figcaption>
          {slide.href ? <Link to={slide.href}>{slide.name}</Link> : slide.name}
        </figcaption>
      </figure>
    </div>
  );
}
