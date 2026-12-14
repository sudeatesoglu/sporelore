import {
  BoxGeometry,
  BufferGeometry,
  InstancedMesh,
  Layers,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Points,
  Scene,
} from 'three';
import { describe, expect, it } from 'vitest';
import { costOf } from './cost.ts';

const box = () => new BoxGeometry(1, 1, 1);
const material = new MeshBasicMaterial();

function camera() {
  const seeing = new OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  seeing.position.set(0, 50, 0);
  seeing.lookAt(0, 0, 0);
  return seeing;
}

describe('costOf', () => {
  it('counts the triangles of every copy and one draw call for all of them', () => {
    const scene = new Scene();
    const copies = new InstancedMesh(box(), material, 10);
    copies.count = 4;
    scene.add(copies, new Mesh(box(), material));
    expect(costOf(scene, camera(), new Layers()).picture).toEqual({ triangles: 60, calls: 2 });
  });

  it('leaves out what is hidden, out of sight or on another layer', () => {
    const scene = new Scene();
    const hidden = new Mesh(box(), material);
    hidden.visible = false;
    const away = new Mesh(box(), material);
    away.position.set(500, 0, 0);
    const elsewhere = new Mesh(box(), material);
    elsewhere.layers.set(3);
    scene.add(hidden, away, elsewhere);
    expect(costOf(scene, camera(), new Layers()).picture).toEqual({ triangles: 0, calls: 0 });
  });

  it('counts points as a draw call without triangles', () => {
    const scene = new Scene();
    const points = new Points(new BufferGeometry().setFromPoints([]), material);
    points.frustumCulled = false;
    scene.add(points);
    expect(costOf(scene, camera(), new Layers()).picture).toEqual({ triangles: 0, calls: 1 });
  });

  it('counts the shadows of what the sun sees, wherever the camera looks', () => {
    const scene = new Scene();
    const caster = new Mesh(box(), material);
    caster.castShadow = true;
    caster.position.set(500, 0, 0);
    caster.layers.set(1);
    const sun = new Layers();
    sun.set(1);
    scene.add(caster, new Mesh(box(), material));
    expect(costOf(scene, camera(), sun).shadows).toEqual({ triangles: 12, calls: 1 });
  });

  it('counts shapes without an index', () => {
    const scene = new Scene();
    scene.add(new Mesh(box().toNonIndexed(), material));
    expect(costOf(scene, camera(), new Layers()).picture.triangles).toBe(12);
  });
});
