import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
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
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const length = slides.length;
  const slide = slides[position % length];

  useEffect(() => {
    if (paused || length < 2) return;
    const timeout = window.setTimeout(
      () => setPosition((current) => (current + 1) % length),
      slideDuration,
    );
    return () => window.clearTimeout(timeout);
  }, [length, paused, position]);

  function move(direction: number) {
    setPosition((current) => (current + length + direction) % length);
  }

  return (
    <div className="hero-feature" role="group" aria-label="Featured dishes">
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
      {length > 1 && (
        <div className="hero-controls">
          <button
            type="button"
            aria-label="Previous dish"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            onClick={() => setPaused((current) => !current)}
          >
            {paused ? (
              <Play size={18} aria-hidden="true" />
            ) : (
              <Pause size={18} aria-hidden="true" />
            )}
          </button>
          <button type="button" aria-label="Next dish" onClick={() => move(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
