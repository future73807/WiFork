var f=Object.freeze({prefix:"fluent",shadowRootMode:"open",registry:globalThis.customElements});var eo={submit:"submit",reset:"reset",button:"button"};var Cn=`${f.prefix}-button`;var et=class{constructor(e,o,r=!1){this.evaluate=e,this.policy=o,this.isVolatile=r}};var _;(function(t){t[t.needsArrayObservation=1101]="needsArrayObservation",t[t.onlySetDOMPolicyOnce=1201]="onlySetDOMPolicyOnce",t[t.bindingInnerHTMLRequiresTrustedTypes=1202]="bindingInnerHTMLRequiresTrustedTypes",t[t.twoWayBindingRequiresObservables=1203]="twoWayBindingRequiresObservables",t[t.hostBindingWithoutHost=1204]="hostBindingWithoutHost",t[t.unsupportedBindingBehavior=1205]="unsupportedBindingBehavior",t[t.directCallToHTMLTagNotAllowed=1206]="directCallToHTMLTagNotAllowed",t[t.onlySetTemplatePolicyOnce=1207]="onlySetTemplatePolicyOnce",t[t.cannotSetTemplatePolicyAfterCompilation=1208]="cannotSetTemplatePolicyAfterCompilation",t[t.blockedByDOMPolicy=1209]="blockedByDOMPolicy",t[t.invalidHydrationAttributeMarker=1210]="invalidHydrationAttributeMarker",t[t.duplicateRenderInstruction=1211]="duplicateRenderInstruction",t[t.missingElementDefinition=1401]="missingElementDefinition",t[t.noRegistrationForContext=1501]="noRegistrationForContext",t[t.noFactoryForResolver=1502]="noFactoryForResolver",t[t.invalidResolverStrategy=1503]="invalidResolverStrategy",t[t.cannotAutoregisterDependency=1504]="cannotAutoregisterDependency",t[t.cannotResolveKey=1505]="cannotResolveKey",t[t.cannotConstructNativeFunction=1506]="cannotConstructNativeFunction",t[t.cannotJITRegisterNonConstructor=1507]="cannotJITRegisterNonConstructor",t[t.cannotJITRegisterIntrinsic=1508]="cannotJITRegisterIntrinsic",t[t.cannotJITRegisterInterface=1509]="cannotJITRegisterInterface",t[t.invalidResolver=1510]="invalidResolver",t[t.invalidKey=1511]="invalidKey",t[t.noDefaultResolver=1512]="noDefaultResolver",t[t.cyclicDependency=1513]="cyclicDependency",t[t.connectUpdateRequiresController=1514]="connectUpdateRequiresController"})(_||(_={}));var Ee=t=>typeof t=="function",ae=t=>typeof t=="string",Tn=()=>{};var Jl=Object.create(null),X={warn(t,e){},error(t,e){return new Error(`Error ${t}`)},addMessages(t){Object.assign(Jl,t)}};var An=Object.freeze([]);function Ft(){let t=new Map;return Object.freeze({register(e){return t.has(e.type)?!1:(t.set(e.type,e),!0)},getByType(e){return t.get(e)},getForInstance(e){if(e!=null)return t.get(e.constructor)}})}function Eo(){let t=new WeakMap;return function(e){let o=t.get(e);if(o===void 0){let r=Reflect.getPrototypeOf(e);for(;o===void 0&&r!==null;)o=t.get(r),r=Reflect.getPrototypeOf(r);o=o===void 0?[]:o.slice(0),t.set(e,o)}return o}}function ue(t){t.prototype.toJSON=Tn}var Do=class extends et{createObserver(){return this}bind(e){return this.evaluate(e.source,e.context)}};ue(Do);function Lo(t,e){return new Do(t,e)}var Ct=class{constructor(e,o){this.sub1=void 0,this.sub2=void 0,this.spillover=void 0,this.subject=e,this.sub1=o}has(e){return this.spillover===void 0?this.sub1===e||this.sub2===e:this.spillover.indexOf(e)!==-1}subscribe(e){let o=this.spillover;if(o===void 0){if(this.has(e))return;if(this.sub1===void 0){this.sub1=e;return}if(this.sub2===void 0){this.sub2=e;return}this.spillover=[this.sub1,this.sub2,e],this.sub1=void 0,this.sub2=void 0}else o.indexOf(e)===-1&&o.push(e)}unsubscribe(e){let o=this.spillover;if(o===void 0)this.sub1===e?this.sub1=void 0:this.sub2===e&&(this.sub2=void 0);else{let r=o.indexOf(e);r!==-1&&o.splice(r,1)}}notify(e){let o=this.spillover,r=this.subject;if(o===void 0){let n=this.sub1,a=this.sub2;n!==void 0&&n.handleChange(r,e),a!==void 0&&a.handleChange(r,e)}else for(let n=0,a=o.length;n<a;++n)o[n].handleChange(r,e)}},Tt=class{constructor(e){this.subscribers={},this.subjectSubscribers=null,this.subject=e}notify(e){var o,r;(o=this.subscribers[e])===null||o===void 0||o.notify(e),(r=this.subjectSubscribers)===null||r===void 0||r.notify(e)}subscribe(e,o){var r,n;let a;o?a=(r=this.subscribers[o])!==null&&r!==void 0?r:this.subscribers[o]=new Ct(this.subject):a=(n=this.subjectSubscribers)!==null&&n!==void 0?n:this.subjectSubscribers=new Ct(this.subject),a.subscribe(e)}unsubscribe(e,o){var r,n;o?(r=this.subscribers[o])===null||r===void 0||r.unsubscribe(e):(n=this.subjectSubscribers)===null||n===void 0||n.unsubscribe(e)}};var De=[],Dr=[],Ql=globalThis.requestAnimationFrame,Mr=!0;function Zl(){if(Dr.length)throw Dr.shift()}function ec(t){try{t.call()}catch(e){if(Mr)Dr.push(e),setTimeout(Zl,0);else throw De.length=0,e}}function Lr(){let e=0;for(;e<De.length;)if(ec(De[e]),e++,e>1024){for(let o=0,r=De.length-e;o<r;o++)De[o]=De[o+e];De.length-=e,e=0}De.length=0}function Hn(t){De.push(t),De.length<2&&(Mr?Ql(Lr):Lr())}var C=Object.freeze({enqueue:Hn,next:()=>new Promise(Hn),process:Lr,setMode:t=>Mr=t});var tt=Object.freeze({unknown:void 0,coupled:1}),k=(()=>{let t=C.enqueue,e=/(:|&&|\|\||if|\?\.)/,o=new WeakMap,r,n=h=>{throw X.error(_.needsArrayObservation)};function a(h){var d;let y=(d=h.$fastController)!==null&&d!==void 0?d:o.get(h);return y===void 0&&(Array.isArray(h)?y=n(h):o.set(h,y=new Tt(h))),y}let i=Eo();class c{constructor(d){this.name=d,this.field=`_${d}`,this.callback=`${d}Changed`}getValue(d){return r!==void 0&&r.watch(d,this.name),d[this.field]}setValue(d,y){let B=this.field,P=d[B];if(P!==y){d[B]=y;let L=d[this.callback];Ee(L)&&L.call(d,P,y),a(d).notify(this.name)}}}class u extends Ct{constructor(d,y,B=!1){super(d,y),this.expression=d,this.isVolatileBinding=B,this.needsRefresh=!0,this.needsQueue=!0,this.isAsync=!0,this.first=this,this.last=null,this.propertySource=void 0,this.propertyName=void 0,this.notifier=void 0,this.next=void 0}setMode(d){this.isAsync=this.needsQueue=d}bind(d){let y=this.observe(d.source,d.context);return!d.isBound&&this.requiresUnbind(d)&&d.onUnbind(this),y}requiresUnbind(d){return d.sourceLifetime!==tt.coupled||this.first!==this.last||this.first.propertySource!==d.source}unbind(d){this.dispose()}observe(d,y){this.needsRefresh&&this.last!==null&&this.dispose();let B=r;r=this.needsRefresh?this:void 0,this.needsRefresh=this.isVolatileBinding;let P;try{P=this.expression(d,y)}finally{r=B}return P}disconnect(){this.dispose()}dispose(){if(this.last!==null){let d=this.first;for(;d!==void 0;)d.notifier.unsubscribe(this,d.propertyName),d=d.next;this.last=null,this.needsRefresh=this.needsQueue=this.isAsync}}watch(d,y){let B=this.last,P=a(d),L=B===null?this.first:{};if(L.propertySource=d,L.propertyName=y,L.notifier=P,P.subscribe(this,y),B!==null){if(!this.needsRefresh){let Ge;r=void 0,Ge=B.propertySource[B.propertyName],r=this,d===Ge&&(this.needsRefresh=!0)}B.next=L}this.last=L}handleChange(){this.needsQueue?(this.needsQueue=!1,t(this)):this.isAsync||this.call()}call(){this.last!==null&&(this.needsQueue=this.isAsync,this.notify(this))}*records(){let d=this.first;for(;d!==void 0;)yield d,d=d.next}}return ue(u),Object.freeze({setArrayObserverFactory(h){n=h},getNotifier:a,track(h,d){r&&r.watch(h,d)},trackVolatile(){r&&(r.needsRefresh=!0)},notify(h,d){a(h).notify(d)},defineProperty(h,d){ae(d)&&(d=new c(d)),i(h).push(d),Reflect.defineProperty(h,d.name,{enumerable:!0,get(){return d.getValue(this)},set(y){d.setValue(this,y)}})},getAccessors:i,binding(h,d,y=this.isVolatileBinding(h)){return new u(h,d,y)},isVolatileBinding(h){return e.test(h.toString())}})})();function N(t,e){k.defineProperty(t,e)}var In=(()=>{let t=null;return{get(){return t},set(e){t=e}}})(),qe=Object.freeze({default:{index:0,length:0,get event(){return qe.getEvent()},eventDetail(){return this.event.detail},eventTarget(){return this.event.target}},getEvent(){return In.get()},setEvent(t){In.set(t)}});var Rr=class extends et{createObserver(e){return k.binding(this.evaluate,e,this.isVolatile)}};function Mo(t,e,o=k.isVolatileBinding(t)){return new Rr(t,e,o)}var H=Object.freeze({none:0,attribute:1,booleanAttribute:2,property:3,content:4,tokenList:5,event:6});var tc=/^[\u0000-\u0020\u007F]+|[\u0000-\u0020\u007F]+$/g,oc=/[\u0000-\u0020\u007F]+/g,rc=/^(?:javascript|vbscript|data):/;function _r(t){return t.replace(tc,"")}function nc(t){try{return decodeURIComponent(t)}catch{return t}}function ac(t){let e=_r(t);for(let o=0;o<3;++o){let r=nc(e);if(r===e)break;e=_r(r)}return e=e.replace(oc,"").toLowerCase(),rc.test(e)}function ic(t){let e=_r(t);return ac(e)?"":e}function Ue(t,e,o,r){return(n,a,i,...c)=>{i!=null&&(i=ic(`${i}`)),r(n,a,i,...c)}}function g(t,e,o,r){throw X.error(_.blockedByDOMPolicy,{aspectName:o,tagName:t??"text"})}var sc={"a.href":Ue,"area.href":Ue,"embed.src":g,"form.action":Ue,"frame.src":Ue,"iframe.src":Ue,"iframe.srcdoc":g,"link.href":g,"object.data":g,"script.src":g,"script.text":g},lc={"button.formaction":Ue,"input.formaction":Ue,"object.codebase":g},cc={"button.formAction":Ue,"input.formAction":Ue,"object.codeBase":g,"script.innerText":g,"script.textContent":g,"style.innerText":g,"style.textContent":g};function dc(t,e,o){var r;let n=e===H.attribute?lc:e===H.property?cc:void 0;if(n){let a=`${t}.${o}`;return(r=n[a])!==null&&r!==void 0?r:sc[a]}}var uc={onabort:g,onauxclick:g,onbeforeinput:g,onbeforematch:g,onblur:g,oncancel:g,oncanplay:g,oncanplaythrough:g,onchange:g,onclick:g,onclose:g,oncontextlost:g,oncontextmenu:g,oncontextrestored:g,oncopy:g,oncuechange:g,oncut:g,ondblclick:g,ondrag:g,ondragend:g,ondragenter:g,ondragleave:g,ondragover:g,ondragstart:g,ondrop:g,ondurationchange:g,onemptied:g,onended:g,onerror:g,onfocus:g,onformdata:g,oninput:g,oninvalid:g,onkeydown:g,onkeypress:g,onkeyup:g,onload:g,onloadeddata:g,onloadedmetadata:g,onloadstart:g,onmousedown:g,onmouseenter:g,onmouseleave:g,onmousemove:g,onmouseout:g,onmouseover:g,onmouseup:g,onpaste:g,onpause:g,onplay:g,onplaying:g,onprogress:g,onratechange:g,onreset:g,onresize:g,onscroll:g,onsecuritypolicyviolation:g,onseeked:g,onseeking:g,onselect:g,onslotchange:g,onstalled:g,onsubmit:g,onsuspend:g,ontimeupdate:g,ontoggle:g,onvolumechange:g,onwaiting:g,onwebkitanimationend:g,onwebkitanimationiteration:g,onwebkitanimationstart:g,onwebkittransitionend:g,onwheel:g};function pc(t,e){if(t===H.property&&e==="innerHTML")return g;if(t===H.attribute||t===H.property||t===H.event)return uc[e]}function zn(t,e,o,r){var n;let a=(n=dc((t??"").toLowerCase(),e,o))!==null&&n!==void 0?n:pc(e,o);return a?a(t,e,o,r):r}var On=t=>t,hc=globalThis.trustedTypes?globalThis.trustedTypes.createPolicy("fast-html",{createHTML:On}):{createHTML:On},En=Object.freeze({createHTML(t){return hc.createHTML(t)},protect:zn}),Vr=En,Ke=Object.freeze({get policy(){return Vr},setPolicy(t){if(Vr!==En)throw X.error(_.onlySetDOMPolicyOnce);Vr=t},setAttribute(t,e,o){o==null?t.removeAttribute(e):t.setAttribute(e,o)},setBooleanAttribute(t,e,o){o?t.setAttribute(e,""):t.removeAttribute(e)}});var jr="boolean",Dn="reflect",At=Object.freeze({locate:Eo()}),Mn={toView(t){return t?"":null},fromView(t){return!!t}};function Ln(t){if(t==null)return null;let e=t*1;return isNaN(e)?null:e}var pe={toView(t){let e=Ln(t);return e&&e.toString()},fromView:Ln},to=class t{constructor(e,o,r=o.toLowerCase(),n=Dn,a){this.guards=new Set,this.Owner=e,this.name=o,this.attribute=r,this.mode=n,this.converter=a,this.fieldName=`_${o}`,this.callbackName=`${o}Changed`,this.hasCallback=this.callbackName in e.prototype,n===jr&&a===void 0&&(this.converter=Mn)}setValue(e,o){let r=e[this.fieldName],n=this.converter;n!==void 0&&(o=n.fromView(o)),r!==o&&(e[this.fieldName]=o,this.tryReflectToAttribute(e),this.hasCallback&&e[this.callbackName](r,o),e.$fastController.notify(this.name))}getValue(e){return k.track(e,this.name),e[this.fieldName]}onAttributeChangedCallback(e,o){this.guards.has(e)||(this.guards.add(e),this.mode===jr?this.setValue(e,o!==null):this.setValue(e,o),this.guards.delete(e))}tryReflectToAttribute(e){let o=this.mode,r=this.guards;r.has(e)||o==="fromView"||C.enqueue(()=>{r.add(e);let n=e[this.fieldName];switch(o){case Dn:{let a=this.converter;Ke.setAttribute(e,this.attribute,a!==void 0?a.toView(n):n);break}case jr:Ke.setBooleanAttribute(e,this.attribute,n);break}r.delete(e)})}static collect(e,...o){let r=[];o.push(At.locate(e));for(let n=0,a=o.length;n<a;++n){let i=o[n];if(i!==void 0)for(let c=0,u=i.length;c<u;++c){let h=i[c];ae(h)?r.push(new t(e,h)):r.push(new t(e,h.property,h.attribute,h.mode,h.converter))}}return r}};function p(t,e){let o;function r(n,a){arguments.length>1&&(o.property=a),At.locate(n.constructor).push(o)}if(arguments.length>1){o={},r(t,e);return}return o=t===void 0?{}:t,r}var Wr;function Rn(t){return t.reduce((e,o)=>(o instanceof he?e.push(...Rn(o.styles)):e.push(o),e),[])}var he=class t{get strategy(){return this._strategy===null&&(Wr||t.setDefaultStrategy(t.supportsAdoptedStyleSheets?gc():mc()),this.withStrategy(Wr)),this._strategy}constructor(e){this.styles=e,this.targets=new WeakSet,this._strategy=null}addStylesTo(e){this.strategy.addStylesTo(e),this.targets.add(e)}removeStylesFrom(e){this.strategy.removeStylesFrom(e),this.targets.delete(e)}isAttachedTo(e){return this.targets.has(e)}withStrategy(e){return this._strategy=new e(Rn(this.styles)),this}static setDefaultStrategy(e){Wr=e}static normalize(e){return e===void 0?void 0:Array.isArray(e)?new t(e):e instanceof t?e:new t([e])}};he.supportsAdoptedStyleSheets=Array.isArray(document.adoptedStyleSheets)&&"replace"in CSSStyleSheet.prototype;function gc(){let t=new Map;return class{constructor(o){this.sheets=o.map(r=>{if(r instanceof CSSStyleSheet)return r;let n=t.get(r);return n===void 0&&(n=new CSSStyleSheet,n.replaceSync(r),t.set(r,n)),n})}addStylesTo(o){let r=o;r.adoptedStyleSheets=[...r.adoptedStyleSheets,...this.sheets]}removeStylesFrom(o){let r=o;r.adoptedStyleSheets=r.adoptedStyleSheets.filter(n=>this.sheets.indexOf(n)===-1)}}}var fc=0;function mc(){return class{constructor(e){this.styles=e,this.styleClass=`fast-${++fc}`}addStylesTo(e){let o=e===document?document.body:e;for(let r=0;r<this.styles.length;r++){let n=document.createElement("style");n.innerHTML=this.styles[r],n.className=this.styleClass,o.append(n)}}removeStylesFrom(e){let o=e===document?document.body:e,r=o.querySelectorAll(`.${this.styleClass}`);for(let n=0,a=r.length;n<a;++n)o.removeChild(r[n])}}}var Gr={define(t,e,o,r,n){r.define(t,e,o)}};var bc={},_n=new WeakMap,Xr=Ft(),Ro=new WeakMap,Vn=new WeakMap,Ht=Object.freeze({register(t){if(!Xr.register(t))return!1;let e=Wn(t.registry);return Object.prototype.hasOwnProperty.call(e,t.name)||k.defineProperty(e,t.name),e[t.name]=t.type,!0},getByType:Xr.getByType,getForInstance:Xr.getForInstance,whenRegistered:vc});function Wn(t=customElements){if(t===customElements)return bc;let e=_n.get(t);return e||(e={},_n.set(t,e)),e}function jn(t){return t===void 0?void 0:Ht.getByType(t)}function vc(t,e=customElements){let o=Wn(e);Object.prototype.hasOwnProperty.call(o,t)||k.defineProperty(o,t);let r=jn(o[t]);return r!==void 0?Promise.resolve(r):new Promise(n=>{let a=k.getNotifier(o),i={handleChange:()=>{let c=jn(o[t]);c!==void 0&&(a.unsubscribe(i,t),n(c))}};a.subscribe(i,t)})}function Gn(t,e){if(Vn.has(e))return!1;let o=Ro.get(t),r=o===void 0;o===void 0&&(o=new Set,Ro.set(t,o));let n=new WeakRef(e);return o.add(n),Vn.set(e,n),r}function Xn(t,e){let o=Ro.get(t);if(o!==void 0){Ro.delete(t);for(let r of o){let n=r.deref();n!==void 0&&e(n)}}}var qn={mode:"open"},Un={},Kn=new Set,Vo=new WeakMap,_o=new WeakMap,vt=new WeakMap,Yn=new WeakMap,yc=new WeakMap;function kc(t){return Ee(t)}function xc(t){return typeof t?.then=="function"}function Jn(t,e){if(_o.delete(t),t.template===void 0&&e!==void 0&&(t.template=e),t.template!==void 0)return vt.delete(t),Vo.delete(t),t.template}function qr(t,e=t.registry,o){if(!o?.length)return;let r=t,n=Yn.get(r);if(!n?.has(e)){n===void 0&&(n=new WeakSet,Yn.set(r,n)),n.add(e);for(let a of o)a(t)}}function jo(t){var e;return(e=yc.get(t))!==null&&e!==void 0?e:null}function Ur(t){if(t.template!==void 0)return vt.delete(t),t.template;let e=_o.get(t);if(e)return e;let o=Vo.get(t);if(!o)return;vt.delete(t);let r;try{r=o(t)}catch(n){throw vt.set(t,n),n}if(xc(r)){let n=Promise.resolve(r).then(a=>Jn(t,a)).catch(a=>{throw _o.delete(t),vt.set(t,a),a});return _o.set(t,n),n}return Jn(t,r)}function Sc(t,e){let o=t;if(e===void 0){vt.delete(o);return}vt.set(o,e)}var Ne=class t{get isDefined(){return this.platformDefined}constructor(e,o=e.definition){var r;this.platformDefined=!1,ae(o)&&(o={name:o}),this.type=e,this.name=o.name,this.registry=(r=o.registry)!==null&&r!==void 0?r:customElements,kc(o.template)?Vo.set(this,o.template):this.template=o.template;let n=e.prototype,a=to.collect(e,o.attributes),i=new Array(a.length),c={},u={};for(let h=0,d=a.length;h<d;++h){let y=a[h];i[h]=y.attribute,c[y.name]=y,u[y.attribute]=y,k.defineProperty(n,y)}Reflect.defineProperty(e,"observedAttributes",{value:i,enumerable:!0}),this.attributes=a,this.propertyLookup=c,this.attributeLookup=u,this.shadowOptions=o.shadowOptions===void 0?qn:o.shadowOptions===null?void 0:Object.assign(Object.assign({},qn),o.shadowOptions),this.elementOptions=o.elementOptions===void 0?Un:Object.assign(Object.assign({},Un),o.elementOptions),this.styles=he.normalize(o.styles),this.schema=o.schema,Ht.register(this)}define(e=this.registry,o){let r=this.type;if(!e.get(this.name)){if(qr(this,e,o),this.template===void 0&&Vo.has(this))return Promise.resolve().then(()=>Ur(this)).then(a=>{if(a!==void 0&&!e.get(this.name)){let i=this.platformDefined;this.platformDefined=!0,Gr.define(this.name,r,this.elementOptions,e,i)}}).catch(a=>{Sc(this,a),k.notify(this,"template")}),this;let n=this.platformDefined;this.platformDefined=!0,Gr.define(this.name,r,this.elementOptions,e,n)}return this}static compose(e,o){let r=Kn.has(e)||Ht.getByType(e)?new t(class extends e{},o):new t(e,o);return Promise.resolve(r)}static registerBaseType(e){Kn.add(e)}};Ne.getByType=Ht.getByType;Ne.getForInstance=Ht.getForInstance;k.defineProperty(Ne.prototype,"template");var Bc={bubbles:!0,composed:!0,cancelable:!0},Kr="isConnected",ea=new WeakMap,Yr=Symbol("fast-late-attribute-observer");function Wo(t){var e,o;return(o=(e=t.shadowRoot)!==null&&e!==void 0?e:ea.get(t))!==null&&o!==void 0?o:null}var Qn,ge;(function(t){t[t.connecting=0]="connecting",t[t.connected=1]="connected",t[t.disconnecting=2]="disconnecting",t[t.disconnected=3]="disconnected"})(ge||(ge={}));var ot=class t{get isConnected(){return k.track(this,Kr),this.stage===ge.connected}get context(){var e,o;return(o=(e=this.view)===null||e===void 0?void 0:e.context)!==null&&o!==void 0?o:qe.default}get isBound(){var e,o;return(o=(e=this.view)===null||e===void 0?void 0:e.isBound)!==null&&o!==void 0?o:!1}get sourceLifetime(){var e;return(e=this.view)===null||e===void 0?void 0:e.sourceLifetime}get template(){var e;if(this._template===null){let o=this.definition;this.source.resolveTemplate?this._template=this.source.resolveTemplate():o.template&&(this._template=(e=o.template)!==null&&e!==void 0?e:null)}return this._template}set template(e){this._template!==e&&(this._template=e,this.needsInitialization||this.renderTemplate(e))}get shadowOptions(){return this._shadowRootOptions}set shadowOptions(e){if(this._shadowRootOptions===void 0&&e!==void 0){this._shadowRootOptions=e;let o=this.source.shadowRoot;o?this.hasExistingShadowRoot=!0:(o=this.source.attachShadow(e),e.mode==="closed"&&ea.set(this.source,o))}}get mainStyles(){var e;if(this._mainStyles===null){let o=this.definition;this.source.resolveStyles?this._mainStyles=this.source.resolveStyles():o.styles&&(this._mainStyles=(e=o.styles)!==null&&e!==void 0?e:null)}return this._mainStyles}set mainStyles(e){this._mainStyles!==e&&(this._mainStyles!==null&&this.removeStyles(this._mainStyles),this._mainStyles=e,this.needsInitialization||this.addStyles(e))}constructor(e,o){this.boundObservables=null,this.needsInitialization=!0,this.hasExistingShadowRoot=!1,this.isPrerendered=new Promise(a=>{this._resolvePrerendered=a}),this.isHydrated=new Promise(a=>{this._resolveHydrated=a}),this._template=null,this.stage=ge.disconnected,this.guardBehaviorConnection=!1,this.behaviors=null,this.behaviorsConnected=!1,this._mainStyles=null,this.$fastController=this,this.view=null,this._notifier=new Tt(e),this.source=e,this.definition=o,this.shadowOptions=o.shadowOptions;let r=Reflect.getPrototypeOf(e),n=r===null?[]:k.getAccessors(r);if(n.length>0){let a=this.boundObservables=Object.create(null);for(let i=0,c=n.length;i<c;++i){let u=n[i].name,h=e[u];h!==void 0&&(delete e[u],a[u]=h)}Object.keys(a).length===0&&(this.boundObservables=null)}this.captureBoundObservables()}get subject(){return this._notifier.subject}notify(e){this._notifier.notify(e)}subscribe(e,o){this._notifier.subscribe(e,o)}unsubscribe(e,o){this._notifier.unsubscribe(e,o)}onUnbind(e){var o;(o=this.view)===null||o===void 0||o.onUnbind(e)}addBehavior(e){var o,r;let n=(o=this.behaviors)!==null&&o!==void 0?o:this.behaviors=new Map,a=(r=n.get(e))!==null&&r!==void 0?r:0;a===0?(n.set(e,1),e.addedCallback&&e.addedCallback(this),e.connectedCallback&&!this.guardBehaviorConnection&&(this.stage===ge.connected||this.stage===ge.connecting)&&e.connectedCallback(this)):n.set(e,a+1)}removeBehavior(e,o=!1){let r=this.behaviors;if(r===null)return;let n=r.get(e);n!==void 0&&(n===1||o?(r.delete(e),e.disconnectedCallback&&this.stage!==ge.disconnected&&e.disconnectedCallback(this),e.removedCallback&&e.removedCallback(this)):r.set(e,n-1))}addStyles(e){var o;if(!e)return;let r=this.source;e instanceof HTMLElement?((o=Wo(r))!==null&&o!==void 0?o:this.source).append(e):e.isAttachedTo(r)||e.addStylesTo(r)}removeStyles(e){var o;if(!e)return;let r=this.source;e instanceof HTMLElement?((o=Wo(r))!==null&&o!==void 0?o:r).removeChild(e):e.isAttachedTo(r)&&e.removeStylesFrom(r)}connect(){this.stage===ge.disconnected&&(this.stage=ge.connecting,this.captureBoundObservables(),this.syncLateAttributes(),this.observeLateAttributes(),this.bindObservables(),this.connectBehaviors(),this.needsInitialization?(this.renderTemplate(this.template),this.addStyles(this.mainStyles),this.needsInitialization=!1):this.view!==null&&this.view.bind(this.source),this.stage=ge.connected,k.notify(this,Kr))}bindObservables(){if(this.boundObservables!==null){let e=this.source,o=this.boundObservables,r=Object.keys(o);for(let n=0,a=r.length;n<a;++n){let i=r[n];e[i]=o[i]}this.boundObservables=null}}captureBoundObservables(){let e=this.source,o=Object.getOwnPropertyNames(e),r=a=>{let i=Reflect.getPrototypeOf(e);for(;i!==null;){let c=Reflect.getOwnPropertyDescriptor(i,a);if(c?.get||c?.set)return!0;i=Reflect.getPrototypeOf(i)}return!1},n=this.boundObservables;for(let a=0,i=o.length;a<i;++a){let u=o[a];if(!r(u))continue;let h=e[u];if(h===void 0){delete e[u];continue}delete e[u],(n??(n=this.boundObservables=Object.create(null)))[u]=h}}syncLateAttributes(){let e=jo(this.definition);if(e!==null)for(let o of Object.keys(e))this.source.hasAttribute(o)&&this.onAttributeChangedCallback(o,null,this.source.getAttribute(o))}observeLateAttributes(){let e=jo(this.definition);if(e===null)return;let o=this.source;o[Yr]===void 0&&(o[Yr]=new MutationObserver(r=>{let n=o.$fastController,a=jo(n.definition);if(a!==null)for(let i=0,c=r.length;i<c;++i){let u=r[i].attributeName;u===null||a[u]===void 0||n.onAttributeChangedCallback(u,null,o.getAttribute(u))}}),o[Yr].observe(o,{attributes:!0,attributeFilter:Object.keys(e)}))}connectBehaviors(){if(this.behaviorsConnected===!1){let e=this.behaviors;if(e!==null){this.guardBehaviorConnection=!0;for(let o of e.keys())o.connectedCallback&&o.connectedCallback(this);this.guardBehaviorConnection=!1}this.behaviorsConnected=!0}}disconnectBehaviors(){if(this.behaviorsConnected===!0){let e=this.behaviors;if(e!==null)for(let o of e.keys())o.disconnectedCallback&&o.disconnectedCallback(this);this.behaviorsConnected=!1}}disconnect(){this.stage===ge.connected&&(this.stage=ge.disconnecting,k.notify(this,Kr),this.view!==null&&this.view.unbind(),this.disconnectBehaviors(),this.stage=ge.disconnected)}onAttributeChangedCallback(e,o,r){let n=this.definition.attributeLookup[e];n!==void 0&&n.onAttributeChangedCallback(this.source,r)}emit(e,o,r){return this.stage===ge.connected?this.source.dispatchEvent(new CustomEvent(e,Object.assign(Object.assign({detail:o},Bc),r))):!1}renderTemplate(e){var o;let r=this.source,n=(o=Wo(r))!==null&&o!==void 0?o:r;if(this.view!==null)this.view.dispose(),this.view=null;else if((!this.needsInitialization||this.hasExistingShadowRoot)&&(!this.hasExistingShadowRoot||!this.needsInitialization))for(let a=n.firstChild;a!==null;a=n.firstChild)n.removeChild(a);if(e){let a=this.hasExistingShadowRoot&&this.needsInitialization,i=!1;a&&t.hydrationHook&&(i=t.hydrationHook(this,e,r,n)),i||this.renderClientSide(e,r,n),this._resolvePrerendered(a),this._resolveHydrated(i)}else this.needsInitialization&&(this._resolvePrerendered(!1),this._resolveHydrated(!1))}renderClientSide(e,o,r){if(this.hasExistingShadowRoot){for(let n=r.firstChild;n!==null;n=r.firstChild)r.removeChild(n);this.hasExistingShadowRoot=!1}this.view=e.render(o,r,o),this.view.sourceLifetime=tt.coupled}static forCustomElement(e,o=!1){let r=e.$fastController;if(r!==void 0&&!o)return r;let n=Ne.getForInstance(e);if(n===void 0)throw X.error(_.missingElementDefinition);if(n.template===void 0&&Gn(n,e)){let a=k.getNotifier(n),i={handleChange:()=>{a.unsubscribe(i,"template"),Xn(n,c=>{let u=c;t.forCustomElement(u,!0),u.isConnected&&u.$fastController.connect()})}};a.subscribe(i,"template")}return e.$fastController=new Qn(e,n)}static setStrategy(e){Qn=e}static installHydrationHook(e){t.hydrationHook=e}};ot.hydrationHook=null;ue(ot);ot.setStrategy(ot);function Go(t){var e;return"adoptedStyleSheets"in t?t:(e=Wo(t))!==null&&e!==void 0?e:t.getRootNode()}var Xo=class t{constructor(e){let o=t.styleSheetCache;this.sheets=e.map(r=>{if(r instanceof CSSStyleSheet)return r;let n=o.get(r);return n===void 0&&(n=new CSSStyleSheet,n.replaceSync(r),o.set(r,n)),n})}addStylesTo(e){ta(Go(e),this.sheets)}removeStylesFrom(e){oa(Go(e),this.sheets)}};Xo.styleSheetCache=new Map;var $c=0,Nc=()=>`fast-${++$c}`;function Zn(t){return t===document?document.body:t}var Jr=class{constructor(e){this.styles=e,this.styleClass=Nc()}addStylesTo(e){e=Zn(Go(e));let o=this.styles,r=this.styleClass;for(let n=0;n<o.length;n++){let a=document.createElement("style");a.innerHTML=o[n],a.className=r,e.append(a)}}removeStylesFrom(e){e=Zn(Go(e));let o=e.querySelectorAll(`.${this.styleClass}`);for(let r=0,n=o.length;r<n;++r)e.removeChild(o[r])}},ta=(t,e)=>{t.adoptedStyleSheets=[...t.adoptedStyleSheets,...e]},oa=(t,e)=>{t.adoptedStyleSheets=t.adoptedStyleSheets.filter(o=>e.indexOf(o)===-1)};if(he.supportsAdoptedStyleSheets){try{document.adoptedStyleSheets.push(),document.adoptedStyleSheets.splice(),ta=(t,e)=>{t.adoptedStyleSheets.push(...e)},oa=(t,e)=>{for(let o of e){let r=t.adoptedStyleSheets.indexOf(o);r!==-1&&t.adoptedStyleSheets.splice(r,1)}}}catch{}he.setDefaultStrategy(Xo)}else he.setDefaultStrategy(Jr);function ra(t){let e=class extends t{constructor(){super(),ot.forCustomElement(this)}$emit(o,r,n){return this.$fastController.emit(o,r,n)}connectedCallback(){this.$fastController.connect()}disconnectedCallback(){this.$fastController.disconnect()}attributeChangedCallback(o,r,n){this.$fastController.onAttributeChangedCallback(o,r,n)}};return Ne.registerBaseType(e),e}function wc(t){return typeof t?.then=="function"}function Pc(t,e,o){return Array.isArray(e)&&(o=e,e=void 0),(Ee(t)?Ne.compose(t,e):Ne.compose(this,t)).then(n=>{qr(n,n.registry,o);let a=Ur(n);return wc(a)?a.then(()=>n.define().type):n.define().type})}function Fc(t){return ra(t)}var z=Object.assign(ra(HTMLElement),{from:Fc,define:Pc});function Le(t,e,o){return Object.assign({},o,{get(){return k.trackVolatile(),o.get.apply(this)}})}var Qr=Ft(),Zr=Object.freeze({getForInstance:Qr.getForInstance,getByType:Qr.getByType,define(t){return Qr.register({type:t}),t}});function na(t,e){let o=[],r="";for(let n=0,a=t.length-1;n<a;++n){r+=t[n];let i=e[n];Zr.getForInstance(i)!==void 0&&(i=i.createCSS()),i instanceof he||i instanceof CSSStyleSheet?(r.trim()!==""&&(o.push(r),r=""),o.push(i)):r+=i}return r+=t[t.length-1],r.trim()!==""&&o.push(r),o}var m=((t,...e)=>new he(na(t,e))),qo=class{constructor(e){this.value=e.length===0?"":e.length===1?e[0]:new he(e)}createCSS(){return this.value}};Zr.define(qo);m.partial=(t,...e)=>new qo(na(t,e));var en=`fast-${Math.random().toString(36).substring(2,8)}`,Uo=`${en}{`,oo=`}${en}`,Cc=oo.length,Tc=0,ro=()=>`${en}-${++Tc}`,Ko=Object.freeze({interpolation:t=>`${Uo}${t}${oo}`,attribute:t=>`${ro()}="${Uo}${t}${oo}"`,comment:t=>`<!--${Uo}${t}${oo}-->`}),no=Object.freeze({parse(t,e){let o=t.split(Uo);if(o.length===1)return null;let r=[];for(let n=0,a=o.length;n<a;++n){let i=o[n],c=i.indexOf(oo),u;if(c===-1)u=i;else{let h=i.substring(0,c);r.push(e[h]),u=i.substring(c+Cc)}u!==""&&r.push(u)}return r}});var tn=Ft(),ie=Object.freeze({getForInstance:tn.getForInstance,getByType:tn.getByType,define(t,e){return e=e||{},e.type=t,tn.register(e),t},assignAspect(t,e){if(!e){t.aspectType=H.content;return}switch(t.sourceAspect=e,e[0]){case":":t.targetAspect=e.substring(1),t.aspectType=t.targetAspect==="classList"?H.tokenList:H.property;break;case"?":t.targetAspect=e.substring(1),t.aspectType=H.booleanAttribute;break;case"@":t.targetAspect=e.substring(1),t.aspectType=H.event;break;default:t.targetAspect=e,t.aspectType=H.attribute;break}}});var yt=class{constructor(e){this.options=e}createHTML(e){return Ko.attribute(e(this))}createBehavior(){return this}};ue(yt);var Ac=t=>t.nodeType===1,on=t=>t?e=>e.nodeType===1&&e.matches(t):Ac,ao=class extends yt{get id(){return this._id}set id(e){this._id=e,this._controllerProperty=`${e}-c`}bind(e){let o=e.targets[this.targetNodeId];o[this._controllerProperty]=e,this.updateTarget(e.source,this.computeNodes(o)),this.observe(o),e.onUnbind(this)}unbind(e){let o=e.targets[this.targetNodeId];this.updateTarget(e.source,An),this.disconnect(o),o[this._controllerProperty]=null}getSource(e){return e[this._controllerProperty].source}updateTarget(e,o){e[this.options.property]=o}computeNodes(e){let o=this.getNodes(e);return"filter"in this.options&&(o=o.filter(this.options.filter)),o}};var Hc=Symbol(),sa=new WeakMap;function Ic(t){let e=Object.freeze(Object.assign(Object.assign({},t),{[Hc]:!0}));return sa.set(e,e),e}function aa(t){return t.nodeType===Node.COMMENT_NODE}function ia(t){let e=t.getAttribute("data-fe");if(e===null)return null;let o=e.trim();if(!/^\d+$/.test(o))throw X.error(_.invalidHydrationAttributeMarker,{value:e});let r=parseInt(o,10);if(r<1)throw X.error(_.invalidHydrationAttributeMarker,{value:e});return r}var It=Ic({attributeMarkerName:"data-fe",contentBindingStartMarker(){return"fe:b"},contentBindingEndMarker(){return"fe:/b"},repeatStartMarker(){return"fe:r"},repeatEndMarker(){return"fe:/r"},elementBoundaryStartMarker(){return"fe:e"},elementBoundaryEndMarker(){return"fe:/e"},parseAttributeBindingCount:ia,resolveAttributeBindings(t,e,o){let r=ia(t);return r!==null?{factoryIndices:Array.from({length:r},(a,i)=>e+i),nextFactoryPointer:e+r,cleanup:()=>t.removeAttribute("data-fe")}:null},resolveContentBinding(t,e,o){return t==="fe:b"?{factoryIndices:[e],nextFactoryPointer:e+1}:null},isContentBindingStartMarker(t){return t==="fe:b"},isContentBindingEndMarker(t){return t==="fe:/b"},isRepeatViewStartMarker(t){return t==="fe:r"},isRepeatViewEndMarker(t){return t==="fe:/r"},isElementBoundaryStartMarker(t){return aa(t)&&t.data==="fe:e"},isElementBoundaryEndMarker(t){return aa(t)&&t.data==="fe:/e"}}),zc=sa.get(It);function la(){return zc}var io=Symbol.for("fe-hydration");function Yo(t){return t[io]===io}var ca="unknown",da="content following `<!--fe:b-->` content binding marker",ua="matching `<!--fe:/b-->` content binding close marker",pa="matching `<!--fe:/e-->` element boundary close marker";function ha(t,e){let o=e?`: ${e}`:"";return`Hydration mismatch in <${t}>${o}. Install hydrationDebugger() from "@microsoft/fast-element/hydration.js" and pass it as enableHydration({ debugger: hydrationDebugger() }) for an "Expected / Received" report including the SSR HTML snippet.`}function rn(t){return`no more attribute bindings (template defines ${t})`}function ga(t){return`no more content bindings (template defines ${t})`}function fa(t,e){let o=(t??ca).toLowerCase();return ha(o,e)}var Oc={formatBindingMismatch(t,e,o,r){return{message:fa(r,void 0)}},formatStructuralError(t,e,o){return{message:fa(e,o)}}},Ec=Oc;function Jo(){return Ec}function Qo(t){var e;return t?(e=t.getRootNode().host)===null||e===void 0?void 0:e.nodeName:void 0}var nn,an,pp=(nn=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(customElements),"define"))===null||nn===void 0?void 0:nn.value,hp=(an=Object.getOwnPropertyDescriptor(Array.prototype,Symbol.iterator))===null||an===void 0?void 0:an.value,Dc=new WeakMap;function ma(t){return Dc.get(Object.getPrototypeOf(t))===!0}function Zo(t){return t.nodeType===8}function Lc(t){return t.nodeType===3}function va(t){return Zo(t)||Lc(t)?t.data.length:t.childNodes.length}var ya=133;function sn(t,e){let o=document.createRange();return o.setStart(t,0),o.setEnd(e,va(e)),o}function ba(t,e,o=t){let r=sn(t,e),n=r.startContainer===t?document.createTreeWalker(r.commonAncestorContainer,ya):null,a=e.contains(o),i=!1;n!==null&&(n.currentNode=o);function c(u){if(n===null||!i&&u&&n.currentNode.contains(e))return null;let h=n.currentNode,d=u?n.nextSibling():n.nextNode();return i||!a||e.contains(d)?(d===e&&(a=!0),d):(n.currentNode=h,null)}return[c,()=>{if(n!==null&&!i&&(r.startContainer!==t||r.endContainer!==e||r.endOffset!==va(e)||n.currentNode!==t&&n.currentNode!==e&&!r.intersectsNode(n.currentNode))){let u=n.currentNode;n=document.createTreeWalker(n.root,n.whatToShow,{acceptNode:h=>r.comparePoint(h,0)===0?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}),n.currentNode=u,i=!0}}]}function ka(t,e){let o=t.parentNode;if(o===null||o!==e.parentNode||t!==e&&!(t.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING)){let[i,c]=ba(t,e);return[i,c,()=>{}]}let r=t,n=null;function a(i=!1){if(n!==null)return n[0](i);if(i&&r===e)return null;let c=r;do if(i){if(c===e)return null;c=c.nextSibling}else{let u=c;for(c=c.firstChild;c===null;){if(u===e)return null;if(c=u.nextSibling,u=u.parentNode,u===o||u===null)break}}while(c!==null&&!(ya&1<<c.nodeType-1));return c!==null&&(r=c),c}return[a,()=>n?.[1](),()=>{n??(n=ba(t,e,r))}]}var so=class extends Error{constructor(e,o,r,n,a){super(e),this.factories=o,this.node=r,this.expected=n,this.received=a}},xa=Element.prototype.removeAttribute,Sa=Element.prototype.getAttribute,Mc=Element.prototype.hasAttribute;function $a(t,e,o){let r=t;for(;r!==null;){let n=Object.getOwnPropertyDescriptor(r,e);if(n!==void 0)return n.value===o;r=Object.getPrototypeOf(r)}return!1}function Ba(t,e){return e?Mc.call(t,"is")||!$a(t,"removeAttribute",xa):t.localName.includes("-")||t.hasAttribute("is")||"attributeChangedCallback"in t||t.removeAttribute!==xa}function zt(t,e,o){let r=Jo().formatStructuralError(t,Qo(t),o);throw new so(r.message,e,t,r.expected,r.received)}function Na(t,e,o){var r;let[n,a,i]=ka(t,e),c={},u={},h=la(),d=h===It;h!==It&&i();let y=Vc(o),B=y,P=t;for(;P!==null;){switch(P.nodeType){case Node.ELEMENT_NODE:{let L=P,Ge=d&&L.localName.includes("-"),Oo=Ge&&ma(L);if((Ge?!$a(L,"getAttribute",Sa):L.getAttribute!==Sa)&&i(),d){let Qt=It.parseAttributeBindingCount(L);if(Qt!==null){Qt>4294967295&&It.resolveAttributeBindings(L,B,y);for(let Zt=0;Zt<Qt;Zt++){let Fn=o[B++];Fn||zt(P,o,rn(o.length)),lo(Fn,P,c)}Ba(L,Oo)&&i(),L.removeAttribute("data-fe"),a()}break}let Xe=h.resolveAttributeBindings(L,B,y);if(Xe!==null){B=Xe.nextFactoryPointer;for(let Qt of Xe.factoryIndices){let Zt=o[Qt];Zt||zt(P,o,rn(o.length)),lo(Zt,P,c)}Ba(L,!1)&&i(),(r=Xe.cleanup)===null||r===void 0||r.call(Xe),a()}break}case 8:{let L=P.data;if(d?L==="fe:e":h.isElementBoundaryStartMarker(P))P.data="",_c(n,o,P,h,d);else{let Ge;if(d){if(L!=="fe:b")break;Ge=B++}else{let Xe=h.resolveContentBinding(L,B,y);if(Xe===null)break;B=Xe.nextFactoryPointer,Ge=Xe.factoryIndices[0]}let Oo=o[Ge];Oo||zt(P,o,ga(o.length)),Rc(P,n,Oo,o,c,u,h,d)}break}}P=n()}return{targets:c,boundaries:u}}function Rc(t,e,o,r,n,a,i,c){let u=e(!0);t.data="",u===null&&zt(t,r,da);let h=u,d=0;for(;u!==null;){if(Zo(u)){if(c?u.data==="fe:b":i.isContentBindingStartMarker(u.data))d++;else if(c?u.data==="fe:/b":i.isContentBindingEndMarker(u.data)){if(d===0)break;d--}}u=e(!0)}u===null&&zt(t,r,ua),u.data="",u!==h&&u.previousSibling!==null&&(a[o.targetNodeId]={first:h,last:u.previousSibling}),lo(o,u,n)}function _c(t,e,o,r,n){let a=0,i=t(!0);for(;i!==null;){if(Zo(i)){if(n?i.data==="fe:e":r.isElementBoundaryStartMarker(i))i.data="",a++;else if((n?i.data==="fe:/e":r.isElementBoundaryEndMarker(i))&&(i.data="",a--===0))return}i=t(!0)}zt(o,e,pa)}function Vc(t){let e=0;for(;e<t.length&&t[e].targetNodeId==="h";)e++;return e}function lo(t,e,o){let r=t.targetNodeId;if(r===void 0)throw new Error("Factory could not be target to the node");o[r]=e}function Ot(t,e){let o=t.parentNode,r=t,n;for(;r!==e;){if(n=r.nextSibling,!n)throw new Error(`Unmatched first/last child inside "${e.getRootNode().host.nodeName}".`);o.removeChild(r),r=n}o.removeChild(e)}var co=class{constructor(){this.index=0,this.length=0}get event(){return qe.getEvent()}get isEven(){return this.index%2===0}get isOdd(){return this.index%2!==0}get isFirst(){return this.index===0}get isInMiddle(){return!this.isFirst&&!this.isLast}get isLast(){return this.index===this.length-1}eventDetail(){return this.event.detail}eventTarget(){return this.event.target}},kt=class extends co{constructor(e,o,r){super(),this.fragment=e,this.factories=o,this.targets=r,this.behaviors=null,this.unbindables=[],this.source=null,this.isBound=!1,this.sourceLifetime=tt.unknown,this._skipAttrUpdates=!1,this.isPrerendered=Promise.resolve(!1),this.isHydrated=Promise.resolve(!1),this.context=this,this.firstChild=e.firstChild,this.lastChild=e.lastChild}appendTo(e){e.appendChild(this.fragment)}insertBefore(e){if(this.fragment.hasChildNodes())e.parentNode.insertBefore(this.fragment,e);else{let o=this.lastChild;if(e.previousSibling===o)return;let r=e.parentNode,n=this.firstChild,a;for(;n!==o;)a=n.nextSibling,r.insertBefore(n,e),n=a;r.insertBefore(o,e)}}remove(){let e=this.fragment,o=this.lastChild,r=this.firstChild,n;for(;r!==o;)n=r.nextSibling,e.appendChild(r),r=n;e.appendChild(o)}dispose(){Ot(this.firstChild,this.lastChild),this.unbind()}onUnbind(e){this.unbindables.push(e)}bind(e,o=this){if(this.source===e&&this.context===o)return;let r=this.behaviors;if(r===null){this.source=e,this.context=o,this.behaviors=r=new Array(this.factories.length);let n=this.factories;for(let a=0,i=n.length;a<i;++a){let c=n[a].createBehavior();c.bind(this),r[a]=c}}else{this.source!==null&&this.evaluateUnbindables(),this.isBound=!1,this.source=e,this.context=o;for(let n=0,a=r.length;n<a;++n)r[n].bind(this)}this.isBound=!0}unbind(){!this.isBound||this.source===null||(this.evaluateUnbindables(),this.source=null,this.context=this,this.isBound=!1)}evaluateUnbindables(){let e=this.unbindables;for(let o=0,r=e.length;o<r;++o)e[o].unbind(this);e.length=0}static disposeContiguousBatch(e){if(e.length!==0){Ot(e[0].firstChild,e[e.length-1].lastChild);for(let o=0,r=e.length;o<r;++o)e[o].unbind()}}};ue(kt);k.defineProperty(kt.prototype,"index");k.defineProperty(kt.prototype,"length");var wa,xt={unhydrated:"unhydrated",hydrating:"hydrating",hydrated:"hydrated"},ln=class extends Error{constructor(e,o,r,n,a,i){super(e),this.factory=o,this.fragment=r,this.templateString=n,this.expected=a,this.received=i}},cn=class extends co{get hydrationStage(){return this._hydrationStage}get targets(){return this._targets}get bindingViewBoundaries(){return this._bindingViewBoundaries}constructor(e,o,r,n){super(),this.firstChild=e,this.lastChild=o,this.sourceTemplate=r,this.hostBindingTarget=n,this[wa]=io,this.context=this,this.source=null,this.isBound=!1,this.sourceLifetime=tt.unknown,this.unbindables=[],this.fragment=null,this.behaviors=null,this._hydrationStage=xt.unhydrated,this._bindingViewBoundaries={},this._targets={},this.factories=r.compile().factories}insertBefore(e){if(this.fragment!==null)if(this.fragment.hasChildNodes())e.parentNode.insertBefore(this.fragment,e);else{let o=this.lastChild;if(e.previousSibling===o)return;let r=e.parentNode,n=this.firstChild,a;for(;n!==o;)a=n.nextSibling,r.insertBefore(n,e),n=a;r.insertBefore(o,e)}}appendTo(e){this.fragment!==null&&e.appendChild(this.fragment)}remove(){let e=this.fragment||(this.fragment=document.createDocumentFragment()),o=this.lastChild,r=this.firstChild,n;for(;r!==o;){if(n=r.nextSibling,!n)throw new Error(`Unmatched first/last child inside "${o.getRootNode().host.nodeName}".`);e.appendChild(r),r=n}e.appendChild(o)}bind(e,o=this){if(this.source===e&&this.context===o)return;this.hydrationStage!==xt.hydrated&&(this._hydrationStage=xt.hydrating);let r=this.behaviors;if(r===null){this.source=e,this.context=o;try{let{targets:a,boundaries:i}=Na(this.firstChild,this.lastChild,this.factories);this._targets=a,this._bindingViewBoundaries=i}catch(a){if(a instanceof so){let i=this.sourceTemplate.html;typeof i!="string"&&(i=i.innerHTML),a.templateString=i}throw a}this.behaviors=r=new Array(this.factories.length);let n=this.factories;for(let a=0,i=n.length;a<i;++a){let c=n[a];if(c.targetNodeId==="h"&&this.hostBindingTarget&&lo(c,this.hostBindingTarget,this._targets),c.targetNodeId in this.targets){let u=c.createBehavior();u.bind(this),r[a]=u}else{let u=this.sourceTemplate.html;typeof u!="string"&&(u=u.innerHTML);let h=sn(this.firstChild,this.lastChild).cloneContents(),d=Jo().formatBindingMismatch(c,this.firstChild,this.lastChild,Qo(this.firstChild));throw new ln(d.message,c,h,u,d.expected,d.received)}}}else{this.source!==null&&this.evaluateUnbindables(),this.isBound=!1,this.source=e,this.context=o;for(let n=0,a=r.length;n<a;++n)r[n].bind(this)}this.isBound=!0,this._hydrationStage=xt.hydrated}unbind(){!this.isBound||this.source===null||(this.evaluateUnbindables(),this.source=null,this.context=this,this.isBound=!1)}dispose(){Ot(this.firstChild,this.lastChild),this.unbind()}onUnbind(e){this.unbindables.push(e)}evaluateUnbindables(){let e=this.unbindables;for(let o=0,r=e.length;o<r;++o)e[o].unbind(this);e.length=0}};wa=io;ue(cn);function jc(t){return t.create!==void 0}function Pa(t,e){if(t.nodeType!==8){t.textContent=e;return}let o=t.$fastText;o!==void 0&&(o.textContent=e),e===""?o?.remove():(o===void 0&&(t.$fastText=o=document.createTextNode(e)),o.parentNode!==t.parentNode&&t.parentNode.insertBefore(o,t))}function Wc(t,e,o,r){if(o==null&&(o=""),jc(o)){Pa(t,"");let n=t.$fastView;if(n===void 0)if(Yo(r)&&Yo(o)&&r.bindingViewBoundaries[this.targetNodeId]!==void 0&&r.hydrationStage!==xt.hydrated){let a=r.bindingViewBoundaries[this.targetNodeId];n=o.hydrate(a.first,a.last)}else n=o.create();else t.$fastTemplate!==o&&(n.isComposed&&(n.remove(),n.unbind()),n=o.create());n.isComposed?n.needsBindOnly&&(n.needsBindOnly=!1,n.bind(r.source,r.context)):(n.isComposed=!0,n.bind(r.source,r.context),n.insertBefore(t),t.$fastView=n,t.$fastTemplate=o)}else{let n=t.$fastView;if(n!==void 0&&n.isComposed&&(n.isComposed=!1,n.remove(),n.needsBindOnly?n.needsBindOnly=!1:n.unbind()),n===void 0&&Yo(r)&&r.hydrationStage!==xt.hydrated){let a=r.bindingViewBoundaries[this.targetNodeId];a!==void 0&&(t.nodeType===8&&a.first===a.last&&a.first.nodeType===3?t.$fastText=a.first:Ot(a.first,a.last),delete r.bindingViewBoundaries[this.targetNodeId])}Pa(t,o)}}function Gc(t,e,o){var r;let n=`${this.id}-t`,a=(r=t[n])!==null&&r!==void 0?r:t[n]={v:0,cv:Object.create(null)},i=a.cv,c=a.v,u=t[e];if(o!=null&&o.length){let h=o.split(/\s+/);for(let d=0,y=h.length;d<y;++d){let B=h[d];B!==""&&(i[B]=c,u.add(B))}}if(a.v=c+1,c!==0){c-=1;for(let h in i)i[h]===c&&u.remove(h)}}var Xc={[H.attribute]:Ke.setAttribute,[H.booleanAttribute]:Ke.setBooleanAttribute,[H.property]:(t,e,o)=>t[e]=o,[H.content]:Wc,[H.tokenList]:Gc,[H.event]:()=>{}},we=class{constructor(e){this.updateTarget=null,this.aspectType=H.content,this.dataBinding=e}createHTML(e){return Ko.interpolation(e(this))}createBehavior(){var e;if(this.updateTarget===null){let o=Xc[this.aspectType],r=(e=this.dataBinding.policy)!==null&&e!==void 0?e:this.policy;if(!o)throw X.error(_.unsupportedBindingBehavior);this.data=`${this.id}-d`,this.updateTarget=r.protect(this.targetTagName,this.aspectType,this.targetAspect,o)}return this}bind(e){var o;let r=e.targets[this.targetNodeId];switch(this.aspectType){case H.event:r[this.data]=e,r.addEventListener(this.targetAspect,this,this.dataBinding.options);break;case H.content:e.onUnbind(this);default:{let n=(o=r[this.data])!==null&&o!==void 0?o:r[this.data]=this.dataBinding.createObserver(this,this);n.target=r,n.controller=e;let a=n.bind(e);if(e._skipAttrUpdates&&(this.aspectType===H.attribute||this.aspectType===H.booleanAttribute))break;this.updateTarget(r,this.targetAspect,a,e);break}}}unbind(e){let r=e.targets[this.targetNodeId].$fastView;r!==void 0&&r.isComposed&&(r.unbind(),r.needsBindOnly=!0)}handleEvent(e){let o=e.currentTarget[this.data];if(o.isBound){qe.setEvent(e);let r=this.dataBinding.evaluate(o.source,o.context);qe.setEvent(null),r!==!0&&e.preventDefault()}}handleChange(e,o){let r=o.controller;if(!r.isBound)return;let n=o.target;this.updateTarget(n,this.targetAspect,o.bind(r),r)}};ie.define(we,{aspected:!0});var Aa=(t,e)=>`${t}.${e}`,Fa={},Me={index:0,node:null};function Ca(t){t.startsWith("fast-")||X.warn(_.hostBindingWithoutHost,{name:t})}var qc=new Proxy(document.createElement("div"),{get(t,e){Ca(e);let o=Reflect.get(t,e);return Ee(o)?o.bind(t):o},set(t,e,o){return Ca(e),Reflect.set(t,e,o)}}),dn=class{constructor(e,o,r){this.fragment=e,this.directives=o,this.policy=r,this.proto=null,this.nodeIds=new Set,this.descriptors={},this.factories=[]}addFactory(e,o,r,n,a){var i,c;this.nodeIds.has(r)||(this.nodeIds.add(r),this.addTargetDescriptor(o,r,n)),e.id=(i=e.id)!==null&&i!==void 0?i:ro(),e.targetNodeId=r,e.targetTagName=a,e.policy=(c=e.policy)!==null&&c!==void 0?c:this.policy,this.factories.push(e)}freeze(){return this.proto=Object.create(null,this.descriptors),this}addTargetDescriptor(e,o,r){let n=this.descriptors;if(o==="r"||o==="h"||n[o])return;if(!n[e]){let i=e.lastIndexOf("."),c=e.substring(0,i),u=parseInt(e.substring(i+1),10);this.addTargetDescriptor(c,e,u)}let a=Fa[o];if(!a){let i=`_${o}`;Fa[o]=a={get(){var c;return(c=this[i])!==null&&c!==void 0?c:this[i]=this[e].childNodes[r]}}}n[o]=a}createView(e){let o=this.fragment.cloneNode(!0),r=Object.create(this.proto);r.r=o,r.h=e??qc;for(let n of this.nodeIds)Reflect.get(r,n);return new kt(o,this.factories,r)}};function Ha(t,e,o,r,n,a=!1){let i=o.attributes,c=t.directives;for(let u=0,h=i.length;u<h;++u){let d=i[u],y=d.value,B=no.parse(y,c),P=null;B===null?a&&(P=new we(Lo(()=>y,t.policy)),ie.assignAspect(P,d.name)):P=er.aggregate(B,t.policy),P!==null&&(o.removeAttributeNode(d),u--,h--,t.addFactory(P,e,r,n,o.tagName))}}function Uc(t,e,o,r,n){let a=no.parse(e.textContent,t.directives);if(a===null)return Me.node=e.nextSibling,Me.index=n+1,Me;let i,c=i=e;for(let u=0,h=a.length;u<h;++u){let d=a[u];if(u!==0&&(n++,r=Aa(o,n),i=c.parentNode.insertBefore(document.createTextNode(""),c.nextSibling)),ae(d))i.textContent=d;else{if(ie.assignAspect(d),d instanceof we){let y=document.createComment("");i.parentNode.replaceChild(y,i),i=y}else i.textContent=" ";t.addFactory(d,o,r,n,null)}c=i}return Me.index=n+1,Me.node=c.nextSibling,Me}function Ia(t,e,o){let r=0,n=e.firstChild;for(;n;){let a=Kc(t,o,n,r);n=a.node,r=a.index}}function Kc(t,e,o,r){let n=Aa(e,r);switch(o.nodeType){case 1:Ha(t,e,o,n,r),Ia(t,o,n);break;case 3:return Uc(t,o,e,n,r);case 8:{let a=no.parse(o.data,t.directives);a!==null&&t.addFactory(er.aggregate(a),e,n,r,null);break}}return Me.index=r+1,Me.node=o.nextSibling,Me}function Yc(t,e){if(!t||t.nodeType!==8&&t.nodeType!==3)return!1;let o=no.parse(t.data,e);return o!==null&&(t.nodeType===8||!ae(o[0]))}var Ta="TEMPLATE",er={compile(t,e,o=Ke.policy){let r;if(ae(t)){r=document.createElement(Ta),r.innerHTML=o.createHTML(t);let i=r.content.firstElementChild;i!==null&&i.tagName===Ta&&(r=i)}else r=t;!r.content.firstChild&&!r.content.lastChild&&r.content.appendChild(document.createComment(""));let n=document.adoptNode(r.content),a=new dn(n,e,o);return Ha(a,"",r,"h",0,!0),(Yc(n.firstChild,e)||n.childNodes.length===1&&Object.keys(e).length>0)&&n.insertBefore(document.createComment(""),n.firstChild),Ia(a,n,"r"),Me.node=null,a.freeze()},setDefaultStrategy(t){this.compile=t},aggregate(t,e=Ke.policy){if(t.length===1)return t[0];let o,r=!1,n,a=t.length,i=t.map(h=>ae(h)?()=>h:(o=h.sourceAspect||o,r=r||h.dataBinding.isVolatile,n=n||h.dataBinding.policy,h.dataBinding.evaluate)),c=(h,d)=>{let y="";for(let B=0;B<a;++B)y+=i[B](h,d);return y},u=new we(Mo(c,n??e,r));return ie.assignAspect(u,o),u}};var uo=class extends yt{bind(e){e.source[this.options]=e.targets[this.targetNodeId]}};ie.define(uo);var V=t=>new uo(t);var Jc=/([ \x09\x0a\x0c\x0d])([^\0-\x1F\x7F-\x9F "'>=/]+)([ \x09\x0a\x0c\x0d]*=[ \x09\x0a\x0c\x0d]*(?:[^ \x09\x0a\x0c\x0d"'`<>=]*|"[^"]*|'[^']*))$/,Qc=Object.create(null),Pe=class{constructor(e,o=Qc){this.html=e,this.factories=o}createHTML(e){let o=this.factories;for(let r in o)e(o[r]);return this.html}};Pe.empty=new Pe("");ie.define(Pe);function Zc(t,e,o,r=ie.getForInstance(t)){if(r.aspected){let n=Jc.exec(e);n!==null&&ie.assignAspect(t,n[2])}return t.createHTML(o)}var po=class t{constructor(e,o={},r){this.policy=r,this.result=null,this.html=e,this.factories=o}compile(){return this.result===null&&(this.result=er.compile(this.html,this.factories,this.policy)),this.result}inline(){return new Pe(ae(this.html)?this.html:this.html.innerHTML,this.factories)}withPolicy(e){if(this.result)throw X.error(_.cannotSetTemplatePolicyAfterCompilation);if(this.policy)throw X.error(_.onlySetTemplatePolicyOnce);return this.policy=e,this}render(e,o,r){let n=this.create(r);return n.bind(e),n.appendTo(o),n}create(e){return this.compile().createView(e)}static create(e,o,r){let n="",a=Object.create(null),i=c=>{var u;let h=(u=c.id)!==null&&u!==void 0?u:c.id=ro();return a[h]=c,h};for(let c=0,u=e.length-1;c<u;++c){let h=e[c],d=o[c],y;if(n+=h,Ee(d))d=new we(Mo(d));else if(d instanceof et)d=new we(d);else if(!(y=ie.getForInstance(d))){let B=d;d=new we(Lo(()=>B))}n+=Zc(d,h,i,y)}return new t(n+e[e.length-1],a,r)}};ue(po);var x=((t,...e)=>{if(Array.isArray(t)&&Array.isArray(t.raw))return po.create(t,e);throw X.error(_.directCallToHTMLTagNotAllowed)});x.partial=t=>new Pe(t);var za="slotchange",ho=class extends ao{observe(e){e.addEventListener(za,this)}disconnect(e){e.removeEventListener(za,this)}getNodes(e){return e.assignedNodes(this.options)}handleEvent(e){let o=e.currentTarget;this.updateTarget(this.getSource(o),this.computeNodes(o))}};ie.define(ho);function Fe(t){return ae(t)&&(t={property:t}),new ho(t)}var ed=":host([hidden]){display:none}";function E(t){return`${ed}:host{display:${t}}`}var G="var(--colorNeutralForeground1)",Oa="var(--colorNeutralForeground1Hover)",Ea="var(--colorNeutralForeground1Pressed)";var St="var(--colorNeutralForeground2)",tr="var(--colorNeutralForeground2Hover)",or="var(--colorNeutralForeground2Pressed)";var un="var(--colorNeutralForeground2BrandHover)",pn="var(--colorNeutralForeground2BrandPressed)";var K="var(--colorNeutralForeground3)",Da="var(--colorNeutralForeground3Hover)",La="var(--colorNeutralForeground3Pressed)";var Et="var(--colorNeutralForeground4)";var fe="var(--colorNeutralForegroundDisabled)";var Ye="var(--colorNeutralForegroundOnBrand)",xe="var(--colorNeutralForegroundInverted)",Ma="var(--colorNeutralForegroundInvertedHover)",Ra="var(--colorNeutralForegroundInvertedPressed)";var _a="var(--colorNeutralForegroundStaticInverted)";var go="var(--colorBrandForeground1)",Va="var(--colorBrandForeground2)";var ja="var(--colorNeutralForeground1Static)";var D="var(--colorNeutralBackground1)",rr="var(--colorNeutralBackground1Hover)",nr="var(--colorNeutralBackground1Pressed)";var Bt="var(--colorNeutralBackground3)";var Wa="var(--colorNeutralBackground4)";var Ga="var(--colorNeutralBackground5)";var ar="var(--colorNeutralBackground6)";var ir="var(--colorNeutralBackgroundInverted)";var Xa="var(--colorSubtleBackground)",qa="var(--colorSubtleBackgroundHover)",Ua="var(--colorSubtleBackgroundPressed)";var Y="var(--colorTransparentBackground)",hn="var(--colorTransparentBackgroundHover)",gn="var(--colorTransparentBackgroundPressed)";var Re="var(--colorNeutralBackgroundDisabled)";var Ka="var(--colorBackgroundOverlay)";var sr="var(--colorBrandBackground)",Ya="var(--colorBrandBackgroundHover)",Ja="var(--colorBrandBackgroundPressed)";var Je="var(--colorCompoundBrandBackground)",$t="var(--colorCompoundBrandBackgroundHover)",Nt="var(--colorCompoundBrandBackgroundPressed)";var Qa="var(--colorBrandBackground2)";var se="var(--colorNeutralStrokeAccessible)",Ce="var(--colorNeutralStrokeAccessibleHover)",Te="var(--colorNeutralStrokeAccessiblePressed)";var Ae="var(--colorNeutralStroke1)",rt="var(--colorNeutralStroke1Hover)",nt="var(--colorNeutralStroke1Pressed)";var Dt="var(--colorNeutralStroke2)",Za="var(--colorNeutralStroke3)";var ei="var(--colorNeutralStrokeOnBrand2)";var lr="var(--colorBrandStroke1)",cr="var(--colorBrandStroke2)";var Se="var(--colorCompoundBrandStroke)",ti="var(--colorCompoundBrandStrokeHover)",dr="var(--colorCompoundBrandStrokePressed)",J="var(--colorNeutralStrokeDisabled)";var j="var(--colorTransparentStroke)",Lt="var(--colorTransparentStrokeInteractive)";var oi="var(--colorStrokeFocus1)",He="var(--colorStrokeFocus2)",ri="var(--colorNeutralShadowAmbient)",ni="var(--colorNeutralShadowKey)";var ai="var(--colorPaletteRedBackground1)";var ur="var(--colorPaletteRedBackground3)";var ii="var(--colorPaletteRedBorder1)",fo="var(--colorPaletteRedBorder2)",si="var(--colorPaletteRedForeground1)";var fn="var(--colorPaletteRedForeground3)";var li="var(--colorPaletteGreenBackground1)";var pr="var(--colorPaletteGreenBackground3)";var ci="var(--colorPaletteGreenBorder2)",di="var(--colorPaletteGreenForeground1)",ui="var(--colorPaletteGreenForeground2)",pi="var(--colorPaletteGreenForeground3)";var hi="var(--colorPaletteDarkOrangeBackground1)";var hr="var(--colorPaletteDarkOrangeBackground3)";var gi="var(--colorPaletteDarkOrangeBorder1)";var fi="var(--colorPaletteDarkOrangeForeground1)";var mn="var(--colorPaletteDarkOrangeForeground3)",mi="var(--colorPaletteYellowBackground1)";var bi="var(--colorPaletteYellowBackground3)";var vi="var(--colorPaletteYellowBorder1)";var gr="var(--colorPaletteYellowForeground2)";var at="var(--borderRadiusNone)",Qe="var(--borderRadiusSmall)",I="var(--borderRadiusMedium)",yi="var(--borderRadiusLarge)",ki="var(--borderRadiusXLarge)";var it="var(--borderRadiusCircular)",w="var(--fontFamilyBase)";var mo="var(--fontSizeBase100)",Q="var(--fontSizeBase200)",Ie="var(--fontSizeBase300)",ze="var(--fontSizeBase400)",fr="var(--fontSizeBase500)",mr="var(--fontSizeBase600)",xi="var(--fontSizeHero700)",Si="var(--fontSizeHero800)",Bi="var(--fontSizeHero900)",$i="var(--fontSizeHero1000)",oe="var(--fontWeightRegular)";var le="var(--fontWeightSemibold)",br="var(--fontWeightBold)",bo="var(--lineHeightBase100)",Z="var(--lineHeightBase200)",Be="var(--lineHeightBase300)",$e="var(--lineHeightBase400)",Ni="var(--lineHeightBase500)",wi="var(--lineHeightBase600)",Pi="var(--lineHeightHero700)",Fi="var(--lineHeightHero800)",Ci="var(--lineHeightHero900)",Ti="var(--lineHeightHero1000)",Mt="var(--shadow2)",vr="var(--shadow4)";var Ai="var(--shadow64)";var T="var(--strokeWidthThin)",ce="var(--strokeWidthThick)",yr="var(--strokeWidthThicker)",Hi="var(--strokeWidthThickest)";var q="var(--spacingHorizontalXXS)",me="var(--spacingHorizontalXS)",de="var(--spacingHorizontalSNudge)",Rt="var(--spacingHorizontalS)",st="var(--spacingHorizontalMNudge)",lt="var(--spacingHorizontalM)",Ii="var(--spacingHorizontalL)";var _e="var(--spacingVerticalXS)",vo="var(--spacingVerticalSNudge)",yo="var(--spacingVerticalS)";var _t="var(--durationUltraFast)",zi="var(--durationFaster)";var ct="var(--durationNormal)",Oi="var(--durationGentle)";var dt="var(--curveAccelerateMid)";var ut="var(--curveDecelerateMid)";var Vt="var(--curveEasyEase)",Ei="var(--curveLinear)";var td=m`
  ${E("inline-flex")}

  :host {
    --icon-spacing: ${de};
    position: relative;
    contain: layout style;
    vertical-align: middle;
    align-items: center;
    box-sizing: border-box;
    justify-content: center;
    text-align: center;
    text-decoration-line: none;
    margin: 0;
    min-height: 32px;
    outline-style: none;
    background-color: ${D};
    color: ${G};
    border: ${T} solid ${Ae};
    padding: 0 ${lt};
    min-width: 96px;
    border-radius: ${I};
    font-size: ${Ie};
    font-family: ${w};
    font-weight: ${le};
    line-height: ${Be};
    transition-duration: ${zi};
    transition-property: background, border, color;
    transition-timing-function: ${Vt};
    cursor: pointer;
    user-select: none;
  }

  .content {
    display: inherit;
  }

  :host(:hover) {
    background-color: ${rr};
    color: ${Oa};
    border-color: ${rt};
  }

  :host(:hover:active) {
    background-color: ${nr};
    border-color: ${nt};
    color: ${Ea};
    outline-style: none;
  }

  :host(:focus-visible) {
    border-color: ${j};
    outline: ${ce} solid ${j};
    box-shadow: ${vr}, 0 0 0 2px ${He};
  }

  @media screen and (prefers-reduced-motion: reduce) {
    :host {
      transition-duration: 0.01ms;
    }
  }

  ::slotted(svg) {
    font-size: 20px;
    height: 20px;
    width: 20px;
    fill: currentColor;
  }

  ::slotted([slot='start']) {
    margin-inline-end: var(--icon-spacing);
  }

  ::slotted([slot='end']),
  [slot='end'] {
    flex-shrink: 0;
    margin-inline-start: var(--icon-spacing);
  }

  :host([icon-only]) {
    min-width: 32px;
    max-width: 32px;
  }

  :host([size='small']) {
    --icon-spacing: ${me};
    min-height: 24px;
    min-width: 64px;
    padding: 0 ${Rt};
    border-radius: ${Qe};
    font-size: ${Q};
    line-height: ${Z};
    font-weight: ${oe};
  }

  :host([size='small'][icon-only]) {
    min-width: 24px;
    max-width: 24px;
  }

  :host([size='large']) {
    min-height: 40px;
    border-radius: ${yi};
    padding: 0 ${Ii};
    font-size: ${ze};
    line-height: ${$e};
  }

  :host([size='large'][icon-only]) {
    min-width: 40px;
    max-width: 40px;
  }

  :host([size='large']) ::slotted(svg) {
    font-size: 24px;
    height: 24px;
    width: 24px;
  }

  :host(:is([shape='circular'], [shape='circular']:focus-visible)) {
    border-radius: ${it};
  }

  :host(:is([shape='square'], [shape='square']:focus-visible)) {
    border-radius: ${at};
  }

  :host([appearance='primary']) {
    background-color: ${sr};
    color: ${Ye};
    border-color: transparent;
  }

  :host([appearance='primary']:hover) {
    background-color: ${Ya};
  }

  :host([appearance='primary']:is(:hover, :hover:active):not(:focus-visible)) {
    border-color: transparent;
  }

  :host([appearance='primary']:is(:hover, :hover:active)) {
    color: ${Ye};
  }

  :host([appearance='primary']:hover:active) {
    background-color: ${Ja};
  }

  :host([appearance='primary']:focus-visible) {
    border-color: ${Ye};
    box-shadow: ${Mt}, 0 0 0 2px ${He};
  }

  :host([appearance='outline']) {
    background-color: ${Y};
  }

  :host([appearance='outline']:hover) {
    background-color: ${hn};
  }

  :host([appearance='outline']:hover:active) {
    background-color: ${gn};
  }

  :host([appearance='subtle']) {
    background-color: ${Xa};
    color: ${St};
    border-color: transparent;
  }

  :host([appearance='subtle']:hover) {
    background-color: ${qa};
    color: ${tr};
    border-color: transparent;
  }

  :host([appearance='subtle']:hover:active) {
    background-color: ${Ua};
    color: ${or};
    border-color: transparent;
  }

  :host([appearance='subtle']:hover) ::slotted(svg) {
    fill: ${un};
  }

  :host([appearance='subtle']:hover:active) ::slotted(svg) {
    fill: ${pn};
  }

  :host([appearance='transparent']) {
    background-color: ${Y};
    color: ${St};
  }

  :host([appearance='transparent']:hover) {
    background-color: ${hn};
    color: ${un};
  }

  :host([appearance='transparent']:hover:active) {
    background-color: ${gn};
    color: ${pn};
  }

  :host(:is([appearance='transparent'], [appearance='transparent']:is(:hover, :active))) {
    border-color: transparent;
  }
`,Di=m`
  ${td}

  :host(:is(:disabled, [disabled], [disabled-focusable], [appearance]:disabled, [appearance][disabled], [appearance][disabled-focusable])),
  :host(:is(:disabled, [disabled], [disabled-focusable], [appearance]:disabled, [appearance][disabled], [appearance][disabled-focusable]):hover),
  :host(:is(:disabled, [disabled], [disabled-focusable], [appearance]:disabled, [appearance][disabled], [appearance][disabled-focusable]):hover:active) {
    background-color: ${Re};
    border-color: ${J};
    color: ${fe};
    cursor: not-allowed;
  }

  :host([appearance='primary']:is(:disabled, [disabled], [disabled-focusable])),
  :host([appearance='primary']:is(:disabled, [disabled], [disabled-focusable]):is(:hover, :hover:active)) {
    border-color: transparent;
  }

  :host([appearance='outline']:is(:disabled, [disabled], [disabled-focusable])),
  :host([appearance='outline']:is(:disabled, [disabled], [disabled-focusable]):is(:hover, :hover:active)) {
    background-color: ${Y};
  }

  :host([appearance='subtle']:is(:disabled, [disabled], [disabled-focusable])),
  :host([appearance='subtle']:is(:disabled, [disabled], [disabled-focusable]):is(:hover, :hover:active)) {
    background-color: ${Y};
    border-color: transparent;
  }

  :host([appearance='transparent']:is(:disabled, [disabled], [disabled-focusable])),
  :host([appearance='transparent']:is(:disabled, [disabled], [disabled-focusable]):is(:hover, :hover:active)) {
    border-color: transparent;
    background-color: ${Y};
  }

  @media (forced-colors: active) {
    :host {
      background-color: ButtonFace;
      color: ButtonText;
    }

    :host(:is(:hover, :focus-visible)) {
      border-color: Highlight !important;
    }

    :host([appearance='primary']:not(:is(:hover, :focus-visible))) {
      background-color: Highlight;
      color: HighlightText;
      forced-color-adjust: none;
    }

    :host(
        :is(
            :disabled,
            [disabled],
            [disabled-focusable],
            [appearance]:disabled,
            [appearance][disabled],
            [appearance][disabled-focusable]
          )
      ) {
      background-color: ButtonFace;
      color: GrayText;
      border-color: ButtonText;
    }
  }
`;function be(t){return t?typeof t=="string"?new Pe(t):"inline"in t?t.inline():t:Pe.empty}var pt=class{};function jt(t){return x` <slot name="end" ${V("end")}>${be(t.end)}</slot> `.inline()}function ht(t){return x` <slot name="start" ${V("start")}>${be(t.start)}</slot> `.inline()}function od(t={}){return x`
    <template
      @click="${(e,o)=>e.clickHandler(o.event)}"
      @keypress="${(e,o)=>e.keypressHandler(o.event)}"
    >
      ${ht(t)}
      <span class="content" part="content">
        <slot ${Fe("defaultSlottedContent")}></slot>
      </span>
      ${jt(t)}
    </template>
  `}var Li=od();var Mi={name:Cn,registry:f.registry,styles:Di,template:Li};function Wt(t,...e){let o=At.locate(t);e.forEach(r=>{Object.getOwnPropertyNames(r.prototype).forEach(a=>{a!=="constructor"&&Object.defineProperty(t.prototype,a,Object.getOwnPropertyDescriptor(r.prototype,a))}),At.locate(r).forEach(a=>o.push(a))})}function l(t,e,o,r){var n=arguments.length,a=n<3?e:r===null?r=Object.getOwnPropertyDescriptor(e,o):r,i;if(typeof Reflect=="object"&&typeof Reflect.decorate=="function")a=Reflect.decorate(t,e,o,r);else for(var c=t.length-1;c>=0;c--)(i=t[c])&&(a=(n<3?i(a):n>3?i(e,o,a):i(e,o))||a);return n>3&&a&&Object.defineProperty(e,o,a),a}function Ve(t){let e=t.ownerDocument;t?.isConnected&&t?.hasAttribute("autofocus")&&t?.checkVisibility?.({contentVisibilityAuto:!0,visibilityProperty:!0})&&[null,t,e.body,e.documentElement].includes(e.activeElement)&&C.enqueue(()=>{t.focus()})}var re=class extends z{disabledChanged(){this.setTabIndex()}disabledFocusableChanged(e,o){this.elementInternals&&(this.elementInternals.ariaDisabled=`${!!o}`)}get form(){return this.elementInternals.form}static{this.formAssociated=!0}get labels(){return Object.freeze(Array.from(this.elementInternals.labels))}typeChanged(e,o){o!==eo.submit&&(this.formSubmissionFallbackControl?.remove(),this.shadowRoot?.querySelector('slot[name="internal"]')?.remove())}clickHandler(e){if(e&&this.disabledFocusable){e.stopImmediatePropagation();return}return this.press(),!0}connectedCallback(){super.connectedCallback(),this.elementInternals.ariaDisabled=`${!!this.disabledFocusable}`,this.setTabIndex(),Ve(this)}constructor(){super(),this.disabledFocusable=!1,this.elementInternals=this.attachInternals(),this.elementInternals.role="button"}createAndInsertFormSubmissionFallbackControl(){let e=this.formSubmissionFallbackControlSlot??document.createElement("slot");e.setAttribute("name","internal"),this.shadowRoot?.appendChild(e),this.formSubmissionFallbackControlSlot=e;let o=this.formSubmissionFallbackControl??document.createElement("button");o.style.display="none",o.setAttribute("type","submit"),o.setAttribute("slot","internal"),this.formNoValidate&&o.toggleAttribute("formnovalidate",!0),this.elementInternals.form?.id&&o.setAttribute("form",this.elementInternals.form.id),this.name&&o.setAttribute("name",this.name),this.value&&o.setAttribute("value",this.value),this.formAction&&o.setAttribute("formaction",this.formAction??""),this.formEnctype&&o.setAttribute("formenctype",this.formEnctype??""),this.formMethod&&o.setAttribute("formmethod",this.formMethod??""),this.formTarget&&o.setAttribute("formtarget",this.formTarget??""),this.append(o),this.formSubmissionFallbackControl=o}formDisabledCallback(e){this.disabled=e}keypressHandler(e){if(e&&this.disabledFocusable){e.stopImmediatePropagation();return}if(e.key==="Enter"||e.key===" "){this.click();return}return!0}press(){switch(this.type){case eo.reset:{this.resetForm();break}case eo.submit:{this.submitForm();break}}}resetForm(){this.elementInternals.form?.reset()}setTabIndex(){if(this.disabled){this.removeAttribute("tabindex");return}this.tabIndex=Number(this.getAttribute("tabindex")??0)<0?-1:0}submitForm(){if(!(!this.elementInternals.form||this.disabled||this.type!==eo.submit)){if(!this.name&&!this.formAction&&!this.formEnctype&&!this.formAttribute&&!this.formMethod&&!this.formNoValidate&&!this.formTarget){this.elementInternals.form.requestSubmit();return}try{this.elementInternals.setFormValue(this.value??""),this.elementInternals.form.requestSubmit(this)}catch{this.createAndInsertFormSubmissionFallbackControl(),this.elementInternals.setFormValue(null),this.elementInternals.form.requestSubmit(this.formSubmissionFallbackControl)}}}};l([N],re.prototype,"defaultSlottedContent",void 0);l([p({mode:"boolean"})],re.prototype,"disabled",void 0);l([p({attribute:"disabled-focusable",mode:"boolean"})],re.prototype,"disabledFocusable",void 0);l([p({attribute:"formaction"})],re.prototype,"formAction",void 0);l([p({attribute:"form"})],re.prototype,"formAttribute",void 0);l([p({attribute:"formenctype"})],re.prototype,"formEnctype",void 0);l([p({attribute:"formmethod"})],re.prototype,"formMethod",void 0);l([p({attribute:"formnovalidate",mode:"boolean"})],re.prototype,"formNoValidate",void 0);l([p({attribute:"formtarget"})],re.prototype,"formTarget",void 0);l([p],re.prototype,"name",void 0);l([p],re.prototype,"type",void 0);l([p],re.prototype,"value",void 0);var ko=class extends re{};Wt(ko,pt);ko.define(Mi);var Ri=`${f.prefix}-switch`;var Gt=CSS.supports("anchor-name: --a"),_i="anchor"in HTMLElement.prototype,bn=CSS.supports("selector(:state(g))");var Vi=new Map;function F(t){return Vi.get(t)??Vi.set(t,bn?`:state(${t})`:`[state--${t}]`).get(t)}function M(t,e,o){if(!(!e||!t)){if(!bn){t.shadowRoot.host.toggleAttribute(`state--${e}`,o);return}if(o??!t.states.has(e)){t.states.add(e);return}t.states.delete(e)}}var vn=new WeakMap;function rd(t,e){if(!t||!e)return!1;if(vn.has(t))return vn.get(t).has(e);let o=new Set(Object.values(t));return vn.set(t,o),o.has(e)}function ji(t,e="",o="",r,n=""){M(t,`${n}${e}`,!1),(!r||rd(r,o))&&M(t,`${n}${o}`,!0)}var bg=F("active"),vg=F("bad-input"),A=F("checked"),yg=F("custom-error"),Wi=F("description"),kg=F("disabled"),v=":is([disabled], :disabled)",xg=F("error"),Sg=F("flip-block"),Bg=F("focus-visible"),$g=F("has-message"),gt=F("indeterminate"),wt=F("multiple"),Gi=F("open"),Ng=F("pattern-mismatch"),Xi=F("placeholder-shown"),wg=F("pressed"),Pg=F("range-overflow"),Fg=F("range-underflow"),Cg=F("required"),kr=F("selected"),Tg=F("step-mismatch"),Ag=F("submenu"),Hg=F("too-long"),Ig=F("too-short"),zg=F("type-mismatch"),qi=F("user-invalid"),Og=F("valid"),Eg=F("value-missing");var Ui=m`
  ${E("inline-flex")}

  :host {
    box-sizing: border-box;
    align-items: center;
    flex-direction: row;
    outline: none;
    user-select: none;
    contain: content;
    padding: 0 ${q};
    width: 40px;
    height: 20px;
    background-color: ${Y};
    border: 1px solid ${se};
    border-radius: ${it};
  }

  :host(:enabled) {
    cursor: pointer;
  }

  :host(:hover) {
    background: none;
    border-color: ${Ce};
  }
  :host(:active) {
    border-color: ${Te};
  }
  :host(${v}),
  :host([readonly]) {
    border: 1px solid ${J};
    background-color: none;
    pointer: default;
  }
  :host(${A}) {
    background: ${Je};
    border-color: ${Je};
  }
  :host(${A}:hover) {
    background: ${$t};
    border-color: ${$t};
  }
  :host(${A}:active) {
    background: ${Nt};
    border-color: ${Nt};
  }
  :host(${A}${v}) {
    background: ${Re};
    border-color: ${J};
  }
  .checked-indicator {
    height: 14px;
    width: 14px;
    border-radius: 50%;
    margin-inline-start: 0;
    background-color: ${K};
    transition-duration: ${ct};
    transition-timing-function: ${Vt};
    transition-property: margin-inline-start;
  }
  :host(${A}) .checked-indicator {
    background-color: ${xe};
    margin-inline-start: calc(100% - 14px);
  }
  :host(${A}:hover) .checked-indicator {
    background: ${Ma};
  }
  :host(${A}:active) .checked-indicator {
    background: ${Ra};
  }
  :host(:hover) .checked-indicator {
    background-color: ${Da};
  }
  :host(:active) .checked-indicator {
    background-color: ${La};
  }
  :host(${v}) .checked-indicator,
  :host([readonly]) .checked-indicator {
    background: ${fe};
  }
  :host(${A}${v}) .checked-indicator {
    background: ${fe};
  }

  :host(:focus-visible) {
    outline: none;
  }

  :host(:not([slot='input']):focus-visible) {
    border-color: ${j};
    outline: ${ce} solid ${j};
    outline-offset: 1px;
    box-shadow: ${vr}, 0 0 0 2px ${He};
  }

  @media (forced-colors: active) {
    :host {
      border-color: InactiveBorder;
    }
    :host(${A}),
    :host(${A}:active),
    :host(${A}:hover) {
      background: Highlight;
      border-color: Highlight;
    }
    .checked-indicator,
    :host(:hover) .checked-indicator,
    :host(:active) .checked-indicator {
      background-color: CanvasText;
    }
    :host(${A}) .checked-indicator,
    :host(${A}:hover) .checked-indicator,
    :host(${A}:active) .checked-indicator {
      background-color: HighlightText;
    }
    :host(${v}) .checked-indicator,
    :host(${A}${v}) .checked-indicator {
      background-color: GrayText;
    }
  }
`;function nd(t={}){return x`
    <template
      @click="${(e,o)=>e.clickHandler(o.event)}"
      @input="${(e,o)=>e.inputHandler(o.event)}"
      @keydown="${(e,o)=>e.keydownHandler(o.event)}"
      @keyup="${(e,o)=>e.keyupHandler(o.event)}"
    >
      <slot name="switch">${be(t.switch)}</slot>
    </template>
  `}var Ki=nd({switch:'<span class="checked-indicator" part="checked-indicator"></span>'});var Yi={name:Ri,registry:f.registry,styles:Ui,template:Ki};var ke=class extends z{constructor(){super(...arguments),this.initialValue="on",this._keydownPressed=!1,this.dirtyChecked=!1,this.elementInternals=this.attachInternals(),this._validationFallbackMessage="",this._value=this.initialValue}get checked(){return k.track(this,"checked"),!!this._checked}set checked(e){this._checked=e,this.setFormValue(e?this.value:null),this.setValidity(),this.setAriaChecked(),M(this.elementInternals,"checked",e),k.notify(this,"checked")}disabledChanged(e,o){this.disabled?this.removeAttribute("tabindex"):this.tabIndex=Number(this.getAttribute("tabindex")??0)<0?-1:0,this.elementInternals.ariaDisabled=this.disabled?"true":"false",M(this.elementInternals,"disabled",this.disabled)}disabledAttributeChanged(e,o){this.disabled=!!o}initialCheckedChanged(e,o){this.dirtyChecked||(this.checked=!!o)}initialValueChanged(e,o){this._value=o}requiredChanged(e,o){this.elementInternals&&(this.setValidity(),this.elementInternals.ariaRequired=this.required?"true":"false")}get form(){return this.elementInternals.form}static{this.formAssociated=!0}get labels(){return Object.freeze(Array.from(this.elementInternals.labels))}get validationMessage(){if(this.elementInternals?.validationMessage)return this.elementInternals.validationMessage;if(!this._validationFallbackMessage){let e=document.createElement("input");e.type="checkbox",e.required=!0,e.checked=!1,this._validationFallbackMessage=e.validationMessage}return this._validationFallbackMessage}get validity(){return this.elementInternals.validity}get value(){return k.track(this,"value"),this._value}set value(e){this._value=e,this.elementInternals&&(this.setFormValue(e),this.setValidity()),k.notify(this,"value")}get willValidate(){return this.elementInternals.willValidate}checkValidity(){return this.elementInternals.checkValidity()}clickHandler(e){if(this.disabled)return;this.dirtyChecked=!0;let o=this.checked;return this.toggleChecked(),o!==this.checked&&(this.$emit("change"),this.$emit("input")),!0}connectedCallback(){super.connectedCallback(),this.disabled=!!this.disabledAttribute,this.setAriaChecked(),this.setValidity(),Ve(this)}inputHandler(e){return this.setFormValue(this.value),this.setValidity(),!0}keydownHandler(e){if(e.key!==" ")return!0;this._keydownPressed=!0}keyupHandler(e){if(!this._keydownPressed||e.key!==" ")return!0;this._keydownPressed=!1,this.click()}formResetCallback(){this.checked=this.initialChecked??!1,this.dirtyChecked=!1,this.setValidity()}reportValidity(){return this.elementInternals.reportValidity()}setAriaChecked(e=this.checked){this.elementInternals&&(this.elementInternals.ariaChecked=e?"true":"false")}setFormValue(e,o){this.elementInternals?.setFormValue(e,e??o)}setCustomValidity(e){this.elementInternals.setValidity({customError:!0},e),this.setValidity()}setValidity(e,o,r){if(this.elementInternals){if(this.disabled||!this.required){this.elementInternals.setValidity({});return}this.elementInternals.setValidity({valueMissing:!!this.required&&!this.checked,...e},o??this.validationMessage,r)}}toggleChecked(e=!this.checked){this.checked=e}};l([N],ke.prototype,"disabled",void 0);l([p({attribute:"disabled",mode:"boolean"})],ke.prototype,"disabledAttribute",void 0);l([p({attribute:"form"})],ke.prototype,"formAttribute",void 0);l([p({attribute:"checked",mode:"boolean"})],ke.prototype,"initialChecked",void 0);l([p({attribute:"value",mode:"fromView"})],ke.prototype,"initialValue",void 0);l([p],ke.prototype,"name",void 0);l([p({mode:"boolean"})],ke.prototype,"required",void 0);var xr=class extends ke{constructor(){super(),this.elementInternals.role="switch"}};xr.define(Yi);var Ji={email:"email",password:"password",tel:"tel",text:"text",url:"url"},Qi=["date","datetime-local","email","month","number","password","search","tel","text","time","url","week"],Zi=`${f.prefix}-text-input`;var es=m`
  ${E("block")}

  :host {
    font-family: ${w};
    font-size: ${Ie};
    font-weight: ${oe};
    line-height: ${Be};
    max-width: 400px;
  }
  .label {
    display: flex;
    color: ${G};
    padding-bottom: ${_e};
    flex-shrink: 0;
    padding-inline-end: ${me};
  }

  .label[hidden],
  :host(:empty) .label {
    display: none;
  }

  .root {
    align-items: center;
    background-color: ${D};
    border: ${T} solid ${Ae};
    border-bottom-color: ${se};
    border-radius: ${I};
    box-sizing: border-box;
    height: 32px;
    display: inline-flex;
    flex-direction: row;
    gap: ${q};
    padding: 0 ${st};
    position: relative;
    width: 100%;
  }

  :has(.control:user-invalid) {
    border-color: ${fo};
  }

  .root::after {
    box-sizing: border-box;
    content: '';
    position: absolute;
    left: -1px;
    bottom: 0px;
    right: -1px;
    height: max(2px, ${I});
    border-radius: 0 0 ${I} ${I};
    border-bottom: 2px solid ${Se};
    clip-path: inset(calc(100% - 2px) 1px 0px);
    transform: scaleX(0);
    transition-property: transform;
    transition-duration: ${_t};
    transition-delay: ${dt};
  }
  .control {
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    color: ${G};
    border-radius: ${I};
    background: ${Y};
    font-family: ${w};
    font-weight: ${oe};
    font-size: ${Ie};
    border: none;
    vertical-align: center;
  }
  .control:focus-visible {
    outline: 0;
    border: 0;
  }
  .control::placeholder {
    color: ${Et};
  }
  :host ::slotted([slot='start']),
  :host ::slotted([slot='end']) {
    display: flex;
    align-items: center;
    justify-content: center;
    color: ${K};
    font-size: ${fr};
  }
  :host ::slotted([slot='start']) {
    padding-right: ${q};
  }
  :host ::slotted([slot='end']) {
    padding-left: ${q};
    gap: ${me};
  }
  :host(:hover) .root {
    border-color: ${rt};
    border-bottom-color: ${Ce};
  }
  :host(:active) .root {
    border-color: ${nt};
  }
  :host(:focus-within) .root {
    outline: transparent solid 2px;
    border-bottom: 0;
  }
  :host(:focus-within) .root::after {
    transform: scaleX(1);
    transition-property: transform;
    transition-duration: ${ct};
    transition-delay: ${ut};
  }
  :host(:focus-within:active) .root:after {
    border-bottom-color: ${dr};
  }
  :host([appearance='outline']:focus-within) .root {
    border: ${T} solid ${Ae};
  }
  :host(:focus-within) .control {
    color: ${G};
  }
  :host(${v}) .root {
    background: ${Y};
    border: ${T} solid ${J};
  }
  :host(${v}) .control::placeholder,
  :host(${v}) ::slotted([slot='start']),
  :host(${v}) ::slotted([slot='end']) {
    color: ${fe};
  }
  ::selection {
    color: ${xe};
    background-color: ${ir};
  }
  :host([control-size='small']) .control {
    font-size: ${Q};
    font-weight: ${oe};
    line-height: ${Z};
  }
  :host([control-size='small']) .root {
    height: 24px;
    gap: ${q};
    padding: 0 ${de};
  }
  :host([control-size='small']) ::slotted([slot='start']),
  :host([control-size='small']) ::slotted([slot='end']) {
    font-size: ${ze};
  }
  :host([control-size='large']) .control {
    font-size: ${ze};
    font-weight: ${oe};
    line-height: ${$e};
  }
  :host([control-size='large']) .root {
    height: 40px;
    gap: ${Rt};
    padding: 0 ${lt};
  }
  :host([control-size='large']) ::slotted([slot='start']),
  :host([control-size='large']) ::slotted([slot='end']) {
    font-size: ${mr};
  }
  :host([appearance='underline']) .root {
    background: ${Y};
    border: 0;
    border-radius: 0;
    border-bottom: ${T} solid ${se};
  }
  :host([appearance='underline']:hover) .root {
    border-bottom-color: ${Ce};
  }
  :host([appearance='underline']:active) .root {
    border-bottom-color: ${Te};
  }
  :host([appearance='underline']:focus-within) .root {
    border: 0;
    border-bottom-color: ${Te};
  }
  :host([appearance='underline']${v}) .root {
    border-bottom-color: ${J};
  }
  :host([appearance='filled-lighter']) .root,
  :host([appearance='filled-darker']) .root {
    border: ${T} solid ${j};
    box-shadow: ${Mt};
  }
  :host([appearance='filled-lighter']) .root {
    background: ${D};
  }
  :host([appearance='filled-darker']) .root {
    background: ${Bt};
  }
  :host([appearance='filled-lighter']:hover) .root,
  :host([appearance='filled-darker']:hover) .root {
    border-color: ${Lt};
  }
  :host([appearance='filled-lighter']:active) .root,
  :host([appearance='filled-darker']:active) .root {
    border-color: ${Lt};
    background: ${Bt};
  }
`;function ad(t={}){return x`
    <template @keydown="${(e,o)=>e.keydownHandler(o.event)}">
      <label part="label" for="control" class="label" ${V("controlLabel")}>
        <slot ${Fe("defaultSlottedNodes")}></slot>
      </label>
      <div class="root" part="root">
        ${ht(t)}
        <input
          class="control"
          part="control"
          id="control"
          @change="${(e,o)=>e.changeHandler(o.event)}"
          @input="${(e,o)=>e.inputHandler(o.event)}"
          autocomplete="${e=>e.autocomplete}"
          ?disabled="${e=>e.disabled}"
          list="${e=>e.list}"
          maxlength="${e=>e.maxlength}"
          minlength="${e=>e.minlength}"
          ?multiple="${e=>e.multiple}"
          name="${e=>e.name}"
          pattern="${e=>e.pattern}"
          placeholder="${e=>e.placeholder}"
          ?readonly="${e=>e.readOnly}"
          ?required="${e=>e.required}"
          size="${e=>e.size}"
          spellcheck="${e=>e.spellcheck}"
          type="${e=>e.type}"
          value="${e=>e.value}"
          ${V("control")}
        />
        ${jt(t)}
      </div>
    </template>
  `}var ts=ad();var os={name:Zi,registry:f.registry,shadowOptions:{delegatesFocus:!0},styles:es,template:ts};var O=class extends z{constructor(){super(...arguments),this.type=Ji.text,this.dirtyValue=!1,this.committedValue="",this.isUserInput=!1,this.elementInternals=this.attachInternals()}currentValueChanged(e,o){this.value=o}defaultSlottedNodesChanged(e,o){C.enqueue(()=>{this.controlLabel&&(this.controlLabel.hidden=!o?.some(r=>r.nodeType===Node.ELEMENT_NODE||r.nodeType===Node.TEXT_NODE&&!!r.textContent?.trim()))})}initialValueChanged(){this.dirtyValue||(this.value=this.initialValue)}readOnlyChanged(){this.$fastController.isConnected&&(this.elementInternals.ariaReadOnly=`${!!this.readOnly}`)}requiredChanged(e,o){this.$fastController.isConnected&&(this.elementInternals.ariaRequired=`${!!o}`)}controlChanged(e,o){C.enqueue(()=>{this.$fastController.isConnected&&this.setValidity()})}static{this.formAssociated=!0}get validity(){return this.elementInternals.validity}get validationMessage(){return this.elementInternals.validationMessage||this.control.validationMessage}get value(){return k.track(this,"value"),this.currentValue}set value(e){this.currentValue=e,this.isUserInput||(this.committedValue=e??""),this.elementInternals&&this.control&&(this.control.value=e??"",this.setFormValue(e),this.setValidity(),k.notify(this,"value"))}get willValidate(){return this.elementInternals.willValidate}get form(){return this.elementInternals.form}changeHandler(e){return this.control.value!==this.committedValue&&this.emitChange(e),!0}emitChange(e){this.committedValue=this.control.value,this.setValidity(),this.$emit("change",e,{bubbles:!0,composed:!0})}checkValidity(){return this.elementInternals.checkValidity()}clickHandler(e){return e.target===this&&this.control?.click(),!0}connectedCallback(){super.connectedCallback(),this.setFormValue(this.value),this.setValidity(),Ve(this)}formResetCallback(){this.value=this.initialValue,this.dirtyValue=!1}implicitSubmit(){if(!this.elementInternals.form)return;if(this.elementInternals.form.elements.length===1){this.elementInternals.form.requestSubmit();return}let e=[...this.elementInternals.form.elements],o=e.find(n=>n.getAttribute("type")==="submit");if(o){o.click();return}e.filter(n=>Qi.includes(n.getAttribute("type")??"")).length>1||this.elementInternals.form.requestSubmit()}inputHandler(e){this.dirtyValue=!0,this.isUserInput=!0;try{this.value=this.control.value}finally{this.isUserInput=!1}return!0}keydownHandler(e){return e.key!=="Enter"||e.isComposing||e.keyCode===229||e.composedPath()[0]!==this.control||(this.control.value!==this.committedValue&&this.emitChange(),this.implicitSubmit()),!0}select(){this.control.select(),this.$emit("select")}setCustomValidity(e){this.elementInternals.setValidity({customError:!0},e),this.reportValidity()}reportValidity(){return this.elementInternals.reportValidity()}setFormValue(e,o){this.elementInternals?.setFormValue(e,e??o)}setValidity(e,o,r){if(this.elementInternals&&this.control){if(this.disabled){this.elementInternals.setValidity({});return}this.elementInternals.setValidity(e??this.control.validity,o??this.validationMessage,r??this.control)}}};l([p],O.prototype,"autocomplete",void 0);l([p({attribute:"current-value"})],O.prototype,"currentValue",void 0);l([N],O.prototype,"defaultSlottedNodes",void 0);l([p],O.prototype,"dirname",void 0);l([p({mode:"boolean"})],O.prototype,"disabled",void 0);l([p({attribute:"form"})],O.prototype,"formAttribute",void 0);l([p({attribute:"value",mode:"fromView"})],O.prototype,"initialValue",void 0);l([p],O.prototype,"list",void 0);l([p({converter:pe})],O.prototype,"maxlength",void 0);l([p({converter:pe})],O.prototype,"minlength",void 0);l([p({mode:"boolean"})],O.prototype,"multiple",void 0);l([p],O.prototype,"name",void 0);l([p],O.prototype,"pattern",void 0);l([p],O.prototype,"placeholder",void 0);l([p({attribute:"readonly",mode:"boolean"})],O.prototype,"readOnly",void 0);l([p({mode:"boolean"})],O.prototype,"required",void 0);l([p({converter:pe})],O.prototype,"size",void 0);l([p({converter:{fromView:t=>typeof t=="string"?["true",""].includes(t.trim().toLowerCase()):t,toView:t=>t==null?null:t.toString()}})],O.prototype,"spellcheck",void 0);l([p],O.prototype,"type",void 0);l([N],O.prototype,"control",void 0);l([N],O.prototype,"controlLabel",void 0);var xo=class extends O{};Wt(xo,pt);xo.define(os);var rs={outline:"outline",filledLighter:"filled-lighter",filledDarker:"filled-darker"},zf=[rs.filledLighter,rs.filledDarker];var ns=`${f.prefix}-textarea`;var as=m`
  ${E("inline-block")}

  :host {
    /* typography */
    --font-size: ${Ie};
    --line-height: ${Be};

    /* layout */
    --padding-inline: ${st};
    --padding-block: ${vo};
    --min-block-size: 52px;
    --block-size: var(--min-block-size);
    --inline-size: 18rem;
    --border-width: ${T};
    --control-padding-inline: ${q};

    /* colors */
    --color: ${G};
    --background-color: ${D};
    --border-color: ${Ae};
    --border-block-end-color: ${se};
    --placeholder-color: ${Et};
    --focus-indicator-color: ${Se};

    /* elevations */
    --box-shadow: none;

    /* others */
    --contain-size: size;
    --resize: none;

    color: var(--color);
    font-family: ${w};
    font-size: var(--font-size);
    font-weight: ${oe};
    line-height: var(--line-height);
    position: relative;
  }

  :host(:hover) {
    --border-color: ${rt};
    --border-block-end-color: ${Ce};
  }

  :host(:active) {
    --border-color: ${nt};
    --border-block-end-color: ${Te};
  }

  :host(:focus-within) {
    outline: none;
  }

  :host([block]:not([hidden])) {
    display: block;
  }

  :host([size='small']) {
    --font-size: ${Q};
    --line-height: ${Z};
    --min-block-size: 40px;
    --padding-block: ${_e};
    --padding-inline: ${de};
    --control-padding-inline: ${q};
  }

  :host([size='large']) {
    --font-size: ${ze};
    --line-height: ${$e};
    --min-block-size: 64px;
    --padding-block: ${yo};
    --padding-inline: ${lt};
    --control-padding-inline: ${de};
  }

  :host([resize='both']:not(${v})) {
    --resize: both;
  }

  :host([resize='horizontal']:not(${v})) {
    --resize: horizontal;
  }

  :host([resize='vertical']:not(${v})) {
    --resize: vertical;
  }

  :host([auto-resize]) {
    --block-size: auto;
    --contain-size: inline-size;
  }

  :host([appearance='filled-darker']) {
    --background-color: ${Bt};
    --border-color: var(--background-color);
    --border-block-end-color: var(--border-color);
  }

  :host([appearance='filled-lighter']) {
    --border-color: var(--background-color);
    --border-block-end-color: var(--border-color);
  }

  :host([appearance='filled-darker'][display-shadow]),
  :host([appearance='filled-lighter'][display-shadow]) {
    --box-shadow: ${Mt};
  }

  :host(${qi}) {
    --border-color: ${fo};
    --border-block-end-color: ${fo};
  }

  :host(${v}) {
    --color: ${fe};
    --background-color: ${Y};
    --border-color: ${J};
    --border-block-end-color: var(--border-color);
    --box-shadow: none;
    --placeholder-color: ${fe};

    cursor: no-drop;
    user-select: none;
  }

  .root {
    background-color: var(--background-color);
    border: var(--border-width) solid var(--border-color);
    border-block-end-color: var(--border-block-end-color);
    border-radius: ${I};
    box-sizing: border-box;
    box-shadow: var(--box-shadow);
    contain: paint layout style var(--contain-size);
    display: grid;
    grid-template: 1fr / 1fr;
    inline-size: var(--inline-size);
    min-block-size: var(--min-block-size);
    block-size: var(--block-size);
    overflow: hidden;
    padding: var(--padding-block) var(--padding-inline);
    position: relative;
    resize: var(--resize);
  }

  :host([block]) .root {
    inline-size: auto;
  }

  .root::after {
    border-bottom: 2px solid var(--focus-indicator-color);
    border-radius: 0 0 ${I} ${I};
    box-sizing: border-box;
    clip-path: inset(calc(100% - 2px) 1px 0px);
    content: '';
    height: max(2px, ${I});
    inset: auto -1px 0;
    position: absolute;
    transform: scaleX(0);
    transition-delay: ${dt};
    transition-duration: ${_t};
    transition-property: transform;
  }

  :host(:focus-within) .root::after {
    transform: scaleX(1);
    transition-property: transform;
    transition-duration: ${ct};
    transition-delay: ${ut};
  }

  :host([readonly]) .root::after,
  :host(${v}) .root::after {
    content: none;
  }

  label {
    color: var(--color);
    display: flex;
    inline-size: fit-content;
    padding-block-end: ${_e};
    padding-inline-end: ${me};
  }

  :host(:empty) label,
  label[hidden] {
    display: none;
  }

  .auto-sizer,
  .control {
    box-sizing: border-box;
    font: inherit;
    grid-column: 1 / -1;
    grid-row: 1 / -1;
    letter-space: inherit;
    padding: 0 var(--control-padding-inline);
  }

  .auto-sizer {
    display: none;
    padding-block-end: 2px; /* avoid scroll bar in Firefox */
    pointer-events: none;
    visibility: hidden;
    white-space: pre-wrap;
  }

  :host([auto-resize]) .auto-sizer {
    display: block;
  }

  .control {
    appearance: none;
    background-color: transparent;
    border: 0;
    color: inherit;
    field-sizing: content;
    max-block-size: 100%;
    outline: 0;
    overflow: auto;
    resize: none;
    text-align: inherit;
  }

  .control:disabled {
    cursor: inherit;
  }

  .control::placeholder {
    color: var(--placeholder-color);
  }

  ::selection {
    color: ${xe};
    background-color: ${ir};
  }

  @media (forced-colors: active) {
    :host {
      --border-color: FieldText;
      --border-block-end-color: FieldText;
      --focus-indicator-color: Highlight;
      --placeholder-color: FieldText;
    }

    :host(:hover),
    :host(:active),
    :host(:focus-within) {
      --border-color: Highlight;
      --border-block-end-color: Highlight;
    }

    :host(${v}) {
      --color: GrayText;
      --border-color: GrayText;
      --border-block-end-color: GrayText;
      --placeholder-color: GrayText;
    }
  }
`;function id(){return x`
    <template>
      <label ${V("labelEl")} for="control" part="label">
        <slot name="label" ${Fe("labelSlottedNodes")}></slot>
      </label>
      <div class="root" part="root" ${V("rootEl")}>
        <textarea
          ${V("controlEl")}
          id="control"
          class="control"
          part="control"
          ?required="${t=>t.required}"
          ?disabled="${t=>t.disabled}"
          ?readonly="${t=>t.readOnly}"
          spellcheck="${t=>t.spellcheck}"
          autocomplete="${t=>t.autocomplete}"
          maxlength="${t=>t.maxLength}"
          minlength="${t=>t.minLength}"
          placeholder="${t=>t.placeholder}"
          @change="${t=>t.handleControlChange()}"
          @select="${t=>t.handleControlSelect()}"
          @input="${t=>t.handleControlInput()}"
        ></textarea>
      </div>
      <div hidden>
        <slot ${Fe("defaultSlottedNodes")}></slot>
      </div>
    </template>
  `}var is=id();var ss={name:ns,registry:f.registry,shadowOptions:{delegatesFocus:!0},styles:as,template:is};var ls=t=>t.nodeType!==Node.TEXT_NODE||!!t.nodeValue?.trim().length;var U=class extends z{static{this.formAssociated=!0}controlElChanged(){this.controlEl.spellcheck=this.spellcheck,this.controlElAttrObserver=new MutationObserver(()=>{this.setValidity()}),this.controlElAttrObserver.observe(this.controlEl,{attributes:!0,attributeFilter:["disabled","required","readonly","maxlength","minlength"]}),this.controlEl.addEventListener("input",()=>this.userInteracted=!0,{once:!0})}defaultSlottedNodesChanged(){C.enqueue(()=>{let e=this.getContent();this.defaultValue=e,this.value=e})}labelSlottedNodesChanged(){this.filteredLabelSlottedNodes=this.labelSlottedNodes.filter(ls),this.labelEl&&(this.labelEl.hidden=!this.filteredLabelSlottedNodes.length),this.filteredLabelSlottedNodes.forEach(e=>{e.toggleAttribute("disabled",this.disabled),e.required=this.required})}autoResizeChanged(){this.maybeCreateAutoSizerEl(),M(this.elementInternals,"auto-resize",this.autoResize)}disabledChanged(){this.setDisabledSideEffect(this.disabled)}get form(){return this.elementInternals.form}get labels(){return this.elementInternals.labels}readOnlyChanged(){this.elementInternals&&(this.elementInternals.ariaReadOnly=`${!!this.readOnly}`,this.setValidity())}requiredChanged(){this.elementInternals.ariaRequired=`${!!this.required}`,this.filteredLabelSlottedNodes?.length&&this.filteredLabelSlottedNodes.forEach(e=>e.required=this.required)}get textLength(){return this.controlEl.textLength}get type(){return"textarea"}get validity(){return this.elementInternals.validity}get validationMessage(){return this.elementInternals.validationMessage||this.controlEl.validationMessage}get willValidate(){return this.elementInternals.willValidate}get defaultValue(){return this.controlEl?.defaultValue??this.preConnectControlEl.defaultValue}set defaultValue(e){let o=this.controlEl??this.preConnectControlEl;o.defaultValue=e,this.controlEl&&!this.userInteracted&&(this.controlEl.value=e)}get value(){return this.controlEl?.value??this.preConnectControlEl.value}set value(e){let o=this.controlEl??this.preConnectControlEl;o.value=e,this.setFormValue(e),this.setValidity()}constructor(){super(),this.elementInternals=this.attachInternals(),this.filteredLabelSlottedNodes=[],this.labelSlottedNodes=[],this.userInteracted=!1,this.preConnectControlEl=document.createElement("textarea"),this.autoResize=!1,this.disabled=!1,this.readOnly=!1,this.required=!1,this.spellcheck=!1}connectedCallback(){super.connectedCallback(),requestAnimationFrame(()=>{if(!this.$fastController.isConnected)return;let e=this.preConnectControlEl,o=this.getContent();this.defaultValue=o||e?.defaultValue||"",this.value=e?.value||this.defaultValue,this.setFormValue(this.value),this.setValidity(),this.preConnectControlEl=null,this.maybeCreateAutoSizerEl(),Ve(this)})}disconnectedCallback(){super.disconnectedCallback(),this.autoSizerObserver?.disconnect(),this.controlElAttrObserver?.disconnect()}formResetCallback(){this.value=this.defaultValue}formDisabledCallback(e){this.setDisabledSideEffect(e),this.setValidity()}setFormValue(e,o){this.elementInternals.setFormValue(e,e??o)}checkValidity(){return this.elementInternals.checkValidity()}reportValidity(){return this.elementInternals.reportValidity()}setCustomValidity(e){this.elementInternals?.setValidity({customError:!!e},e?e.toString():void 0),this.reportValidity()}setValidity(e,o,r){this.elementInternals&&(this.disabled||this.readOnly?this.elementInternals.setValidity({}):this.elementInternals.setValidity(e??this.controlEl?.validity,o??this.controlEl?.validationMessage,r??this.controlEl),this.userInteracted&&this.toggleUserValidityState())}select(){this.controlEl.select()}getContent(){return this.defaultSlottedNodes?.map(e=>{switch(e.nodeType){case Node.ELEMENT_NODE:return e.outerHTML;case Node.TEXT_NODE:return e.textContent.trim();default:return""}}).join("")||""}setDisabledSideEffect(e){this.elementInternals.ariaDisabled=`${e}`,this.controlEl&&(this.controlEl.disabled=e),this.filteredLabelSlottedNodes?.length&&this.filteredLabelSlottedNodes.forEach(o=>o.toggleAttribute("disabled",this.disabled))}toggleUserValidityState(){M(this.elementInternals,"user-invalid",!this.validity.valid),M(this.elementInternals,"user-valid",this.validity.valid)}maybeCreateAutoSizerEl(){if(!CSS.supports("field-sizing: content")){if(!this.autoResize){this.autoSizerEl?.remove(),this.autoSizerObserver?.disconnect();return}this.autoSizerEl||(this.autoSizerEl=document.createElement("div"),this.autoSizerEl.classList.add("auto-sizer"),this.autoSizerEl.ariaHidden="true"),this.rootEl?.prepend(this.autoSizerEl),this.autoSizerObserver||(this.autoSizerObserver=new ResizeObserver((e,o)=>{let r=window.getComputedStyle(this).writingMode.startsWith("horizontal")?"height":"width";this.style.getPropertyValue(r)!==""&&(this.autoSizerEl?.remove(),o.disconnect())})),this.autoSizerObserver.observe(this)}}handleControlInput(){this.autoResize&&this.autoSizerEl&&(this.autoSizerEl.textContent=this.value+" "),this.setFormValue(this.value),this.setValidity()}handleControlChange(){this.toggleUserValidityState(),this.$emit("change")}handleControlSelect(){this.$emit("select")}};l([N],U.prototype,"controlEl",void 0);l([N],U.prototype,"defaultSlottedNodes",void 0);l([N],U.prototype,"labelSlottedNodes",void 0);l([p],U.prototype,"autocomplete",void 0);l([p({attribute:"auto-resize",mode:"boolean"})],U.prototype,"autoResize",void 0);l([p({attribute:"dirname"})],U.prototype,"dirName",void 0);l([p({mode:"boolean"})],U.prototype,"disabled",void 0);l([p({attribute:"form"})],U.prototype,"initialForm",void 0);l([p({attribute:"maxlength",converter:pe})],U.prototype,"maxLength",void 0);l([p({attribute:"minlength",converter:pe})],U.prototype,"minLength",void 0);l([p],U.prototype,"name",void 0);l([p],U.prototype,"placeholder",void 0);l([p({attribute:"readonly",mode:"boolean"})],U.prototype,"readOnly",void 0);l([p({mode:"boolean"})],U.prototype,"required",void 0);l([p({converter:{fromView:t=>typeof t=="string"?["true",""].includes(t.trim().toLowerCase()):t,toView:t=>t==null?null:t.toString()}})],U.prototype,"spellcheck",void 0);var So=class extends U{labelSlottedNodesChanged(){super.labelSlottedNodesChanged(),this.labelSlottedNodes.forEach(e=>{this.size?e.setAttribute("size",this.size):e.removeAttribute("size")})}handleChange(e,o){o==="size"&&this.labelSlottedNodes.forEach(r=>{this.size?r.setAttribute("size",this.size):r.removeAttribute("size")})}connectedCallback(){super.connectedCallback(),k.getNotifier(this).subscribe(this,"size")}disconnectedCallback(){super.disconnectedCallback(),k.getNotifier(this).unsubscribe(this,"size")}};l([p],So.prototype,"size",void 0);So.define(ss);var Sr={combobox:"combobox",dropdown:"dropdown",select:"select"},cs=`${f.prefix}-dropdown`;var Br=m.partial`
  font-family: ${w};
  font-size: ${Ie};
  line-height: ${Be};
  font-weight: ${oe};
`,um=m.partial`
  font-family: ${w};
  font-size: ${Ie};
  line-height: ${Be};
  font-weight: ${le};
`,pm=m.partial`
  font-family: ${w};
  font-size: ${Ie};
  line-height: ${Be};
  font-weight: ${br};
`,ds=m.partial`
  font-family: ${w};
  font-size: ${ze};
  line-height: ${$e};
  font-weight: ${oe};
`,$r=m.partial`
  font-family: ${w};
  font-size: ${Q};
  line-height: ${Z};
  font-weight: ${oe};
`,hm=m.partial`
  font-family: ${w};
  font-size: ${Q};
  line-height: ${Z};
  font-weight: ${le};
`,gm=m.partial`
  font-family: ${w};
  font-size: ${Q};
  line-height: ${Z};
  font-weight: ${br};
`,fm=m.partial`
  font-family: ${w};
  font-size: ${mo};
  line-height: ${bo};
  font-weight: ${oe};
`,mm=m.partial`
  font-family: ${w};
  font-size: ${mo};
  line-height: ${bo};
  font-weight: ${le};
`,bm=m.partial`
  font-family: ${w};
  font-size: ${fr};
  line-height: ${Ni};
  font-weight: ${le};
`,vm=m.partial`
  font-family: ${w};
  font-size: ${ze};
  line-height: ${$e};
  font-weight: ${le};
`,ym=m.partial`
  font-family: ${w};
  font-size: ${ze};
  line-height: ${$e};
  font-weight: ${br};
`,km=m.partial`
  font-family: ${w};
  font-size: ${Si};
  line-height: ${Fi};
  font-weight: ${le};
`,xm=m.partial`
  font-family: ${w};
  font-size: ${xi};
  line-height: ${Pi};
  font-weight: ${le};
`,Sm=m.partial`
  font-family: ${w};
  font-size: ${mr};
  line-height: ${wi};
  font-weight: ${le};
`,Bm=m.partial`
  font-family: ${w};
  font-size: ${Bi};
  line-height: ${Ci};
  font-weight: ${le};
`,$m=m.partial`
  font-family: ${w};
  font-size: ${$i};
  line-height: ${Ti};
  font-weight: ${le};
`;var us=m`
  ${E("inline-flex")}

  :host {
    --_indicator-size: 20px;
    --_placeholder-color: ${Et};
    --_initial-display: attr(initial-display raw-string, attr(placeholder raw-string, none));

    box-sizing: border-box;
    color: ${G};
    cursor: pointer;
  }

  :host(${Xi}) {
    color: var(--_placeholder-color);
  }

  .control {
    --control-border-color: ${Ae};
    appearance: none;
    background-color: ${D};
    border-radius: ${I};
    border: ${T} solid ${j};
    box-shadow: inset 0 0 0 ${T} var(--control-border-color);
    box-sizing: border-box;
    color: inherit;
    column-gap: ${q};
    display: inline-grid;
    grid-template-columns: 1fr var(--_indicator-size);
    justify-content: space-between;
    min-width: 160px;
    overflow: hidden;
    padding: ${vo} ${st};
    white-space: normal;
    position: relative;
    text-align: start;
    width: 100%;
    z-index: 1;
    ${Br}
  }

  :host([size='small']) .control {
    column-gap: ${q};
    padding: ${_e} ${de};
    ${$r}
  }

  :host([size='large']) .control {
    column-gap: ${Rt};
    padding: ${yo} ${lt};
    ${ds}
  }

  /* webkit, firefox */
  :host(:not(:has([slot='control']))) slot[name='control']::before {
    content: var(--_initial-display);
  }
  /* chromium */
  @scope {
    :scope:not(:has([slot='control'])) slot[name='control']::before {
      content: var(--_initial-display);
    }
  }

  :host(:is(:not([value]), [value=''])) slot[name='control']::before {
    color: var(--_placeholder-color);
  }

  ::slotted(:is(input, button)) {
    all: unset;
  }

  slot[name='control']::before,
  ::slotted(:is(input, button)) {
    grid-area: 1 / 1;
  }

  ::slotted(button) {
    cursor: pointer;
  }

  ::slotted(input) {
    cursor: text;
    min-width: 0;
    width: 100%;
  }

  ::slotted(input)::placeholder {
    color: var(--_placeholder-color);
  }

  :where(slot[name='indicator'] > *, ::slotted([slot='indicator'])) {
    all: unset;
    align-items: center;
    appearance: none;
    aspect-ratio: 1;
    color: ${K};
    display: inline-flex;
    grid-area: 1 / 2;
    justify-content: center;
    width: var(--_indicator-size);
  }

  :host([size='small']) :where(slot[name='indicator'] > *, ::slotted([slot='indicator'])) {
    --_indicator-size: 16px;
  }

  :host([size='large']) :where(slot[name='indicator'] > *, ::slotted([slot='indicator'])) {
    --_indicator-size: 24px;
  }

  .control::after,
  .control::before {
    content: '' / '';
    inset: auto 0 0;
    pointer-events: none;
    position: absolute;
  }

  .control::before {
    background-color: ${se};
    height: ${T};
  }

  .control::after {
    background-color: ${Se};
    height: ${ce};
    scale: 0 1;
    transition: scale ${_t} ${ut};
  }

  /**
  * focus-ring style uses lingering :focus-within selector due to platform limitations
  * TODO: Convert selector to \`:host(:has(:focus-visible)) .control\` when browser support increases
  * ISSUE: https://issues.chromium.org/issues/40062355
  */
  :host(:where(:focus-within)) .control {
    border-radius: ${I};
    box-shadow: inset 0 0 0 1px ${oi};
    outline: ${ce} solid ${He};
  }

  :host(:where(${Gi}, :focus-within)) .control::after {
    scale: 1 1;
    transition-duration: ${ct};
    transition-timing-function: ${dt};
  }

  :host([appearance='transparent']) .control {
    --control-border-color: ${Lt};
    background-color: ${Y};
    border-radius: ${at};
  }

  .control:hover {
    --control-border-color: ${rt};
  }

  .control:hover::before {
    background-color: ${Ce};
  }

  .control:hover::after {
    background-color: ${$t};
  }

  .control:active {
    --control-border-color: ${nt};
  }

  .control:active::before {
    background-color: ${Te};
  }

  .control:active::after {
    background-color: ${Nt};
  }

  :host([appearance='transparent']) .control:is(:hover, :active) {
    --control-border-color: ${Lt};
  }

  :host([appearance='transparent']) .control:hover::after {
    background-color: ${Se};
  }

  :host([appearance='filled-darker']) .control {
    background-color: ${Bt};
  }

  :host(:where([appearance='filled-lighter'], [appearance='filled-darker'])) .control {
    --control-border-color: ${j};
  }

  :host(:where([appearance='filled-lighter'], [appearance='filled-darker'])) .control:is(:hover, :active) {
    --control-border-color: ${j};
  }

  :host(:where([appearance='filled-lighter'], [appearance='filled-darker'])) .control::before {
    background-color: initial;
  }

  :host(:where([appearance='filled-lighter'], [appearance='filled-darker'])) .control:is(:hover, :active)::after {
    background-color: ${Se};
  }

  :host(${v}),
  :host(${v}) ::slotted(:where(button, input)) {
    cursor: not-allowed;
  }

  :host(${v}) .control::before,
  :host(${v}) .control::after {
    content: none;
  }

  :host(${v}) .control:is(*, :active, :hover),
  :host(${v}) :where(slot[name='indicator'] > *, ::slotted([slot='indicator'])) {
    --control-border-color: ${J};
    background-color: ${Re};
    color: ${fe};
  }

  ::slotted(:not([slot]):not([popover])),
  ::slotted([popover]:not(:popover-open)) {
    display: none;
  }

  @supports not (anchor-name: --anchor) {
    :host {
      --listbox-max-height: 50vh;
      --margin-offset: calc(${Be} + (${vo} * 2) + ${T});
    }

    :host([size='small']) {
      --margin-offset: calc(${Z} + (${_e} * 2) + ${T});
    }

    :host([size='large']) {
      --margin-offset: calc(${$e} + (${yo} * 2) + ${T});
    }
  }

  @media (forced-colors: active) {
    :host(${v}) .control {
      border-color: GrayText;
    }
    :host(${v}) :where(slot[name='indicator'] > *, ::slotted([slot='indicator'])) {
      color: GrayText;
    }
  }
`;var sd=x`
  <svg class="chevron-down-20-regular" aria-hidden="true" slot="indicator" viewBox="0 0 20 20" ${V("indicator")}>
    <path
      d="M15.85 7.65a.5.5 0 0 1 0 .7l-5.46 5.49a.55.55 0 0 1-.78 0L4.15 8.35a.5.5 0 1 1 .7-.7L10 12.8l5.15-5.16a.5.5 0 0 1 .7 0"
      fill="currentColor"
    />
  </svg>
`,ps=x`
  <input
    @input="${(t,e)=>t.inputHandler(e.event)}"
    @change="${(t,e)=>t.changeHandler(e.event)}"
    aria-activedescendant="${t=>t.activeDescendant}"
    aria-controls="${t=>t.listbox?.id??null}"
    aria-labelledby="${t=>t.ariaLabelledBy}"
    aria-expanded="${t=>t.open}"
    aria-haspopup="listbox"
    size="1"
    placeholder="${t=>t.placeholder}"
    role="combobox"
    ?disabled="${t=>t.disabled}"
    value="${t=>t.initialValue}"
    slot="control"
    ${V("control")}
  />
`,hs=x`
  <button
    aria-activedescendant="${t=>t.activeDescendant}"
    aria-controls="${t=>t.listbox?.id??null}"
    aria-expanded="${t=>t.open}"
    aria-haspopup="listbox"
    role="combobox"
    ?disabled="${t=>t.disabled}"
    type="button"
    slot="control"
    ${V("control")}
  >
    ${t=>t.displayValue}
  </button>
`;function ld(t={}){return x`
    <template
      @click="${(e,o)=>e.clickHandler(o.event)}"
      @focusout="${(e,o)=>e.focusoutHandler(o.event)}"
      @keydown="${(e,o)=>e.keydownHandler(o.event)}"
      @mousedown="${(e,o)=>e.mousedownHandler(o.event)}"
    >
      <div class="control">
        <slot name="control" ${V("controlSlot")}></slot>
        <slot name="indicator" ${V("indicatorSlot")}>${be(t.indicator)}</slot>
      </div>
      <slot @slotchange="${(e,o)=>e.slotchangeHandler(o.event)}"></slot>
    </template>
  `}var gs=ld({indicator:sd});var fs={name:cs,registry:f.registry,styles:us,template:gs};function yn(t,e="-listbox"){return t?.nodeType!==Node.ELEMENT_NODE?!1:t.tagName.toLowerCase().endsWith(e)}var _m=`${f.prefix}-listbox`;function Bo(t,e="-option"){return t?.nodeType!==Node.ELEMENT_NODE?!1:t.tagName.toLowerCase().endsWith(e)}var ms=`${f.prefix}-option`;var bs={ltr:"ltr",rtl:"rtl"},vs=t=>t.closest("[dir]")?.dir==="rtl"?bs.rtl:bs.ltr;function kn(t){return t.closest("[lang]")?.lang??"en"}function ys(t,e){if("requestIdleCallback"in globalThis)return globalThis.requestIdleCallback(t,e);let o=Date.now();return setTimeout(()=>{t({didTimeout:e?.timeout?Date.now()-o>=e.timeout:!1,timeRemaining:()=>0})},e?.timeout??1)}function ks(t,e,o){let r=o?.shallow??!1,n=o?.timeout??50,a=o?.idleCallback??!1,i=`${r?":scope > ":""}:not(:defined)`,c=u=>{if(t.querySelector(i)===null||u&&u.timeRemaining()<=0){a?ys(e,{timeout:n}):e();return}ys(c,{timeout:n})};c()}var cd=0;function Oe(t="id-"){let e=`${t}${cd++}`;return document.getElementById(e)?Oe(t):e}var W=class t extends z{static{this.elementIdentity="dropdown"}get activeDescendant(){if(this.open)return this.enabledOptions[this.activeIndex]?.id}activeIndexChanged(e,o){if(typeof o=="number"){let r=this.matches(":has(:focus-visible)")?o:-1;this.enabledOptions.forEach((n,a)=>{n.toggleAttribute("active",a===r)}),this.open&&this.enabledOptions[r]?.scrollIntoView({block:"nearest"})}}controlChanged(e,o){o&&(o.id=o.id||Oe("input-"))}disabledChanged(e,o){this.listbox&&C.enqueue(()=>{this.options.forEach(r=>{r.disabled=r.disabledAttribute||this.disabled})})}get displayValue(){if(!this.$fastController.isConnected||!this.control||this.isCombobox&&this.multiple)return M(this.elementInternals,"placeholder-shown",!1),"";this.listFormatter=this.listFormatter??new Intl.ListFormat(kn(this),{type:"conjunction",style:"narrow"});let e=this.listFormatter.format(this.selectedOptions.map(o=>o.text));return M(this.elementInternals,"placeholder-shown",!e),this.isCombobox?e:e||this.placeholder}listboxChanged(e,o){if(e&&k.getNotifier(this).unsubscribe(e),o){o.dropdown=this,o.popover="manual",o.tabIndex=-1;let r=k.getNotifier(this);if(r.subscribe(o),r.notify("multiple"),C.enqueue(()=>{this.options.forEach(n=>{n.disabled=n.disabledAttribute||this.disabled,n.name=this.name}),this.enabledOptions.filter(n=>n.defaultSelected).forEach((n,a)=>{n.selected=this.multiple||a===0}),this.setValidity()}),Gt){let n=this.style.getPropertyValue("anchor-name")||Oe("--dropdown-anchor-");this.style.setProperty("anchor-name",n),this.listbox.style.setProperty("position-anchor",n)}}}multipleChanged(e,o){this.elementInternals.ariaMultiSelectable=o?"true":"false",M(this.elementInternals,"multiple",o),this.value=null}nameChanged(e,o){this.listbox&&C.enqueue(()=>{this.options.forEach(r=>{r.name=o})})}openChanged(e,o){M(this.elementInternals,"open",o),this.elementInternals.ariaExpanded=o?"true":"false",this.activeIndex=this.selectedIndex??-1,Gt||this.anchorPositionFallback(o)}typeChanged(e,o){this.$fastController.isConnected&&this.insertControl()}get enabledOptions(){return this.listbox?.enabledOptions??Array.from(this.querySelectorAll("*")).filter(e=>Bo(e)&&!e.disabled)}static{this.formAssociated=!0}get freeformOption(){return this.enabledOptions.find(e=>e.freeform)}get isCombobox(){return this.type===Sr.combobox}get labels(){return Object.freeze(Array.from(this.elementInternals.labels))}get options(){return this.listbox?.options??Array.from(this.querySelectorAll("*")).filter(e=>Bo(e))}get selectedIndex(){return this.enabledOptions.findIndex(e=>e.selected)??-1}get selectedOptions(){return this.listbox?.selectedOptions??[]}get validationMessage(){if(this.elementInternals.validationMessage)return this.elementInternals.validationMessage;if(!this._validationFallbackMessage){let e=document.createElement("input");e.type="radio",e.name="validation-message-fallback",e.required=!0,e.checked=!1,this._validationFallbackMessage=e.validationMessage}return!this.disabled&&this.required&&this.listbox.selectedOptions.length===0?this._validationFallbackMessage:""}get validity(){return this.elementInternals.validity}get value(){return k.notify(this,"value"),this.enabledOptions.find(e=>e.selected)?.value??null}set value(e){this.multiple||(this.selectOption(this.enabledOptions.findIndex(o=>o.value===e)),k.track(this,"value"))}get willValidate(){return this.elementInternals.willValidate}changeHandler(e){if(this===e.target)return!0;let o=this.isCombobox?this.enabledOptions.findIndex(r=>r.text===this.control.value):this.enabledOptions.indexOf(e.target);return this.selectOption(o,!0),!0}checkValidity(){return this.elementInternals.checkValidity()}clickHandler(e){if(this.disabled)return;let o=e.target;if(this.focus(),(o===this.control||e.composedPath().includes(this.indicator))&&!this.isCombobox)return this.listbox.togglePopover(),!0;if(!this.open)return this.listbox.showPopover(),!0;if(Bo(o)){if(o.disabled)return;this.selectOption(this.enabledOptions.indexOf(o),!0),this.multiple||(this.isCombobox&&(this.control.value=o.text,this.updateFreeformOption()),this.listbox.hidePopover())}return!0}constructor(){super(),this.activeIndex=0,this.id=Oe("dropdown-"),this.required=!1,this.type=Sr.dropdown,this.repositionListbox=()=>{this.frameId&&cancelAnimationFrame(this.frameId),this.frameId=requestAnimationFrame(()=>{let e=this.getBoundingClientRect(),o=window.innerWidth-e.right,r=e.left;this.listbox.style.minWidth=`${e.width}px`,this.listbox.style.top=`${e.top}px`,r+e.width>window.innerWidth||vs(this)==="rtl"&&o-e.width>0?(this.listbox.style.right=`${o}px`,this.listbox.style.left="unset"):(this.listbox.style.left=`${r}px`,this.listbox.style.right="unset")})},this.elementInternals=this.attachInternals(),this._insertingControl=!1,this.searchTimeoutMs=500,this.searchString="",this.elementInternals.role="presentation"}filterOptions(e,o=this.enabledOptions){return this.listCollator||(this.listCollator=new Intl.Collator(kn(this),{usage:"search",sensitivity:"base"})),o.filter(r=>this.listCollator.compare(r.text.substring(0,Math.min(r.text.length,e.length)),e)===0)}focus(e){this.disabled||this.control.focus(e)}focusoutHandler(e){let o=e.relatedTarget;return this.open&&!this.contains(o)&&this.listbox.togglePopover(),!0}formResetCallback(){this.enabledOptions.forEach((e,o)=>{if(this.multiple){e.selected=!!e.defaultSelected;return}if(!e.defaultSelected){e.selected=!1;return}this.selectOption(o)}),this.setValidity()}getEnabledIndexInBounds(e,o=this.enabledOptions.length||0){return o===0?-1:(e+o)%o}inputHandler(e){this.open||this.listbox.showPopover(),this.updateFreeformOption();let o=this.control.value,r=this.enabledOptions.indexOf(this.filterOptions(o)[0]??null);return this.activeIndex=r,!0}insertControl(){if(!this._insertingControl){if(this._insertingControl=!0,this.controlSlot?.assignedNodes().forEach(e=>this.removeChild(e)),this.type===Sr.combobox){ps.render(this,this);return}hs.render(this,this),this._insertingControl=!1}}handleSearchCharacter(e){let o=this.searchString===e.repeat(this.searchString.length);this.searchString+=e;let r=this.searchString.length>1?this.filterOptions(this.searchString):[],n=!1;if(!r.length&&o&&(r=this.filterOptions(e),n=!0),r.length){let a=this.enabledOptions[this.activeIndex],i=r.indexOf(a),c=n?r[this.getEnabledIndexInBounds(i+1,r.length)]:i>=0?a:r[0];this.activeIndex=this.enabledOptions.indexOf(c)}clearTimeout(this.searchTimeout),this.searchTimeout=setTimeout(()=>{this.searchString="",this.searchTimeout=void 0},this.searchTimeoutMs)}keydownHandler(e){let o=0;switch(e.key){case"ArrowUp":{e.preventDefault(),o=-1;break}case"ArrowDown":{e.preventDefault(),o=1;break}case" ":case"Enter":case"Tab":{if(e.key===" "){if(this.isCombobox)break;e.preventDefault()}if(this.open){if(this.selectOption(this.activeIndex,!0),this.multiple)break;return this.listbox.hidePopover(),e.key==="Tab"}this.listbox.showPopover();break}case"Escape":{this.activeIndex=this.multiple?0:this.selectedIndex,this.listbox.hidePopover();break}}if(!o)return!this.isCombobox&&e.key.length===1&&e.key!==" "&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(this.open||this.listbox.showPopover(),this.handleSearchCharacter(e.key)),!0;if(!this.open){this.listbox.showPopover();return}let r=this.activeIndex;r+=o;let n=this.getEnabledIndexInBounds(r);return n===0&&this.freeformOption?.hidden&&(n=this.getEnabledIndexInBounds(r+o)),this.activeIndex=n,!0}mousedownHandler(e){if(!(this.disabled||e.target===this.control&&!this.isCombobox))return!Bo(e.target)}reportValidity(){return this.elementInternals.reportValidity()}selectOption(e=this.selectedIndex,o=!1){this.listbox.selectOption(e),this.control&&(this.control.value=this.displayValue),this.setValidity(),this.updateFreeformOption(),o&&this.$emit("change")}setValidity(e,o,r){if(!this.elementInternals)return;if(this.disabled||!this.required){this.elementInternals.setValidity({});return}let n=this.required&&this.listbox.selectedOptions.length===0;this.elementInternals.setValidity({valueMissing:n,...e},o??this.validationMessage,r??this.control)}slotchangeHandler(e){let o=e.target;ks(this,()=>{let r=o.assignedElements().find(n=>yn(n));r&&(this.listbox=r)})}updateFreeformOption(e=this.control.value){if(this.freeformOption){if(e===""||this.filterOptions(e,this.enabledOptions.filter(o=>!o.freeform)).length){this.freeformOption.value="",this.freeformOption.selected=!1,this.freeformOption.hidden=!0;return}this.freeformOption.value=e,this.freeformOption.hidden=!1}}connectedCallback(){super.connectedCallback(),C.enqueue(()=>{this.insertControl()}),Ve(this)}disconnectedCallback(){t.AnchorPositionFallbackObserver?.disconnect(),this.debounceController?.abort(),this.searchTimeout&&(clearTimeout(this.searchTimeout),this.searchTimeout=void 0,this.searchString=""),super.disconnectedCallback()}anchorPositionFallback(e){if(t.AnchorPositionFallbackObserver||(t.AnchorPositionFallbackObserver=new IntersectionObserver(o=>{o.forEach(({boundingClientRect:r,isIntersecting:n,target:a})=>{if(yn(a)){if(r.bottom>window.innerHeight){M(a.elementInternals,"flip-block",!0);return}r.top<0&&M(a.elementInternals,"flip-block",!1)}})},{threshold:1})),e){this.debounceController=new AbortController,t.AnchorPositionFallbackObserver.observe(this.listbox),window.addEventListener("scroll",this.repositionListbox,{passive:!0,capture:!0,signal:this.debounceController.signal}),window.addEventListener("resize",this.repositionListbox,{passive:!0,signal:this.debounceController.signal}),this.repositionListbox();return}t.AnchorPositionFallbackObserver.unobserve(this.listbox),this.debounceController?.abort(),this.frameId&&(cancelAnimationFrame(this.frameId),this.frameId=void 0)}};l([Le],W.prototype,"activeDescendant",null);l([N],W.prototype,"activeIndex",void 0);l([p({attribute:"aria-labelledby",mode:"fromView"})],W.prototype,"ariaLabelledBy",void 0);l([N],W.prototype,"control",void 0);l([p({mode:"boolean"})],W.prototype,"disabled",void 0);l([Le],W.prototype,"displayValue",null);l([p({attribute:"id"})],W.prototype,"id",void 0);l([N],W.prototype,"indicator",void 0);l([N],W.prototype,"indicatorSlot",void 0);l([p({attribute:"value",mode:"fromView"})],W.prototype,"initialValue",void 0);l([N],W.prototype,"listbox",void 0);l([p({mode:"boolean"})],W.prototype,"multiple",void 0);l([p],W.prototype,"name",void 0);l([N],W.prototype,"open",void 0);l([p],W.prototype,"placeholder",void 0);l([p({mode:"boolean"})],W.prototype,"required",void 0);l([p],W.prototype,"type",void 0);var Nr=class extends W{};Nr.define(fs);var xs=m`
  ${E("inline-grid")}

  :host {
    -webkit-tap-highlight-color: transparent;
    ${Br}
    align-items: center;
    background-color: ${D};
    border-radius: ${I};
    box-sizing: border-box;
    color: ${St};
    column-gap: ${me};
    cursor: pointer;
    grid-template-areas: 'indicator start content';
    grid-template-columns: auto auto 1fr;
    min-height: 32px;
    padding: ${de};
    text-align: start;
  }

  .content {
    grid-area: content;
    line-height: 1;
  }

  ::slotted([slot='start']) {
    grid-area: start;
  }

  :host(:hover) {
    background-color: ${rr};
    color: ${tr};
  }

  :host(:active) {
    background-color: ${nr};
    color: ${or};
  }

  :host(${v}) {
    background-color: ${D};
    color: ${fe};
    cursor: default;
  }

  .checkmark-16-filled {
    fill: currentColor;
    width: 16px;
  }

  slot[name='checked-indicator'] > *,
  ::slotted([slot='checked-indicator']) {
    aspect-ratio: 1;
    flex: 0 0 auto;
    grid-area: indicator;
    visibility: hidden;
  }

  :host(${kr}) :is(slot[name='checked-indicator'] > *, ::slotted([slot='checked-indicator'])) {
    visibility: visible;
  }

  :host(${wt}) .checkmark-16-filled,
  :host(:not(${wt})) .checkmark-12-regular {
    display: none;
  }

  :host(${wt}) .checkmark-12-regular {
    background-color: ${D};
    border-radius: ${Qe};
    border: ${T} solid ${se};
    box-sizing: border-box;
    cursor: pointer;
    fill: transparent;
    position: relative;
    visibility: visible;
    width: 16px;
  }

  :host(${wt}${kr}) .checkmark-12-regular {
    background-color: ${Je};
    border-color: ${Se};
    fill: ${xe};
  }

  :host(${v}${wt}) .checkmark-12-regular {
    border-color: ${J};
  }

  :host(${v}${wt}${kr}) .checkmark-12-regular {
    background-color: ${Re};
  }

  :host([active]) {
    border: ${ce} solid ${He};
  }

  @supports (selector(:host(:has(*)))) {
    :host(:has([slot='start']:not([size='16']))) {
      column-gap: ${de};
    }
  }

  :host(${Wi}) {
    column-gap: ${de};
    grid-template-areas:
      'indicator start content'
      'indicator start description';
  }

  ::slotted([slot='description']) {
    color: ${K};
    grid-area: description;
    ${$r}
  }

  @media (forced-colors: active) {
    :host(${v}) {
      color: GrayText;
    }
  }
`;var dd=x.partial(`
  <svg aria-hidden="true" class="checkmark-16-filled" viewBox="0 0 16 16">
    <path
      d="M14.046 3.486a.75.75 0 0 1-.032 1.06l-7.93 7.474a.85.85 0 0 1-1.188-.022l-2.68-2.72a.75.75 0 1 1 1.068-1.053l2.234 2.267l7.468-7.038a.75.75 0 0 1 1.06.032"
    />
  </svg>
  <svg aria-hidden="true" class="checkmark-12-regular" viewBox="0 0 12 12">
    <path
      d="M9.854 3.146a.5.5 0 0 1 0 .708l-4.5 4.5a.5.5 0 0 1-.708 0l-2-2a.5.5 0 1 1 .708-.708L5 7.293l4.146-4.147a.5.5 0 0 1 .708 0"
    />
  </svg>
`);function ud(t={}){return x`
    <slot name="checked-indicator">${be(t.checkedIndicator)}</slot>
    ${ht(t)}
    <div class="content" part="content">
      <slot ${Fe({property:"freeformOutputs",filter:on("output")})}></slot>
    </div>
    <div class="description" part="description">
      <slot name="description" ${Fe("descriptionSlot")}></slot>
    </div>
  `}var Ss=ud({checkedIndicator:dd});var Bs={name:ms,registry:f.registry,styles:xs,template:Ss};var te=class extends z{currentSelectedChanged(e,o){this.selected=!!o}defaultSelectedChanged(e,o){this.selected=!!o}descriptionSlotChanged(e,o){M(this.elementInternals,"description",!!o?.length)}disabledChanged(e,o){this.elementInternals.ariaDisabled=this.disabled?"true":"false",M(this.elementInternals,"disabled",this.disabled),this.setFormValue(!this.disabled&&this.selected?this.value:null)}disabledAttributeChanged(e,o){this.disabled=!!o}initialValueChanged(e,o){this._value=o}multipleChanged(e,o){M(this.elementInternals,"multiple",o),this.selected=!1}get form(){return this.elementInternals.form}static{this.formAssociated=!0}get labels(){return Object.freeze(Array.from(this.elementInternals.labels))}get selected(){return k.track(this,"selected"),!!this.currentSelected}set selected(e){this.currentSelected=e,C.enqueue(()=>{this.elementInternals&&(this.setFormValue(e?this.value:null),this.elementInternals.ariaSelected=e?"true":"false",M(this.elementInternals,"selected",e))}),k.notify(this,"selected")}get text(){return this.freeform?this.value.replace(/\s+/g," ").trim():(this.textAttribute??this.textContent)?.replace(/\s+/g," ").trim()??""}get value(){return k.track(this,"value"),this._value??this.text}set value(e){this._value=e,this.$fastController.isConnected&&(this.setFormValue(this.selected?e:null),this.freeformOutputs?.forEach(o=>{o.value=e}),k.notify(this,"value"))}connectedCallback(){super.connectedCallback(),this.freeform&&(this.value="",this.hidden=!0,this.selected=!1)}constructor(){super(),this.id=Oe("option-"),this.initialValue="",this.multiple=!1,this.elementInternals=this.attachInternals(),this._value=this.initialValue,this.elementInternals.role="option"}setFormValue(e,o){if(this.disabled){this.elementInternals.setFormValue(null);return}this.elementInternals.setFormValue(e,e??o)}toggleSelected(e=!this.selected){this.selected=e}};l([p({attribute:"current-selected",mode:"boolean"})],te.prototype,"currentSelected",void 0);l([p({attribute:"selected",mode:"boolean"})],te.prototype,"defaultSelected",void 0);l([N],te.prototype,"descriptionSlot",void 0);l([N],te.prototype,"disabled",void 0);l([p({attribute:"disabled",mode:"boolean"})],te.prototype,"disabledAttribute",void 0);l([p({attribute:"form"})],te.prototype,"formAttribute",void 0);l([p({mode:"boolean"})],te.prototype,"freeform",void 0);l([p({attribute:"id"})],te.prototype,"id",void 0);l([p({attribute:"value",mode:"fromView"})],te.prototype,"initialValue",void 0);l([N],te.prototype,"multiple",void 0);l([p],te.prototype,"name",void 0);l([N],te.prototype,"start",void 0);l([p({attribute:"text",mode:"fromView"})],te.prototype,"textAttribute",void 0);te.define(Bs);var $s=`${f.prefix}-checkbox`;var Ns=m`
  ${E("inline-flex")}

  :host {
    --size: 16px;
    background-color: ${D};
    border-radius: ${Qe};
    border: ${T} solid ${se};
    box-sizing: border-box;
    cursor: pointer;
    position: relative;
    width: var(--size);
  }

  :host,
  .indeterminate-indicator,
  .checked-indicator {
    aspect-ratio: 1;
  }

  :host(:hover) {
    border-color: ${Ce};
  }

  :host(:active) {
    border-color: ${Te};
  }

  :host(${A}:hover) {
    background-color: ${$t};
    border-color: ${ti};
  }

  :host(${A}:active) {
    background-color: ${Nt};
    border-color: ${dr};
  }

  :host(:focus-visible) {
    outline: none;
  }

  :host(:not([slot='input']))::after {
    content: '';
    position: absolute;
    inset: -8px;
    box-sizing: border-box;
    outline: none;
    border: ${ce} solid ${j};
    border-radius: ${I};
  }

  :host(:not([slot='input']):focus-visible)::after {
    border-color: ${He};
  }

  .indeterminate-indicator,
  .checked-indicator {
    color: ${xe};
    inset: 0;
    margin: auto;
    position: absolute;
  }

  ::slotted([slot='checked-indicator']),
  .checked-indicator {
    fill: currentColor;
    display: inline-flex;
    flex: 1 0 auto;
    width: 12px;
  }

  :host(:not(${A})) *:is(::slotted([slot='checked-indicator']), .checked-indicator) {
    display: none;
  }

  :host(${A}),
  :host(${gt}) {
    border-color: ${Se};
  }

  :host(${A}),
  :host(${gt}) .indeterminate-indicator {
    background-color: ${Je};
  }

  :host(${gt}) .indeterminate-indicator {
    border-radius: ${Qe};
    position: absolute;
    width: calc(var(--size) / 2);
    inset: 0;
  }

  :host([size='large']) {
    --size: 20px;
  }

  :host([size='large']) ::slotted([slot='checked-indicator']),
  :host([size='large']) .checked-indicator {
    width: 16px;
  }

  :host([shape='circular']),
  :host([shape='circular']) .indeterminate-indicator {
    border-radius: ${it};
  }

  :host(${v}),
  :host(${v}${A}) {
    background-color: ${Re};
    border-color: ${J};
  }

  :host(${v}) {
    cursor: unset;
  }

  :host(${v}${gt}) .indeterminate-indicator {
    background-color: ${J};
  }

  :host(${v}${A}) .checked-indicator {
    color: ${J};
  }

  @media (forced-colors: active) {
    :host {
      border-color: FieldText;
    }

    :host(:not([slot='input']:focus-visible))::after {
      border-color: Canvas;
    }

    :host(:not(${v}):hover),
    :host(${A}:not(${v}):hover),
    :host(:not([slot='input']):focus-visible)::after {
      border-color: Highlight;
    }

    .indeterminate-indicator,
    .checked-indicator {
      color: HighlightText;
    }

    :host(${A}),
    :host(${gt}) .indeterminate-indicator {
      background-color: FieldText;
    }

    :host(${A}:not(${v}):hover),
    :host(${gt}:not(${v}):hover) .indeterminate-indicator {
      background-color: Highlight;
    }

    :host(${v}) {
      border-color: GrayText;
    }

    :host(${v}${gt}) .indeterminate-indicator {
      background-color: GrayText;
    }

    :host(${v}),
    :host(${v}${A}) .checked-indicator {
      color: GrayText;
    }
  }
`;var pd=x.partial(`
    <svg
        fill="currentColor"
        aria-hidden="true"
        class="checked-indicator"
        width="1em"
        height="1em"
        viewBox="0 0 12 12"
        xmlns="http://www.w3.org/2000/svg">
            <path d="M9.76 3.2c.3.29.32.76.04 1.06l-4.25 4.5a.75.75 0 0 1-1.08.02L2.22 6.53a.75.75 0 0 1 1.06-1.06l1.7 1.7L8.7 3.24a.75.75 0 0 1 1.06-.04Z" fill="currentColor"></path>
    </svg>
`),hd=x.partial(`
    <span class="indeterminate-indicator"></span>
`);function gd(t={}){return x`
    <template
      @click="${(e,o)=>e.clickHandler(o.event)}"
      @input="${(e,o)=>e.inputHandler(o.event)}"
      @keydown="${(e,o)=>e.keydownHandler(o.event)}"
      @keyup="${(e,o)=>e.keyupHandler(o.event)}"
    >
      <slot name="checked-indicator">${be(t.checkedIndicator)}</slot>
      <slot name="indeterminate-indicator">${be(t.indeterminateIndicator)}</slot>
    </template>
  `}var ws=gd({checkedIndicator:pd,indeterminateIndicator:hd});var Ps={name:$s,registry:f.registry,styles:Ns,template:ws};var $o=class extends ke{indeterminateChanged(e,o){this.setAriaChecked(),M(this.elementInternals,"indeterminate",o)}constructor(){super(),this.elementInternals.role="checkbox"}setAriaChecked(e=this.checked){if(this.indeterminate){this.elementInternals.ariaChecked="mixed";return}super.setAriaChecked(e)}toggleChecked(e=!this.checked){this.indeterminate=!1,super.toggleChecked(e)}};l([N],$o.prototype,"indeterminate",void 0);$o.define(Ps);var ft={modal:"modal",nonModal:"non-modal",alert:"alert"};var Fs=`${f.prefix}-dialog`;var Cs=m`
  @layer base {
    :host {
      --dialog-backdrop: ${Ka};
      --dialog-starting-scale: 0.85;
    }

    ::backdrop {
      background: var(--dialog-backdrop, rgba(0, 0, 0, 0.4));
    }

    dialog {
      background: ${D};
      border-radius: ${ki};
      border: none;
      box-shadow: ${Ai};
      color: ${G};
      max-height: 100vh;
      padding: 0;
      width: 100%;
      max-width: 600px;
    }

    :host([type='non-modal']) dialog {
      inset: 0;
      z-index: 2;
      overflow: auto;
    }

    @supports (max-height: 1dvh) {
      dialog {
        max-height: 100dvh;
      }
    }
  }

  @layer animations {
    /* Disable animations for reduced motion */
    @media (prefers-reduced-motion: no-preference) {
      dialog,
      ::backdrop {
        transition: display allow-discrete, opacity, overlay allow-discrete, scale;
        transition-duration: ${Oi};
        transition-timing-function: ${ut};
        /* Set opacity to 0 when closed */
        opacity: 0;
      }
      ::backdrop {
        transition-timing-function: ${Ei};
      }

      /* Set opacity to 1 when open */
      [open],
      [open]::backdrop {
        opacity: 1;
      }

      /* Exit styles for dialog */
      dialog:not([open]) {
        /* Make small when leaving */
        scale: var(--dialog-starting-scale);
        /* Faster leaving the stage then entering */
        transition-timing-function: ${dt};
      }
    }

    @starting-style {
      [open],
      [open]::backdrop {
        opacity: 0;
      }

      dialog {
        scale: var(--dialog-starting-scale);
      }
    }
  }

  @media (forced-colors: active) {
    @layer base {
      dialog {
        border: ${T} solid ${j};
      }
    }
  }
`;var Ts=x`
  <dialog
    class="dialog"
    part="dialog"
    aria-modal="${t=>t.dialogModal}"
    aria-describedby="${t=>t.dialogDescribedby}"
    aria-labelledby="${t=>t.dialogLabelledby}"
    aria-label="${t=>t.dialogLabel}"
    role="${t=>t.dialogRole}"
    @click="${(t,e)=>t.clickHandler(e.event)}"
    @cancel="${t=>t.hide()}"
    ${V("dialog")}
  >
    <div tabindex="-1"></div>
    <slot></slot>
  </dialog>
`;var As={name:Fs,registry:f.registry,styles:Cs,template:Ts};var ve=class extends z{constructor(){super(...arguments),this.emitToggle=()=>{this.$emit("toggle",{oldState:this.dialog.open?"closed":"open",newState:this.dialog.open?"open":"closed"})}}get dialogDescribedby(){if(this.dialog)return this.ariaDescribedby}get dialogLabel(){if(this.dialog)return this.ariaLabel}get dialogLabelledby(){if(this.dialog)return this.ariaLabelledby}get dialogModal(){if(this.dialog&&this.type!==ft.nonModal)return!0}get dialogRole(){if(this.dialog&&this.type===ft.alert)return"alertdialog"}connectedCallback(){super.connectedCallback(),C.enqueue(()=>{this.type=this.type??ft.modal})}emitBeforeToggle(){this.$emit("beforetoggle",{oldState:this.dialog.open?"open":"closed",newState:this.dialog.open?"closed":"open"})}show(){C.enqueue(()=>{this.emitBeforeToggle(),this.type===ft.alert||this.type===ft.modal?this.dialog.showModal():this.type===ft.nonModal&&this.dialog.show(),this.querySelector("[autofocus]")?.focus?.(),this.emitToggle()})}hide(){this.emitBeforeToggle(),this.dialog.close(),this.emitToggle()}clickHandler(e){return this.dialog.open&&this.type!==ft.alert&&e.target===this.dialog&&this.hide(),!0}};l([N],ve.prototype,"dialog",void 0);l([p({attribute:"aria-describedby"})],ve.prototype,"ariaDescribedby",void 0);l([p({attribute:"aria-labelledby"})],ve.prototype,"ariaLabelledby",void 0);l([p({attribute:"aria-label"})],ve.prototype,"ariaLabel",void 0);l([p],ve.prototype,"type",void 0);l([Le],ve.prototype,"dialogDescribedby",null);l([Le],ve.prototype,"dialogLabel",null);l([Le],ve.prototype,"dialogLabelledby",null);l([Le],ve.prototype,"dialogModal",null);l([Le],ve.prototype,"dialogRole",null);ve.define(As);var Hs=`${f.prefix}-badge`;var Is=m.partial`
  ${E("inline-flex")} :host {
    position: relative;
    box-sizing: border-box;
    align-items: center;
    justify-content: center;
    font-family: ${w};
    font-weight: ${le};
    font-size: ${Q};
    line-height: ${Z};
    min-width: 20px;
    height: 20px;
    padding-inline: calc(${me} + ${q});
    border-radius: ${it};
    border-color: ${j};
    background-color: ${sr};
    color: ${Ye};
    contain: content;
  }

  ::slotted(svg) {
    font-size: 12px;
  }

  :host(:not([appearance='ghost']))::after {
    position: absolute;
    content: '';
    top: 0;
    left: 0;
    bottom: 0;
    right: 0;
    border-style: solid;
    border-width: ${T};
    border-color: inherit;
    border-radius: inherit;
  }
`,zs=m.partial`
  :host([size='tiny']) {
    width: 6px;
    height: 6px;
    font-size: 4px;
    line-height: 4px;
    padding-inline: 0;
    min-width: unset;
  }
  :host([size='tiny']) ::slotted(svg) {
    font-size: 6px;
  }
  :host([size='extra-small']) {
    width: 10px;
    height: 10px;
    font-size: 6px;
    line-height: 6px;
    padding-inline: 0;
    min-width: unset;
  }
  :host([size='extra-small']) ::slotted(svg) {
    font-size: 10px;
  }
  :host([size='small']) {
    min-width: 16px;
    height: 16px;
    font-size: ${mo};
    line-height: ${bo};
    padding-inline: calc(${q} + ${q});
  }
  :host([size='small']) ::slotted(svg) {
    font-size: 12px;
  }
  :host([size='large']) {
    min-width: 24px;
    height: 24px;
    font-size: ${Q};
    line-height: ${Z};
    padding-inline: calc(${me} + ${q});
  }
  :host([size='large']) ::slotted(svg) {
    font-size: 16px;
  }
  :host([size='extra-large']) {
    min-width: 32px;
    height: 32px;
    font-size: ${Q};
    line-height: ${Z};
    padding-inline: calc(${de} + ${q});
  }
  :host([size='extra-large']) ::slotted(svg) {
    font-size: 20px;
  }
`,Os=m.partial`
  :host([color='danger']) {
    background-color: ${ur};
    color: ${Ye};
  }

  :host([color='important']) {
    background-color: ${G};
    color: ${D};
  }

  :host([color='informative']) {
    background-color: ${Ga};
    color: ${K};
  }

  :host([color='severe']) {
    background-color: ${hr};
    color: ${Ye};
  }

  :host([color='subtle']) {
    background-color: ${D};
    color: ${G};
  }

  :host([color='success']) {
    background-color: ${pr};
    color: ${Ye};
  }

  :host([color='warning']) {
    background-color: ${bi};
    color: ${ja};
  }
`,Es=m.partial`
  :host([appearance='ghost']) {
    color: ${go};
    background-color: initial;
  }

  :host([appearance='ghost'][color='danger']) {
    color: ${fn};
  }

  :host([appearance='ghost'][color='important']) {
    color: ${G};
  }

  :host([appearance='ghost'][color='informative']) {
    color: ${K};
  }

  :host([appearance='ghost'][color='severe']) {
    color: ${mn};
  }

  :host([appearance='ghost'][color='subtle']) {
    color: ${xe};
  }

  :host([appearance='ghost'][color='success']) {
    color: ${pi};
  }

  :host([appearance='ghost'][color='warning']) {
    color: ${gr};
  }
`,Ds=m.partial`
  :host([appearance='outline']) {
    border-color: currentColor;
    color: ${go};
    background-color: initial;
  }

  :host([appearance='outline'][color='danger']) {
    color: ${fn};
  }

  :host([appearance='outline'][color='important']) {
    color: ${K};
    border-color: ${se};
  }

  :host([appearance='outline'][color='informative']) {
    color: ${K};
    border-color: ${Dt};
  }

  :host([appearance='outline'][color='severe']) {
    color: ${mn};
  }

  :host([appearance='outline'][color='subtle']) {
    color: ${_a};
  }

  :host([appearance='outline'][color='success']) {
    color: ${ui};
  }

  :host([appearance='outline'][color='warning']) {
    color: ${gr};
  }
`,Ls=m.partial`
  :host([appearance='tint']) {
    background-color: ${Qa};
    color: ${Va};
    border-color: ${cr};
  }

  :host([appearance='tint'][color='danger']) {
    background-color: ${ai};
    color: ${si};
    border-color: ${ii};
  }

  :host([appearance='tint'][color='important']) {
    background-color: ${K};
    color: ${D};
    border-color: ${j};
  }

  :host([appearance='tint'][color='informative']) {
    background-color: ${Wa};
    color: ${K};
    border-color: ${Dt};
  }

  :host([appearance='tint'][color='severe']) {
    background-color: ${hi};
    color: ${fi};
    border-color: ${gi};
  }

  :host([appearance='tint'][color='subtle']) {
    background-color: ${D};
    color: ${K};
    border-color: ${Dt};
  }

  :host([appearance='tint'][color='success']) {
    background-color: ${li};
    color: ${di};
    border-color: ${ci};
  }

  :host([appearance='tint'][color='warning']) {
    background-color: ${mi};
    color: ${gr};
    border-color: ${vi};
  }
`;var Ms=m`
  :host([shape='square']) {
    border-radius: ${at};
  }

  :host([shape='rounded']) {
    border-radius: ${I};
  }

  :host([shape='rounded']:is([size='tiny'], [size='extra-small'], [size='small'])) {
    border-radius: ${Qe};
  }

  ${Ls}
  ${Ds}
  ${Es}
  ${Os}
  ${zs}
  ${Is}

  @media (forced-colors: active) {
    :host,
    :host([appearance='outline']),
    :host([appearance='tint']) {
      border-color: CanvasText;
    }
  }
`;function fd(t={}){return x`
    ${ht(t)}
    <slot>${be(t.defaultContent)}</slot>
    ${jt(t)}
  `}var Rs=fd();var _s={name:Hs,registry:f.registry,styles:Ms,template:Rs};var No=class extends z{};Wt(No,pt);No.define(_s);var Vs=`${f.prefix}-spinner`;var js=m`
  ${E("inline-flex")}

  :host {
    --duration: 1.5s;
    --indicatorSize: ${yr};
    --size: 32px;
    height: var(--size);
    width: var(--size);
    contain: strict;
    content-visibility: auto;
  }

  :host([size='tiny']) {
    --indicatorSize: ${ce};
    --size: 20px;
  }
  :host([size='extra-small']) {
    --indicatorSize: ${ce};
    --size: 24px;
  }
  :host([size='small']) {
    --indicatorSize: ${ce};
    --size: 28px;
  }
  :host([size='large']) {
    --indicatorSize: ${yr};
    --size: 36px;
  }
  :host([size='extra-large']) {
    --indicatorSize: ${yr};
    --size: 40px;
  }
  :host([size='huge']) {
    --indicatorSize: ${Hi};
    --size: 44px;
  }

  .progress,
  .background,
  .spinner,
  .start,
  .end,
  .indicator {
    position: absolute;
    inset: 0;
  }

  .progress,
  .spinner,
  .indicator {
    animation: none var(--duration) infinite ${Vt};
  }

  .progress {
    animation-timing-function: linear;
    animation-name: spin-linear;
  }

  .background {
    border: var(--indicatorSize) solid ${cr};
    border-radius: 50%;
  }

  :host([appearance='inverted']) .background {
    border-color: rgba(255, 255, 255, 0.2);
  }

  .spinner {
    animation-name: spin-swing;
  }

  .start {
    overflow: hidden;
    right: 50%;
  }

  .end {
    overflow: hidden;
    left: 50%;
  }

  .indicator {
    color: ${lr};
    box-sizing: border-box;
    border-radius: 50%;
    border: var(--indicatorSize) solid transparent;
    border-block-start-color: currentcolor;
    border-right-color: currentcolor;
  }

  :host([appearance='inverted']) .indicator {
    color: ${ei};
  }

  .start .indicator {
    rotate: 135deg; /* Starts 9 o'clock */
    inset: 0 -100% 0 0;
    animation-name: spin-start;
  }

  .end .indicator {
    rotate: 135deg; /* Ends at 3 o'clock */
    inset: 0 0 0 -100%;
    animation-name: spin-end;
  }

  @keyframes spin-linear {
    100% {
      transform: rotate(360deg);
    }
  }

  @keyframes spin-swing {
    0% {
      transform: rotate(-135deg);
    }
    50% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(225deg);
    }
  }

  @keyframes spin-start {
    0%,
    100% {
      transform: rotate(0deg);
    }
    50% {
      transform: rotate(-80deg);
    }
  }

  @keyframes spin-end {
    0%,
    100% {
      transform: rotate(0deg);
    }
    50% {
      transform: rotate(70deg);
    }
  }

  @media (forced-colors: active) {
    .background {
      display: none;
    }
    .indicator {
      border-color: Canvas;
      border-block-start-color: Highlight;
      border-right-color: Highlight;
    }
  }
`;var Ws=x`
  <slot name="indicator">
    <div class="background"></div>
    <div class="progress">
      <div class="spinner">
        <div class="start">
          <div class="indicator"></div>
        </div>
        <div class="end">
          <div class="indicator"></div>
        </div>
      </div>
    </div>
  </slot>
`;var Gs={name:Vs,registry:f.registry,styles:js,template:Ws};var wr=class extends z{constructor(){super(),this.elementInternals=this.attachInternals(),this.elementInternals.role="progressbar"}};var Pr=class extends wr{};Pr.define(Gs);var Xs=`${f.prefix}-progress-bar`;var qs=m`
  ${E("block")}

  :host {
    width: 100%;
    height: 2px;
    overflow-x: hidden;
    background-color: ${ar};
    border-radius: ${I};
    contain: content;

    @supports (width: attr(value type(<number>))) {
      --max: attr(max type(<number>), 100);
      --min: attr(min type(<number>), 0);
      --value: attr(value type(<number>), 0);
      --indicator-width: clamp(0%, calc((var(--value) - var(--min)) / (var(--max) - var(--min)) * 100%), 100%);
    }
  }

  :host([thickness='large']) {
    height: 4px;
  }

  :host([shape='square']) {
    border-radius: ${at};
  }

  .indicator {
    background-color: ${Je};
    border-radius: inherit;
    height: 100%;
  }

  :host([value]) .indicator {
    transition: all 0.2s ease-in-out;

    @supports (width: attr(value type(<number>))) {
      width: var(--indicator-width);
    }
  }

  :host(:not([value])) .indicator {
    position: relative;
    width: 33%;
    background-image: linear-gradient(
      to right,
      ${ar} 0%,
      ${Y} 50%,
      ${ar} 100%
    );
    animation-name: indeterminate;
    animation-duration: 3s;
    animation-timing-function: linear;
    animation-iteration-count: infinite;
  }

  :host([validation-state='error']) .indicator {
    background-color: ${ur};
  }

  :host([validation-state='warning']) .indicator {
    background-color: ${hr};
  }

  :host([validation-state='success']) .indicator {
    background-color: ${pr};
  }

  @layer animations {
    /* Disable animations for reduced motion */
    @media (prefers-reduced-motion: no-preference) {
      :host([value]) {
        transition: none;
      }
      :host(:not([value])) .indicator {
        animation-duration: 0.01ms;
        animation-iteration-count: 1;
      }
    }
  }

  @keyframes indeterminate {
    0% {
      inset-inline-start: -33%;
    }
    100% {
      inset-inline-start: 100%;
    }
  }

  @media (forced-colors: active) {
    :host {
      background-color: CanvasText;
    }
    .indicator,
    :host(:is([validation-state='success'], [validation-state='warning'], [validation-state='error'])) .indicator {
      background-color: Highlight;
    }
  }
`;function md(){return x` <div class="indicator" part="indicator" ${V("indicator")}></div> `}var Us=md();var Ks={name:Xs,registry:f.registry,styles:qs,template:Us};var mt=class extends z{indicatorChanged(){this.setIndicatorWidth()}valueChanged(e,o){this.elementInternals&&(this.elementInternals.ariaValueNow=typeof o=="number"?`${o}`:null),this.setIndicatorWidth()}minChanged(e,o){this.elementInternals&&(this.elementInternals.ariaValueMin=typeof o=="number"?`${o}`:null),this.setIndicatorWidth()}maxChanged(e,o){this.elementInternals&&(this.elementInternals.ariaValueMax=typeof o=="number"?`${o}`:null),this.setIndicatorWidth()}constructor(){super(),this.elementInternals=this.attachInternals(),this.elementInternals.role="progressbar"}setIndicatorWidth(){CSS.supports("width: attr(value type(<number>))")||C.enqueue(()=>{if(typeof this.value!="number"){this.indicator?.style.removeProperty("width");return}let e=this.min??0,o=this.max??100,r=this.value??0,n=o-e,a=n===0?0:Math.fround((r-e)/n*100);this.indicator?.style.setProperty("width",`${a}%`)})}};l([N],mt.prototype,"indicator",void 0);l([p({converter:pe})],mt.prototype,"value",void 0);l([p({converter:pe})],mt.prototype,"min",void 0);l([p({converter:pe})],mt.prototype,"max",void 0);var Fr=class extends mt{};Fr.define(Ks);var Ys={horizontal:"horizontal",vertical:"vertical"};var Xt={separator:"separator",presentation:"presentation"},xn=Ys;var Js=`${f.prefix}-divider`;var Qs=m`
  ${E("flex")}

  :host {
    --_vertical-min-height: 10px;

    contain: content;
  }

  :host::after,
  :host::before {
    align-self: center;
    background: ${Dt};
    box-sizing: border-box;
    content: '';
    display: flex;
    flex-grow: 1;
    height: ${T};
  }

  :host([inset]) {
    padding: 0 12px;
  }

  :host ::slotted(*) {
    color: ${St};
    font-family: ${w};
    font-size: ${Q};
    font-weight: ${oe};
    margin: 0;
    padding: 0 12px;
  }

  :host([align-content='start'])::before,
  :host([align-content='end'])::after {
    flex-basis: 12px;
    flex-grow: 0;
    flex-shrink: 0;
  }

  :host([orientation='vertical']) {
    align-items: center;
    flex-direction: column;
    height: 100%;
  }

  :host([orientation='vertical'][inset])::before {
    margin-top: 12px;
  }

  :host([orientation='vertical'][inset])::after {
    margin-bottom: 12px;
  }

  :host([orientation='vertical'])::before,
  :host([orientation='vertical'])::after {
    width: ${T};
    min-height: var(--_vertical-min-height);
    height: 100%;
  }

  /**
   * Use @supports to avoid the scoped styles from applying in Safari. Because
   * Safari supports @scope but ':scope:has(*)' would select a host with no
   * children.
   */
  @supports not selector(:host(:has(*))) {
    @scope {
      :scope:has(*) {
        --_vertical-min-height: 20px;
      }
    }
  }

  :host(:has(*)) {
    --_vertical-min-height: 20px;
  }

  :host([orientation='vertical']) ::slotted(*) {
    display: flex;
    flex-direction: column;
    padding: 12px 0;
    line-height: 20px;
  }

  :host([orientation='vertical'][align-content='start'])::before {
    min-height: 8px;
  }
  :host([orientation='vertical'][align-content='end'])::after {
    min-height: 8px;
  }

  :host([appearance='strong'])::before,
  :host([appearance='strong'])::after {
    background: ${Ae};
  }
  :host([appearance='strong']) ::slotted(*) {
    color: ${G};
  }
  :host([appearance='brand'])::before,
  :host([appearance='brand'])::after {
    background: ${lr};
  }
  :host([appearance='brand']) ::slotted(*) {
    color: ${go};
  }
  :host([appearance='subtle'])::before,
  :host([appearance='subtle'])::after {
    background: ${Za};
  }
  :host([appearance='subtle']) ::slotted(*) {
    color: ${K};
  }

  @media (forced-colors: active) {
    :host([appearance='strong'])::before,
    :host([appearance='strong'])::after,
    :host([appearance='brand'])::before,
    :host([appearance='brand'])::after,
    :host([appearance='subtle'])::before,
    :host([appearance='subtle'])::after,
    :host::after,
    :host::before {
      background: WindowText;
      color: WindowText;
    }
  }
`;function bd(){return x`<slot></slot>`}var Zs=bd();var el={name:Js,registry:f.registry,styles:Qs,template:Zs};var qt=class extends z{constructor(){super(...arguments),this.elementInternals=this.attachInternals()}connectedCallback(){super.connectedCallback(),this.elementInternals.role=this.role??Xt.separator,this.role!==Xt.presentation&&(this.elementInternals.ariaOrientation=this.orientation??xn.horizontal)}roleChanged(e,o){this.$fastController.isConnected&&(this.elementInternals.role=`${o??Xt.separator}`),o===Xt.presentation&&(this.elementInternals.ariaOrientation=null)}orientationChanged(e,o){this.elementInternals.ariaOrientation=this.role!==Xt.presentation?o??null:null,ji(this.elementInternals,e,o,xn)}};l([p],qt.prototype,"role",void 0);l([p],qt.prototype,"orientation",void 0);var Cr=class extends qt{};Cr.define(el);var tl=`${f.prefix}-tooltip`;var ol=m`
  ${E("inline-flex")}

  :host(:not(:popover-open)) {
    display: none;
  }

  :host {
    --position-area: block-start;
    --position-try-options: flip-block;
    --block-offset: ${_e};
    --inline-offset: ${me};
    background: ${D};
    border-radius: ${I};
    border: 1px solid ${j};
    box-sizing: border-box;
    color: ${G};
    display: inline-flex;
    filter: drop-shadow(0 0 2px ${ri}) drop-shadow(0 4px 8px ${ni});
    font-family: ${w};
    font-size: ${Q};
    inset: unset;
    line-height: ${Z};
    margin: unset; /* Remove browser default for [popover] */
    max-width: 240px;
    overflow: visible;
    padding: 4px ${st} 6px;
    position: absolute;
    position-area: var(--position-area);
    position-try-fallbacks: var(--position-try-options);
    width: auto;
    z-index: 1;
  }

  @supports (inset-area: block-start) {
    :host {
      inset-area: var(--position-area);
      position-try-fallbacks: var(--position-try-options);
    }
  }

  :host(:is([positioning^='above'], [positioning^='below'], :not([positioning]))) {
    margin-block: var(--block-offset);
  }

  :host(:is([positioning^='before'], [positioning^='after'])) {
    margin-inline: var(--inline-offset);
    --position-try-options: flip-inline;
  }

  :host([positioning='above-start']) {
    --position-area: block-start span-inline-end;
  }
  :host([positioning='above']) {
    --position-area: block-start;
  }
  :host([positioning='above-end']) {
    --position-area: block-start span-inline-start;
  }
  :host([positioning='below-start']) {
    --position-area: block-end span-inline-end;
  }
  :host([positioning='below']) {
    --position-area: block-end;
  }
  :host([positioning='below-end']) {
    --position-area: block-end span-inline-start;
  }
  :host([positioning='before-top']) {
    --position-area: inline-start span-block-end;
  }
  :host([positioning='before']) {
    --position-area: inline-start;
  }
  :host([positioning='before-bottom']) {
    --position-area: inline-start span-block-start;
  }
  :host([positioning='after-top']) {
    --position-area: inline-end span-block-end;
  }
  :host([positioning='after']) {
    --position-area: inline-end;
  }
  :host([positioning='after-bottom']) {
    --position-area: inline-end span-block-start;
  }
`;var rl=x`
  <template>
    <slot></slot>
  </template>
`;var nl={name:tl,registry:f.registry,styles:ol,template:rl};var bt=class extends z{positioningChanged(){this.setFallbackStyles()}get anchorElement(){let e=this.getRootNode();return(e instanceof ShadowRoot?e:document).getElementById(this.anchor??"")}constructor(){super(),this.elementInternals=this.attachInternals(),this.id=Oe("tooltip-"),this.defaultDelay=250,this.anchor="",this.anchorPositioningStyleElement=null,this.mouseenterAnchorHandler=()=>this.showTooltip(this.delay),this.mouseleaveAnchorHandler=()=>this.hideTooltip(this.delay),this.focusAnchorHandler=()=>this.showTooltip(0),this.blurAnchorHandler=()=>this.hideTooltip(0),this.anchorPositioningReady=!1,this.elementInternals.role="tooltip"}connectedCallback(){if(super.connectedCallback(),this.popover??="auto",this.ariaHidden??="true",!this.anchorElement)return;let e=this.anchorElement.style.anchorName||`--${this.anchor}`,o=this.anchorElement.getAttribute("aria-describedby");if(this.anchorElement.setAttribute("aria-describedby",o?`${o} ${this.id}`:this.id),this.anchorElement.addEventListener("focus",this.focusAnchorHandler),this.anchorElement.addEventListener("blur",this.blurAnchorHandler),this.anchorElement.addEventListener("mouseenter",this.mouseenterAnchorHandler),this.anchorElement.addEventListener("mouseleave",this.mouseleaveAnchorHandler),Gt){_i||(this.anchorElement.style.anchorName=e,this.style.positionAnchor=e);return}C.enqueue(()=>this.setFallbackStyles())}disconnectedCallback(){if(this.anchorElement?.removeEventListener("focus",this.focusAnchorHandler),this.anchorElement?.removeEventListener("blur",this.blurAnchorHandler),this.anchorElement?.removeEventListener("mouseenter",this.mouseenterAnchorHandler),this.anchorElement?.removeEventListener("mouseleave",this.mouseleaveAnchorHandler),this.anchorElement){let o=(this.anchorElement.getAttribute("aria-describedby")??"").trim().split(/\s+/).filter(r=>r!==this.id);o.length?this.anchorElement.setAttribute("aria-describedby",o.join(" ")):this.anchorElement.removeAttribute("aria-describedby")}super.disconnectedCallback()}showTooltip(e=this.defaultDelay){if(!this.anchorPositioningReady){this.setFallbackStyles().then(()=>{this.showTooltip(e)});return}setTimeout(()=>{this.setAttribute("aria-hidden","false"),this.showPopover()},e)}hideTooltip(e=this.defaultDelay){setTimeout(()=>{if(this.matches(":hover")||this.anchorElement?.matches(":hover")){this.hideTooltip(e);return}this.setAttribute("aria-hidden","true"),this.hidePopover()},e)}async setFallbackStyles(){if(Gt){this.anchorPositioningReady=!0;return}if(!this.anchorElement)return;let e=this.anchorElement.style.anchorName||`--${this.anchor}`;this.anchorPositioningStyleElement||(this.anchorPositioningStyleElement=document.createElement("style"),document.head.append(this.anchorPositioningStyleElement));let[o,r]=this.positioning?.split("-")??[];r||((o==="above"||o==="below")&&(r="centerX"),(o==="before"||o==="after")&&(r="centerY"));let n={above:"bottom: anchor(top);",below:"top: anchor(bottom);",before:"right: anchor(left);",after:"left: anchor(right);"},a=n[o]??n.above,i={start:"left: anchor(left);",end:"right: anchor(right);",top:"top: anchor(top);",bottom:"bottom: anchor(bottom);",centerX:"left: anchor(center); translate: -50% 0;",centerY:"top: anchor(center); translate: 0 -50%;"},c=i[r]??i.centerX;this.anchorPositioningStyleElement.textContent=`
      #${this.anchor} {
        anchor-name: ${e};
      }
      #${this.id} {
        inset: unset;
        position-anchor: ${e};
        position: fixed;
        ${a}
        ${c}
      }
    `,window.CSS_ANCHOR_POLYFILL&&(await window.CSS_ANCHOR_POLYFILL({elements:[this.anchorPositioningStyleElement]}),this.anchorPositioningReady=!0)}};l([p],bt.prototype,"id",void 0);l([p({converter:pe})],bt.prototype,"delay",void 0);l([p],bt.prototype,"positioning",void 0);l([p],bt.prototype,"anchor",void 0);bt.define(nl);var vd="adoptedStyleSheets"in document,yd="CSSScopeRule"in window,al=new WeakMap,il=new Map,Po=new WeakMap,Sn=new WeakMap,wo=new CSSStyleSheet;function ll(t,e=document){if(!(!e||!$d(e))){if(!vd||e instanceof HTMLElement&&!e.shadowRoot&&!yd){let o=e===document?document.documentElement:e;Cd(t,o);return}[document,document.documentElement,document.body].includes(e)?Nd(t):wd(t,e)}}var kd=/^[a-zA-Z_-][a-zA-Z0-9_-]*$/;function xd(t){return kd.test(t)?t:""}var Sd=/(;|{|}|\/\*|\*\/|@import|url\s*\(|expression\s*\(|javascript:)/i;function Bd(t){return Sd.test(t)?"":t}function Bn(t){let e=al.get(t);return e===void 0&&(e=Object.keys(t).reduce((o,r)=>{let n=xd(r),a=Bd(t[r].toString());return n&&a?`${o}--${n}:${a};`:o},""),al.set(t,e)),e}function $d(t){return[document,document.documentElement].includes(t)||t instanceof HTMLElement&&!!t.closest("body")}function Nd(t){if(t===null){document.adoptedStyleSheets.includes(wo)&&wo.replaceSync("");return}wo.replaceSync(`
    html {
      ${Bn(t)}
    }
  `),document.adoptedStyleSheets.includes(wo)||document.adoptedStyleSheets.push(wo)}function wd(t,e){if(t===null){e.shadowRoot&&Po.has(e)?Po.get(e).replaceSync(""):(delete e.dataset.fluentTheme,sl(e));return}e.shadowRoot?Pd(e).replaceSync(`
      :host {
        ${Bn(t)}
      }
    `):(e.dataset.fluentTheme=Fd(Bn(t)),sl(e))}function Pd(t){if(!Po.has(t)){let e=new CSSStyleSheet;Po.set(t,e),t.shadowRoot?.adoptedStyleSheets.push(e)}return Po.get(t)}function Fd(t){let e=il.get(t);if(e===void 0){e=Oe("fluent-theme-");let o=new CSSStyleSheet;il.set(t,e),o.replaceSync(`
      @scope ([data-fluent-theme="${e}"]) {
        :scope {
          ${t}
        }
      }
    `),document.adoptedStyleSheets.push(o)}return e}function Cd(t,e){let o;if(t===null){if(!Sn.has(e))return;o=Sn.get(e)}else Sn.set(e,t),o=t;for(let[r,n]of Object.entries(o))t===null?e.style.removeProperty(`--${r}`):e.style.setProperty(`--${r}`,n.toString())}var{userAgent:Td}=navigator,Ad=/\bAppleWebKit\/[\d+\.]+\b/.test(Td);function sl(t){if(!Ad)return;let e="visibility",o="hidden",r=t.style.getPropertyValue(e);t.style.setProperty(e,o),C.process(),t.style.setProperty(e,r)}var s={2:"#050505",4:"#0a0a0a",6:"#0f0f0f",8:"#141414",10:"#1a1a1a",12:"#1f1f1f",14:"#242424",16:"#292929",18:"#2e2e2e",20:"#333333",22:"#383838",24:"#3d3d3d",26:"#424242",28:"#474747",30:"#4d4d4d",32:"#525252",34:"#575757",36:"#5c5c5c",38:"#616161",40:"#666666",42:"#6b6b6b",44:"#707070",46:"#757575",48:"#7a7a7a",50:"#808080",52:"#858585",54:"#8a8a8a",56:"#8f8f8f",58:"#949494",60:"#999999",62:"#9e9e9e",64:"#a3a3a3",66:"#a8a8a8",68:"#adadad",70:"#b3b3b3",72:"#b8b8b8",74:"#bdbdbd",76:"#c2c2c2",78:"#c7c7c7",80:"#cccccc",82:"#d1d1d1",84:"#d6d6d6",86:"#dbdbdb",88:"#e0e0e0",90:"#e6e6e6",92:"#ebebeb",94:"#f0f0f0",96:"#f5f5f5",98:"#fafafa",99:"#fcfcfc"},ee={5:"rgba(255, 255, 255, 0.05)",10:"rgba(255, 255, 255, 0.1)",20:"rgba(255, 255, 255, 0.2)",30:"rgba(255, 255, 255, 0.3)",40:"rgba(255, 255, 255, 0.4)",50:"rgba(255, 255, 255, 0.5)",60:"rgba(255, 255, 255, 0.6)",70:"rgba(255, 255, 255, 0.7)",80:"rgba(255, 255, 255, 0.8)",90:"rgba(255, 255, 255, 0.9)"},ye={5:"rgba(0, 0, 0, 0.05)",10:"rgba(0, 0, 0, 0.1)",20:"rgba(0, 0, 0, 0.2)",30:"rgba(0, 0, 0, 0.3)",40:"rgba(0, 0, 0, 0.4)",50:"rgba(0, 0, 0, 0.5)",60:"rgba(0, 0, 0, 0.6)",70:"rgba(0, 0, 0, 0.7)",80:"rgba(0, 0, 0, 0.8)",90:"rgba(0, 0, 0, 0.9)"},cl={5:"rgba(26, 26, 26, 0.05)",10:"rgba(26, 26, 26, 0.1)",20:"rgba(26, 26, 26, 0.2)",30:"rgba(26, 26, 26, 0.3)",40:"rgba(26, 26, 26, 0.4)",50:"rgba(26, 26, 26, 0.5)",60:"rgba(26, 26, 26, 0.6)",70:"rgba(26, 26, 26, 0.7)",80:"rgba(26, 26, 26, 0.8)",90:"rgba(26, 26, 26, 0.9)"},dl={5:"rgba(31, 31, 31, 0.05)",10:"rgba(31, 31, 31, 0.1)",20:"rgba(31, 31, 31, 0.2)",30:"rgba(31, 31, 31, 0.3)",40:"rgba(31, 31, 31, 0.4)",50:"rgba(31, 31, 31, 0.5)",60:"rgba(31, 31, 31, 0.6)",70:"rgba(31, 31, 31, 0.7)",80:"rgba(31, 31, 31, 0.8)",90:"rgba(31, 31, 31, 0.9)"},$n={5:"rgba(36, 36, 36, 0.05)",10:"rgba(36, 36, 36, 0.1)",20:"rgba(36, 36, 36, 0.2)",30:"rgba(36, 36, 36, 0.3)",40:"rgba(36, 36, 36, 0.4)",50:"rgba(36, 36, 36, 0.5)",60:"rgba(36, 36, 36, 0.6)",70:"rgba(36, 36, 36, 0.7)",80:"rgba(36, 36, 36, 0.8)",90:"rgba(36, 36, 36, 0.9)"},b="#ffffff",Ut="#000000";var ul={shade50:"#130204",shade40:"#230308",shade30:"#420610",shade20:"#590815",shade10:"#690a19",primary:"#750b1c",tint10:"#861b2c",tint20:"#962f3f",tint30:"#ac4f5e",tint40:"#d69ca5",tint50:"#e9c7cd",tint60:"#f9f0f2"};var Nn={shade50:"#200205",shade40:"#3b0509",shade30:"#6e0811",shade20:"#960b18",shade10:"#b10e1c",primary:"#c50f1f",tint10:"#cc2635",tint20:"#d33f4c",tint30:"#dc626d",tint40:"#eeacb2",tint50:"#f6d1d5",tint60:"#fdf3f4"},pl={shade50:"#210809",shade40:"#3f1011",shade30:"#751d1f",shade20:"#9f282b",shade10:"#bc2f32",primary:"#d13438",tint10:"#d7494c",tint20:"#dc5e62",tint30:"#e37d80",tint40:"#f1bbbc",tint50:"#f8dadb",tint60:"#fdf6f6"},hl={shade50:"#230900",shade40:"#411200",shade30:"#7a2101",shade20:"#a62d01",shade10:"#c43501",primary:"#da3b01",tint10:"#de501c",tint20:"#e36537",tint30:"#e9835e",tint40:"#f4bfab",tint50:"#f9dcd1",tint60:"#fdf6f3"};var gl={shade50:"#200d03",shade40:"#3d1805",shade30:"#712d09",shade20:"#9a3d0c",shade10:"#b6480e",primary:"#ca5010",tint10:"#d06228",tint20:"#d77440",tint30:"#df8e64",tint40:"#efc4ad",tint50:"#f7dfd2",tint60:"#fdf7f4"},fl={shade50:"#271002",shade40:"#4a1e04",shade30:"#8a3707",shade20:"#bc4b09",shade10:"#de590b",primary:"#f7630c",tint10:"#f87528",tint20:"#f98845",tint30:"#faa06b",tint40:"#fdcfb4",tint50:"#fee5d7",tint60:"#fff9f5"},ml={shade50:"#291600",shade40:"#4d2a00",shade30:"#8f4e00",shade20:"#c26a00",shade10:"#e67e00",primary:"#ff8c00",tint10:"#ff9a1f",tint20:"#ffa83d",tint30:"#ffba66",tint40:"#ffddb3",tint50:"#ffedd6",tint60:"#fffaf5"},bl={shade50:"#251a00",shade40:"#463100",shade30:"#835b00",shade20:"#b27c00",shade10:"#d39300",primary:"#eaa300",tint10:"#edad1c",tint20:"#efb839",tint30:"#f2c661",tint40:"#f9e2ae",tint50:"#fcefd3",tint60:"#fefbf4"},vl={shade50:"#282400",shade40:"#4c4400",shade30:"#817400",shade20:"#c0ad00",shade10:"#e4cc00",primary:"#fde300",tint10:"#fde61e",tint20:"#fdea3d",tint30:"#feee66",tint40:"#fef7b2",tint50:"#fffad6",tint60:"#fffef5"},yl={shade50:"#1f1900",shade40:"#3a2f00",shade30:"#6c5700",shade20:"#937700",shade10:"#ae8c00",primary:"#c19c00",tint10:"#c8a718",tint20:"#d0b232",tint30:"#dac157",tint40:"#ecdfa5",tint50:"#f5eece",tint60:"#fdfbf2"},kl={shade50:"#181202",shade40:"#2e2103",shade30:"#553e06",shade20:"#745408",shade10:"#89640a",primary:"#986f0b",tint10:"#a47d1e",tint20:"#b18c34",tint30:"#c1a256",tint40:"#e0cea2",tint50:"#efe4cb",tint60:"#fbf8f2"},xl={shade50:"#170e07",shade40:"#2b1a0e",shade30:"#50301a",shade20:"#6c4123",shade10:"#804d29",primary:"#8e562e",tint10:"#9c663f",tint20:"#a97652",tint30:"#bb8f6f",tint40:"#ddc3b0",tint50:"#edded3",tint60:"#faf7f4"};var Sl={shade50:"#0c1501",shade40:"#162702",shade30:"#294903",shade20:"#376304",shade10:"#427505",primary:"#498205",tint10:"#599116",tint20:"#6ba02b",tint30:"#85b44c",tint40:"#bdd99b",tint50:"#dbebc7",tint60:"#f6faf0"},Bl={shade50:"#002111",shade40:"#003d20",shade30:"#00723b",shade20:"#009b51",shade10:"#00b85f",primary:"#00cc6a",tint10:"#19d279",tint20:"#34d889",tint30:"#5ae0a0",tint40:"#a8f0cd",tint50:"#cff7e4",tint60:"#f3fdf8"},$l={shade50:"#031a02",shade40:"#063004",shade30:"#0b5a08",shade20:"#0e7a0b",shade10:"#11910d",primary:"#13a10e",tint10:"#27ac22",tint20:"#3db838",tint30:"#5ec75a",tint40:"#a7e3a5",tint50:"#cef0cd",tint60:"#f2fbf2"},wn={shade50:"#031403",shade40:"#052505",shade30:"#094509",shade20:"#0c5e0c",shade10:"#0e700e",primary:"#107c10",tint10:"#218c21",tint20:"#359b35",tint30:"#54b054",tint40:"#9fd89f",tint50:"#c9eac9",tint60:"#f1faf1"},Nl={shade50:"#021102",shade40:"#032003",shade30:"#063b06",shade20:"#085108",shade10:"#0a5f0a",primary:"#0b6a0b",tint10:"#1a7c1a",tint20:"#2d8e2d",tint30:"#4da64d",tint40:"#9ad29a",tint50:"#c6e7c6",tint60:"#f0f9f0"},wl={shade50:"#001d1f",shade40:"#00373a",shade30:"#00666d",shade20:"#008b94",shade10:"#00a5af",primary:"#00b7c3",tint10:"#18bfca",tint20:"#32c8d1",tint30:"#58d3db",tint40:"#a6e9ed",tint50:"#cef3f5",tint60:"#f2fcfd"},Pl={shade50:"#001516",shade40:"#012728",shade30:"#02494c",shade20:"#026467",shade10:"#037679",primary:"#038387",tint10:"#159195",tint20:"#2aa0a4",tint30:"#4cb4b7",tint40:"#9bd9db",tint50:"#c7ebec",tint60:"#f0fafa"};var Fl={shade50:"#000f12",shade40:"#001b22",shade30:"#00333f",shade20:"#004555",shade10:"#005265",primary:"#005b70",tint10:"#0f6c81",tint20:"#237d92",tint30:"#4496a9",tint40:"#94c8d4",tint50:"#c3e1e8",tint60:"#eff7f9"};var Cl={shade50:"#001322",shade40:"#002440",shade30:"#004377",shade20:"#005ba1",shade10:"#006cbf",primary:"#0078d4",tint10:"#1a86d9",tint20:"#3595de",tint30:"#5caae5",tint40:"#a9d3f2",tint50:"#d0e7f8",tint60:"#f3f9fd"},Tl={shade50:"#000c16",shade40:"#00172a",shade30:"#002c4e",shade20:"#003b6a",shade10:"#00467e",primary:"#004e8c",tint10:"#125e9a",tint20:"#286fa8",tint30:"#4a89ba",tint40:"#9abfdc",tint50:"#c7dced",tint60:"#f0f6fa"};var Al={shade50:"#0d1126",shade40:"#182047",shade30:"#2c3c85",shade20:"#3c51b4",shade10:"#4760d5",primary:"#4f6bed",tint10:"#637cef",tint20:"#778df1",tint30:"#93a4f4",tint40:"#c8d1fa",tint50:"#e1e6fc",tint60:"#f7f9fe"},Hl={shade50:"#00061d",shade40:"#000c36",shade30:"#001665",shade20:"#001e89",shade10:"#0023a2",primary:"#0027b4",tint10:"#173bbd",tint20:"#3050c6",tint30:"#546fd2",tint40:"#a3b2e8",tint50:"#ccd5f3",tint60:"#f2f4fc"},Il={shade50:"#120f25",shade40:"#221d46",shade30:"#3f3682",shade20:"#5649b0",shade10:"#6656d1",primary:"#7160e8",tint10:"#8172eb",tint20:"#9184ee",tint30:"#a79cf1",tint40:"#d2ccf8",tint50:"#e7e4fb",tint60:"#f9f8fe"},zl={shade50:"#0f0717",shade40:"#1c0e2b",shade30:"#341a51",shade20:"#46236e",shade10:"#532982",primary:"#5c2e91",tint10:"#6b3f9e",tint20:"#7c52ab",tint30:"#9470bd",tint40:"#c6b1de",tint50:"#e0d3ed",tint60:"#f7f4fb"};var Ol={shade50:"#160418",shade40:"#29072e",shade30:"#4c0d55",shade20:"#671174",shade10:"#7a1589",primary:"#881798",tint10:"#952aa4",tint20:"#a33fb1",tint30:"#b55fc1",tint40:"#d9a7e0",tint50:"#eaceef",tint60:"#faf2fb"},El={shade50:"#1f091d",shade40:"#3a1136",shade30:"#6d2064",shade20:"#932b88",shade10:"#af33a1",primary:"#c239b3",tint10:"#c94cbc",tint20:"#d161c4",tint30:"#da7ed0",tint40:"#edbbe7",tint50:"#f5daf2",tint60:"#fdf5fc"},Dl={shade50:"#1c0b1f",shade40:"#35153a",shade30:"#63276d",shade20:"#863593",shade10:"#9f3faf",primary:"#b146c2",tint10:"#ba58c9",tint20:"#c36bd1",tint30:"#cf87da",tint40:"#e6bfed",tint50:"#f2dcf5",tint60:"#fcf6fd"},Ll={shade50:"#24091b",shade40:"#441232",shade30:"#80215d",shade20:"#ad2d7e",shade10:"#cd3595",primary:"#e43ba6",tint10:"#e750b0",tint20:"#ea66ba",tint30:"#ef85c8",tint40:"#f7c0e3",tint50:"#fbddf0",tint60:"#fef6fb"};var Ml={shade50:"#1f0013",shade40:"#390024",shade30:"#6b0043",shade20:"#91005a",shade10:"#ac006b",primary:"#bf0077",tint10:"#c71885",tint20:"#ce3293",tint30:"#d957a8",tint40:"#eca5d1",tint50:"#f5cee6",tint60:"#fcf2f9"},Rl={shade50:"#13000c",shade40:"#240017",shade30:"#43002b",shade20:"#5a003b",shade10:"#6b0045",primary:"#77004d",tint10:"#87105d",tint20:"#98246f",tint30:"#ad4589",tint40:"#d696c0",tint50:"#e9c4dc",tint60:"#faf0f6"},_l={shade50:"#141313",shade40:"#252323",shade30:"#444241",shade20:"#5d5958",shade10:"#6e6968",primary:"#7a7574",tint10:"#8a8584",tint20:"#9a9594",tint30:"#afabaa",tint40:"#d7d4d4",tint50:"#eae8e8",tint60:"#faf9f9"},Vl={shade50:"#0f0e0e",shade40:"#1c1b1a",shade30:"#343231",shade20:"#474443",shade10:"#54514f",primary:"#5d5a58",tint10:"#706d6b",tint20:"#84817e",tint30:"#9e9b99",tint40:"#cecccb",tint50:"#e5e4e3",tint60:"#f8f8f8"};var jl={shade50:"#111314",shade40:"#1f2426",shade30:"#3b4447",shade20:"#505c60",shade10:"#5f6d71",primary:"#69797e",tint10:"#79898d",tint20:"#89989d",tint30:"#a0adb2",tint40:"#cdd6d8",tint50:"#e4e9ea",tint60:"#f8f9fa"},Wl={shade50:"#090a0b",shade40:"#111315",shade30:"#202427",shade20:"#2b3135",shade10:"#333a3f",primary:"#394146",tint10:"#4d565c",tint20:"#626c72",tint30:"#808a90",tint40:"#bcc3c7",tint50:"#dbdfe1",tint60:"#f6f7f8"};var $={red:pl,green:wn,darkOrange:hl,yellow:vl,berry:El,lightGreen:$l,marigold:bl},je={darkRed:ul,cranberry:Nn,pumpkin:gl,peach:ml,gold:yl,brass:kl,brown:xl,forest:Sl,seafoam:Bl,darkGreen:Nl,lightTeal:wl,teal:Pl,steel:Fl,blue:Cl,royalBlue:Tl,cornflower:Al,navy:Hl,lavender:Il,purple:zl,grape:Ol,lilac:Dl,pink:Ll,magenta:Ml,plum:Rl,beige:_l,mink:Vl,platinum:jl,anchor:Wl},S={cranberry:Nn,green:wn,orange:fl};var Tr=["red","green","darkOrange","yellow","berry","lightGreen","marigold"],Ar=["darkRed","cranberry","pumpkin","peach","gold","brass","brown","forest","seafoam","darkGreen","lightTeal","teal","steel","blue","royalBlue","cornflower","navy","lavender","purple","grape","lilac","pink","magenta","plum","beige","mink","platinum","anchor"];var ne={success:"green",warning:"orange",danger:"cranberry"};var Fo=Tr.reduce((t,e)=>{let o=e.slice(0,1).toUpperCase()+e.slice(1),r={[`colorPalette${o}Background1`]:$[e].tint60,[`colorPalette${o}Background2`]:$[e].tint40,[`colorPalette${o}Background3`]:$[e].primary,[`colorPalette${o}Foreground1`]:$[e].shade10,[`colorPalette${o}Foreground2`]:$[e].shade30,[`colorPalette${o}Foreground3`]:$[e].primary,[`colorPalette${o}BorderActive`]:$[e].primary,[`colorPalette${o}Border1`]:$[e].tint40,[`colorPalette${o}Border2`]:$[e].primary};return Object.assign(t,r)},{});Fo.colorPaletteYellowForeground1=$.yellow.shade30;Fo.colorPaletteRedForegroundInverted=$.red.tint20;Fo.colorPaletteGreenForegroundInverted=$.green.tint20;Fo.colorPaletteYellowForegroundInverted=$.yellow.tint40;var Hd=Ar.reduce((t,e)=>{let o=e.slice(0,1).toUpperCase()+e.slice(1),r={[`colorPalette${o}Background2`]:je[e].tint40,[`colorPalette${o}Foreground2`]:je[e].shade30,[`colorPalette${o}BorderActive`]:je[e].primary};return Object.assign(t,r)},{}),Gl={...Fo,...Hd},Pt=Object.entries(ne).reduce((t,[e,o])=>{let r=e.slice(0,1).toUpperCase()+e.slice(1),n={[`colorStatus${r}Background1`]:S[o].tint60,[`colorStatus${r}Background2`]:S[o].tint40,[`colorStatus${r}Background3`]:S[o].primary,[`colorStatus${r}Foreground1`]:S[o].shade10,[`colorStatus${r}Foreground2`]:S[o].shade30,[`colorStatus${r}Foreground3`]:S[o].primary,[`colorStatus${r}ForegroundInverted`]:S[o].tint30,[`colorStatus${r}BorderActive`]:S[o].primary,[`colorStatus${r}Border1`]:S[o].tint40,[`colorStatus${r}Border2`]:S[o].primary};return Object.assign(t,n)},{});Pt.colorStatusDangerBackground3Hover=S[ne.danger].shade10;Pt.colorStatusDangerBackground3Pressed=S[ne.danger].shade20;Pt.colorStatusWarningForeground1=S[ne.warning].shade20;Pt.colorStatusWarningForeground3=S[ne.warning].shade20;Pt.colorStatusWarningBorder2=S[ne.warning].shade20;var Xl=t=>({colorNeutralForeground1:s[14],colorNeutralForeground1Hover:s[14],colorNeutralForeground1Pressed:s[14],colorNeutralForeground1Selected:s[14],colorNeutralForeground2:s[26],colorNeutralForeground2Hover:s[14],colorNeutralForeground2Pressed:s[14],colorNeutralForeground2Selected:s[14],colorNeutralForeground2BrandHover:t[80],colorNeutralForeground2BrandPressed:t[70],colorNeutralForeground2BrandSelected:t[80],colorNeutralForeground3:s[38],colorNeutralForeground3Hover:s[26],colorNeutralForeground3Pressed:s[26],colorNeutralForeground3Selected:s[26],colorNeutralForeground3BrandHover:t[80],colorNeutralForeground3BrandPressed:t[70],colorNeutralForeground3BrandSelected:t[80],colorNeutralForeground4:s[44],colorNeutralForeground5:s[38],colorNeutralForeground5Hover:s[14],colorNeutralForeground5Pressed:s[14],colorNeutralForeground5Selected:s[14],colorNeutralForegroundDisabled:s[74],colorNeutralForegroundInvertedDisabled:ee[40],colorBrandForegroundLink:t[70],colorBrandForegroundLinkHover:t[60],colorBrandForegroundLinkPressed:t[40],colorBrandForegroundLinkSelected:t[70],colorNeutralForeground2Link:s[26],colorNeutralForeground2LinkHover:s[14],colorNeutralForeground2LinkPressed:s[14],colorNeutralForeground2LinkSelected:s[14],colorCompoundBrandForeground1:t[80],colorCompoundBrandForeground1Hover:t[70],colorCompoundBrandForeground1Pressed:t[60],colorBrandForeground1:t[80],colorBrandForeground2:t[70],colorBrandForeground2Hover:t[60],colorBrandForeground2Pressed:t[30],colorNeutralForeground1Static:s[14],colorNeutralForegroundStaticInverted:b,colorNeutralForegroundInverted:b,colorNeutralForegroundInvertedHover:b,colorNeutralForegroundInvertedPressed:b,colorNeutralForegroundInvertedSelected:b,colorNeutralForegroundInverted2:b,colorNeutralForegroundOnBrand:b,colorNeutralForegroundInvertedLink:b,colorNeutralForegroundInvertedLinkHover:b,colorNeutralForegroundInvertedLinkPressed:b,colorNeutralForegroundInvertedLinkSelected:b,colorBrandForegroundInverted:t[100],colorBrandForegroundInvertedHover:t[110],colorBrandForegroundInvertedPressed:t[100],colorBrandForegroundOnLight:t[80],colorBrandForegroundOnLightHover:t[70],colorBrandForegroundOnLightPressed:t[50],colorBrandForegroundOnLightSelected:t[60],colorNeutralBackground1:b,colorNeutralBackground1Hover:s[96],colorNeutralBackground1Pressed:s[88],colorNeutralBackground1Selected:s[92],colorNeutralBackground2:s[98],colorNeutralBackground2Hover:s[94],colorNeutralBackground2Pressed:s[86],colorNeutralBackground2Selected:s[90],colorNeutralBackground3:s[96],colorNeutralBackground3Hover:s[92],colorNeutralBackground3Pressed:s[84],colorNeutralBackground3Selected:s[88],colorNeutralBackground4:s[94],colorNeutralBackground4Hover:s[98],colorNeutralBackground4Pressed:s[96],colorNeutralBackground4Selected:b,colorNeutralBackground5:s[92],colorNeutralBackground5Hover:s[96],colorNeutralBackground5Pressed:s[94],colorNeutralBackground5Selected:s[98],colorNeutralBackground6:s[90],colorNeutralBackground7:"#00000000",colorNeutralBackground7Hover:s[92],colorNeutralBackground7Pressed:s[84],colorNeutralBackground7Selected:"#00000000",colorNeutralBackground8:s[99],colorNeutralBackgroundInverted:s[16],colorNeutralBackgroundInvertedHover:s[24],colorNeutralBackgroundInvertedPressed:s[12],colorNeutralBackgroundInvertedSelected:s[22],colorNeutralBackgroundStatic:s[20],colorNeutralBackgroundAlpha:ee[50],colorNeutralBackgroundAlpha2:ee[80],colorSubtleBackground:"transparent",colorSubtleBackgroundHover:s[96],colorSubtleBackgroundPressed:s[88],colorSubtleBackgroundSelected:s[92],colorSubtleBackgroundLightAlphaHover:ee[70],colorSubtleBackgroundLightAlphaPressed:ee[50],colorSubtleBackgroundLightAlphaSelected:"transparent",colorSubtleBackgroundInverted:"transparent",colorSubtleBackgroundInvertedHover:ye[10],colorSubtleBackgroundInvertedPressed:ye[30],colorSubtleBackgroundInvertedSelected:ye[20],colorTransparentBackground:"transparent",colorTransparentBackgroundHover:"transparent",colorTransparentBackgroundPressed:"transparent",colorTransparentBackgroundSelected:"transparent",colorNeutralBackgroundDisabled:s[94],colorNeutralBackgroundDisabled2:b,colorNeutralBackgroundInvertedDisabled:ee[10],colorNeutralStencil1:s[90],colorNeutralStencil2:s[98],colorNeutralStencil1Alpha:ye[10],colorNeutralStencil2Alpha:ye[5],colorBackgroundOverlay:ye[40],colorScrollbarOverlay:ye[50],colorBrandBackground:t[80],colorBrandBackgroundHover:t[70],colorBrandBackgroundPressed:t[40],colorBrandBackgroundSelected:t[60],colorCompoundBrandBackground:t[80],colorCompoundBrandBackgroundHover:t[70],colorCompoundBrandBackgroundPressed:t[60],colorBrandBackgroundStatic:t[80],colorBrandBackground2:t[160],colorBrandBackground2Hover:t[150],colorBrandBackground2Pressed:t[130],colorBrandBackground3Static:t[60],colorBrandBackground4Static:t[40],colorBrandBackgroundInverted:b,colorBrandBackgroundInvertedHover:t[160],colorBrandBackgroundInvertedPressed:t[140],colorBrandBackgroundInvertedSelected:t[150],colorNeutralCardBackground:s[98],colorNeutralCardBackgroundHover:b,colorNeutralCardBackgroundPressed:s[96],colorNeutralCardBackgroundSelected:s[92],colorNeutralCardBackgroundDisabled:s[94],colorNeutralStrokeAccessible:s[38],colorNeutralStrokeAccessibleHover:s[34],colorNeutralStrokeAccessiblePressed:s[30],colorNeutralStrokeAccessibleSelected:t[80],colorNeutralStroke1:s[82],colorNeutralStroke1Hover:s[78],colorNeutralStroke1Pressed:s[70],colorNeutralStroke1Selected:s[74],colorNeutralStroke2:s[88],colorNeutralStroke3:s[94],colorNeutralStroke4:s[92],colorNeutralStroke4Hover:s[88],colorNeutralStroke4Pressed:s[84],colorNeutralStroke4Selected:s[92],colorNeutralStrokeSubtle:s[88],colorNeutralStrokeOnBrand:b,colorNeutralStrokeOnBrand2:b,colorNeutralStrokeOnBrand2Hover:b,colorNeutralStrokeOnBrand2Pressed:b,colorNeutralStrokeOnBrand2Selected:b,colorBrandStroke1:t[80],colorBrandStroke2:t[140],colorBrandStroke2Hover:t[120],colorBrandStroke2Pressed:t[80],colorBrandStroke2Contrast:t[140],colorCompoundBrandStroke:t[80],colorCompoundBrandStrokeHover:t[70],colorCompoundBrandStrokePressed:t[60],colorNeutralStrokeDisabled:s[88],colorNeutralStrokeDisabled2:s[92],colorNeutralStrokeInvertedDisabled:ee[40],colorTransparentStroke:"transparent",colorTransparentStrokeInteractive:"transparent",colorTransparentStrokeDisabled:"transparent",colorNeutralStrokeAlpha:ye[5],colorNeutralStrokeAlpha2:ee[20],colorStrokeFocus1:b,colorStrokeFocus2:Ut,colorNeutralShadowAmbient:"rgba(0,0,0,0.12)",colorNeutralShadowKey:"rgba(0,0,0,0.14)",colorNeutralShadowAmbientLighter:"rgba(0,0,0,0.06)",colorNeutralShadowKeyLighter:"rgba(0,0,0,0.07)",colorNeutralShadowAmbientDarker:"rgba(0,0,0,0.20)",colorNeutralShadowKeyDarker:"rgba(0,0,0,0.24)",colorBrandShadowAmbient:"rgba(0,0,0,0.30)",colorBrandShadowKey:"rgba(0,0,0,0.25)"});var Co={borderRadiusNone:"0",borderRadiusSmall:"2px",borderRadiusMedium:"4px",borderRadiusLarge:"6px",borderRadiusXLarge:"8px",borderRadius2XLarge:"12px",borderRadius3XLarge:"16px",borderRadius4XLarge:"24px",borderRadius5XLarge:"32px",borderRadius6XLarge:"40px",borderRadiusCircular:"10000px"};var Hr={curveAccelerateMax:"cubic-bezier(0.9,0.1,1,0.2)",curveAccelerateMid:"cubic-bezier(1,0,1,1)",curveAccelerateMin:"cubic-bezier(0.8,0,0.78,1)",curveDecelerateMax:"cubic-bezier(0.1,0.9,0.2,1)",curveDecelerateMid:"cubic-bezier(0,0,0,1)",curveDecelerateMin:"cubic-bezier(0.33,0,0.1,1)",curveEasyEaseMax:"cubic-bezier(0.8,0,0.2,1)",curveEasyEase:"cubic-bezier(0.33,0,0.67,1)",curveLinear:"cubic-bezier(0,0,1,1)"};var Ir={durationUltraFast:"50ms",durationFaster:"100ms",durationFast:"150ms",durationNormal:"200ms",durationGentle:"250ms",durationSlow:"300ms",durationSlower:"400ms",durationUltraSlow:"500ms"};var To={fontSizeBase100:"10px",fontSizeBase200:"12px",fontSizeBase300:"14px",fontSizeBase400:"16px",fontSizeBase500:"20px",fontSizeBase600:"24px",fontSizeHero700:"28px",fontSizeHero800:"32px",fontSizeHero900:"40px",fontSizeHero1000:"68px"},Ao={lineHeightBase100:"14px",lineHeightBase200:"16px",lineHeightBase300:"20px",lineHeightBase400:"22px",lineHeightBase500:"28px",lineHeightBase600:"32px",lineHeightHero700:"36px",lineHeightHero800:"40px",lineHeightHero900:"52px",lineHeightHero1000:"92px"},Ho={fontWeightRegular:400,fontWeightMedium:500,fontWeightSemibold:600,fontWeightBold:700},Io={fontFamilyBase:"'Segoe UI', 'Segoe UI Web (West European)', -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', sans-serif",fontFamilyMonospace:"Consolas, 'Courier New', Courier, monospace",fontFamilyNumeric:"Bahnschrift, 'Segoe UI', 'Segoe UI Web (West European)', -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', sans-serif"};var R={none:"0",xxs:"2px",xs:"4px",sNudge:"6px",s:"8px",mNudge:"10px",m:"12px",l:"16px",xl:"20px",xxl:"24px",xxxl:"32px"},zr={spacingHorizontalNone:R.none,spacingHorizontalXXS:R.xxs,spacingHorizontalXS:R.xs,spacingHorizontalSNudge:R.sNudge,spacingHorizontalS:R.s,spacingHorizontalMNudge:R.mNudge,spacingHorizontalM:R.m,spacingHorizontalL:R.l,spacingHorizontalXL:R.xl,spacingHorizontalXXL:R.xxl,spacingHorizontalXXXL:R.xxxl},Or={spacingVerticalNone:R.none,spacingVerticalXXS:R.xxs,spacingVerticalXS:R.xs,spacingVerticalSNudge:R.sNudge,spacingVerticalS:R.s,spacingVerticalMNudge:R.mNudge,spacingVerticalM:R.m,spacingVerticalL:R.l,spacingVerticalXL:R.xl,spacingVerticalXXL:R.xxl,spacingVerticalXXXL:R.xxxl};var zo={strokeWidthThin:"1px",strokeWidthThick:"2px",strokeWidthThicker:"3px",strokeWidthThickest:"4px"};function Kt(t,e,o=""){return{[`shadow2${o}`]:`0 0 2px ${t}, 0 1px 2px ${e}`,[`shadow4${o}`]:`0 0 2px ${t}, 0 2px 4px ${e}`,[`shadow8${o}`]:`0 0 2px ${t}, 0 4px 8px ${e}`,[`shadow16${o}`]:`0 0 2px ${t}, 0 8px 16px ${e}`,[`shadow28${o}`]:`0 0 8px ${t}, 0 14px 28px ${e}`,[`shadow64${o}`]:`0 0 8px ${t}, 0 32px 64px ${e}`}}var ql=t=>{let e=Xl(t);return{...Co,...To,...Ao,...Io,...Ho,...zo,...zr,...Or,...Ir,...Hr,...e,...Gl,...Pt,...Kt(e.colorNeutralShadowAmbient,e.colorNeutralShadowKey),...Kt(e.colorBrandShadowAmbient,e.colorBrandShadowKey,"Brand")}};var Er={10:"#061724",20:"#082338",30:"#0a2e4a",40:"#0c3b5e",50:"#0e4775",60:"#0f548c",70:"#115ea3",80:"#0f6cbd",90:"#2886de",100:"#479ef5",110:"#62abf5",120:"#77b7f7",130:"#96c6fa",140:"#b4d6fa",150:"#cfe4fa",160:"#ebf3fc"};var We=Tr.reduce((t,e)=>{let o=e.slice(0,1).toUpperCase()+e.slice(1),r={[`colorPalette${o}Background1`]:$[e].shade40,[`colorPalette${o}Background2`]:$[e].shade30,[`colorPalette${o}Background3`]:$[e].primary,[`colorPalette${o}Foreground1`]:$[e].tint30,[`colorPalette${o}Foreground2`]:$[e].tint40,[`colorPalette${o}Foreground3`]:$[e].tint20,[`colorPalette${o}BorderActive`]:$[e].tint30,[`colorPalette${o}Border1`]:$[e].primary,[`colorPalette${o}Border2`]:$[e].tint20};return Object.assign(t,r)},{});We.colorPaletteRedForeground3=$.red.tint30;We.colorPaletteRedBorder2=$.red.tint30;We.colorPaletteGreenForeground3=$.green.tint40;We.colorPaletteGreenBorder2=$.green.tint40;We.colorPaletteDarkOrangeForeground3=$.darkOrange.tint30;We.colorPaletteDarkOrangeBorder2=$.darkOrange.tint30;We.colorPaletteRedForegroundInverted=$.red.primary;We.colorPaletteGreenForegroundInverted=$.green.primary;We.colorPaletteYellowForegroundInverted=$.yellow.shade30;var Pn=Ar.reduce((t,e)=>{let o=e.slice(0,1).toUpperCase()+e.slice(1),r={[`colorPalette${o}Background2`]:je[e].shade30,[`colorPalette${o}Foreground2`]:je[e].tint40,[`colorPalette${o}BorderActive`]:je[e].tint30};return Object.assign(t,r)},{});Pn.colorPaletteDarkRedBackground2=je.darkRed.shade20;Pn.colorPalettePlumBackground2=je.plum.shade20;var Ul={...We,...Pn},Ze=Object.entries(ne).reduce((t,[e,o])=>{let r=e.slice(0,1).toUpperCase()+e.slice(1),n={[`colorStatus${r}Background1`]:S[o].shade40,[`colorStatus${r}Background2`]:S[o].shade30,[`colorStatus${r}Background3`]:S[o].primary,[`colorStatus${r}Foreground1`]:S[o].tint30,[`colorStatus${r}Foreground2`]:S[o].tint40,[`colorStatus${r}Foreground3`]:S[o].tint20,[`colorStatus${r}BorderActive`]:S[o].tint30,[`colorStatus${r}ForegroundInverted`]:S[o].shade10,[`colorStatus${r}Border1`]:S[o].primary,[`colorStatus${r}Border2`]:S[o].tint20};return Object.assign(t,n)},{});Ze.colorStatusDangerBackground3Hover=S[ne.danger].shade10;Ze.colorStatusDangerBackground3Pressed=S[ne.danger].shade20;Ze.colorStatusDangerForeground3=S[ne.danger].tint40;Ze.colorStatusDangerBorder2=S[ne.danger].tint30;Ze.colorStatusSuccessForeground3=S[ne.success].tint40;Ze.colorStatusSuccessBorder2=S[ne.success].tint40;Ze.colorStatusWarningForegroundInverted=S[ne.warning].shade20;var Yt=ql(Er);var Kl=t=>({colorNeutralForeground1:b,colorNeutralForeground1Hover:b,colorNeutralForeground1Pressed:b,colorNeutralForeground1Selected:b,colorNeutralForeground2:s[84],colorNeutralForeground2Hover:b,colorNeutralForeground2Pressed:b,colorNeutralForeground2Selected:b,colorNeutralForeground2BrandHover:t[100],colorNeutralForeground2BrandPressed:t[90],colorNeutralForeground2BrandSelected:t[100],colorNeutralForeground3:s[68],colorNeutralForeground3Hover:s[84],colorNeutralForeground3Pressed:s[84],colorNeutralForeground3Selected:s[84],colorNeutralForeground3BrandHover:t[100],colorNeutralForeground3BrandPressed:t[90],colorNeutralForeground3BrandSelected:t[100],colorNeutralForeground4:s[60],colorNeutralForeground5:s[68],colorNeutralForeground5Hover:b,colorNeutralForeground5Pressed:b,colorNeutralForeground5Selected:b,colorNeutralForegroundDisabled:s[36],colorNeutralForegroundInvertedDisabled:ee[40],colorBrandForegroundLink:t[100],colorBrandForegroundLinkHover:t[110],colorBrandForegroundLinkPressed:t[90],colorBrandForegroundLinkSelected:t[100],colorNeutralForeground2Link:s[84],colorNeutralForeground2LinkHover:b,colorNeutralForeground2LinkPressed:b,colorNeutralForeground2LinkSelected:b,colorCompoundBrandForeground1:t[100],colorCompoundBrandForeground1Hover:t[110],colorCompoundBrandForeground1Pressed:t[90],colorBrandForeground1:t[100],colorBrandForeground2:t[110],colorBrandForeground2Hover:t[130],colorBrandForeground2Pressed:t[160],colorNeutralForeground1Static:s[14],colorNeutralForegroundStaticInverted:b,colorNeutralForegroundInverted:s[14],colorNeutralForegroundInvertedHover:s[14],colorNeutralForegroundInvertedPressed:s[14],colorNeutralForegroundInvertedSelected:s[14],colorNeutralForegroundInverted2:s[14],colorNeutralForegroundOnBrand:b,colorNeutralForegroundInvertedLink:b,colorNeutralForegroundInvertedLinkHover:b,colorNeutralForegroundInvertedLinkPressed:b,colorNeutralForegroundInvertedLinkSelected:b,colorBrandForegroundInverted:t[80],colorBrandForegroundInvertedHover:t[70],colorBrandForegroundInvertedPressed:t[60],colorBrandForegroundOnLight:t[80],colorBrandForegroundOnLightHover:t[70],colorBrandForegroundOnLightPressed:t[50],colorBrandForegroundOnLightSelected:t[60],colorNeutralBackground1:s[16],colorNeutralBackground1Hover:s[24],colorNeutralBackground1Pressed:s[12],colorNeutralBackground1Selected:s[22],colorNeutralBackground2:s[12],colorNeutralBackground2Hover:s[20],colorNeutralBackground2Pressed:s[8],colorNeutralBackground2Selected:s[18],colorNeutralBackground3:s[8],colorNeutralBackground3Hover:s[16],colorNeutralBackground3Pressed:s[4],colorNeutralBackground3Selected:s[14],colorNeutralBackground4:s[4],colorNeutralBackground4Hover:s[12],colorNeutralBackground4Pressed:Ut,colorNeutralBackground4Selected:s[10],colorNeutralBackground5:Ut,colorNeutralBackground5Hover:s[8],colorNeutralBackground5Pressed:s[2],colorNeutralBackground5Selected:s[6],colorNeutralBackground6:s[20],colorNeutralBackground7:"#00000000",colorNeutralBackground7Hover:s[10],colorNeutralBackground7Pressed:s[4],colorNeutralBackground7Selected:"#00000000",colorNeutralBackground8:s[16],colorNeutralBackgroundInverted:b,colorNeutralBackgroundInvertedHover:s[96],colorNeutralBackgroundInvertedPressed:s[88],colorNeutralBackgroundInvertedSelected:s[92],colorNeutralBackgroundStatic:s[24],colorNeutralBackgroundAlpha:cl[50],colorNeutralBackgroundAlpha2:dl[70],colorSubtleBackground:"transparent",colorSubtleBackgroundHover:s[22],colorSubtleBackgroundPressed:s[18],colorSubtleBackgroundSelected:s[20],colorSubtleBackgroundLightAlphaHover:$n[80],colorSubtleBackgroundLightAlphaPressed:$n[50],colorSubtleBackgroundLightAlphaSelected:"transparent",colorSubtleBackgroundInverted:"transparent",colorSubtleBackgroundInvertedHover:ye[10],colorSubtleBackgroundInvertedPressed:ye[30],colorSubtleBackgroundInvertedSelected:ye[20],colorTransparentBackground:"transparent",colorTransparentBackgroundHover:"transparent",colorTransparentBackgroundPressed:"transparent",colorTransparentBackgroundSelected:"transparent",colorNeutralBackgroundDisabled:s[8],colorNeutralBackgroundDisabled2:s[16],colorNeutralBackgroundInvertedDisabled:ee[10],colorNeutralStencil1:s[34],colorNeutralStencil2:s[20],colorNeutralStencil1Alpha:ee[10],colorNeutralStencil2Alpha:ee[5],colorBackgroundOverlay:ye[50],colorScrollbarOverlay:ee[60],colorBrandBackground:t[70],colorBrandBackgroundHover:t[80],colorBrandBackgroundPressed:t[40],colorBrandBackgroundSelected:t[60],colorCompoundBrandBackground:t[100],colorCompoundBrandBackgroundHover:t[110],colorCompoundBrandBackgroundPressed:t[90],colorBrandBackgroundStatic:t[80],colorBrandBackground2:t[20],colorBrandBackground2Hover:t[40],colorBrandBackground2Pressed:t[10],colorBrandBackground3Static:t[60],colorBrandBackground4Static:t[40],colorBrandBackgroundInverted:b,colorBrandBackgroundInvertedHover:t[160],colorBrandBackgroundInvertedPressed:t[140],colorBrandBackgroundInvertedSelected:t[150],colorNeutralCardBackground:s[20],colorNeutralCardBackgroundHover:s[24],colorNeutralCardBackgroundPressed:s[18],colorNeutralCardBackgroundSelected:s[22],colorNeutralCardBackgroundDisabled:s[8],colorNeutralStrokeAccessible:s[68],colorNeutralStrokeAccessibleHover:s[74],colorNeutralStrokeAccessiblePressed:s[70],colorNeutralStrokeAccessibleSelected:t[100],colorNeutralStroke1:s[40],colorNeutralStroke1Hover:s[46],colorNeutralStroke1Pressed:s[42],colorNeutralStroke1Selected:s[44],colorNeutralStroke2:s[32],colorNeutralStroke3:s[24],colorNeutralStroke4:s[24],colorNeutralStroke4Hover:s[18],colorNeutralStroke4Pressed:s[14],colorNeutralStroke4Selected:s[24],colorNeutralStrokeSubtle:s[4],colorNeutralStrokeOnBrand:s[16],colorNeutralStrokeOnBrand2:b,colorNeutralStrokeOnBrand2Hover:b,colorNeutralStrokeOnBrand2Pressed:b,colorNeutralStrokeOnBrand2Selected:b,colorBrandStroke1:t[100],colorBrandStroke2:t[50],colorBrandStroke2Hover:t[50],colorBrandStroke2Pressed:t[30],colorBrandStroke2Contrast:t[50],colorCompoundBrandStroke:t[100],colorCompoundBrandStrokeHover:t[110],colorCompoundBrandStrokePressed:t[90],colorNeutralStrokeDisabled:s[26],colorNeutralStrokeDisabled2:s[24],colorNeutralStrokeInvertedDisabled:ee[40],colorTransparentStroke:"transparent",colorTransparentStrokeInteractive:"transparent",colorTransparentStrokeDisabled:"transparent",colorNeutralStrokeAlpha:ee[10],colorNeutralStrokeAlpha2:ee[20],colorStrokeFocus1:Ut,colorStrokeFocus2:b,colorNeutralShadowAmbient:"rgba(0,0,0,0.24)",colorNeutralShadowKey:"rgba(0,0,0,0.28)",colorNeutralShadowAmbientLighter:"rgba(0,0,0,0.12)",colorNeutralShadowKeyLighter:"rgba(0,0,0,0.14)",colorNeutralShadowAmbientDarker:"rgba(0,0,0,0.40)",colorNeutralShadowKeyDarker:"rgba(0,0,0,0.48)",colorBrandShadowAmbient:"rgba(0,0,0,0.30)",colorBrandShadowKey:"rgba(0,0,0,0.25)"});var Yl=t=>{let e=Kl(t);return{...Co,...To,...Ao,...Io,...Ho,...zo,...zr,...Or,...Ir,...Hr,...e,...Ul,...Ze,...Kt(e.colorNeutralShadowAmbient,e.colorNeutralShadowKey),...Kt(e.colorBrandShadowAmbient,e.colorBrandShadowKey,"Brand")}};var Jt=Yl(Er);function Id(t){ll(t?Jt:Yt,document.body)}window.__fluent={setTheme:Id,lightTheme:Yt,darkTheme:Jt};export{ll as setTheme,Jt as webDarkTheme,Yt as webLightTheme};
