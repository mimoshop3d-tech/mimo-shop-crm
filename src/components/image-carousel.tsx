import { useState, type SyntheticEvent } from "react";
import { Images } from "lucide-react";
import { applyMediaFallback, MEDIA_FALLBACK, mediaSource } from "@/lib/media";

export function ImageCarousel({
  images,
  alt,
  className = "",
  imageClassName = "",
  onError = applyMediaFallback,
  onImageClick,
}: {
  images: string[];
  alt: string;
  className?: string;
  imageClassName?: string;
  onError?: (event: SyntheticEvent<HTMLImageElement>) => void;
  onImageClick?: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const count = images.length;
  const index = count === 0 ? 0 : activeIndex % count;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {onImageClick ? (
        <button
          type="button"
          className="absolute inset-0 size-full"
          aria-label={`Ver ${alt}`}
          onClick={onImageClick}
        >
          <img
            src={mediaSource(images[index] ?? MEDIA_FALLBACK)}
            alt={alt}
            className={imageClassName}
            onError={onError}
          />
        </button>
      ) : (
        <img
          src={mediaSource(images[index] ?? MEDIA_FALLBACK)}
          alt={alt}
          className={imageClassName}
          onError={onError}
        />
      )}
      {count > 1 && (
        <>
          <button
            type="button"
            className="absolute left-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-bold text-[#3B2054] shadow transition hover:bg-white"
            aria-label={`Foto anterior de ${alt}`}
            onClick={() => setActiveIndex((current) => (current - 1 + count) % count)}
          >
            {"<"}
          </button>
          <button
            type="button"
            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-lg font-bold text-[#3B2054] shadow transition hover:bg-white"
            aria-label={`Próxima foto de ${alt}`}
            onClick={() => setActiveIndex((current) => (current + 1) % count)}
          >
            {">"}
          </button>
          <span
            className="absolute bottom-2 right-2 rounded-full bg-[#3B2054]/70 p-1 text-white"
            aria-label={`${count} fotos`}
          >
            <Images className="size-3.5" />
          </span>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#3B2054]/50 px-2 py-1">
            {images.map((image, dotIndex) => (
              <span
                key={`${dotIndex}-${image.slice(0, 32)}`}
                className={`size-1.5 rounded-full ${index === dotIndex ? "bg-white" : "bg-white/50"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
