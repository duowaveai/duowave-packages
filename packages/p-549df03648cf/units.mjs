// Millimetres in every file «3D-модели» writes (docs/plans/models-3d.md, «Units»). The model writes sizes in
// millimetres, people say them, slicers expect them; forma calls its unit «metre» in the files that name one. So each
// export is fixed here, after forma: the 3MF says `unit="millimeter"`, the STEP says MILLI METRE, the glTF (metres by
// its rules) gets a scale of 0.001 on its node, the blueprint says «mm». STL and OBJ carry no unit: slicers read them
// as millimetres.

import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

/** The fixed bytes of one export. */
export function inMillimetres(format, bytes) {
    switch (format) {
        case 'glb':
            return glbScaled(bytes, 0.001);
        case '3mf':
            return zipRewrite(bytes, '3D/3dmodel.model', (xml) => xml.replace(/unit="meter"/, 'unit="millimeter"'));
        case 'step':
            return Buffer.from(Buffer.from(bytes).toString('latin1').replaceAll('SI_UNIT($,.METRE.)', 'SI_UNIT(.MILLI.,.METRE.)'), 'latin1');
        case 'svg':
            return Buffer.from(blueprintInMm(Buffer.from(bytes).toString('utf8')), 'utf8');
        default:
            return Buffer.from(bytes);
    }
}

/** The blueprint's words: «80.000 m» → «80 mm», the volume in cm³. */
export function blueprintInMm(svg) {
    const trim = (number) => String(Number(Number(number).toFixed(2)));
    return svg
        .replace(/VOL:\s+(-?[\d.]+) m\^3/g, (_, volume) => `VOL: ${trim(Number(volume) / 1000)} cm^3`)
        .replace(/(-?\d+(?:\.\d+)?) m</g, (_, number) => `${trim(number)} mm<`)
        .replace(/(\d+(?:\.\d+)?) x (\d+(?:\.\d+)?) x (\d+(?:\.\d+)?) m</g, (_, x, y, z) => `${trim(x)} x ${trim(y)} x ${trim(z)} mm<`)
        .replace(/SIZE: ([\d.]+) x ([\d.]+) x ([\d.]+) m</g, (_, x, y, z) => `SIZE: ${trim(x)} x ${trim(y)} x ${trim(z)} mm<`);
}

/** A `.glb` with every root node scaled: the JSON chunk rewritten, the binary chunk as it was. */
export function glbScaled(bytes, factor) {
    const glb = Buffer.from(bytes);
    if (glb.toString('latin1', 0, 4) !== 'glTF') throw new Error('not a glb');
    const jsonLength = glb.readUInt32LE(12);
    if (glb.toString('latin1', 16, 20) !== 'JSON') throw new Error('glb: no JSON chunk');
    const json = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength));
    const rest = glb.subarray(20 + jsonLength);
    const roots = new Set(json.scenes?.[json.scene ?? 0]?.nodes ?? (json.nodes ?? []).map((_, index) => index));
    for (const index of roots) {
        const node = json.nodes?.[index];
        if (!node) continue;
        // Scaled about the origin: a matrix — its first three rows (column-major: all but the last element; the row of
        // zeros stays zero); TRS — its scale and its translation.
        if (node.matrix) node.matrix = node.matrix.map((value, at) => (at < 15 ? value * factor : value));
        else {
            node.scale = (node.scale ?? [1, 1, 1]).map((value) => value * factor);
            if (node.translation) node.translation = node.translation.map((value) => value * factor);
        }
    }
    let text = Buffer.from(JSON.stringify(json), 'utf8');
    const pad = (4 - (text.length % 4)) % 4;
    if (pad) text = Buffer.concat([text, Buffer.alloc(pad, 0x20)]);
    const header = Buffer.alloc(20);
    header.write('glTF', 0, 'latin1');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(20 + text.length + rest.length, 8);
    header.writeUInt32LE(text.length, 12);
    header.write('JSON', 16, 'latin1');
    return Buffer.concat([header, text, rest]);
}

// ——— A zip, just enough for a 3MF: read every entry, change one, write them all back ———

function readZip(bytes) {
    const zip = Buffer.from(bytes);
    let end = -1;
    for (let at = zip.length - 22; at >= Math.max(0, zip.length - 65_557); at -= 1) {
        if (zip.readUInt32LE(at) === 0x06054b50) {
            end = at;
            break;
        }
    }
    if (end < 0) throw new Error('3mf: not a zip');
    const count = zip.readUInt16LE(end + 10);
    let at = zip.readUInt32LE(end + 16);
    const entries = [];
    for (let index = 0; index < count; index += 1) {
        if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error('3mf: a broken zip');
        const method = zip.readUInt16LE(at + 10);
        const packed = zip.readUInt32LE(at + 20);
        const nameLength = zip.readUInt16LE(at + 28);
        const extraLength = zip.readUInt16LE(at + 30);
        const commentLength = zip.readUInt16LE(at + 32);
        const local = zip.readUInt32LE(at + 42);
        const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
        const dataAt = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
        const raw = zip.subarray(dataAt, dataAt + packed);
        const data = method === 0 ? Buffer.from(raw) : method === 8 ? inflateRawSync(raw) : null;
        if (!data) throw new Error(`3mf: unknown packing ${method}`);
        entries.push({ name, data });
        at += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
}

function writeZip(entries) {
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const { name, data } of entries) {
        const nameBytes = Buffer.from(name, 'utf8');
        const packed = deflateRawSync(data);
        const crc = crc32(data);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0x0800, 6);
        local.writeUInt16LE(8, 8);
        local.writeUInt16LE(0, 10);
        local.writeUInt16LE(0x21, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(packed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(nameBytes.length, 26);
        local.writeUInt16LE(0, 28);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt16LE(0, 12);
        central.writeUInt16LE(0x21, 14);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(packed.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(nameBytes.length, 28);
        central.writeUInt32LE(offset, 42);
        locals.push(local, nameBytes, packed);
        centrals.push(central, nameBytes);
        offset += 30 + nameBytes.length + packed.length;
    }
    const centralBytes = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(centralBytes.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, centralBytes, end]);
}

/** The zip with one text entry changed by `change`; the rest as it was. */
export function zipRewrite(bytes, name, change) {
    const entries = readZip(bytes);
    const entry = entries.find((one) => one.name === name);
    if (!entry) throw new Error(`3mf: no ${name}`);
    entry.data = Buffer.from(change(entry.data.toString('utf8')), 'utf8');
    return writeZip(entries);
}

/** One text entry of a zip (for the tests). */
export function zipText(bytes, name) {
    return readZip(bytes).find((one) => one.name === name)?.data.toString('utf8') ?? null;
}
