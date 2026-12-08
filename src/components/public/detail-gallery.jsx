"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { useState } from "react";
import { EditorialImage, isPublicImage } from "./editorial-image";

export function DetailGallery({ images, name }) {
  const photos = (images ?? []).filter(isPublicImage);
  const [position, setPosition] = useState(0);
  if (!photos.length) return null;
  const index = Math.min(position, photos.length - 1);
  const image = photos[index];
  function step(delta) {
    setPosition((i) => (i + delta + photos.length) % photos.length);
  }
  return (
    <section className="item-gallery" aria-label={name + " photos"}>
      <Dialog.Root>
        <Dialog.Trigger className="gallery-main" aria-label={"Enlarge photo of " + name}>
          <EditorialImage image={image} eager />
          <span aria-hidden="true" className="gallery-expand">
            <Expand size={19} />
          </span>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="photo-shade" />
          <Dialog.Content
            className="photo-viewer"
            aria-describedby={undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                step(e.key === "ArrowRight" ? 1 : -1);
              }
            }}
          >
            <div className="viewer-bar">
              <Dialog.Title>{name}</Dialog.Title>
              <Dialog.Close aria-label="Close gallery">
                <X />
              </Dialog.Close>
            </div>
            <EditorialImage image={image} eager />
            <div className="viewer-controls">
              {photos.length > 1 && (
                <button type="button" onClick={() => step(-1)} aria-label="Previous photo">
                  <ChevronLeft />
                </button>
              )}
              <p aria-live="polite">
                {index + 1} of {photos.length}
                {image.alt && " · " + image.alt}
              </p>
              {photos.length > 1 && (
                <button type="button" onClick={() => step(1)} aria-label="Next photo">
                  <ChevronRight />
                </button>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {photos.length > 1 && (
        <div className="photo-strip" role="group" aria-label="Choose a photo">
          {photos.map((photo, i) => (
            <button
              type="button"
              key={photo.path}
              aria-label={"Show photo " + (i + 1) + (photo.alt ? ", " + photo.alt : "")}
              aria-pressed={i === index}
              onClick={() => setPosition(i)}
            >
              <EditorialImage image={photo} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
