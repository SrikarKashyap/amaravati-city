// Parallel decode for the existing cache formats, preserving Float32 conversion order.
import {MeshoptDecoder} from '../../vendor/meshopt_decoder.module.js';
self.onmessage=async({data:{key,bytes}})=>{
 try{
  await MeshoptDecoder.ready;
  const start=4+new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true);
  const header=JSON.parse(new TextDecoder().decode(bytes.subarray(4,start)));
  const roads=key==='roads';
  if(header.version!==(roads?5:1))throw Error('Unexpected geometry format');
  const inputs=roads?header.meshes:header.geometries;
  const transfers=[];
  function decode(a){
   const out=new Uint8Array(a.count*a.stride);
   MeshoptDecoder.decodeGltfBuffer(out,a.count,a.stride,bytes.subarray(start+a.offset,start+a.offset+a.bytes),a.mode);
   transfers.push(out.buffer);
   return out.buffer;
  }
  function floats(buffer,divisor,origin){
   const ints=new Int32Array(buffer),dst=new Float32Array(buffer);
   for(let i=0;i<ints.length;i++)dst[i]=ints[i]/divisor+(origin?origin[i%3]:0);
   return dst;
  }
  const parts=inputs.map(item=>{
   const attrs={};
   for(const [k,a] of Object.entries(item.attributes)){
    const raw=decode(a);
    let values;
    if(a.type==='normal8'||a.component==='snorm8x4')values=new Int8Array(raw);
    else if(a.component==='snorm16x4')values=new Int16Array(raw);
    else if(a.type==='millimetres'||a.component==='fixed1000')values=floats(raw,1000);
    else if(a.type==='uv10000')values=floats(raw,10000);
    else values=new Float32Array(raw);
    attrs[k]=[values,a.size];
   }
   if(roads){
    const p=floats(decode(item.position),1000,item.origin);
    attrs.position=[p,3];
    if(!attrs.uv){
     const uv=new Float32Array(2*p.length/3);
     for(let i=0;i<p.length/3;i++){uv[i*2]=p[i*3]/3;uv[i*2+1]=p[i*3+2]/3}
     attrs.uv=[uv,2];transfers.push(uv.buffer);
    }
   }
   return {attrs,index:new Uint32Array(decode(item.index)),sphere:item.sphere,kind:item.kind,name:item.name};
  });
  self.postMessage({key,parts},transfers);
 }catch(error){self.postMessage({key,error:error.message})}
};
