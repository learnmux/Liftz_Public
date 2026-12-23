// Makes src/body-data.js, the web-size body: simplify each muscle, keep the full-detail normals, quantise, compress.
// Use: node tools/shrink-body.mjs FOLDER   (the folder with the full-detail front/back .json and .bin files)
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer/meshopt_simplifier.module.js';
import { MeshoptEncoder as E } from 'meshoptimizer/meshopt_encoder.module.js';
await S.ready; await E.ready;
const B=process.argv[2].replace(/\/?$/,'/'), out=process.argv[3]||new URL('../body-data.js',import.meta.url).pathname, errCore=+process.argv[4]||2.2, errM=+process.argv[5]||1.1;
const normals=(P,I)=>{const N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const[a,b,c]=[I[i]*3,I[i+1]*3,I[i+2]*3];const u=[0,1,2].map(d=>P[b+d]-P[a+d]),v=[0,1,2].map(d=>P[c+d]-P[a+d]);const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const k of[a,b,c])for(let d=0;d<3;d++)N[k+d]+=n[d]}
 for(let r=0;r<4;r++){const Q=Float32Array.from(N);if(r)for(let i=0;i<I.length;i+=3)for(let a=0;a<3;a++){const u=I[i+a]*3,v=I[i+(a+1)%3]*3;for(let d=0;d<3;d++){Q[u+d]+=N[v+d];Q[v+d]+=N[u+d]}}for(let i=0;i<Q.length;i+=3){const l=Math.hypot(Q[i],Q[i+1],Q[i+2])||1;for(let d=0;d<3;d++)N[i+d]=Q[i+d]/l}}return N};
const parts=[],blobs=[];let off=0,T=0,V=0,coreDone=false;
for(const s of['front','back']){const j=JSON.parse(readFileSync(B+s+'.json')),b=readFileSync(B+s+'.bin'),ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
 for(const o of j){const core=o.muscle=='CORE';
  const P=new Float32Array(ab,o.v[0],o.v[1]*3),I=new Uint32Array(ab,o.i[0],o.i[1]),N=normals(P,I);
  let[J,err]=S.simplifyWithAttributes(I,P,3,N,3,[8,8,8],null,Math.max(300,Math.floor(I.length*.004/3)*3),core?errCore:errM,['ErrorAbsolute']);
  J=new Uint32Array(J);const[map,n]=E.reorderMesh(J,true,false);
  const vb=new Uint8Array(n*12),d=new DataView(vb.buffer);
  for(let i=0;i<map.length;i++){const k=map[i];if(k==0xffffffff)continue;for(let a=0;a<3;a++)d.setInt16(k*12+a*2,Math.round(P[i*3+a]*50),true);
   for(let a=0;a<3;a++)d.setInt8(k*12+8+a,Math.round(N[i*3+a]*127))}
  if(n>65535)throw 'too many '+n;
  const ev=E.encodeVertexBuffer(vb,n,12),ei=E.encodeIndexBuffer(new Uint8Array(Uint16Array.from(J).buffer),J.length,2);
  parts.push({m:o.muscle,s:s[0],n,i:J.length,v:[off,ev.length],x:[off+ev.length,ei.length]});blobs.push(ev,ei);off+=ev.length+ei.length;T+=J.length/3;V+=n;
  console.log(o.muscle.padEnd(16),s,String(I.length/3).padStart(7),'->',String(J.length/3).padStart(6),'verts',n)}}
const h=Buffer.from(JSON.stringify(parts)),head=Buffer.alloc(4);head.writeUInt32LE(h.length);writeFileSync(out,'// The body map as a compressed 3D shape. Made by src/tools/shrink-body.mjs.\nexport default "'+Buffer.concat([head,h,...blobs]).toString('base64')+'";\n');
console.log('triangles',T,'verts',V,'bytes',4+h.length+off);
