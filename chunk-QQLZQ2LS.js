import{a as ho}from"./chunk-GGV5LIFE.js";import{a as Ko,b as ea}from"./chunk-PVOXSYNM.js";import{d as lo,h as gt,i as vt,l as co,m as _o,n as xt,o as uo,s as fo,t as mo}from"./chunk-ZP2ALMTN.js";import{D as ra,H as G,L as Ye,O as sa,Q as lt,R as la,S as q,U as ae,V as $,X as ce,b as ta,o as oa,w as aa,x as ia,z as na}from"./chunk-3DPTVOCZ.js";import{$ as Mo,$b as Bt,$g as Qo,Ac as Go,Bc as Ho,Cb as zo,D as xo,Dc as de,Dd as jo,E as yo,Fh as $o,H as zt,Ha as Io,Hb as Uo,I as Ut,Ie as ko,Ig as Zo,J as je,Ja as Lo,K as A,L as yt,M as it,Mg as st,Q as bt,Qd as Xo,Qf as Wo,R as wt,Rd as Re,Sd as xe,U as bo,Uc as Vo,Ud as rt,Ue as Et,V as wo,Vd as ke,Ve as Ze,Wb as Rt,Xd as ye,_ as To,_g as Yo,a as po,ac as Bo,ba as Ro,c as go,ca as So,da as Eo,ea as ve,fa as Ao,ge as We,ha as Le,ja as Co,jc as Xe,je as qt,kc as Gt,lc as Ht,ld as Vt,ma as Tt,nc as nt,ne as St,oa as Fo,oc as ze,pa as Oo,pb as oe,pe as jt,qd as qo,ra as J,sa as Po,va as Do,wa as Mt,y as vo,yh as Jo,za as No}from"./chunk-2NWSCXZG.js";import{a as at}from"./chunk-IFGU66OU.js";var Yt=new Float32Array(zt([])),ba=vo(),Qt=(e,o)=>{let t=e.style.light.properties,i=t.get("position"),a=[-i.x,-i.y,i.z];t.get("anchor")==="viewport"&&Po(a,a,xo(ba,-e.transform.angle));let s=t.get("color").toNonPremultipliedRenderColor(null),n=o.paint.get("model-color").constantOr(ze.white).toNonPremultipliedRenderColor(null).toArray01();return n[3]=o.paint.get("model-color-mix-intensity").constantOr(0),{lightPos:a,lightIntensity:t.get("intensity"),lightColor:[s.r,s.g,s.b],colorMix:n,aoIntensity:o.paint.get("model-ambient-occlusion-intensity")}},to=(e,o,t,i,a,s,n,d,l=[0,0,0],c,u,_,m=1)=>{let v=n.pbrMetallicRoughness,g=_||a.colorMix;if(u){let x=u.color;g=[x.r,x.g,x.b,u.colorMix],d=u.emissionStrength,s*=u.opacity}return{u_matrix:e,u_lighting_matrix:o,u_normal_matrix:t,u_node_matrix:i||Yt,u_lightpos:a.lightPos,u_lightintensity:a.lightIntensity,u_lightcolor:a.lightColor,u_camera_pos:l,u_opacity:s,u_alphaMask:+(n.alphaMode==="MASK"),u_alphaCutoff:n.alphaCutoff,u_baseColorFactor:v.baseColorFactor.toNonPremultipliedRenderColor(null).toArray01(),u_emissiveFactor:n.emissiveFactor.toNonPremultipliedRenderColor(null).toArray01(),u_metallicFactor:v.metallicFactor,u_roughnessFactor:v.roughnessFactor,u_baseColorTexture:G.BaseColor,u_metallicRoughnessTexture:G.MetallicRoughness,u_normalTexture:G.Normal,u_occlusionTexture:G.Occlusion,u_emissionTexture:G.Emission,u_lutTexture:G.LUT,u_color_mix:g,u_aoIntensity:a.aoIntensity,u_emissive_strength:d,u_occlusionTextureTransform:c||[0,0,0,0],u_dithered_discard_threshold:m,u_model_mesh_params:[0,1,0,0]}},ha=(e,o=Yt,t=Yt)=>({u_matrix:e,u_instance:o,u_node_matrix:t});function Xt(e,o,t,i){let a=1<<e.z;o.lat=Ho((i/de+e.y)/a),o.lng=Go((t/de+e.x)/a)}var Se=new Float64Array(16),Ee=new Float64Array(16),pa=new Float64Array(16),kt=new Float64Array(16),Qe=new Float64Array(16),wa=new Float64Array(16),da=new Float64Array(16),Ue=[0,0,0],At=[0,0,0],Ta=new Float32Array(16),Ct=[0,0,0],Ma=new Float64Array(16),ca=new Float64Array(16),Ra=new Float64Array(16),Sa=[0,0,0],Wt=[];function ga(e){let o=e.cameraWorldSizeForFog/e.worldSize;return it(Ra,e.worldToFogMatrix,[o,o,1])}function dt(e,o,t,i){return yt(e,o,t),Do(i,_o)||it(e,e,i),e}function Ea(e,o,t,i){let a=t?o.lightsStyleAabb:e.aabb,s=a?a.min[2]:1/0,n=(a?a.max[2]:-1/0)-s;return[isFinite(s)?s:0,n>0&&isFinite(n)?n:1,i?1:0,0]}function Aa(e,o){return o.featureBuffer?e.partStyleUBO:null}function oo(e,o,t,i,a,s=null){let n=t.material,d=i.context,{baseColorTexture:l,metallicRoughnessTexture:c}=n.pbrMetallicRoughness,{normalTexture:u,occlusionTexture:_,emissionTexture:m}=n;function v(x,y,h){if(x&&(e.push(y),d.activeTexture.set(d.gl.TEXTURE0+h),x.gfxTexture)){let{minFilter:f,magFilter:b,wrapS:r,wrapT:w}=x.sampler;x.gfxTexture.bindExtraParam(f,b,r,w)}}v(l,"HAS_TEXTURE_u_baseColorTexture",G.BaseColor),v(c,"HAS_TEXTURE_u_metallicRoughnessTexture",G.MetallicRoughness),v(u,"HAS_TEXTURE_u_normalTexture",G.Normal),v(_,"HAS_TEXTURE_u_occlusionTexture",G.Occlusion),v(m,"HAS_TEXTURE_u_emissionTexture",G.Emission),a&&(a.texture||(a.texture=new Qo(i.context,a.image,[a.image.height,a.image.height,a.image.height],d.gl.RGBA8)),d.activeTexture.set(d.gl.TEXTURE0+G.LUT),a.texture&&a.texture.bind(d.gl.LINEAR,d.gl.CLAMP_TO_EDGE),e.push("APPLY_LUT_ON_GPU")),t.texcoordBuffer&&(e.push("HAS_ATTRIBUTE_a_uv_2f"),o.push(t.texcoordBuffer)),t.colorBuffer&&(e.push(t.colorBuffer.itemSize===12?"HAS_ATTRIBUTE_a_color_3f":"HAS_ATTRIBUTE_a_color_4f"),o.push(t.colorBuffer)),t.normalBuffer&&(e.push("HAS_ATTRIBUTE_a_normal_4n"),o.push(t.normalBuffer)),s&&(e.push("HAS_ATTRIBUTE_a_feature"),o.push(t.featureBuffer)),n.alphaMode!=="OPAQUE"&&n.alphaMode!=="MASK"||e.push("UNPREMULT_TEXTURE_IN_SHADER"),n.defined||e.push("DIFFUSE_SHADED");let g=i.shadowRenderer;g&&(e.push("RENDER_SHADOWS"),g.useNormalOffset&&e.push("NORMAL_OFFSET"))}function Zt(e,o,t,i,a,s,n){let d=e.modelOpacity,l=o.context,c=new q(l.gl.LEQUAL,e.isLightMesh?q.ReadOnly:q.ReadWrite,o.depthRangeFor3D),u=o.transform,_=e.mesh,m=_.material,v=o.style.fog;u.projection.zAxisUnit==="pixels"?Se.set(e.nodeModelMatrix):A(Se,a.zScaleMatrix,e.nodeModelMatrix),A(Se,a.negCameraPosMatrix,Se),je(Ee,Se),Ut(Ee,Ee);let g=t.paint.get("model-color-use-theme").constantOr("default")==="none",x=t.paint.get("model-emissive-strength").constantOr(0),y={defines:[]},h=[],f=o.shadowRenderer;f&&(f.useNormalOffset=!1),oo(y.defines,h,_,o,g?null:t.lut);let b=null;if(v&&(b=A(pa,ga(u),e.nodeModelMatrix),u.projection.name!=="globe")){let F=_.aabb.min,T=_.aabb.max,[R,S]=v.getOpacityForBounds(b,F[0],F[1],T[0],T[1]);y.overrideFog=R>=st||S>=st}let r=lt(o,t.paint.get("model-cutoff-fade-range"));r.shouldRenderCutoff&&y.defines.push("RENDER_CUTOFF");let w=o.getOrCreateProgram("model",y),p=to(e.worldViewProjection,Se,Ee,null,i,d,m,x,void 0,void 0,e.materialOverride,e.modelColor);o.uploadCommonUniforms(l,w,null,b,r,e.lightOverrides),o.renderPass!=="shadow"&&f&&f.setupShadowsFromMatrix(e.nodeModelMatrix,w),w.draw(o,l.gl.TRIANGLES,c,s,n,_.material.doubleSided?ce.disabled:ce.backCCW,p,t.id,_.vertexBuffer,_.indexBuffer,_.segments,t.paint,u.zoom,void 0,h)}function _a(e,o){return e.style._importedAsBasemap?"basemap":o.scope}function Jt(e,o,t,i,a,s,n,d,l,c,u){let _=e.transform,m=!!o.isGeometryBloom&&o.isGeometryBloom;if(o.minZoom!==void 0&&e.transform.zoom<o.minZoom||o.maxZoom!==void 0&&e.transform.zoom>o.maxZoom||m&&e.renderPass==="shadow")return;let v=_.projection.name==="globe"?gt(t,_):[...t];A(v,v,o.globalMatrix);let g=A([],i,v);if(o.meshes)for(let x of o.meshes){let y=d.get(x.material.name);if(y&&y.opacity<=0)continue;if(x.material.alphaMode!=="BLEND"){n.push({mesh:x,depth:0,modelIndex:a,worldViewProjection:g,nodeModelMatrix:v,isLightMesh:m,materialOverride:y,modelOpacity:l,modelColor:c,lightOverrides:u,node:o,modelMatrix:t});continue}let h=J([],x.centroid,g);!_.isOrthographic&&h[2]<=0||s.push({mesh:x,depth:h[2],modelIndex:a,worldViewProjection:g,nodeModelMatrix:v,isLightMesh:m,materialOverride:y,modelOpacity:l,modelColor:c,lightOverrides:u,node:o,modelMatrix:t})}if(o.children)for(let x of o.children)Jt(e,x,t,i,a,s,n,d,l,c,u)}function ct(e,o,t,i,a){let s=t.shadowRenderer;if(!s)return;let n=s.getShadowPassDepthMode(),d=a||s.calculateShadowPassMatrixFromMatrix(o),l=ha(d);t.getOrCreateProgram("modelDepth").draw(t,t.context.gl.TRIANGLES,n,ae.disabled,$.disabled,ce.disabled,l,i.id,e.vertexBuffer,e.indexBuffer,e.segments,i.paint,t.transform.zoom,void 0,void 0)}function ua(e,o,t,i){let a=(function(u,_){if(_.footprintDebugMesh)return _.footprintDebugMesh;if(!_.footprint)return null;let m=u.context,v=_.footprint.vertices,g=_.footprint.indices,x=new qo;x.reserve(v.length/2);for(let S=0;S<v.length;S+=2)x.emplaceBack(v[S],v[S+1]);let y=new jo;y.reserve(g.length);for(let S=0;S<g.length;S+=3)y.emplaceBack(g[S],g[S+1],g[S+2]);let h=m.createVertexBuffer(x,ko.members),f=m.createIndexBuffer(y),b=Xo.simpleSegment(0,0,v.length,g.length),r=_.id||_.name||"footprint",w,p=parseInt(r,10);w=isNaN(p)?(function(S){let M=0;for(let H=0;H<S.length;H++)M=(M<<5)-M+S.charCodeAt(H)|0;return M})(r):p;let F=Rt(w),T=Rt(w+1),R=Rt(w+2);return _.footprintDebugMesh={vertexBuffer:h,indexBuffer:f,segments:b,color:new ze(F,T,R,.5)},_.footprintDebugMesh})(e,t);if(!a)return;let s=e.context,n=s.gl,d=e.getOrCreateProgram("debug"),l=a.color,c=q.disabled;s.activeTexture.set(n.TEXTURE0),e.emptyTexture.bind(n.LINEAR,n.CLAMP_TO_EDGE),d.draw(e,n.TRIANGLES,c,ae.disabled,$.alphaBlended,ce.disabled,ra(i,l.toPremultipliedRenderColor(null)),"$debug",a.vertexBuffer,a.indexBuffer,a.segments)}function Ca(e,o,t,i,a,s){for(let n of a){let d=at({},i);d.part=n;let l={type:"Unknown",id:o,properties:d},c={orientation:e.paint.get("model-rotation").evaluate(l,t)};s.set(n,c)}}function Fa(e,o,t,i,a,s){for(let n of a){let d=at({},i);d.part=n;let l={type:"Unknown",id:o,properties:d},c={color:e.paint.get("model-color").evaluate(l,t),colorMix:e.paint.get("model-color-mix-intensity").evaluate(l,t),opacity:e.paint.get("model-opacity").evaluate(l,t),emissionStrength:e.paint.get("model-emissive-strength").evaluate(l,t)};s.set(n,c)}}function fa(e,o,t,i,a){let s=!1,n=Qt(e,o);for(let l of i)l.modelOpacity!==1&&(Zt(l,e,o,n,a[l.modelIndex],ae.disabled,$.disabled),s=!0);for(let l of i){let c=l.modelOpacity!==1?e.stencilModeFor3D():ae.disabled;Zt(l,e,o,n,a[l.modelIndex],c,e.colorModeForRenderPass())}s&&e.resetStencilClippingMasks();let d=$.additive;for(let l of t)Zt(l,e,o,n,a[l.modelIndex],ae.disabled,l.isLightMesh?d:e.colorModeForRenderPass())}function Oa(e,o,t){let i=o.updateZoomBasedPaintProperties(),a=(function(s,n,d){let l=s.terrain,c=l?l.exaggeration():0,u=c>0?l.findDEMTileFor(d):null,_=u&&u.dem;if(_||(c=0),c===0&&(n.terrainElevationMin=0,n.terrainElevationMax=0),c===n.validForExaggeration&&(c===0||u.tileID===n.validForDEMTile.id&&_._timestamp===n.validForDEMTile.timestamp))return!1;let m=_?Zo.create(l,d,u):null,v,g;for(let x in n.instancesPerModel){let y=n.instancesPerModel[x];for(let h=0;h<y.instancedDataArray.length;++h){let f=(m?c*m.getElevationAt(0|y.instancedDataArray.float32[16*h],0|y.instancedDataArray.float32[16*h+1],!0,!0):0)+y.instancesEvaluatedElevation[h];y.instancedDataArray.float32[16*h+6]=f,v=v?Math.min(n.terrainElevationMin,f):f,g=g?Math.max(n.terrainElevationMax,f):f}}return n.terrainElevationMin=v||0,n.terrainElevationMax=g||0,n.validForExaggeration=c,n.validForDEMTile=_?{id:u.tileID,timestamp:_._timestamp}:{id:void 0,timestamp:0},!0})(e,o,t);(i||a)&&(o.uploaded=!1,o.upload(e.context))}var _e={shadowUniformsInitialized:!1,useSingleShadowCascade:!1,tileMatrix:new Float64Array(16),shadowTileMatrix:new Float32Array(16),aabb:new Ze([0,0,0],[de,de,0])};function Pa(e,o,t){let i=1<<e.canonical.z,a=o.elevation,s=e.canonical.x/i,n=(e.canonical.x+1)/i,d=e.canonical.y/i,l=(e.canonical.y+1)/i,c=o._centerAltitude;if(a){let v=a.getMinMaxForTile(e);v&&v.max>c&&(c=v.max)}let u=oe(t.x,s,n)-t.x,_=oe(t.y,d,l)-t.y,m=qt(c,o.center.lat)-t.z;return o._zoomFromMercatorZ(Math.sqrt(u*u+_*_+m*m))}function va(e,o,t,i,a,s,n,d){let l=e.context,c=e.renderPass==="shadow",u=e.shadowRenderer,_=c&&u?u.getShadowPassDepthMode():new q(l.gl.LEQUAL,q.ReadWrite,e.depthRangeFor3D),m=e.isTileAffectedByFog(n),v=e.transform.projection.name==="globe";if(i.meshes)for(let g of i.meshes){let x=v?[]:["MODEL_POSITION_ON_GPU"],y=[],h,f,b,r=!v&&a.instancedDataArray.length>20;r&&x.push("INSTANCED_ARRAYS");let w=lt(e,o.paint.get("model-cutoff-fade-range"));if(w.shouldRenderCutoff&&x.push("RENDER_CUTOFF"),c&&u)h=e.getOrCreateProgram("modelDepth",{defines:x}),f=ha(d.shadowTileMatrix,d.shadowTileMatrix,i.globalMatrix),b=$.disabled;else{oo(x,y,g,e,o.paint.get("model-color-use-theme").constantOr("default")==="none"?null:o.lut),h=e.getOrCreateProgram("model",{defines:x,overrideFog:m});let F=g.material,T=o.paint.get("model-opacity").constantOr(1),R=o.paint.get("model-emissive-strength").constantOr(0);f=to(n.expandedProjMatrix,i.globalMatrix,Ta,null,t,T,F,R,s),u&&(d.shadowUniformsInitialized?h.setShadowUniformValues(l,u.getShadowUniformValues()):(u.setupShadows(n.toUnwrapped(),h,"model-tile"),d.shadowUniformsInitialized=!0)),b=w.shouldRenderCutoff||T<1||F.alphaMode!=="OPAQUE"?$.alphaBlended:$.unblended}e.uploadCommonUniforms(l,h,n.toUnwrapped(),null,w);let p=g.material.doubleSided?ce.disabled:ce.backCCW;if(r)y.push(a.instancedDataBuffer),h.draw(e,l.gl.TRIANGLES,_,ae.disabled,b,p,f,o.id,g.vertexBuffer,g.indexBuffer,g.segments,o.paint,e.transform.zoom,void 0,y,a.instancedDataArray.length);else{let F=c?"u_instance":"u_normal_matrix";for(let T=0;T<a.instancedDataArray.length;++T)f[F]=new Float32Array(a.instancedDataArray.arrayBuffer,64*T,16),h.draw(e,l.gl.TRIANGLES,_,ae.disabled,b,p,f,o.id,g.vertexBuffer,g.indexBuffer,g.segments,o.paint,e.transform.zoom,void 0,y)}}if(i.children)for(let g of i.children)va(e,o,t,g,a,s,n,d)}function Da(e,o,t,i,a){let s=e.node;if(s.lodMeshes&&s.lodMeshes.length>0)if(e.targetLod<0)e.targetLod=o>i?1:0;else{let n=a>0?t/1e3/a:1;e.targetLod=oe(o>i?e.targetLod+n:e.targetLod-n,0,1)}else e.targetLod=0}function Na(e,o,t,i){if(!t.modelManager)return!0;let a=t.modelManager;if(!t.shadowRenderer)return!0;let s=t.shadowRenderer,n=o.aabb,d=!0,l=e.maxHeight;if(l===0){let u=0;for(let _ in e.instancesPerModel){let m=a.getModel(_,i);m?u=Math.max(u,Math.max(Math.max(m.aabb.max[0],m.aabb.max[1]),m.aabb.max[2])):d=!1}l=e.maxScale*u*1.41+e.maxVerticalOffset,d&&(e.maxHeight=l)}n.max[2]=l,n.min[2]+=e.terrainElevationMin,n.max[2]+=e.terrainElevationMax,J(n.min,n.min,o.tileMatrix),J(n.max,n.max,o.tileMatrix);let c=n.intersects(s.getCurrentCascadeFrustum());return t.currentShadowCascade===0&&(e.isInsideFirstShadowMapFrustum=c===2),c===0}function Ia(e,o){let t=e.uniformValues.u_cutoff_params[0],i=e.uniformValues.u_cutoff_params[1],a=e.uniformValues.u_cutoff_params[2],s=e.uniformValues.u_cutoff_params[3];return i===t||s===a?1:oe(((o-t)/(i-t)-a)/(s-a),0,1)}function La(e,o,t,i){if(o.pitch<20)return 1;let a=A(Ma,o.getWorldToCameraMatrix(),e),s=t.min[2],n=1/0,d=0,l=-1/0,c=0;for(let h=0;h<4;h++){let f=h<2?t.min[0]:t.max[0],b=h===1||h===2?t.max[1]:t.min[1],r=a[1]*f+a[5]*b+a[9]*s+a[13],w=a[2]*f+a[6]*b+a[10]*s+a[14];r<n&&(n=r,d=w),r>l&&(l=r,c=w)}let u=oe(i[0],0,1),_=100*o.pixelsPerMeter*oe(i[1],0,1),m=oe(i[2],0,1),v=nt(n,l,u),g=-nt(d,c,u)*Math.tan(.5*o.fovX);if(_===0)return v<-Math.abs(g)?m:1;let x=(-Math.abs(g)-v)/_,y=oe(nt(1,m,x),m,1);return nt(1,y,oe((o.pitch-20)/20,0,1))}var za={model:Ye(`#include "_prelude_fog.fragment.glsl"
#include "_prelude_shadow.fragment.glsl"
#include "_prelude_lighting.glsl"
#include "_prelude_indicator_cutout.fragment.glsl"
#include "_prelude_feature_cutout.fragment.glsl"
uniform float u_opacity;
#ifdef DITHERED_DISCARD
uniform float u_dithered_discard_threshold;
#endif
#ifndef LIGHTING_3D_MODE
uniform vec3 u_lightcolor;uniform vec3 u_lightpos;uniform float u_lightintensity;
#endif
uniform vec4 u_baseColorFactor;uniform vec4 u_emissiveFactor;uniform float u_metallicFactor;uniform float u_roughnessFactor;uniform float u_emissive_strength;in highp vec4 v_position_height;in lowp vec4 v_color_mix;
#ifdef RENDER_SHADOWS
in highp vec4 v_pos_light_view_0;in highp vec4 v_pos_light_view_1;in float v_depth_shadows;
#endif
#ifdef OCCLUSION_TEXTURE_TRANSFORM
uniform vec4 u_occlusionTextureTransform;
#endif
#pragma mapbox: define-attribute highp vec4 normal_4n
#pragma mapbox: define-attribute highp vec3 color_3f
#pragma mapbox: define-attribute highp vec4 color_4f
#pragma mapbox: define-attribute highp vec2 uv_2f
#pragma mapbox: initialize-attribute highp vec4 normal_4n
#pragma mapbox: initialize-attribute highp vec3 color_3f
#pragma mapbox: initialize-attribute highp vec4 color_4f
#pragma mapbox: initialize-attribute highp vec2 uv_2f
#ifdef HAS_ATTRIBUTE_a_feature
in lowp vec4 v_roughness_metallic_emissive_alpha;in mediump vec4 v_height_based_emission_params;
#endif
#ifdef HAS_TEXTURE_u_baseColorTexture
uniform sampler2D u_baseColorTexture;uniform bool u_baseTextureIsAlpha;uniform bool u_alphaMask;uniform float u_alphaCutoff;
#endif
#ifdef HAS_TEXTURE_u_metallicRoughnessTexture
uniform sampler2D u_metallicRoughnessTexture;
#endif
#ifdef HAS_TEXTURE_u_occlusionTexture
uniform sampler2D u_occlusionTexture;uniform float u_aoIntensity;
#endif
#ifdef HAS_TEXTURE_u_normalTexture
uniform sampler2D u_normalTexture;
#endif
#ifdef HAS_TEXTURE_u_emissionTexture
uniform sampler2D u_emissionTexture;
#endif
#ifdef APPLY_LUT_ON_GPU
uniform highp sampler3D u_lutTexture;
#endif
#define saturate(_x) clamp(_x,0.,1.)
vec3 linearTosRGB(vec3 color) {return pow(color,vec3(1./2.2));}vec3 sRGBToLinear(vec3 srgbIn) {return pow(srgbIn,vec3(2.2));}float calculate_NdotL(vec3 normal,vec3 lightDir) {const float ext=0.70710678118;return (clamp(dot(normal,lightDir),-ext,1.0)+ext)/(1.0+ext);}vec3 getDiffuseShadedColor(vec3 albedo,vec3 normal,vec3 lightDir,vec3 lightColor)
{
#ifdef LIGHTING_3D_MODE
vec3 transformed_normal=vec3(-normal.xy,normal.z);float lighting_factor;
#ifdef RENDER_SHADOWS
lighting_factor=shadowed_light_factor_normal(transformed_normal,v_pos_light_view_0,v_pos_light_view_1,v_depth_shadows);
#else
lighting_factor=saturate(dot(transformed_normal,u_lighting_directional_dir));
#endif
return apply_lighting(albedo,transformed_normal,lighting_factor);
#else
vec3 n=normal;float colorvalue=((albedo.x*0.2126)+(albedo.y*0.7152))+(albedo.z*0.0722);vec3 c=vec3(0.03,0.03,0.03);float directional=clamp(dot(n,vec3(lightDir)),0.0,1.0);directional=mix(1.0-u_lightintensity,max((1.0-colorvalue)+u_lightintensity,1.0),directional);vec3 c3=c+clamp((albedo*directional)*lightColor,mix(vec3(0.0),vec3(0.3),vec3(1.0)-lightColor),vec3(1.0));return c3;
#endif
}vec4 getBaseColor() {vec4 albedo=u_baseColorFactor;
#ifdef HAS_ATTRIBUTE_a_color_3f
albedo*=vec4(color_3f,1.0);
#endif
#ifdef HAS_ATTRIBUTE_a_feature
#else
#ifdef HAS_ATTRIBUTE_a_color_4f
albedo*=color_4f;
#endif
#endif
#if defined (HAS_TEXTURE_u_baseColorTexture) && defined (HAS_ATTRIBUTE_a_uv_2f)
vec4 texColor=texture(u_baseColorTexture,uv_2f);if(u_alphaMask) {if (texColor.w < u_alphaCutoff) {discard;}}
#ifdef UNPREMULT_TEXTURE_IN_SHADER
texColor=vec4(unpremultiplyColor(texColor),1.0);
#endif
if(u_baseTextureIsAlpha) {if (texColor.r < 0.5) {discard;}} else {texColor.rgb=sRGBToLinear(texColor.rgb);albedo*=texColor;}
#endif
vec4 color=vec4(mix(albedo.rgb,v_color_mix.rgb,v_color_mix.a),albedo.a);
#ifdef APPLY_LUT_ON_GPU
color=applyLUT(u_lutTexture,color);
#endif
return color;}highp mat3 cotangentFrame(highp vec3 N,highp vec3 p,highp vec2 uv ) {
#ifdef HAS_TEXTURE_u_normalTexture
highp vec3 dp1=vec3(dFdx(p.x),dFdx(p.y),dFdx(p.z));highp vec3 dp2=vec3(dFdy(p.x),dFdy(p.y),dFdy(p.z));highp vec2 duv1=vec2(dFdx(uv.x),dFdx(uv.y));highp vec2 duv2=vec2(dFdy(uv.x),dFdy(uv.y));highp vec3 dp2perp=cross( dp2,N );highp vec3 dp1perp=cross( N,dp1 );highp vec3 T=native_window_space_tangent(dp2perp*duv1.x+dp1perp*duv2.x);highp vec3 B=native_window_space_tangent(dp2perp*duv1.y+dp1perp*duv2.y);highp float lengthT=dot(T,T);highp float lengthB=dot(B,B);highp float maxLength=max(lengthT,lengthB);highp float invmax=inversesqrt( maxLength );highp mat3 res=mat3( T*invmax,B*invmax,N );return res;
#else
return mat3(1.0);
#endif
}highp vec3 getNormal(){highp vec3 n;
#ifdef HAS_ATTRIBUTE_a_normal_4n
n=normalize(normal_4n.xyz);
#else
highp vec3 fdx=vec3(dFdx(v_position_height.x),dFdx(v_position_height.y),dFdx(v_position_height.z));highp vec3 fdy=vec3(dFdy(v_position_height.x),dFdy(v_position_height.y),dFdy(v_position_height.z));n=native_window_space_normal(fdx,fdy);
#endif
#if defined(HAS_TEXTURE_u_normalTexture) && defined(HAS_ATTRIBUTE_a_uv_2f)
vec3 nMap=texture( u_normalTexture,uv_2f).xyz;nMap=normalize(2.0*nMap-vec3(1.0));highp vec3 v=native_tbn_view_dir(v_position_height.xyz);highp mat3 TBN=cotangentFrame(n,v,uv_2f);n=normalize(TBN*nMap);
#endif
return n;}struct Material {float perceptualRoughness;float alphaRoughness;float metallic;vec3 f90;vec4 baseColor;vec3 diffuseColor;vec3 specularColor;highp vec3 normal;};Material getPBRMaterial() {Material mat;mat.baseColor=getBaseColor();mat.perceptualRoughness=u_roughnessFactor;mat.metallic=u_metallicFactor;
#ifdef HAS_ATTRIBUTE_a_feature
mat.perceptualRoughness=v_roughness_metallic_emissive_alpha.x;mat.metallic=v_roughness_metallic_emissive_alpha.y;mat.baseColor.w*=v_roughness_metallic_emissive_alpha.w;
#endif
#if defined(HAS_TEXTURE_u_metallicRoughnessTexture) && defined(HAS_ATTRIBUTE_a_uv_2f)
vec4 mrSample=texture(u_metallicRoughnessTexture,uv_2f);mat.perceptualRoughness*=mrSample.g;mat.metallic*=mrSample.b;
#endif
const float c_minRoughness=0.04;mat.perceptualRoughness=clamp(mat.perceptualRoughness,c_minRoughness,1.0);mat.metallic=saturate(mat.metallic);mat.alphaRoughness=mat.perceptualRoughness*mat.perceptualRoughness;const vec3 f0=vec3(0.04);mat.diffuseColor=mat.baseColor.rgb*(vec3(1.0)-f0);mat.diffuseColor*=1.0-mat.metallic;mat.specularColor=mix(f0,mat.baseColor.rgb,mat.metallic);highp float reflectance=max(max(mat.specularColor.r,mat.specularColor.g),mat.specularColor.b);highp float reflectance90=saturate(reflectance*25.0);mat.f90=vec3(reflectance90);mat.normal=getNormal();return mat;}float V_GGX(float NdotL,float NdotV,float roughness)
{float a2=roughness*roughness;float GGXV=NdotL*sqrt(NdotV*NdotV*(1.0-a2)+a2);float GGXL=NdotV*sqrt(NdotL*NdotL*(1.0-a2)+a2);return 0.5/(GGXV+GGXL);}float V_GGXFast(float NdotL,float NdotV,float roughness) {float a=roughness;float GGXV=NdotL*(NdotV*(1.0-a)+a);float GGXL=NdotV*(NdotL*(1.0-a)+a);return 0.5/(GGXV+GGXL);}vec3 F_Schlick(vec3 specularColor,vec3 f90,float VdotH)
{return specularColor+(f90-specularColor)*pow(clamp(1.0-VdotH,0.0,1.0),5.0);}vec3 F_SchlickFast(vec3 specularColor,float VdotH)
{float x=1.0-VdotH;float x4=x*x*x*x;return specularColor+(1.0-specularColor)*x4*x;}float D_GGX(highp float NdotH,float alphaRoughness)
{highp float a4=alphaRoughness*alphaRoughness;highp float f=(NdotH*a4-NdotH)*NdotH+1.0;return a4/(PI*f*f);}vec3 diffuseBurley(Material mat,float LdotH,float NdotL,float NdotV)
{float f90=2.0*LdotH*LdotH*mat.alphaRoughness-0.5;return (mat.diffuseColor/PI)*(1.0+f90*pow((1.0-NdotL),5.0))*(1.0+f90*pow((1.0-NdotV),5.0));}vec3 diffuseLambertian(Material mat)
{
#ifdef LIGHTING_3D_MODE
return mat.diffuseColor;
#else
return mat.diffuseColor/PI;
#endif
}vec3 EnvBRDFApprox(vec3 specularColor,float roughness,highp float NdotV)
{vec4 c0=vec4(-1,-0.0275,-0.572,0.022);vec4 c1=vec4(1,0.0425,1.04,-0.04);highp vec4 r=roughness*c0+c1;highp float a004=min(r.x*r.x,exp2(-9.28*NdotV))*r.x+r.y;vec2 AB=vec2(-1.04,1.04)*a004+r.zw;return specularColor*AB.x+AB.y;}vec3 computeIndirectLightContribution(Material mat,float NdotV,vec3 normal)
{vec3 env_light=vec3(0.65,0.65,0.65);
#ifdef LIGHTING_3D_MODE
float ambient_factor=calculate_ambient_directional_factor(normal);env_light=u_lighting_ambient_color*ambient_factor;
#endif
vec3 envBRDF=EnvBRDFApprox(mat.specularColor,mat.perceptualRoughness,NdotV);vec3 indirectSpecular= envBRDF*env_light;vec3 indirectDiffuse=mat.diffuseColor*env_light;return indirectSpecular+indirectDiffuse;}vec3 computeLightContribution(Material mat,vec3 lightPosition,vec3 lightColor)
{highp vec3 n=mat.normal;highp vec3 v=normalize(-v_position_height.xyz);highp vec3 l=normalize(lightPosition);highp vec3 h=normalize(v+l);float NdotV=clamp(abs(dot(n,v)),0.001,1.0);float NdotL=saturate(dot(n,l));highp float NdotH=saturate(dot(n,h));float VdotH=saturate(dot(v,h));vec3 f=F_SchlickFast(mat.specularColor,VdotH);float g=V_GGXFast(NdotL,NdotV,mat.alphaRoughness);float d=D_GGX(NdotH,mat.alphaRoughness);vec3 diffuseTerm=(1.0-f)*diffuseLambertian(mat);vec3 specularTerm=f*g*d;vec3 transformed_normal=vec3(-n.xy,n.z);float lighting_factor;
#ifdef RENDER_SHADOWS
lighting_factor=shadowed_light_factor_normal(transformed_normal,v_pos_light_view_0,v_pos_light_view_1,v_depth_shadows);
#else
lighting_factor=NdotL;
#endif
vec3 directLightColor=(specularTerm+diffuseTerm)*lighting_factor*lightColor;vec3 indirectLightColor=computeIndirectLightContribution(mat,NdotV,transformed_normal);vec3 color=(saturate(directLightColor)+indirectLightColor);float intensityFactor=1.0;
#if !defined(LIGHTING_3D_MODE)
const vec3 luminosityFactor=vec3(0.2126,0.7152,0.0722);float luminance=dot(diffuseTerm,luminosityFactor);intensityFactor=mix((1.0-u_lightintensity),max((1.0-luminance+u_lightintensity),1.0),NdotL);
#endif
color*=intensityFactor;return color;}void main() {vec3 lightDir;vec3 lightColor;
#ifdef LIGHTING_3D_MODE
lightDir=u_lighting_directional_dir;lightDir.xy=-lightDir.xy;lightColor=u_lighting_directional_color;
#else
lightDir=u_lightpos;lightColor=u_lightcolor;
#endif
vec4 finalColor;
#ifdef DIFFUSE_SHADED
vec3 N=getNormal();vec3 baseColor=getBaseColor().rgb;vec3 diffuse=getDiffuseShadedColor(baseColor,N,lightDir,lightColor);
#ifdef HAS_TEXTURE_u_occlusionTexture
float ao=(texture(u_occlusionTexture,uv_2f).r-1.0)*u_aoIntensity+1.0;diffuse*=ao;
#endif
finalColor=vec4(mix(diffuse,baseColor,u_emissive_strength),1.0)*u_opacity;
#else
Material mat=getPBRMaterial();vec3 color=computeLightContribution(mat,lightDir,lightColor);float ao=1.0;
#if defined (HAS_TEXTURE_u_occlusionTexture) && defined(HAS_ATTRIBUTE_a_uv_2f)
#ifdef OCCLUSION_TEXTURE_TRANSFORM
vec2 uv=uv_2f.xy*u_occlusionTextureTransform.zw+u_occlusionTextureTransform.xy;
#else
vec2 uv=uv_2f;
#endif
ao=(texture(u_occlusionTexture,uv).x-1.0)*u_aoIntensity+1.0;color*=ao;
#endif
vec4 emissive=u_emissiveFactor;
#if defined(HAS_TEXTURE_u_emissionTexture) && defined(HAS_ATTRIBUTE_a_uv_2f)
emissive.rgb*=sRGBToLinear(texture(u_emissionTexture,uv_2f).rgb);
#endif
#ifdef APPLY_LUT_ON_GPU
float emissiveFactorLength=max(length(u_emissiveFactor.rgb),0.001);emissive.rgb=sRGBToLinear(applyLUT(u_lutTexture,linearTosRGB(emissive.rgb/emissiveFactorLength).rbg))*emissiveFactorLength;
#endif
color+=emissive.rgb;float opacity=mat.baseColor.w*u_opacity;
#ifdef HAS_ATTRIBUTE_a_feature
float resEmission=v_roughness_metallic_emissive_alpha.z;resEmission*=v_height_based_emission_params.z+v_height_based_emission_params.w*pow(clamp(v_height_based_emission_params.x,0.0,1.0),v_height_based_emission_params.y);vec3 color_mix=v_color_mix.rgb;
#ifdef APPLY_LUT_ON_GPU
color_mix=applyLUT(u_lutTexture,color_mix);
#endif
color=mix(color,color_mix,min(1.0,resEmission));
#ifdef HAS_ATTRIBUTE_a_color_4f
float distance=length(vec2(1.3*max(0.0,abs(color_4f.x)-color_4f.z),color_4f.y));distance+= mix(0.5,0.0,clamp(resEmission-1.0,0.0,1.0));opacity*=v_roughness_metallic_emissive_alpha.w*saturate(1.0-distance*distance);
#endif
#endif
vec3 unlitColor=mat.baseColor.rgb*ao+emissive.rgb;color=mix(color,unlitColor,u_emissive_strength);color=linearTosRGB(color);color*=opacity;finalColor=vec4(color,opacity);
#endif
#ifdef DITHERED_DISCARD
if (abs(u_dithered_discard_threshold) < 1.0) {float ditherValue=fract(52.9829189*fract(0.06711056*gl_FragCoord.x+0.00583715*gl_FragCoord.y));float compareValue=mix(1.0-ditherValue,ditherValue,step(0.0,u_dithered_discard_threshold));if (abs(u_dithered_discard_threshold) < compareValue) {discard;}}
#endif
#ifdef FOG
finalColor=fog_dither(fog_apply_premultiplied(finalColor,v_fog_pos,v_position_height.w));
#endif
#ifdef RENDER_CUTOFF
finalColor*=v_cutoff_opacity;
#endif
glFragColor=finalColor;
#ifdef OVERDRAW_INSPECTOR
glFragColor=vec4(1.0);
#endif
HANDLE_WIREFRAME_DEBUG;}`,`#include "_prelude_fog.vertex.glsl"
#include "_prelude_shadow.vertex.glsl"
#include "_prelude_feature_cutout.vertex.glsl"
in vec3 a_pos_3f;
#pragma mapbox: define-attribute highp vec4 normal_4n
#pragma mapbox: define-attribute highp vec2 uv_2f
#pragma mapbox: define-attribute highp vec3 color_3f
#pragma mapbox: define-attribute highp vec4 color_4f
#pragma mapbox: define-attribute-vertex-shader-only highp uvec2 feature
#define MODEL_PART_COUNT 7u
#define MODEL_PART_STYLE_SIZE_VEC4 28u
#ifdef HAS_ATTRIBUTE_a_feature
struct ModelPartStyle {vec4 color_mix;vec4 rmea;vec4 gradient;float gradient_power;};layout(std140) uniform ModelPartStyleUniform {vec4 part_style[MODEL_PART_STYLE_SIZE_VEC4];} u_model_part_style;uniform vec4 u_model_mesh_params;
#endif
uniform mat4 u_matrix;uniform mat4 u_node_matrix;uniform mat4 u_lighting_matrix;uniform vec3 u_camera_pos;uniform vec4 u_color_mix;
#ifdef INSTANCED_ARRAYS
in vec4 a_normal_matrix0;in vec4 a_normal_matrix1;in vec4 a_normal_matrix2;in vec4 a_normal_matrix3;
#else
uniform highp mat4 u_normal_matrix;
#endif
#ifdef RENDER_SHADOWS
uniform mat4 u_light_matrix_0;uniform mat4 u_light_matrix_1;out highp vec4 v_pos_light_view_0;out highp vec4 v_pos_light_view_1;out float v_depth_shadows;
#endif
out vec4 v_position_height;out lowp vec4 v_color_mix;
#ifdef HAS_ATTRIBUTE_a_feature
out lowp vec4 v_roughness_metallic_emissive_alpha;out mediump vec4 v_height_based_emission_params;
#endif
vec3 sRGBToLinear(vec3 srgbIn) {return pow(srgbIn,vec3(2.2));}
#ifdef HAS_ATTRIBUTE_a_feature
uint decodeModelPartId(uvec2 feature) {uint partId=feature.y & 0xFu;return partId < MODEL_PART_COUNT ? partId : 0u;}vec4 decodeModelVertexColor(uvec2 feature) {uvec4 nibbles=uvec4(feature.x >> 12u,feature.x >> 8u,feature.x >> 4u,feature.x) & 0xFu;return vec4(nibbles*17u)/255.0;}ModelPartStyle readModelPartStyle(uint partId) {uint base=partId*4u;ModelPartStyle style;style.color_mix=u_model_part_style.part_style[base];style.rmea=u_model_part_style.part_style[base+1u];style.gradient=u_model_part_style.part_style[base+2u];style.gradient_power=u_model_part_style.part_style[base+3u].x;return style;}vec3 modelAlbedo(ModelPartStyle style,vec4 vertexColor) {float ambientOcclusion=mix(1.0,vertexColor.a,u_model_mesh_params.z);return ambientOcclusion*mix(vertexColor.rgb,style.color_mix.rgb,style.color_mix.a);}vec4 resolveModelEmissiveGradient(ModelPartStyle style,float height) {float begin=u_model_mesh_params.x+u_model_mesh_params.y*style.gradient.x;float span=u_model_mesh_params.y*(style.gradient.y-style.gradient.x);return vec4((height-begin)/span,style.gradient_power,style.gradient.z,style.gradient.w);}
#endif
void main() {
#pragma mapbox: initialize-attribute highp vec4 normal_4n
#pragma mapbox: initialize-attribute highp vec2 uv_2f
#pragma mapbox: initialize-attribute highp vec3 color_3f
#pragma mapbox: initialize-attribute highp vec4 color_4f
#pragma mapbox: initialize-attribute-custom highp uvec2 feature
highp mat4 normal_matrix;
#ifdef INSTANCED_ARRAYS
normal_matrix=mat4(a_normal_matrix0,a_normal_matrix1,a_normal_matrix2,a_normal_matrix3);
#else
normal_matrix=u_normal_matrix;
#endif
vec3 local_pos;mat3 rs;
#ifdef MODEL_POSITION_ON_GPU
vec3 pos_color=normal_matrix[0].xyz;vec4 translate=normal_matrix[1];vec3 pos_a=floor(pos_color);vec3 rgb=1.05*(pos_color-pos_a);float hidden=float(pos_a.x > EXTENT);float color_mix=pos_a.z/100.0;v_color_mix=vec4(sRGBToLinear(rgb),color_mix);float meter_to_tile=normal_matrix[0].w;vec4 pos=vec4(pos_a.xy,translate.z,1.0);rs[0].x=normal_matrix[1].w;rs[0].yz=normal_matrix[2].xy;rs[1].xy=normal_matrix[2].zw;rs[1].z=normal_matrix[3].x;rs[2].xyz=normal_matrix[3].yzw;vec4 pos_node=u_lighting_matrix*vec4(a_pos_3f,1.0);vec3 rotated_pos_node=rs*pos_node.xyz;vec3 pos_model_tile=(rotated_pos_node+vec3(translate.xy,0.0))*vec3(meter_to_tile,meter_to_tile,1.0);pos.xyz+=pos_model_tile;local_pos=pos.xyz;gl_Position=mix(u_matrix*pos,AWAY,hidden);pos.z*=meter_to_tile;v_position_height.xyz=pos.xyz-u_camera_pos;
#else
local_pos=a_pos_3f;gl_Position=u_matrix*vec4(a_pos_3f,1);v_position_height.xyz=vec3(u_lighting_matrix*vec4(a_pos_3f,1));v_color_mix=vec4(sRGBToLinear(u_color_mix.rgb),u_color_mix.a);
#endif
v_position_height.w=a_pos_3f.z;
#ifdef HAS_ATTRIBUTE_a_feature
ModelPartStyle part_style=readModelPartStyle(decodeModelPartId(feature));v_color_mix=vec4(modelAlbedo(part_style,decodeModelVertexColor(feature)),1.0);v_roughness_metallic_emissive_alpha=part_style.rmea;v_height_based_emission_params=resolveModelEmissiveGradient(part_style,a_pos_3f.z);
#endif
#ifdef FOG
v_fog_pos=fog_position(local_pos);
#endif
#ifdef RENDER_CUTOFF
v_cutoff_opacity=cutoff_opacity(u_cutoff_params,native_clip_z_to_cutoff_depth(gl_Position.z,gl_Position.w));
#endif
#ifdef HAS_ATTRIBUTE_a_normal_4n
#ifdef MODEL_POSITION_ON_GPU
float x_squared_scale=dot(rs[0],rs[0]);float y_squared_scale=dot(rs[1],rs[1]);float z_squared_scale=dot(rs[2],rs[2]);vec3 squared_scale=vec3(x_squared_scale,y_squared_scale,z_squared_scale);normal_4n=vec4(rs*((u_lighting_matrix*vec4(normal_4n.xyz,0.0)).xyz/squared_scale),0.0);normal_4n=normalize(normal_4n);
#else
normal_4n=vec4((normal_matrix*vec4(normal_4n.xyz,0)).xyz,0.0);
#endif
#endif
#ifdef HAS_ATTRIBUTE_a_feature
#ifdef HAS_ATTRIBUTE_a_color_4f
v_roughness_metallic_emissive_alpha.w=clamp(color_4f.a*v_roughness_metallic_emissive_alpha.w*(v_roughness_metallic_emissive_alpha.z-1.0),0.0,1.0);
#endif
#endif
#ifdef RENDER_SHADOWS
vec4 shadow_pos=u_node_matrix*vec4(local_pos,1.0);
#ifdef NORMAL_OFFSET
#ifdef HAS_ATTRIBUTE_a_normal_4n
#ifdef MODEL_POSITION_ON_GPU
vec3 offset=shadow_normal_offset(vec3(-normal_4n.xy,normal_4n.z));shadow_pos.xyz+=offset*shadow_normal_offset_multiplier0();
#else
vec3 offset=shadow_normal_offset_model(normal_4n.xyz);shadow_pos.xyz+=offset*shadow_normal_offset_multiplier0();
#endif
#endif
#endif
v_pos_light_view_0=u_light_matrix_0*shadow_pos;v_pos_light_view_1=u_light_matrix_1*shadow_pos;v_depth_shadows=gl_Position.w;
#endif
}`),modelDepth:Ye("void main() {}",`in vec3 a_pos_3f;uniform mat4 u_matrix;
#ifdef MODEL_POSITION_ON_GPU
#ifdef INSTANCED_ARRAYS
in vec4 a_normal_matrix0;in vec4 a_normal_matrix1;in vec4 a_normal_matrix2;in vec4 a_normal_matrix3;
#else
uniform highp mat4 u_instance;
#endif
uniform highp mat4 u_node_matrix;
#endif
void main() {
#ifdef MODEL_POSITION_ON_GPU
highp mat4 instance;
#ifdef INSTANCED_ARRAYS
instance=mat4(a_normal_matrix0,a_normal_matrix1,a_normal_matrix2,a_normal_matrix3);
#else
instance=u_instance;
#endif
vec3 pos_color=instance[0].xyz;vec4 translate=instance[1];vec3 pos_a=floor(pos_color);float hidden=float(pos_a.x > EXTENT);float meter_to_tile=instance[0].w;vec4 pos=vec4(pos_a.xy,translate.z,1.0);mat3 rs;rs[0].x=instance[1].w;rs[0].yz=instance[2].xy;rs[1].xy=instance[2].zw;rs[1].z=instance[3].x;rs[2].xyz=instance[3].yzw;vec4 pos_node=u_node_matrix*vec4(a_pos_3f,1.0);vec3 rotated_pos_node=rs*pos_node.xyz;vec3 pos_model_tile=(rotated_pos_node+vec3(translate.xy,0.0))*vec3(meter_to_tile,meter_to_tile,1.0);pos.xyz+=pos_model_tile;gl_Position=mix(u_matrix*pos,AWAY,hidden);
#else
gl_Position=u_matrix*vec4(a_pos_3f,1);
#endif
}`),fillExtrusionDepth:Ye("void main() {}",`#include "_prelude_terrain.vertex.glsl"
#include "_prelude_material_table.vertex.glsl"
uniform mat4 u_matrix;uniform float u_edge_radius;uniform float u_width_scale;uniform float u_vertical_scale;
#ifdef TERRAIN
uniform int u_height_type;uniform int u_base_type;
#endif
in ivec4 a_pos_normal_ed;
#if defined(HAS_CENTROID) || defined(TERRAIN)
in uvec2 a_centroid_pos;
#endif
#ifdef RENDER_WALL_MODE
in ivec4 a_join_normal_inside;
#endif
#pragma mapbox: define highp float base
#pragma mapbox: define highp float height
#pragma mapbox: define highp float line_width
#pragma mapbox: define highp vec4 color
void main() {DECLARE_MATERIAL_TABLE_INFO
#pragma mapbox: initialize highp float base
#pragma mapbox: initialize highp float height
#pragma mapbox: initialize highp float line_width
#pragma mapbox: initialize highp vec4 color
base*=u_vertical_scale;height*=u_vertical_scale;vec3 top_up_ny=vec3(a_pos_normal_ed.xyz & 1);vec3 pos_nx=vec3(a_pos_normal_ed.xyz >> 1);base=max(0.0,base);height=max(0.0,top_up_ny.y==0.0 && top_up_ny.x==1.0 ? height-u_edge_radius : height);float t=top_up_ny.x;vec2 centroid_pos=vec2(0.0);
#if defined(HAS_CENTROID) || defined(TERRAIN)
centroid_pos=vec2(a_centroid_pos);
#endif
vec3 pos;
#ifdef TERRAIN
bool is_flat_height=centroid_pos.x !=0.0 && u_height_type==1;bool is_flat_base=centroid_pos.x !=0.0 && u_base_type==1;float ele=elevation(pos_nx.xy);bool is_elevation_encoded=centroid_pos.y==0.0 || (centroid_pos.y > 0.0 && int(centroid_pos.y)-(int(centroid_pos.y)/8)*8==7);float c_ele=is_flat_height || is_flat_base ? (is_elevation_encoded ? elevationFromUint16(centroid_pos.x) : flatElevation(centroid_pos)) : ele;float h_height=is_flat_height ? max(c_ele+height,ele+base+2.0) : ele+height;float h_base=is_flat_base ? max(c_ele+base,ele+base) : ele+(base==0.0 ?-5.0 : base);float h=t > 0.0 ? max(h_base,h_height) : h_base;pos=vec3(pos_nx.xy,h);
#else
pos=vec3(pos_nx.xy,t > 0.0 ? height : base);
#endif
#ifdef RENDER_WALL_MODE
vec3 join_normal_inside=vec3(a_join_normal_inside);vec2 wall_offset=u_width_scale*line_width*(join_normal_inside.xy/EXTENT);pos.xy+=(1.0-join_normal_inside.z)*wall_offset*0.5;pos.xy-=join_normal_inside.z*wall_offset*0.5;
#endif
float hidden=float((centroid_pos.x==0.0 && centroid_pos.y==1.0) || (color.a==0.0));gl_Position=mix(u_matrix*vec4(pos,1),AWAY,hidden);}`),fillExtrusionGroundEffect:Ye(`uniform highp float u_ao_pass;uniform highp float u_opacity;uniform highp float u_flood_light_intensity;uniform highp vec3 u_flood_light_color;uniform highp float u_attenuation;uniform sampler2D u_fb;uniform float u_fb_size;
#ifdef SDF_SUBPASS
in highp vec2 v_pos;in highp vec4 v_line_segment;in highp float v_flood_light_radius_tile;in highp vec2 v_ao;float line_df(highp vec2 a,highp vec2 b,highp vec2 p) {highp vec2 ba=b-a;highp vec2 pa=p-a;highp float r=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return length(pa-r*ba);}
#ifdef FOG
in highp float v_fog;
#endif
#endif
void main() {
#ifdef CLEAR_SUBPASS
vec4 color=vec4(1.0);
#ifdef CLEAR_FROM_TEXTURE
color=texture(u_fb,gl_FragCoord.xy/vec2(u_fb_size));
#endif
glFragColor=color;
#else
#ifdef SDF_SUBPASS
highp float d=line_df(v_line_segment.xy,v_line_segment.zw,v_pos);highp float effect_radius=mix(v_flood_light_radius_tile,v_ao.y,u_ao_pass);d/=effect_radius;d=min(d,1.0);d=1.0-pow(1.0-d,u_attenuation);highp float effect_intensity=mix(u_flood_light_intensity,v_ao.x,u_ao_pass);highp float fog=1.0;
#ifdef FOG
fog=v_fog;
#endif
#ifdef RENDER_CUTOFF
fog*=v_cutoff_opacity;
#endif
glFragColor=vec4(vec3(0.0),mix(1.0,d,effect_intensity*u_opacity*fog));
#else
#ifdef USE_MRT1
out_Target1=vec4(1.0-texture(u_fb,gl_FragCoord.xy/vec2(u_fb_size)).a,0.0,0.0,0.0);
#else
vec4 color=mix(vec4(u_flood_light_color,1.0),vec4(vec3(0.0),1.0),u_ao_pass);
#ifdef OVERDRAW_INSPECTOR
color=vec4(1.0);
#endif
glFragColor=color;
#endif
#endif
HANDLE_WIREFRAME_DEBUG;
#endif
}`,`#include "_prelude_fog.vertex.glsl"
in highp ivec4 a_pos_end;in highp int a_angular_offset_factor;in highp uint a_hidden_by_landmark;
#ifdef SDF_SUBPASS
out highp vec2 v_pos;out highp vec4 v_line_segment;out highp float v_flood_light_radius_tile;out highp vec2 v_ao;
#ifdef FOG
out highp float v_fog;
#endif
#endif
uniform highp float u_flood_light_intensity;uniform highp mat4 u_matrix;uniform highp float u_ao_pass;uniform highp float u_meter_to_tile;uniform highp float u_edge_radius;uniform highp float u_dynamic_offset;uniform highp vec2 u_ao;
#pragma mapbox: define highp float flood_light_ground_radius
const float TANGENT_CUTOFF=4.0;const float NORM=32767.0;void main() {
#pragma mapbox: initialize highp float flood_light_ground_radius
vec4 pos_end=vec4(a_pos_end);vec2 p=pos_end.xy;vec2 q=floor(pos_end.zw*0.5);vec2 start_bottom=pos_end.zw-q*2.0;float fl_ground_radius=abs(flood_light_ground_radius);float direction=flood_light_ground_radius < 0.0 ?-1.0 : 1.0;float flood_radius_tile=fl_ground_radius*u_meter_to_tile;vec2 v=normalize(q-p);float ao_radius=u_ao.y/3.5;float effect_radius=mix(flood_radius_tile,ao_radius,u_ao_pass)+u_edge_radius;float angular_offset_factor=float(a_angular_offset_factor)/NORM*TANGENT_CUTOFF;float angular_offset=direction*angular_offset_factor*effect_radius;float top=1.0-start_bottom.y;float side=(0.5-start_bottom.x)*2.0;vec2 extrusion_parallel=v*side*mix(u_dynamic_offset,angular_offset,top);vec2 perp=vec2(v.y,-v.x);vec2 extrusion_perp=direction*perp*effect_radius*top;vec3 pos=vec3(mix(q,p,start_bottom.x),0.0);pos.xy+=extrusion_parallel+extrusion_perp;
#ifdef SDF_SUBPASS
v_pos=pos.xy;v_line_segment=vec4(p,q)+perp.xyxy*u_edge_radius;v_flood_light_radius_tile=flood_radius_tile;v_ao=vec2(u_ao.x,ao_radius);
#ifdef FOG
v_fog_pos=fog_position(pos);v_fog=1.0-fog(v_fog_pos);
#endif
#endif
float hidden_by_landmark=0.0;
#ifdef HAS_CENTROID
hidden_by_landmark=float(a_hidden_by_landmark);
#endif
float isFloodlit=float(fl_ground_radius > 0.0 && u_flood_light_intensity > 0.0);float hidden=mix(1.0-isFloodlit,isFloodlit,u_ao_pass);hidden+=hidden_by_landmark;gl_Position=mix(u_matrix*vec4(pos,1.0),AWAY,float(hidden > 0.0));
#if defined(SDF_SUBPASS) && defined(RENDER_CUTOFF)
v_cutoff_opacity=cutoff_opacity(u_cutoff_params,native_clip_z_to_cutoff_depth(gl_Position.z,gl_Position.w));
#endif
}`),groundShadow:Ye(`#include "_prelude_shadow.fragment.glsl"
#include "_prelude_indicator_cutout.fragment.glsl"
#include "_prelude_feature_cutout.fragment.glsl"
precision highp float;uniform vec3 u_ground_shadow_factor;in vec4 v_pos_light_view_0;in vec4 v_pos_light_view_1;
#ifdef FOG
in float v_fog_opacity;
#endif
void main() {float light=shadowed_light_factor_plane_bias(v_pos_light_view_0,v_pos_light_view_1,1.0/gl_FragCoord.w);vec3 shadow=mix(u_ground_shadow_factor,vec3(1.0),light);
#ifdef RENDER_CUTOFF
shadow=mix(vec3(1.0),shadow,cutoff_opacity(u_cutoff_params,1.0/gl_FragCoord.w));
#endif
#ifdef FOG
shadow=mix(shadow,vec3(1.0),v_fog_opacity);
#endif
glFragColor=vec4(shadow,1.0);}`,`#include "_prelude_fog.vertex.glsl"
uniform mat4 u_matrix;uniform mat4 u_light_matrix_0;uniform mat4 u_light_matrix_1;in ivec2 a_pos;out vec4 v_pos_light_view_0;out vec4 v_pos_light_view_1;
#ifdef FOG
out float v_fog_opacity;
#endif
void main() {gl_Position=u_matrix*vec4(a_pos,0.0,1.0);v_pos_light_view_0=u_light_matrix_0*vec4(a_pos,0.0,1.0);v_pos_light_view_1=u_light_matrix_1*vec4(a_pos,0.0,1.0);
#ifdef FOG
v_fog_pos=fog_position(vec2(a_pos));v_fog_opacity=fog(v_fog_pos);
#endif
}`)},Ua=(e,o)=>({u_matrix:e,u_ground_shadow_factor:o}),Ba={model:e=>({u_matrix:new ye(e),u_lighting_matrix:new ye(e),u_normal_matrix:new ye(e),u_node_matrix:new ye(e),u_lightpos:new rt(e),u_lightintensity:new xe(e),u_lightcolor:new rt(e),u_camera_pos:new rt(e),u_opacity:new xe(e),u_baseColorFactor:new ke(e),u_emissiveFactor:new ke(e),u_metallicFactor:new xe(e),u_roughnessFactor:new xe(e),u_alphaMask:new Re(e),u_alphaCutoff:new xe(e),u_baseColorTexture:new Re(e),u_metallicRoughnessTexture:new Re(e),u_normalTexture:new Re(e),u_occlusionTexture:new Re(e),u_emissionTexture:new Re(e),u_lutTexture:new Re(e),u_color_mix:new ke(e),u_aoIntensity:new xe(e),u_emissive_strength:new xe(e),u_occlusionTextureTransform:new ke(e),u_dithered_discard_threshold:new xe(e),u_model_mesh_params:new ke(e)}),modelDepth:e=>({u_matrix:new ye(e),u_instance:new ye(e),u_node_matrix:new ye(e)}),groundShadow:e=>({u_matrix:new ye(e),u_ground_shadow_factor:new rt(e)}),fillExtrusionDepth:na,fillExtrusionGroundEffect:Ko},Pt=[];function ma(e){return Pt[e]=Pt[e]||new Float64Array(16)}var Ft=[],Ga=new Float32Array(16),$t=class{constructor(o,t){this.aabb=o,this.lastCascade=t}},Kt=class{add(o,t){let i=this.receivers[o.key];i!==void 0?(i.aabb.min[0]=Math.min(i.aabb.min[0],t.min[0]),i.aabb.min[1]=Math.min(i.aabb.min[1],t.min[1]),i.aabb.min[2]=Math.min(i.aabb.min[2],t.min[2]),i.aabb.max[0]=Math.max(i.aabb.max[0],t.max[0]),i.aabb.max[1]=Math.max(i.aabb.max[1],t.max[1]),i.aabb.max[2]=Math.max(i.aabb.max[2],t.max[2])):this.receivers[o.key]=new $t(t,null)}clear(){this.receivers={}}get(o){return this.receivers[o.key]}computeRequiredCascades(o,t,i){let a=Ze.fromPoints(o.points),s=0;for(let n in this.receivers){let d=this.receivers[n];if(!d||!a.intersectsAabb(d.aabb))continue;d.aabb.min=a.closestPoint(d.aabb.min),d.aabb.max=a.closestPoint(d.aabb.max);let l=d.aabb.getCorners();for(let c=0;c<i.length;c++){let u=!0;for(let _ of l){let m=[_[0]*t,_[1]*t,_[2]];if(J(m,m,i[c].matrix),m[0]<-1||m[0]>1||m[1]<-1||m[1]>1){u=!1;break}}if(d.lastCascade=c,s=Math.max(s,c),u)break}}return s+1}};function Ot(e,o,t){let i=Mt([],t,o),a=Mt([],e,o),s=Oo([],i,a),n=Ro(s);return n===0?[0,0,1,0]:(Le(s,s,1/n),[s[0],s[1],s[2],-Fo(s,o)])}function Ha(e,o,t,i,a,s){let n=e.zoom,d=e.scale,l=e.worldSize,c=1/l,u=e.aspect,_=Math.sqrt(1+u*u)*Math.tan(.5*e.fovX),m=_*_,v=i-t,g=i+t,x,y;m>v/g?(x=i,y=i*_):(x=.5*g*(1+m),y=.5*Math.sqrt(v*v+2*(i*i+t*t)*m+g*g*m*m));let h=e.projection.pixelsPerMeter(e.center.lat,l),f=e._camera.getCameraToWorldMercator(),b=[0,0,-x*c];J(b,b,f);let r=y*c,w=function(Z){return Z[0]/=d,Z[1]/=d,Z[2]=qt(Z[2],e._center.lat),Z},p=e._edgeInsets;if(!(p.left===0&&p.top===0&&p.right===0&&p.bottom===0||p.left===p.right&&p.top===p.bottom)){let Z=e._camera.getWorldToCamera(e.worldSize,e.projection.zAxisUnit==="meters"?h:1),L=e._camera.getCameraToClipPerspective(e._fov,e.width/e.height,t,i);L[8]=2*-e.centerOffset.x/e.width,L[9]=2*e.centerOffset.y/e.height;let ue=new Float64Array(16);To(ue,L,Z);let Ce=new Float64Array(16);je(Ce,ue);let Be=Et.fromInvProjectionMatrix(Ce,l,n,!0);for(let fe of Be.points){let be=w(fe);r=Math.max(r,No(Ao([],b,be)))}}r*=a/(a-1);let F=Math.acos(o[2]),T=Math.atan2(-o[0],-o[1]),R=new sa;R.position=b,R.setPitchBearing(F,T);let S=R.getWorldToCamera(l,h),M=r*l,H=Math.min(e._mercatorZfromZoom(17)*l*-2,-2*M),U=R.getCameraToClipOrthographic(-M,M,-M,M,H,(M+s*h)/o[2]),W=new Float64Array(16);A(W,U,S);let Ae=So(Math.floor(1e6*b[0])/1e6*l,Math.floor(1e6*b[1])/1e6*l,0),ie=.5*a,K=[0,0,0];J(K,Ae,W),Le(K,K,ie);let Je=[Math.floor(K[0]),Math.floor(K[1]),Math.floor(K[2])],N=[0,0,0];Mt(N,K,Je),Le(N,N,-1/ie);let C=new Float64Array(16);return zt(C),yt(C,C,N),A(W,C,W),[W,M]}var eo=class e extends Ht{constructor(o,t,i,a){super(),this.id=o,this.type="model",this.models=[],this._options=t,this._modelsInfo=new Map,this._abortController=null}cancelModelRequests(){this._abortController&&(this._abortController.abort(),this._abortController=null)}async loadGLTFFromURI(o,t){return lo(o,i=>this.map._requestManager.transformRequest(i,Bt.Model,t),t)}async loadModel(o,t,i){try{let a=await this.loadGLTFFromURI(t.uri,i);if(i.aborted)return;let s=this._modelsInfo.get(o);if(!s)return;let n=fo(a),d=s.modelSpec,l=new uo(o,d.uri,d.position,d.orientation,n);e.applyModelSpecification(l,d),l.computeBoundsAndApplyParent(),this.models.push(l),s.model=l}catch(a){if(i.aborted)return;this.fire(new Gt(new Error(`Could not load model ${o} from ${t.uri}`,{cause:a})))}}async load(){this._abortController||(this._abortController=new AbortController);let o=this._abortController.signal,t=[];for(let i in this._options.models){let a=this._options.models[i],s=this._modelsInfo.get(i);if(s&&s.model){s.modelSpec=a;let n=s.model;n.position=a.position!=null?new We(a.position[0],a.position[1]):new We(0,0),n.orientation=a.orientation??[0,0,0],e.applyModelSpecification(n,a),n.computeBoundsAndApplyParent(),this.models.push(n)}else s?s.modelSpec=a:(this._modelsInfo.set(i,{modelSpec:a,model:null}),t.push(this.loadModel(i,a,o)))}t.length!==0?(await Promise.allSettled(t),o.aborted||this.fire(new Xe("data",{dataType:"source",sourceDataType:"metadata"}))):this.loaded()&&this.fire(new Xe("data",{dataType:"source",sourceDataType:"metadata"}))}static arrayFromColorSpecification(o){let t=o;if(t===void 0)return;if(Array.isArray(t))return[t[0],t[1],t[2]];let i=ze.parse(t);return i?[i.r,i.g,i.b]:void 0}static applyModelSpecification(o,t){if(t.nodeOverrides&&e.convertNodeOverrides(o,t.nodeOverrides),t.materialOverrides&&e.convertMaterialOverrides(o,t.materialOverrides),t.nodeOverrideNames&&(o.nodeOverrideNames=[...t.nodeOverrideNames]),t.materialOverrideNames&&(o.materialOverrideNames=[...t.materialOverrideNames]),t.featureProperties&&(o.featureProperties=t.featureProperties),t.lightOverrides){let i=t.lightOverrides,a=e.arrayFromColorSpecification(i["light-ambient-color"]),s=e.arrayFromColorSpecification(i["light-directional-color"]);o.lightOverrides={ambientIntensity:i["light-ambient-intensity"],ambientColor:a,directionalIntensity:i["light-directional-intensity"],directionalColor:s}}else o.lightOverrides=void 0}static convertNodeOverrides(o,t){if(Array.isArray(t)&&t.every(i=>typeof i=="string")){o.nodeOverrideNames=[];for(let i of t)o.nodeOverrideNames.push(i)}else Object.entries(t).forEach(([i,a])=>{let s={orientation:[0,0,0],minZoom:void 0,maxZoom:void 0};if(Object.hasOwn(a,"orientation")){let n=a.orientation;n&&(s.orientation=n)}Object.hasOwn(a,"minzoom")&&(s.minZoom=a.minzoom),Object.hasOwn(a,"maxzoom")&&(s.maxZoom=a.maxzoom),o.nodeOverrides.set(i,s)})}static convertMaterialOverrides(o,t){if(Array.isArray(t)&&t.every(i=>typeof i=="string")){o.materialOverrideNames=[];for(let i of t)o.materialOverrideNames.push(i)}else Object.entries(t).forEach(([i,a])=>{let s=e.arrayFromColorSpecification(a["model-color"]),n={color:s!==void 0?new ze(s[0],s[1],s[2]):new ze(1,1,1),colorMix:0,emissionStrength:0,opacity:1},d=a["model-color-mix-intensity"];d!==void 0&&(n.colorMix=d);let l=a["model-emissive-strength"];l!==void 0&&(n.emissionStrength=l);let c=a["model-opacity"];c!==void 0&&(n.opacity=c),o.materialOverrides.set(i,n)})}onAdd(o){this.map=o,this.load()}hasTransition(){return!1}loaded(){if(this._modelsInfo.size===0)return!0;for(let o of this._modelsInfo.values())if(o.model==null)return!1;return!0}getModels(){return this.models}loadTile(o,t){}serialize(){return this._options}setProperty(o,t){return!1}reload(){this.cancelModelRequests();let o=Vt(this.id,this.scope);this.map.style.clearSource(o),this.models=[],this._modelsInfo.clear(),this.load()}onRemove(o){this.cancelModelRequests()}setModels(o){this.models=[];let t=new Map;for(let i in o){let a=o[i],s=this._modelsInfo.get(i);s&&s.modelSpec.uri===a.uri&&t.set(i,s)}if(this._modelsInfo.size!==t.size){this.cancelModelRequests();for(let[i,a]of t)a.model||t.delete(i)}this._modelsInfo=t,this._options.models=o,this.load()}},Wa={loaded:!0,drawModels:function(e,o,t,i){if(e.renderPass==="opaque")return;let a=t.paint.get("model-opacity").constantOr(1),s=t.paint.get("model-elevation-reference"),n=s==="ground",d=s==="ground";if(a===0)return;let l=t.paint.get("model-cast-shadows");if(e.renderPass==="shadow"&&(!l||e.terrain&&a<.65&&t.getPaintPropertyValue("model-opacity").expression instanceof Vo))return;let c=e.shadowRenderer,u=t.paint.get("model-receive-shadows");c&&(c.useNormalOffset=!0,u||(c.enabled=!1));let _=()=>{c&&(c.useNormalOffset=!0,u||(c.enabled=!0))},m=o.getSource();if(e.renderPass==="light-beam"&&m.type!=="batched-model")return;if(m.type==="vector"||m.type==="geojson")return(function(r,w,p,F,T){let R=r.transform,S=R.projection.name==="globe",M=R.getFreeCameraOptions().position;if(!r.modelManager)return;let H=r.modelManager;p.modelManager=H;let U=r.shadowRenderer,W=p.getLayoutPropertyValue("model-id");if(W.value===void 0)return;let Ae=at({},p.layout.get("model-id").parameters),ie=r.style.order.indexOf(p.fqid),K=p.paint.get("model-opacity").constantOr(1),Je=Qt(r,p);for(let N of F){let C=w.getTile(N).getBucket(p);if(!C||C.projection.name!==R.projection.name)continue;let Z=C.getModelUris();if(Z&&!C.modelsRequested&&(H.addModelsFromBucket(Z,T),C.modelsRequested=!0),S)Ae.zoom=N.overscaledZ;else{let I=Pa(N,R,M);Ae.zoom=I}let L=W.possiblyEvaluate(Ae);if(Oa(r,C,N),_e.shadowUniformsInitialized=!1,_e.useSingleShadowCascade=!!U&&U.getMaxCascadeForTile(N.toUnwrapped())===0,r.renderPass==="shadow"&&U){if(r.currentShadowCascade===1&&C.isInsideFirstShadowMapFrustum)continue;let I=R.calculatePosMatrix(N.toUnwrapped());if(_e.tileMatrix.set(I),_e.shadowTileMatrix.set(U.calculateShadowPassMatrixFromMatrix(I)),_e.aabb.min=[0,0,0],_e.aabb.max[0]=_e.aabb.max[1]=de,_e.aabb.max[2]=0,Na(C,_e,r,p.scope))continue}let ue=1<<N.canonical.z,Ce=[((M.x-N.wrap)*ue-N.canonical.x)*de,(M.y*ue-N.canonical.y)*de,M.z*ue*de];r.conflationActive&&Object.keys(C.instancesPerModel).length>0&&r.style.isLayerClipped(p,w.getSource())&&C.updateReplacement(N,r.replacementSource,ie,p.scope)&&(C.uploaded=!1,C.upload(r.context));let Be=0,fe=new Array,be=new Array,_t=new Array;for(let I in C.instancesPerModel){let ee=C.instancesPerModel[I];ee.features.length>0&&!S&&(I=L.evaluate(ee.features[0].feature,{}));let j=H.getModel(I,T);if(j||H.hasURLBeenRequested(I)||C.modelUris.includes(I)||(C.modelUris.push(I),C.modelsRequested=!1),j&&j.uploaded)if(S){let Fe=Le([],[M.x,M.y,M.z],r.transform.worldSize);Tt(Fe,Fe);for(let te=0;te<ee.instancedDataArray.length;++te){let z=[0,0,0],we=[1,1,1],X=Io(),Te=ee.tileCoordinatesForInstance(te),me=ee.transformForInstance(te);bo(we,me),wo(X,me),Lo(z,X);let Oe=ee.translationForInstance(te),k=new We(0,0);Xt(C.canonical,k,Te.x,Te.y);let B=yo();xt(B,j,r.transform,k,z,we,Oe,!0,!1,!1);let he=ee.colorForInstance(te),Ge=bt([],Fe),ne=St(k.lat,r.transform.zoom),ut=wt([],[1,1,1/ne]);_t.push({zScaleMatrix:ut,negCameraPosMatrix:Ge});for(let ft of j.nodes)Jt(r,ft,B,r.transform.expandedFarZProjMatrix,Be,fe,be,j.materialOverrides,K,he);++Be}}else for(let Fe of j.nodes)va(r,p,Je,Fe,ee,Ce,N,_e)}if(S)if(r.renderPass==="shadow"){for(let I of be)ct(I.mesh,I.nodeModelMatrix,r,p);for(let I of fe)ct(I.mesh,I.nodeModelMatrix,r,p)}else fa(r,p,fe,be,_t)}})(e,o,t,i,_a(e,t)),void _();if(!m.loaded())return;if(m.type==="batched-model")return(function(r,w,p,F){p.resetLayerRenderingStats(r);let T=r.context,R=r.transform,S=r.style.fog,M=r.shadowRenderer;if(R.projection.name!=="mercator")return void zo(`Drawing 3D landmark models for ${R.projection.name} projection is not yet implemented`);let H=r.transform.getFreeCameraOptions().position,U=Le([],[H.x,H.y,H.z],r.transform.worldSize),W=Tt([],U),Ae=bt(new Float64Array(16),W),ie=St(R.center.lat,R.zoom),K=1/ie,Je=wt(new Float64Array(16),[1,1,K]),N=A(new Float64Array(16),Ae,Je),C=p.paint.get("model-opacity").constantOr(1),Z=Qt(r,p),L=r.renderPass==="shadow",ue=S&&!L?ga(R):null,Ce=new q(T.gl.LEQUAL,q.ReadWrite,r.depthRangeFor3D),Be=new q(T.gl.LEQUAL,q.ReadOnly,r.depthRangeFor3D),fe=new Ze([1/0,1/0,1/0],[-1/0,-1/0,-1/0]),be=r.renderPass==="light-beam",_t=p.paint.get("model-color-use-theme").constantOr("default")==="none",I=L&&M?M.getCurrentCascadeFrustum():R.getFrustum(R.scaleZoom(R.worldSize)),ee=p.paint.get("model-front-cutoff"),j=ee[2]<1,Fe=lt(r,p.paint.get("model-cutoff-fade-range")),te=p.getLayerRenderingStats();(function(z,we,X,Te){let me=z.terrain?z.terrain.exaggeration():0,Oe=z.transform.zoom;for(let k of Te){let B=we.getTile(k).getBucket(X);B&&(B.setFilter(X.filter),z.conflationActive&&B.updateReplacement(k,z.replacementSource),B.evaluateTransform(z,X),z.terrain&&me>0&&B.elevationUpdate(z.terrain,me,k,X.source),B.needsReEvaluation(z,Oe,X)&&B.evaluate(X))}})(r,w,p,F),(function(){let z=new Map,we,X,Te;j?(we=F.length-1,X=-1,Te=-1):(we=0,X=F.length,Te=1);let me=Mo(),Oe=new po(0,0);for(let k=we;k!==X;k+=Te){let B=F[k],he=w.getTile(B).getBucket(p);if(!he||!he.uploaded)continue;let Ge=!1;M&&(Ge=M.getMaxCascadeForTile(B.toUnwrapped())===0);let ne=R.calculatePosMatrix(B.toUnwrapped()),ut=!!(he.modelTraits&co.HasMapboxMeshFeatures);A(kt,R.expandedFarZProjMatrix,ne),A(Qe,N,ne),je(Qe,Qe),Ut(Qe,Qe);let ft=!L&&M&&M.enabled?M.computeCascadeTileMatrices(ne):null;!L&&j&&(je(Ee,ne),J(me,U,Ee),Oe.x=me[0],Oe.y=me[1]);let ao=1/jt(B.canonical),Dt=[];he.setFilter(p.filter);for(let O of he.getNodesInfo()){if(O.hiddenByReplacement||!O.node.meshes)continue;let P=O.node,re=0;r.terrain&&P.elevation&&(re=P.elevation*r.terrain.exaggeration());let se=O.aabb,E=fe.min,D=fe.max;E[0]=se.min[0],E[1]=se.min[1],E[2]=se.min[2]+re,D[0]=se.max[0],D[1]=se.max[1],D[2]=se.max[2]+re,J(E,E,ne),J(D,D,ne);let Y=O.evaluatedScale;if(Y[0]<=1&&Y[1]<=1&&Y[2]<=1&&fe.intersects(I)===0)continue;if(!L){Ct[0]=.5*(E[0]+D[0]),Ct[1]=.5*(E[1]+D[1]),Ct[2]=.5*(E[2]+D[2]);let Ve=Co(U,Ct)*ie,Ke=r._debugParams.lodSwitchDistance,ge=Ke>=0;if(ge&&Ke>=9999)O.targetLod=0;else{let le;if(ge)le=Ke;else{let et=(D[2]-E[2])*ie*Y[2],ht=Math.max(D[0]-E[0],D[1]-E[1])*ie*Math.max(Y[0],Y[1]),Ne;Ne=et>=30?1:ht>=80?.5:Math.max(et,ht)>=20?.25:0,le=2e3+3e3*Ne}Da(O,Ve,Math.min(r.frameTimeDelta,1e3/30),le,r._debugParams.lodSwitchFadeDuration)}}if(!L&&j){let Ve=.16666666666666666;O.cameraCollisionOpacity=U[0]>E[0]&&U[0]<D[0]&&U[1]>E[1]&&U[1]<D[1]&&U[2]*ie<D[2]&&P.footprint&&Wo(Oe,P.footprint)?Math.max(O.cameraCollisionOpacity-Ve,0):Math.min(1,O.cameraCollisionOpacity+Ve)}let mt=P.anchor?P.anchor[0]:0,pe=P.anchor?P.anchor[1]:0,He=[mt*(Y[0]-1)+O.evaluatedTranslation[0]*ao,pe*(Y[1]-1)+O.evaluatedTranslation[1]*ao,re+O.evaluatedTranslation[2]],Pe=dt(ca,ne,He,Y);J(Ue,Eo(Ue,mt,pe,re),P.globalMatrix),J(Ue,Ue,Pe);let Q=R.expandedFarZProjMatrix,$e=Q[2]*Ue[0]+Q[6]*Ue[1]+Q[10]*Ue[2]+Q[14];P.hidden=!1;let De=C;L||(j&&(De*=O.cameraCollisionOpacity,De*=La(Pe,R,O.aabb,ee)),De*=Ia(Fe,$e)),De!==0?Dt.push({nodeInfo:O,depth:$e,opacity:De,tileTranslation:He}):P.hidden=!0}L||Dt.sort((O,P)=>!j||O.opacity===1&&P.opacity===1?O.depth<P.depth?-1:1:O.opacity===1?-1:P.opacity===1?1:O.depth>P.depth?-1:1);for(let O of Dt){let{nodeInfo:P,tileTranslation:re,opacity:se}=O,{node:E,evaluatedScale:D}=P,Y=null;if(r._debugParams.show3DModelFootprints&&E.footprint){let ge=E.id||E.name||"footprint";if(!z.has(ge)){let le=dt(new Float64Array(16),kt,re,D);z.set(ge,{node:E,mvp:le})}}let mt=ut?0:P.emissiveStrength,pe=P.targetLod,He=E.lodMeshes&&E.lodMeshes.length>0,Pe=He&&pe>0&&pe<1;if(L&&He&&Math.round(pe)===1)continue;let Q=dt(ca,ne,re,D);A(Q,Q,E.globalMatrix);let $e=ue?A(pa,ue,Q):null,De=L&&M?M.calculateShadowPassMatrixFromMatrix(Q):null;L||(A(da,R.expandedFarZProjMatrix,Q),A(Se,N,Q),At[0]=1/D[0],At[1]=-1/D[1],At[2]=1/D[2],it(Ee,Qe,At));let Ve=Pe?2:1,Ke=He&&Math.round(pe)===1;for(let ge=0;ge<Ve;++ge){let le=Pe?ge===1:Ke,et=le?E.lodMeshes:E.meshes,ht=Pe?le?-pe:1-pe:1;for(let Ne=0;Ne<et.length;++Ne){let V=et[Ne],tt=!le&&Ne===E.lightMeshIndex,io=da;if(tt){if(!be&&!r.terrain&&r.shadowRenderer){r.currentLayer<r.firstLightBeamLayer&&(r.firstLightBeamLayer=r.currentLayer);continue}io=dt(wa,kt,re,D)}else if(be)continue;if(L){te&&(te.numRenderedVerticesInShadowPass+=V.vertexArray.length),ct(V,Q,r,p,De);continue}te&&(te.numRenderedVerticesInTransparentPass+=V.vertexArray.length);let Ie={defines:[]},Nt=[],pt=!!V.normalBuffer;M&&(M.useNormalOffset=pt);let It=Aa(P,V);if(oo(Ie.defines,Nt,V,r,_t?null:p.lut,It),ut||Ie.defines.push("DIFFUSE_SHADED"),Ge&&Ie.defines.push("SHADOWS_SINGLE_CASCADE"),S&&R.projection.name!=="globe"){let Me=V.aabb.min,so=V.aabb.max,[xa,ya]=S.getOpacityForBounds($e,Me[0],Me[1],so[0],so[1]);Ie.overrideFog=xa>=st||ya>=st}let ot=V.material,no;ot.occlusionTexture&&ot.occlusionTexture.offsetScale&&(no=ot.occlusionTexture.offsetScale,Ie.defines.push("OCCLUSION_TEXTURE_TRANSFORM")),Pe&&Ie.defines.push("DITHERED_DISCARD");let qe=r.getOrCreateProgram("model",Ie);if(M&&M.enabled)if(Y!==pt){for(let Me=0;Me<ft.length;Me++)dt(Wt[Me]=Wt[Me]||new Float64Array(16),ft[Me],re,D);M.setupShadowsFromCascadeMatrices(Wt,qe,pt),Y=pt}else qe.setShadowUniformValues(T,M.getShadowUniformValues());r.uploadCommonUniforms(T,qe,null,$e);let ro=ot.pbrMetallicRoughness;ro.metallicFactor=.9,ro.roughnessFactor=.5;let Lt=to(io,Se,Ee,E.globalMatrix,Z,se,ot,mt,Sa,no,void 0,void 0,ht);Lt.u_model_mesh_params=Ea(V,E,tt,le),It&&It.bind(T,qe.program),!tt&&(P.hasTranslucentParts||se<1)&&qe.draw(r,T.gl.TRIANGLES,Ce,ae.disabled,$.disabled,ce.backCCW,Lt,p.id,V.vertexBuffer,V.indexBuffer,V.segments,p.paint,r.transform.zoom,void 0,Nt),qe.draw(r,T.gl.TRIANGLES,tt?Be:Ce,ae.disabled,tt||se<1||P.hasTranslucentParts?$.alphaBlended:$.unblended,ce.backCCW,Lt,p.id,V.vertexBuffer,V.indexBuffer,V.segments,p.paint,r.transform.zoom,void 0,Nt)}}}}if(r._debugParams.show3DModelFootprints&&z.size>0){let k=Array.from(z.keys()).sort();for(let B of k){let{node:he,mvp:Ge}=z.get(B);ua(r,0,he,Ge)}}})()})(e,o,t,i),void _();if(m.type!=="model")return;let v=m.getModels(),g=[],x=e.transform.getFreeCameraOptions().position,y=Le([],[x.x,x.y,x.z],e.transform.worldSize);Tt(y,y);let h=[],f=[],b=0;for(let r of v){let w=o.getFeatureState("",r.id),p={type:"Unknown",id:r.id,properties:r.featureProperties},F=t.paint.get("model-rotation").evaluate(p,w),T=t.paint.get("model-scale").evaluate(p,w),R=t.paint.get("model-translation").evaluate(p,w),S=t.paint.get("model-opacity").evaluate(p,w);Ca(t,r.id,w,r.featureProperties,r.nodeOverrideNames,r.nodeOverrides),Fa(t,r.id,w,r.featureProperties,r.materialOverrideNames,r.materialOverrides),r.nodeOverrides.size>0&&r.computeBoundsAndApplyParent(),r.computeModelMatrix(e,F,T,R,d,n,!1);let M=bt([],y),H=St(r.position.lat,e.transform.zoom),U=wt([],[1,1,1/H]);g.push({zScaleMatrix:U,negCameraPosMatrix:M});for(let W of r.nodes)Jt(e,W,r.matrix,e.transform.expandedFarZProjMatrix,b,h,f,r.materialOverrides,S,void 0,r.lightOverrides);b++}if(h.sort((r,w)=>w.depth-r.depth),e.renderPass!=="shadow"){if(e._debugParams.show3DModelFootprints){let r=e.transform.projMatrix,w=new Map,p=(T,R)=>{if(T.footprint){let S=T.id||T.name||"footprint";if(!w.has(S)){let M=A([],r,R);w.set(S,{node:T,mvp:M})}}};for(let T of f)p(T.node,T.modelMatrix);for(let T of h)p(T.node,T.modelMatrix);let F=Array.from(w.keys()).sort();for(let T of F){let{node:R,mvp:S}=w.get(T);ua(e,0,R,S)}}fa(e,t,h,f,g),_()}else{for(let r of f)ct(r.mesh,r.nodeModelMatrix,e,t);for(let r of h)ct(r.mesh,r.nodeModelMatrix,e,t);_()}},prepare:function(e,o,t){let i=o.getSource();if(!i.loaded())return;if(i.type==="vector"||i.type==="geojson")return void(t.modelManager&&t.modelManager.upload(t,_a(t,e)));if(i.type==="batched-model"||i.type!=="model")return;let a=i.getModels();for(let s of a)s.upload(t.context)},shaders:za,programUniforms:Ba,ShadowRenderer:class{constructor(e){this.painter=e,this._enabled=!1,this._drawShadowAfterLayer=-1,this._numCascadesToRender=0,this._cascades=[],this._groundShadowTiles=[],this._receivers=new Kt,this._depthMode=new q(e.context.gl.LEQUAL,q.ReadWrite,[0,1]),this._uniformValues=la(),this._forceDisable=!1,this._devtoolsFolder=null,this.useNormalOffset=!1,this._shadowParameters={cascadeCount:2,normalOffset:3,shadowMapResolution:2048}}destroy(){for(let e of this._cascades)e.texture.destroy(),e.framebuffer.destroy();this._cascades=[]}_hasCasterGeometry(e,o){let t=this.painter.style.getLayerSourceCache(e);if(!t)return!1;let i=t.getSource();if(i.type==="model")return i.getModels().length>0;let a=o[t.id];if(!a)return!1;for(let s of a){let n=t.getTile(s);if(n&&n.getBucket(e))return!0}return!1}updateShadowParameters(e,o,t){let i=this.painter;if(this._enabled=!1,this._drawShadowAfterLayer=-1,this._receivers.clear(),!o||!o.properties)return;let a=o.properties.get("shadow-intensity"),s=o.properties.get("shadow-draw-before-layer");if(!o.shadowsEnabled()||a<=0)return;let n=-1,d=0;for(let h of i.style.order){let f=i.style._mergedLayers[h];f.hasShadowPass()&&!f.isHidden(e.zoom)&&this._hasCasterGeometry(f,t)&&(n=d),!s||s!==h&&s!==f.slot||(this._drawShadowAfterLayer=d>0?d-1:0),d+=1}if(this._enabled=n>=0,!this.enabled)return;this._drawShadowAfterLayer<0&&(this._drawShadowAfterLayer=n);let l=i.context,c=this._shadowParameters.shadowMapResolution,u=this._shadowParameters.shadowMapResolution;if(this._cascades.length===0||this._shadowParameters.shadowMapResolution!==this._cascades[0].texture.size[0]){this._cascades=[];for(let h=0;h<this._shadowParameters.cascadeCount;++h){let f=l.gl,b=l.createFramebuffer(c,u,0,"texture"),r=new Yo(l,{width:c,height:u,data:null},f.DEPTH_COMPONENT16);b.depthAttachment.set(r.texture),this._cascades.push({framebuffer:b,texture:r,matrix:[],far:0,boundingSphereRadius:0,frustum:new Et,scale:0})}}this.shadowDirection=aa(o);let _=0;if(e.elevation){let h=e.elevation,f=[1e4,-1e4];h.visibleDemTiles.filter(b=>b.dem).forEach(b=>{let r=b.dem.tree;f[0]=Math.min(f[0],r.minimums[0]),f[1]=Math.max(f[1],r.maximums[0])}),f[0]!==1e4&&(_=(f[1]-f[0])*h.exaggeration())}let m=1.5*e.cameraToCenterDistance,v=3*m,g=new Float64Array(16);for(let h=0;h<this._cascades.length;++h){let f=this._cascades[h],b=e.height/50,r=1;this._shadowParameters.cascadeCount===1?r=v:h===0?r=m:(b=m,r=v);let[w,p]=Ha(e,this.shadowDirection,b,r,this._shadowParameters.shadowMapResolution,_);f.scale=e.scale,f.matrix=w,f.boundingSphereRadius=p,je(g,f.matrix),f.frustum=Et.fromInvProjectionMatrix(g,1,0,!0),f.far=r}let x=this._cascades.length-1;this._uniformValues.u_fade_range=[.75*this._cascades[x].far,this._cascades[x].far],this._uniformValues.u_shadow_intensity=a,this._uniformValues.u_shadow_direction=[this.shadowDirection[0],this.shadowDirection[1],this.shadowDirection[2]],this._uniformValues.u_shadow_texel_size=1/this._shadowParameters.shadowMapResolution,this._uniformValues.u_shadow_map_resolution=this._shadowParameters.shadowMapResolution,this._uniformValues.u_shadowmap_0=G.ShadowMap0,this._uniformValues.u_shadowmap_1=G.ShadowMap0+1,this._groundShadowTiles=i.transform.coveringTiles({tileSize:512,renderWorldCopies:!0});let y=i.transform.elevation;for(let h of this._groundShadowTiles){let f={min:0,max:0};if(y){let b=y.getMinMaxForTile(h);b&&(f=b)}this.addShadowReceiver(h.toUnwrapped(),f.min,f.max)}}get enabled(){return this._enabled&&!this._forceDisable}set enabled(e){this._enabled=e}drawShadowPass(e,o){if(!this.enabled)return;let t=this.painter,i=t.context;this._numCascadesToRender=this._receivers.computeRequiredCascades(t.transform.getFrustum(0),t.transform.worldSize,this._cascades),i.viewport.set([0,0,this._shadowParameters.shadowMapResolution,this._shadowParameters.shadowMapResolution]);for(let a=0;a<this._numCascadesToRender;++a){t.currentShadowCascade=a,i.bindFramebuffer.set(this._cascades[a].framebuffer.framebuffer),i.clear({color:ze.white,depth:1});for(let s of e.order){let n=e._mergedLayers[s];if(!n.hasShadowPass()||n.isHidden(t.transform.zoom))continue;let d=e.getLayerSourceCache(n),l=d?o[d.id]:void 0;(n.type==="model"||l&&l.length)&&t.renderLayer(t,d,n,l)}}t.currentShadowCascade=0}drawGroundShadows(){if(!this.enabled)return;let e=this.painter,o=e.style,t=e.context,i=t.gl,a=o.directionalLight,s=o.ambientLight;if(!a||!s)return;let n=[],d=lt(e,e.longestCutoffRange);d.shouldRenderCutoff&&n.push("RENDER_CUTOFF"),n.push("RENDER_SHADOWS"),this.useNormalOffset&&n.push("NORMAL_OFFSET");let l=ia(o,a,s),c=new q(i.LEQUAL,q.ReadOnly,e.depthRangeFor3D),u=new ae({func:i.EQUAL,mask:255},0,255,i.KEEP,i.KEEP,i.KEEP);for(let _ of this._groundShadowTiles){let m=_.toUnwrapped(),v=e.isTileAffectedByFog(_),g=e.getOrCreateProgram("groundShadow",{defines:n,overrideFog:v});this.setupShadows(m,g),e.uploadCommonUniforms(t,g,m,null,d);let x=Ua(e.transform.calculateProjMatrix(m),l);g.draw(e,i.TRIANGLES,c,u,$.multiply,ce.disabled,x,"ground_shadow",e.tileExtentBuffer,e.quadTriangleIndexBuffer,e.tileExtentSegments,null,e.transform.zoom,null,null)}}getShadowPassDepthMode(){return this._depthMode}getGroundShadowLayerIndex(){return this._drawShadowAfterLayer}calculateShadowPassMatrixFromTile(e){let o=this.painter.transform,t=this._cascades[this.painter.currentShadowCascade].matrix;return A(new Float32Array(16),t,o.calculatePosMatrix(e))}calculateShadowPassMatrixFromMatrix(e){return A(Ga,this._cascades[this.painter.currentShadowCascade].matrix,e)}setupShadows(e,o,t){if(!this.enabled)return;let i=this.painter.transform,a=this.painter.context,s=a.gl,n=this._uniformValues,d=i.calculatePosMatrix(e);for(let l=0;l<this._cascades.length;l++){let c=ma(l);A(c,this._cascades[l].matrix,d),n[l===0?"u_light_matrix_0":"u_light_matrix_1"]=c,a.activeTexture.set(s.TEXTURE0+G.ShadowMap0+l),this._cascades[l].texture.bindExtraParam(s.LINEAR,s.LINEAR,s.CLAMP_TO_EDGE,s.CLAMP_TO_EDGE,s.GREATER)}if(this.useNormalOffset=!!t,this.useNormalOffset){let l=jt(e.canonical),c=2/i.tileSize*de/this._shadowParameters.shadowMapResolution,u=c*this._cascades[0].boundingSphereRadius,_=c*this._cascades.at(-1).boundingSphereRadius,m=(t==="vector-tile"?1:3)*(function(v){let g=oe((v-22)/-22,0,1);return .125*(1-g)+4*g})(i.zoom);n.u_shadow_normal_offset=[l,u*m,_*m],n.u_shadow_bias=[1e-4,.0012,.012]}else n.u_shadow_bias=[36e-5,.0012,.012];o.setShadowUniformValues(a,n)}computeCascadeTileMatrices(e){let o=this._shadowParameters.cascadeCount;for(let t=0;t<o;t++){let i=Ft[t]=Ft[t]||new Float64Array(16);A(i,this._cascades[t].matrix,e)}return Ft.length=o,Ft}setupShadowsFromMatrix(e,o,t=!1){if(!this.enabled)return;let i=this._shadowParameters.cascadeCount;for(let a=0;a<i;a++)A(ma(a),this._cascades[a].matrix,e);Pt.length=i,this.setupShadowsFromCascadeMatrices(Pt,o,t)}setupShadowsFromCascadeMatrices(e,o,t=!1){if(!this.enabled)return;let i=this.painter.context,a=i.gl,s=this._uniformValues;for(let n=0;n<this._shadowParameters.cascadeCount;n++)s[n===0?"u_light_matrix_0":"u_light_matrix_1"]=e[n],i.activeTexture.set(a.TEXTURE0+G.ShadowMap0+n),this._cascades[n].texture.bindExtraParam(a.LINEAR,a.LINEAR,a.CLAMP_TO_EDGE,a.CLAMP_TO_EDGE,a.GREATER);if(this.useNormalOffset=t,t){let n=this._shadowParameters.normalOffset;s.u_shadow_normal_offset=[1,n,n],s.u_shadow_bias=[6e-5,.0012,.012]}else s.u_shadow_bias=[36e-5,.0012,.012];o.setShadowUniformValues(i,s)}getShadowUniformValues(){return this._uniformValues}getCurrentCascadeFrustum(){return this._cascades[this.painter.currentShadowCascade].frustum}computeSimplifiedTileShadowVolume(e,o,t,i){if(i[2]>=0)return{};let a=(function(d,l,c){let u=c/(1<<d.canonical.z);return new Ze([d.canonical.x*u+d.wrap*c,d.canonical.y*u+d.wrap*c,0],[(d.canonical.x+1)*u+d.wrap*c,(d.canonical.y+1)*u+d.wrap*c,l])})(e,o,t).getCorners(),s=o/-i[2];i[0]<0?(ve(a[0],a[0],[i[0]*s,0,0]),ve(a[3],a[3],[i[0]*s,0,0])):i[0]>0&&(ve(a[1],a[1],[i[0]*s,0,0]),ve(a[2],a[2],[i[0]*s,0,0])),i[1]<0?(ve(a[0],a[0],[0,i[1]*s,0]),ve(a[1],a[1],[0,i[1]*s,0])):i[1]>0&&(ve(a[2],a[2],[0,i[1]*s,0]),ve(a[3],a[3],[0,i[1]*s,0]));let n={};return n.vertices=a,n.planes=[Ot(a[1],a[0],a[4]),Ot(a[2],a[1],a[5]),Ot(a[3],a[2],a[6]),Ot(a[0],a[3],a[7])],n}addShadowReceiver(e,o,t){this._receivers.add(e,Ze.fromTileIdAndHeight(e,o,t))}getMaxCascadeForTile(e){let o=this._receivers.get(e);return o&&o.lastCascade?o.lastCascade:0}},drawGroundEffect:ea,queryModelLayerRendered:function(e,o,t,i){let a=t.getSource();if(!a||a.type!=="model")return{};let s=a,n={};n[e.id]=[];let d=n[e.id],l=0;for(let c of s.models){let u=t.getFeatureState(e.sourceLayer,c.id),_={type:"Unknown",id:c.id,properties:c.featureProperties},m=e.paint.get("model-rotation").evaluate(_,u),v=e.paint.get("model-scale").evaluate(_,u),g=e.paint.get("model-translation").evaluate(_,u),x=e.paint.get("model-elevation-reference"),y=[];xt(y,c,i,c.position,m,v,g,x==="ground",x==="ground",!1),i.projection.name==="globe"&&(y=gt(y,i));let h=A([],i.projMatrix,y),f=o.isPointQuery()?o.screenBounds:o.screenGeometry,b=vt(f,i,h,c.aabb);if(b!=null){let r=new $o(void 0,0,0,0,c.id);r.layer=e.layer,r.properties=structuredClone(c.featureProperties),r.properties.layer=e.id,r.properties.uri=c.uri,r.properties.orientation=c.orientation,r.sourceLayer=e.sourceLayer,r.geometry={type:"Point",coordinates:[c.position.lng,c.position.lat]},r.state=u,r.source=e.source,d.push({featureIndex:l,feature:r,intersectionZ:b})}++l}return n},queryModelLayerIntersectsFeature:function(e,o,t,i,a,s){if(!e.modelManager)return!1;let n=e.modelManager,d=o.tile.getBucket(e);if(!(d&&d instanceof ho))return!1;for(let l in d.instancesPerModel){let c=d.instancesPerModel[l],u=t.id!==void 0?t.id:t.properties&&Object.hasOwn(t.properties,"id")?t.properties.id:void 0;if(Object.hasOwn(c.idToFeaturesIndex,u)){let _=c.features[c.idToFeaturesIndex[u]],m=n.getModel(l,s||e.scope);if(!m)return!1;let v=[],g=new We(0,0),x=d.canonical,y=Number.MAX_VALUE;for(let h=0;h<_.instancedDataCount;++h){let f=16*(_.instancedDataOffset+h),b=c.instancedDataArray.float32,r=[b[f+4],b[f+5],b[f+6]];Xt(x,g,Math.floor(b[f]),Math.floor(b[f+1])),xt(v,m,a,g,_.rotation,_.scale,r,!1,!1,!1),a.projection.name==="globe"&&(v=gt(v,a));let w=A([],a.projMatrix,v),p=o.queryGeometry,F=p.isPointQuery()?p.screenBounds:p.screenGeometry,T=vt(F,a,w,m.aabb);T!=null&&(y=Math.min(T,y))}return y!==Number.MAX_VALUE&&y}}return!1},loadMatchingModelFeature:function(e,o,t,i){let a=e.getNodesInfo()[o];if(!a||a.hiddenByReplacement||!a.node.meshes)return;let s=Number.MAX_VALUE,n=a.node,d=t.tile,l=i.calculatePosMatrix(d.tileID.toUnwrapped()),c=a.evaluatedScale,u=0;i.elevation&&n.elevation&&(u=n.elevation*i.elevation.exaggeration());let _=n.anchor?n.anchor[0]:0,m=n.anchor?n.anchor[1]:0,v=yt(new Float64Array(16),l,[_*(c[0]-1),m*(c[1]-1),u]);it(v,v,c);let g=t.queryGeometry,x=g.isPointQuery()?g.screenBounds:g.screenGeometry,y=function(f){let b=A([],v,f.globalMatrix);A(b,i.expandedFarZProjMatrix,b);for(let r=0;r<f.meshes.length;++r){let w=f.meshes[r];if(r===f.lightMeshIndex)continue;let p=vt(x,i,b,w.aabb);p!=null&&(s=Math.min(p,s))}if(f.children)for(let r of f.children)y(r)};if(y(n),s===Number.MAX_VALUE)return;let h=new We(0,0);return Xt(d.tileID.canonical,h,a.node.anchor[0],a.node.anchor[1]),{intersectionZ:s,position:h,feature:a.feature}},ModelSource:eo,Tiled3dModelSource:class extends Ht{constructor(e,o,t,i){super(),this.type="batched-model",this.id=e,this.tileSize=512,this._options=o,this.tiles=this._options.tiles,this.maxzoom=o.maxzoom||19,this.minzoom=o.minzoom||0,this.roundZoom=!0,this.usedInConflation=!0,this.dispatcher=t,this.reparseOverscaled=!1,this.scheme="xyz",this._loaded=!1,this.setEventedParent(i)}onAdd(e){this.map=e,this.load()}reload(){this.cancelTileJSONRequest();let e=Vt(this.id,this.scope);this.load(()=>this.map.style.clearSource(e))}cancelTileJSONRequest(){this._tileJSONRequest&&(this._tileJSONRequest.cancel(),this._tileJSONRequest=null)}load(e){this._loaded=!1,this.fire(new Xe("dataloading",{dataType:"source"}));let o=Array.isArray(this.map._language)?this.map._language.join():this.map._language,t=this.map.getWorldview();this._tileJSONRequest=Jo(this._options,this.map._requestManager,o,t,(i,a)=>{this._tileJSONRequest=null,this._loaded=!0,i?(o&&console.warn(`Ensure that your requested language string is a valid BCP-47 code or list of codes. Found: ${o}`),t&&t.length!==2&&console.warn(`Requested worldview strings must be a valid ISO alpha-2 code. Found: ${t}`),this.fire(new Gt(i))):a&&(Object.assign(this,a),this.tileBounds=new oa(a),ta(a.tiles,this.map._requestManager._customAccessToken),this.fire(new Xe("data",{dataType:"source",sourceDataType:"metadata"})),this.fire(new Xe("data",{dataType:"source",sourceDataType:"content"}))),e&&e(i)})}hasTransition(){return!1}hasTile(e){return!this.tileBounds||this.tileBounds.contains(e.canonical)}loaded(){return this._loaded}async loadTile(e,o){let t=this.map._requestManager.normalizeTileURL(e.tileID.canonical.url(this.tiles,this.scheme)),i=!e.actor||e.state==="expired";if(i)e.actor=this.dispatcher.getActor();else{if(e.state==="loading")return void(e.reloadCallback=o);if(e.buckets){let d=Object.values(e.buckets);for(let l of d)l.dirty=!0;return void(e.state="loaded")}}let a=i?"loadTile":"reloadTile",s=new AbortController;e.request=s;let n=(d,l)=>(delete e.request,e.aborted?o(null):d&&!Bo(d)?o(d):(this.map._refreshExpiredTiles&&l&&e.setExpiryData(Uo(l.headers)),e.loadModelData(l,this.map.painter),e.state="loaded",o(null),void(e.reloadCallback&&(this.loadTile(e,e.reloadCallback),e.reloadCallback=null))));try{let d=await this.map._requestManager.transformRequest(t,Bt.Tile,s.signal);if(s.signal.aborted)return o(null);let l={request:d,data:void 0,uid:e.uid,tileID:e.tileID,tileZoom:e.tileZoom,zoom:e.tileID.overscaledZ,tileSize:this.tileSize*e.tileID.overscaleFactor(),type:this.type,source:this.id,scope:this.scope,showCollisionBoxes:this.map.showCollisionBoxes,renderSourceType:e.renderSourceType,brightness:this.map.style&&this.map.style.getBrightness()||0,pixelRatio:go.devicePixelRatio,promoteId:this.promoteId};e.request=e.actor.sendCancelable(a,l,{},n)}catch(d){if(s.signal.aborted)return o(null);o(d)}}abortTile(e){e.request&&(e.request.abort(),delete e.request),e.actor&&e.actor.notify("abortTile",{uid:e.uid,type:this.type,source:this.id,scope:this.scope})}serialize(){return at({},this._options)}},loadModel:mo};export{Wa as Standard};
