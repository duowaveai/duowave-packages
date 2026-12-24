import React, { useEffect, useState } from 'react';
import { cancelRender, Composition, continueRender, delayRender, getInputProps, registerRoot, staticFile } from 'remotion';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Packs a rigged person of the Microsoft Rocketbox library, or its recorded movements, into one small file of numbers that
// remotion/depth/people.ts reads (see assets/people/README.md). Started by remotion/dev/people.mjs: the page reads the FBX and tells the
// file back through its console, a piece at a time.
//
// The file: four bytes with the length of a JSON head, the head, then the numbers. The head names each list as [from, count].

type Wanted = { figure?: string; moves?: Record<string, string> };

/** The library's own pictures are not wanted here: they are prepared by hand. */
const quiet = new THREE.LoadingManager();
quiet.setURLModifier((url) => (/\.fbx/i.test(url) ? url : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'));
const read = (file: string) => new FBXLoader(quiet).loadAsync(staticFile(file));

class Pack {
  head: Record<string, unknown> = {};
  private parts: Uint8Array[] = [];
  private at = 0;

  put(list: Int16Array | Uint16Array | Uint8Array | Int8Array): [number, number] {
    const pad = (4 - (this.at % 4)) % 4;
    if (pad) this.add(new Uint8Array(pad));
    const from = this.at;
    this.add(new Uint8Array(list.buffer, list.byteOffset, list.byteLength));
    return [from, list.length];
  }

  private add(bytes: Uint8Array) {
    this.parts.push(bytes);
    this.at += bytes.length;
  }

  file(): Uint8Array {
    const text = new TextEncoder().encode(JSON.stringify(this.head));
    const long = text.length + ((4 - ((text.length + 4) % 4)) % 4);
    const out = new Uint8Array(4 + long + this.at).fill(32, 4, 4 + long);
    new DataView(out.buffer).setUint32(0, long, true);
    out.set(text, 4);
    let at = 4 + long;
    for (const part of this.parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }
}

function tell(bytes: Uint8Array) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const all = btoa(text);
  for (let i = 0; i * 60000 < all.length; i++) console.log(`FILE ${i} ${all.slice(i * 60000, (i + 1) * 60000)}`);
}

/** The movements of a face people.ts knows, and what the library calls them. */
const FACE: Record<string, RegExp> = {
  closed: /VI_01_PP$/, f: /VI_02_FF$/, s: /VI_07_SS$/, a: /VI_10_aa$/, e: /VI_11_E$/, i: /VI_12_I$/, o: /VI_13_O$/, u: /VI_14_U$/,
  blinkL: /EyeBlinkLeft$/i, blinkR: /EyeBlinkRight$/i, smileL: /MouthSmileLeft$/i, smileR: /MouthSmileRight$/i, browUp: /BrowInnerUp$/i,
  browDownL: /BrowDownLeft$/i, browDownR: /BrowDownRight$/i, frownL: /MouthFrownLeft$/i, frownR: /MouthFrownRight$/i, wideL: /EyeWideLeft$/i, wideR: /EyeWideRight$/i,
};
const boneName = (name: string) => name.replace(/^Bip01_?/, '') || 'Root';

/** A body in three parts (body, head, hair): two bytes a number instead of eight, z up turned into y up. */
async function figure(file: string): Promise<Uint8Array> {
  const root = await read(file);
  let mesh!: THREE.SkinnedMesh;
  root.traverse((one) => { if ((one as THREE.Mesh).isMesh) mesh = one as THREE.SkinnedMesh; });
  root.updateMatrixWorld(true);
  const known = mesh.morphTargetDictionary ?? {};
  const { bones, boneInverses } = mesh.skeleton;
  const g = mesh.geometry;
  const faces = Object.keys(FACE).filter((face) => Object.keys(known).some((name) => FACE[face]!.test(name)));
  const pack = new Pack();
  const parts = [0, 1, 2].map((material) => {
    const pick: number[] = [];
    for (const group of g.groups) if (group.materialIndex === material) for (let i = group.start; i < group.start + group.count; i++) pick.push(i);
    const take = (from: THREE.BufferAttribute, n: number) => {
      const list = new Float32Array(pick.length * n);
      pick.forEach((v, i) => { for (let k = 0; k < n; k++) list[i * n + k] = from.getComponent(v, k); });
      return new THREE.BufferAttribute(list, n);
    };
    const own = new THREE.BufferGeometry();
    for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]] as const) own.setAttribute(name, take(g.attributes[name] as THREE.BufferAttribute, n));
    for (const face of faces) own.setAttribute(`face_${face}`, take(g.morphAttributes.position![known[Object.keys(known).find((name) => FACE[face]!.test(name))!]!] as THREE.BufferAttribute, 3));
    const one = mergeVertices(own, 1e-4);
    const of = (name: string) => one.attributes[name] as THREE.BufferAttribute;
    const n = of('position').count;
    const [position, normal, uv, index, weight] = [new Int16Array(n * 3), new Int8Array(n * 4), new Uint16Array(n * 2), new Uint8Array(n * 4), new Uint8Array(n * 4)];
    const upright = (a: THREE.BufferAttribute, i: number) => [a.getComponent(i, 0), a.getComponent(i, 2), -a.getComponent(i, 1)];
    for (let i = 0; i < n; i++) {
      upright(of('position'), i).forEach((v, k) => { position[i * 3 + k] = Math.round(v * 150); });
      upright(of('normal'), i).forEach((v, k) => { normal[i * 4 + k] = Math.round(v * 127); });
      for (let k = 0; k < 2; k++) {
        const v = of('uv').getComponent(i, k);
        uv[i * 2 + k] = Math.round((((v % 1) + 1) % 1 || (v >= 1 ? 1 : 0)) * 65535);
      }
      // The shares of its bones are whole together: what rounding leaves goes to the first.
      const shares = [0, 1, 2, 3].map((k) => of('skinWeight').getComponent(i, k));
      const sum = shares.reduce((a, b) => a + b, 0) || 1;
      const bytes = shares.map((v) => Math.round((v / sum) * 255));
      bytes[0]! += 255 - bytes.reduce((a, b) => a + b, 0);
      for (let k = 0; k < 4; k++) [index[i * 4 + k], weight[i * 4 + k]] = [of('skinIndex').getComponent(i, k), bytes[k]!];
    }
    const morphs: Record<string, { at: [number, number]; by: [number, number] }> = {};
    for (const face of faces) {
      const [at, by]: [number[], number[]] = [[], []];
      for (let i = 0; i < n; i++) {
        const v = upright(of(`face_${face}`), i).map((x) => Math.round(x * 2000));
        if (!v.some((x) => Math.abs(x) > 6)) continue;
        at.push(i);
        by.push(...v.map((x) => Math.max(-32767, Math.min(32767, x))));
      }
      if (at.length) morphs[face] = { at: pack.put(new Uint16Array(at)), by: pack.put(new Int16Array(by)) };
    }
    return { n, position: pack.put(position), normal: pack.put(normal), uv: pack.put(uv), bones: pack.put(index), weights: pack.put(weight), index: pack.put(new Uint16Array(one.index!.array)), morphs };
  });
  pack.head = {
    bones: bones.map((bone) => ({ name: boneName(bone.name), up: bones.indexOf(bone.parent as THREE.Bone), at: bone.position.toArray().map((v) => +v.toFixed(4)), turn: bone.quaternion.toArray().map((v) => +v.toFixed(5)) })),
    inverse: boneInverses.map((m) => m.toArray().map((v) => +v.toFixed(5))),
    parts,
  };
  return pack.file();
}

/** Recorded movements: the turn of every bone and the way of the hips, key by key. The face and the feet's marks are left out. */
async function movements(files: Record<string, string>): Promise<Uint8Array> {
  const pack = new Pack();
  const clips: Record<string, unknown> = {};
  for (const [id, file] of Object.entries(files)) {
    const clip = (await read(file)).animations[0]!;
    const tracks = clip.tracks.filter((t) => /\.quaternion$/.test(t.name) && !/Footsteps|Nub|Eye|Lip|Mouth|Jaw|Tongue|Masseter|Caninus|Cheek|brow|Nose/i.test(t.name));
    const hips = clip.tracks.find((t) => t.name === 'Bip01.position')!;
    const n = hips.times.length;
    const turns = new Int16Array(tracks.length * n * 4);
    tracks.forEach((track, bone) => {
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) turns[(bone * n + i) * 4 + k] = Math.round(track.values[Math.min(track.times.length - 1, i) * 4 + k]! * 32767);
    });
    const root = Int16Array.from({ length: n * 3 }, (_, i) => Math.round(hips.values[i]! * 60));
    clips[id] = { n, sec: +clip.duration.toFixed(4), bones: tracks.map((t) => boneName(t.name.replace('.quaternion', ''))), turns: pack.put(turns), root: pack.put(root) };
  }
  pack.head = { clips };
  return pack.file();
}

const Packing: React.FC = () => {
  const [handle] = useState(() => delayRender('packing', { timeoutInMilliseconds: 90000 }));
  useEffect(() => {
    const { figure: body, moves } = getInputProps() as Wanted;
    (body ? figure(body) : movements(moves ?? {})).then((bytes) => { tell(bytes); continueRender(handle); }).catch(cancelRender);
  }, [handle]);
  return null;
};

registerRoot(() => <Composition id="person" component={Packing} width={64} height={64} fps={30} durationInFrames={1} />);
