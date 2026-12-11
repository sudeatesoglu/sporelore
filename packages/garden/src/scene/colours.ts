import { Color, SRGBColorSpace } from 'three';

/**
 * A colour as a shader has to write it when it draws straight to the screen,
 * without the colour handling of Three.js.
 */
export function screenColour(colour: string): string {
  const { r, g, b } = new Color(colour).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  return `vec3(${[r, g, b].map((part) => part.toFixed(4)).join(', ')})`;
}
