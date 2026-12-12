/* Saarthi UI: one place that loads Three.js and the post passes the scenes need. Pages provide an import map for "three". */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export { THREE };
export const addons = { EffectComposer, RenderPass, UnrealBloomPass, OutputPass };
