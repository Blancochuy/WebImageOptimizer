import { createSocialImage } from "./social-image";

export const size = {
  width: 1600,
  height: 900,
};

export const contentType = "image/png";

export default function TwitterImage() {
  return createSocialImage(size.width, size.height);
}
