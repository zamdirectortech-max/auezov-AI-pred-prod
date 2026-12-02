import fs from "node:fs";

for (const file of process.argv.slice(2)) {
  const data = fs.readFileSync(file);
  if (data.toString("utf8", 0, 4) !== "glTF") throw new Error(`${file}: not a GLB file`);
  let offset = 12;
  let json;
  while (offset < data.length) {
    const length = data.readUInt32LE(offset);
    const type = data.readUInt32LE(offset + 4);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString("utf8", offset + 8, offset + 8 + length).trim());
    offset += 8 + length;
  }
  const morphs = (json.meshes ?? []).flatMap((mesh) => (mesh.primitives ?? []).flatMap((primitive) => primitive.targets ?? []));
  const targetNames = (json.meshes ?? []).flatMap((mesh) => mesh.extras?.targetNames ?? []);
  console.log(JSON.stringify({
    file,
    bytes: data.length,
    generator: json.asset?.generator,
    scenes: json.scenes?.length ?? 0,
    nodes: json.nodes?.length ?? 0,
    meshes: json.meshes?.length ?? 0,
    materials: json.materials?.length ?? 0,
    textures: json.textures?.length ?? 0,
    skins: json.skins?.length ?? 0,
    animations: (json.animations ?? []).map((a) => ({ name: a.name, channels: a.channels?.length ?? 0 })),
    morphTargetCount: morphs.length,
    morphTargetNames: targetNames,
    nodeNames: (json.nodes ?? []).map((n) => n.name).filter(Boolean).slice(0, 80),
  }, null, 2));
}
