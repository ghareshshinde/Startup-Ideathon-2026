import{n as e}from"./rolldown-runtime-BLXQ4ufn.js";import{D as t,E as n,T as r,_ as i,a,d as o,f as s,i as c,l,n as u,o as d,p as f,s as p,w as m,x as h}from"./three.module-hLgM3YF9.js";var g={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},_=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},v=new f(-1,1,1,-1,0,1),y=new class extends u{constructor(){super(),this.setAttribute(`position`,new p([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new p([0,2,0,0,2,0],2))}},b=class{constructor(e){this._mesh=new o(y,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,v)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},x=class extends _{constructor(e,t){super(),this.textureID=t===void 0?`tDiffuse`:t,e instanceof h?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=m.clone(e.uniforms),this.material=new h({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this.fsQuad=new b(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this.fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}},S=class extends _{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},C=class extends _{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},w=class{constructor(e,n){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),n===void 0){let i=e.getSize(new r);this._width=i.width,this._height=i.height,n=new t(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:l}),n.texture.name=`EffectComposer.rt1`}else this._width=n.width,this._height=n.height;this.renderTarget1=n,this.renderTarget2=n.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new x(g),this.copyPass.material.blending=0,this.clock=new c}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){e===void 0&&(e=this.clock.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}S!==void 0&&(r instanceof S?n=!0:r instanceof C&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new r);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},ee=class extends _{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new a}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},te={name:`LuminosityHighPassShader`,shaderID:`luminosityHighPass`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new a(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},T=class e extends _{constructor(e,i,o,c){super(),this.strength=i===void 0?1:i,this.radius=o,this.threshold=c,this.resolution=e===void 0?new r(256,256):new r(e.x,e.y),this.clearColor=new a(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let u=Math.round(this.resolution.x/2),d=Math.round(this.resolution.y/2);this.renderTargetBright=new t(u,d,{type:l}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let n=new t(u,d,{type:l});n.texture.name=`UnrealBloomPass.h`+e,n.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(n);let r=new t(u,d,{type:l});r.texture.name=`UnrealBloomPass.v`+e,r.texture.generateMipmaps=!1,this.renderTargetsVertical.push(r),u=Math.round(u/2),d=Math.round(d/2)}let f=te;this.highPassUniforms=m.clone(f.uniforms),this.highPassUniforms.luminosityThreshold.value=c,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new h({uniforms:this.highPassUniforms,vertexShader:f.vertexShader,fragmentShader:f.fragmentShader}),this.separableBlurMaterials=[];let p=[3,5,7,9,11];u=Math.round(this.resolution.x/2),d=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this.getSeperableBlurMaterial(p[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new r(1/u,1/d),u=Math.round(u/2),d=Math.round(d/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=i,this.compositeMaterial.uniforms.bloomRadius.value=.1;let _=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=_,this.bloomTintColors=[new n(1,1,1),new n(1,1,1),new n(1,1,1),new n(1,1,1),new n(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;let v=g;this.copyUniforms=m.clone(v.uniforms),this.blendMaterial=new h({uniforms:this.copyUniforms,vertexShader:v.vertexShader,fragmentShader:v.fragmentShader,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new a,this.oldClearAlpha=1,this.basic=new s,this.fsQuad=new b(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),i=Math.round(t/2);this.renderTargetBright.setSize(n,i);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,i),this.renderTargetsVertical[e].setSize(n,i),this.separableBlurMaterials[e].uniforms.invSize.value=new r(1/n,1/i),n=Math.round(n/2),i=Math.round(i/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this.oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=r.texture,t.setRenderTarget(null),t.clear(),this.fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this.fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this.fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this.fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this.fsQuad.render(t),s=this.renderTargetsVertical[n];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this.fsQuad.render(t),this.fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this.fsQuad.render(t)):(t.setRenderTarget(r),this.fsQuad.render(t)),t.setClearColor(this._oldClearColor,this.oldClearAlpha),t.autoClear=o}getSeperableBlurMaterial(e){let t=[];for(let n=0;n<e;n++)t.push(.39894*Math.exp(-.5*n*n/(e*e))/e);return new h({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new r(.5,.5)},direction:{value:new r(.5,.5)},gaussianCoefficients:{value:t}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {
					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}getCompositeMaterial(e){return new h({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}};T.BlurDirectionX=new r(1,0),T.BlurDirectionY=new r(0,1);var E={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`
	
		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},ne=class extends _{constructor(){super();let e=E;this.uniforms=m.clone(e.uniforms),this.material=new i({name:e.name,uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader}),this.fsQuad=new b(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},d.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7&&(this.material.defines.NEUTRAL_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};function D(e){let{THREE:t,addons:n,topojson:r,canvas:i}=e,{EffectComposer:a,RenderPass:o,UnrealBloomPass:s,OutputPass:c}=n,l=matchMedia(`(prefers-reduced-motion: reduce)`).matches,u=Math.PI/180,d=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),f=(e,t,n)=>e+(t-e)*n,p=(e,t,n)=>{let r=d((n-e)/(t-e));return r*r*(3-2*r)},m=e=>e>=1?1:1-2**(-10*e),h=()=>i.clientWidth||innerWidth,g=()=>i.clientHeight||innerHeight,_=()=>h()<(e.smallBelow||820),v;try{v=new t.WebGLRenderer({canvas:i,antialias:!0,alpha:!!e.transparent,powerPreference:`high-performance`})}catch(t){return e.onFail&&e.onFail(t),null}let y=new t.Scene,b=new t.PerspectiveCamera(35,h()/g(),.1,200);b.position.set(0,0,9);let x=new t.Group,S=new t.Group,C=new t.Group;y.add(x),x.add(S),S.add(C);function w(e,n,r=2){let i=(90-e)*u,a=(n+180)*u;return new t.Vector3(-r*Math.sin(i)*Math.cos(a),r*Math.cos(i),r*Math.sin(i)*Math.sin(a))}function ee(e){let t=e.clone().normalize(),n=Math.asin(t.y)/u,r=Math.atan2(t.z,-t.x)/u-180;return r=(r+540)%360-180,[n,r]}function te(e,t){let n=w(0,t,1);return{y:Math.atan2(-n.x,n.z),x:e*u}}let T=Object.fromEntries((e.places||[]).map(e=>[e.id,[e.lat,e.lon]])),E={uTime:{value:0},uPix:{value:1}},ne=new t.Mesh(new t.SphereGeometry(1.984,96,96),new t.ShaderMaterial({uniforms:{},vertexShader:`varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,fragmentShader:`varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.-max(dot(vN,vV),0.),2.4); vec3 c = mix(vec3(.012,.018,.032), vec3(.06,.09,.15), f); gl_FragColor = vec4(c,1.); }`}));C.add(ne);let D=new t.Mesh(new t.SphereGeometry(2.26,64,64),new t.ShaderMaterial({uniforms:{uWarm:{value:.3}},side:t.BackSide,transparent:!0,blending:t.AdditiveBlending,depthWrite:!1,vertexShader:`varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,fragmentShader:`uniform float uWarm; varying vec3 vN; varying vec3 vV; void main(){ float d = -dot(vN, vV); float i = pow(smoothstep(0., .5, d), 3.4) * .42; vec3 c = mix(vec3(.42,.6,1.), vec3(1.,.72,.38), uWarm); gl_FragColor = vec4(c*i, i); }`}));S.add(D);let O=new t.ShaderMaterial({uniforms:{...E,uIndia:{value:.4},uFlare:{value:0}},transparent:!0,depthWrite:!1,vertexShader:`
    attribute float aIndia; attribute float aRand;
    uniform float uTime; uniform float uPix; uniform float uIndia; uniform float uFlare;
    varying float vIndia; varying float vFace; varying float vTw;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position,1.);
      vec3 n = normalize(normalMatrix * normalize(position));
      vFace = smoothstep(-.05, .45, dot(n, normalize(-mv.xyz)));
      vIndia = aIndia * uIndia;
      vTw = .75 + .25*sin(uTime*1.3 + aRand*40.);
      float s = (2.1 + aIndia*uIndia*1.2 + aIndia*uFlare*1.6) * uPix;
      gl_PointSize = min(s * (7.5 / -mv.z), 3.6 * uPix);
      gl_Position = projectionMatrix * mv;
    }`,fragmentShader:`
    varying float vIndia; varying float vFace; varying float vTw;
    void main(){
      vec2 q = gl_PointCoord - .5; float d = length(q);
      float a = smoothstep(.5, .2, d);
      vec3 base = vec3(.46,.53,.66);
      vec3 gold = vec3(1.,.74,.38);
      vec3 c = mix(base, gold*1.25, vIndia);
      gl_FragColor = vec4(c, a * vFace * mix(.62, 1., vIndia) * vTw);
    }`});async function k(){let n=await(await fetch(e.landUrl)).json(),i=r.feature(n,n.objects.countries).features,a=2048,o=1024,s=document.createElement(`canvas`);s.width=a,s.height=o;let c=s.getContext(`2d`,{willReadFrequently:!0}),l=(e,t)=>{c.fillStyle=t,c.beginPath(),(e.type===`Polygon`?[e.coordinates]:e.coordinates).forEach(e=>e.forEach(e=>{e.forEach(([e,t],n)=>{let r=(e+180)/360*a,i=(90-t)/180*o;n?c.lineTo(r,i):c.moveTo(r,i)}),c.closePath()})),c.fill(`evenodd`)};i.forEach(e=>e.geometry&&l(e.geometry,`rgb(0,0,255)`)),i.filter(t=>t.id===String(e.highlightId)).forEach(e=>l(e.geometry,`rgb(255,0,255)`));let d=c.getImageData(0,0,a,o).data,f=_()?48e3:72e3,p=[],m=[],h=[],g=Math.PI*(3-Math.sqrt(5));for(let e=0;e<f;e++){let t=1-e/(f-1)*2,n=Math.sqrt(1-t*t),r=g*e,i=Math.cos(r)*n,s=Math.sin(r)*n,c=Math.asin(t)/u,l=(Math.atan2(s,-i)/u-180+540)%360-180,_=Math.floor((l+180)/360*a)%a,v=(Math.floor((90-c)/180*o)*a+_)*4;if(d[v+2]>128){let e=w(c,l,2.004);p.push(e.x,e.y,e.z),m.push(+(d[v]>128)),h.push(Math.random())}}let v=new t.BufferGeometry;v.setAttribute(`position`,new t.Float32BufferAttribute(p,3)),v.setAttribute(`aIndia`,new t.Float32BufferAttribute(m,1)),v.setAttribute(`aRand`,new t.Float32BufferAttribute(h,1)),C.add(new t.Points(v,O))}function A(e,n){let r=document.createElement(`canvas`);r.width=r.height=128;let i=r.getContext(`2d`),a=i.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,e),a.addColorStop(.18,e),a.addColorStop(.42,n),a.addColorStop(1,`rgba(0,0,0,0)`),i.fillStyle=a,i.fillRect(0,0,128,128);let o=new t.CanvasTexture(r);return o.colorSpace=t.SRGBColorSpace,o}let j={gold:{tex:A(`rgba(255,236,200,1)`,`rgba(244,184,96,.35)`),color:0xf4b860},ice:{tex:A(`rgba(235,243,255,1)`,`rgba(169,200,255,.35)`),color:0xa9c8ff}},M={};(e.places||[]).forEach(e=>{let n=j[e.tone||`gold`],r=new t.Group;r.position.copy(w(e.lat,e.lon,2.012));let i=new t.Sprite(new t.SpriteMaterial({map:n.tex,blending:t.AdditiveBlending,depthWrite:!1,transparent:!0}));i.scale.setScalar(.15),r.add(i);let a=new t.Mesh(new t.RingGeometry(.06,.068,64),new t.MeshBasicMaterial({color:n.color,transparent:!0,opacity:.8,side:t.DoubleSide,blending:t.AdditiveBlending,depthWrite:!1}));a.lookAt(r.position.clone().multiplyScalar(2)),r.add(a),r.visible=e.show!==!1,C.add(r),M[e.id]={g:r,spr:i,ring:a,base:e.size||.15}});let re=(e,n)=>new t.ShaderMaterial({uniforms:{...E,uDraw:{value:0},uPulse:{value:-1},uC1:{value:new t.Color(e)},uC2:{value:new t.Color(n)}},transparent:!0,depthWrite:!1,blending:t.AdditiveBlending,vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,fragmentShader:`
    uniform float uTime; uniform float uDraw; uniform float uPulse; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv;
    void main(){
      float s = vUv.x;
      if (s > uDraw) discard;
      vec3 c = mix(uC1, uC2, s);
      float dash = smoothstep(.0,.04, fract(s*9. - uTime*.35)) * smoothstep(.22,.12, fract(s*9. - uTime*.35));
      float head = smoothstep(.06, 0., uDraw - s) * step(uDraw, .999);
      float pulse = uPulse < 0. ? 0. : exp(-pow((s - uPulse)*28., 2.)) * 3.;
      float trail = uPulse < 0. ? 0. : smoothstep(uPulse - .35, uPulse, s) * step(s, uPulse) * .7;
      float a = .28 + dash*.55 + head*1.2 + pulse + trail;
      gl_FragColor = vec4(c * a, a);
    }`});function ie(e,n,r,i,a=.0075){let o=w(...T[e],2.008),s=w(...T[n],2.008),c=o.clone().add(s).normalize().multiplyScalar(2+r),l=o.clone().lerp(c,.66).normalize().multiplyScalar(2+r*.92),u=s.clone().lerp(c,.66).normalize().multiplyScalar(2+r*.92),d=new t.CubicBezierCurve3(o,l,u,s),f=new t.Mesh(new t.TubeGeometry(d,240,a,8,!1),i);return C.add(f),{m:f,mat:i,curve:d,from:e,to:n}}let N=e=>e===`ice`?0xa9c8ff:0xf4b860,P=(e.arcs||[]).map(e=>ie(e.from,e.to,e.height??.5,re(N(F(e.from)),N(F(e.to))),e.radius??.008));function F(t){let n=(e.places||[]).find(e=>e.id===t);return n?n.tone:`gold`}let I=e.core||null,L=I?w(I.lat,I.lon,2+(I.alt??.62)):new t.Vector3,R=new t.Group;R.position.copy(L),I&&C.add(R);let z=new t.Mesh(new t.IcosahedronGeometry(.075,4),new t.ShaderMaterial({uniforms:E,vertexShader:`varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,fragmentShader:`uniform float uTime; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.-max(dot(vN,vV),0.),1.5); vec3 c = mix(vec3(1.,.93,.8), vec3(1.,.62,.25), f); gl_FragColor = vec4(c*(1.4+.2*sin(uTime*2.)),1.); }`}));R.add(z),R.add(z);let B=new t.LineSegments(new t.EdgesGeometry(new t.IcosahedronGeometry(.16,1)),new t.LineBasicMaterial({color:0xf4b860,transparent:!0,opacity:.55,blending:t.AdditiveBlending,depthWrite:!1}));R.add(B);let V=[.24,.3].map((e,n)=>{let r=new t.Mesh(new t.TorusGeometry(e,.0022,8,160),new t.MeshBasicMaterial({color:n?0xa9c8ff:0xf4b860,transparent:!0,opacity:.7,blending:t.AdditiveBlending,depthWrite:!1}));return r.rotation.set(1.1+n*.5,n*.8,0),R.add(r),r}),H=new t.Sprite(new t.SpriteMaterial({map:j.gold.tex,blending:t.AdditiveBlending,transparent:!0,depthWrite:!1,opacity:.6}));H.scale.setScalar(.5),R.add(H);let ae=(e.beams||[]).filter(e=>M[e]).map(e=>{let n=new t.BufferGeometry().setFromPoints([L.clone(),M[e].g.position.clone()]),r=new t.Line(n,new t.LineBasicMaterial({color:0xffd9a0,transparent:!0,opacity:0,blending:t.AdditiveBlending,depthWrite:!1}));return C.add(r),r}),oe=new t.ShaderMaterial({uniforms:{uOp:{value:1}},transparent:!0,depthWrite:!1,side:t.DoubleSide,vertexShader:`attribute vec3 aTint; varying vec2 vUv; varying vec3 vT; void main(){ vUv=uv; vT=aTint; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,fragmentShader:`uniform float uOp; varying vec2 vUv; varying vec3 vT;
    float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
    void main(){
      vec2 p = vUv - .5; float d = box(p, vec2(.5,.5), .08);
      float edge = smoothstep(.0, -.02, d) - smoothstep(-.03, -.06, d);
      float fill = smoothstep(0., -.01, d);
      float lines = 0.;
      for (int i=0;i<4;i++){ float y = .28 - float(i)*.13; float w = i==0 ? .22 : .34 - float(i)*.04; lines += step(abs(p.y - y), .018) * step(abs(p.x + .34 - w), w); }
      vec3 c = vec3(.04,.06,.1)*fill + vT*edge*1.4 + vT*lines*.55;
      gl_FragColor = vec4(c, (fill*.72 + edge) * uOp);
    }`}),U=I?e.docCount??22:0,W=new t.PlaneGeometry(.17,.22),G=[],K=(()=>{let e=7;return()=>(e=e*16807%0x7fffffff)/0x7fffffff})();for(let e=0;e<U;e++){let n=W.clone(),r=e%3==0?new t.Color(0xa9c8ff):new t.Color(0xf4b860),i=new Float32Array(n.attributes.position.count*3);for(let e=0;e<n.attributes.position.count;e++)r.toArray(i,e*3);n.setAttribute(`aTint`,new t.BufferAttribute(i,3));let a=new t.Mesh(n,oe),o=w(I.lat+(K()-.5)*70,I.lon+(K()-.5)*110,2.9+K()*1.1);G.push({m:a,start:o,spinv:(K()-.5)*2,delay:K()*.45}),y.add(a),a.visible=!1}{let n=1600,r=new Float32Array(n*3);for(let e=0;e<n;e++)new t.Vector3().randomDirection().multiplyScalar(40+Math.random()*50).toArray(r,e*3);let i=new t.BufferGeometry;i.setAttribute(`position`,new t.BufferAttribute(r,3)),e.stars!==!1&&y.add(new t.Points(i,new t.PointsMaterial({color:9412796,size:.12,sizeAttenuation:!0,transparent:!0,opacity:.55,depthWrite:!1})))}let se=e=>{if(typeof e==`string`&&e.startsWith(`mid:`)){let[t,n]=e.slice(4).split(`,`),r=ee(w(...T[t]).add(w(...T[n])));return[r[0]-6,r[1]]}return e},q={face:[20,60],dist:8,sx:0,sy:0,highlight:.6,arcs:1,docs:0,core:0,beams:0,warm:.3},ce=e=>{let t={...q,...e};return t.face=se(t.face),t},J=(e.states||[q]).map(ce),le=(e.mobileStates||e.states||[q]).map((t,n)=>e.mobileStates?ce(t):{...J[n],dist:J[n].dist*1.55+1.5,sx:0,sy:J[n].sy+.95});function ue(e){let t=_()?le:J;if(t.length===1)return t[0];let n=Math.max(0,Math.min(t.length-2,Math.floor(e))),r=p(0,1,e-n),i=t[n],a=t[n+1],o={};for(let e in i)o[e]=Array.isArray(i[e])?i[e].map((t,n)=>f(t,a[e][n],r)):f(i[e],a[e],r);return o}v.toneMapping=t.ACESFilmicToneMapping,v.toneMappingExposure=1.05,e.transparent&&v.setClearColor(e.clearColor??0,e.clearColor==null?0:1);let Y=new a(v);Y.addPass(new o(y,b)),Y.addPass(new s(new t.Vector2(h(),g()),e.bloom??.5,.5,.22)),Y.addPass(new c);function de(){let e=Math.min(devicePixelRatio,_()?1.5:1.75);v.setPixelRatio(e),v.setSize(h(),g(),!1),Y.setPixelRatio(e),Y.setSize(h(),g()),b.aspect=h()/g(),b.updateProjectionMatrix(),E.uPix.value=e*Math.min(1.25,g()/900)}let fe=new ResizeObserver(de);fe.observe(i);let X={x:0,y:0,sx:0,sy:0},pe=e=>{e.pointerType===`mouse`&&(X.x=e.clientX/innerWidth-.5,X.y=e.clientY/innerHeight-.5)};addEventListener(`pointermove`,pe,{passive:!0});let Z={target:e.start??0,smooth:e.start??0,intro:l||e.intro===!1?1:0},me=null,he=!!e.pulseLoop,Q=e.pulseArc??0,ge=P[Q]&&P[Q].to,_e=new t.Clock,$=new t.Vector3,ve=new t.Vector3,ye=new t.Quaternion,be=[];function xe(){let e=Math.min(_e.getDelta(),.05),t=_e.elapsedTime;E.uTime.value=t,Z.smooth=l?Z.target:f(Z.smooth,Z.target,1-Math.exp(-4.2*e)),Z.intro<1&&(Z.intro=Math.min(1,Z.intro+e/2.4));let n=ue(Z.smooth),r=m(Z.intro);X.sx=f(X.sx,X.x,1-Math.exp(-3*e)),X.sy=f(X.sy,X.y,1-Math.exp(-3*e));let i=te(n.face[0],n.face[1]);C.rotation.y=i.y+(l?0:Math.sin(t*.12)*.035)+(1-r)*-.9,S.rotation.x=i.x,x.position.set(n.sx,n.sy,0),b.position.set(X.sx*.35,-X.sy*.25,n.dist+(1-r)*6),b.lookAt(0,0,0),O.uniforms.uIndia.value=n.highlight,D.material.uniforms.uWarm.value=n.warm,P.forEach(e=>{e.mat.uniforms.uDraw.value=Math.max(n.arcs,1e-4),e.m.visible=n.arcs>.002});let a=he?l?.62:t*.22%1.25:me,o=a!=null&&P[Q];P.forEach((e,t)=>{e.mat.uniforms.uPulse.value=o&&t===Q?d((a-.05)/.55)*1.05:-1});let s=o?p(.5,.62,a)*(1-p(.75,1,a)):0;O.uniforms.uFlare.value=s,b.updateMatrixWorld(),Object.entries(M).forEach(([e,n],r)=>{let i=(t*.55+r*.33)%1;n.ring.scale.setScalar(1+i*2.2),n.ring.material.opacity=(1-i)*.7,n.spr.scale.setScalar(n.base+(e===ge?s*.22:0)+Math.sin(t*2.2+r)*.01),n.g.getWorldPosition($);let a=$.clone().sub(x.position).normalize(),o=p(-.05,.25,a.dot(ve.copy(b.position).sub($).normalize()));n.spr.material.opacity=o,n.ring.visible=o>.05,n.facing=o}),R.scale.setScalar(Math.max(1e-4,n.core)),R.visible=!!I&&n.core>.01,B.rotation.set(t*.21,t*.33,0),V[0].rotation.z=t*.4,V[1].rotation.z=-t*.3,ae.forEach(e=>e.material.opacity=n.beams*(.55+.25*Math.sin(t*3))),x.updateMatrixWorld(!0);let c=C.localToWorld(ve.copy(L));ye.copy(b.quaternion),G.forEach((e,r)=>{if(e.m.visible=n.docs>.02,!e.m.visible)return;let i=l?r/U:(t*.16+r/U+e.delay)%1,a=m(i*1.05);e.m.position.lerpVectors(C.localToWorld($.copy(e.start)),c,a),e.m.position.y+=Math.sin(a*Math.PI)*.18,e.m.quaternion.copy(ye),e.m.rotateZ(e.spinv*(1-a)*.6);let o=p(0,.12,i)*(1-p(.82,1,i));e.m.scale.setScalar(Math.max(1e-4,(1-a*.85)*o*n.docs))}),Y.render(),be.forEach(e=>e(n,Z.smooth,t))}let Se=new t.Vector3;function Ce(e){let t=M[e];return t?(t.g.getWorldPosition(Se).project(b),{x:(Se.x*.5+.5)*h(),y:(-Se.y*.5+.5)*g(),visible:(t.facing??1)>.3}):null}de();let we=k().then(()=>(v.setAnimationLoop(xe),De)),Te=!0,Ee=()=>v.setAnimationLoop(document.hidden||!Te?null:xe);document.addEventListener(`visibilitychange`,Ee),i.addEventListener(`webglcontextlost`,t=>{t.preventDefault(),e.onFail&&e.onFail(t)});let De={ready:we,rig:Z,project:Ce,setTarget:e=>{Z.target=e},setPulse:e=>{me=e,he=!1},setPulseLoop:e=>{he=e},showPlace:(e,t=!0)=>{M[e]&&(M[e].g.visible=t)},onFrame:e=>be.push(e),setActive:e=>{e!==Te&&(Te=e,Ee())},destroy:()=>{v.setAnimationLoop(null),fe.disconnect(),removeEventListener(`pointermove`,pe),document.removeEventListener(`visibilitychange`,Ee),v.dispose()}};return De}var O=()=>matchMedia(`(prefers-reduced-motion: reduce)`).matches,k=(e,t=0,n=1)=>Math.min(n,Math.max(t,e)),A=(e,t,n)=>{let r=k((n-e)/(t-e));return r*r*(3-2*r)},j=e=>e>=1?1:1-2**(-10*e);function M(e){e.setAttribute(`aria-label`,e.textContent.replace(/\s+/g,` `).trim());let t=[...e.childNodes];e.textContent=``;let n=(e,t)=>t.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){e.appendChild(document.createTextNode(` `));return}let n=document.createElement(`span`);n.className=`w`,n.setAttribute(`aria-hidden`,`true`);let r=document.createElement(`span`);r.textContent=t,n.appendChild(r),e.appendChild(n)});return t.forEach(t=>{if(t.nodeType===3)n(e,t.textContent);else{let r=t.cloneNode(!1);e.appendChild(r),n(r,t.textContent)}}),[...e.querySelectorAll(`.w > span`)]}function re(e=document){let t=[...e.querySelectorAll(`[data-rise]`)];O()?t.forEach(e=>e.classList.add(`in`)):t.forEach((e,t)=>{e.style.setProperty(`--i`,t),requestAnimationFrame(()=>requestAnimationFrame(()=>e.classList.add(`in`)))})}var ie={globe:{places:[{id:`you`,lat:51.51,lon:-.13,tone:`ice`},{id:`parents`,lat:18.52,lon:73.86,tone:`gold`,size:.16},{id:`student`,lat:12.97,lon:77.59,tone:`gold`,size:.14}],arcs:[{from:`you`,to:`parents`,height:.95,radius:.009},{from:`parents`,to:`student`,height:.1,radius:.006}],core:{lat:19.5,lon:75.6,alt:.62},beams:[`parents`,`student`]},members:[{id:`aarav`,name:`Arjun`,role:`You`,city:`London`,lang:`English`,place:`you`},{id:`priya`,name:`Neha`,role:`Spouse`,city:`London`,lang:`English`,place:`you`},{id:`rajesh`,name:`Dad`,role:`Rajesh, father`,city:`home`,lang:`their language`,place:`parents`},{id:`sunita`,name:`Mom`,role:`Sunita, mother`,city:`home`,lang:`their language`,place:`parents`},{id:`rohan`,name:`Riya`,role:`Sister, student`,city:`college`,lang:`English`,place:`student`}]};function N(e){return e}function P(e){if(e==null)return N;var t,n,r=e.scale[0],i=e.scale[1],a=e.translate[0],o=e.translate[1];return function(e,s){s||(t=n=0);var c=2,l=e.length,u=Array(l);for(u[0]=(t+=e[0])*r+a,u[1]=(n+=e[1])*i+o;c<l;)u[c]=e[c],++c;return u}}function F(e){var t=P(e.transform),n,r=1/0,i=r,a=-r,o=-r;function s(e){e=t(e),e[0]<r&&(r=e[0]),e[0]>a&&(a=e[0]),e[1]<i&&(i=e[1]),e[1]>o&&(o=e[1])}function c(e){switch(e.type){case`GeometryCollection`:e.geometries.forEach(c);break;case`Point`:s(e.coordinates);break;case`MultiPoint`:e.coordinates.forEach(s)}}for(n in e.arcs.forEach(function(e){for(var n=-1,s=e.length,c;++n<s;)c=t(e[n],n),c[0]<r&&(r=c[0]),c[0]>a&&(a=c[0]),c[1]<i&&(i=c[1]),c[1]>o&&(o=c[1])}),e.objects)c(e.objects[n]);return[r,i,a,o]}function I(e,t){for(var n,r=e.length,i=r-t;i<--r;)n=e[i],e[i++]=e[r],e[r]=n}function L(e,t){return typeof t==`string`&&(t=e.objects[t]),t.type===`GeometryCollection`?{type:`FeatureCollection`,features:t.geometries.map(function(t){return R(e,t)})}:R(e,t)}function R(e,t){var n=t.id,r=t.bbox,i=t.properties==null?{}:t.properties,a=z(e,t);return n==null&&r==null?{type:`Feature`,properties:i,geometry:a}:r==null?{type:`Feature`,id:n,properties:i,geometry:a}:{type:`Feature`,id:n,bbox:r,properties:i,geometry:a}}function z(e,t){var n=P(e.transform),r=e.arcs;function i(e,t){t.length&&t.pop();for(var i=r[e<0?~e:e],a=0,o=i.length;a<o;++a)t.push(n(i[a],a));e<0&&I(t,o)}function a(e){return n(e)}function o(e){for(var t=[],n=0,r=e.length;n<r;++n)i(e[n],t);return t.length<2&&t.push(t[0]),t}function s(e){for(var t=o(e);t.length<4;)t.push(t[0]);return t}function c(e){return e.map(s)}function l(e){var t=e.type,n;switch(t){case`GeometryCollection`:return{type:t,geometries:e.geometries.map(l)};case`Point`:n=a(e.coordinates);break;case`MultiPoint`:n=e.coordinates.map(a);break;case`LineString`:n=o(e.arcs);break;case`MultiLineString`:n=e.arcs.map(o);break;case`Polygon`:n=c(e.arcs);break;case`MultiPolygon`:n=e.arcs.map(c);break;default:return null}return{type:t,coordinates:n}}return l(t)}function B(e,t){var n={},r={},i={},a=[],o=-1;t.forEach(function(n,r){var i=e.arcs[n<0?~n:n],a;i.length<3&&!i[1][0]&&!i[1][1]&&(a=t[++o],t[o]=n,t[r]=a)}),t.forEach(function(e){var t=s(e),n=t[0],a=t[1],o,c;if(o=i[n]){if(delete i[o.end],o.push(e),o.end=a,c=r[a]){delete r[c.start];var l=c===o?o:o.concat(c);r[l.start=o.start]=i[l.end=c.end]=l}else r[o.start]=i[o.end]=o}else if(o=r[a]){if(delete r[o.start],o.unshift(e),o.start=n,c=i[n]){delete i[c.end];var u=c===o?o:c.concat(o);r[u.start=c.start]=i[u.end=o.end]=u}else r[o.start]=i[o.end]=o}else o=[e],r[o.start=n]=i[o.end=a]=o});function s(t){var n=e.arcs[t<0?~t:t],r=n[0],i;return e.transform?(i=[0,0],n.forEach(function(e){i[0]+=e[0],i[1]+=e[1]})):i=n[n.length-1],t<0?[i,r]:[r,i]}function c(e,t){for(var r in e){var i=e[r];delete t[i.start],delete i.start,delete i.end,i.forEach(function(e){n[e<0?~e:e]=1}),a.push(i)}}return c(i,r),c(r,i),t.forEach(function(e){n[e<0?~e:e]||a.push([e])}),a}function V(e){return z(e,H.apply(this,arguments))}function H(e,t,n){var r,i,a;if(arguments.length>1)r=ae(e,t,n);else for(i=0,r=Array(a=e.arcs.length);i<a;++i)r[i]=i;return{type:`MultiLineString`,arcs:B(e,r)}}function ae(e,t,n){var r=[],i=[],a;function o(e){var t=e<0?~e:e;(i[t]||(i[t]=[])).push({i:e,g:a})}function s(e){e.forEach(o)}function c(e){e.forEach(s)}function l(e){e.forEach(c)}function u(e){switch(a=e,e.type){case`GeometryCollection`:e.geometries.forEach(u);break;case`LineString`:s(e.arcs);break;case`MultiLineString`:case`Polygon`:c(e.arcs);break;case`MultiPolygon`:l(e.arcs)}}return u(t),i.forEach(n==null?function(e){r.push(e[0].i)}:function(e){n(e[0].g,e[e.length-1].g)&&r.push(e[0].i)}),r}function oe(e){for(var t=-1,n=e.length,r,i=e[n-1],a=0;++t<n;)r=i,i=e[t],a+=r[0]*i[1]-r[1]*i[0];return Math.abs(a)}function U(e){return z(e,W.apply(this,arguments))}function W(e,t){var n={},r=[],i=[];t.forEach(a);function a(e){switch(e.type){case`GeometryCollection`:e.geometries.forEach(a);break;case`Polygon`:o(e.arcs);break;case`MultiPolygon`:e.arcs.forEach(o)}}function o(e){e.forEach(function(t){t.forEach(function(t){(n[t=t<0?~t:t]||(n[t]=[])).push(e)})}),r.push(e)}function s(t){return oe(z(e,{type:`Polygon`,arcs:[t]}).coordinates[0])}return r.forEach(function(e){if(!e._){var t=[],r=[e];for(e._=1,i.push(t);e=r.pop();)t.push(e),e.forEach(function(e){e.forEach(function(e){n[e<0?~e:e].forEach(function(e){e._||(e._=1,r.push(e))})})})}}),r.forEach(function(e){delete e._}),{type:`MultiPolygon`,arcs:i.map(function(t){var r=[],i;if(t.forEach(function(e){e.forEach(function(e){e.forEach(function(e){n[e<0?~e:e].length<2&&r.push(e)})})}),r=B(e,r),(i=r.length)>1)for(var a=1,o=s(r[0]),c,l;a<i;++a)(c=s(r[a]))>o&&(l=r[0],r[0]=r[a],r[a]=l,o=c);return r}).filter(function(e){return e.length>0})}}function G(e,t){for(var n=0,r=e.length;n<r;){var i=n+r>>>1;e[i]<t?n=i+1:r=i}return n}function K(e){var t={},n=e.map(function(){return[]});function r(e,n){e.forEach(function(e){e<0&&(e=~e);var r=t[e];r?r.push(n):t[e]=[n]})}function i(e,t){e.forEach(function(e){r(e,t)})}function a(e,t){e.type===`GeometryCollection`?e.geometries.forEach(function(e){a(e,t)}):e.type in o&&o[e.type](e.arcs,t)}var o={LineString:r,MultiLineString:i,Polygon:i,MultiPolygon:function(e,t){e.forEach(function(e){i(e,t)})}};for(var s in e.forEach(a),t)for(var c=t[s],l=c.length,u=0;u<l;++u)for(var d=u+1;d<l;++d){var f=c[u],p=c[d],m;(m=n[f])[s=G(m,p)]!==p&&m.splice(s,0,p),(m=n[p])[s=G(m,f)]!==f&&m.splice(s,0,f)}return n}function se(e){if(e==null)return N;var t,n,r=e.scale[0],i=e.scale[1],a=e.translate[0],o=e.translate[1];return function(e,s){s||(t=n=0);var c=2,l=e.length,u=Array(l),d=Math.round((e[0]-a)/r),f=Math.round((e[1]-o)/i);for(u[0]=d-t,t=d,u[1]=f-n,n=f;c<l;)u[c]=e[c],++c;return u}}function q(e,t){if(e.transform)throw Error(`already quantized`);if(!t||!t.scale){if(!((o=Math.floor(t))>=2))throw Error(`n must be ≥2`);c=e.bbox||F(e);var n=c[0],r=c[1],i=c[2],a=c[3],o;t={scale:[i-n?(i-n)/(o-1):1,a-r?(a-r)/(o-1):1],translate:[n,r]}}else c=e.bbox;var s=se(t),c,l,u=e.objects,d={};function f(e){return s(e)}function p(e){var t;switch(e.type){case`GeometryCollection`:t={type:`GeometryCollection`,geometries:e.geometries.map(p)};break;case`Point`:t={type:`Point`,coordinates:f(e.coordinates)};break;case`MultiPoint`:t={type:`MultiPoint`,coordinates:e.coordinates.map(f)};break;default:return e}return e.id!=null&&(t.id=e.id),e.bbox!=null&&(t.bbox=e.bbox),e.properties!=null&&(t.properties=e.properties),t}function m(e){var t=0,n=1,r=e.length,i,a=Array(r);for(a[0]=s(e[0],0);++t<r;)((i=s(e[t],t))[0]||i[1])&&(a[n++]=i);return n===1&&(a[n++]=[0,0]),a.length=n,a}for(l in u)d[l]=p(u[l]);return{type:`Topology`,bbox:c,transform:t,objects:d,arcs:e.arcs.map(m)}}var ce=e({bbox:()=>F,feature:()=>L,merge:()=>U,mergeArcs:()=>W,mesh:()=>V,meshArcs:()=>H,neighbors:()=>K,quantize:()=>q,transform:()=>P,untransform:()=>se}),J=new URL(`countries-110m-B3KlhDC_.json`,import.meta.url).href;export{j as a,M as c,ne as d,T as f,k as i,A as l,w as m,ce as n,O as o,ee as p,ie as r,re as s,J as t,D as u};