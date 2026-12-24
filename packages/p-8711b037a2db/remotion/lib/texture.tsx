// Textures that a filter makes: the grain of a print, streaks, stone, old glass. feTurbulence counts every pixel anew on
// every frame, four times over in a frame with the cards of a fork, and an episode took twice the time because of it. Here
// each is counted once a tab and kept as a picture. The numbers and the place of the noise are the filter's own: a piece
// of a texture lies where it lay.

import React, { useLayoutEffect, useState } from 'react';
import { continueRender, delayRender } from 'remotion';
import { H, W } from '../looks/scene';

type Noise = { freq: string; octaves: number; seed: number; colour: string };
const NOISE = {
  /** Riso: pricks in the solid ink, and stripes along the sheet. */
  grain: { freq: '0.8', octaves: 2, seed: 8, colour: '0 0 0 0 0.96  0 0 0 0 0.93  0 0 0 0 0.89  0 0 0 1.5 -0.82' },
  stripes: { freq: '0.002 0.09', octaves: 2, seed: 3, colour: '0 0 0 0 0.96  0 0 0 0 0.93  0 0 0 0 0.89  0 0 0 0.9 -0.42' },
  /** Stained glass: the stone round it, and the streaks inside. */
  stone: { freq: '0.02 0.035', octaves: 4, seed: 7, colour: '0 0 0 0 0.8  0 0 0 0 0.76  0 0 0 0 0.7  0 0 0 0.7 -0.28' },
  streak: { freq: '0.05 0.004', octaves: 3, seed: 15, colour: '0 0 0 0 0.2  0 0 0 0 0.2  0 0 0 0 0.25  0 0 0 1.3 -0.5' },
} satisfies Record<string, Noise>;
export type TextureName = keyof typeof NOISE;

/** Things in a world begin a little outside of it. */
const PAD = 200;
const box = { x: -PAD, y: -PAD, w: W + PAD * 2, h: H + PAD * 2 };
const kept = new Map<TextureName, string | Promise<string>>();

async function make(name: TextureName): Promise<string> {
  const { freq, octaves, seed, colour } = NOISE[name];
  const size = `x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" width="${box.w}" height="${box.h}"><filter id="n" filterUnits="userSpaceOnUse" ${size}><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${octaves}" seed="${seed}"/><feColorMatrix values="${colour}"/></filter><rect ${size} filter="url(#n)"/></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = box.w;
  canvas.height = box.h;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((one) => (one ? done(one) : fail(new Error(`no texture ${name}`)))));
  const url = URL.createObjectURL(blob);
  const ready = new Image();
  ready.src = url;
  await ready.decode();
  kept.set(name, url);
  return url;
}

function useTexture(name: TextureName) {
  const [url, setUrl] = useState(() => (typeof kept.get(name) === 'string' ? (kept.get(name) as string) : null));
  useLayoutEffect(() => {
    if (url) return;
    const wait = delayRender(`the texture ${name}`);
    let here = true;
    if (!kept.has(name)) kept.set(name, make(name));
    Promise.resolve(kept.get(name)!)
      .then((ready) => here && setUrl(ready))
      .finally(() => continueRender(wait));
    return () => {
      here = false;
    };
  }, [name, url]);
  return url;
}

/** What `<rect … filter="url(#noise)" />` was: a piece of the texture in this place of the world. */
export const Texture: React.FC<{ name: TextureName; x?: number; y?: number; width?: number; height?: number; opacity?: number; style?: React.CSSProperties }> = ({ name, x = 0, y = 0, width = W, height = H, opacity, style }) => {
  const url = useTexture(name);
  if (!url) return null;
  return (
    <svg x={x} y={y} width={width} height={height} viewBox={`${x} ${y} ${width} ${height}`} opacity={opacity} style={style}>
      <image href={url} x={box.x} y={box.y} width={box.w} height={box.h} />
    </svg>
  );
};
