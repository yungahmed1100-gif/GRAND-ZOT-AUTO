import * as THREE from 'three';

export interface Part { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }
/** The frame around a plant: half its width and its height, in metres. */
export interface Box { half: number; tall: number }

const CELL = 256, TURNS = 2;
/** Where the player is, for plants that change between a model and its picture. */
export const FOCUS = { uFocus: { value: new THREE.Vector2(1e6, 1e6) }, uReach: { value: 1 } };

/** Photographs every kind of plant from the side, without light, so far away each one can be a single picture. One row per side, one column per kind. */
export class PlantAlbum {
  private readonly target: THREE.WebGLRenderTarget;
  constructor(private readonly kinds: number) {
    this.target = new THREE.WebGLRenderTarget(CELL * kinds, CELL * TURNS, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  }
  get texture() { return this.target.texture; }
  shoot(renderer: THREE.WebGLRenderer, plants: readonly { parts: readonly Part[]; box: Box }[]): void {
    const camera = new THREE.OrthographicCamera(), before = { target: renderer.getRenderTarget(), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear };
    renderer.setRenderTarget(this.target); renderer.autoClear = false; this.target.scissorTest = true;
    plants.forEach(({ parts, box }, k) => {
      const scene = new THREE.Scene(), made: THREE.Material[] = [];
      for (const p of parts) { const m = new THREE.MeshBasicMaterial({ map: p.material.map, color: p.material.color, vertexColors: p.material.vertexColors, alphaTest: p.material.alphaTest * 0.6, side: THREE.DoubleSide, fog: false }); made.push(m); scene.add(new THREE.Mesh(p.geometry, m)); }
      camera.left = -box.half; camera.right = box.half; camera.bottom = 0; camera.top = box.tall; camera.near = 0.1; camera.far = 100; camera.updateProjectionMatrix();
      for (let t = 0; t < TURNS; t++) {
        const a = (t / TURNS) * Math.PI; camera.position.set(Math.sin(a) * 50, 0, Math.cos(a) * 50); camera.lookAt(0, 0, 0); this.target.viewport.set(k * CELL, t * CELL, CELL, CELL); this.target.scissor.set(k * CELL, t * CELL, CELL, CELL);
        // The empty part has the colour of leaves, so smaller copies of the picture get no dark edge.
        renderer.setRenderTarget(this.target); renderer.setClearColor('#5d6a40', 0); renderer.clear(); renderer.render(scene, camera);
      }
      for (const m of made) m.dispose();
    });
    renderer.setRenderTarget(before.target); renderer.setClearColor(before.clear, before.alpha); renderer.autoClear = before.auto;
  }

  /** Upright pictures that turn to the camera. Each stays folded away while its square is near enough to show models. */
  material(): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ map: this.texture, alphaTest: 0.42, roughness: 1 });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, FOCUS);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aHome; attribute vec4 aFrame; uniform vec2 uFocus; uniform float uReach;`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2( ( aFrame.x + uv.x ) / ${this.kinds}.0, ( aFrame.w + uv.y ) / ${TURNS}.0 );`)
        .replace('#include <defaultnormal_vertex>', /* glsl */`
          vec3 iAt = instanceMatrix[ 3 ].xyz; vec2 iTo = cameraPosition.xz - iAt.xz; iTo /= max( length( iTo ), 0.01 ); vec3 iSide = vec3( iTo.y, 0.0, - iTo.x );
          float iWide = length( instanceMatrix[ 0 ].xyz ) * aFrame.y, iTall = length( instanceMatrix[ 1 ].xyz ) * aFrame.z, iShown = step( aHome.z * uReach, distance( aHome.xy, uFocus ) );
          // Lit like a ball: bright towards the sun, darker below.
          vec3 transformedNormal = mat3( viewMatrix ) * normalize( iSide * position.x * 1.3 + vec3( iTo.x, 0.0, iTo.y ) * 0.7 + vec3( 0.0, position.y * 1.5 - 0.35, 0.0 ) );`)
        .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4( iAt + ( iSide * position.x * iWide + vec3( 0.0, position.y * iTall, 0.0 ) ) * iShown, 1.0 ); gl_Position = projectionMatrix * mvPosition;');
    };
    m.customProgramCacheKey = () => `plant-picture-${this.kinds}`;
    return m;
  }
}
/** The picture's own shape: one metre to each side and one metre tall, stretched by each plant. */
export const pictureGeometry = () => new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0);
export const SIDES = TURNS;
